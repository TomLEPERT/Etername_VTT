/** Non-régression : ajout/suppression et modifications d'invocation sans réouverture. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { updateInvocationPowerBoons } from '../module/apps/item/item-sheet-invocations.js';

const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('le bouton Ajouter est aligné à droite du titre dans sa propre fiche', () => {
  const template = source('templates/item/partials/invocation-sheet-content.hbs');
  const style = source('styles/item/techniques/invocation.css');
  assert.match(template, /sheet-card-head--split invocation-power-boon-head/);
  assert.match(style, /invocation-power-boon-head.*sheet-action-button/);
  assert.match(style, /justify-content:\s*space-between/);
});

test('les données d\u2019invocation rafraîchissent le résumé après validation', () => {
  const autosave = source('module/apps/item/item-sheet-autosave.js');
  for (const token of ['system.size', 'system.baseCreationXp', 'system.techniqueId',
    'system.attributes.', 'system.thresholds.']) assert.ok(autosave.includes(token));
  assert.match(autosave, /document\?\.type === 'invocation'/);
  assert.match(autosave, /return true;/);
});

function makeSheet() {
  const history = [];
  const document = {isOwner:true,system:{powerBoons:[]}};
  const sheet = {
    document,
    _documentUpdateQueue:Promise.resolve(),
    _captureViewState(control){history.push(['capture',control]);},
    async _updateItemDocument(payload,control,opts){
      // Microtâche artificielle pour reproduire deux clics rapprochés.
      await Promise.resolve();
      document.system.powerBoons = structuredClone(payload['system.powerBoons']);
      history.push(['saved',document.system.powerBoons.length,opts.renderSheet]);
      await sheet.render(false);
    },
    async render(){history.push(['render']);}
  };
  return {sheet,history};
}

test('ajout immédiat, même avec deux clics rapprochés, sans perdre de bonus', async () => {
  globalThis.foundry ??= {utils:{deepClone:structuredClone}};
  const {sheet,history}=makeSheet();
  const add=(id)=>updateInvocationPowerBoons(sheet,{id},(rows)=>{rows.push({id,type:'hp'});return true;});
  await Promise.all([add('a'),add('b')]);
  assert.deepEqual(sheet.document.system.powerBoons.map(x=>x.id),['a','b']);
  assert.equal(history.filter(([type])=>type==='render').length,2);
});

test('modifier puis supprimer ne touche pas les autres bonus et rafraîchit', async () => {
  globalThis.foundry ??= {utils:{deepClone:structuredClone}};
  const {sheet,history}=makeSheet();
  sheet.document.system.powerBoons=[{id:'a',type:'hp'},{id:'b',type:'def'}];
  await updateInvocationPowerBoons(sheet,{},rows=>{rows[0].type='damage';return true;});
  await updateInvocationPowerBoons(sheet,{},rows=>{rows.splice(1,1);return true;});
  assert.deepEqual(sheet.document.system.powerBoons,[{id:'a',type:'damage'}]);
  assert.equal(history.filter(([type])=>type==='render').length,2);
});
