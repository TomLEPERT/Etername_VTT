/**
 * Extension de fiche item : Item sheet invocations.
 *
 * Responsabilités :
 * - préparer ou synchroniser la section correspondante de l’ItemSheetV2 ;
 * - gérer les actions utilisateur liées à l’item affiché ;
 * - éviter de mélanger rendu, règles et persistance dans un même bloc.
 *
 * Ce fichier doit rester spécialisé par section de fiche item.
 */

import { createOrSyncInvocationActor, getLinkedInvocationActor, syncInvocationActorFromProfile } from '../../system/techniques/invocation-actor-service.js';
import { normalizeInvocationPowerBonusTarget, normalizeInvocationPowerBonusType } from '../../system/techniques/invocation-definitions.js';

export function bindInvocationBuilderListeners(sheet, root) {
  if (!root) return;
  bindInvocationActorButtons(sheet, root);
  bindAddPowerBoonButton(sheet, root);
  bindRemovePowerBoonButtons(sheet, root);
  bindPowerBoonFields(sheet, root);
}

function bindInvocationActorButtons(sheet, root) {
  bindButton(root, '[data-action="invocation-create-actor"]', 'boundInvocationCreateActor', async (event) => {
    event.preventDefault();
    if (!sheet.document.isOwner || !sheet.document.parent?.isOwner) return;
    const actor = await createOrSyncInvocationActor(sheet.document.parent, sheet.document);
    if (actor) actor.sheet?.render(true);
    sheet.render(false);
  });

  bindButton(root, '[data-action="invocation-sync-actor"]', 'boundInvocationSyncActor', async (event) => {
    event.preventDefault();
    if (!sheet.document.isOwner || !sheet.document.parent?.isOwner) return;
    const linkedActor = getLinkedInvocationActor(sheet.document);
    if (!linkedActor) {
      ui.notifications?.warn?.(game.i18n.localize('ETERN.INVOCATION.ACTOR.MISSING'));
      return;
    }
    await syncInvocationActorFromProfile(linkedActor, sheet.document.parent, sheet.document);
    linkedActor.sheet?.render(false);
    sheet.render(false);
  });

  bindButton(root, '[data-action="invocation-open-actor"]', 'boundInvocationOpenActor', async (event) => {
    event.preventDefault();
    const linkedActor = getLinkedInvocationActor(sheet.document);
    if (!linkedActor) {
      ui.notifications?.warn?.(game.i18n.localize('ETERN.INVOCATION.ACTOR.MISSING'));
      return;
    }
    linkedActor.sheet?.render(true);
  });
}

function bindButton(root, selector, datasetKey, handler) {
  for (const button of root.querySelectorAll(selector)) {
    if (button.dataset[datasetKey] === '1') continue;
    button.dataset[datasetKey] = '1';
    button.addEventListener('click', handler);
  }
}

/**
 * Enregistre atomiquement le tableau de bonus et rafraîchit résumé et lignes.
 * La file commune évite qu'un second clic reparte d'un tableau obsolète.
 * @param {object} sheet - Fiche Item Foundry V14.
 * @param {HTMLElement} control - Contrôle ayant déclenché l'édition.
 * @param {(entries: object[]) => boolean} modify - Modification de la copie.
 * @returns {Promise<void>}
 */
export function updateInvocationPowerBoons(sheet, control, modify) {
  if (!sheet?.document?.isOwner) return Promise.resolve();
  // La file dédiée est installée immédiatement, avant tout await.
  // Deux clics rapprochés ne lisent ainsi jamais la même ancienne liste.
  const previous = sheet._invocationPowerBoonQueue ?? Promise.resolve();
  const task = previous.catch(() => {}).then(async () => {
    if (sheet._documentUpdateQueue) await sheet._documentUpdateQueue.catch(() => {});
    const entries = foundry.utils.deepClone(sheet.document.system?.powerBoons ?? []);
    if (!modify(entries)) return;

    if (typeof sheet._updateItemDocument === 'function') {
      await sheet._updateItemDocument({ 'system.powerBoons': entries }, control, {
        renderSheet: true,
        renderParentActor: true
      });
      return;
    }
    sheet._captureViewState?.(control);
    await sheet.document.update({ 'system.powerBoons': entries }, { render: false });
    await sheet.render(false);
    sheet.document.parent?.sheet?.render(false);
  });
  sheet._invocationPowerBoonQueue = task;
  return task;
}

function bindAddPowerBoonButton(sheet, root) {
  for (const button of root.querySelectorAll('[data-action="invocation-add-power-boon"]')) {
    if (button.dataset.boundInvocationAddPowerBoon === '1') continue;
    button.dataset.boundInvocationAddPowerBoon = '1';
    button.addEventListener('click', async (event) => {
      event.preventDefault();
      await updateInvocationPowerBoons(sheet, button, (entries) => {
        entries.push({ id: foundry.utils.randomID(), type: 'hp', notes: '' });
        return true;
      });
    });
  }
}

function bindRemovePowerBoonButtons(sheet, root) {
  for (const button of root.querySelectorAll('[data-action="invocation-remove-power-boon"]')) {
    if (button.dataset.boundInvocationRemovePowerBoon === '1') continue;
    button.dataset.boundInvocationRemovePowerBoon = '1';
    button.addEventListener('click', async (event) => {
      event.preventDefault();
      const entryIndex = Number(button.dataset.entryIndex ?? -1);
      await updateInvocationPowerBoons(sheet, button, (entries) => {
        if (!Number.isInteger(entryIndex) || entryIndex < 0 || entryIndex >= entries.length) return false;
        entries.splice(entryIndex, 1);
        return true;
      });
    });
  }
}

function bindPowerBoonFields(sheet, root) {
  for (const field of root.querySelectorAll('[data-invocation-power-boon-field]')) {
    if (field.dataset.boundInvocationPowerBoonField === '1') continue;
    field.dataset.boundInvocationPowerBoonField = '1';
    field.addEventListener('change', async () => {
      const entryIndex = Number(field.dataset.entryIndex ?? -1);
      const entryField = String(field.dataset.entryField ?? '').trim();
      const value = field.value ?? '';
      await updateInvocationPowerBoons(sheet, field, (entries) => {
        const entry = Number.isInteger(entryIndex) ? entries[entryIndex] : null;
        if (!entry || !['type', 'target', 'notes'].includes(entryField)) return false;
        if (entryField === 'type') {
          entry.type = normalizeInvocationPowerBonusType(value || 'hp');
          entry.target = normalizeInvocationPowerBonusTarget(entry.type, entry.target ?? '');
        } else if (entryField === 'target') {
          entry.target = normalizeInvocationPowerBonusTarget(entry.type ?? 'hp', value);
        } else {
          entry.notes = value;
        }
        return true;
      });
    });
  }
}
