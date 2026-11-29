/**
 * Référentiel des composants de technique acquis par un personnage.
 * Les métiers équipés donnent accès à leurs composants locaux ; un composant
 * appris séparément reste accessible même sans posséder son métier d'origine.
 * La fonction n'accorde aucune capacité simplement parce qu'elle existe
 * dans le compendium et n'exécute aucun effet pendant les jets.
 */

export const TECHNIQUE_COMPONENT_TYPES = Object.freeze({
  key: 'keys', condition: 'conditions', mechanic: 'mechanics', state: 'states'
});

/** Renvoie les composants disponibles sans doublons, associés à leur origine. */
export function getOwnedTechniqueComponents(actor, selectedIds = []) {
  if (!actor?.items?.contents) return [];
  const selected = new Set(selectedIds.filter(Boolean));
  const professions = actor.items.contents.filter(item => item.type === 'profession');
  const references = new Map();
  for (const profession of professions) {
    for (const link of profession.system?.components ?? []) {
      const match = String(link.uuid ?? '').match(/\.Item\.([^.]*)$/);
      const linkedId = String(link.actorItemId ?? match?.[1] ?? '');
      if (!linkedId) continue;
      if (!references.has(linkedId)) references.set(linkedId, []);
      references.get(linkedId).push({ id: profession.id, name: profession.name });
    }
  }
  return actor.items.contents.filter(item => TECHNIQUE_COMPONENT_TYPES[item.type]).flatMap(item => {
    const sources = references.get(item.id) ?? [];
    const allowed = sources.some(source => selected.has(source.id));
    // Une capacité sans lien métier est considérée comme apprise séparément.
    if (!allowed && sources.length) return [];
    const origin = sources.find(source => selected.has(source.id)) ?? null;
    return [{ id: item.id, name: item.name, description: item.system?.description ?? '',
      section: TECHNIQUE_COMPONENT_TYPES[item.type],
      xpCost: Number(item.system?.xpCost ?? 0) || 0,
      origin: origin?.name ?? '', professionId: origin?.id ?? '',
      isIndependentlyLearned: !origin }];
  });
}

/** Empêche d'intégrer trop de conditions, mécaniques ou états dans une technique. */
export function canAddTechniqueComponent(system, section, componentId) {
  const list = Array.isArray(system?.[section]) ? system[section] : [];
  if (list.some(entry => String(entry.sourceEntryId) === String(componentId))) return false;
  if (section === 'conditions' && list.length >= 2) return false;
  if (section === 'mechanics' && list.length >= 3) return false;
  if (section === 'states' && list.length >= 1) return false;
  return ['keys','conditions','mechanics','states'].includes(section);
}

/** Génère une copie de composition, non un lien modifiable vers l'Item. */
export function makeTechniqueComponentEntry(component, professionName = '') {
  return {
    id: foundry.utils.randomID(), name: component.name,
    description: String(component.system?.description ?? ''),
    xpCost: Number(component.system?.xpCost ?? 0) || 0,
    referenceKey: `owned.${component.id}`, sourceReferenceKey: component.uuid,
    sourceEntryId: component.id, sourceProfessionId: '',
    sourceLabel: professionName || component.name,
    stateId: '', extraStatisticSlots: Number(component.system?.extraStatisticSlots ?? 0) || 0,
    statisticSlots: Number(component.system?.extraStatisticSlots ?? 0) > 0
      ? [{ id: "free", slotType: "free", count: Number(component.system.extraStatisticSlots) }] : [],
    isUniversal: false
  };
}
