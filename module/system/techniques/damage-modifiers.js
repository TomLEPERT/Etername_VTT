/**
 * Sources de DM ajoutées aux techniques d'attaque. Les valeurs sont résolues
 * au moment de l'utilisation : aucun score ou dégât d'arme n'est dupliqué.
 */
import { ETERNAME_ATTRIBUTES } from '../constants/attributes.js';
import { parseDamageDiceCount } from '../rolls/damage-dice.js';

export const TECHNIQUE_DAMAGE_MODIFIER_TYPES = Object.freeze(['attribute', 'weapon', 'custom']);

function getActorItem(actor, id) {
  if (!actor || !id) return null;
  return actor.items?.get?.(id)
    ?? actor.items?.contents?.find((item) => item.id === id)
    ?? null;
}

/** Retourne la contribution de chaque entrée (y compris celles non disponibles). */
export function resolveTechniqueDamageModifiers(technique, actor = technique?.parent ?? null) {
  const entries = Array.isArray(technique?.system?.damageModifiers)
    ? technique.system.damageModifiers : [];

  return entries.map((entry, index) => {
    const type = String(entry?.type ?? 'custom');
    const result = { id: String(entry?.id ?? index), type, dice: 0, label: '', missing: false };

    if (type === 'attribute') {
      const key = String(entry?.attributeKey ?? 'strength');
      const meta = ETERNAME_ATTRIBUTES[key];
      result.label = `${meta?.abbr ?? key.toUpperCase()}/2`;
      if (!meta || !actor?.system?.attributes?.[key]) {
        result.missing = true;
        return result;
      }
      const score = Number(
        actor.system.derived?.attributes?.[key]?.total
        ?? actor.system.attributes[key]?.value ?? 0
      );
      result.dice = Number.isFinite(score) ? Math.max(0, Math.floor(score / 2)) : 0;
      return result;
    }

    if (type === 'weapon') {
      const id = String(entry?.weaponId ?? '');
      const weapon = getActorItem(actor, id);
      result.label = weapon?.name ?? game.i18n.localize('ETERN.TECHNIQUE.DAMAGE_MODIFIERS.MISSING_WEAPON');
      if (weapon?.type !== 'weapon') {
        result.missing = true;
        return result;
      }
      // system.damage contient déjà les bonus d'enchantement appliqués en données dérivées.
      result.dice = parseDamageDiceCount(weapon.system?.damage, actor, { fallback: 0 });
      return result;
    }

    if (type === 'custom') {
      const dice = Number(entry?.dice ?? 0);
      result.dice = Number.isFinite(dice) ? Math.max(0, Math.floor(dice)) : 0;
      result.label = game.i18n.localize('ETERN.TECHNIQUE.DAMAGE_MODIFIERS.CUSTOM');
      return result;
    }

    result.missing = true;
    return result;
  });
}

/** Produit la formule numérique, le total et le détail lisible des dégâts. */
export function buildTechniqueDamageTotal(baseDamage, technique, actor = technique?.parent ?? null) {
  const baseDice = parseDamageDiceCount(baseDamage, actor);
  const modifiers = resolveTechniqueDamageModifiers(technique, actor);
  const bonusDice = modifiers.reduce((total, entry) => total + entry.dice, 0);
  const totalDice = Math.max(1, baseDice + bonusDice);
  const details = [String(baseDamage || `${baseDice}d6`)];
  for (const modifier of modifiers) {
    if (modifier.missing || modifier.dice <= 0) continue;
    details.push(`${modifier.label} (${modifier.dice}d6)`);
  }
  return { baseDice, bonusDice, totalDice, modifiers, formula: `${totalDice}d6`, label: details.join(' + ') };
}
