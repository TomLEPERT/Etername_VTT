/**
 * Helpers isolés de sheet-context.js.
 * La séparation conserve les signatures et les références documentaires existantes.
 */
import { asArray } from '../../utils/arrays.js';
import { toInteger, toPositiveInteger } from '../../utils/numbers.js';
import { getCatalystDefinition } from "../constants/consumables.js";
import { getEnchantmentActorBonusTargetChoices } from "./actor-bonus-targets.js";
import { ENCHANTMENT_BASE_QUALITIES, isEnchantableItem } from "./constants.js";
import { getEnchantmentDefinition } from "./registry.js";
import { getEnchantmentItemBonusTargetChoices } from "./item-bonus-targets.js";
import { splitTags } from "./definition-helpers.js";
import { buildEnchantmentTagPills } from "./tags.js";

import { ENTRY_FAMILIES, ENTRY_SIDES, ENTRY_SOURCE_TYPES, localizeEntryFamily, localizeEntrySide, buildEnchantmentSectionContext } from './sheet-context.js';



/**
 * Construit le résumé des bonus dérivés d’enchantement.
 *
 * Ce résumé affiche notamment :
 * - bonus de dés de dégâts ;
 * - bonus de portée ;
 * - bonus de portée de zone ;
 * - réduction de prérequis.
 *
 * @param {Item} item - Item enchanté.
 * @returns {{extraPills: object[]}} Résumé affichable.
 */
function buildDerivedSummary(item) {
  const derived = getEnchantingDerivedData(item);
  const extraPills = [];

  const damageDiceBonus = toPositiveInteger(derived.damageDiceBonus);
  if (damageDiceBonus > 0) {
    extraPills.push({
      label: game.i18n.localize("ETERN.ENCHANTING.SUMMARY.DAMAGE_DICE_BONUS"),
      value: `+${damageDiceBonus}d6`
    });
  }

  const rangeMetersBonus = toFiniteNumber(derived.rangeMetersBonus, 0);
  if (rangeMetersBonus > 0) {
    extraPills.push({
      label: game.i18n.localize("ETERN.ENCHANTING.SUMMARY.RANGE_BONUS"),
      value: `+${rangeMetersBonus}m`
    });
  }

  const zoneRangeMetersBonus = toFiniteNumber(derived.zoneRangeMetersBonus, 0);
  if (zoneRangeMetersBonus > 0) {
    extraPills.push({
      label: game.i18n.localize("ETERN.ENCHANTING.SUMMARY.ZONE_RANGE_BONUS"),
      value: `+${zoneRangeMetersBonus}m`
    });
  }

  const requirementReduction = toPositiveInteger(derived.requirementReduction);
  if (requirementReduction > 0) {
    extraPills.push({
      label: game.i18n.localize("ETERN.ENCHANTING.SUMMARY.REQUIREMENT_REDUCTION"),
      value: `-${requirementReduction}`
    });
  }

  return { extraPills };
}

/**
 * Construit le contexte complet du panneau d’enchantement d’une fiche item.
 *
 * Si l’item n’est pas enchantable, la fonction renvoie un contexte minimal.
 *
 * @param {Item} item - Item dont on prépare le panneau d’enchantement.
 * @returns {object} Contexte d’enchantement pour la fiche.
 */
export function buildEnchantingSheetContext(item) {
  if (!isEnchantableItem(item)) {
    return {
      isEnchantableItem: false,
      hasEquipToggle: false
    };
  }

  const enchanting = item.system?.enchanting ?? {};
  const entries = asArray(enchanting.entries);
  const derived = getEnchantingDerivedData(item);

  return {
    isEnchantableItem: true,
    hasEquipToggle: "equipped" in (item.system ?? {}),
    enchantingHasActorContext: item?.parent instanceof Actor,

    enchantingBaseQualityChoices: buildBaseQualityChoices(enchanting.baseQuality),
    enchantingUsesCustomCapacity: String(enchanting.baseQuality ?? "base") === "custom",

    enchantingSummary: {
      prefixUsed: toInteger(derived.prefixUsed),
      prefixMax: toInteger(derived.prefixMax),
      suffixUsed: toInteger(derived.suffixUsed),
      suffixMax: toInteger(derived.suffixMax),
      totalMagicWeight: toFiniteNumber(derived.totalMagicWeight, 0),
      affixCount: toInteger(derived.affixCount),
      curseCount: toInteger(derived.curseCount)
    },

    enchantingDerivedSummary: buildDerivedSummary(item),

    enchantingSections: [
      buildEnchantmentSectionContext(item, entries, {
        family: ENTRY_FAMILIES.AFFIX,
        side: ENTRY_SIDES.PREFIX,
        labelKey: "ETERN.ENCHANTING.PREFIXES",
        emptyKey: "ETERN.ENCHANTING.EMPTY_PREFIXES",
        addKey: "ETERN.ENCHANTING.ADD_PREFIX"
      }),
      buildEnchantmentSectionContext(item, entries, {
        family: ENTRY_FAMILIES.AFFIX,
        side: ENTRY_SIDES.SUFFIX,
        labelKey: "ETERN.ENCHANTING.SUFFIXES",
        emptyKey: "ETERN.ENCHANTING.EMPTY_SUFFIXES",
        addKey: "ETERN.ENCHANTING.ADD_SUFFIX"
      }),
      buildEnchantmentSectionContext(item, entries, {
        family: ENTRY_FAMILIES.CURSE,
        side: null,
        labelKey: "ETERN.ENCHANTING.CURSES",
        emptyKey: "ETERN.ENCHANTING.EMPTY_CURSES",
        addKey: "ETERN.ENCHANTING.ADD_CURSE"
      })
    ]
  };
}

/**
 * Récupère les données dérivées d’enchantement.
 *
 * Le chemin principal attendu est :
 *
 * ```js
 * item.system.derived.enchanting
 * ```
 *
 * Un fallback est conservé vers :
 *
 * ```js
 * item.system.enchanting.derived
 * ```
 *
 * pour compatibilité avec d’anciennes données ou anciens services.
 *
 * @param {Item} item - Item enchanté.
 * @returns {object} Données dérivées d’enchantement.
 */
function getEnchantingDerivedData(item) {
  return item?.system?.derived?.enchanting
    ?? item?.system?.enchanting?.derived
    ?? {};
}

/**
 * Construit les choix de qualité de base d’enchantement.
 *
 * @param {unknown} selectedValue - Qualité actuellement sélectionnée.
 * @returns {{value: string, label: string, selected: boolean}[]} Choix de qualité.
 */
function buildBaseQualityChoices(selectedValue) {
  const selected = String(selectedValue ?? "base");

  return Object.entries(ENCHANTMENT_BASE_QUALITIES).map(([value, definition]) => ({
    value,
    label: game.i18n.localize(definition.labelKey),
    selected: value === selected
  }));
}

/**
 * Construit les lignes de bonus acteur d’une entrée.
 *
 * @param {Array<object>} bonuses - Bonus acteur bruts.
 * @returns {object[]} Lignes normalisées.
 */
function buildActorBonusRows(bonuses) {
  return asArray(bonuses).map((bonus, bonusIndex) => ({
    index: bonusIndex,
    targetKey: String(bonus?.targetKey ?? ""),
    value: toFiniteNumber(bonus?.value, 0),
    notes: String(bonus?.notes ?? ""),
    targetChoices: getEnchantmentActorBonusTargetChoices(bonus?.targetKey ?? "")
  }));
}

/**
 * Construit les lignes de bonus item d’une entrée.
 *
 * @param {Item} item - Item enchanté.
 * @param {Array<object>} bonuses - Bonus item bruts.
 * @returns {object[]} Lignes normalisées.
 */
function buildItemBonusRows(item, bonuses) {
  return asArray(bonuses).map((bonus, bonusIndex) => ({
    index: bonusIndex,
    targetKey: String(bonus?.targetKey ?? ""),
    value: toFiniteNumber(bonus?.value, 0),
    notes: String(bonus?.notes ?? ""),
    targetChoices: getEnchantmentItemBonusTargetChoices(item?.type, bonus?.targetKey ?? "")
  }));
}

/**
 * Construit les pills de tags d’une entrée.
 *
 * Priorité :
 * - tags saisis sur l’entrée ;
 * - tags de la définition enregistrée.
 *
 * @param {object} entry - Entrée d’enchantement.
 * @param {object|null} definition - Définition du registre.
 * @returns {{key: string, label: string}[]} Pills de tags.
 */
function buildEntryTagPills(entry, definition) {
  const tagsText = String(entry?.tagsText ?? "").trim();

  if (tagsText) {
    return buildEnchantmentTagPills(splitTags(tagsText));
  }

  return buildEnchantmentTagPills(
    Array.isArray(definition?.tags) ? definition.tags : []
  );
}

/**
 * Récupère le label d’une entrée.
 *
 * Priorité :
 * - label personnalisé de l’entrée ;
 * - label de définition dans la langue courante ;
 * - label français ;
 * - label anglais ;
 * - chaîne vide.
 *
 * @param {object} entry - Entrée d’enchantement.
 * @param {object|null} definition - Définition du registre.
 * @returns {string} Label affichable.
 */
function getEntryLabel(entry, definition) {
  const customLabel = String(entry?.label ?? "").trim();

  if (customLabel) return customLabel;

  return String(
    definition?.label?.[game.i18n.lang]
    ?? definition?.label?.fr
    ?? definition?.label?.en
    ?? ""
  );
}

/**
 * Construit les choix de famille d’entrée.
 *
 * @param {string} selectedFamily - Famille sélectionnée.
 * @returns {object[]} Choix de famille.
 */
function buildEntryFamilyChoices(selectedFamily) {
  return [
    {
      value: ENTRY_FAMILIES.AFFIX,
      label: localizeEntryFamily(ENTRY_FAMILIES.AFFIX),
      selected: selectedFamily === ENTRY_FAMILIES.AFFIX
    },
    {
      value: ENTRY_FAMILIES.CURSE,
      label: localizeEntryFamily(ENTRY_FAMILIES.CURSE),
      selected: selectedFamily === ENTRY_FAMILIES.CURSE
    }
  ];
}

/**
 * Construit les choix de côté d’affixe.
 *
 * @param {string} selectedSide - Côté sélectionné.
 * @returns {object[]} Choix de côté.
 */
function buildEntrySideChoices(selectedSide) {
  return [
    {
      value: ENTRY_SIDES.PREFIX,
      label: localizeEntrySide(ENTRY_SIDES.PREFIX),
      selected: selectedSide === ENTRY_SIDES.PREFIX
    },
    {
      value: ENTRY_SIDES.SUFFIX,
      label: localizeEntrySide(ENTRY_SIDES.SUFFIX),
      selected: selectedSide === ENTRY_SIDES.SUFFIX
    }
  ];
}

/**
 * Normalise une famille d’entrée.
 *
 * @param {unknown} value - Valeur brute.
 * @returns {"affix"|"curse"} Famille normalisée.
 */
function normalizeEntryFamily(value) {
  return String(value ?? "").trim() === ENTRY_FAMILIES.CURSE
    ? ENTRY_FAMILIES.CURSE
    : ENTRY_FAMILIES.AFFIX;
}

/**
 * Normalise un côté d’entrée.
 *
 * @param {unknown} value - Valeur brute.
 * @returns {"prefix"|"suffix"} Côté normalisé.
 */
function normalizeEntrySide(value) {
  return String(value ?? "").trim() === ENTRY_SIDES.SUFFIX
    ? ENTRY_SIDES.SUFFIX
    : ENTRY_SIDES.PREFIX;
}

/**
 * Normalise le type de source d’une entrée.
 *
 * @param {unknown} value - Valeur brute.
 * @returns {"custom"|"registry"} Type de source normalisé.
 */
function normalizeEntrySourceType(value) {
  return String(value ?? "").trim() === ENTRY_SOURCE_TYPES.REGISTRY
    ? ENTRY_SOURCE_TYPES.REGISTRY
    : ENTRY_SOURCE_TYPES.CUSTOM;
}


/**
 * Convertit une valeur en nombre fini.
 *
 * @param {unknown} value - Valeur brute.
 * @param {number} [fallback=0] - Valeur utilisée si l’entrée est invalide.
 * @returns {number} Nombre fini.
 */
function toFiniteNumber(value, fallback = 0) {
  const numericValue = Number(value ?? fallback);

  return Number.isFinite(numericValue)
    ? numericValue
    : fallback;
}
export { buildActorBonusRows, buildItemBonusRows, buildEntryTagPills, getEntryLabel, buildEntryFamilyChoices, buildEntrySideChoices, normalizeEntryFamily, normalizeEntrySide, normalizeEntrySourceType, toFiniteNumber };
