import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  TECHNIQUE_BASE_COMPONENTS,
  getTechniqueBaseComponents,
  resolveTechniqueBaseComponent,
  createTechniqueBaseComponentEntry,
  buildTechniqueBaseComponentSourceSections
} from '../module/system/techniques/base-components.js';

const fr = JSON.parse(fs.readFileSync(new URL('../lang/fr.json', import.meta.url), 'utf8'));
const en = JSON.parse(fs.readFileSync(new URL('../lang/en.json', import.meta.url), 'utf8'));
const readPath = (obj, key) => key.split('.').reduce((value, part) => value?.[part], obj);
const i18n = (language) => ({localize: (key) => readPath(language, key) ?? key});

globalThis.game = {i18n: i18n(fr)};
globalThis.foundry = {utils: {randomID: () => 'test-generated-id'}};

for (const [id, name, referenceKey] of [
  ['attack', 'Attaque', 'key.attack'],
  ['ritual', 'Rituel', 'key.ritual'],
  ['passive', 'Passif', 'key.passive']
]) {
  test(`the ${name} common key is present with a stable reference and default XP`, () => {
    const key = resolveTechniqueBaseComponent('keys', id);
    assert.equal(key.referenceKey, referenceKey);
    assert.equal(key.xpCost, 0);
    assert.equal(game.i18n.localize(key.nameKey), name);
    assert.ok(game.i18n.localize(key.descriptionKey).length > 25);
    assert.ok(readPath(en, key.nameKey));
    assert.ok(readPath(en, key.descriptionKey));
  });
  test(`${name} can be added as a technique module and retains the reference`, () => {
    const item = createTechniqueBaseComponentEntry('keys', id);
    assert.equal(item.id, 'test-generated-id');
    assert.equal(item.name, name);
    assert.equal(item.xpCost, 0);
    assert.equal(item.isUniversal, true);
    assert.equal(item.referenceKey, referenceKey);
    assert.equal(item.sourceProfessionId, '');
  });
}

test('all base keys are offered from the same common catalogue as Reaction and Opposition', () => {
  const ids = getTechniqueBaseComponents('keys').map((entry) => entry.id);
  assert.deepEqual(ids, ['attack', 'ritual', 'passive', 'reaction', 'opposition']);
  assert.equal(TECHNIQUE_BASE_COMPONENTS.conditions.length, 2);
});

test('new keys appear for techniques and heritage techniques through shared source sections', () => {
  const item = {keys: []};
  const regular = buildTechniqueBaseComponentSourceSections(item).keys;
  const heritage = buildTechniqueBaseComponentSourceSections(item).keys;
  for (const rows of [regular, heritage]) {
    assert.deepEqual(rows.slice(0, 3).map((row) => row.name), ['Attaque', 'Rituel', 'Passif']);
    assert.ok(rows.slice(0, 3).every((row) => row.sourceKind === 'base' && !row.alreadyAdded));
  }
});

test('an already-inserted key is marked as used to prevent duplicates in the UI', () => {
  const base = buildTechniqueBaseComponentSourceSections({keys: [{referenceKey: 'key.passive'}]}).keys;
  assert.equal(base.find((entry) => entry.id === 'passive').alreadyAdded, true);
  assert.equal(base.find((entry) => entry.id === 'ritual').alreadyAdded, false);
  assert.equal(base.find((entry) => entry.id === 'attack').alreadyAdded, false);
});

test('invalid IDs cannot be added', () => {
  assert.equal(createTechniqueBaseComponentEntry('keys', 'nonexistent'), null);
});
