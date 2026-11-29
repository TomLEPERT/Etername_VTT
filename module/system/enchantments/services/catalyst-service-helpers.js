/**
 * Helpers isolés de catalyst-service.js.
 * La séparation conserve les signatures et les références documentaires existantes.
 */
import { asArray } from '../../../utils/arrays.js';
import { toPositiveInteger } from '../../../utils/numbers.js';
import {
  getCatalystDefinition,
  normalizeCatalystBase,
  normalizeEssenceQuality
} from "../../constants/consumables.js";
import { isEnchantableItem } from "../constants.js";
import { getEnchantmentCatalystRule } from "../catalysts.js";
import { splitTags } from "../definition-helpers.js";
import { getEnchantmentDefinition } from "../registry.js";
import { createEnchantmentEntryFromDefinition } from "./generation-service.js";
import { normalizeEnchantingData } from "./entry-service.js";
import { buildAffixPool } from "./pool-service.js";
import { buildEnchantmentRankResult } from "./rank-service.js";
import { buildRandomCurseEntry } from "./curse-service.js";
import { localize } from "../../i18n/localization.js";

import { DEFAULT_SIDE, ENCHANTMENT_SIDES, randomElement, getEnchantingEntries, normalizeCatalystApplicationConfig, buildSourcePayload, getUnlockedAffixIndexes, getUnlockedEntryIndexes, getExistingObjectTags, buildAffixEntry, appendCurseIfNeeded } from './catalyst-service.js';



/**
 * Consomme une unité du catalyseur utilisé.
 *
 * Le consommable n’est pas supprimé à 0 quantité, il est seulement mis à jour.
 *
 * @param {Item|null} catalystItem - Item catalyseur.
 * @returns {Promise<void>}
 */
async function consumeCatalystItem(catalystItem) {
  if (!catalystItem) return;

  const quantity = toPositiveInteger(catalystItem.system?.quantity);

  if (quantity <= 0) return;

  const nextQuantity = Math.max(0, quantity - 1);

  await catalystItem.update(
    { "system.quantity": nextQuantity },
    { render: false }
  );
}

/**
 * Persiste les entrées normalisées sur l’item.
 *
 * Les données dérivées seront recalculées lors du prochain cycle de préparation.
 *
 * @param {Item} item - Item enchanté.
 * @param {object[]} entries - Entrées à sauvegarder.
 * @returns {Promise<void>}
 */
async function persistEntries(item, entries) {
  const normalized = normalizeEnchantingData({
    ...(item.system?.enchanting ?? {}),
    entries
  });

  await item.update(
    { "system.enchanting.entries": normalized.entries },
    { render: false }
  );
}

/**
 * Construit le message de résultat affichable après application.
 *
 * @param {object} config - Configuration normalisée.
 * @param {object} rankResult - Résultat de rang.
 * @param {object|null} curseEntry - Malédiction éventuelle.
 * @returns {string} Message localisé.
 */
function buildResultMessage(config, rankResult, curseEntry) {
  return localize("ETERN.ENCHANTING.DIALOG.RESULT", {
    catalyst: game.i18n.localize(
      getCatalystDefinition(config.catalystBase).labelKey
    ),
    rank: rankResult.rank,
    curse: curseEntry
      ? localize("ETERN.UI.YES")
      : localize("ETERN.UI.NO")
  });
}

/**
 * Applique un catalyseur d’enchantement à un item.
 *
 * La fonction applique l’opération définie par le catalyseur :
 * - ajout d’affixe aléatoire ;
 * - suppression d’affixe ;
 * - nettoyage des entrées non verrouillées ;
 * - relance avec même tag ;
 * - verrouillage d’entrée ;
 * - ajout d’affixe selon un tag d’essence ;
 * - ajout d’affixe selon un tag déjà présent ;
 * - amélioration d’un affixe existant.
 *
 * @param {Item} item - Item à enchanter.
 * @param {object} [config={}] - Configuration d’application.
 * @returns {Promise<{catalystBase: string, resultDefinition: object|null, rank: number, curseApplied: boolean, message: string}>} Résultat.
 */
export async function applyCatalystToItem(item, config = {}) {
  if (!isEnchantableItem(item)) {
    throw new Error(localize("ETERN.ENCHANTING.ERROR.NOT_ENCHANTABLE"));
  }

  const normalizedConfig = normalizeCatalystApplicationConfig(config);
  const catalystBase = normalizedConfig.catalystBase;
  const catalystRule = getEnchantmentCatalystRule(catalystBase);
  const operation = String(catalystRule.operation ?? "");
  const entries = getEnchantingEntries(item);
  const entryCount = entries.length;

  if (toPositiveInteger(catalystRule.minimumEntries) > entryCount) {
    throw new Error(
      localize("ETERN.ENCHANTING.ERROR.MINIMUM_ENTRIES", {
        count: catalystRule.minimumEntries
      })
    );
  }

  if (catalystRule.requiresEssenceTag && !normalizedConfig.essenceTag) {
    throw new Error(localize("ETERN.ENCHANTING.ERROR.ESSENCE_TAG_REQUIRED"));
  }

  let rankResult = buildEnchantmentRankResult(normalizedConfig);
  let curseEntry = null;
  let resultDefinition = null;

  switch (operation) {
    case "removeRandomAffix": {
      const removableIndexes = getUnlockedAffixIndexes(entries);
      const targetIndex = randomElement(removableIndexes);

      if (targetIndex === null || targetIndex === undefined) {
        throw new Error(localize("ETERN.ENCHANTING.ERROR.NO_REMOVABLE_AFFIX"));
      }

      entries.splice(targetIndex, 1);
      break;
    }

    case "clearUnlockedEntries": {
      const remainingEntries = entries.filter((entry) => Boolean(entry?.locked));

      if (remainingEntries.length === entries.length) {
        throw new Error(localize("ETERN.ENCHANTING.ERROR.NO_CLEARABLE_ENTRY"));
      }

      entries.splice(0, entries.length, ...remainingEntries);
      break;
    }

    case "rerollSameTag": {
      const targetIndex = randomElement(getUnlockedAffixIndexes(entries));

      if (targetIndex === null || targetIndex === undefined) {
        throw new Error(localize("ETERN.ENCHANTING.ERROR.NO_REROLL_TARGET"));
      }

      const targetEntry = entries[targetIndex];

      const built = buildAffixEntry(
        item,
        entries.filter((_entry, index) => index !== targetIndex),
        normalizedConfig,
        {
          preferredSide: targetEntry?.side ?? DEFAULT_SIDE,
          sameTagAsEntry: targetEntry,
          excludedDefinitionIds: [targetEntry?.definitionId],
          operation
        }
      );

      entries[targetIndex] = built.entry;
      rankResult = built.rankResult;
      resultDefinition = built.definition;

      curseEntry = appendCurseIfNeeded(item, entries, normalizedConfig, {
        side: built.side,
        forcedCurse: Boolean(catalystRule.forcedCurse),
        naturalOneCurse: Boolean(catalystRule.curseOnNaturalOne) && normalizedConfig.naturalOne
      });

      break;
    }

    case "lockRandomEntry": {
      const targetIndex = randomElement(getUnlockedEntryIndexes(entries));

      if (targetIndex === null || targetIndex === undefined) {
        throw new Error(localize("ETERN.ENCHANTING.ERROR.NO_LOCK_TARGET"));
      }

      entries[targetIndex].locked = true;
      break;
    }

    case "addForcedTagAffix": {
      const built = buildAffixEntry(item, entries, normalizedConfig, {
        preferredSide: normalizedConfig.preferredSide,
        requiredTags: [normalizedConfig.essenceTag],
        operation
      });

      entries.push(built.entry);
      rankResult = built.rankResult;
      resultDefinition = built.definition;

      curseEntry = appendCurseIfNeeded(item, entries, normalizedConfig, {
        side: built.side,
        forcedCurse: Boolean(catalystRule.forcedCurse),
        naturalOneCurse: Boolean(catalystRule.curseOnNaturalOne) && normalizedConfig.naturalOne
      });

      break;
    }

    case "addExistingTagAffix": {
      const existingTags = getExistingObjectTags(entries);

      if (!existingTags.length) {
        throw new Error(localize("ETERN.ENCHANTING.ERROR.NO_MATCHING_TAG"));
      }

      const built = buildAffixEntry(item, entries, normalizedConfig, {
        preferredSide: normalizedConfig.preferredSide,
        requiredTags: existingTags,
        operation
      });

      entries.push(built.entry);
      rankResult = built.rankResult;
      resultDefinition = built.definition;

      curseEntry = appendCurseIfNeeded(item, entries, normalizedConfig, {
        side: built.side,
        forcedCurse: Boolean(catalystRule.forcedCurse),
        naturalOneCurse: Boolean(catalystRule.curseOnNaturalOne) && normalizedConfig.naturalOne
      });

      break;
    }

    case "upgradeRandomAffix": {
      const targetIndex = randomElement(getUnlockedAffixIndexes(entries));

      if (targetIndex === null || targetIndex === undefined) {
        throw new Error(localize("ETERN.ENCHANTING.ERROR.NO_UPGRADE_TARGET"));
      }

      const targetEntry = entries[targetIndex];
      const definition = getEnchantmentDefinition(targetEntry?.definitionId);

      if (!definition) {
        throw new Error(localize("ETERN.ENCHANTING.ERROR.NO_UPGRADE_TARGET"));
      }

      const upgradedRank = clampEnchantmentRank(Number(targetEntry?.rank ?? 1) + 1);

      entries[targetIndex] = createEnchantmentEntryFromDefinition(definition, {
        rank: upgradedRank,
        source: {
          ...(targetEntry?.source ?? {}),
          ...buildSourcePayload(normalizedConfig, "upgrade")
        }
      });

      rankResult = {
        ...rankResult,
        rank: upgradedRank
      };

      resultDefinition = definition;
      break;
    }

    case "addRandomAffix":
    default: {
      const built = buildAffixEntry(item, entries, normalizedConfig, {
        preferredSide: normalizedConfig.preferredSide,
        operation
      });

      entries.push(built.entry);
      rankResult = built.rankResult;
      resultDefinition = built.definition;

      curseEntry = appendCurseIfNeeded(item, entries, normalizedConfig, {
        side: built.side,
        forcedCurse: Boolean(catalystRule.forcedCurse),
        naturalOneCurse: Boolean(catalystRule.curseOnNaturalOne) && normalizedConfig.naturalOne
      });

      break;
    }
  }

  await persistEntries(item, entries);

  if (normalizedConfig.catalystItemId && item.parent) {
    const catalystItem = item.parent.items.get(normalizedConfig.catalystItemId);

    if (catalystItem) {
      await consumeCatalystItem(catalystItem);
    }
  }

  return {
    catalystBase,
    resultDefinition,
    rank: rankResult.rank,
    curseApplied: Boolean(curseEntry),
    message: buildResultMessage(normalizedConfig, rankResult, curseEntry)
  };
}

/**
 * Normalise un côté d’enchantement.
 *
 * @param {unknown} value - Côté brut.
 * @returns {"prefix"|"suffix"|"random"} Côté normalisé.
 */
function normalizeSide(value) {
  const normalized = String(value ?? DEFAULT_SIDE).trim().toLowerCase();

  return Object.values(ENCHANTMENT_SIDES).includes(normalized)
    ? normalized
    : DEFAULT_SIDE;
}

/**
 * Borne un rang d’enchantement entre 1 et 7.
 *
 * @param {unknown} value - Rang brut.
 * @returns {number} Rang borné.
 */
function clampEnchantmentRank(value) {
  const numericValue = Math.floor(Number(value) || 1);

  return Math.max(1, Math.min(7, numericValue));
}



export { normalizeSide };
