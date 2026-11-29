/**
 * Navigation locale et filtre du panneau Bonus et États.
 * Cette UI ne calcule aucun bonus et ne modifie jamais directement la source.
 */
export function installBonusTabs(ActorSheetClass) {
  ActorSheetClass.prototype._bindBonusTabs = function(root) {
    const nav = root.querySelector('.bonus-nav');
    if (!nav) return;
    const activate = (name) => {
      for (const button of nav.querySelectorAll('[data-bonus-tab]')) {
        const active = button.dataset.bonusTab === name;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      }
      for (const section of root.querySelectorAll('[data-bonus-panel]')) {
        section.hidden = section.dataset.bonusPanel !== name;
      }
      this._activeBonusTab = name;
    };
    activate(this._activeBonusTab || 'states');
    for (const button of nav.querySelectorAll('[data-bonus-tab]')) {
      button.addEventListener('click', (event) => {
        event.preventDefault();
        activate(button.dataset.bonusTab);
      });
    }
    const filter = root.querySelector('.bonus-state-search');
    if (filter) {
      filter.value = this._stateSearchText || '';
      const runFilter = () => {
        this._stateSearchText = filter.value;
        const query = filter.value.trim().toLocaleLowerCase(game.i18n.lang);
        for (const row of root.querySelectorAll('[data-state-search]')) {
          row.hidden = !String(row.dataset.stateSearch || '').toLocaleLowerCase(game.i18n.lang).includes(query);
        }
      };
      filter.addEventListener('input', runFilter);
      runFilter();
    }
  };
}
