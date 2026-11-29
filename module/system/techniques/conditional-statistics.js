/**
 * Calcul pur des statistiques conditionnelles de techniques.
 *
 * Responsabilités :
 * - décider si une statistique conditionnelle participe aux effets ;
 * - appliquer des rangs additionnels (« amélioré de N ») ou un facteur ;
 * - laisser intacts les coûts XP et les emplacements statistiques.
 * Les états non chiffrés ne sont jamais multipliés automatiquement.
 */
import { formatTechniqueStatisticValue, isTechniqueStatScalable } from './stat-definitions.js';

/** @param {object} stat - Entrée persistée. @returns {boolean} Effet actif. */
export function isTechniqueStatisticActive(stat = {}) {
  return !stat.conditional || Boolean(stat.conditionalActive);
}

/**
 * Applique la condition à la valeur déjà calculée avec la puissance.
 * @param {object} stat - Statistique enregistrée sur la technique.
 * @param {number} ranks - Rangs acquis, y compris la puissance bonus temporaire.
 * @returns {{active:boolean,finalValue:string,conditionalRanks:number}}
 */
export function resolveConditionalStatistic(stat = {}, ranks = 1) {
  const statId = String(stat.statId ?? 'damage');
  const active = isTechniqueStatisticActive(stat);
  const scalable = isTechniqueStatScalable(statId);
  const amount = Math.max(0, Math.floor(Number(stat.conditionalValue ?? 0) || 0));
  const mode = stat.conditionalMode === 'multiply' ? 'multiply' : 'improve';
  const conditionalRanks = active && stat.conditional && scalable && mode === 'improve' ? amount : 0;
  const baseRanks = Math.max(1, Math.floor(Number(ranks) || 1));
  const multiplier = active && stat.conditional && scalable && mode === 'multiply' ? Math.max(1, amount || 1) : 1;
  return {
    active,
    conditionalRanks,
    finalValue: formatTechniqueStatisticValue(statId, (baseRanks + conditionalRanks) * multiplier)
  };
}
