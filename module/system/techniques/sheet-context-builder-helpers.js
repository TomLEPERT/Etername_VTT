/**
 * Helpers isolés de sheet-context-builder.js.
 * La séparation conserve les signatures et les références documentaires existantes.
 */
import { asArray } from '../../utils/arrays.js';
import { toInteger, toPositiveInteger } from '../../utils/numbers.js';
import {
  getTechniqueStatDefinition,
  TECHNIQUE_POWER_THRESHOLDS
} from "./stat-definitions.js";
import { buildTechniqueEntrySourceStatus } from "./source-sync-service.js";
import {
  getTechniqueModuleBonusTargetChoices,
  getTechniqueModuleProgressAttributeChoices,
  getTechniqueModuleSlotChoices,
  getTechniqueModuleStateChoices
} from "./module-entry-config.js";
import { buildTechniqueEntryDisplayMeta } from "./component-display-service.js";
import {
  buildTechniqueModuleReferenceMeta,
  buildTechniqueModuleReferenceUsageMap
} from "./module-reference-service.js";
import {
  buildProfessionProgressTrack,
  isProfessionProgressThresholdReached
} from "../../rules/professions/progress-track.js";



/**
 * Prépare les entrées disponibles à l’ajout dans une section de technique.
 *
 * Ces entrées peuvent venir :
 * - des composants de base ;
 * - des métiers sources sélectionnés.
 *
 * @param {Array<object>} sourceEntries - Entrées sources disponibles.
 * @param {string} key - Section concernée.
 * @param {Map<string, number>} referenceUsage - Carte d’usage des références.
 * @returns {Array<object>} Entrées disponibles enrichies.
 */
function buildAvailableTechniqueEntries(sourceEntries, key, referenceUsage) {
  return asArray(sourceEntries).map((entry) => {
    const displayMeta = buildTechniqueEntryDisplayMeta(entry);
    const referenceMeta = buildTechniqueModuleReferenceMeta(entry, key, referenceUsage);
    const isBaseComponent = Boolean(entry.isBaseComponent);

    return {
      ...entry,
      ...displayMeta,
      ...buildReferenceDisplayContext(referenceMeta),
      sourceKind: String(entry.sourceKind ?? (isBaseComponent ? "base" : "profession")),
      isBaseComponent,
      sourceLabel: String(entry.sourceLabel ?? entry.professionName ?? ""),
      professionName: String(entry.professionName ?? entry.sourceLabel ?? ""),
      universalLabel: entry.isUniversal
        ? game.i18n.localize("ETERN.PROFESSION.UNIVERSAL")
        : "",
      baseComponentLabel: isBaseComponent
        ? game.i18n.localize("ETERN.TECHNIQUE.BASE_COMPONENTS.SOURCE_LABEL")
        : "",
      referenceLabel: String(entry.referenceKey ?? ""),
      slotBonusLabel: Number(entry.extraStatisticSlots ?? 0) > 0
        ? game.i18n.format("ETERN.TECHNIQUE.SLOTS.EXTRA_SOURCE_BADGE", {
            count: Number(entry.extraStatisticSlots ?? 0) || 0
          })
        : "",
      addLabel: buildAvailableEntryAddLabel(entry),
      dragLabel: isBaseComponent
        ? ""
        : game.i18n.localize("ETERN.TECHNIQUE.DRAG_HINT"),
      canDrag: !isBaseComponent,
      canOpenSource: Boolean(entry.professionId) && !isBaseComponent
    };
  });
}

/**
 * Construit le libellé du bouton d’ajout d’une entrée disponible.
 *
 * @param {object} entry - Entrée disponible.
 * @returns {string} Libellé localisé.
 */
function buildAvailableEntryAddLabel(entry) {
  if (entry.alreadyAdded) {
    return game.i18n.localize("ETERN.TECHNIQUE.ACTION.ALREADY_ADDED");
  }

  if (entry.isBaseComponent) {
    return game.i18n.localize("ETERN.TECHNIQUE.ACTION.ADD_BASE_COMPONENT");
  }

  return game.i18n.localize("ETERN.TECHNIQUE.ACTION.ADD_FROM_PROFESSION");
}

/**
 * Construit le contexte d’affichage du statut de source d’une entrée.
 *
 * Cette fonction adapte les données renvoyées par `source-sync-service.js`
 * au format attendu par les templates.
 *
 * @param {object} sourceStatus - Statut brut de synchronisation.
 * @returns {object} Statut localisé pour le template.
 */
function buildSourceStatusDisplayContext(sourceStatus) {
  return {
    canSync: Boolean(sourceStatus?.canSync),
    badgeLabel: sourceStatus?.badgeKey
      ? game.i18n.localize(sourceStatus.badgeKey)
      : "",
    badgeClass: String(sourceStatus?.badgeClass ?? ""),
    message: sourceStatus?.syncMessageKey
      ? game.i18n.localize(sourceStatus.syncMessageKey)
      : ""
  };
}

/**
 * Construit le contexte d’affichage d’une référence de module.
 *
 * Cette fonction indique si une référence est manquante, dupliquée,
 * générée automatiquement ou liée à un état système.
 *
 * @param {object} [referenceMeta={}] - Métadonnées de référence.
 * @returns {object} Contexte d’affichage de référence.
 */
function buildReferenceDisplayContext(referenceMeta = {}) {
  const hasReferenceKey = Boolean(referenceMeta?.hasReferenceKey);
  const hasDuplicateReference = Boolean(referenceMeta?.hasDuplicateReference);
  const isBuiltInStateReference = Boolean(referenceMeta?.isBuiltInStateReference);
  const isGeneratedReference = Boolean(referenceMeta?.isGeneratedReference);

  let statusKey = "ETERN.TECHNIQUE.MODULES.REFERENCE_STATUS.CUSTOM";
  let statusClass = "builder-inline-badge--muted";

  if (!hasReferenceKey) {
    statusKey = "ETERN.TECHNIQUE.MODULES.REFERENCE_STATUS.MISSING";
    statusClass = "builder-inline-badge--warning";
  } else if (hasDuplicateReference) {
    statusKey = "ETERN.TECHNIQUE.MODULES.REFERENCE_STATUS.DUPLICATE";
    statusClass = "builder-inline-badge--warning";
  } else if (isBuiltInStateReference) {
    statusKey = "ETERN.TECHNIQUE.MODULES.REFERENCE_STATUS.BUILTIN_STATE";
    statusClass = "builder-inline-badge--success";
  } else if (isGeneratedReference) {
    statusKey = "ETERN.TECHNIQUE.MODULES.REFERENCE_STATUS.AUTO";
    statusClass = "builder-inline-badge--muted";
  }

  return {
    resolvedReferenceKey: String(referenceMeta?.referenceKey ?? ""),
    referenceStatusLabel: game.i18n.localize(statusKey),
    referenceStatusClass: statusClass,
    referencePreviewLabel: game.i18n.format(
      "ETERN.TECHNIQUE.MODULES.REFERENCE_PREVIEW",
      {
        reference: String(referenceMeta?.referenceKey ?? "—")
      }
    ),
    hasDuplicateReference
  };
}

/**
 * Construit les entrées de slots statistiques d’un module.
 *
 * @param {Array<object>} statisticSlots - Slots bruts.
 * @returns {Array<object>} Slots prêts pour le template.
 */
function buildStatisticSlotEntries(statisticSlots) {
  return asArray(statisticSlots).map((slot, slotIndex) => ({
    index: slotIndex,
    id: String(slot?.id ?? ""),
    slotType: String(slot?.slotType ?? "free"),
    count: Math.max(1, toPositiveInteger(slot?.count) || 1),
    slotChoices: getTechniqueModuleSlotChoices(slot?.slotType ?? "free")
  }));
}

/**
 * Construit les badges de slots statistiques.
 *
 * @param {Array<object>} statisticSlots - Slots bruts.
 * @returns {string[]} Badges localisés.
 */
function buildSlotBadges(statisticSlots = []) {
  return asArray(statisticSlots).map((slot) => {
    const slotType = String(slot?.slotType ?? "free");
    const count = Math.max(1, toPositiveInteger(slot?.count) || 1);

    return game.i18n.format(
      `ETERN.TECHNIQUE.SLOTS.BADGE.${slotType.toUpperCase()}`,
      { count }
    );
  });
}

/**
 * Construit les statistiques embarquées dans une entrée de builder.
 *
 * Ces statistiques sont utilisées notamment par les passifs et certains modules.
 *
 * @param {Array<object>} statistics - Statistiques brutes.
 * @param {Array<object>} statCatalog - Catalogue des statistiques.
 * @returns {Array<object>} Statistiques prêtes pour le template.
 */
function buildEmbeddedStatisticEntries(statistics, statCatalog) {
  return asArray(statistics).map((stat, statIndex) => ({
    index: statIndex,
    id: String(stat?.id ?? ""),
    statId: String(stat?.statId ?? "damage"),
    statChoices: asArray(statCatalog).map((choice) => ({
      ...choice,
      selected: choice.value === String(stat?.statId ?? "damage")
    }))
  }));
}

/**
 * Construit le contexte d’un compteur de module.
 *
 * @param {object} counter - Données brutes du compteur.
 * @returns {object} Compteur prêt pour le template.
 */
function buildCounterContext(counter) {
  return {
    enabled: Boolean(counter?.enabled),
    label: String(counter?.label ?? ""),
    current: toPositiveInteger(counter?.current),
    max: toPositiveInteger(counter?.max),
    resetNote: String(counter?.resetNote ?? "")
  };
}

/**
 * Construit les entrées d’amélioration d’un module.
 *
 * @param {Array<object>} improvements - Améliorations brutes.
 * @returns {Array<object>} Améliorations prêtes pour le template.
 */
function buildImprovementEntries(improvements) {
  return asArray(improvements).map((improvement, improvementIndex) => {
    const xpStep = Math.max(1, toPositiveInteger(improvement?.xpStep) || 1);
    const rank = toPositiveInteger(improvement?.rank);

    return {
      index: improvementIndex,
      id: String(improvement?.id ?? ""),
      label: String(improvement?.label ?? ""),
      xpStep,
      rank,
      cumulativeXp: xpStep * rank,
      nextXp: xpStep * (rank + 1),
      notes: String(improvement?.notes ?? "")
    };
  });
}

/**
 * Construit les bonus acteur d’un module.
 *
 * @param {Array<object>} actorBonuses - Bonus bruts.
 * @returns {Array<object>} Bonus prêts pour le template.
 */
function buildActorBonusEntries(actorBonuses) {
  return asArray(actorBonuses).map((bonus, bonusIndex) => ({
    index: bonusIndex,
    id: String(bonus?.id ?? ""),
    targetKey: String(bonus?.targetKey ?? ""),
    value: toInteger(bonus?.value),
    notes: String(bonus?.notes ?? ""),
    targetChoices: getTechniqueModuleBonusTargetChoices(bonus?.targetKey ?? "")
  }));
}

/**
 * Construit le contexte de piste de progression d’un module.
 *
 * @param {object} progressTrack - Données brutes de piste.
 * @returns {object} Piste de progression prête pour le template.
 */
function buildProgressTrackContext(progressTrack) {
  return {
    ...buildProfessionProgressTrack(progressTrack),
    attributeChoices: getTechniqueModuleProgressAttributeChoices(
      progressTrack?.testAttributeKey ?? ""
    )
  };
}

/**
 * Construit les récompenses de progression d’un module.
 *
 * @param {Array<object>} progressRewards - Récompenses brutes.
 * @param {object} progressTrack - Piste de progression associée.
 * @returns {Array<object>} Récompenses prêtes pour le template.
 */
function buildProgressRewardEntries(progressRewards, progressTrack) {
  return asArray(progressRewards).map((reward, rewardIndex) => {
    const threshold = toPositiveInteger(reward?.threshold);
    const isReached = isProfessionProgressThresholdReached(progressTrack, threshold);

    return {
      index: rewardIndex,
      id: String(reward?.id ?? ""),
      threshold,
      targetKey: String(reward?.targetKey ?? ""),
      value: toInteger(reward?.value),
      notes: String(reward?.notes ?? ""),
      targetChoices: getTechniqueModuleBonusTargetChoices(reward?.targetKey ?? ""),
      isReached,
      reachedLabel: game.i18n.localize(
        isReached
          ? "ETERN.TECHNIQUE.MODULES.PROGRESS_REWARD_REACHED"
          : "ETERN.TECHNIQUE.MODULES.PROGRESS_REWARD_LOCKED"
      )
    };
  });
}

/**
 * Formate un coût XP signé.
 *
 * Exemple :
 * - `2` devient `+2` ;
 * - `0` devient `0` ;
 * - `-1` devient `-1`.
 *
 * @param {unknown} value - Valeur brute.
 * @returns {string} Coût XP formaté.
 */
function formatSignedXp(value) {
  const amount = toInteger(value);

  return amount > 0 ? `+${amount}` : `${amount}`;
}



export { buildAvailableTechniqueEntries, buildSourceStatusDisplayContext, buildReferenceDisplayContext, buildStatisticSlotEntries, buildSlotBadges, buildEmbeddedStatisticEntries, buildCounterContext, buildImprovementEntries, buildActorBonusEntries, buildProgressTrackContext, buildProgressRewardEntries, formatSignedXp };
