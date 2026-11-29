/**
 * Vérifie l'édition monolingue des créations et la traduction des armes du catalogue.
 * Ce test porte sur les données de présentation, indépendamment du moteur Foundry.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { getWeaponEditorLanguage } from '../module/system/i18n/weapon-editor-language.js';
import { localizeWeaponName } from '../module/system/i18n/catalog-weapon-names.js';

const official = {
  type: 'weapon', name: 'Main nue', flags: { etername: { catalogId: 'weapon.unarmed' } },
  system: { nameEn: 'Unarmed', skills: [
    { name: 'Auto-défense', nameEn: 'Self-Defense', description: 'Bonus +2 DEF', descriptionEn: '+2 DEF bonus' }
  ] }
};
const custom = {
  type: 'weapon', name: 'Arme personnelle', system: { nameEn: 'Legacy field',
    skills: [{ name: 'Coup personnel', nameEn: 'Hidden legacy', description: 'En français', descriptionEn: 'Legacy translation' }] }
};

test('une arme officielle utilise une seule version éditable selon la langue', () => {
  const french = getWeaponEditorLanguage(official, 'fr');
  const english = getWeaponEditorLanguage(official, 'en');
  assert.deepEqual([french.nameField, french.name], ['name', 'Main nue']);
  assert.deepEqual([english.nameField, english.name], ['system.nameEn', 'Unarmed']);
  assert.deepEqual([french.skills[0].nameField, french.skills[0].name], ['system.skills.0.name', 'Auto-défense']);
  assert.deepEqual([english.skills[0].nameField, english.skills[0].name], ['system.skills.0.nameEn', 'Self-Defense']);
  assert.deepEqual([english.skills[0].descriptionField, english.skills[0].description],
    ['system.skills.0.descriptionEn', '+2 DEF bonus']);
});

test('une arme personnelle conserve le texte libre saisi, même en anglais', () => {
  const editor = getWeaponEditorLanguage(custom, 'en');
  assert.equal(editor.nameField, 'name');
  assert.equal(editor.name, 'Arme personnelle');
  assert.equal(editor.skills[0].nameField, 'system.skills.0.name');
  assert.equal(editor.skills[0].name, 'Coup personnel');
  assert.equal(editor.skills[0].descriptionField, 'system.skills.0.description');
  assert.equal(editor.skills[0].description, 'En français');
  globalThis.game = { i18n: { lang: 'en' } };
  assert.equal(localizeWeaponName(custom), 'Arme personnelle');
  assert.equal(localizeWeaponName(official), 'Unarmed');
});

test('la fiche arme présente un seul nom et une seule description par compétence', () => {
  const source = readFileSync(resolve(import.meta.dirname, '../templates/item/partials/weapon-sheet-content.hbs'), 'utf8');
  assert.equal((source.match(/<input[^>]*name="\{\{skill\.nameField\}\}"/g) ?? []).length, 1);
  assert.equal((source.match(/<textarea[^>]*name="\{\{skill\.descriptionField\}\}"/g) ?? []).length, 1);
  assert.doesNotMatch(source, /\(FR\)|\(EN\)|ETERN\.WEAPON_UI\.NAME_EN/);
});
