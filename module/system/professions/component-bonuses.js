/**
 * Compatibilité des bonus multiples des composants.
 *
 * Un ancien Item ne possède que bonusTarget/bonusValue ; il est converti à
 * l'affichage en une ligne sans toucher au document. Le tableau gagne toujours
 * sur l'ancien champ dès lors qu'il contient une entrée. Ce module reste pur.
 */

/** @returns {{target:string,value:number}[]} Copie des bonus déclarés. */
export function getComponentBonuses(data = {}) {
  const rows = Array.isArray(data?.bonuses) ? data.bonuses : [];
  if (rows.length) return rows.map((row) => ({
    target: String(row?.target ?? ''), value: Number(row?.value ?? 0) || 0
  }));
  const target = String(data?.bonusTarget ?? '');
  const value = Number(data?.bonusValue ?? 0) || 0;
  return target && value ? [{ target, value }] : [];
}

/** Remplace une ligne, sans muter le tableau ni les autres entrées. */
export function changeComponentBonus(data, index, patch) {
  const rows = getComponentBonuses(data);
  if (!Number.isInteger(index) || index < 0 || index >= rows.length) return rows;
  rows[index] = { ...rows[index], ...patch };
  return rows;
}
