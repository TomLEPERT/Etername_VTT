/**
 * Construit le contexte Handlebars des fiches de techniques.
 *
 * Responsabilités :
 * - préparer le contexte des items de type `technique` ;
 * - préparer le contexte des héritages dont la forme est `technique` ;
 * - construire les choix de métiers sources pour les techniques classiques ;
 * - exposer les statistiques sélectionnées, le catalogue de statistiques et la statistique principale ;
 * - exposer les résumés XP, puissance, lisibilité et budget de slots ;
 * - exposer les messages de validation localisés ;
 * - fusionner les composants de base et les composants venant des métiers sources ;
 * - préparer les sections affichées dans l’onglet Composants.
 *
 * Ce fichier doit rester un builder de contexte.
 * Il ne doit pas modifier l’item, créer de documents, gérer les événements DOM
 * ou contenir les règles profondes de calcul des techniques.
 */

import { asArray } from '../../utils/arrays.js';
import { uniqueIds } from '../../utils/ids.js';
import { getTechniqueStatIds } from "./stat-definitions.js";
import { ETERNAME_ATTRIBUTES } from "../constants/attributes.js";
import { buildTechniqueDamageTotal } from "./damage-modifiers.js";
import { buildTechniqueValidationSummary } from "./validation-service.js";
import { buildTechniqueProfessionSourceSections } from "./profession-source-service.js";
import { buildTechniqueBaseComponentSourceSections } from "./base-components.js";
import { buildTechniqueXpSummary } from "./xp-service.js";
import { buildTechniquePowerSummary } from "./power-service.js";
import { getActorTechniquePowerBonus } from "./technique-runtime-power.js";
import { buildTechniqueReadableSummary, buildTechniqueDisplaySummary } from "./summary-service.js";
import { buildTechniqueSlotBudget } from "./slot-budget-service.js";
import {
  getTechniqueLinkedAttributeChoices,
  getTechniqueUsageChoices,
  normalizeTechniqueLinkedAttributeKey,
  normalizeTechniqueUsageType
} from "./usage-service.js";
import { normalizeHeritageFeatureType } from "../constants/heritages.js";
import {
  buildTechniqueMainStatisticChoices,
  buildTechniquePowerEnhancementChoices,
  buildTechniqueSectionContext,
  buildTechniqueStatCatalog,
  buildSelectedTechniqueStatistics,
  localizeValidationMessage
} from "./sheet-context-builder.js";

const TECHNIQUE_SECTION_KEYS = Object.freeze([
  "keys",
  "conditions",
  "mechanics",
  "states"
]);

const TECHNIQUE_SECTION_CONFIGS = Object.freeze([
  {
    key: "keys",
    labelKey: "ETERN.TECHNIQUE.SECTION.KEYS",
    emptyLabelKey: "ETERN.TECHNIQUE.EMPTY.KEYS"
  },
  {
    key: "conditions",
    labelKey: "ETERN.TECHNIQUE.SECTION.CONDITIONS",
    emptyLabelKey: "ETERN.TECHNIQUE.EMPTY.CONDITIONS",
    withExtraStatisticSlots: true
  },
  {
    key: "mechanics",
    labelKey: "ETERN.TECHNIQUE.SECTION.MECHANICS",
    emptyLabelKey: "ETERN.TECHNIQUE.EMPTY.MECHANICS",
    withExtraStatisticSlots: true
  },
  {
    key: "states",
    labelKey: "ETERN.TECHNIQUE.SECTION.STATES",
    emptyLabelKey: "ETERN.TECHNIQUE.EMPTY.STATES"
  }
]);

/**
 * Construit le contexte complet d’une fiche technique.
 *
 * La fonction accepte deux types d’items :
 * - les items `technique` classiques ;
 * - les items `heritage` dont `featureType` vaut `technique`.
 *
 * Pour tout autre item, elle renvoie un objet vide.
 *
 * @param {Item} item - Item technique ou héritage technique.
 * @returns {object} Contexte Handlebars de la fiche technique.
 */
export function buildTechniqueSheetContext(item) {
  const isTechniqueItem = item?.type === "technique";
  const isHeritageTechnique = isTechniqueHeritage(item);

  if (!isTechniqueItem && !isHeritageTechnique) return {};

  const actor = item.parent ?? null;
  const system = item.system ?? {};
  const invocationProfile = isTechniqueItem
    ? actor?.items?.contents?.find((entry) =>
        entry.type === 'invocation' && String(entry.system?.techniqueId ?? '') === String(item.id ?? '')
      ) : null;

  const selectedProfessionIds = getSelectedProfessionIds(item, isTechniqueItem);
  const equippedProfessionIds = getEquippedProfessionIds(actor);
  const professionChoices = buildProfessionChoices(
    actor,
    selectedProfessionIds,
    equippedProfessionIds,
    isTechniqueItem
  );

  const xpSummary = getTechniqueXpSummary(system);
  const powerSummary = getTechniquePowerSummary(system);
  const runtimeTechniquePower = getActorTechniquePowerBonus(actor);
  const readableSummary = buildTechniqueDisplaySummary(
    item, getTechniqueReadableSummary(item, powerSummary, xpSummary), actor
  );
  const slotBudget = getTechniqueSlotBudget(system, actor);

  const selectedStatistics = buildSelectedTechniqueStatistics(system, powerSummary);
  const mainStatisticId = String(system.mainStatisticId ?? "");
  const mainStatisticChoices = buildTechniqueMainStatisticChoices(
    selectedStatistics,
    mainStatisticId
  );

  const statCatalog = buildTechniqueStatCatalog(getTechniqueStatIds());
  const powerEnhancements = asArray(system.powerEnhancements);

  const sourceSections = buildMergedSourceSections({
    actor,
    system,
    selectedProfessionIds,
    isTechniqueItem
  });

  const validation = buildLocalizedValidationSummary(item);
  const usageContext = buildTechniqueUsageContext(system);

  return {
    isInvocationTechnique: Boolean(invocationProfile),
    invocationProfileId: invocationProfile?.id ?? '',
    invocationProfileName: invocationProfile?.name ?? '',
    isTechniqueItem,
    isHeritageTechnique,

    techniqueProfessionChoices: professionChoices,

    selectedTechniqueStatistics: selectedStatistics,
    techniqueStatCatalog: statCatalog,
    mainStatisticChoices,

    techniqueSummary: buildTechniqueSummaryContext(xpSummary, readableSummary),

    techniqueValidation: validation,

    powerEnhancementChoices: buildTechniquePowerEnhancementChoices(
      system.power ?? 0,
      powerEnhancements,
      selectedStatistics
    ),

    techniquePowerSummary: buildTechniquePowerSummaryContext(powerSummary),
    runtimeTechniquePower,

    techniqueReadableSummary: buildTechniqueReadableSummaryContext(readableSummary),

    techniqueSlotBudget: slotBudget,

    techniqueUsage: usageContext,

    techniqueDamageModifiers: buildTechniqueDamageModifierContext(item, actor),

    techniqueSections: buildTechniqueSections({
      actor,
      selectedProfessionIds,
      system,
      sourceSections
    })
  };
}

/**
 * Détermine si un item d’héritage doit être traité comme une technique.
 *
 * @param {Item} item - Item à analyser.
 * @returns {boolean} `true` si l’item est un héritage technique.
 */
function isTechniqueHeritage(item) {
  return item?.type === "heritage"
    && normalizeHeritageFeatureType(item.system?.featureType) === "technique";
}

/**
 * Récupère les métiers sélectionnés comme sources d’une technique.
 *
 * Les héritages techniques ne dépendent pas des métiers sources,
 * donc ils renvoient toujours une liste vide.
 *
 * @param {Item} item - Item technique.
 * @param {boolean} isTechniqueItem - Indique si l’item est une technique classique.
 * @returns {string[]} Identifiants de métiers sources.
 */
function getSelectedProfessionIds(item, isTechniqueItem) {
  if (!isTechniqueItem) return [];

  return uniqueIds(item.system?.professionIds);
}

/**
 * Récupère les métiers équipés sur l’acteur.
 *
 * Ces ids permettent d’afficher, dans les choix de source,
 * quels métiers sont actuellement équipés par le personnage.
 *
 * @param {Actor|null} actor - Acteur propriétaire de la technique.
 * @returns {Set<string>} Identifiants des métiers équipés.
 */
function getEquippedProfessionIds(actor) {
  return new Set([
    String(actor?.system?.techniques?.professionSlots?.first ?? "").trim(),
    String(actor?.system?.techniques?.professionSlots?.second ?? "").trim()
  ].filter(Boolean));
}

/**
 * Construit les choix de métiers sources pour une technique classique.
 *
 * Chaque choix indique :
 * - l’id du métier ;
 * - son nom affichable ;
 * - s’il est sélectionné comme source ;
 * - s’il est actuellement équipé.
 *
 * Les héritages techniques ne reçoivent aucun choix de métier.
 *
 * @param {Actor|null} actor - Acteur propriétaire.
 * @param {string[]} selectedProfessionIds - Métiers sélectionnés comme sources.
 * @param {Set<string>} equippedProfessionIds - Métiers équipés.
 * @param {boolean} isTechniqueItem - Indique si l’item est une technique classique.
 * @returns {{value: string, label: string, selected: boolean, isEquipped: boolean}[]} Choix de métiers.
 */
function buildProfessionChoices(
  actor,
  selectedProfessionIds,
  equippedProfessionIds,
  isTechniqueItem
) {
  if (!isTechniqueItem || !actor?.items?.contents) return [];

  const selectedSet = new Set(selectedProfessionIds);

  return actor.items.contents
    .filter((ownedItem) => ownedItem.type === "profession")
    .map((ownedItem) => {
      const id = String(ownedItem.id ?? "");

      return {
        value: id,
        label: ownedItem.name,
        selected: selectedSet.has(id),
        isEquipped: equippedProfessionIds.has(id)
      };
    });
}

/**
 * Récupère ou calcule le résumé XP d’une technique.
 *
 * Si les données dérivées existent déjà, elles sont réutilisées.
 * Sinon, le résumé est recalculé depuis les données système.
 *
 * @param {object} system - Données système de la technique.
 * @returns {object} Résumé XP.
 */
function getTechniqueXpSummary(system) {
  if (system?.derived?.xpBreakdown) {
    return {
      breakdown: system.derived.xpBreakdown,
      creationXp: Number(system?.derived?.creationXp ?? 0) || 0,
      powerXp: Number(system?.derived?.powerXp ?? 0) || 0,
      totalXp: Number(system?.derived?.totalXp ?? 0) || 0
    };
  }

  return buildTechniqueXpSummary(system);
}

/**
 * Récupère ou calcule le résumé de puissance d’une technique.
 *
 * @param {object} system - Données système de la technique.
 * @returns {object} Résumé de puissance.
 */
function getTechniquePowerSummary(system) {
  return system?.derived?.powerSummary ?? buildTechniquePowerSummary(system);
}

/**
 * Récupère ou calcule le résumé lisible d’une technique.
 *
 * @param {Item} item - Item technique.
 * @param {object} powerSummary - Résumé de puissance.
 * @param {object} xpSummary - Résumé XP.
 * @returns {object} Résumé lisible.
 */
function getTechniqueReadableSummary(item, powerSummary, xpSummary) {
  return item.system?.derived?.summary
    ?? buildTechniqueReadableSummary(item, powerSummary, xpSummary);
}

/**
 * Récupère ou calcule le budget de slots statistiques d’une technique.
 *
 * @param {object} system - Données système de la technique.
 * @param {Actor|null} actor - Acteur propriétaire.
 * @returns {object} Budget de slots statistiques.
 */
function getTechniqueSlotBudget(system, actor) {
  return system?.derived?.slotBudget
    ?? buildTechniqueSlotBudget(system, actor);
}

import { buildMergedSourceSections, buildLocalizedValidationSummary, buildTechniqueUsageContext, buildTechniqueSummaryContext, buildTechniquePowerSummaryContext, buildTechniqueReadableSummaryContext, buildTechniqueSections, buildTechniqueDamageModifierContext } from './sheet-context-technique-helpers.js';
export { TECHNIQUE_SECTION_KEYS, TECHNIQUE_SECTION_CONFIGS };
