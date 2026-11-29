/**
 * Helpers isolés de sheet-context-technique.js.
 * La séparation conserve les signatures et les références documentaires existantes.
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
import { getActorTechniquePowerBonus } from './technique-runtime-power.js';
import { parseDamageDiceCount } from '../rolls/damage-dice.js';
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

import { TECHNIQUE_SECTION_KEYS, TECHNIQUE_SECTION_CONFIGS } from './sheet-context-technique.js';



/**
 * Construit les sections de sources disponibles pour les composants.
 *
 * Les sources sont composées de deux blocs :
 * - les composants de base disponibles pour tout le monde ;
 * - les composants venant des métiers sélectionnés, uniquement pour les techniques classiques.
 *
 * @param {object} params - Paramètres de construction.
 * @param {Actor|null} params.actor - Acteur propriétaire.
 * @param {object} params.system - Données système de la technique.
 * @param {string[]} params.selectedProfessionIds - Métiers sélectionnés.
 * @param {boolean} params.isTechniqueItem - Indique si l’item est une technique classique.
 * @returns {{keys: object[], conditions: object[], mechanics: object[], states: object[]}} Sections fusionnées.
 */
function buildMergedSourceSections({
  actor,
  system,
  selectedProfessionIds,
  isTechniqueItem
}) {
  const baseSourceSections = buildTechniqueBaseComponentSourceSections(system);

  // Le nouveau modèle fournit les composants via leurs Items embarqués.
  // Ne pas réintroduire en doublon les anciennes copies des métiers.
  const hasLinkedItems = selectedProfessionIds.some(id =>
    (actor?.items?.get?.(id)?.system?.components?.length ?? 0) > 0
  );
  const professionSourceSections = isTechniqueItem && !hasLinkedItems
    ? buildTechniqueProfessionSourceSections(actor, selectedProfessionIds, system)
    : createEmptySourceSections();

  return mergeTechniqueSourceSections(baseSourceSections, professionSourceSections);
}

/**
 * Construit le résumé de validation localisé d’une technique.
 *
 * Les erreurs et avertissements bruts sont convertis en messages localisés
 * avant d’être envoyés au template.
 *
 * @param {Item} item - Item technique.
 * @returns {object} Résumé de validation localisé.
 */
function buildLocalizedValidationSummary(item) {
  const validation = buildTechniqueValidationSummary(item);

  return {
    ...validation,
    errors: validation.errors.map(localizeValidationMessage),
    warnings: validation.warnings.map(localizeValidationMessage)
  };
}

/**
 * Construit le contexte lié au type d’usage de la technique.
 *
 * Le contexte distingue :
 * - les techniques d’attaque ;
 * - les techniques rituelles ;
 * - l’attribut lié utilisé par les rituels.
 *
 * @param {object} system - Données système de la technique.
 * @returns {object} Contexte d’usage.
 */
function buildTechniqueUsageContext(system) {
  const usageType = normalizeTechniqueUsageType(system?.usageType ?? "attack");
  const linkedAttributeKey = normalizeTechniqueLinkedAttributeKey(
    system?.linkedAttributeKey ?? "magic"
  );

  return {
    type: usageType,
    usageChoices: getTechniqueUsageChoices(usageType),
    linkedAttributeKey,
    linkedAttributeChoices: getTechniqueLinkedAttributeChoices(linkedAttributeKey),
    isAttack: usageType === "attack",
    isRitual: usageType === "ritual"
  };
}

/**
 * Construit le résumé XP court envoyé au template.
 *
 * @param {object} xpSummary - Résumé XP.
 * @param {object} readableSummary - Résumé lisible.
 * @returns {object} Résumé synthétique.
 */
function buildTechniqueSummaryContext(xpSummary, readableSummary) {
  return {
    creationXp: Number(xpSummary.creationXp ?? 0) || 0,
    powerXp: Number(xpSummary.powerXp ?? 0) || 0,
    totalXp: Number(xpSummary.totalXp ?? 0) || 0,
    breakdown: xpSummary.breakdown ?? {},
    headline: String(readableSummary.headline ?? ""),
    shortText: String(readableSummary.shortText ?? "")
  };
}

/**
 * Construit le contexte de puissance envoyé au template.
 *
 * @param {object} powerSummary - Résumé de puissance.
 * @returns {object} Contexte de puissance.
 */
function buildTechniquePowerSummaryContext(powerSummary) {
  return {
    power: Number(powerSummary.power ?? 0) || 0,
    availableBonusRanks: Number(powerSummary.availableBonusRanks ?? 0) || 0,
    assignedBonusRanks: Number(powerSummary.assignedBonusRanks ?? 0) || 0,
    missingBonusRanks: Number(powerSummary.missingBonusRanks ?? 0) || 0,
    stepCosts: asArray(powerSummary.stepCosts)
  };
}

/**
 * Construit le résumé lisible envoyé au template.
 *
 * @param {object} readableSummary - Résumé lisible brut.
 * @returns {object} Résumé lisible sécurisé.
 */
function buildTechniqueReadableSummaryContext(readableSummary) {
  return {
    professions: asArray(readableSummary.professions),
    headline: String(readableSummary.headline ?? ""),
    shortText: String(readableSummary.shortText ?? ""),
    componentSections: asArray(readableSummary.componentSections)
  };
}

/**
 * Construit les sections de composants affichées dans la fiche technique.
 *
 * Chaque section reçoit :
 * - l’acteur ;
 * - les métiers sources sélectionnés ;
 * - la clé de section ;
 * - le label localisé ;
 * - les entrées déjà présentes sur la technique ;
 * - les sources disponibles ;
 * - les options propres à la section.
 *
 * @param {object} params - Paramètres de construction.
 * @param {Actor|null} params.actor - Acteur propriétaire.
 * @param {string[]} params.selectedProfessionIds - Métiers sélectionnés.
 * @param {object} params.system - Données système de la technique.
 * @param {object} params.sourceSections - Sources disponibles par section.
 * @returns {object[]} Sections prêtes pour le template.
 */
function buildTechniqueSections({
  actor,
  selectedProfessionIds,
  system,
  sourceSections
}) {
  return TECHNIQUE_SECTION_CONFIGS.map((config) => {
    return buildTechniqueSectionContext(
      actor,
      selectedProfessionIds,
      config.key,
      game.i18n.localize(config.labelKey),
      system?.[config.key],
      sourceSections[config.key],
      {
        emptyLabelKey: config.emptyLabelKey,
        withExtraStatisticSlots: Boolean(config.withExtraStatisticSlots)
      }
    );
  });
}

/**
 * Fusionne plusieurs sources de composants de technique.
 *
 * Chaque source doit pouvoir contenir les sections :
 * - `keys`
 * - `conditions`
 * - `mechanics`
 * - `states`
 *
 * Les entrées sont concaténées dans l’ordre des sources reçues.
 *
 * @param {...object} sources - Sources à fusionner.
 * @returns {{keys: object[], conditions: object[], mechanics: object[], states: object[]}} Sources fusionnées.
 */
function mergeTechniqueSourceSections(...sources) {
  return TECHNIQUE_SECTION_KEYS.reduce((result, sectionKey) => {
    result[sectionKey] = sources.flatMap((source) => {
      return Array.isArray(source?.[sectionKey])
        ? source[sectionKey]
        : [];
    });

    return result;
  }, {});
}

/**
 * Crée une structure vide de sections de sources.
 *
 * @returns {{keys: object[], conditions: object[], mechanics: object[], states: object[]}} Sections vides.
 */
function createEmptySourceSections() {
  return {
    keys: [],
    conditions: [],
    mechanics: [],
    states: []
  };
}



/** Prépare les entrées de l'éditeur de DM et son aperçu dynamique. */
function buildTechniqueDamageModifierContext(item, actor) {
  const system = item.system ?? {};
  // Recalcule l'aperçu au lieu de relire un résumé potentiellement périmé.
  const runtimePower = getActorTechniquePowerBonus(actor);
  const statistics = buildTechniquePowerSummary(system, { bonusPower: runtimePower }).statistics
    .filter((entry) => entry.active);
  const damageDice = statistics.filter((entry) => entry.statId === 'damage')
    .reduce((sum, entry) => sum + parseDamageDiceCount(entry.finalValue, actor, { fallback: 0 }), 0);
  const baseDamage = `${damageDice || 1}d6`;
  const result = buildTechniqueDamageTotal(baseDamage, item, actor);
  const weapons = asArray(actor?.items?.contents).filter((entry) => entry.type === 'weapon');

  return {
    hasActor: Boolean(actor),
    hasWeapons: weapons.length > 0,
    baseDamage: baseDamage || '1d6',
    totalDice: result.totalDice,
    entries: asArray(system.damageModifiers).map((entry, index) => {
      const id = String(entry?.id ?? '');
      const type = String(entry?.type ?? 'custom');
      const selectedWeaponId = String(entry?.weaponId ?? '');
      const resolved = result.modifiers[index] ?? {};
      const weaponChoices = weapons.map((weapon) => ({
        value: weapon.id,
        label: weapon.name,
        selected: weapon.id === selectedWeaponId
      }));
      if (selectedWeaponId && !weaponChoices.some((choice) => choice.selected)) {
        weaponChoices.unshift({
          value: selectedWeaponId,
          label: game.i18n.localize('ETERN.TECHNIQUE.DAMAGE_MODIFIERS.MISSING_WEAPON'),
          selected: true
        });
      }
      return {
        id, index, displayIndex: index + 1, type,
        noWeapons: weapons.length === 0,
        isAttribute: type === 'attribute',
        isWeapon: type === 'weapon',
        isCustom: type === 'custom',
        dice: Number(entry?.dice ?? 0),
        resolvedDice: Number(resolved.dice ?? 0),
        missing: Boolean(resolved.missing),
        typeChoices: [
          { value: 'attribute', label: game.i18n.localize('ETERN.TECHNIQUE.DAMAGE_MODIFIERS.ATTRIBUTE'), selected: type === 'attribute' },
          { value: 'weapon', label: game.i18n.localize('ETERN.TECHNIQUE.DAMAGE_MODIFIERS.WEAPON'), selected: type === 'weapon' },
          { value: 'custom', label: game.i18n.localize('ETERN.TECHNIQUE.DAMAGE_MODIFIERS.CUSTOM'), selected: type === 'custom' }
        ],
        attributeChoices: Object.entries(ETERNAME_ATTRIBUTES).map(([key, meta]) => ({
          value: key,
          label: `${meta.abbr} — ${game.i18n.localize(meta.label)}`,
          selected: key === String(entry?.attributeKey ?? 'strength')
        })),
        weaponChoices
      };
    })
  };
}

export { buildMergedSourceSections, buildLocalizedValidationSummary, buildTechniqueUsageContext, buildTechniqueSummaryContext, buildTechniquePowerSummaryContext, buildTechniqueReadableSummaryContext, buildTechniqueSections, buildTechniqueDamageModifierContext };
