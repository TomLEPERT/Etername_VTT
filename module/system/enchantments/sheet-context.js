/**
 * Contexte de fiche pour le panneau d’enchantement des items.
 *
 * Responsabilités :
 * - vérifier si un item est enchantable ;
 * - préparer les choix de qualité d’enchantement ;
 * - préparer les sections préfixes, suffixes et malédictions ;
 * - construire le contexte d’affichage de chaque entrée d’enchantement ;
 * - préparer les choix de bonus acteur et bonus item ;
 * - préparer les badges, tags et résumés d’enchantement ;
 * - exposer les données nécessaires aux templates de fiche.
 *
 * Ce fichier doit rester dédié à la préparation du contexte d’affichage.
 * Il ne doit pas appliquer les enchantements, modifier les items ou gérer les événements DOM.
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

const ENTRY_FAMILIES = Object.freeze({
  AFFIX: "affix",
  CURSE: "curse"
});

const ENTRY_SIDES = Object.freeze({
  PREFIX: "prefix",
  SUFFIX: "suffix"
});

const ENTRY_SOURCE_TYPES = Object.freeze({
  CUSTOM: "custom",
  REGISTRY: "registry"
});

/**
 * Localise la famille d’une entrée d’enchantement.
 *
 * Une entrée peut être :
 * - un affixe ;
 * - une malédiction.
 *
 * @param {unknown} family - Famille brute.
 * @returns {string} Label localisé.
 */
function localizeEntryFamily(family) {
  const normalizedFamily = normalizeEntryFamily(family);

  return game.i18n.localize(
    normalizedFamily === ENTRY_FAMILIES.CURSE
      ? "ETERN.ENCHANTING.ENTRY.BADGE_CURSE"
      : "ETERN.ENCHANTING.ENTRY.BADGE_AFFIX"
  );
}

/**
 * Localise le côté d’un affixe.
 *
 * Un affixe peut être :
 * - préfixe ;
 * - suffixe.
 *
 * @param {unknown} side - Côté brut.
 * @returns {string} Label localisé.
 */
function localizeEntrySide(side) {
  const normalizedSide = normalizeEntrySide(side);

  return game.i18n.localize(
    normalizedSide === ENTRY_SIDES.SUFFIX
      ? "ETERN.ENCHANTING.ENTRY.BADGE_SUFFIX"
      : "ETERN.ENCHANTING.ENTRY.BADGE_PREFIX"
  );
}

/**
 * Localise le type de source d’une entrée.
 *
 * Une entrée peut venir :
 * - du registre ;
 * - d’une création personnalisée.
 *
 * @param {unknown} sourceType - Type de source brut.
 * @returns {string} Label localisé.
 */
function localizeEntrySource(sourceType) {
  const normalizedSourceType = normalizeEntrySourceType(sourceType);

  return game.i18n.localize(
    normalizedSourceType === ENTRY_SOURCE_TYPES.REGISTRY
      ? "ETERN.ENCHANTING.ENTRY.BADGE_REGISTERED"
      : "ETERN.ENCHANTING.ENTRY.BADGE_CUSTOM"
  );
}

/**
 * Construit le label de source d’une entrée d’enchantement.
 *
 * Le label utilise :
 * - la base de catalyseur ;
 * - éventuellement le tag d’essence.
 *
 * @param {object} entry - Entrée d’enchantement.
 * @returns {string} Label de source ou chaîne vide.
 */
function localizeEntrySourceLabel(entry) {
  const catalystBase = String(entry?.source?.catalystBase ?? "").trim();

  if (!catalystBase) return "";

  const catalystLabel = game.i18n.localize(
    getCatalystDefinition(catalystBase).labelKey
  );

  const essenceTag = String(entry?.source?.essenceTag ?? "").trim();

  return essenceTag
    ? `${catalystLabel} · ${essenceTag}`
    : catalystLabel;
}

/**
 * Construit le contexte d’une entrée d’enchantement.
 *
 * Une entrée contient :
 * - ses labels ;
 * - ses tags ;
 * - ses badges ;
 * - ses bonus acteur ;
 * - ses bonus item ;
 * - ses choix de famille et de côté ;
 * - ses informations de source.
 *
 * @param {Item} item - Item enchanté.
 * @param {object} entry - Entrée d’enchantement brute.
 * @param {number} entryIndex - Index réel de l’entrée dans la liste.
 * @returns {object} Contexte d’entrée pour le template.
 */
function buildEnchantmentEntryContext(item, entry, entryIndex) {
  const definition = getEnchantmentDefinition(entry?.definitionId ?? "");

  const family = normalizeEntryFamily(entry?.family);
  const side = normalizeEntrySide(entry?.side);
  const sourceType = normalizeEntrySourceType(entry?.sourceType);

  const actorBonuses = buildActorBonusRows(entry?.actorBonuses);
  const itemBonuses = buildItemBonusRows(item, entry?.itemBonuses);
  const tagPills = buildEntryTagPills(entry, definition);

  return {
    index: entryIndex,
    label: getEntryLabel(entry, definition),
    description: String(entry?.description ?? ""),
    tagsText: String(entry?.tagsText ?? ""),
    tagPills,

    rank: Math.max(1, toInteger(entry?.rank ?? 1)),
    magicWeight: toFiniteNumber(entry?.magicWeight, 0),
    locked: Boolean(entry?.locked),

    family,
    side,
    sourceType,
    sourceLabel: localizeEntrySourceLabel(entry),

    source: {
      catalystBase: String(entry?.source?.catalystBase ?? ""),
      essenceQuality: String(entry?.source?.essenceQuality ?? "none"),
      essenceTag: String(entry?.source?.essenceTag ?? "")
    },

    badges: [
      localizeEntrySide(side),
      localizeEntryFamily(family),
      localizeEntrySource(sourceType)
    ],

    isCustomEntry: sourceType !== ENTRY_SOURCE_TYPES.REGISTRY,
    isRegisteredEntry: sourceType === ENTRY_SOURCE_TYPES.REGISTRY,

    familyChoices: buildEntryFamilyChoices(family),
    sideChoices: buildEntrySideChoices(side),

    actorBonuses,
    itemBonuses,
    hasNumericBonuses: actorBonuses.length > 0 || itemBonuses.length > 0
  };
}

/**
 * Construit une section d’enchantement.
 *
 * Les sections typiques sont :
 * - préfixes ;
 * - suffixes ;
 * - malédictions.
 *
 * @param {Item} item - Item enchanté.
 * @param {Array<object>} entries - Entrées d’enchantement.
 * @param {object} options - Options de section.
 * @param {string} options.family - Famille filtrée.
 * @param {string|null} options.side - Côté filtré, ou null.
 * @param {string} options.labelKey - Clé i18n du titre.
 * @param {string} options.emptyKey - Clé i18n du message vide.
 * @param {string} options.addKey - Clé i18n du bouton d’ajout.
 * @returns {object} Contexte de section.
 */
function buildEnchantmentSectionContext(
  item,
  entries,
  {
    family,
    side,
    labelKey,
    emptyKey,
    addKey
  }
) {
  const normalizedFamily = normalizeEntryFamily(family);
  const normalizedSide = side ? normalizeEntrySide(side) : null;

  const filteredEntries = asArray(entries)
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) => {
      const entryFamily = normalizeEntryFamily(entry?.family);
      const entrySide = normalizeEntrySide(entry?.side);

      return entryFamily === normalizedFamily
        && (!normalizedSide || entrySide === normalizedSide);
    });

  return {
    family: normalizedFamily,
    side: normalizedSide,
    label: game.i18n.localize(labelKey),
    emptyLabel: game.i18n.localize(emptyKey),
    addLabel: game.i18n.localize(addKey),
    entries: filteredEntries.map(({ entry, index }) => {
      return buildEnchantmentEntryContext(item, entry, index);
    })
  };
}

import { buildActorBonusRows, buildItemBonusRows, buildEntryTagPills, getEntryLabel, buildEntryFamilyChoices, buildEntrySideChoices, normalizeEntryFamily, normalizeEntrySide, normalizeEntrySourceType, toFiniteNumber, buildEnchantingSheetContext } from './sheet-context-helpers.js';
export { buildEnchantingSheetContext };
export { ENTRY_FAMILIES, ENTRY_SIDES, ENTRY_SOURCE_TYPES, localizeEntryFamily, localizeEntrySide, buildEnchantmentSectionContext };
