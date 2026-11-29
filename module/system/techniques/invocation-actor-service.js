/**
 * Service de création et de synchronisation des acteurs d’invocation.
 *
 * Responsabilités :
 * - créer un acteur `invocation` à partir d’un item profil d’invocation ;
 * - synchroniser un acteur d’invocation existant avec son profil source ;
 * - recopier les attributs, la taille, l’image et les notes du profil ;
 * - appliquer les bonus générés par la puissance de la technique liée ;
 * - générer les techniques utilisables par l’invocation depuis la technique principale
 *   et les techniques débloquées par seuils ;
 * - maintenir le lien entre l’item profil d’invocation et l’acteur généré.
 *
 * Ce fichier doit rester dédié à la génération/synchronisation des acteurs d’invocation.
 * Il ne doit pas contenir la logique de fiche, de validation UI ou les définitions de règles d’invocation.
 */

import { normalizeBonusTree } from "../../rules/bonuses/bonus-tree.js";
import { ETERNAME_ATTRIBUTE_MAX_VALUE } from "../constants/attributes.js";
import {
  INVOCATION_ATTRIBUTE_KEYS,
  INVOCATION_THRESHOLD_KEYS
} from "./invocation-definitions.js";
import { buildInvocationSummary } from "./invocation-service.js";

const INVOCATION_ACTOR_FLAGS = Object.freeze({
  generatedTechnique: "generatedInvocationTechnique",
  sourceTechniqueId: "invocationSourceTechniqueId",
  sourceProfileId: "invocationSourceProfileId"
});

const ACTOR_SIZE_BY_INVOCATION_SIZE = Object.freeze({
  tiny: "very_small",
  small: "small",
  medium: "medium",
  large: "large",
  huge: "very_large",
  colossal: "colossal"
});

const TECHNIQUE_COMPONENT_SECTION_KEYS = Object.freeze([
  "keys",
  "conditions",
  "mechanics",
  "states"
]);

/**
 * Normalise une valeur en identifiant texte.
 *
 * @param {unknown} value - Valeur brute.
 * @returns {string} Identifiant nettoyé.
 */
function normalizeId(value) {
  return String(value ?? "").trim();
}

/**
 * Convertit une valeur en entier positif borné.
 *
 * Les valeurs invalides deviennent le fallback.
 * Les valeurs négatives reviennent aussi au fallback.
 *
 * @param {unknown} value - Valeur brute.
 * @param {number} [fallback=0] - Valeur utilisée si l’entrée est invalide ou négative.
 * @param {number} [max=Number.POSITIVE_INFINITY] - Valeur maximale autorisée.
 * @returns {number} Entier positif borné.
 */
function normalizePositiveInteger(
  value,
  fallback = 0,
  max = Number.POSITIVE_INFINITY
) {
  const numericValue = Number(value ?? fallback);

  if (!Number.isFinite(numericValue)) return fallback;

  const normalized = Math.floor(numericValue);

  if (normalized < 0) return fallback;

  return Math.min(normalized, max);
}

/**
 * Construit les updates d’attributs pour un acteur d’invocation.
 *
 * Chaque attribut reçoit :
 * - une valeur bornée entre 0 et `ETERNAME_ATTRIBUTE_MAX_VALUE` ;
 * - des ticks remis à 0.
 *
 * @param {object} [attributes={}] - Attributs bruts du profil d’invocation.
 * @returns {Record<string, number>} Updates Foundry au format chemin pointé.
 */
function buildInvocationActorAttributeUpdates(attributes = {}) {
  const updates = {};

  for (const key of INVOCATION_ATTRIBUTE_KEYS) {
    updates[`system.attributes.${key}.value`] = normalizePositiveInteger(
      attributes?.[key] ?? 0,
      0,
      ETERNAME_ATTRIBUTE_MAX_VALUE
    );
    updates[`system.attributes.${key}.ticks`] = 0;
  }

  return updates;
}

/**
 * Crée un arbre de bonus vide pour une invocation.
 *
 * La fonction passe par `normalizeBonusTree` pour garantir une structure complète
 * compatible avec les calculs d’acteur.
 *
 * @returns {object} Arbre de bonus normalisé.
 */
function createInvocationBonusTree() {
  return normalizeBonusTree({});
}

/**
 * Crée la structure des bonus générés par la puissance d’invocation.
 *
 * Ces données servent de trace dans l’acteur généré pour savoir quels bonus
 * ont été appliqués depuis le profil.
 *
 * @returns {{damageDiceBonus: number, magicTypes: string[], appliedPowerBoons: object[]}} Bonus générés.
 */
function createInvocationGeneratedBonuses() {
  return {
    damageDiceBonus: 0,
    magicTypes: [],
    appliedPowerBoons: []
  };
}

/**
 * Normalise une liste de chaînes uniques.
 *
 * @param {unknown[]} [values=[]] - Valeurs brutes.
 * @returns {string[]} Chaînes uniques non vides.
 */
function uniqueStrings(values = []) {
  return Array.from(new Set(
    (Array.isArray(values) ? values : [])
      .map((value) => String(value ?? "").trim())
      .filter(Boolean)
  ));
}

/**
 * Crée les entrées de magie générées par les bonus de puissance.
 *
 * Attention :
 * cette fonction génère de nouveaux ids à chaque appel. C’est acceptable si la magie
 * est entièrement régénérée à chaque synchronisation, mais cela peut réinitialiser
 * l’état courant des entrées existantes.
 *
 * @param {string[]} [types=[]] - Types de magie générés.
 * @returns {{id: string, type: string, current: number}[]} Entrées de magie.
 */
function createInvocationMagicEntries(types = []) {
  return uniqueStrings(types).map((type) => ({
    id: foundry.utils.randomID(),
    type,
    current: 0
  }));
}

/**
 * Construit les effets générés d’une invocation.
 *
 * Les effets proviennent des bonus de puissance actuellement appliqués.
 * Ils peuvent modifier :
 * - les PV max ;
 * - les attributs ;
 * - les dégâts ;
 * - la défense ;
 * - les précisions d’attaque ;
 * - les sauvegardes ;
 * - les types de magie disponibles.
 *
 * @param {Item} invocationItem - Item profil d’invocation.
 * @param {Actor} sourceActor - Acteur source possédant le profil.
 * @param {object|null} [summary=null] - Résumé d’invocation déjà calculé.
 * @returns {{bonuses: object, magicEntries: object[], generatedBonuses: object}} Effets générés.
 */
function buildInvocationGeneratedEffects(invocationItem, sourceActor, summary = null) {
  const resolvedSummary = summary ?? buildInvocationSummary(invocationItem, sourceActor);

  const bonuses = createInvocationBonusTree();
  const generatedBonuses = createInvocationGeneratedBonuses();
  const magicTypes = [];

  for (const entry of resolvedSummary.powerBoons ?? []) {
    const applied = Boolean(entry.isApplied);

    generatedBonuses.appliedPowerBoons.push({
      id: String(entry.id ?? ""),
      type: String(entry.type ?? ""),
      target: String(entry.target ?? ""),
      applied
    });

    if (!applied) continue;

    switch (String(entry.type ?? "")) {
      case "hp":
        bonuses.hpMax += 1;
        break;

      case "attribute":
        if (entry.target && entry.target in bonuses.attributesValue) {
          bonuses.attributesValue[entry.target] += 1;
        }
        break;

      case "damage":
        generatedBonuses.damageDiceBonus += 1;
        break;

      case "defense":
        bonuses.combat.def += 1;
        break;

      case "attack":
        if (entry.target && entry.target in bonuses.combat) {
          bonuses.combat[entry.target] += 1;
        }
        break;

      case "save":
        if (entry.target && entry.target in bonuses.saves) {
          bonuses.saves[entry.target] += 1;
        }
        break;

      case "magic":
        if (entry.target) magicTypes.push(entry.target);
        break;

      default:
        break;
    }
  }

  generatedBonuses.magicTypes = uniqueStrings(magicTypes);

  return {
    bonuses: normalizeBonusTree(bonuses),
    magicEntries: createInvocationMagicEntries(generatedBonuses.magicTypes),
    generatedBonuses
  };
}

/**
 * Construit les données initiales d’un acteur d’invocation.
 *
 * Cette fonction est utilisée uniquement lors de la création d’un nouvel acteur.
 *
 * @param {Actor} sourceActor - Acteur source possédant le profil.
 * @param {Item} invocationItem - Item profil d’invocation.
 * @param {object} summary - Résumé d’invocation.
 * @returns {object} Données complètes pour `Actor.create`.
 */
function buildInvocationActorBaseData(sourceActor, invocationItem, summary) {
  const effects = buildInvocationGeneratedEffects(invocationItem, sourceActor, summary);

  return {
    name: invocationItem.name,
    type: "invocation",
    img: invocationItem.img,
    prototypeToken: {
      name: invocationItem.name,
      actorLink: true,
      texture: {
        src: invocationItem.img
      }
    },
    system: {
      identity: {
        description: String(invocationItem.system?.description ?? ""),
        gmNotes: String(invocationItem.system?.notes ?? ""),
        size: ACTOR_SIZE_BY_INVOCATION_SIZE[summary.size] ?? "medium"
      },
      invocation: {
        sourceActorId: normalizeId(sourceActor?.id),
        profileItemId: normalizeId(invocationItem?.id),
        sourceTechniqueId: normalizeId(invocationItem.system?.techniqueId),
        sourceInvocationSize: summary.size,
        generatedFromPower: normalizePositiveInteger(summary.linkedTechniquePower ?? 0),
        generatedBonuses: effects.generatedBonuses
      },
      bonuses: effects.bonuses,
      magic: effects.magicEntries,
      attributes: Object.fromEntries(
        INVOCATION_ATTRIBUTE_KEYS.map((key) => [
          key,
          {
            value: normalizePositiveInteger(
              invocationItem.system?.attributes?.[key] ?? 0,
              0,
              ETERNAME_ATTRIBUTE_MAX_VALUE
            ),
            ticks: 0
          }
        ])
      )
    }
  };
}

import { getLinkedInvocationActor, createInvocationActorFromProfile, syncInvocationActorFromProfile, createOrSyncInvocationActor } from './invocation-actor-service-helpers.js';
export { getLinkedInvocationActor, createInvocationActorFromProfile, syncInvocationActorFromProfile, createOrSyncInvocationActor };
export { INVOCATION_ACTOR_FLAGS, ACTOR_SIZE_BY_INVOCATION_SIZE, TECHNIQUE_COMPONENT_SECTION_KEYS, normalizeId, normalizePositiveInteger, buildInvocationActorAttributeUpdates, buildInvocationGeneratedEffects, buildInvocationActorBaseData };
