/**
 * Préparation des données dérivées des métiers, techniques et héritages.
 *
 * Responsabilités :
 * - normaliser les données système des métiers ;
 * - normaliser les données système des techniques ;
 * - normaliser les données système des héritages passifs ou techniques ;
 * - préparer les entrées de builder : passifs, clés, conditions, mécaniques et états ;
 * - calculer les résumés dérivés des techniques : XP, puissance, résumé lisible et budget de slots ;
 * - garantir une structure stable pour les modules, bonus, compteurs et pistes de progression.
 *
 * Ce fichier doit rester centré sur la préparation de données.
 * Il ne doit pas gérer le DOM, les événements de fiche, la création d’items ou les messages de chat.
 */

import { asArray } from '../../../utils/arrays.js';
import { uniqueIds } from '../../../utils/ids.js';
import { toInteger, toPositiveInteger } from '../../../utils/numbers.js';
import {
  clampTechniquePower,
  normalizeTechniqueStatId,
  TECHNIQUE_POWER_THRESHOLDS
} from "../../techniques/stat-definitions.js";

import { buildTechniqueXpSummary } from "../../techniques/xp-service.js";
import {
  getTechniqueModuleStateDefinition,
  normalizeTechniqueModuleSlotType
} from "../../techniques/module-entry-config.js";

import {
  normalizeTechniqueModuleReferenceKey,
  resolveTechniqueModuleStateId
} from "../../techniques/module-reference-service.js";

import { buildTechniquePowerSummary } from "../../techniques/power-service.js";
import { buildTechniqueReadableSummary } from "../../techniques/summary-service.js";
import { buildTechniqueSlotBudget } from "../../techniques/slot-budget-service.js";

import {
  normalizeTechniqueLinkedAttributeKey,
  normalizeTechniqueUsageType
} from "../../techniques/usage-service.js";

import { normalizeProfessionProgressTrackData } from "../../../rules/professions/progress-track.js";

import {
  normalizeHeritageFeatureType,
  normalizeHeritageType
} from "../../constants/heritages.js";

const BUILDER_SECTION_KEYS = Object.freeze([
  "passives",
  "keys",
  "conditions",
  "mechanics",
  "states"
]);

const TECHNIQUE_COMPONENT_SECTION_KEYS = Object.freeze([
  "keys",
  "conditions",
  "mechanics",
  "states"
]);

/**
 * Prépare les données système d’un item métier.
 *
 * La fonction normalise :
 * - la description ;
 * - les passifs ;
 * - les clés ;
 * - les conditions ;
 * - les mécaniques ;
 * - les états ;
 * - les compteurs dérivés d’entrées.
 *
 * @param {Item} item - Item métier.
 * @param {object} system - Données système mutables de l’item.
 * @returns {void}
 */
export function prepareProfessionData(item, system) {
  system.description = String(system.description ?? "");

  system.passives = normalizeBuilderEntries(system.passives, {
    withActive: true,
    sectionKey: "passives"
  });

  system.keys = normalizeBuilderEntries(system.keys, {
    withUniversal: true,
    sectionKey: "keys"
  });

  system.conditions = normalizeBuilderEntries(system.conditions, {
    withUniversal: true,
    sectionKey: "conditions"
  });

  system.mechanics = normalizeBuilderEntries(system.mechanics, {
    withUniversal: true,
    sectionKey: "mechanics"
  });

  system.states = normalizeBuilderEntries(system.states, {
    withUniversal: true,
    sectionKey: "states"
  });

  system.derived ??= {};
  system.derived.entryCounts = buildEntryCounts(system);

  if (!String(item.name ?? "").trim()) {
    item.name = game.i18n.localize("ETERN.ITEM.DEFAULT_PROFESSION_NAME");
  }
}

/**
 * Prépare les données système d’un item technique.
 *
 * La fonction normalise les composants, statistiques, puissance et sources,
 * puis calcule les données dérivées utilisées par les fiches et le chat.
 *
 * @param {Item} item - Item technique.
 * @param {object} system - Données système mutables de l’item.
 * @returns {void}
 */
export function prepareTechniqueData(item, system) {
  system.description = String(system.description ?? "");
  system.prepared = Boolean(system.prepared);
  system.usageType = normalizeTechniqueUsageType(system.usageType ?? "attack");
  system.linkedAttributeKey = normalizeTechniqueLinkedAttributeKey(system.linkedAttributeKey ?? "magic");
  system.professionIds = uniqueIds(system.professionIds);

  system.keys = normalizeBuilderEntries(system.keys, {
    withSource: true,
    sectionKey: "keys"
  });

  system.conditions = normalizeBuilderEntries(system.conditions, {
    withSource: true,
    sectionKey: "conditions"
  });

  system.mechanics = normalizeBuilderEntries(system.mechanics, {
    withSource: true,
    sectionKey: "mechanics"
  });

  system.states = normalizeBuilderEntries(system.states, {
    withSource: true,
    sectionKey: "states"
  });

  system.statistics = normalizeTechniqueStatistics(system.statistics);
  system.power = clampTechniquePower(system.power ?? 0);
  system.powerEnhancements = normalizeTechniquePowerEnhancements(
    system.powerEnhancements,
    system.statistics
  );

  system.mainStatisticId = normalizeMainStatisticId(
    system.mainStatisticId,
    system.statistics
  );

  const xpSummary = buildTechniqueXpSummary(system);
  const powerSummary = buildTechniquePowerSummary(system);
  const readableSummary = buildTechniqueReadableSummary(item, powerSummary, xpSummary);
  const slotBudget = buildTechniqueSlotBudget(system, item.parent ?? null);

  system.derived ??= {};
  system.derived.creationXp = xpSummary.creationXp;
  system.derived.powerXp = xpSummary.powerXp;
  system.derived.totalXp = xpSummary.totalXp;
  system.derived.xpBreakdown = xpSummary.breakdown;
  system.derived.powerSummary = powerSummary;
  system.derived.summary = readableSummary;
  system.derived.slotBudget = slotBudget;

  if (!String(item.name ?? "").trim()) {
    item.name = game.i18n.localize("ETERN.ITEM.DEFAULT_TECHNIQUE_NAME");
  }
}

/**
 * Prépare les données système d’un héritage.
 *
 * Un héritage peut être :
 * - passif : il utilise une liste de passifs ;
 * - technique : il réutilise la préparation complète des techniques.
 *
 * @param {Item} item - Item héritage.
 * @param {object} system - Données système mutables de l’item.
 * @returns {void}
 */
export function prepareHeritageData(item, system) {
  const hadName = Boolean(String(item.name ?? "").trim());

  system.description = String(system.description ?? "");
  system.heritageType = normalizeHeritageType(system.heritageType ?? "ancestral");
  system.featureType = normalizeHeritageFeatureType(system.featureType ?? "passive");
  system.active = Boolean(system.active);
  system.prepared = Boolean(system.prepared);

  if (system.featureType === "technique") {
    system.passives = [];
    prepareTechniqueData(item, system);
  } else {
    prepareHeritagePassiveData(system);
  }

  if (!hadName) {
    item.name = game.i18n.localize(
      getDefaultHeritageNameKey(system.heritageType, system.featureType)
    );
  }
}

/**
 * Prépare les données propres à un héritage passif.
 *
 * @param {object} system - Données système de l’héritage.
 * @returns {void}
 */
function prepareHeritagePassiveData(system) {
  system.passives = normalizeBuilderEntries(system.passives, {
    withActive: true,
    sectionKey: "passives"
  });

  const passiveXp = system.passives.reduce((total, entry) => {
    return total + Math.max(0, toInteger(entry?.xpCost));
  }, 0);

  system.derived ??= {};
  system.derived.entryCounts = {
    passives: system.passives.length
  };
  system.derived.totalXp = passiveXp;
  system.derived.summary = {
    headline: String(system.description ?? ""),
    shortText: String(system.description ?? ""),
    professions: [],
    componentSections: [],
    statistics: []
  };
}

/**
 * Normalise les entrées d’une section de builder.
 *
 * Cette fonction est utilisée pour :
 * - les passifs ;
 * - les clés ;
 * - les conditions ;
 * - les mécaniques ;
 * - les états.
 *
 * Elle garantit une structure commune pour les capacités optionnelles :
 * slots statistiques, statistiques, compteur, améliorations, bonus acteur,
 * piste de progression et récompenses.
 *
 * @param {Array<object>} entries - Entrées brutes.
 * @param {object} [options={}] - Options de normalisation.
 * @param {boolean} [options.withActive=false] - Ajoute le champ `isActive`.
 * @param {boolean} [options.withUniversal=false] - Ajoute le champ `isUniversal`.
 * @param {boolean} [options.withSource=false] - Ajoute les champs de source métier.
 * @param {string} [options.sectionKey=""] - Section courante.
 * @returns {object[]} Entrées normalisées.
 */
function normalizeBuilderEntries(
  entries,
  {
    withActive = false,
    withUniversal = false,
    withSource = false,
    sectionKey = ""
  } = {}
) {
  return asArray(entries).map((entry) => {
    const rawStatisticSlots = normalizeTechniqueStatisticSlots(
      entry?.statisticSlots,
      entry?.extraStatisticSlots
    );

    const hasStatisticSlots = normalizeCapabilityFlag(
      entry,
      "hasStatisticSlots",
      rawStatisticSlots.length > 0
    );

    const statisticSlots = hasStatisticSlots ? rawStatisticSlots : [];

    const rawStatistics = normalizeTechniqueStatistics(entry?.statistics);
    const hasStatistics = normalizeCapabilityFlag(
      entry,
      "hasStatistics",
      rawStatistics.length > 0
    );
    const statistics = hasStatistics ? rawStatistics : [];

    const counter = normalizeTechniqueCounter(entry?.counter);

    const rawImprovements = normalizeTechniqueImprovements(entry?.improvements);
    const hasImprovements = normalizeCapabilityFlag(
      entry,
      "hasImprovements",
      rawImprovements.length > 0
    );
    const improvements = hasImprovements ? rawImprovements : [];

    const rawActorBonuses = normalizeTechniqueActorBonuses(entry?.actorBonuses);
    const hasActorBonuses = normalizeCapabilityFlag(
      entry,
      "hasActorBonuses",
      rawActorBonuses.length > 0
    );
    const actorBonuses = hasActorBonuses ? rawActorBonuses : [];

    const rawProgressTrack = normalizeTechniqueProgressTrack(entry?.progressTrack);
    const hasProgressTrack = normalizeProgressTrackFlag(entry, rawProgressTrack);
    const progressTrack = hasProgressTrack
      ? { ...rawProgressTrack, enabled: true }
      : normalizeTechniqueProgressTrack({ enabled: false, thresholds: [] });

    const rawProgressRewards = normalizeTechniqueProgressRewards(entry?.progressRewards);
    const hasProgressRewards = normalizeCapabilityFlag(
      entry,
      "hasProgressRewards",
      rawProgressRewards.length > 0
    );
    const progressRewards = hasProgressRewards ? rawProgressRewards : [];

    const referenceData = normalizeBuilderEntryReference(entry, sectionKey);

    return {
      id: String(entry?.id ?? foundry.utils.randomID()),
      name: String(entry?.name ?? referenceData.fallbackName),
      description: String(entry?.description ?? referenceData.fallbackDescription),
      xpCost: toInteger(entry?.xpCost),
      referenceKey: referenceData.referenceKey,
      stateId: referenceData.resolvedStateId,
      isGeneratedReference: referenceData.isGeneratedReference,

      extraStatisticSlots: sumTechniqueStatisticSlotCounts(statisticSlots),
      isQuickAccess: Boolean(entry?.isQuickAccess),

      hasStatisticSlots,
      statisticSlots,

      hasStatistics,
      statistics,

      counter,

      hasImprovements,
      improvements,

      hasActorBonuses,
      actorBonuses,

      hasProgressTrack,
      progressTrack,

      hasProgressRewards,
      progressRewards,

      ...(withActive ? { isActive: Boolean(entry?.isActive) } : {}),
      ...(withUniversal || withSource ? { isUniversal: Boolean(entry?.isUniversal) } : {}),
      ...(withSource ? normalizeSourceFields(entry, sectionKey, referenceData.resolvedStateId) : {})
    };
  });
}

import { normalizeBuilderEntryReference, normalizeSourceFields, normalizeCapabilityFlag, normalizeProgressTrackFlag, normalizeTechniqueStatistics, normalizeTechniqueStatisticSlots, sumTechniqueStatisticSlotCounts, normalizeTechniqueCounter, normalizeTechniqueImprovements, normalizeTechniqueActorBonuses, normalizeTechniqueProgressTrack, normalizeTechniqueProgressRewards, normalizeTechniquePowerEnhancements, normalizeMainStatisticId, getDefaultHeritageNameKey, buildEntryCounts } from './profession-technique-derived-helpers.js';
export { BUILDER_SECTION_KEYS };
