/**
 * Tests de non-régression : statistiques, compteurs et accès rapide retiré.
 * Contrôlent les règles pures et la connexion statique des éléments de fiche,
 * sans prétendre exécuter une instance Foundry.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeManualCounter, adjustManualCounter } from '../module/system/actors/manual-counters.js';
import { buildTechniqueSlotBudget } from '../module/system/techniques/slot-budget-service.js';
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

globalThis.game ??= { i18n: { localize: (key) => key } };

test('Un compteur ne peut pas descendre sous zéro ou dépasser son maximum', () => {
  const source = [{ id: 'a', name: 'KI', current: 2, max: 3 }, { id: 'b', name: 'Charges', current: 1, max: 4 }];
  assert.equal(adjustManualCounter(source, 'a', 20)[0].current, 3);
  assert.equal(adjustManualCounter(source, 'a', -20)[0].current, 0);
  assert.equal(adjustManualCounter(source, 'a', 1)[1].current, 1);
  assert.equal(source[0].current, 2, 'Les données sources ne doivent pas changer');
});

test('Réduire le maximum ajuste correctement la valeur courante', () => {
  assert.deepEqual(normalizeManualCounter({ id: 'x', name: 'Rage', max: 2, current: 9 }),
    { id: 'x', name: 'Rage', max: 2, current: 2 });
  assert.equal(normalizeManualCounter({ max: -4, current: -5 }).max, 1);
  assert.equal(normalizeManualCounter({ max: -4, current: -5 }).current, 0);
});

test('Le schéma personnage garde les bonus et ajoute une liste de compteurs indépendante', () => {
  const code = read('module/models/actor/character.js');
  assert.match(code, /bonusEntries: createBonusEntriesSchema\(\)/);
  assert.match(code, /manualCounters: createManualCountersSchema\(\)/);
  assert.match(read('module/apps/actor/actor-sheet-context-core.js'), /prepareManualCountersContext\(actor\)/);
});

test('Les boutons de bonus et de compteur reconstruisent la liste après ajout ou suppression', () => {
  const code = read('module/apps/actor/actor-sheet-bonus-entries.js');
  assert.match(code, /commitBonusRows\(this, rows, element, rerender\)/);
  assert.match(code, /if \(rerender\) await sheet\.render\(true\)/);
  assert.match(read('module/apps/actor/actor-sheet-manual-counters.js'), /await this\.render\(true\)/);
  assert.match(read('module/apps/actor/actor-sheet-render.js'), /_bindManualCounterControls\(root\)/);
});

test('Panneaux visibles et champs bonus traités hors autosave des tableaux à index', () => {
  const stats = read('templates/actor/tabs/stats.hbs');
  const bonus = read('templates/actor/parts/stats/bonus-entries.hbs');
  assert.match(stats, /class="etern-tracker-grid"/);
  assert.match(stats, /manual-counters\.hbs/);
  assert.match(bonus, /data-bonus-field="name"/);
  assert.doesNotMatch(bonus, /name="system\.bonusEntries\./);
  assert.match(read('styles/actor/stats/bonus-counters.css'), /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/);
});

test('Slots: trois libres et aucune vignette obsolète dans la fiche', () => {
  assert.deepEqual(buildTechniqueSlotBudget({statistics:[]}).baseSlots,{range:0,duration:0,free:3,total:3});
  const sheet = read('templates/item/partials/technique-sheet-power-tab.hbs');
  assert.doesNotMatch(sheet, /ETERN\.TECHNIQUE\.SLOTS\.(RANGE_COUNT|DURATION_COUNT|BASE_PATTERN)/);
  assert.match(sheet,/usedStatisticSlots/);
});

test('Accès rapide : contrôles masqués sans détruire les anciennes données', () => {
  assert.doesNotMatch(read('templates/item/partials/technique-sheet-general-tab.hbs'), /system\.prepared/);
  assert.doesNotMatch(read('templates/actor/tabs/techniques.hbs'), /toggle-technique-prepared/);
  assert.doesNotMatch(read('templates/item/partials/profession-module-entry.hbs'), /data-builder-path="isQuickAccess"/);
  assert.doesNotMatch(read('templates/item/partials/heritage-sheet-content.hbs'), /name="system.prepared"/);
  assert.match(read('module/models/item/fields.js'), /isQuickAccess/);
});

test('Les chaînes FR/EN des nouveaux compteurs sont complètes', () => {
  const fr = JSON.parse(read('lang/fr.json')).ETERN;
  const en = JSON.parse(read('lang/en.json')).ETERN;
  assert.deepEqual(Object.keys(fr.COUNTERS).sort(), Object.keys(en.COUNTERS).sort());
  assert.deepEqual(Object.keys(fr.BONUS_ENTRIES).sort(), Object.keys(en.BONUS_ENTRIES).sort());
});
