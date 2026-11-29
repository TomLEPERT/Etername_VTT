/**
 * Tests de non-régression de la v0.3.3, sans instance Foundry :
 * compendiums, sélection locale des héritages et bibliothèque de techniques.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getOwnedTechniqueComponents, canAddTechniqueComponent } from '../module/system/techniques/owned-component-sources.js';
import { buildHeritageChoices, selectHeritage, findHeritageInSlot } from '../module/system/heritages/selection-service.js';

const root = new URL('../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const catalog = JSON.parse(read('data/catalog/heritages.json'));

function actor(id = 'A') {
  const items = [];
  let next = 0;
  return {id, isOwner:true, items: {contents:items, get:uid=>items.find(i=>i.id===uid)},
    async createEmbeddedDocuments(type, docs) {
      assert.equal(type,'Item');
      return docs.map(data => {
        const result = { id:`local_${++next}`, type:data.type, name:data.name, flags:data.flags,
          system:structuredClone(data.system), async update(change){
            for(const [key,value] of Object.entries(change)) if(key==='system.active') this.system.active=value;
          }};
        items.push(result);return result;
      });
    },
    async updateEmbeddedDocuments(type,changes) {
      assert.equal(type,'Item');
      for(const change of changes) {
        const item=this.items.get(change._id);
        if(item) item.system.active=change['system.active'];
      }
    }};
}

test('Espèces officielles : chaque espèce possède ses deux héritages indépendants',()=>{
  const species=JSON.parse(read('data/catalog/species.json'));
  for (const entry of species) {
    const key=entry.system.speciesKey;
    assert.ok(catalog.some(i=>i.flags.etername.speciesKey===key && i.flags.etername.heritageVariant==='ancestral'),key);
    assert.ok(catalog.some(i=>i.flags.etername.speciesKey===key && i.flags.etername.heritageVariant==='cultural'),key);
  }
  assert.equal(catalog.length,25);
  assert.equal(new Set(catalog.map(i=>i.flags.etername.catalogId)).size,25);
  assert.ok(catalog.every(i=>i.type==='heritage' && i.system.passives.length===1));
});

test('Deux personnages peuvent choisir le même héritage sans partager leurs données',async()=>{
  const human=catalog.find(i=>i.flags.etername.catalogId==='heritage.human.ancestral');
  const source={...human,uuid:'Compendium.etername.heritages.Item.H',toObject(){return structuredClone(human)}};
  globalThis.fromUuid=async uuid=>uuid===source.uuid?source:null;
  const a=actor('A'),b=actor('B');
  assert.equal(await selectHeritage(a,'ancestral',source.uuid),true);
  assert.equal(await selectHeritage(b,'ancestral',source.uuid),true);
  assert.equal(findHeritageInSlot(a,'ancestral').system.active,true);
  findHeritageInSlot(a,'ancestral').system.passives[0].description='Personnalisé';
  assert.notEqual(findHeritageInSlot(b,'ancestral').system.passives[0].description,'Personnalisé');
  assert.notEqual(source.system.passives[0].description,'Personnalisé');
  assert.equal(await selectHeritage(a,'ancestral',''),true);
  assert.equal(findHeritageInSlot(a,'ancestral'),null);
  assert.equal(a.items.contents.length,1,'Ancienne copie conservée');
  assert.equal(await selectHeritage(a,'ancestral',source.uuid),true);
  assert.equal(a.items.contents.length,1,'Réactivation sans doublon');
});

test('Les menus culturels permettent de choisir une culture différente de l’espèce',()=>{
  const candidates=catalog.map((doc,index)=>({uuid:`Compendium.etername.heritages.Item.${index}`,
    name:doc.name,flags:doc.flags}));
  const choices=buildHeritageChoices(candidates,actor(),'cultural',key=>key);
  assert.equal(choices.filter(c=>c.uuid).length,10);
  assert.ok(choices.some(c=>c.name.includes('Rohrk')));
});

test('Composants disponibles : uniquement les métiers sélectionnés et les acquis indépendants',()=>{
  const items=[
    {id:'p1',type:'profession',name:'Duelliste',system:{components:[{uuid:'Actor.A.Item.k1',actorItemId:'k1'}]}},
    {id:'p2',type:'profession',name:'Brute',system:{components:[{uuid:'Actor.A.Item.k2',actorItemId:'k2'}]}},
    {id:'k1',type:'mechanic',name:'Style',system:{xpCost:2}},
    {id:'k2',type:'mechanic',name:'Violence',system:{xpCost:4}},
    {id:'k3',type:'condition',name:'Appris',system:{xpCost:3}}
  ];
  const owner={items:{contents:items}};
  const choices=getOwnedTechniqueComponents(owner,['p1']);
  assert.deepEqual(choices.map(x=>x.id),['k1','k3']);
  assert.equal(choices[0].origin,'Duelliste');
  assert.equal(choices[1].isIndependentlyLearned,true);
});

test('Limites 2 conditions, 3 mécaniques, 1 état et protection des doublons',()=>{
  assert.equal(canAddTechniqueComponent({conditions:[{},{}]},'conditions','id'),false);
  assert.equal(canAddTechniqueComponent({mechanics:[{},{},{}]},'mechanics','id'),false);
  assert.equal(canAddTechniqueComponent({states:[{}]},'states','id'),false);
  assert.equal(canAddTechniqueComponent({keys:[{sourceEntryId:'K'}]},'keys','K'),false);
  assert.equal(canAddTechniqueComponent({mechanics:[{}]},'mechanics','another'),true);
});

test('La nouvelle feuille affiche six onglets sur une ligne et réactive le constructeur',()=>{
  assert.match(read('styles/actor/tabs.css'),/\.etername-sheet > \.sheet-tabs \{ grid-template-columns: repeat\(6, minmax\(0, 1fr\)\)/);
  assert.match(read('templates/actor/tabs/techniques.hbs'),/data-action="create-technique-item"/);
  assert.match(read('templates/item/item-sheet-shell.hbs'),/technique-sheet-content\.hbs/);
  assert.match(read('module/apps/item/item-sheet-controller.js'),/bindTechniqueBuilderListeners\(sheet, root\)/);
});
