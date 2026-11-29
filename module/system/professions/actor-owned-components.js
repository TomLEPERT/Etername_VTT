/**
 * Copie les composants d'un métier dans le personnage propriétaire.
 * Les UUID du compendium restent des provenances, jamais les documents édités.
 * Les IDs locaux sont stockés explicitement pour survivre au clonage d'Actor.
 * Ne change aucun calcul métier ni composant de la bibliothèque.
 */
import { COMPONENT_SECTIONS, COMPONENT_TYPES, buildComponentLink } from './linked-components.js';

/** Résout un lien local uniquement dans l'inventaire de SON acteur. */
export function findOwnedComponent(actor, link) {
  const byId = String(link?.actorItemId ?? '');
  if (byId) {
    const owned = actor?.items?.get?.(byId);
    if (owned?.type === link.type) return owned;
  }
  const uuid = String(link?.uuid ?? '');
  const candidate = (actor?.items?.contents ?? []).find(item => item.uuid === uuid);
  return candidate?.type === link?.type ? candidate : null;
}

/** Construit un Item indépendant à partir d'une source ou de son snapshot. */
export function createComponentCopyData(link, source = null) {
  if (!COMPONENT_TYPES.includes(link?.type)) return null;
  const data = source?.toObject?.() ?? {
    type: link.type, name: link.name || link.type, img: 'icons/svg/book.svg',
    system: { description: link.description || '', xpCost: Number(link.xpCost ?? 0),
      bonusTarget: link.bonusTarget || '', bonusValue: Number(link.bonusValue ?? 0),
      bonuses: Array.isArray(link.bonuses) ? link.bonuses : [] }
  };
  delete data._id;
  delete data.folder;
  data.flags ??= {};
  data.flags.etername ??= {};
  data.flags.etername.sourceComponentUuid = String(link.sourceUuid || link.uuid || '');
  return data;
}

/**
 * Remappe sans perte les références historiques pour conserver états de passif,
 * progression et coûts locaux, sans affecter les tableaux des autres métiers.
 */
export function buildOwnedProfessionUpdates(system, replacements) {
  const updates = {};
  const links = Array.isArray(system?.components) ? system.components : [];
  updates['system.components'] = links.map(link => replacements.get(link.uuid)?.link ?? link);
  for (const section of Object.values(COMPONENT_SECTIONS)) {
    const entries = Array.isArray(system?.[section]) ? system[section] : [];
    updates[`system.${section}`] = entries.map(entry => {
      const replacement = replacements.get(entry?.referenceKey) ?? replacements.get(entry?.id);
      if (!replacement) return entry?.toObject?.() ?? { ...entry };
      return { ...(entry?.toObject?.() ?? entry), id: replacement.link.uuid,
        referenceKey: replacement.link.uuid };
    });
  }
  return updates;
}

/**
 * Rend un métier entièrement indépendant des sources externes.
 * Idempotent : une seconde exécution ne duplique aucun composant local.
 * @param {Actor} actor Personnage propriétaire.
 * @param {Item} profession Métier embarqué sur cet acteur.
 * @returns {Promise<number>} Nombre de copies créées.
 */
export async function localizeProfessionComponents(actor, profession) {
  if (profession?.parent?.id !== actor?.id || profession.type !== 'profession') return 0;
  const links = Array.isArray(profession.system?.components) ? profession.system.components : [];
  const missing = links.filter(link => !findOwnedComponent(actor, link));
  if (!missing.length) return 0;
  const sources = await Promise.all(missing.map(async link => {
    try { return await fromUuid(link.uuid); }
    catch (error) { console.warn('Etern’Âme | Composant source indisponible', link.uuid, error); return null; }
  }));
  const copies = missing.map((link, index) => createComponentCopyData(link, sources[index]));
  const created = await actor.createEmbeddedDocuments('Item', copies, { render: false });
  if (created.length !== missing.length) {
    throw new Error('Etern’Âme : copie incomplète des composants du métier');
  }
  const replacements = new Map();
  for (let i = 0; i < missing.length; i++) {
    const oldLink = missing[i], component = created[i];
    const link = { ...buildComponentLink(component), actorItemId: component.id,
      sourceUuid: oldLink.sourceUuid || oldLink.uuid };
    replacements.set(oldLink.uuid, { link });
  }
  await profession.update(buildOwnedProfessionUpdates(profession.system, replacements), { render: false });
  return created.length;
}
