/**
 * Contrôles des lignes de bonus d'un composant passif.
 * Une seule opération document par interaction (ArrayField entier).
 * Ne touche pas aux composants déjà référencés dans d'autres documents ;
 * ils sont rafraîchis explicitement depuis la fiche de métier.
 */
import { changeComponentBonus, getComponentBonuses } from '../../system/professions/component-bonuses.js';

/** Raccorde les contrôles aux mises à jour persistantes du document Foundry. */
export function bindComponentBonusActions(sheet, root) {
  if (sheet.item?.type !== 'passive') return;
  const panel = root.querySelector('.et-component-bonuses');
  if (!panel) return;
  let queue = Promise.resolve();
  const update = (mutation, element) => {
    queue = queue.catch(console.error).then(async () => {
      if (!sheet.isEditable) return;
      const current = getComponentBonuses(sheet.item.system);
      const next = mutation(current);
      if (!next) return;
      // Vider les valeurs historiques évite de ressusciter un bonus supprimé.
      await sheet._updateItemDocument({
        'system.bonuses': next,
        'system.bonusTarget': '', 'system.bonusValue': 0
      }, element, { renderSheet: true });
    });
  };
  panel.querySelector('[data-component-bonus-action="add"]')?.addEventListener('click', event => {
    event.preventDefault();
    update(rows => [...rows, { target: '', value: 0 }], event.currentTarget);
  });
  for (const button of panel.querySelectorAll('[data-component-bonus-action="remove"]')) {
    button.addEventListener('click', event => {
      event.preventDefault();
      const index = Number(button.dataset.index);
      update(rows => rows.filter((_, i) => i !== index), button);
    });
  }
  for (const field of panel.querySelectorAll('[data-component-bonus-field]')) {
    field.addEventListener('change', () => {
      const index = Number(field.dataset.index);
      const key = field.dataset.componentBonusField;
      const value = key === 'value' ? (Number(field.value) || 0) : String(field.value);
      update(rows => changeComponentBonus({ bonuses: rows }, index, { [key]: value }), field);
    });
  }
}
