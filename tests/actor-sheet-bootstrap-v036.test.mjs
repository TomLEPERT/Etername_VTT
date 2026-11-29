/**
 * Tests de chargement de la fiche personnage avec un socle minimal Foundry.
 * Vérifie que ses installateurs de contrôles sont réellement importés et installés.
 * N'exécute pas de rendu DOM ou d'instance Foundry complète.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

test('La fiche personnage importe et installe les contrôles des compteurs', async () => {
  globalThis.foundry = {
    applications: {
      api: { HandlebarsApplicationMixin: (Base) => Base },
      sheets: { ActorSheetV2: class { static DEFAULT_OPTIONS = {}; static PARTS = {}; } }
    }
  };
  const { CharacterSheet } = await import('../module/apps/actor/actor-sheet.js');
  assert.equal(typeof CharacterSheet.prototype._bindManualCounterControls, 'function');
  assert.equal(typeof CharacterSheet.prototype._bindBonusEntryControls, 'function');
  assert.equal(typeof CharacterSheet.prototype._bindAutosaveFields, 'function');
});
