/** Non-régression des équipements et actions de techniques ; vérifications hors Foundry. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { unpackLog } from './compendium-leveldb.test.mjs';
const root = new URL('../', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('system.json',root)));
for (const [id,expected,type] of [
  ['consumables',12,'consumable'],['tools',16,'tool'],['objects',16,'object'],
  ['engineering-materials',3,'material']]) {
  test(`catalogue ${id} : données séparées et intégrées`, () => {
    const catalogue=JSON.parse(readFileSync(new URL(`data/catalog/${id}.json`,root)));
    const pack=unpackLog(readFileSync(new URL(`packs/${id}/000003.log`,root)));
    assert.equal(catalogue.length,expected);
    assert.equal(pack.length,expected);
    assert.ok(pack.every(item=>item.type===type));
    assert.ok(manifest.packs.some(entry=>entry.name===id));
    assert.deepEqual(new Set(pack.map(item=>item.flags.etername.catalogId)),
      new Set(catalogue.map(item=>item.flags.etername.catalogId)));
  });
}
test('catalogue historique absent du manifeste',()=>{
  assert.equal(manifest.packs.some(entry=>entry.name==='items'),false);
  assert.equal(existsSync(new URL('packs/items/',root)),false);
});
test('actions techniques et invocation raccordées au nouveau panneau',()=>{
  const sheet=readFileSync(new URL('templates/actor/tabs/techniques.hbs',root),'utf8');
  const bindings=readFileSync(new URL('module/apps/actor/techniques/bindings.js',root),'utf8');
  const actions=readFileSync(new URL('module/apps/actor/techniques/invocation-actions.js',root),'utf8');
  for(const action of ['use-technique-item','create-invocation-technique']) {
    assert.ok(sheet.includes(`data-action="${action}"`));
    assert.ok(bindings.includes(`data-action="${action}"`));
  }
  assert.ok(actions.includes('_onCreateInvocationTechnique'));
});
test('copie locale des Items avant édition',()=>{
  const code=readFileSync(new URL('module/system/drag-drop.js',root),'utf8');
  assert.ok(code.includes('delete itemData._id'));
  assert.ok(code.includes('actor.createEmbeddedDocuments("Item", [itemData])'));
});
