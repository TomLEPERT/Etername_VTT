/**
 * Choix des héritages d'un personnage à partir du catalogue.
 * Les éléments du compendium sont des modèles : chaque choix devient un Item
 * embarqué, indépendant de la définition et des autres personnages.
 * Ce service ne modifie ni le compendium ni les caractéristiques d'origine.
 */

export const HERITAGE_SLOTS = Object.freeze(['ancestral', 'cultural', 'ancestral2']);

/** Retrouve la sélection active dans un emplacement. */
export function findHeritageInSlot(actor, slot) {
  return (actor?.items?.contents ?? []).find(item => item.type === 'heritage'
    && item.flags?.etername?.heritageSlot === slot && item.system?.active) ?? null;
}

/** Prépare les libellés pour les sélecteurs en conservant les choix existants. */
export function buildHeritageChoices(entries, actor, slot, localize) {
  const current = findHeritageInSlot(actor, slot);
  const accepted = slot === 'cultural' ? ['cultural'] : ['ancestral', 'half'];
  const blank = { uuid: '', name: localize('ETERN.HERITAGE_PICK.NONE'), selected: !current };
  const options = entries.filter(item => accepted.includes(item.flags?.etername?.heritageVariant))
    .map(item => ({ uuid: item.uuid, name: item.name,
      selected: current?.flags?.etername?.sourceHeritageUuid === item.uuid }));
  // Les héritages personnels peuvent aussi être sélectionnés dans ce menu.
  const local = (actor?.items?.contents ?? []).filter(item => item.type === 'heritage'
    && accepted.includes(item.system?.heritageType)
    && (!item.flags?.etername?.heritageSlot || item.flags.etername.heritageSlot === slot)
    && !options.some(option => option.uuid === item.flags?.etername?.sourceHeritageUuid));
  for (const item of local) options.push({ uuid: `owned:${item.id}`, name: item.name,
    selected: item.id === current?.id });
  if (current && !options.some(opt => opt.selected)) options.unshift({
    uuid: `owned:${current.id}`, name: current.name, selected: true
  });
  return [blank, ...options];
}

/**
 * Remplace la sélection d'un seul emplacement.
 * Les anciennes copies restent présentes (désactivées) : aucune donnée
 * personnalisée n'est perdue lorsqu'on change d'avis.
 */
export async function selectHeritage(actor, slot, sourceUuid) {
  if (!HERITAGE_SLOTS.includes(slot) || !actor?.isOwner) return false;
  let picked = null;
  if (String(sourceUuid).startsWith('owned:')) {
    const item = actor.items.get(String(sourceUuid).slice('owned:'.length));
    if (item?.type !== 'heritage') return false;
    if ((slot === 'cultural') !== (item.system?.heritageType === 'cultural')) return false;
    if (item.flags?.etername?.heritageSlot && item.flags.etername.heritageSlot !== slot) return false;
    if (item.flags?.etername?.heritageSlot !== slot) await item.update({
      'flags.etername.heritageSlot': slot
    }, { render: false });
    picked = item;
  } else if (sourceUuid) {
    const source = await fromUuid(sourceUuid);
    if (source?.type !== 'heritage') return false;
    const allowed = slot === 'cultural' ? ['cultural'] : ['ancestral', 'half'];
    if (!allowed.includes(source.flags?.etername?.heritageVariant)) return false;
    picked = actor.items.contents.find(item => item.type === 'heritage'
      && item.flags?.etername?.heritageSlot === slot
      && item.flags?.etername?.sourceHeritageUuid === sourceUuid);
    if (!picked) {
      const data = source.toObject();
      delete data._id;
      data.flags ??= {};
      data.flags.etername = { ...(data.flags.etername ?? {}),
        heritageSlot: slot, sourceHeritageUuid: sourceUuid };
      data.system = { ...data.system, active: false };
      const [created] = await actor.createEmbeddedDocuments('Item', [data], { render: false });
      if (!created) return false;
      picked = created;
    }
  }
  const old = actor.items.contents.filter(item => item.type === 'heritage'
    && item.flags?.etername?.heritageSlot === slot && item.system?.active && item.id !== picked?.id);
  if (old.length) await actor.updateEmbeddedDocuments('Item', old.map(item => ({
    _id: item.id, 'system.active': false
  })), { render: false });
  if (picked && !picked.system.active) await picked.update({ 'system.active': true }, { render: false });
  return true;
}
