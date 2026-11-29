/**
 * Sélecteurs d'héritages dans l'onglet Techniques de la fiche personnage.
 * Les sélections utilisent le service de copie locale et ne touchent jamais
 * aux Items du compendium. La troisième place est réservée aux personnages Demi.
 */
import { buildHeritageChoices, findHeritageInSlot, selectHeritage, HERITAGE_SLOTS }
  from '../../system/heritages/selection-service.js';

/** Prépare les menus à partir des vrais Items de compendium. */
export async function buildCharacterHeritageSelectionContext(actor) {
  const pack = game.packs.get('etername.heritages');
  let entries = [];
  try { entries = pack ? await pack.getDocuments() : []; }
  catch (error) { console.warn('Etern’Âme | Héritages indisponibles', error); }
  return { heritageSelections: HERITAGE_SLOTS.map(slot => ({
    slot, secondary: slot === 'ancestral2', selected: findHeritageInSlot(actor, slot),
    label: game.i18n.localize(`ETERN.HERITAGE_PICK.${slot.toUpperCase()}`),
    options: buildHeritageChoices(entries, actor, slot, key => game.i18n.localize(key))
  })) };
}

/** Installe les événements de changement ; une modification = un seul emplacement. */
export function installHeritageControls(ActorSheetClass) {
  ActorSheetClass.prototype._bindHeritageSelection = function(root) {
    for (const select of root.querySelectorAll('[data-heritage-slot]')) {
      select.addEventListener('change', async () => {
        if (!this.document.isOwner) return;
        select.disabled = true;
        try {
          const success = await selectHeritage(this.document,
            select.dataset.heritageSlot, select.value);
          if (!success) ui.notifications?.warn(game.i18n.localize('ETERN.HERITAGE_PICK.ERROR'));
          this.render(false);
        } catch (error) {
          console.error('Etern’Âme | Échec du choix d’héritage', error);
          ui.notifications?.error(game.i18n.localize('ETERN.HERITAGE_PICK.ERROR'));
          select.disabled = false;
        }
      });
    }
    for (const button of root.querySelectorAll('[data-open-heritage]')) {
      button.addEventListener('click', event => {
        event.preventDefault();
        this.document.items.get(button.dataset.openHeritage)?.sheet?.render(true);
      });
    }
  };
}
