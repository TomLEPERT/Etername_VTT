/**
 * Références de composants entre un métier et les Items indépendants.
 *
 * Valide les types, prépare un snapshot et respecte les champs historiques.
 * Module de fonctions pures : aucun appel aux documents Foundry ni DOM.
 */
import { getComponentBonuses } from './component-bonuses.js';

export const COMPONENT_TYPES = Object.freeze(['passive', 'key', 'condition', 'mechanic', 'state']);
export const COMPONENT_SECTIONS = Object.freeze({
  passive: 'passives', key: 'keys', condition: 'conditions',
  mechanic: 'mechanics', state: 'states'
});

/** Construit une référence stable avec snapshot de secours. */
export function buildComponentLink(document) {
  const type = String(document?.type ?? '');
  if (!COMPONENT_TYPES.includes(type)) throw new Error(`Type de composant invalide : ${type}`);
  const uuid = String(document?.uuid ?? '');
  if (!uuid) throw new Error('Un composant doit posséder un UUID Foundry');
  return {
    uuid, type,
    actorItemId: String(document?.parent?.documentName === 'Actor' ? document.id : ''),
    sourceUuid: String(document?.flags?.etername?.sourceComponentUuid ?? ''),
    name: String(document.name ?? ''),
    description: String(document.system?.description ?? ''),
    xpCost: Number(document.system?.xpCost ?? 0),
    bonusTarget: String(document.system?.bonusTarget ?? ''),
    bonusValue: Number(document.system?.bonusValue ?? 0),
    bonuses: getComponentBonuses(document.system)
  };
}

/** Empêche l'import de deux fois la même référence. */
export function appendComponentLink(links, link) {
  const previous = Array.isArray(links) ? links : [];
  if (previous.some((entry) => entry.uuid === link.uuid)) return previous;
  return [...previous, { ...link }];
}

/** Conversion de compatibilité pour les données historiques du métier. */
export function legacyEntryFromLink(link) {
  return {
    id: link.uuid, name: link.name, description: link.description,
    xpCost: link.xpCost, referenceKey: link.uuid,
    stateId: '', isActive: link.type === 'passive',
    hasActorBonuses: link.type === 'passive' && getComponentBonuses(link).some(row => row.target && row.value),
    actorBonuses: link.type === 'passive'
      ? getComponentBonuses(link).filter(row => row.target && row.value)
        .map((row, index) => ({
          id: `${link.uuid}:bonus:${index}`, targetKey: row.target, value: row.value, notes: ''
        }))
      : []
  };
}

/** Met à jour le tableau entier, sans sous-chemin d'ArrayField Foundry. */
export function addComponentToProfession(system, link) {
  const links = appendComponentLink(system?.components, link);
  if (links.length === (system?.components?.length ?? 0)) return null;
  const section = COMPONENT_SECTIONS[link.type];
  const entries = Array.isArray(system?.[section]) ? system[section] : [];
  return {
    'system.components': links,
    [`system.${section}`]: [...entries, legacyEntryFromLink(link)]
  };
}

/** Retrait ciblé : conserve les entrées historiques non liées. */
export function removeComponentFromProfession(system, uuid) {
  const links = Array.isArray(system?.components) ? system.components : [];
  const link = links.find((entry) => entry.uuid === uuid);
  if (!link) return null;
  const section = COMPONENT_SECTIONS[link.type];
  const entries = Array.isArray(system?.[section]) ? system[section] : [];
  return {
    'system.components': links.filter((entry) => entry.uuid !== uuid),
    [`system.${section}`]: entries.filter((entry) => entry.referenceKey !== uuid && entry.id !== uuid)
  };
}

/**
 * Rafraîchit explicitement un composant depuis son Item source.
 * Les données de progression personnalisées sont conservées : seuls le nom,
 * la description, le coût et le bonus automatique non personnalisé changent.
 */
export function refreshComponentInProfession(system, fresh) {
  const old = (system?.components ?? []).find((link) => link.uuid === fresh.uuid);
  if (!old) return null;
  const section = COMPONENT_SECTIONS[old.type];
  const nextLink = { ...old, ...fresh, type: old.type };
  const snapshot = legacyEntryFromLink(nextLink);
  return {
    'system.components': (system.components ?? []).map((link) =>
      link.uuid === fresh.uuid ? nextLink : link),
    [`system.${section}`]: (system?.[section] ?? []).map((entry) => {
      if (entry.id !== fresh.uuid && entry.referenceKey !== fresh.uuid) return entry;
      const result = { ...entry, name: snapshot.name, description: snapshot.description,
        xpCost: snapshot.xpCost };
      // Un bonus saisi manuellement reste prioritaire sur la définition source.
      const oldAuto = legacyEntryFromLink(old);
      if (JSON.stringify(entry.actorBonuses ?? []) === JSON.stringify(oldAuto.actorBonuses)) {
        result.hasActorBonuses = snapshot.hasActorBonuses;
        result.actorBonuses = snapshot.actorBonuses;
      }
      return result;
    })
  };
}
