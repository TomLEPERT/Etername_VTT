/** Non-régression 0.3.11 : bonus de puissance et conditions statistiques. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTechniquePowerSummary } from '../module/system/techniques/power-service.js';
import { buildTechniqueXpSummary } from '../module/system/techniques/xp-service.js';
import { getActorTechniquePowerBonus } from '../module/system/techniques/technique-runtime-power.js';
import { buildTechniqueAttackProxy } from '../module/system/techniques/usage-service.js';
import { buildTechniqueDisplaySummary } from '../module/system/techniques/summary-service.js';

const file = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
globalThis.game ??= { i18n: { localize: (key) => key } };
const stat = (id, extras = {}) => ({ id, statId: 'damage', ...extras });
const actor = (bonusPower = 0) => ({ system: {
  bonuses: { combat: { techniquePower: bonusPower } },
  attributes: { strength: { value: 6 } },
  derived: { attributes: { strength: { total: 6 } }, bonuses: { combat: { techniquePower: bonusPower } } }
} });

function tech(statistics, power = 0, actorOwner = actor()) {
  return { id: 't', name: 'Technique', parent: actorOwner, system: {
    power, statistics, mainStatisticId: statistics[0]?.id ?? '', damageModifiers: []
  }};
}

test('bonus de puissance : sans plafonnement, n’ouvre ni palier ni coût XP', () => {
  const system = tech([stat('main')], 2).system;
  const base = buildTechniquePowerSummary(system);
  const boosted = buildTechniquePowerSummary(system, { bonusPower: 12 });
  assert.equal(base.statistics[0].finalValue, '3d6');
  assert.equal(boosted.statistics[0].finalValue, '15d6');
  assert.equal(boosted.effectivePower, 14);
  assert.deepEqual(boosted.unlockedThresholds, [], 'puissance achetée 2 : pas de palier 3');
  assert.deepEqual(boosted.stepCosts, base.stepCosts);
  assert.equal(buildTechniqueXpSummary(system).totalXp, buildTechniqueXpSummary({ ...system, bonusPower: 12 }).totalXp);
});

test('le bonus de puissance de l’Actor s’applique uniquement au lancement et au résumé', () => {
  const user = actor(4);
  const technique = tech([stat('main')], 2, user);
  assert.equal(getActorTechniquePowerBonus(user), 4);
  assert.equal(buildTechniqueAttackProxy(technique, user).damage, '7d6');
  assert.equal(buildTechniquePowerSummary(technique.system).statistics[0].finalValue, '3d6');
  assert.equal(buildTechniqueDisplaySummary(technique, { statistics: [], componentSections: [] }, user).statistics[0].finalValue, '7d6');
  assert.equal(getActorTechniquePowerBonus(actor()), 0);
});

test('condition améliorée de 2 : 1d6 devient 3d6 ; désactivée : aucun DM', () => {
  const s = stat('conditional', { conditional: true, conditionalActive: true, conditionalMode: 'improve', conditionalValue: 2 });
  const technique = tech([s]);
  assert.equal(buildTechniquePowerSummary(technique.system).statistics[0].finalValue, '3d6');
  assert.equal(buildTechniqueAttackProxy(technique).damage, '3d6');
  s.conditionalActive = false;
  const proxy = buildTechniqueAttackProxy(technique);
  assert.equal(proxy.missingActiveDamage, true);
  assert.equal(buildTechniquePowerSummary(technique.system).statistics[0].active, false);
});

test('condition multiplicatrice : 6d6 ×3 donne 18d6 ; sans doubler les DM ajoutés', () => {
  const s = stat('main', { conditional: true, conditionalActive: true, conditionalMode: 'multiply', conditionalValue: 3 });
  const technique = tech([s, stat('other')], 5);
  const result = buildTechniquePowerSummary(technique.system);
  assert.equal(result.statistics[0].finalValue, '18d6');
  assert.equal(result.statistics[1].finalValue, '1d6');
  assert.equal(buildTechniqueAttackProxy(technique).damage, '19d6');
  s.conditionalActive = false;
  assert.equal(buildTechniqueAttackProxy(technique).damage, '1d6');
});

test('un bonus de dégâts externe ne se compte qu’une fois avec plusieurs statistiques DM', () => {
  const technique = tech([stat('m'), stat('extra')]);
  technique.system.damageModifiers = [{ id: 'custom', type: 'custom', dice: 2 }];
  assert.equal(buildTechniqueAttackProxy(technique).damage, '4d6');
});

test('UI : schémas, actions, contrôles, labels FR/EN et compendium inchangé', () => {
  const schema = file('module/models/item/fields.js');
  const model = file('module/models/actor/character/bonuses-schema.js');
  const rules = file('module/rules/bonuses/bonus-tree.js');
  const actions = file('module/apps/item/technique-builder/conditional-stat-actions.js');
  const itemBinder = file('module/apps/item/item-sheet-techniques.js');
  const general = file('templates/item/partials/technique-sheet-general-tab.hbs');
  const power = file('templates/item/partials/technique-sheet-power-tab.hbs');
  const combat = file('templates/actor/parts/bonus/combat.hbs');
  const bootstrap = file('module/etername.js');
  for (const key of ['conditional', 'conditionalActive', 'conditionalMode', 'conditionalValue']) {
    assert.ok(schema.includes(`${key}:`));
    assert.ok(actions.includes(`'${key}'`));
  }
  assert.ok(model.includes('techniquePower:'));
  assert.ok(rules.includes('techniquePower'));
  assert.ok(combat.includes('name="system.bonuses.combat.techniquePower"'));
  assert.ok(power.includes('data-technique-stat-condition-field'));
  assert.ok(general.includes('technique-conditional-statistics.hbs'));
  assert.ok(bootstrap.includes('technique-conditional-statistics.hbs'));
  assert.ok(itemBinder.includes('bindTechniqueConditionalStatisticActions(sheet, root)'));
  for (const lang of ['fr', 'en']) {
    const labels = JSON.parse(file(`lang/${lang}.json`)).ETERN.CONDITIONAL_STATS;
    for (const key of ['GLOBAL_POWER', 'GLOBAL_POWER_HELP', 'MODE_IMPROVE', 'MODE_MULTIPLY', 'ENABLED', 'MISSING_DAMAGE']) {
      assert.ok(labels[key]);
    }
  }
});
