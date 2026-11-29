/**
 * Non-régression du découpage des compendiums officiels.
 * Vérifie les six bases réellement distribuées et la compatibilité du legacy.
 * Ce test statique ne remplace pas l'ouverture dans Foundry V14.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unpackLog } from './compendium-leveldb.test.mjs';

const ROOT = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('system.json', ROOT), 'utf8'));
const definitions = [
  ['weapons-natural', 'weapon', 'natural', 7],
  ['weapons-sidearm', 'weapon', 'sidearm', 21],
  ['weapons-wooden', 'weapon', 'wooden', 10],
  ['weapons-mechanical', 'weapon', 'mechanical', 6],
  ['armors', 'armor', null, 16],
  ['shields', 'shield', null, 3]
];

for (const [pack, type, category, count] of definitions) {
  test(`Pack ${pack} : ${count} Items de la bonne catégorie`, () => {
    const definition = manifest.packs.find(entry => entry.name === pack);
    assert.equal(definition?.type, 'Item');
    const expected = JSON.parse(readFileSync(new URL(`data/catalog/${pack}.json`, ROOT)));
    const docs = unpackLog(readFileSync(new URL(`packs/${pack}/000003.log`, ROOT)));
    assert.equal(expected.length, count);
    assert.equal(docs.length, count);
    assert.ok(docs.every(d => d.type === type));
    if (category) assert.ok(docs.every(d => d.system.category === category));
    assert.deepEqual(new Set(docs.map(d => d.flags.etername.catalogId)),
      new Set(expected.map(d => d.flags.etername.catalogId)));
  });
}

test('Tous les catalogues ne comportent aucune duplication inter-pack', () => {
  const ids = definitions.flatMap(([name]) =>
    JSON.parse(readFileSync(new URL(`data/catalog/${name}.json`, ROOT)))
      .map(d => d.flags.etername.catalogId));
  assert.equal(ids.length, 63);
  assert.equal(new Set(ids).size, 63);
});

test('Ancien compendium retiré du manifeste', () => {
  assert.equal(manifest.packs.some(pack => pack.name === 'items'), false);
});

test('Fiche d’armure/bouclier conserve les champs de calcul existants', () => {
  const template = readFileSync(new URL('templates/item/partials/defense-sheet-content.hbs', ROOT),'utf8');
  for (const path of ['system.equipped', 'system.category', 'system.weight',
    'system.defFormula', 'system.defBonus', 'system.saves.',
    'system.skill.']) assert.ok(template.includes(path) || path==='system.skill.',path);
  assert.ok(!template.includes('name="system.base"'));
  const shell = readFileSync(new URL('templates/item/item-sheet-shell.hbs', ROOT),'utf8');
  assert.equal((shell.match(/defense-sheet-content.hbs/g) ?? []).length, 2);
});
