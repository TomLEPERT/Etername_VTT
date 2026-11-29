/**
 * Non-régression de l'onglet Métiers et des bonus multiples.
 * Les tests sont purs et ne nécessitent pas de moteur Foundry démarré.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getComponentBonuses, changeComponentBonus } from '../module/system/professions/component-bonuses.js';
import { buildComponentLink, legacyEntryFromLink, addComponentToProfession } from '../module/system/professions/linked-components.js';
import { firstAvailableProfessionSlot, nextAvailableActorProfessionSlot, findOwnedProfession } from '../module/apps/actor/actor-sheet-professions.js';
import { buildCharacterProfessionContext } from '../module/apps/actor/actor-sheet-context-professions.js';

const text = p => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('Compatibilité : un ancien bonus unique est visible sans migration destructrice', () => {
  const legacy = { bonusTarget: 'combat.def', bonusValue: 2 };
  assert.deepEqual(getComponentBonuses(legacy), [{ target: 'combat.def', value: 2 }]);
  assert.equal(legacy.bonuses, undefined);
});

test('Les bonus multiples conservent les autres lignes lors des changements', () => {
  const data = { bonuses: [{ target: 'combat.def', value: 2 },
    { target: 'combat.prc', value: 1 }, { target: 'initiative', value: 3 }] };
  const updated = changeComponentBonus(data, 1, { value: 4 });
  assert.equal(updated[0].value, 2);
  assert.equal(updated[1].value, 4);
  assert.equal(updated[2].value, 3);
  assert.equal(data.bonuses[1].value, 1);
});

test('Le métier reprend tous les bonus du passif lié pour les calculs historiques', () => {
  const component = { uuid: 'Item.passive', type: 'passive', name: 'Maîtrise',
    system: { description: 'Test', xpCost: 0, bonuses: [
      { target:'combat.def', value:2 }, { target:'combat.prc', value:1 }
    ] }};
  const link = buildComponentLink(component);
  const passive = legacyEntryFromLink(link);
  assert.equal(passive.actorBonuses.length, 2);
  assert.equal(passive.actorBonuses[0].targetKey, 'combat.def');
  assert.equal(passive.actorBonuses[1].targetKey, 'combat.prc');
  const added = addComponentToProfession({ components: [], passives: [] }, link);
  assert.equal(added['system.passives'][0].actorBonuses.length, 2);
});

test('Une case libre est sélectionnée et un troisième métier est refusé', () => {
  assert.equal(firstAvailableProfessionSlot({ first:'',second:'' }), 'first');
  assert.equal(firstAvailableProfessionSlot({ first:'abc',second:'' }), 'second');
  assert.equal(firstAvailableProfessionSlot({ first:'abc',second:'def' }), null);
});

test('Un ID de métier anciennement supprimé ne bloque pas le dépôt', () => {
  const actor = {system:{techniques:{professionSlots:{first:'missing',second:'ok'}}},
    items:{get:id => id === 'ok' ? {type:'profession'} : undefined}};
  assert.equal(nextAvailableActorProfessionSlot(actor),'first');
});

test('Un dépôt déjà présent retrouve l’Item par sa référence source', () => {
  const existing = { id:'A', type:'profession', flags:{etername:{sourceProfessionUuid:'Compendium.etername.professions.Item.123'}} };
  const actor = { items:{contents:[existing]} };
  const incoming = { uuid:'Compendium.etername.professions.Item.123', id:'123' };
  assert.equal(findOwnedProfession(actor, incoming), existing);
});

test('Les deux emplacements restent ceux du système existant', () => {
  globalThis.game = { i18n: { localize: k => k } };
  const item = { id:'profession-one', name:'Duelliste', img:'a.png',type:'profession',
    system: { kind:'profession', description:'Duelliste', profile:'Guerrier', components: [],
      passives:[{id:'legacy',name:'Esquive',description:'Esquive améliorée',xpCost:0}] }};
  const actor = { items:{contents:[item]}, system: {techniques:{professionSlots:{first:'profession-one',second:''}}} };
  const context = buildCharacterProfessionContext(actor);
  assert.equal(context.professionsTab.slots.length,2);
  assert.equal(context.professionsTab.slots[0].name,'Duelliste');
  assert.equal(context.professionsTab.slots[1].empty,true);
  assert.equal(context.professionsTab.slots[0].sections[0].entries[0].name,'Esquive');
  assert.equal(context.professionsTab.available.length,0);
});

test('Le template métier ne présente plus la source brute et le composant est multiligne', () => {
  assert.doesNotMatch(text('templates/item/partials/profession-sheet-content.hbs'), /system\.sourceText/);
  assert.doesNotMatch(text('templates/item/partials/component-sheet-content.hbs'), /BONUS_NOTE/);
  assert.match(text('templates/item/partials/component-sheet-content.hbs'), /data-component-bonus-field/);
});

test('Le nouvel onglet est déclaré ET préchargé', () => {
  assert.match(text('templates/actor/character-sheet.hbs'), /actor\/tabs\/professions\.hbs/);
  assert.match(text('module/etername.js'), /actor\/tabs\/professions\.hbs/);
  assert.match(text('templates/actor/parts/tabs.hbs'), /data-tab="professions"/);
});
