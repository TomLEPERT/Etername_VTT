/** Tests de non-régression de la base indépendante Etern’Âme v14.
 * Exécuter : node --experimental-default-type=module --test tests/*.test.mjs
 * Les règles sont testées hors de Foundry ; aucune interaction graphique n'est simulée.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { deriveMagicEntry } from '../module/rules/derived/magic.js';
import { deriveAccustomanceState } from '../module/rules/derived/resources.js';
import { getDamageDiceBonus, applyDamageDiceBonus } from '../module/rules/bonuses/damage-dice-bonuses.js';
import { mergeBonusTrees } from '../module/rules/bonuses/bonus-tree.js';
import { buildAttackRollData } from '../module/system/rolls/attack-roll.js';
import { buildTechniqueSlotBudget } from '../module/system/techniques/slot-budget-service.js';
import { collectSpeciesActorBonuses } from '../module/rules/species/actor-bonuses.js';

// Certains helpers nécessitent uniquement les localisations/IDs fournis par Foundry.
globalThis.game ??= { i18n: { localize: (key) => key } };
globalThis.foundry ??= { utils: { randomID: () => 'stabletestID1234' } };

test('Serment : le maximum PS vaut 30 + 2 × INS et les PS courants sont préservés', () => {
  const attrs = { instinct: { value: 5 } };
  const pool = deriveMagicEntry({ id: 'pool', type: 'serment', current: 20 }, attrs);
  assert.equal(pool.max, 40);
  assert.equal(pool.current, 20);
  assert.equal(deriveMagicEntry({ id: 'pool', type: 'serment', current: 80 }, attrs).current, 40);
});

test('Accoutumance : les 12 cases restent accessibles malgré l’ancien champ disabled', () => {
  const track = deriveAccustomanceState({ boxes: [true, false, true] }, 10);
  assert.equal(track.slots.length, 12);
  assert.equal(track.unlocked, 12);
  assert.equal(track.current, 2);
  assert.ok(track.slots.every((slot) => !slot.disabled));
});

test('Techniques : trois slots libres sans obligation de portée ou durée', () => {
  const empty = buildTechniqueSlotBudget({ statistics: [] });
  assert.deepEqual(empty.baseSlots, { range: 0, duration: 0, free: 3, total: 3 });
  const three = buildTechniqueSlotBudget({ statistics: [
    { id: 'a', statId: 'damage' }, { id: 'b', statId: 'healing' }, { id: 'c', statId: 'prc' }
  ] });
  assert.equal(three.fitsWithinSlots, true);
  const four = buildTechniqueSlotBudget({ statistics: [
    { id: 'a', statId: 'damage' }, { id: 'b', statId: 'healing' },
    { id: 'c', statId: 'prc' }, { id: 'd', statId: 'defense' }
  ] });
  assert.equal(four.fitsWithinSlots, false);
});

test('Dégâts : le bonus général se cumule avec le type de précision, pas avec les autres', () => {
  const b = { all: 2, prc: 3, prd: 1, prm: -1 };
  assert.deepEqual(getDamageDiceBonus(b, 'PRC'), { all: 2, specialized: 3, total: 5 });
  assert.equal(applyDamageDiceBonus(4, b, 'PRC'), 9);
  assert.equal(applyDamageDiceBonus(4, b, 'PRD'), 7);
  assert.equal(applyDamageDiceBonus(4, b, 'PRM'), 5);
  assert.equal(applyDamageDiceBonus(0, { all: -10 }, 'PRC'), 0);
});

test('Dégâts : les bonus manuels et ceux d’autres sources sont additionnés dans le modèle', () => {
  const result = mergeBonusTrees(
    { combat: { damageDice: { all: 1, prc: 2 } } },
    { combat: { damageDice: { all: 2, prc: 1, prd: 3 } } }
  );
  assert.deepEqual(result.combat.damageDice, { all: 3, prc: 3, prd: 3, prm: 0 });
});

test('Dégâts : un jet d’attaque PRC ajoute les dés attendus', () => {
  const actor = { system: {
    attributes: { strength: { value: 6 } },
    derived: {
      attributes: { strength: { total: 6, index: '4+' } },
      bonuses: { combat: { damageDice: { all: 2, prc: 3, prd: 7, prm: 9 } } },
      attacks: { prc: 4, prd: 2, prm: 1 }, stateEffects: {}
    }
  } };
  const roll = buildAttackRollData(actor, { name: 'Test', damage: '2d6', precisionBase: 'PRC' });
  assert.equal(roll.diceCount, 7);
  assert.equal(roll.damageBonus.total, 5);
});

test('Espèce : seule l’espèce sélectionnée applique ses bonus ancestraux', () => {
  const actor = {
    system: { identity: { speciesItemId: 'chosen' } },
    items: { contents: [
      { id: 'other', type: 'species', system: { actorBonuses: [{ targetKey: 'hpMax', value: 100 }] } },
      { id: 'chosen', type: 'species', system: { actorBonuses: [
        { targetKey: 'hpMax', value: 2 }, { targetKey: 'attributesValue.strength', value: 1 }
      ] } }
    ] }
  };
  const bonus = collectSpeciesActorBonuses(actor);
  assert.equal(bonus.hpMax, 2);
  assert.equal(bonus.attributesValue.strength, 1);
});
