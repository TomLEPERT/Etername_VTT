/**
 * Combinaison pure des dés de DM manuels pour toutes les attaques.
 * Les bonus spécialisés dépendent du champ « precisionBase » de l'attaque.
 * Un bonus négatif ne peut pas réduire le nombre total de dés en dessous de zéro.
 */
function toInteger(value) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}

/** @returns {{all: number, specialized: number, total: number}} */
export function getDamageDiceBonus(bonuses = {}, precisionBase = '') {
  const all = toInteger(bonuses?.all);
  const key = String(precisionBase ?? '').trim().toLowerCase();
  const specialized = ['prc', 'prd', 'prm'].includes(key) ? toInteger(bonuses?.[key]) : 0;
  return { all, specialized, total: all + specialized };
}

/** @returns {number} Nombre de dés modifié, jamais négatif. */
export function applyDamageDiceBonus(baseCount, bonuses, precisionBase = '') {
  const count = toInteger(baseCount);
  return Math.max(0, count + getDamageDiceBonus(bonuses, precisionBase).total);
}
