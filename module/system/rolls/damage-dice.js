/** Analyse les expressions de DM Etername en dés, sans exécuter de code arbitraire. */
import { ETERNAME_ATTRIBUTES } from '../constants/attributes.js';

const ATTRIBUTE_ABBR_TO_KEY = Object.fromEntries(
  Object.entries(ETERNAME_ATTRIBUTES).map(([key, meta]) => [String(meta.abbr).toLowerCase(), key])
);

/**
 * Lit un nombre de dés ou une somme de termes : 3d6 + FOR/2 d6 - 1d6.
 * Pour un attribut, l'arrondi est toujours à l'inférieur.
 * La valeur `fallback` n'est utilisée que si toute l'expression est invalide.
 */
export function parseDamageDiceCount(value, actor, { fallback = 1 } = {}) {
  const compact = String(value ?? '').toLowerCase().replace(/\s+/g, '');
  if (!compact) return fallback;

  if (/^\d+$/.test(compact)) return Math.max(0, Math.floor(Number(compact)));

  const expression = compact.replace(/-/g, '+-');
  const terms = expression.split('+').filter(Boolean);
  if (!terms.length) return fallback;

  let sum = 0;
  for (const term of terms) {
    const match = term.match(/^(-?)(\d+|[a-zÀ-ÿ]+)(?:\/(\d+))?d\d+$/i);
    if (!match) return fallback;

    let value = 0;
    if (/^\d+$/.test(match[2])) {
      if (match[3]) return fallback;
      value = Number(match[2]);
    } else {
      const attrKey = ATTRIBUTE_ABBR_TO_KEY[match[2]];
      if (!attrKey) return fallback;
      const score = Number(
        actor?.system?.derived?.attributes?.[attrKey]?.total
        ?? actor?.system?.attributes?.[attrKey]?.value
        ?? 0
      );
      const divisor = Math.max(1, Number(match[3] ?? 1) || 1);
      value = Number.isFinite(score) ? Math.floor(Math.max(0, score) / divisor) : 0;
    }
    sum += (match[1] ? -1 : 1) * value;
  }

  return Math.max(0, Math.floor(sum));
}
