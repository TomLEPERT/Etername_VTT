/**
 * Bonus manuels et bonus d'Items sur la fiche personnage.
 * Les bonus d'Items sont calculés depuis leurs sources, jamais copiés ici.
 * Les mutations des bonus manuels portent sur le tableau entier pour éviter
 * de perdre des éléments du tableau lors d'une mise à jour Foundry.
 */
import { getBonusTargetChoices } from '../../system/bonuses/bonus-target-choices.js';
import { getWeaponEditorLanguage } from '../../system/i18n/weapon-editor-language.js';
import { localizeWeaponName } from '../../system/i18n/catalog-weapon-names.js';

/** @param {Actor} actor @returns {object} Données d'affichage des bonus. */
export function prepareBonusEntryContext(actor) {
  const rows = (actor.system?.bonusEntries ?? []).map((row, index) => ({
    ...row, index, targetChoices: getBonusTargetChoices(row.target)
  }));
  const auto = (actor.system?.derived?.activeBonusEntries ?? [])
    .filter((row) => row.source === 'weapon' && row.valid)
    .map((row) => ({
      ...row,
      label: getLocalizedWeaponBonusLabel(actor, row),
      signedValue: row.value > 0 ? `+${row.value}` : String(row.value),
      targetLabel: getBonusTargetChoices(row.target).find((choice) => choice.selected)?.label ?? row.target
    }));
  return { manualBonusRows: rows, itemBonusRows: auto };
}

/** Lit toutes les lignes visibles avant une mutation pour préserver les saisies en cours. */
function readBonusRows(root, actor) {
  const original = (actor.system?.bonusEntries ?? []).map((row) => row.toObject?.() ?? { ...row });
  return [...root.querySelectorAll('[data-bonus-row]')].map((element) => {
    const index = Number(element.dataset.bonusRow);
    const previous = original[index] ?? {};
    return {
      id: String(previous.id ?? '') || foundry.utils.randomID(),
      name: element.querySelector('[data-bonus-field="name"]')?.value ?? '',
      target: element.querySelector('[data-bonus-field="target"]')?.value ?? 'combat.def',
      value: Number(element.querySelector('[data-bonus-field="value"]')?.value ?? 0) || 0,
      enabled: Boolean(element.querySelector('[data-bonus-field="enabled"]')?.checked)
    };
  });
}

/** Enregistre les changements puis reconstruit les listes si leur structure a changé. */
async function commitBonusRows(sheet, rows, element, rerender) {
  await sheet._updateDocument({ 'system.bonusEntries': rows }, element);
  if (rerender) await sheet.render(true);
}

/**
 * Installe les contrôles des bonus avec une seule sauvegarde à la fois.
 * Les champs dédiés n'ont pas d'attribut `name`, pour éviter un second autosave
 * concurrent susceptible de modifier un index de tableau devenu obsolète.
 */
export function installBonusEntryControls(ActorSheetClass) {
  ActorSheetClass.prototype._bindBonusEntryControls = function(root) {
    const manager = root.querySelector('.etern-bonus-manager');
    if (!manager || !this.document.isOwner) return;
    const enqueue = (rows, element, rerender = false) => {
      this._bonusSaveQueue ??= Promise.resolve();
      this._bonusSaveQueue = this._bonusSaveQueue.catch(() => {}).then(() =>
        commitBonusRows(this, rows, element, rerender)
      );
      return this._bonusSaveQueue;
    };
    for (const element of manager.querySelectorAll('[data-bonus-field]')) {
      element.addEventListener('change', () => {
        void enqueue(readBonusRows(manager, this.document), element);
      });
    }
    const add = manager.querySelector('[data-action="bonus-add"]');
    add?.addEventListener('click', async () => {
      add.disabled = true;
      const rows = readBonusRows(manager, this.document);
      rows.push({ id: foundry.utils.randomID(), name: '', target: 'combat.def', value: 0, enabled: true });
      try { await enqueue(rows, add, true); }
      finally { add.disabled = false; }
    });
    for (const button of manager.querySelectorAll('[data-action="bonus-remove"]')) {
      button.addEventListener('click', async () => {
        button.disabled = true;
        const rows = readBonusRows(manager, this.document);
        const index = Number(button.dataset.index);
        if (Number.isInteger(index) && index >= 0 && index < rows.length) {
          rows.splice(index, 1);
          try { await enqueue(rows, button, true); }
          finally { button.disabled = false; }
        } else button.disabled = false;
      });
    }
  };
}

/** Traduit les labels des compétences des armes officielles uniquement à l'affichage. */
function getLocalizedWeaponBonusLabel(actor, row) {
  const source = String(row.sourceId ?? '');
  const divider = source.lastIndexOf(':');
  if (divider < 0) return row.label;
  const weapon = actor.items?.get?.(source.slice(0, divider));
  const index = Number(source.slice(divider + 1));
  if (!weapon || !Number.isInteger(index)) return row.label;
  const name = getWeaponEditorLanguage(weapon, game.i18n.lang).skills[index]?.name;
  return name ? `${localizeWeaponName(weapon)} — ${name}` : row.label;
}
