/** Vérifie la composition unifiée et les fiches parchemin de la v0.3.4 hors Foundry. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildTechniquePickerGroups } from '../module/apps/item/technique-picker-context.js';
const read = name => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
const base = (key, id, label) => ({id,name:label,isBaseComponent:true,xpCost:0,alreadyAdded:false});

test('Clés universelles et conditions universelles restent dans deux groupes distincts', () => {
  const sources = [
    {key:'keys', availableEntries:[base('keys','attack','Attaque'),base('keys','ritual','Rituel'),base('keys','reaction','Réaction'),base('keys','opposition','Opposition'),base('keys','passive','Passif')]},
    {key:'conditions', availableEntries:[base('conditions','recharge','Recharge'),base('conditions','channeling','Canalisation')]}
  ];
  const groups=buildTechniquePickerGroups(sources,[],x=>x);
  assert.deepEqual(groups[0].entries.map(e=>e.id),['attack','ritual','reaction','opposition']);
  assert.deepEqual(groups[1].entries.map(e=>e.id),['recharge','channeling']);
});

test('Acquis métier / indépendants : origines conservées et pas de doublons de présentation héritée', () => {
  const sections=[{key:'mechanics',availableEntries:[{id:'old',name:'Style',professionName:'Duelliste',xpCost:2}]}];
  const owned=[{key:'mechanics',choices:[{id:'local1',name:'Style',origin:'Duelliste',xpCost:2},{id:'local2',name:'Vol',origin:'',xpCost:3}]}];
  const groups=buildTechniquePickerGroups(sections,owned,x=>x);
  assert.deepEqual(groups[2].entries.map(e=>e.id),['local1']);
  assert.deepEqual(groups[3].entries.map(e=>e.id),['local2']);
  assert.equal(groups[2].entries[0].kind,'owned');
});

test('Les actions de sélection reprennent les contrôleurs existants, sans sous-listes redondantes', () => {
  const sheet=read('templates/item/partials/technique-sheet-components-tab.hbs');
  assert.match(sheet,/data-action="technique-import-base-entry"/);
  assert.match(sheet,/data-add-owned-component/);
  assert.match(sheet,/data-action="technique-import-source-entry"/);
  assert.match(read('templates/item/partials/technique-selected-entry.hbs'),/data-action="builder-remove-entry"/);
  assert.match(sheet,/technique-selected-entry\.hbs/);
  assert.doesNotMatch(sheet,/builder-source-section/);
  assert.doesNotMatch(sheet,/{{#each section.availableEntries/);
  assert.match(read('module/etername.js'),/technique-selected-entry\.hbs/);
});

test('Héritage lisible, champs existants conservés et composants techniques accessibles', () => {
  const sheet=read('templates/item/partials/heritage-sheet-content.hbs');
  for (const key of ['system.heritageType','system.featureType','system.active','system.description']) {
    assert.ok(sheet.includes(key),`Champ manquant : ${key}`);
  }
  assert.match(sheet,/profession-module-entry\.hbs/);
  assert.match(sheet,/technique-sheet-components-tab\.hbs/);
  assert.match(sheet,/et-parchment-header/);
});

test('Les descriptions FR et EN contiennent les corrections du Guide',()=>{
  const fr=JSON.parse(read('lang/fr.json')).ETERN;
  const en=JSON.parse(read('lang/en.json')).ETERN;
  assert.match(fr.TECHNIQUE.BASE_COMPONENTS.KEYS.OPPOSITION.DESCRIPTION,/3 \+ Carac\/2/);
  assert.match(fr.TECHNIQUE.BASE_COMPONENTS.CONDITIONS.CHANNELING.DESCRIPTION,/ROB/);
  assert.match(en.TECHNIQUE.BASE_COMPONENTS.KEYS.OPPOSITION.DESCRIPTION,/3 \+ Attribute\/2/);
  assert.match(en.TECHNIQUE.BASE_COMPONENTS.CONDITIONS.CHANNELING.DESCRIPTION,/ROB/);
  assert.deepEqual(Object.keys(fr.REFONTE),Object.keys(en.REFONTE));
});
