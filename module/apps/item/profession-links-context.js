/**
 * Préparation du contexte des métiers composés d'Items liés.
 *
 * Résout l'UUID live quand il existe et utilise la copie de secours sinon.
 * Ne modifie jamais les documents. Les descriptions d'auteur restent telles
 * qu'elles ont été saisies, sans champs de traduction supplémentaires.
 */
import { buildProfessionSheetContext } from '../../system/techniques/sheet-context-profession.js';
import { findOwnedComponent } from '../../system/professions/actor-owned-components.js';
import { COMPONENT_TYPES } from '../../system/professions/linked-components.js';

/** Construit les cinq sections du métier pour le template Handlebars. */
export async function buildLinkedProfessionContext(item) {
  if (item?.type !== 'profession') return {};
  const sections = await Promise.all(COMPONENT_TYPES.map(async (type) => {
    const links = (item.system?.components ?? []).filter((link) => link.type === type);
    const entries = await Promise.all(links.map(async (link) => {
      let document = null;
      try { document = findOwnedComponent(item.parent, link) || await fromUuid(link.uuid); } catch (error) {
        console.warn('Etern’Âme | Référence de composant indisponible', link.uuid, error);
      }
      return {
        ...link,
        name: ((game.i18n.lang === 'en' && document?.getFlag?.('etername', 'nameEn'))
          || document?.name || link.name),
        description: (game.i18n.lang === 'en' && document?.getFlag?.('etername', 'descriptionEn'))
          || document?.system?.description || link.description,
        xpCost: document?.system?.xpCost ?? link.xpCost,
        missing: !document,
        encodedUuid: encodeURIComponent(link.uuid)
      };
    }));
    return {
      type, title: game.i18n.localize(`ETERN.ITEM.TYPES.${type.toUpperCase()}`),
      entries
    };
  }));
  const linkedUuids = new Set((item.system?.components ?? []).map(link => link.uuid));
  const legacySections = (buildProfessionSheetContext(item).professionSections ?? []).map(section => ({
    ...section, entries: section.entries.filter(entry =>
      !linkedUuids.has(entry.referenceKey) && !linkedUuids.has(entry.id))
  })).filter(section => section.entries.length > 0);
  const linkedVariants = await Promise.all((item.system?.specializations ?? []).map(async (uuid) => {
    const doc = await fromUuid(uuid).catch(() => null);
    return { uuid, encodedUuid: encodeURIComponent(uuid),
      name: (game.i18n.lang === 'en' && doc?.getFlag?.('etername', 'nameEn'))
        || doc?.name || uuid.split('.').at(-1), missing: !doc };
  }));
  return {
    linkedProfessionSections: sections,
    legacyProfessionSections: legacySections,
    hasLegacyProfessionEntries: legacySections.length > 0,
    linkedVariants,
    linkedProfessionTypeLabel: game.i18n.localize(item.system?.kind === 'specialization'
      ? 'ETERN.LINKED.SPECIALIZATION' : 'ETERN.ITEM.TYPES.PROFESSION'),
    linkedProfessionProfile: item.system?.profile || '',
    linkedProfessionParent: item.system?.parentName || ''
  };
}
