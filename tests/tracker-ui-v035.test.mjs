/**
 * Simule les contrôles des listes sans moteur DOM ni installation Foundry.
 * Vérifie le déclenchement de la sauvegarde ET du rendu après ajout/suppression.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { installBonusEntryControls } from '../module/apps/actor/actor-sheet-bonus-entries.js';
import { installManualCounterControls } from '../module/apps/actor/actor-sheet-manual-counters.js';

globalThis.foundry ??= { utils: { randomID: () => 'newCounterID' } };

function control(dataset = {}) {
  const handlers = new Map();
  return {
    dataset, disabled: false, handlers,
    addEventListener(event, handler) { handlers.set(event, handler); },
    async fire(event = 'click') { return handlers.get(event)?.(); }
  };
}

function createSheetClass() {
  return class MockSheet {
    constructor(system) {
      this.renders = 0;
      this.document = {
        isOwner: true, system,
        async update(change) {
          for (const [key, value] of Object.entries(change)) {
            if (key === 'system.manualCounters') system.manualCounters = value;
            if (key === 'system.bonusEntries') system.bonusEntries = value;
          }
        }
      };
    }
    _captureViewState() {}
    async _updateDocument(change) { await this.document.update(change); }
    async render(force) { assert.equal(force, true); this.renders++; }
  };
}

test('Ajouter un bonus le rend tout de suite et enregistre la liste entière', async () => {
  const ActorSheet = createSheetClass();
  installBonusEntryControls(ActorSheet);
  const sheet = new ActorSheet({ bonusEntries: [], manualCounters: [] });
  const add = control();
  const manager = {
    querySelector(selector) { return selector === '[data-action="bonus-add"]' ? add : null; },
    querySelectorAll() { return []; }
  };
  sheet._bindBonusEntryControls({querySelector: () => manager});
  await add.fire();
  assert.equal(sheet.document.system.bonusEntries.length, 1);
  assert.equal(sheet.renders, 1);
  assert.equal(sheet.document.system.bonusEntries[0].target, 'combat.def');
});

test('Créer un compteur affiche immédiatement un compteur à 0/1', async () => {
  const ActorSheet = createSheetClass();
  installManualCounterControls(ActorSheet);
  const sheet = new ActorSheet({ bonusEntries: [], manualCounters: [] });
  const add = control();
  const manager = {
    querySelector(selector) { return selector === '[data-action="counter-add"]' ? add : null; },
    querySelectorAll() { return []; }
  };
  sheet._bindManualCounterControls({querySelector: () => manager});
  await add.fire();
  assert.equal(sheet.document.system.manualCounters.length, 1);
  assert.deepEqual(sheet.document.system.manualCounters[0], {
    id: 'newCounterID', name: '', max: 1, current: 0
  });
  assert.equal(sheet.renders, 1);
});

test('Supprimer un bonus n’efface pas les autres lignes', async () => {
  const ActorSheet = createSheetClass();
  installBonusEntryControls(ActorSheet);
  const system = {bonusEntries: [
    {id:'a',name:'A',target:'combat.def',value:2,enabled:true},
    {id:'b',name:'B',target:'combat.prc',value:3,enabled:true}
  ]};
  const sheet = new ActorSheet(system);
  const remove = control({index:'0'});
  const rows = system.bonusEntries.map((r,i) => ({
    dataset:{bonusRow:String(i)},
    querySelector(query) {
      if (query === '[data-bonus-field="enabled"]') return { checked:r.enabled };
      return { value: r[query.match(/data-bonus-field="([a-z]+)"/)?.[1]] };
    }
  }));
  const manager = {
    querySelector: () => null,
    querySelectorAll(selector) {
      if (selector === '[data-bonus-row]') return rows;
      if (selector === '[data-action="bonus-remove"]') return [remove];
      return [];
    }
  };
  sheet._bindBonusEntryControls({querySelector: () => manager});
  await remove.fire();
  assert.deepEqual(system.bonusEntries.map(r=>r.id), ['b']);
  assert.equal(sheet.renders, 1);
});
