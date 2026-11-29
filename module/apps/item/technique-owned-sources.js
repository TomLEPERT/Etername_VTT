/**
 * Actions de sélection des composants acquis dans une fiche de technique.
 * Le métier et ses composants restent indépendants de la technique qui reçoit
 * des snapshots. Les champs de composition sont enregistrés comme tableaux.
 */
import { canAddTechniqueComponent, getOwnedTechniqueComponents,
  makeTechniqueComponentEntry } from '../../system/techniques/owned-component-sources.js';
import { updateBuilderDocument } from './technique-builder/helpers.js';

/** Liste les composants locaux autorisés avec les menus à afficher. */
export function buildOwnedComponentChoices(item) {
  if (item?.type !== 'technique' || !item.parent) return {};
  const selected = item.system?.professionIds ?? [];
  const components = getOwnedTechniqueComponents(item.parent, selected);
  return { ownedTechniqueSections: ['keys','conditions','mechanics','states'].map(key => ({
    key, choices: components.filter(entry => entry.section === key).map(entry => ({
      ...entry,
      alreadyAdded: (item.system?.[key] ?? []).some(row => row.sourceEntryId === entry.id)
    }))
  })) };
}

/** Ajoute un composant choisi depuis les Items réellement acquis. */
export function bindOwnedComponentPicker(sheet, root) {
  if (sheet.item.type !== 'technique') return;
  for (const button of root.querySelectorAll('[data-add-owned-component]')) {
    button.addEventListener('click', async event => {
      event.preventDefault();
      const section = button.dataset.addOwnedComponent;
      const component = sheet.document.parent?.items?.get(button.dataset.componentId);
      if (!component || !sheet.document.isOwner) return;
      if (!canAddTechniqueComponent(sheet.document.system, section, component.id)) {
        ui.notifications?.warn(game.i18n.localize('ETERN.TECH_REWORK.CANNOT_ADD'));
        return;
      }
      const owned = getOwnedTechniqueComponents(sheet.document.parent,
        sheet.document.system?.professionIds ?? []).find(entry => entry.id === component.id);
      if (!owned || owned.section !== section) return;
      const next = foundry.utils.deepClone(sheet.document.system?.[section] ?? []);
      next.push(makeTechniqueComponentEntry(component, owned.origin));
      await updateBuilderDocument(sheet, { [`system.${section}`]: next }, button, { renderSheet: true });
    });
  }
}
