import { selectHeritage } from '../../system/heritages/selection-service.js';

/**
 * Interaction entre un Item « espèce » de compendium et la fiche personnage.
 * La sélection est représentée par un document Item embarqué dans l'acteur ;
 * les bonus sont dérivés de ce document et jamais copiés sur les caractéristiques.
 */
export function installSpeciesSheetDrop(ActorSheetClass) {
  const defaultDropItem = ActorSheetClass.prototype._onDropItem;

  ActorSheetClass.prototype._onDropItem = async function(event, item) {
    const zone = event.target?.closest?.('[data-species-dropzone]');
    if (!zone) {
      if (item?.type === 'species') {
        ui.notifications?.warn(game.i18n.localize('ETERN.SPECIES_UI.DROP_HINT'));
        return null;
      }
      return defaultDropItem.call(this, event, item);
    }
    if (!this.document.isOwner || !item || item.type !== 'species') {
      ui.notifications?.warn(game.i18n.localize('ETERN.SPECIES_UI.INVALID_DROP'));
      return null;
    }
    const source = item.toObject();
    delete source._id;
    // Créer avant de supprimer, afin qu'un échec ne fasse jamais perdre l'espèce.
    const created = await this.document.createEmbeddedDocuments('Item', [source]);
    const selected = created[0];
    if (!selected) return null;
    await this.document.update({
      'system.identity.species': String(selected.system?.speciesKey || ''),
      'system.identity.speciesItemId': selected.id
    });
    const obsolete = this.document.items.contents
      .filter((candidate) => candidate.type === 'species' && candidate.id !== selected.id)
      .map((candidate) => candidate.id);
    if (obsolete.length) await this.document.deleteEmbeddedDocuments('Item', obsolete);
    // L'ascendance suit l'espèce par défaut ; la culture reste un choix libre.
    try {
      const pack = game.packs.get('etername.heritages');
      const options = pack ? await pack.getDocuments() : [];
      const ancestral = options.find(entry =>
        entry.flags?.etername?.speciesKey === selected.system?.speciesKey
        && entry.flags?.etername?.heritageVariant === 'ancestral');
      if (ancestral) await selectHeritage(this.document, 'ancestral', ancestral.uuid);
    } catch (error) { console.warn('Etern’Âme | Ascendance automatique indisponible', error); }
    this.render(false);
    return selected;
  };

  ActorSheetClass.prototype._bindSpeciesControls = function(root) {
    for (const button of root.querySelectorAll('[data-action="remove-species"]')) {
      button.addEventListener('click', async (event) => {
        event.preventDefault();
        if (!this.document.isOwner) return;
        const ids = this.document.items.contents.filter((item) => item.type === 'species').map((item) => item.id);
        await this.document.update({ 'system.identity.species': '', 'system.identity.speciesItemId': '' });
        if (ids.length) await this.document.deleteEmbeddedDocuments('Item', ids);
        this.render(false);
      });
    }
  };
}
