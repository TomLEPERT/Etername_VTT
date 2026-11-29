/**
 * Service lié au type d’usage des techniques du système Etername.
 *
 * Responsabilités :
 * - déclarer les types d’usage disponibles pour une technique ;
 * - normaliser le type d’usage : attaque ou rituel ;
 * - normaliser l’attribut lié aux techniques rituelles ;
 * - préparer les choix localisés pour les formulaires ;
 * - construire un proxy d’attaque à partir des statistiques dérivées d’une technique.
 *
 * Ce fichier doit rester centré sur l’usage des techniques.
 * Si la logique de proxy d’attaque grossit, elle devrait être déplacée dans un service dédié.
 */

import { ETERNAME_ATTRIBUTES } from "../constants/attributes.js";
import { buildTechniqueDamageTotal } from "./damage-modifiers.js";
import { buildTechniquePowerSummary } from "./power-service.js";
import { getActorTechniquePowerBonus } from "./technique-runtime-power.js";
import { parseDamageDiceCount } from "../rolls/damage-dice.js";

const DEFAULT_TECHNIQUE_USAGE_TYPE = "attack";
const DEFAULT_LINKED_ATTRIBUTE_KEY = "magic";

const TECHNIQUE_USAGE_LABEL_KEYS = Object.freeze({
  attack: "ETERN.TECHNIQUE.USAGE.TYPE.ATTACK",
  ritual: "ETERN.TECHNIQUE.USAGE.TYPE.RITUAL"
});

export const TECHNIQUE_USAGE_TYPES = Object.freeze({
  ATTACK: "attack",
  RITUAL: "ritual"
});

const TECHNIQUE_USAGE_VALUES = new Set(Object.values(TECHNIQUE_USAGE_TYPES));

/**
 * Normalise le type d’usage d’une technique.
 *
 * Valeurs autorisées :
 * - `attack`
 * - `ritual`
 *
 * Si la valeur donnée est absente ou invalide, la fonction renvoie un fallback valide.
 *
 * @param {unknown} value - Type d’usage brut à normaliser.
 * @param {string} [fallback=TECHNIQUE_USAGE_TYPES.ATTACK] - Valeur utilisée si l’entrée est invalide.
 * @returns {"attack"|"ritual"} Type d’usage normalisé.
 */
export function normalizeTechniqueUsageType(
  value,
  fallback = TECHNIQUE_USAGE_TYPES.ATTACK
) {
  const normalized = String(value ?? "").trim().toLowerCase();
  const safeFallback = TECHNIQUE_USAGE_VALUES.has(fallback)
    ? fallback
    : DEFAULT_TECHNIQUE_USAGE_TYPE;

  return TECHNIQUE_USAGE_VALUES.has(normalized)
    ? normalized
    : safeFallback;
}

/**
 * Normalise l’attribut lié à une technique rituelle.
 *
 * La fonction vérifie que la clé existe dans `ETERNAME_ATTRIBUTES`.
 * Cela évite qu’un rituel pointe vers un attribut inexistant.
 *
 * @param {unknown} value - Clé d’attribut brute à normaliser.
 * @param {string} [fallback=DEFAULT_LINKED_ATTRIBUTE_KEY] - Attribut utilisé si l’entrée est invalide.
 * @returns {string} Clé d’attribut valide.
 */
export function normalizeTechniqueLinkedAttributeKey(
  value,
  fallback = DEFAULT_LINKED_ATTRIBUTE_KEY
) {
  const normalized = String(value ?? "").trim().toLowerCase();
  const safeFallback = fallback in ETERNAME_ATTRIBUTES
    ? fallback
    : DEFAULT_LINKED_ATTRIBUTE_KEY;

  return normalized in ETERNAME_ATTRIBUTES
    ? normalized
    : safeFallback;
}

/**
 * Renvoie la clé i18n correspondant au type d’usage d’une technique.
 *
 * @param {unknown} usageType - Type d’usage brut ou normalisé.
 * @returns {string} Clé i18n du type d’usage.
 */
export function getTechniqueUsageLabelKey(usageType) {
  const normalized = normalizeTechniqueUsageType(usageType);

  return TECHNIQUE_USAGE_LABEL_KEYS[normalized]
    ?? TECHNIQUE_USAGE_LABEL_KEYS.attack;
}

/**
 * Construit les choix localisés pour le champ de type d’usage d’une technique.
 *
 * Cette fonction est destinée aux contextes de fiche ou de formulaire.
 * Elle dépend de `game.i18n`, donc elle doit être appelée après l’initialisation de Foundry.
 *
 * @param {unknown} [selectedValue=TECHNIQUE_USAGE_TYPES.ATTACK] - Valeur actuellement sélectionnée.
 * @returns {{value: string, label: string, selected: boolean}[]} Choix localisés.
 */
export function getTechniqueUsageChoices(
  selectedValue = TECHNIQUE_USAGE_TYPES.ATTACK
) {
  const selected = normalizeTechniqueUsageType(selectedValue);

  return Object.values(TECHNIQUE_USAGE_TYPES).map((value) => ({
    value,
    label: game.i18n.localize(getTechniqueUsageLabelKey(value)),
    selected: selected === value
  }));
}

/**
 * Construit les choix localisés pour l’attribut lié d’une technique rituelle.
 *
 * Chaque choix contient :
 * - la clé interne de l’attribut ;
 * - son nom localisé ;
 * - son abréviation ;
 * - son état sélectionné.
 *
 * @param {unknown} [selectedKey=DEFAULT_LINKED_ATTRIBUTE_KEY] - Attribut actuellement sélectionné.
 * @returns {{value: string, label: string, abbr: string, selected: boolean}[]} Choix d’attributs localisés.
 */
export function getTechniqueLinkedAttributeChoices(
  selectedKey = DEFAULT_LINKED_ATTRIBUTE_KEY
) {
  const selected = normalizeTechniqueLinkedAttributeKey(selectedKey);

  return Object.entries(ETERNAME_ATTRIBUTES).map(([key, meta]) => ({
    value: key,
    label: game.i18n.localize(meta.label),
    abbr: meta.abbr,
    selected: key === selected
  }));
}

/**
 * Renvoie le libellé localisé de l’attribut lié à une technique.
 *
 * Si la clé est absente ou invalide, l’attribut magique est utilisé par défaut.
 *
 * @param {unknown} attributeKey - Clé brute ou normalisée d’un attribut.
 * @returns {string} Nom localisé de l’attribut.
 */
export function getTechniqueLinkedAttributeLabel(attributeKey) {
  const normalized = normalizeTechniqueLinkedAttributeKey(
    attributeKey,
    DEFAULT_LINKED_ATTRIBUTE_KEY
  );

  return game.i18n.localize(
    ETERNAME_ATTRIBUTES[normalized]?.label ?? ETERNAME_ATTRIBUTES.magic.label
  );
}

/**
 * Construit un proxy d’attaque à partir d’une technique.
 *
 * Ce proxy permet de réutiliser la logique d’attaque existante,
 * comme si la technique était une arme temporaire.
 *
 * La fonction lit les statistiques dérivées de la technique pour retrouver :
 * - la statistique principale ;
 * - la statistique de dégâts ;
 * - la statistique de précision ;
 * - la statistique de portée.
 *
 * @param {Item} technique - Item technique ou héritage technique.
 * @returns {{
 *   name: string,
 *   damage: string,
 *   range: string,
 *   precisionBase: string,
 *   precisionBonus: number,
 *   isTechnique: boolean,
 *   techniqueId: string
 * }} Proxy compatible avec la logique d’attaque.
 */
export function buildTechniqueAttackProxy(technique, actor = technique?.parent ?? null) {
  // Recalcule depuis les statistiques + puissance courantes : le résumé dérivé
  // peut être en retard après une édition de la technique embarquée.
  const rawStatistics = technique?.system?.statistics;
  const poweredStatistics = Array.isArray(rawStatistics) && rawStatistics.length
    ? buildTechniquePowerSummary(technique.system, { bonusPower: getActorTechniquePowerBonus(actor) }).statistics.filter((entry) => entry.active).map((entry) => ({
        ...entry, id: entry.statisticId
      }))
    : null;
  const summaryStatistics = poweredStatistics ?? (
    Array.isArray(technique?.system?.derived?.summary?.statistics)
      ? technique.system.derived.summary.statistics : []
  );

  const statisticById = new Map(
    summaryStatistics.map((entry) => [
      String(entry?.id ?? ""),
      entry
    ])
  );

  const mainStatisticId = String(technique?.system?.mainStatisticId ?? "").trim();
  const mainStatistic = statisticById.get(mainStatisticId) ?? summaryStatistics[0] ?? null;

  // Toutes les lignes DM activées participent à la même attaque. Les bonus
  // d'attribut/d'arme, eux, ne sont ajoutés qu'une fois après cette somme.
  const damageStatistics = summaryStatistics.filter((entry) => String(entry?.statId ?? '') === 'damage');
  const hasDefinedDamage = Array.isArray(rawStatistics)
    && rawStatistics.some((entry) => String(entry?.statId ?? '') === 'damage');
  const missingActiveDamage = hasDefinedDamage && damageStatistics.length === 0;

  const precisionStatistic = summaryStatistics.find((entry) => {
    const statId = String(entry?.statId ?? "").trim().toLowerCase();

    return ["prc", "prd", "prm"].includes(statId);
  }) ?? null;

  const rangeStatistic = summaryStatistics.find((entry) => {
    return String(entry?.statId ?? "") === "range";
  }) ?? null;

  // Pas de statistique DM : ne jamais convertir PRC ou Portée en dés de dégâts.
  const diceCount = damageStatistics.reduce((sum, entry) =>
    sum + parseDamageDiceCount(entry.finalValue, actor, { fallback: 0 }), 0);
  const baseDamage = missingActiveDamage ? '0d6'
    : damageStatistics.length ? `${diceCount}d6` : '1d6';
  const total = buildTechniqueDamageTotal(baseDamage, technique, actor);

  return {
    name: technique?.name ?? game.i18n.localize("ETERN.ITEM.DEFAULT_TECHNIQUE_NAME"),
    damage: total.formula,
    damageLabel: total.label,
    damageDetails: total.label,
    range: String(rangeStatistic?.finalValue ?? ""),
    precisionBase: String(precisionStatistic?.statId ?? "").trim().toLowerCase(),
    precisionBonus: parseTechniqueFlatValue(precisionStatistic?.finalValue ?? ""),
    isTechnique: true,
    missingActiveDamage,
    techniqueId: String(technique?.id ?? "")
  };
}

/**
 * Extrait une valeur numérique plate depuis une chaîne de statistique.
 *
 * Exemples :
 * - `"2"` devient `2` ;
 * - `"+2"` devient `2` ;
 * - `"-1"` devient `-1` ;
 * - `"2 + MAG/2"` devient `2` ;
 * - `"MAG/2"` devient `0`.
 *
 * Cette fonction sert surtout à récupérer un bonus fixe de précision.
 *
 * @param {unknown} value - Valeur brute à analyser.
 * @returns {number} Premier entier trouvé en début de chaîne, ou 0.
 */
function parseTechniqueFlatValue(value) {
  const match = String(value ?? "").trim().match(/^[+-]?\d+/);

  return match ? Number(match[0]) || 0 : 0;
}