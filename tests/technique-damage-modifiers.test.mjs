/** Tests exécutables hors Foundry : node --experimental-default-type=module --test tests/*.test.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';

import { parseDamageDiceCount } from '../module/system/rolls/damage-dice.js';
import { buildTechniqueDamageTotal, resolveTechniqueDamageModifiers } from '../module/system/techniques/damage-modifiers.js';
import { buildTechniqueAttackProxy } from '../module/system/techniques/usage-service.js';
import { buildTechniqueDisplaySummary } from '../module/system/techniques/summary-service.js';
import { buildAttackRollData } from '../module/system/rolls/attack-roll.js';

globalThis.game = { i18n: { localize: (key) => key } };

function fixture() {
  const strength = { value: 7 };
  const weapon = { id: 'w1', name: 'Épée enchantée', type: 'weapon', system: { damage: '2d6 + 1d6' } };
  const actor = {
    type: 'character',
    system: {
      attributes: { strength, magic: { value: 9 } },
      derived: { attributes: { strength: { total: 7, index: '1' }, magic: { total: 9, index: '1' } } }
    },
    items: { contents: [weapon], get: (id) => id === 'w1' ? weapon : null }
  };
  const technique = {
    id: 'tech1', name: 'Coup de bouclier', parent: actor,
    system: {
      mainStatisticId: 'damage1',
      derived: { summary: { statistics: [{ id: 'damage1', statId: 'damage', finalValue: '3d6' }] } },
      damageModifiers: [
        { id: 'a', type: 'attribute', attributeKey: 'strength', dice: 0, weaponId: '' },
        { id: 'w', type: 'weapon', attributeKey: 'strength', weaponId: 'w1', dice: 0 },
        { id: 'c', type: 'custom', attributeKey: 'strength', weaponId: '', dice: 2 }
      ]
    }
  };
  return { actor, weapon, technique };
}

test('attribute score 7 is rounded down to 3d6', () => {
  const {actor} = fixture();
  assert.equal(parseDamageDiceCount('FOR/2 d6', actor), 3);
  assert.equal(parseDamageDiceCount('MAG/2d6', actor), 4);
});

test('dice parser accumulates enchanted bonuses and subtracts penalties', () => {
  const {actor} = fixture();
  assert.equal(parseDamageDiceCount('3d6 + 2d6 - 1d6', actor), 4);
  assert.equal(parseDamageDiceCount('3d6 + FOR/2d6 - 1d6', actor), 5);
  assert.equal(parseDamageDiceCount('3d6 - 8d6', actor), 0);
  assert.equal(parseDamageDiceCount('bad', actor, {fallback: 0}), 0);
});

test('attribute + enchanted weapon + custom DM accumulate and appear in attack', () => {
  const {actor, technique} = fixture();
  const values = resolveTechniqueDamageModifiers(technique, actor);
  assert.deepEqual(values.map((entry) => entry.dice), [3, 3, 2]);
  const total = buildTechniqueDamageTotal('3d6', technique, actor);
  assert.equal(total.totalDice, 11);
  const proxy = buildTechniqueAttackProxy(technique, actor);
  assert.equal(proxy.damage, '11d6');
  assert.match(proxy.damageLabel, /Épée enchantée/);
  assert.equal(buildAttackRollData(actor, proxy).diceCount, 11);
});

test('attribute and weapon changes are taken into account on subsequent attacks', () => {
  const {actor, weapon, technique} = fixture();
  actor.system.derived.attributes.strength.total = 9;
  weapon.system.damage = '4d6 - 1d6';
  assert.equal(buildTechniqueAttackProxy(technique, actor).damage, '12d6');
});

test('removed weapon is ignored, not counted, and marked missing', () => {
  const {actor, technique} = fixture();
  actor.items.contents.length = 0;
  actor.items.get = () => null;
  const modifiers = resolveTechniqueDamageModifiers(technique, actor);
  assert.equal(modifiers[1].missing, true);
  assert.equal(modifiers[1].dice, 0);
  assert.equal(buildTechniqueAttackProxy(technique, actor).damage, '8d6');
});

test('multiple entries of the same type can accumulate', () => {
  const {actor, technique} = fixture();
  technique.system.damageModifiers = [
    { type: 'custom', dice: 2 }, { type: 'custom', dice: 4 }, { type: 'attribute', attributeKey: 'strength' }
  ];
  assert.equal(buildTechniqueAttackProxy(technique, actor).damage, '12d6');
});

test('an older technique without modifiers keeps its damage string', () => {
  const {actor, technique} = fixture();
  delete technique.system.damageModifiers;
  assert.equal(buildTechniqueAttackProxy(technique, actor).damage, '3d6');
});

test('techniques without a parent actor still retain custom modifier values', () => {
  const {technique} = fixture();
  assert.equal(buildTechniqueDamageTotal('3d6', technique, null).totalDice, 5);
});

function displayFixture() {
  const {actor, technique, weapon} = fixture();
  const summary = {
    headline: 'DM 6d6',
    shortText: 'DM 6d6',
    componentSections: [{ label: 'Clés', entries: [] }],
    statistics: [{ id: 'damage1', statId: 'damage', label: 'DM', finalValue: '6d6', isMain: true }]
  };
  technique.system.derived.summary = summary;
  technique.system.damageModifiers = [{ type: 'custom', dice: 2 }];
  return { actor, technique, weapon, summary };
}

test('technique summary and quick access show 8d6 instead of base 6d6', () => {
  const { technique, summary } = displayFixture();
  const display = buildTechniqueDisplaySummary(technique);
  assert.equal(display.headline, 'DM 8d6');
  assert.equal(display.shortText, 'DM 8d6');
  assert.equal(display.statistics[0].finalValue, '8d6');
  assert.equal(buildTechniqueAttackProxy(technique).damage, '8d6');
  assert.equal(summary.headline, 'DM 6d6', 'stored derived summary must remain unchanged');
  assert.equal(summary.statistics[0].finalValue, '6d6');
});

test('display summary reflects current attributes, weapons and enchantments', () => {
  const {actor, weapon, technique} = displayFixture();
  technique.system.damageModifiers = [
    { type: 'attribute', attributeKey: 'strength' },
    { type: 'weapon', weaponId: 'w1' },
    { type: 'custom', dice: 2 }
  ];
  assert.equal(buildTechniqueDisplaySummary(technique).headline, 'DM 14d6');
  actor.system.derived.attributes.strength.total = 9;
  weapon.system.damage = '4d6 - 1d6';
  assert.equal(buildTechniqueDisplaySummary(technique).headline, 'DM 15d6');
  assert.equal(buildTechniqueAttackProxy(technique).damage, '15d6');
});

test('rituals and older techniques keep their existing summaries', () => {
  const {technique, summary} = displayFixture();
  technique.system.usageType = 'ritual';
  assert.equal(buildTechniqueDisplaySummary(technique), summary);
  technique.system.usageType = 'attack';
  delete technique.system.damageModifiers;
  assert.equal(buildTechniqueDisplaySummary(technique), summary);
});

test('display headline keeps main and range statistics and updates only damage', () => {
  const {technique, summary} = displayFixture();
  summary.statistics = [
    { id: 'prc', statId: 'prc', label: 'PRC', finalValue: '3', isMain: true },
    { id: 'dmg', statId: 'damage', label: 'DM', finalValue: '6d6', isMain: false },
    { id: 'rng', statId: 'range', label: 'Portée', finalValue: '6m', isMain: false }
  ];
  const displayed = buildTechniqueDisplaySummary(technique);
  assert.equal(displayed.headline, 'PRC 3 • Portée 6m');
  assert.equal(displayed.shortText, 'PRC 3 • DM 8d6 • Portée 6m');
  assert.equal(displayed.statistics[0].finalValue, '3');
  assert.equal(displayed.statistics[1].finalValue, '8d6');
});
