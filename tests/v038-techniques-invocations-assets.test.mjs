/**
 * Non-régression Etern'Âme 0.3.8 : DM, actions et catalogues autonomes.
 * Vérifie des règles pures et la présence des ressources sans simuler Foundry V14.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { buildTechniqueAttackProxy } from '../module/system/techniques/usage-service.js';
import { buildAttackRollData } from '../module/system/rolls/attack-roll.js';
import { unpackLog } from './compendium-leveldb.test.mjs';

const root = new URL('../', import.meta.url);
const text = (file) => readFileSync(new URL(file, root), 'utf8');
globalThis.game ??= { i18n: { localize: (key) => key } };

test('attaque : la puissance actuelle et les bonus constituent les DM envoyés au dialogue', () => {
  const actor = {
    system: {
      attributes: { strength: { value: 3 }, magic: { value: 4 } },
      derived: { attributes: { strength: { total: 3, index: '5+' }, magic: { total: 4, index: '5+' } } }
    }
  };
  const technique = {
    id: 'test-tech', name: 'Pan pan', parent: actor,
    system: {
      power: 3,
      mainStatisticId: 'dmg',
      statistics: [{ id: 'dmg', statId: 'damage' }],
      damageModifiers: [{ type: 'attribute', attributeKey: 'magic' }],
      // Dérivé ancien volontairement faux : la puissance doit être recalculée.
      derived: { summary: { statistics: [{ id: 'dmg', statId: 'damage', finalValue: '1d6' }] } }
    }
  };
  const proxy = buildTechniqueAttackProxy(technique, actor);
  assert.equal(proxy.damage, '6d6', '1d6 de base + 3 rangs de puissance + MAG/2 (2d6)');
  const rollData = buildAttackRollData(actor, proxy);
  assert.equal(rollData.damageLabel, proxy.damage);
  assert.equal(rollData.attack.damage, proxy.damage);
  assert.equal(rollData.diceCount, 6, 'Le dialogue doit lancer les 6d6 complets pour cette attaque');
});

test('les techniques sans statistique de DM ne calculent pas la portée comme dégâts', () => {
  const actor = {system: {attributes: {strength:{value:3}}, derived:{attributes:{strength:{total:3}}}}};
  const technique = {id:'t',parent:actor,name:'Portée',system:{
    power:6, statistics:[{id:'x',statId:'range'}], mainStatisticId:'x',damageModifiers:[]
  }};
  assert.equal(buildTechniqueAttackProxy(technique,actor).damage, '1d6');
});

test('les trois actions et les compétences de suppression sont réellement raccordées', () => {
  const template = text('templates/actor/tabs/techniques.hbs');
  const binding = text('module/apps/actor/techniques/bindings.js');
  const js = text('module/apps/actor/techniques/technique-delete-actions.js');
  for(const action of ['use-technique-item', 'delete-technique-item','delete-invocation-item']) {
    assert.ok(template.includes(`data-action="${action}"`));
    assert.ok(binding.includes(`data-action="${action}"`));
  }
  assert.ok(template.includes('fa-dice-d20'));
  assert.ok(js.includes('DialogV2.confirm'));
  assert.ok(js.includes("deleteEmbeddedDocuments('Item'"));
  assert.ok(!js.includes('game.packs'));
});

test('l’invocation ouvre son profil distinct et lie sa technique', () => {
  const actions=text('module/apps/actor/techniques/invocation-actions.js');
  assert.ok(actions.includes('profile.sheet?.render(true)'));
  assert.ok(!actions.includes('technique.sheet?.render(true)'));
  const sheet=text('templates/item/partials/technique-sheet-content.hbs');
  assert.ok(sheet.includes('isInvocationTechnique'));
  assert.ok(sheet.includes('invocation-technique-sheet.hbs'));
  assert.ok(text('templates/item/partials/invocation-technique-sheet.hbs').includes('open-linked-invocation-profile'));
  assert.ok(text('module/etername.js').includes('invocation-technique-sheet.hbs'));
});

for (const id of ['consumables','tools','objects','engineering-materials']) {
  test(`pack ${id} : toutes les illustrations sont livrées par le système`, () => {
    const json = JSON.parse(text(`data/catalog/${id}.json`));
    const pack = unpackLog(readFileSync(new URL(`packs/${id}/000003.log`, root)));
    assert.equal(json.length, pack.length);
    for (const doc of pack) {
      assert.ok(doc.img.startsWith('systems/etername/'), doc.img);
      assert.ok(existsSync(new URL(doc.img.replace('systems/etername/',''),root)),doc.img);
    }
  });
}
