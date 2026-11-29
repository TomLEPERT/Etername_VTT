/**
 * Bonus de puissance des techniques appliqué au moment de leur utilisation.
 *
 * Responsabilités :
 * - lire le bonus cumulé du personnage, sans le confondre avec la précision ;
 * - ne jamais le limiter à 10 ni le convertir en progression achetée en XP.
 * Ce module ne débloque jamais les paliers 3/6/9/10.
 */

/** @param {Actor|object|null} actor - Personnage qui lance la technique. */
export function getActorTechniquePowerBonus(actor) {
  const derived = actor?.system?.derived?.bonuses?.combat?.techniquePower;
  const base = actor?.system?.bonuses?.combat?.techniquePower;
  const n = Number(derived ?? base ?? 0);
  return Number.isFinite(n) ? Math.trunc(n) : 0;
}
