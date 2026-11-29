/**
 * Helpers isolés de stat-definitions.js.
 * La séparation conserve les signatures et les références documentaires existantes.
 */




/**
 * Normalise le nombre de rangs d’une statistique.
 *
 * Le nombre minimum de rangs est 1.
 *
 * @param {unknown} rankCount - Nombre de rangs brut.
 * @returns {number} Nombre de rangs normalisé.
 */
function normalizeRankCount(rankCount) {
  const numericRankCount = Number(rankCount ?? 1);
  const safeRankCount = Number.isFinite(numericRankCount) ? numericRankCount : 1;

  return Math.max(1, Math.floor(safeRankCount));
}

/**
 * Formate une valeur de dés.
 *
 * Exemple :
 * - `1d6` avec 3 rangs devient `3d6`.
 *
 * @param {string} baseValue - Valeur de base.
 * @param {number} ranks - Nombre de rangs.
 * @returns {string|null} Valeur formatée ou `null` si le format ne correspond pas.
 */
function formatDiceValue(baseValue, ranks) {
  const diceMatch = baseValue.match(/^(\d+)d(\d+)$/i);

  if (!diceMatch) return null;

  const diceCount = Number(diceMatch[1] ?? 1) * ranks;

  return `${diceCount}d${diceMatch[2]}`;
}

/**
 * Formate une zone linéaire.
 *
 * Exemple :
 * - `6m × 1.5m` avec 2 rangs devient `12m × 3m`.
 *
 * @param {string} baseValue - Valeur de base.
 * @param {number} ranks - Nombre de rangs.
 * @returns {string|null} Valeur formatée ou `null` si le format ne correspond pas.
 */
function formatLineAreaValue(baseValue, ranks) {
  const lineMatch = baseValue.match(
    /^(\d+(?:\.\d+)?)m\s*[×x]\s*(\d+(?:\.\d+)?)m$/i
  );

  if (!lineMatch) return null;

  const length = formatScaledNumber(Number(lineMatch[1]), ranks);
  const width = formatScaledNumber(Number(lineMatch[2]), ranks);

  return `${length}m × ${width}m`;
}

/**
 * Formate une valeur numérique suivie d’une unité.
 *
 * Exemples :
 * - `6m` avec 2 rangs devient `12m` ;
 * - `24 kg` avec 2 rangs devient `48 kg` ;
 * - `1 die` avec 2 rangs devient `2 dice`.
 *
 * @param {string} baseValue - Valeur de base.
 * @param {number} ranks - Nombre de rangs.
 * @returns {string|null} Valeur formatée ou `null` si le format ne correspond pas.
 */
function formatNumericUnitValue(baseValue, ranks) {
  const numericUnitMatch = baseValue.match(
    /^(\d+(?:\.\d+)?)(?:\s*)(kg|m3|m|turn|die|dice)$/i
  );

  if (!numericUnitMatch) return null;

  const value = formatScaledNumber(Number(numericUnitMatch[1]), ranks);
  const unit = formatUnitLabel(numericUnitMatch[2], value);

  return requiresSpaceBeforeUnit(unit)
    ? `${value} ${unit}`
    : `${value}${unit}`;
}

/**
 * Formate une valeur numérique sans unité.
 *
 * Exemple :
 * - `3` avec 2 rangs devient `6`.
 *
 * @param {string} baseValue - Valeur de base.
 * @param {number} ranks - Nombre de rangs.
 * @returns {string|null} Valeur formatée ou `null` si le format ne correspond pas.
 */
function formatPlainNumericValue(baseValue, ranks) {
  const numericMatch = baseValue.match(/^(\d+(?:\.\d+)?)$/);

  if (!numericMatch) return null;

  return String(formatScaledNumber(Number(numericMatch[1]), ranks));
}

/**
 * Applique un multiplicateur à une valeur numérique et formate le résultat.
 *
 * Les entiers restent des entiers.
 * Les nombres décimaux sont arrondis à deux décimales.
 *
 * @param {number} base - Valeur de base.
 * @param {number} multiplier - Multiplicateur.
 * @returns {number} Valeur multipliée et formatée.
 */
function formatScaledNumber(base, multiplier) {
  const safeBase = Number.isFinite(base) ? base : 0;
  const safeMultiplier = normalizeRankCount(multiplier);
  const value = safeBase * safeMultiplier;

  return Number.isInteger(value) ? value : Number(value.toFixed(2));
}

/**
 * Formate l’unité d’une valeur numérique.
 *
 * Pour le moment, seule l’unité anglaise `die/dice` est pluralisée.
 *
 * @param {string} unit - Unité brute.
 * @param {number} value - Valeur finale.
 * @returns {string} Unité formatée.
 */
function formatUnitLabel(unit, value) {
  const normalizedUnit = String(unit ?? "").trim();

  if (/^die$/i.test(normalizedUnit) || /^dice$/i.test(normalizedUnit)) {
    return Number(value) === 1 ? "die" : "dice";
  }

  return normalizedUnit;
}

/**
 * Indique si une unité doit être séparée de la valeur par une espace.
 *
 * Les unités courtes de distance ou volume restent collées :
 * - `m`
 * - `m3`
 *
 * Les autres unités restent séparées :
 * - `kg`
 * - `turn`
 * - `die`
 * - `dice`
 *
 * @param {string} unit - Unité formatée.
 * @returns {boolean} `true` si une espace doit être insérée.
 */
function requiresSpaceBeforeUnit(unit) {
  return !["m", "m3"].includes(String(unit ?? "").toLowerCase());
}
export { normalizeRankCount, formatDiceValue, formatLineAreaValue, formatNumericUnitValue, formatPlainNumericValue };
