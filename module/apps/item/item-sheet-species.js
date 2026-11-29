/**
 * Fiche Item d'espèce : catalogue des clés et éditeur de bonus directs.
 * Les choix culturels ne sont pas imposés par la fiche d'espèce.
 * Les modifications d'entrées passent par Item.update, jamais par le DOM seul.
 */
import { ETERNAME_SPECIES } from '../../system/constants/species.js';
import { SUPPORTED_ENCHANTMENT_ACTOR_TARGETS } from '../../system/enchantments/supported-targets.js';
import { ETERNAME_ATTRIBUTES } from '../../system/constants/attributes.js';

function targetLabel(key) {
  const [kind, attribute] = String(key).split('.');
  if (kind === 'attributesValue' || kind === 'attributesIndex' || kind === 'attributesDice') {
    const category = game.i18n.localize(`ETERN.BONUS_UI.TARGET_${kind.toUpperCase()}`);
    return `${game.i18n.localize(ETERNAME_ATTRIBUTES[attribute]?.label || attribute)} · ${category}`;
  }
  return key;
}

export function buildSpeciesSheetContext(item) {
  if (item.type !== 'species') return {};
  const speciesKey = String(item.system?.speciesKey ?? '');
  return {
    speciesKeyChoices: Object.entries(ETERNAME_SPECIES).map(([id, key]) => ({
      id,
      name: game.i18n.localize(key),
      selected: id === speciesKey
    })),
    speciesBonuses: (item.system?.actorBonuses ?? []).map((bonus, index) => ({
      index,
      targetKey: bonus.targetKey,
      value: bonus.value,
      targets: SUPPORTED_ENCHANTMENT_ACTOR_TARGETS.map((target) => ({
        key: target, label: targetLabel(target), selected: target === bonus.targetKey
      }))
    }))
  };
}

export function bindSpeciesSheetListeners(sheet, root) {
  if (sheet.item.type !== 'species') return;
  const updateEntries = async (transform) => {
    const current = (sheet.item.system?.actorBonuses ?? []).map((bonus) => ({
      targetKey: String(bonus.targetKey ?? ''), value: Number(bonus.value ?? 0)
    }));
    await sheet.item.update({ 'system.actorBonuses': transform(current) });
    sheet.render(false);
  };
  root.querySelector('[data-species-add-bonus]')?.addEventListener('click', (e) => {
    e.preventDefault();
    void updateEntries((entries) => [...entries, { targetKey: 'hpMax', value: 1 }]);
  });
  for (const field of root.querySelectorAll('[data-species-bonus-index]')) {
    field.addEventListener('change', async () => {
      const index = Number(field.dataset.speciesBonusIndex);
      const fieldName = field.dataset.speciesBonusField;
      if (!Number.isInteger(index) || !['targetKey', 'value'].includes(fieldName)) return;
      const value = fieldName === 'value' ? (Number(field.value) || 0) : field.value;
      await updateEntries((entries) => {
        if (entries[index]) entries[index][fieldName] = value;
        return entries;
      });
    });
  }
  for (const button of root.querySelectorAll('[data-species-delete-bonus]')) {
    button.addEventListener('click', (e) => {
      e.preventDefault();
      const index = Number(button.dataset.speciesDeleteBonus);
      void updateEntries((entries) => entries.filter((_, i) => i !== index));
    });
  }
}
