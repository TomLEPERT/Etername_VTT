/**
 * Non-régression de l'indépendance des métiers sur deux PJ et de leurs bonus.
 * Simule la persistance d'Items embarqués sans dépendre de l'interface Foundry.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { localizeProfessionComponents, findOwnedComponent } from '../module/system/professions/actor-owned-components.js';
import { collectProfessionActorBonuses } from '../module/rules/professions/actor-bonuses.js';
import { buildCharacterProfessionContext } from '../module/apps/actor/actor-sheet-context-professions.js';

const ref = 'Compendium.etername.passives.Item.P';
const keyRef = 'Compendium.etername.mechanics.Item.M';
const sourceItems = {
  [ref]: {type:'passive',name:'Esquive',img:'icons/svg/book.svg',
    system:{description:'Bonus Esquive',xpCost:0,bonuses:[{target:'saves.dodge',value:1}]},
    flags:{etername:{catalogId:'esquive'}},toObject(){return structuredClone(this.data)}},
  [keyRef]: {type:'mechanic',name:'Sprint',img:'icons/svg/book.svg',
    system:{description:'Se déplacer',xpCost:2},flags:{etername:{}},
    toObject(){return structuredClone(this.data)}}
};
for (const doc of Object.values(sourceItems)) doc.data = {
  type:doc.type,name:doc.name,img:doc.img,system:doc.system,flags:doc.flags
};
globalThis.fromUuid = async uuid => sourceItems[uuid] ?? null;
globalThis.game = {i18n:{localize:key=>key}};

function makeActor(id) {
  let idCounter=0;
  const all=[];
  const actor={id,documentName:'Actor',system:{techniques:{professionSlots:{first:'',second:''}}},
    items:{contents:all,get:key=>all.find(item=>item.id===key)},
    async createEmbeddedDocuments(type,docs){
      assert.equal(type,'Item');
      return docs.map(data=>{
        const item={id:`${id}_${++idCounter}`,uuid:`Actor.${id}.Item.${idCounter}`,
          type:data.type,name:data.name,flags:structuredClone(data.flags??{}),
          system:structuredClone(data.system??{}),parent:actor,
          toObject(){return structuredClone({type:this.type,name:this.name,
            system:this.system,flags:this.flags});},
          async update(changes){
            for(const [path,val] of Object.entries(changes)){
              const key=path.startsWith('system.')?path.slice(7):path;
              this.system[key]=structuredClone(val);
            }
          }};
        all.push(item);return item;
      });
    }};
  return actor;
}
function addProfession(actor){
  const profession={type:'profession',name:'Duelliste',flags:{},
    system:{kind:'profession',components:[
      {uuid:ref,type:'passive',name:'Esquive',bonusTarget:'saves.dodge',bonusValue:1},
      {uuid:keyRef,type:'mechanic',name:'Sprint',xpCost:2}],
    passives:[{id:ref,referenceKey:ref,isActive:true,hasActorBonuses:true,
      actorBonuses:[{id:'old',targetKey:'saves.dodge',value:1}]}],
    mechanics:[{id:keyRef,referenceKey:keyRef,name:'Sprint'}],keys:[],conditions:[],states:[]}};
  const p = actor.createEmbeddedDocuments('Item',[profession]);
  return p.then(([doc])=>{
    actor.system.techniques.professionSlots.first=doc.id;
    return doc;
  });
}

test('Deux PJ reçoivent chacun leurs propres copies de composants et le bonus Esquive',async()=>{
  const a=makeActor('A'),b=makeActor('B');
  const pa=await addProfession(a), pb=await addProfession(b);
  assert.equal(await localizeProfessionComponents(a,pa),2);
  assert.equal(await localizeProfessionComponents(b,pb),2);
  assert.equal(a.items.contents.length,3);
  assert.equal(b.items.contents.length,3);
  const aLink=pa.system.components[0], bLink=pb.system.components[0];
  assert.notEqual(aLink.uuid,bLink.uuid);
  assert.equal(aLink.sourceUuid,ref);
  assert.equal(bLink.sourceUuid,ref);
  assert.equal(aLink.actorItemId,a.items.contents[1].id);
  assert.equal(collectProfessionActorBonuses(a).saves.dodge,1);
  assert.equal(collectProfessionActorBonuses(b).saves.dodge,1);
  const aPassive=findOwnedComponent(a,aLink);
  aPassive.system.bonuses=[{target:'saves.dodge',value:3},{target:'combat.def',value:2}];
  assert.equal(collectProfessionActorBonuses(a).saves.dodge,3);
  assert.equal(collectProfessionActorBonuses(a).combat.def,2);
  assert.equal(collectProfessionActorBonuses(b).saves.dodge,1);
  assert.equal(collectProfessionActorBonuses(b).combat.def,0);
  assert.equal(sourceItems[ref].system.bonuses[0].value,1);
  assert.equal(await localizeProfessionComponents(a,pa),0, 'Idempotence');
  assert.equal(a.items.contents.length,3,'Aucune copie dupliquée');
  assert.equal(pa.system.passives[0].referenceKey,aLink.uuid);
  assert.equal(pa.system.mechanics[0].referenceKey,pa.system.components[1].uuid);
  const shown=buildCharacterProfessionContext(a);
  assert.equal(shown.professionsTab.slots[0].sections[0].entries[0].name,'Esquive');
  assert.equal(shown.professionsTab.slots[0].needsLocalCopy,false);
});

test('Migration d’un ancien métier : récupération sans suppression des passifs ni doublon',async()=>{
 const actor=makeActor('OLD'),p=await addProfession(actor);
 assert.equal(buildCharacterProfessionContext(actor).professionsTab.slots[0].needsLocalCopy,true);
 assert.equal(await localizeProfessionComponents(actor,p),2);
 assert.equal(collectProfessionActorBonuses(actor).saves.dodge,1);
 assert.equal(p.system.passives.length,1);
 assert.equal(p.system.mechanics.length,1);
});

test('Bonus historiques sans composant lié restent compatibles',async()=>{
 const actor=makeActor('LEG'),p=await addProfession(actor);
 p.system.components=[];
 assert.equal(collectProfessionActorBonuses(actor).saves.dodge,1);
});

test('Glisser-déposer un même métier sur deux fiches crée des copies vraiment séparées',async()=>{
  const { installProfessionSheetDrop } = await import('../module/apps/actor/actor-sheet-professions.js');
  class FakeSheet { async _onDropItem(){ throw new Error('Le dépôt doit être intercepté'); } }
  installProfessionSheetDrop(FakeSheet);
  const model={type:'profession',name:'Duelliste',flags:{},system:{kind:'profession',
    components:[{uuid:ref,type:'passive',name:'Esquive',xpCost:0,bonuses:[]}],
    passives:[{id:ref,referenceKey:ref,isActive:true}],keys:[],conditions:[],mechanics:[],states:[]}};
  const source={...model,uuid:'Compendium.etername.professions.Item.J',
    toObject(){return structuredClone(model)}};
  const a=makeActor('DROP_A'),b=makeActor('DROP_B');
  a.isOwner=b.isOwner=true;
  for (const actor of [a,b]) {
    actor.update=async changes => {
      for(const [path,value] of Object.entries(changes)){
        assert.match(path,/^system\.techniques\.professionSlots\./);
        actor.system.techniques.professionSlots[path.split('.').at(-1)]=value;
      }
    };
    const sheet=new FakeSheet();sheet.document=actor;sheet.render=()=>{};
    const event={target:{closest:selector => selector==='[data-profession-dropzone]'?{}:null}};
    await sheet._onDropItem(event,source);
  }
  const pA=a.items.contents.find(i=>i.type==='profession');
  const pB=b.items.contents.find(i=>i.type==='profession');
  assert.equal(a.items.contents.length,2);
  assert.equal(b.items.contents.length,2);
  assert.notEqual(pA.system.components[0].uuid,pB.system.components[0].uuid);
  assert.equal(pA.system.components[0].sourceUuid,ref);
  const passiveA=findOwnedComponent(a,pA.system.components[0]);
  passiveA.system.bonuses=[{target:'combat.def',value:5}];
  assert.equal(collectProfessionActorBonuses(a).combat.def,5);
  assert.equal(collectProfessionActorBonuses(b).combat.def,0);
  assert.equal(source.system.components[0].uuid,ref);
});
