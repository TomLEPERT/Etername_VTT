/**
 * Gestion UI des compteurs libres de personnage.
 * Ajout, suppression, renommage et incréments bornés : aucune règle de combat.
 * Les mises à jour de liste déclenchent un rendu pour afficher le résultat aussitôt.
 */
import { normalizeManualCounter, adjustManualCounter } from '../../system/actors/manual-counters.js';

/** Construit les lignes des compteurs pour le template. */
export function prepareManualCountersContext(actor) {
  return {
    manualCounters: (actor.system?.manualCounters ?? []).map((counter) => {
      const normalized = normalizeManualCounter(counter);
      return { ...normalized, canDecrease: normalized.current > 0, canIncrease: normalized.current < normalized.max };
    })
  };
}

/** Capture les champs visibles avant une action de liste, même si l'autosave n'a pas fini. */
function collectCounterRows(root, actor) {
  const source = new Map((actor.system?.manualCounters ?? []).map((counter) => [String(counter.id), counter]));
  return [...root.querySelectorAll('[data-counter-id]')].map((row) => {
    const id = String(row.dataset.counterId);
    const previous = source.get(id) ?? {};
    return normalizeManualCounter({
      ...previous,
      id,
      name: row.querySelector('[data-counter-field="name"]')?.value ?? previous.name,
      max: row.querySelector('[data-counter-field="max"]')?.value ?? previous.max
    });
  });
}

/**
 * Enregistre des compteurs et actualise la liste ; une file évite les collisions
 * entre un champ modifié et les boutons + / -.
 */
export function installManualCounterControls(ActorSheetClass) {
  ActorSheetClass.prototype._bindManualCounterControls = function(root) {
    const manager = root.querySelector('.etern-counter-manager');
    if (!manager || !this.document.isOwner) return;
    /**
     * Fusionne les textes saisis avec les valeurs actuelles au moment de sauvegarder.
     * Ainsi deux clics rapides sur + incrémentent deux fois la valeur déjà mise à jour.
     */
    const enqueue = (edits, mutation, element) => {
      this._manualCounterQueue ??= Promise.resolve();
      this._manualCounterQueue = this._manualCounterQueue.catch(() => {}).then(async () => {
        const current = (this.document.system?.manualCounters ?? [])
          .map((counter) => normalizeManualCounter(counter));
        const editMap = new Map(edits.map((row) => [row.id, row]));
        const merged = current.map((row) => {
          const edit = editMap.get(row.id);
          return edit ? normalizeManualCounter({ ...row, name: edit.name, max: edit.max }) : row;
        });
        const rows = mutation(merged);
        this._captureViewState(element);
        await this.document.update({ 'system.manualCounters': rows }, { render: false });
        await this.render(true);
      });
      return this._manualCounterQueue;
    };
    for (const input of manager.querySelectorAll('[data-counter-field]')) {
      input.addEventListener('change', () => {
        const edits = collectCounterRows(manager, this.document);
        void enqueue(edits, (rows) => rows, input);
      });
    }
    const add = manager.querySelector('[data-action="counter-add"]');
    add?.addEventListener('click', async () => {
      add.disabled = true;
      const edits = collectCounterRows(manager, this.document);
      try {
        await enqueue(edits, (rows) => [
          ...rows, { id: foundry.utils.randomID(), name: '', max: 1, current: 0 }
        ], add);
      } finally { add.disabled = false; }
    });
    for (const button of manager.querySelectorAll('[data-counter-action]')) {
      button.addEventListener('click', async () => {
        button.disabled = true;
        const id = String(button.closest('[data-counter-id]')?.dataset.counterId ?? '');
        const action = button.dataset.counterAction;
        const edits = collectCounterRows(manager, this.document);
        try {
          await enqueue(edits, (rows) => action === 'remove'
            ? rows.filter((row) => row.id !== id)
            : adjustManualCounter(rows, id, action === 'increase' ? 1 : -1), button);
        } finally { button.disabled = false; }
      });
    }
  };
}
