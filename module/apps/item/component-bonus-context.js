/**
 * Contexte d'édition des bonus numériques d'un composant réutilisable.
 * Les cibles et leurs traductions proviennent du même catalogue que la fiche
 * personnage. Aucune règle de calcul n'est implémentée dans l'interface.
 */
import { getBonusTargetChoices } from '../../system/bonuses/bonus-target-choices.js';
import { getComponentBonuses } from '../../system/professions/component-bonuses.js';

/** Prépare les lignes de bonus sans dupliquer les clés techniques à l'écran. */
export function buildComponentBonusContext(item) {
  if (item?.type !== 'passive') return {};
  return { componentBonusRows: getComponentBonuses(item.system).map((row, index) => ({
    ...row, index, choices: [
      { value: '', label: game.i18n.localize('ETERN.LINKED.NO_BONUS'), selected: !row.target },
      ...getBonusTargetChoices(row.target)
    ]
  })) };
}
