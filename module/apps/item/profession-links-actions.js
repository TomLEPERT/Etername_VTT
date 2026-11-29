/**
 * Contrôleur de glisser-déposer des composants dans un métier.
 *
 * Conserve le tableau de références ET la structure historique sans écrire
 * dans les ArrayField par sous-chemin. Les composants du compendium ne sont
 * jamais modifiés ; l'opération ne met à jour que le métier ciblé.
 */
import {
  COMPONENT_TYPES, addComponentToProfession, buildComponentLink,
  refreshComponentInProfession, removeComponentFromProfession
} from '../../system/professions/linked-components.js';
import { createComponentCopyData, findOwnedComponent, localizeProfessionComponents } from '../../system/professions/actor-owned-components.js';

/** Lie le drop et les actions d'une fiche de métier. */
export function bindProfessionLinkActions(sheet, root) {
  if (sheet.item?.type !== 'profession') return;
  const zone = root.querySelector('[data-profession-dropzone]');
  if (!zone) return;
  zone.addEventListener('dragover', (event) => {
    if (!sheet.isEditable) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
    zone.classList.add('et-linked-drop--over');
  });
  zone.addEventListener('dragleave', () => zone.classList.remove('et-linked-drop--over'));
  zone.addEventListener('drop', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    zone.classList.remove('et-linked-drop--over');
    if (!sheet.isEditable) return;
    let payload;
    try { payload = JSON.parse(event.dataTransfer?.getData('text/plain') ?? '{}'); }
    catch { return; }
    if (payload?.type !== 'Item') return;
    const uuid = String(payload.uuid || (payload.id ? `Item.${payload.id}` : ''));
    let component = null;
    try { component = uuid ? await fromUuid(uuid) : null; }
    catch (error) { console.error('Etern’Âme | Drop composant', error); }
    if (!component || !COMPONENT_TYPES.includes(component.type)) {
      ui.notifications?.warn(game.i18n.localize('ETERN.LINKED.INVALID_DROP'));
      return;
    }
    const incomingUuid = String(component.uuid);
    const incomingSource = String(component.flags?.etername?.sourceComponentUuid || incomingUuid);
    const isLinked = (sheet.item.system?.components ?? []).some(link =>
      link.uuid === incomingUuid || link.sourceUuid === incomingSource || link.uuid === incomingSource);
    if (isLinked) return; // Ne pas créer une seconde copie du même composant.
    const actor = sheet.item.parent?.documentName === 'Actor' ? sheet.item.parent : null;
    if (actor) {
      const [owned] = await actor.createEmbeddedDocuments('Item', [createComponentCopyData(buildComponentLink(component), component)]);
      if (!owned) return;
      component = owned;
    }
    const changes = addComponentToProfession(sheet.item.system, buildComponentLink(component));
    if (!changes) return;
    await sheet._updateItemDocument(changes, zone, { renderSheet: true });
  });
  for (const button of zone.querySelectorAll('[data-linked-action]')) {
    button.addEventListener('click', async (event) => {
      event.preventDefault();
      const action = button.dataset.linkedAction;
      let uuid = decodeURIComponent(button.dataset.linkedUuid || '');
      if (action === 'create') {
        if (!sheet.isEditable) return;
        const type = String(button.dataset.linkedType || '');
        if (!COMPONENT_TYPES.includes(type)) return;
        const actor = sheet.item.parent?.documentName === 'Actor' ? sheet.item.parent : null;
        const data = {
          name: game.i18n.localize(`ETERN.ITEM.TYPES.${type.toUpperCase()}`),
          type, img: 'icons/svg/book.svg'
        };
        const created = actor
          ? (await actor.createEmbeddedDocuments('Item', [data]))[0]
          : await Item.create(data);
        if (!created) return;
        const changes = addComponentToProfession(sheet.item.system, buildComponentLink(created));
        if (changes) await sheet._updateItemDocument(changes, button, { renderSheet: true });
        created.sheet?.render(true);
        return;
      }
      if (!uuid) return;
      const actor = sheet.item.parent?.documentName === 'Actor' ? sheet.item.parent : null;
      if (actor) {
        // Migrer avant toute ouverture : ne jamais éditer le composant du pack.
        await localizeProfessionComponents(actor, sheet.item);
        const resolved = (sheet.item.system?.components ?? []).find(link =>
          link.uuid === uuid || link.sourceUuid === uuid);
        if (resolved) uuid = resolved.uuid;
      }
      const currentLink = (sheet.item.system?.components ?? []).find(entry => entry.uuid === uuid);
      const localComponent = findOwnedComponent(sheet.item.parent, currentLink);
      if (action === 'open') {
        const component = localComponent ?? await fromUuid(uuid).catch(() => null);
        if (component?.sheet) component.sheet.render(true);
        else ui.notifications?.warn(game.i18n.localize('ETERN.LINKED.MISSING'));
      }
      if (action === 'refresh' && sheet.isEditable) {
        const component = localComponent ?? await fromUuid(uuid).catch(() => null);
        if (!component || !COMPONENT_TYPES.includes(component.type)) return;
        const changes = refreshComponentInProfession(sheet.item.system, buildComponentLink(component));
        if (changes) await sheet._updateItemDocument(changes, button, { renderSheet: true });
      }
      if (action === 'remove' && sheet.isEditable) {
        const changes = removeComponentFromProfession(sheet.item.system, uuid);
        if (changes) await sheet._updateItemDocument(changes, button, { renderSheet: true });
      }
    });
  }
}
