/**
 * Helpers isolés de source-sync-service.js.
 * La séparation conserve les signatures et les références documentaires existantes.
 */
import { toInteger, toPositiveInteger } from '../../utils/numbers.js';
import {
  buildTechniqueModuleReferenceCandidates,
  normalizeTechniqueModuleReferenceKey,
  resolveTechniqueModuleStateId
} from "./module-reference-service.js";

import { TECHNIQUE_SYNC_SECTION_KEYS } from './source-sync-service.js';



/**
 * Recherche une entrée source dans un métier.
 *
 * L’ordre de recherche est volontaire :
 * 1. recherche par id exact ;
 * 2. recherche par clé de référence ;
 * 3. recherche par état ciblé.
 *
 * @param {Item} profession - Métier dans lequel chercher.
 * @param {string} sectionKey - Section du métier.
 * @param {object} [options={}] - Indices de recherche.
 * @param {string} [options.id=""] - Id source attendu.
 * @param {string} [options.referenceKey=""] - Clé de référence attendue.
 * @param {string} [options.stateId=""] - Id d’état attendu.
 * @param {object|null} [options.entry=null] - Entrée actuelle servant à générer des candidats de référence.
 * @returns {object|null} Entrée trouvée, ou `null`.
 */
function findProfessionEntry(
  profession,
  sectionKey,
  { id = "", referenceKey = "", stateId = "", entry = null } = {}
) {
  const entries = Array.isArray(profession?.system?.[sectionKey])
    ? profession.system[sectionKey]
    : [];

  const normalizedId = String(id ?? "").trim();

  if (normalizedId) {
    const exact = entries.find((candidate) => {
      return String(candidate?.id ?? "").trim() === normalizedId;
    });

    if (exact) return exact;
  }

  const candidates = buildReferenceCandidateSet({
    entry,
    sectionKey,
    referenceKey,
    stateId
  });

  if (candidates.size) {
    const byReference = entries.find((candidate) => {
      const entryReference = normalizeTechniqueModuleReferenceKey(
        candidate?.referenceKey ?? "",
        {
          sectionKey,
          name: candidate?.name ?? "",
          stateId: candidate?.stateId ?? ""
        }
      );

      return entryReference && candidates.has(entryReference);
    });

    if (byReference) return byReference;
  }

  const normalizedStateId = resolveTechniqueModuleStateId({
    stateId,
    referenceKey
  });

  if (normalizedStateId) {
    const byStateId = entries.find((candidate) => {
      return resolveTechniqueModuleStateId({
        stateId: candidate?.stateId ?? "",
        referenceKey: candidate?.referenceKey ?? ""
      }) === normalizedStateId;
    });

    if (byStateId) return byStateId;
  }

  return null;
}

/**
 * Compare une entrée de technique avec son entrée source.
 *
 * La fonction renvoie `true` si une différence est détectée sur :
 * - le nom ;
 * - la description ;
 * - le coût XP ;
 * - le statut universel ;
 * - la clé de référence ;
 * - l’état ciblé ;
 * - les slots statistiques ;
 * - le label de source.
 *
 * @param {object} entry - Entrée actuelle de la technique.
 * @param {object} sourceEntry - Entrée source du métier.
 * @param {Item} profession - Métier source.
 * @param {string} [sectionKey=""] - Section analysée.
 * @returns {boolean} `true` si l’entrée est obsolète.
 */
function hasTechniqueComponentSourceDifferences(
  entry,
  sourceEntry,
  profession,
  sectionKey = ""
) {
  const entryReference = normalizeTechniqueModuleReferenceKey(
    entry?.referenceKey ?? "",
    {
      sectionKey,
      name: entry?.name ?? "",
      stateId: entry?.stateId ?? ""
    }
  );

  const sourceReference = normalizeTechniqueModuleReferenceKey(
    sourceEntry?.referenceKey ?? "",
    {
      sectionKey,
      name: sourceEntry?.name ?? "",
      stateId: sourceEntry?.stateId ?? ""
    }
  );

  const entryStateId = resolveTechniqueModuleStateId({
    stateId: entry?.stateId ?? "",
    referenceKey: entry?.referenceKey ?? ""
  });

  const sourceStateId = resolveTechniqueModuleStateId({
    stateId: sourceEntry?.stateId ?? "",
    referenceKey: sourceEntry?.referenceKey ?? ""
  });

  return String(entry?.name ?? "") !== String(sourceEntry?.name ?? "")
    || String(entry?.description ?? "") !== String(sourceEntry?.description ?? "")
    || toInteger(entry?.xpCost) !== toInteger(sourceEntry?.xpCost)
    || Boolean(entry?.isUniversal) !== Boolean(sourceEntry?.isUniversal)
    || entryReference !== sourceReference
    || entryStateId !== sourceStateId
    || toPositiveInteger(entry?.extraStatisticSlots) !== toPositiveInteger(sourceEntry?.extraStatisticSlots)
    || JSON.stringify(entry?.statisticSlots ?? []) !== JSON.stringify(sourceEntry?.statisticSlots ?? [])
    || String(entry?.sourceLabel ?? "") !== String(profession?.name ?? "");
}

/**
 * Construit la liste des métiers candidats à la résolution d’une source.
 *
 * Priorité :
 * - métier explicitement référencé ;
 * - métiers sélectionnés sur la technique ;
 * - autres métiers possédés par l’acteur.
 *
 * Les doublons sont supprimés.
 *
 * @param {Actor} actor - Acteur propriétaire.
 * @param {string} preferredProfessionId - Métier source explicitement référencé.
 * @param {string[]} [selectedProfessionIds=[]] - Métiers sélectionnés.
 * @returns {Item[]} Métiers candidats.
 */
function getProfessionCandidates(
  actor,
  preferredProfessionId,
  selectedProfessionIds = []
) {
  const selectedSet = toIdSet(selectedProfessionIds);
  const preferred = preferredProfessionId
    ? actor?.items?.get?.(preferredProfessionId)
    : null;

  const professions = actor?.items?.contents?.filter((item) => {
    return item?.type === "profession";
  }) ?? [];

  const selected = professions.filter((item) => {
    return selectedSet.has(String(item.id ?? ""));
  });

  const remaining = professions.filter((item) => {
    return !selectedSet.has(String(item.id ?? ""));
  });

  return [preferred, ...selected, ...remaining].filter((item, index, list) => {
    if (item?.type !== "profession") return false;

    return list.findIndex((candidate) => {
      return String(candidate?.id ?? "") === String(item?.id ?? "");
    }) === index;
  });
}

/**
 * Normalise une clé de section synchronisable.
 *
 * Si la section est inconnue, `keys` est utilisée comme fallback.
 *
 * @param {unknown} sectionKey - Section brute.
 * @returns {"keys"|"conditions"|"mechanics"|"states"} Section normalisée.
 */
function normalizeSectionKey(sectionKey) {
  const normalized = String(sectionKey ?? "").trim();

  return TECHNIQUE_SYNC_SECTION_KEYS.includes(normalized)
    ? normalized
    : "keys";
}

/**
 * Construit l’ensemble des clés de référence candidates pour une entrée.
 *
 * @param {object} params - Paramètres de construction.
 * @param {object|null} params.entry - Entrée actuelle.
 * @param {string} params.sectionKey - Section analysée.
 * @param {string} params.referenceKey - Clé de référence directe.
 * @param {string} params.stateId - État ciblé.
 * @returns {Set<string>} Ensemble des références candidates.
 */
function buildReferenceCandidateSet({
  entry,
  sectionKey,
  referenceKey,
  stateId
}) {
  const candidates = new Set();

  for (const candidate of [
    referenceKey,
    ...buildTechniqueModuleReferenceCandidates(entry ?? {}, sectionKey)
  ]) {
    const normalizedReference = normalizeTechniqueModuleReferenceKey(
      candidate ?? "",
      {
        sectionKey,
        name: entry?.name ?? "",
        stateId: (stateId || entry?.stateId) ?? ""
      }
    );

    if (normalizedReference) {
      candidates.add(normalizedReference);
    }
  }

  return candidates;
}

/**
 * Vérifie si au moins un indice de recherche de source est disponible.
 *
 * @param {object} lookup - Données de recherche.
 * @returns {boolean} `true` si une recherche indirecte vaut la peine d’être tentée.
 */
function hasLookupClue(lookup) {
  return Boolean(
    lookup.id
    || lookup.referenceKey
    || lookup.stateId
  );
}

/**
 * Convertit une liste de valeurs en ensemble d’identifiants propres.
 *
 * @param {unknown[]} values - Valeurs brutes.
 * @returns {Set<string>} Ensemble d’identifiants non vides.
 */
function toIdSet(values) {
  return new Set(
    (Array.isArray(values) ? values : [])
      .map((value) => String(value ?? "").trim())
      .filter(Boolean)
  );
}



export { findProfessionEntry, hasTechniqueComponentSourceDifferences, getProfessionCandidates, normalizeSectionKey, hasLookupClue, toIdSet };
