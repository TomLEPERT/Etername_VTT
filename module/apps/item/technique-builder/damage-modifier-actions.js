/** Gestion des modificateurs de dégâts sur les fiches de techniques. */
import { updateBuilderDocument } from './helpers.js';
import { ETERNAME_ATTRIBUTES } from '../../../system/constants/attributes.js';

function readEntries(sheet) {
  return foundry.utils.deepClone(Array.from(sheet.document?.system?.damageModifiers ?? []));
}

async function saveEntries(sheet, entries, element) {
  await updateBuilderDocument(sheet, { 'system.damageModifiers': entries }, element, { renderSheet: true });
}

export function bindTechniqueDamageModifierActions(sheet, root) {
  for (const button of root.querySelectorAll('[data-action="technique-damage-add"]')) {
    if (button.dataset.boundTechniqueDamage) continue;
    button.dataset.boundTechniqueDamage = '1';
    button.addEventListener('click', async (event) => {
      event.preventDefault();
      const entries = readEntries(sheet);
      entries.push({ id: foundry.utils.randomID(), type: 'custom', attributeKey: 'strength', weaponId: '', dice: 0 });
      await saveEntries(sheet, entries, button);
    });
  }

  for (const button of root.querySelectorAll('[data-action="technique-damage-remove"]')) {
    if (button.dataset.boundTechniqueDamage) continue;
    button.dataset.boundTechniqueDamage = '1';
    button.addEventListener('click', async (event) => {
      event.preventDefault();
      const index = Number(button.dataset.entryIndex);
      const entries = readEntries(sheet);
      if (!Number.isInteger(index) || index < 0 || index >= entries.length) return;
      entries.splice(index, 1);
      await saveEntries(sheet, entries, button);
    });
  }

  for (const field of root.querySelectorAll('[data-technique-damage-field]')) {
    if (field.dataset.boundTechniqueDamage) continue;
    field.dataset.boundTechniqueDamage = '1';
    field.addEventListener('change', async () => {
      const index = Number(field.dataset.entryIndex);
      const key = String(field.dataset.techniqueDamageField ?? '');
      const entries = readEntries(sheet);
      if (!Number.isInteger(index) || !entries[index]) return;
      if (!['type', 'attributeKey', 'weaponId', 'dice'].includes(key)) return;
      const raw = field.value;
      if (key === 'type' && !['attribute', 'weapon', 'custom'].includes(raw)) return;
      if (key === 'attributeKey' && !(raw in ETERNAME_ATTRIBUTES)) return;
      if (key === 'dice') {
        const count = Number(raw);
        entries[index][key] = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
      } else {
        entries[index][key] = raw;
      }
      await saveEntries(sheet, entries, field);
    });
  }
}
