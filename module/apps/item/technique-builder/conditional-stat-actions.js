/**
 * Contrôles des statistiques conditionnelles du constructeur de techniques.
 *
 * Responsabilités :
 * - modifier une entrée du tableau sans écraser les autres ;
 * - enregistrer chaque clic dans l'ordre ;
 * - reconstruire la fiche pour actualiser valeurs, résumé et effets.
 * N'intervient pas sur les XP ou les seuils de puissance.
 */
import { updateBuilderDocument } from './helpers.js';

/** Installe les événements de choix et d'activation des statistiques conditionnelles. */
export function bindTechniqueConditionalStatisticActions(sheet, root) {
  let queue = Promise.resolve();
  for (const field of root.querySelectorAll('[data-technique-stat-condition-field]')) {
    field.addEventListener('change', () => {
      const statId = String(field.dataset.statEntryId ?? '');
      const key = String(field.dataset.statField ?? '');
      if (!['conditional', 'conditionalActive', 'conditionalMode', 'conditionalValue'].includes(key)) return;
      const value = key === 'conditional' || key === 'conditionalActive'
        ? Boolean(field.checked)
        : key === 'conditionalMode' ? (field.value === 'multiply' ? 'multiply' : 'improve')
          : Math.max(0, Math.floor(Number(field.value) || 0));
      // Le tableau est relu après chaque écriture précédente, pas lors du clic.
      queue = queue.catch(console.error).then(async () => {
        const rows = foundry.utils.deepClone(sheet.document.system?.statistics ?? []);
        const row = rows.find((entry) => String(entry?.id ?? '') === statId);
        if (!row) return;
        row[key] = value;
        if (key === 'conditional' && !value) row.conditionalActive = false;
        if (key === 'conditionalMode' && value === 'multiply' && !Number(row.conditionalValue)) row.conditionalValue = 1;
        await updateBuilderDocument(sheet, { 'system.statistics': rows }, field, { renderSheet: true });
      });
    });
  }
}
