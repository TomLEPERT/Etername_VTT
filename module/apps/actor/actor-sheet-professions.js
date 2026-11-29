/**
 * Sélection des deux métiers sur la fiche personnage.
 * Le dépôt crée un Item embarqué (copie du compendium) puis assigne son ID
 * à un emplacement existant. Les composants sont eux aussi copiés et les
 * UUID d'origine ne sont conservés que comme provenance.
 */
import { localizeProfessionComponents, findOwnedComponent } from '../../system/professions/actor-owned-components.js';

/** Identifie un métier déjà présent pour éviter les dépôts en double. */
export function findOwnedProfession(actor, item) {
  const sourceUuid = String(item?.uuid ?? '');
  return actor.items.contents.find(candidate => candidate.type === 'profession'
    && (candidate.id === item?.id || (sourceUuid && candidate.flags?.etername?.sourceProfessionUuid === sourceUuid)));
}

/** Retourne le premier emplacement libre sans dépasser la limite de deux. */
export function firstAvailableProfessionSlot(slots = {}) {
  return ['first', 'second'].find(key => !String(slots[key] ?? '').trim()) ?? null;
}

/** Un ancien ID orphelin ne doit pas bloquer un emplacement visuellement vide. */
export function nextAvailableActorProfessionSlot(actor) {
  const slots = actor.system?.techniques?.professionSlots ?? {};
  return ['first', 'second'].find(key => {
    const id = String(slots[key] ?? '');
    return !id || actor.items.get(id)?.type !== 'profession';
  }) ?? null;
}

/** Ajoute le dépôt et les actions d'affichage de l'onglet. */
export function installProfessionSheetDrop(ActorSheetClass) {
  const baseDrop = ActorSheetClass.prototype._onDropItem;
  ActorSheetClass.prototype._onDropItem = async function(event, item) {
    const zone = event.target?.closest?.('[data-profession-dropzone]');
    if (!zone) return baseDrop.call(this, event, item);
    if (!this.document.isOwner || item?.type !== 'profession'
      || String(item.system?.kind ?? 'profession') === 'specialization') {
      ui.notifications?.warn(game.i18n.localize('ETERN.PROFESSION_UI.INVALID'));
      return null;
    }
    const slots = this.document.system?.techniques?.professionSlots ?? {};
    const owned = findOwnedProfession(this.document, item);
    if ([slots.first, slots.second].includes(owned?.id)) {
      ui.notifications?.info(game.i18n.localize('ETERN.PROFESSION_UI.DUPLICATE'));
      return owned;
    }
    const slot = nextAvailableActorProfessionSlot(this.document);
    if (!slot) {
      ui.notifications?.warn(game.i18n.localize('ETERN.PROFESSION_UI.FULL'));
      return null;
    }
    let profession = owned;
    if (!profession) {
      const source = item.toObject();
      delete source._id;
      source.flags ??= {};
      source.flags.etername ??= {};
      source.flags.etername.sourceProfessionUuid = item.uuid;
      const [created] = await this.document.createEmbeddedDocuments('Item', [source], { render: false });
      if (!created) return null;
      profession = created;
    }
    // Les liens du compendium deviennent des Items appartenant à ce personnage.
    await localizeProfessionComponents(this.document, profession);
    await this.document.update({ [`system.techniques.professionSlots.${slot}`]: profession.id });
    this.render(false);
    return profession;
  };
  ActorSheetClass.prototype._bindProfessionControls = function(root) {
    const zone = root.querySelector('[data-profession-dropzone]');
    if (!zone) return;
    zone.addEventListener('dragover', event => {
      if (!this.document.isOwner) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
      zone.classList.add('et-profession-dragover');
    });
    zone.addEventListener('dragleave', () => zone.classList.remove('et-profession-dragover'));
    zone.addEventListener('drop', () => zone.classList.remove('et-profession-dragover'));
    for (const button of zone.querySelectorAll('[data-profession-action]')) {
      button.addEventListener('click', async event => {
        event.preventDefault();
        const action = button.dataset.professionAction;
        const item = this.document.items.get(button.dataset.professionId);
        if (action === 'open') {
          if (item?.type === 'profession') await localizeProfessionComponents(this.document, item);
          item?.sheet?.render(true); return;
        }
        if (action === 'localize' && item?.type === 'profession') {
          await localizeProfessionComponents(this.document, item);
          this.render(false);
          return;
        }
        if (action === 'component') {
          const uuid = decodeURIComponent(button.dataset.professionUuid ?? '');
          const profession = this.document.items.get(button.dataset.professionId);
          if (profession?.type === 'profession') {
            await localizeProfessionComponents(this.document, profession);
          }
          const link = (profession?.system?.components ?? []).find(row =>
            row.uuid === uuid || row.sourceUuid === uuid);
          const component = findOwnedComponent(this.document, link);
          if (component?.sheet) component.sheet.render(true);
          else ui.notifications?.warn(game.i18n.localize('ETERN.LINKED.MISSING'));
          return;
        }
        if (!this.document.isOwner) return;
        const slots = this.document.system?.techniques?.professionSlots ?? {};
        if (action === 'unselect') {
          const slot = button.dataset.professionSlot;
          if (!['first', 'second'].includes(slot)) return;
          await this.document.update({ [`system.techniques.professionSlots.${slot}`]: '' });
        } else if (action === 'select' && item?.type === 'profession') {
          await localizeProfessionComponents(this.document, item);
          const slot = nextAvailableActorProfessionSlot(this.document);
          if (!slot) { ui.notifications?.warn(game.i18n.localize('ETERN.PROFESSION_UI.FULL')); return; }
          await this.document.update({ [`system.techniques.professionSlots.${slot}`]: item.id });
        }
        this.render(false);
      });
    }
  };
}
