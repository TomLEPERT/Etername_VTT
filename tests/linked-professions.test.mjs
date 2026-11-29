/**
 * Non-régression des métiers/composants séparés (Foundry V14).
 * Les liens UUID restent stables et une modification d'ArrayField ne détruit
 * ni les autres références ni les entrées historiques du métier.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unpackLog } from './compendium-leveldb.test.mjs';
import { addComponentToProfession, removeComponentFromProfession,
  buildComponentLink } from '../module/system/professions/linked-components.js';

const root = new URL('../', import.meta.url);
const get = (name) => JSON.parse(readFileSync(new URL(`data/catalog/${name}.json`, root), 'utf8'));
const packNames = ['professions', 'specializations', 'passives', 'keys',
  'conditions', 'mechanics', 'states'];

for (const name of packNames) {
  test(`Compendium ${name} : les Items ont les mêmes UUID que le catalogue source`, () => {
    const catalog = get(name);
    const packed = unpackLog(readFileSync(new URL(`packs/${name}/000003.log`, root)));
    assert.equal(catalog.length, packed.length);
    assert.deepEqual(new Set(catalog.map(it => it._id)), new Set(packed.map(it => it._id)));
    assert.equal(new Set(catalog.map(it => it._id)).size, catalog.length);
    assert.ok(catalog.every(it => it.type === (name === 'professions' || name === 'specializations'
      ? 'profession' : ({ passives:'passive',keys:'key',conditions:'condition',mechanics:'mechanic',states:'state' })[name])));
  });
}

test('Tous les composants des métiers existent dans un compendium distinct', () => {
  const lookup = new Set(packNames.slice(2).flatMap(pack => get(pack)
    .map(doc => `Compendium.etername.${pack}.Item.${doc._id}`)));
  const jobs = [...get('professions'), ...get('specializations')];
  assert.equal(get('professions').length, 35);
  assert.equal(get('specializations').length, 8);
  assert.ok(jobs.every(job => job.system.components.every(link => lookup.has(link.uuid))));
  assert.ok(jobs.every(job => job.system.components.every(link =>
    job.system[({passive:'passives',key:'keys',condition:'conditions',mechanic:'mechanics',state:'states'})[link.type]]
      .some(legacy => legacy.referenceKey === link.uuid))));
});

test('Chaque spécialisation est attachée à un métier de base sans prendre sa place', () => {
  const jobs = get('professions');
  const parents = new Map(jobs.map(doc => [`Compendium.etername.professions.Item.${doc._id}`, doc]));
  for (const branch of get('specializations')) {
    assert.equal(branch.system.kind, 'specialization');
    const parent = parents.get(branch.system.parentUuid);
    assert.ok(parent, branch.name);
    assert.ok(parent.system.specializations.includes(`Compendium.etername.specializations.Item.${branch._id}`));
  }
});

test('Les mécaniques homonymes de coûts différents restent distinctes', () => {
  const sprint = get('mechanics').filter(doc => doc.name === 'Sprint');
  assert.ok(new Set(sprint.map(doc => doc.system.xpCost)).size > 1);
  assert.equal(sprint.length, new Set(sprint.map(doc => doc._id)).size);
});

test('Ajout et retrait d’un composant préservent les passifs et les autres liens', () => {
  const source = { uuid:'Item.123', type:'passive', name:'Esquive',
    system:{description:'Sauvegarde améliorée', xpCost:0, bonusTarget:'saves.dodge', bonusValue:1} };
  const link = buildComponentLink(source);
  const previous = { components:[{uuid:'Item.unchanged',type:'key',name:'Sort'}],
    passives:[{id:'old',name:'Historique'}], keys:[{id:'old-key',name:'Original'}] };
  const changes = addComponentToProfession(previous, link);
  assert.equal(changes['system.components'].length, 2);
  assert.equal(changes['system.passives'].length, 2);
  assert.equal(changes['system.passives'][1].actorBonuses[0].value, 1);
  assert.equal(previous.passives.length, 1);
  assert.equal(addComponentToProfession({ ...previous, components:changes['system.components'] },link),null);
  const removed = removeComponentFromProfession({ ...previous, components:changes['system.components'],passives:changes['system.passives'] },link.uuid);
  assert.deepEqual(removed['system.passives'], [{id:'old',name:'Historique'}]);
  assert.equal(removed['system.components'][0].uuid,'Item.unchanged');
});
