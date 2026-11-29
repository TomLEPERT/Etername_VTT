/**
 * Helpers isolés de invocation-actor-service.js.
 * La séparation conserve les signatures et les références documentaires existantes.
 */
import { normalizeBonusTree } from "../../rules/bonuses/bonus-tree.js";
import { ETERNAME_ATTRIBUTE_MAX_VALUE } from "../constants/attributes.js";
import {
  INVOCATION_ATTRIBUTE_KEYS,
  INVOCATION_THRESHOLD_KEYS
} from "./invocation-definitions.js";
import { buildInvocationSummary } from "./invocation-service.js";

import { INVOCATION_ACTOR_FLAGS, ACTOR_SIZE_BY_INVOCATION_SIZE, TECHNIQUE_COMPONENT_SECTION_KEYS, normalizeId, normalizePositiveInteger, buildInvocationActorAttributeUpdates, buildInvocationGeneratedEffects, buildInvocationActorBaseData } from './invocation-actor-service.js';



/**
 * Construit les updates nécessaires pour synchroniser un acteur d’invocation existant.
 *
 * Cette fonction met à jour :
 * - nom ;
 * - image ;
 * - prototype token ;
 * - identité ;
 * - lien source ;
 * - bonus générés ;
 * - magie générée ;
 * - attributs.
 *
 * @param {Actor} sourceActor - Acteur source possédant le profil.
 * @param {Item} invocationItem - Item profil d’invocation.
 * @param {object} summary - Résumé d’invocation.
 * @returns {object} Updates Foundry au format chemin pointé.
 */
function buildInvocationActorSyncUpdates(sourceActor, invocationItem, summary) {
  const effects = buildInvocationGeneratedEffects(invocationItem, sourceActor, summary);

  return {
    name: invocationItem.name,
    img: invocationItem.img,
    "prototypeToken.name": invocationItem.name,
    "prototypeToken.actorLink": true,
    "prototypeToken.texture.src": invocationItem.img,
    "system.identity.description": String(invocationItem.system?.description ?? ""),
    "system.identity.gmNotes": String(invocationItem.system?.notes ?? ""),
    "system.identity.size": ACTOR_SIZE_BY_INVOCATION_SIZE[summary.size] ?? "medium",
    "system.invocation.sourceActorId": normalizeId(sourceActor?.id),
    "system.invocation.profileItemId": normalizeId(invocationItem?.id),
    "system.invocation.sourceTechniqueId": normalizeId(invocationItem.system?.techniqueId),
    "system.invocation.sourceInvocationSize": summary.size,
    "system.invocation.generatedFromPower": normalizePositiveInteger(summary.linkedTechniquePower ?? 0),
    "system.invocation.generatedBonuses": effects.generatedBonuses,
    "system.bonuses": effects.bonuses,
    "system.magic": effects.magicEntries,
    ...buildInvocationActorAttributeUpdates(invocationItem.system?.attributes ?? {})
  };
}

/**
 * Récupère les techniques sources à copier dans l’acteur d’invocation.
 *
 * La liste contient :
 * - la technique principale liée à l’invocation ;
 * - les techniques de seuil débloquées par la puissance.
 *
 * @param {Actor} sourceActor - Acteur source.
 * @param {Item} invocationItem - Item profil d’invocation.
 * @param {object} summary - Résumé d’invocation.
 * @returns {Item[]} Techniques sources valides.
 */
function getSourceTechniques(sourceActor, invocationItem, summary) {
  const ids = [];

  const primaryTechniqueId = normalizeId(invocationItem.system?.techniqueId);
  if (primaryTechniqueId) ids.push(primaryTechniqueId);

  for (const key of INVOCATION_THRESHOLD_KEYS) {
    const thresholdEntry = summary.thresholdSummaries?.find?.((entry) => entry.key === key);

    if (!thresholdEntry?.unlocked) continue;

    const techniqueId = normalizeId(invocationItem.system?.thresholds?.[key]?.techniqueId);
    if (techniqueId) ids.push(techniqueId);
  }

  return Array.from(new Set(ids))
    .map((id) => sourceActor?.items?.get?.(id) ?? null)
    .filter((item) => item?.type === "technique");
}

/**
 * Construit les données d’une technique générée pour l’acteur d’invocation.
 *
 * La technique est copiée depuis la source, puis nettoyée :
 * - suppression de l’id ;
 * - suppression des données dérivées ;
 * - préparation forcée ;
 * - suppression des métiers sources ;
 * - suppression des liens de source métier dans les composants ;
 * - ajout de flags permettant d’identifier la technique générée.
 *
 * @param {Item} sourceTechnique - Technique source à copier.
 * @param {Item} invocationItem - Profil d’invocation source.
 * @returns {object} Données d’item technique à créer.
 */
function buildGeneratedTechniqueData(sourceTechnique, invocationItem) {
  const data = sourceTechnique.toObject();

  delete data._id;
  delete data.id;

  data.system ??= {};
  delete data.system.derived;

  data.system.prepared = true;
  data.system.professionIds = [];

  for (const key of TECHNIQUE_COMPONENT_SECTION_KEYS) {
    if (!Array.isArray(data.system[key])) continue;

    data.system[key] = data.system[key].map((entry) => ({
      ...entry,
      sourceProfessionId: "",
      sourceEntryId: "",
      sourceReferenceKey: "",
      sourceLabel: ""
    }));
  }

  data.flags ??= {};
  data.flags.etername ??= {};
  data.flags.etername[INVOCATION_ACTOR_FLAGS.generatedTechnique] = true;
  data.flags.etername[INVOCATION_ACTOR_FLAGS.sourceTechniqueId] = sourceTechnique.id;
  data.flags.etername[INVOCATION_ACTOR_FLAGS.sourceProfileId] = invocationItem.id;

  return data;
}

/**
 * Récupère les techniques générées pour un profil d’invocation donné.
 *
 * @param {Actor} actor - Acteur d’invocation.
 * @param {string} profileId - Id de l’item profil d’invocation.
 * @returns {Item[]} Techniques générées liées à ce profil.
 */
function getGeneratedTechniquesForProfile(actor, profileId) {
  return actor.items.contents.filter((item) => {
    const flags = item.flags?.etername ?? {};

    return item.type === "technique"
      && flags[INVOCATION_ACTOR_FLAGS.generatedTechnique] === true
      && normalizeId(flags[INVOCATION_ACTOR_FLAGS.sourceProfileId]) === normalizeId(profileId);
  });
}

/**
 * Remplace les techniques générées d’un acteur d’invocation.
 *
 * La synchronisation supprime d’abord les anciennes techniques générées pour ce profil,
 * puis recrée les techniques depuis les sources actuellement valides.
 *
 * @param {Actor} actor - Acteur d’invocation à modifier.
 * @param {Actor} sourceActor - Acteur source.
 * @param {Item} invocationItem - Profil d’invocation.
 * @param {object} summary - Résumé d’invocation.
 * @returns {Promise<Item[]>} Techniques créées.
 */
async function replaceGeneratedTechniques(actor, sourceActor, invocationItem, summary) {
  const existing = getGeneratedTechniquesForProfile(actor, invocationItem.id);

  if (existing.length) {
    await actor.deleteEmbeddedDocuments(
      "Item",
      existing.map((item) => item.id),
      { render: false }
    );
  }

  const sourceTechniques = getSourceTechniques(sourceActor, invocationItem, summary);

  if (!sourceTechniques.length) return [];

  return actor.createEmbeddedDocuments(
    "Item",
    sourceTechniques.map((technique) => buildGeneratedTechniqueData(technique, invocationItem)),
    { render: false }
  );
}

/**
 * Récupère l’acteur d’invocation lié à un profil.
 *
 * Le lien est stocké dans `system.actorId` de l’item invocation.
 *
 * @param {Item} invocationItem - Profil d’invocation.
 * @returns {Actor|null} Acteur lié, ou `null`.
 */
export function getLinkedInvocationActor(invocationItem) {
  const actorId = normalizeId(invocationItem?.system?.actorId);

  if (!actorId) return null;

  return game.actors?.get?.(actorId) ?? null;
}

/**
 * Crée un nouvel acteur d’invocation depuis un profil.
 *
 * Après création :
 * - les techniques générées sont copiées ;
 * - l’id de l’acteur créé est enregistré dans le profil.
 *
 * @param {Actor} sourceActor - Acteur source possédant le profil.
 * @param {Item} invocationItem - Item profil d’invocation.
 * @returns {Promise<Actor|null>} Acteur créé, ou `null`.
 */
export async function createInvocationActorFromProfile(sourceActor, invocationItem) {
  const summary = buildInvocationSummary(invocationItem, sourceActor);
  const actorData = buildInvocationActorBaseData(sourceActor, invocationItem, summary);
  const created = await Actor.create(actorData, { renderSheet: false });

  if (!created) return null;

  await replaceGeneratedTechniques(created, sourceActor, invocationItem, summary);
  await invocationItem.update({ "system.actorId": created.id }, { render: false });

  return created;
}

/**
 * Synchronise un acteur d’invocation existant avec son profil source.
 *
 * La synchronisation met à jour :
 * - les données principales de l’acteur ;
 * - ses bonus générés ;
 * - ses attributs ;
 * - ses techniques générées ;
 * - le lien `system.actorId` du profil si nécessaire.
 *
 * @param {Actor} actor - Acteur d’invocation à synchroniser.
 * @param {Actor} sourceActor - Acteur source possédant le profil.
 * @param {Item} invocationItem - Item profil d’invocation.
 * @returns {Promise<Actor>} Acteur synchronisé.
 */
export async function syncInvocationActorFromProfile(actor, sourceActor, invocationItem) {
  const summary = buildInvocationSummary(invocationItem, sourceActor);

  await actor.update(
    buildInvocationActorSyncUpdates(sourceActor, invocationItem, summary),
    { render: false }
  );

  await replaceGeneratedTechniques(actor, sourceActor, invocationItem, summary);

  if (normalizeId(invocationItem.system?.actorId) !== normalizeId(actor.id)) {
    await invocationItem.update({ "system.actorId": actor.id }, { render: false });
  }

  return actor;
}

/**
 * Crée ou synchronise l’acteur lié à un profil d’invocation.
 *
 * Si le profil possède déjà un acteur lié, celui-ci est synchronisé.
 * Sinon, un nouvel acteur d’invocation est créé.
 *
 * @param {Actor} sourceActor - Acteur source possédant le profil.
 * @param {Item} invocationItem - Item profil d’invocation.
 * @returns {Promise<Actor|null>} Acteur créé ou synchronisé.
 */
export async function createOrSyncInvocationActor(sourceActor, invocationItem) {
  const linkedActor = getLinkedInvocationActor(invocationItem);

  if (linkedActor) {
    return syncInvocationActorFromProfile(linkedActor, sourceActor, invocationItem);
  }

  return createInvocationActorFromProfile(sourceActor, invocationItem);
}