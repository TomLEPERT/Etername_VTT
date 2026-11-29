/**
 * Non-régression Foundry V14 : ne jamais écraser les compétences d'une arme
 * lorsqu'un joueur coche Apprise/Actif ou édite un champ de compétence.
 * Tests de transformations de données indépendants de l'interface Foundry.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeWeaponSkillChanges } from '../module/apps/item/weapon-skill-updates.js';

const ROOT = new URL('../', import.meta.url);
const weapon = JSON.parse(readFileSync(new URL('data/catalog/weapons-natural.json', ROOT), 'utf8'))[0];

function copy(value) { return JSON.parse(JSON.stringify(value)); }
function documentOf(source = weapon) {
  const saved = copy(source);
  return {
    type: 'weapon',
    _source: { system: saved.system },
    system: saved.system,
    async update(changes) {
      // Simulation restrictive : l'ArrayField est remplacé lorsqu'il est écrit.
      // L'update n'a aucune possibilité de sauver une compétence manquante.
      if ('system.skills' in changes) this._source.system.skills = copy(changes['system.skills']);
      else if (Object.keys(changes).some(k => k.startsWith('system.skills.'))) {
        throw new Error('Unsafe partial ArrayField update');
      }
    }
  };
}

async function persist(document, changes) {
  await document.update(normalizeWeaponSkillChanges(document, changes));
}

test('Cocher Apprise ne détruit ni autres compétences, ni descriptions FR/EN, ni bonus', async () => {
  const item = documentOf();
  const original = copy(item._source.system.skills);
  await persist(item, { 'system.skills.1.learned': true });
  const actual = item._source.system.skills;
  assert.equal(actual.length, 3);
  assert.equal(actual[1].learned, true);
  assert.equal(actual[1].name, 'Auto-défense');
  assert.equal(actual[1].description, original[1].description);
  assert.equal(actual[1].nameEn, original[1].nameEn);
  assert.deepEqual(actual[1].effects, [{ target: 'combat.def', value: 2 }]);
  assert.deepEqual(actual[0], original[0]);
  assert.deepEqual(actual[2], original[2]);
});

test('Actif, Apprise et modifications rapides sur plusieurs compétences se cumulent', async () => {
  const item = documentOf();
  await persist(item, { 'system.skills.0.active': true });
  await persist(item, { 'system.skills.1.learned': true, 'system.skills.1.active': true });
  await persist(item, { 'system.skills.2.description': 'Description personnalisée' });
  assert.equal(item._source.system.skills[0].active, true);
  assert.equal(item._source.system.skills[1].active, true);
  assert.equal(item._source.system.skills[1].learned, true);
  assert.equal(item._source.system.skills[2].description, 'Description personnalisée');
  assert.equal(item._source.system.skills[2].name, 'Surpuissant');
});

test('Modification du bonus de compétence : toutes les autres valeurs sont préservées', async () => {
  const item = documentOf();
  await persist(item, {
    'system.skills.1.effects.0.value': 3,
    'system.skills.1.effects.0.target': 'combat.prc',
    'system.equipped': true
  });
  assert.deepEqual(item._source.system.skills[1].effects, [{ target: 'combat.prc', value: 3 }]);
  assert.equal(item._source.system.skills[0].name, 'Finesse');
  assert.equal(item._source.system.skills[2].name, 'Surpuissant');
});

test('La normalisation ne modifie jamais les données sources et ne touche pas les autres Items', () => {
  const item = documentOf();
  const before = copy(item._source.system.skills);
  const update = normalizeWeaponSkillChanges(item, { 'system.skills.2.active': true });
  assert.deepEqual(item._source.system.skills, before);
  assert.equal(Object.keys(update).length, 1);
  assert.deepEqual(normalizeWeaponSkillChanges({ type: 'armor' }, { 'system.skill.name': 'Soin' }), { 'system.skill.name': 'Soin' });
  assert.deepEqual(normalizeWeaponSkillChanges(item, { 'system.weight': 3 }), { 'system.weight': 3 });
});

test('Une position inexistante ne peut pas remplacer les compétences par des cases vides', () => {
  const item = documentOf();
  assert.throws(() => normalizeWeaponSkillChanges(item, { 'system.skills.99.active': true }), /inexistante/);
  assert.equal(item._source.system.skills.length, 3);
});
