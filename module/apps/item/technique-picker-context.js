/**
 * Présentation unifiée des composants disponibles pour une technique.
 * Réunit les composants universels, ceux des métiers et ceux appris seul.
 * Ce service n'accorde aucun droit et ne modifie jamais les documents Foundry.
 */

/** Construit les cinq groupes du catalogue, en conservant les actions déjà câblées. */
export function buildTechniquePickerGroups(sections = [], ownedSections = [], localize = key => key) {
  const source = sections.flatMap(section => (section.availableEntries ?? []).map(entry => ({
    ...entry, section: section.key, kind: entry.isBaseComponent ? 'base' : 'legacy'
  })));
  const owned = ownedSections.flatMap(section => (section.choices ?? []).map(entry => ({
    ...entry, section: section.key, kind: 'owned'
  })));
  const groups = [
    { id: 'baseKeys', label: localize('ETERN.REFONTE.PICKER_BASE_KEYS'), entries: source.filter(entry => entry.kind === 'base' && entry.section === 'keys' && entry.id !== 'passive') },
    { id: 'baseConditions', label: localize('ETERN.REFONTE.PICKER_BASE_CONDITIONS'), entries: source.filter(entry => entry.kind === 'base' && entry.section === 'conditions') },
    { id: 'professions', label: localize('ETERN.REFONTE.PICKER_PROFESSIONS'), entries: [
      ...owned.filter(entry => entry.origin && entry.section !== 'states'),
      ...source.filter(entry => entry.kind === 'legacy' && entry.section !== 'states' && !owned.some(local => local.section === entry.section && local.name === entry.name && local.origin === entry.professionName))
    ] },
    { id: 'learned', label: localize('ETERN.REFONTE.PICKER_LEARNED'), entries: owned.filter(entry => !entry.origin && entry.section !== 'states') },
    { id: 'states', label: localize('ETERN.REFONTE.PICKER_STATES'), entries: [...owned.filter(entry => entry.section === 'states'), ...source.filter(entry => entry.kind === 'legacy' && entry.section === 'states' && !owned.some(local => local.section === 'states' && local.name === entry.name && local.origin === entry.professionName))] }
  ];
  return groups.map(group => ({ ...group, entries: group.entries.map(entry => ({
    ...entry, signedXpLabel: Number(entry.xpCost ?? 0) > 0 ? `+${entry.xpCost}` : String(entry.xpCost ?? 0),
    hasDescription: Boolean(entry.description),
    disabled: Boolean(entry.alreadyAdded)
  })) }));
}
