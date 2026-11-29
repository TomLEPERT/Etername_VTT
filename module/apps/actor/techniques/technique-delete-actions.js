/**
 * Suppression contrôlée des techniques sur la fiche d'un personnage.
 * Ne touche jamais aux compendiums ni aux Actors invoqués déjà créés.
 */

/** Demande une confirmation avant de supprimer un document embarqué. */
async function confirmDeletion(item, key) {
  return foundry.applications.api.DialogV2.confirm({
    window: { title: game.i18n.localize('ETERN.UI.DELETE') },
    content: `<p>${game.i18n.format(key, { name: item.name })}</p>`,
    yes: { label: game.i18n.localize('ETERN.UI.DELETE') },
    no: { label: game.i18n.localize('ETERN.ROLL.DIALOG.CANCEL') }
  });
}

export function registerTechniqueDeletionActions(ActorSheetClass) {
  ActorSheetClass.prototype._onDeleteTechniqueItem = async function(event) {
    event.preventDefault();
    if (!this.document.isOwner) return;
    const button = event.currentTarget;
    const item = this.document.items.get(String(button?.dataset?.itemId ?? ''));
    if (item?.type !== 'technique') return;
    const profile = this.document.items.contents.find(entry =>
      entry.type === 'invocation' && entry.system?.techniqueId === item.id
    );
    if (!await confirmDeletion(item, profile
      ? 'ETERN.REFONTE038.DELETE_LINKED_TECHNIQUE' : 'ETERN.REFONTE038.DELETE_TECHNIQUE')) return;
    this._captureViewState(button);
    // Le profil devient autonome : ne pas effacer ses attributs ou l'Actor invoqué.
    if (profile) await profile.update({ 'system.techniqueId': '' }, { render: false });
    await this.document.deleteEmbeddedDocuments('Item', [item.id], { render: false });
    this.render(false);
  };

  ActorSheetClass.prototype._onDeleteInvocationItem = async function(event) {
    event.preventDefault();
    if (!this.document.isOwner) return;
    const button = event.currentTarget;
    const item = this.document.items.get(String(button?.dataset?.itemId ?? ''));
    if (item?.type !== 'invocation') return;
    if (!await confirmDeletion(item, 'ETERN.REFONTE038.DELETE_INVOCATION')) return;
    this._captureViewState(button);
    await this.document.deleteEmbeddedDocuments('Item', [item.id], { render: false });
    this.render(false);
  };
}
