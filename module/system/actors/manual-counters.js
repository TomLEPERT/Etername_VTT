/**
 * Opérations pures sur les compteurs personnalisés du personnage.
 * La valeur courante reste toujours comprise entre zéro et le maximum.
 * Aucun calcul de règle ou appel documentaire Foundry dans ce module.
 */

/** @param {number} value Nombre à normaliser. @returns {number} Entier positif ou nul. */
function nonNegativeInteger(value) {
  const number = Number(value);
  return Number.isFinite(number) ? Math.max(0, Math.trunc(number)) : 0;
}

/**
 * Normalise un compteur après modification de son maximum ou de sa valeur.
 * @param {object} counter - Compteur existant.
 * @returns {{id:string,name:string,current:number,max:number}}
 */
export function normalizeManualCounter(counter = {}) {
  const max = Math.max(1, nonNegativeInteger(counter.max));
  return {
    id: String(counter.id ?? ''),
    name: String(counter.name ?? ''),
    max,
    current: Math.min(max, nonNegativeInteger(counter.current))
  };
}

/**
 * Applique une variation bornée à un compteur sans modifier les autres.
 * @param {object[]} counters - Liste de compteurs.
 * @param {string} id - Identifiant de la ligne ciblée.
 * @param {number} delta - Variation (+1 / -1).
 * @returns {object[]} Nouvelle liste normalisée.
 */
export function adjustManualCounter(counters, id, delta) {
  return (counters ?? []).map((counter) => {
    const original = normalizeManualCounter(counter);
    if (original.id !== id) return original;
    return normalizeManualCounter({ ...original, current: original.current + delta });
  });
}
