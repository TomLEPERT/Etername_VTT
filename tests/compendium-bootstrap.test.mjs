/** Test de la logique de premier chargement des compendiums, hors Foundry.
 * Les doubles d'API n'attestent pas du comportement réel du serveur Foundry v14.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { initializeDefaultCompendiums } from '../module/system/compendiums/bootstrap.js';

function mockPack() {
  const docs=[];
  return {
    locked: true,
    getIndex: async () => ({ size: docs.length }),
    getDocuments: async () => docs,
    configure: async function({ locked }) { this.locked=locked; },
    docs
  };
}

test('compendiums : synchroniser les catalogues sans recréer les entrées existantes', async () => {
  const ids=['weapons-natural','weapons-sidearm','weapons-wooden','weapons-mechanical','armors','shields','species'];
  const packs=new Map(ids.map(id=>[`etername.${id}`,mockPack()]));
  const prior={game:globalThis.game,Item:globalThis.Item,fetch:globalThis.fetch,ui:globalThis.ui};
  const calls=[];
  globalThis.game={packs,i18n:{format:(k)=>k}};
  globalThis.Item={implementation:{updateDocuments:async()=>[],createDocuments:async(data,{pack})=>{
    assert.equal(packs.get(pack).locked,false);
    packs.get(pack).docs.push(...data.map((obj)=>({...obj, getFlag:(ns,k)=>obj.flags?.[ns]?.[k]})));
    calls.push(pack);
    return data;
  }}};
  globalThis.fetch=async(url)=>({ok:true,json:async()=>url.endsWith('species.json')?[{name:'Humain',type:'species',flags:{etername:{catalogId:'species.human',catalogRevision:2}}}]:[{name:'Épée',type:'weapon',flags:{etername:{catalogId:'weapon.sword',catalogRevision:2}}}]});
  globalThis.ui={notifications:{warn:()=>assert.fail('Unexpected warning')}};
  try {
    await initializeDefaultCompendiums();
    assert.deepEqual(calls,ids.map(id=>`etername.${id}`));
    assert.ok([...packs.values()].every(pack=>pack.locked));
    await initializeDefaultCompendiums();
    assert.equal(calls.length,ids.length);
  } finally {
    for(const [name,value] of Object.entries(prior)) globalThis[name]=value;
  }
});
