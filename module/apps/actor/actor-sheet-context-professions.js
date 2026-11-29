/**
 * Contexte de l'onglet Métiers du personnage.
 * Les deux choix sont les emplacements historiques : aucun double registre.
 * Affiche les références et leurs snapshots en conservant les capacités
 * préexistantes. Ne calcule aucun bonus de règle.
 */

import { findOwnedComponent } from '../../system/professions/actor-owned-components.js';

const SECTIONS = Object.freeze([
  ['passive', 'passives'], ['key', 'keys'], ['condition', 'conditions'],
  ['mechanic', 'mechanics'], ['state', 'states']
]);

/** Prépare les composants liés et historiques sans afficher deux fois le même. */
export function getProfessionSections(item) {
  const links = Array.isArray(item.system?.components) ? item.system.components : [];
  return SECTIONS.map(([type, key]) => {
    const matched = links.filter(link => link.type === type);
    const linkedIds = new Set(matched.flatMap(link => [link.uuid, link.sourceUuid].filter(Boolean)));
    const legacy = (item.system?.[key] ?? []).filter(entry =>
      !linkedIds.has(entry.referenceKey) && !linkedIds.has(entry.id));
    return {
      type, label: game.i18n.localize(`ETERN.PROFESSION_UI.SECTIONS.${key}`),
      entries: [
        ...matched.map(link => {
          const component = findOwnedComponent(item.parent, link);
          return { name: component?.name ?? link.name,
            description: component?.system?.description ?? link.description,
            xpCost: Number(component?.system?.xpCost ?? link.xpCost ?? 0),
            uuid: encodeURIComponent(link.uuid), localId: component?.id ?? '',
            professionId: item.id };
        }),
        ...legacy.map(entry => ({
          name: entry.name, description: entry.description,
          xpCost: Number(entry.xpCost ?? 0), uuid: ''
        }))
      ]
    };
  }).filter(section => section.entries.length > 0);
}

/** Prépare les deux cartes ; conserve les Items non sélectionnés visibles. */
export function buildCharacterProfessionContext(actor) {
  const own = actor.items.contents.filter(item => item.type === 'profession'
    && String(item.system?.kind ?? 'profession') !== 'specialization');
  const slots = actor.system?.techniques?.professionSlots ?? {};
  const chosen = ['first', 'second'].map((slot, index) => {
    const item = own.find(item => item.id === String(slots[slot] ?? ''));
    return { slot, index: index + 1, empty: !item, id: item?.id ?? '',
      name: item?.name ?? '', img: item?.img ?? '',
      description: item?.system?.description ?? '',
      profile: item?.system?.profile ?? '',
      sections: item ? getProfessionSections(item) : [],
      needsLocalCopy: Boolean(item?.system?.components?.some(link => !findOwnedComponent(actor, link))) };
  });
  const selected = new Set(chosen.filter(row => !row.empty).map(row => row.id));
  return { professionsTab: {
    slots: chosen, available: own.filter(item => !selected.has(item.id)).map(item => ({
      id: item.id, name: item.name, img: item.img
    }))
  }};
}
