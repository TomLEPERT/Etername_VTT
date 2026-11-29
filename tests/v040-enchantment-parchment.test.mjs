/**
 * Contrôles de non-régression de la refonte visuelle des enchantements.
 * Les tests vérifient que la nouvelle interface reste branchée sur tous les champs
 * et événements de l'ancien moteur, sans changer la persistance des effets.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const panel = read('templates/item/partials/enchantment-panel.hbs');
const editor = read('templates/item/partials/enchantment-entry-editor.hbs');
const listeners = read('module/apps/item/item-sheet-enchantments.js');
const css = read('styles/item/enchantment-sheet-parchment.css');
const dialogCss = read('styles/item/enchantment-dialog-parchment.css');
const index = read('styles/item/index.css');

test('socle : les paramètres et le résumé de capacité sont conservés', () => {
  for (const field of ['baseQuality', 'customPrefixMax', 'customSuffixMax', 'notes']) {
    assert.ok(panel.includes(`system.enchanting.${field}`), `Champ perdu : ${field}`);
  }
  for (const stat of ['prefixUsed', 'prefixMax', 'suffixUsed', 'suffixMax', 'curseCount', 'totalMagicWeight']) {
    assert.ok(panel.includes(`enchantingSummary.${stat}`), `Résumé perdu : ${stat}`);
  }
  assert.match(panel, /enchantingDerivedSummary\.extraPills/);
});

test('les actions ajout, retrait et catalyseur restent connectées aux événements', () => {
  const actions = [
    'enchantment-open-dialog', 'enchantment-add-entry', 'enchantment-remove-entry',
    'enchantment-add-actor-bonus', 'enchantment-remove-actor-bonus',
    'enchantment-add-item-bonus', 'enchantment-remove-item-bonus'
  ];
  for (const action of actions) {
    assert.ok((panel + editor).includes(`data-action="${action}"`), `Bouton absent : ${action}`);
    assert.ok(listeners.includes(`data-action="${action}"`), `Gestionnaire absent : ${action}`);
  }
});

test('les champs des affixes et des bonus multiples sont toujours éditables', () => {
  for (const field of ['label', 'rank', 'magicWeight', 'locked', 'tagsText', 'family', 'side', 'description']) {
    assert.ok(editor.includes(`.${field}`), `Champ absent : ${field}`);
  }
  for (const kind of ['actorBonuses', 'itemBonuses']) {
    for (const key of ['targetKey', 'value', 'notes']) {
      assert.ok(editor.includes(`${kind}.{{bonus.index}}.${key}`), `${kind}.${key}`);
    }
  }
  assert.match(panel, /enchantment-entry-editor\.hbs/);
  assert.match(panel, /enchantingSections/);
});

test('le thème parchemin est inclus et encadre tous les panneaux sans affecter les autres fiches', () => {
  assert.ok(index.includes('enchantment-sheet-parchment.css'));
  assert.ok(index.includes('enchantment-dialog-parchment.css'));
  assert.match(panel, /class="et-enchant"/);
  assert.match(css, /\.etername-item-sheet \.et-enchant/);
  assert.match(css, /--en-paper: #eeeae1/);
  assert.match(css, /color: #30271e/);
  assert.match(dialogCss, /\.etername-enchantment-dialog__main/);
  assert.doesNotMatch(css, /(?:url\(|@import)/);
});

test('les libellés des nouveaux panneaux existent dans les deux langues', () => {
  const fr = JSON.parse(read('lang/fr.json'));
  const en = JSON.parse(read('lang/en.json'));
  for (const language of [fr, en]) {
    for (const key of ['OVERVIEW', 'USE_CATALYST', 'PREFIXES', 'SUFFIXES', 'CURSES', 'NOTES']) {
      assert.equal(typeof language.ETERN.ENCHANTING[key], 'string');
    }
  }
});
