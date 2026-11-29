/**
 * Catalogue commun des cibles des bonus manuels et des compétences d'armes.
 * Les clés persistées sont indépendantes de la langue de l'utilisateur.
 * Seules les étiquettes affichées sont traduites via Foundry.
 */
import { ETERNAME_ATTRIBUTES } from '../constants/attributes.js';
import { buildEmptySaveBonusMap } from '../../rules/bonuses/bonus-tree.js';

const COMMON = Object.freeze([
  ['combat.def', 'DEF'], ['combat.prc', 'PRC'], ['combat.prd', 'PRD'], ['combat.prm', 'PRM'],
  ['combat.damageDice.all', 'ETERN.BONUS_TARGETS.DM_ALL'],
  ['combat.damageDice.prc', 'ETERN.BONUS_TARGETS.DM_PRC'],
  ['combat.damageDice.prd', 'ETERN.BONUS_TARGETS.DM_PRD'],
  ['combat.damageDice.prm', 'ETERN.BONUS_TARGETS.DM_PRM'],
  ['hpMax', 'ETERN.BONUSES.HP_MAX'],
  ['initiative', 'ETERN.BONUSES.INITIATIVE'],
  ['destinyDice', 'ETERN.BONUSES.DESTINY_DICE'],
  ['fatigueMax', 'ETERN.BONUSES.FATIGUE_MAX'],
  ['explorationPassive', 'ETERN.BONUSES.EXPLORATION'],
  ['spellSlotsMax', 'ETERN.BONUSES.SPELL_SLOTS_MAX'],
  ['psMax', 'ETERN.BONUSES.PS_MAX'],
  ['power', 'ETERN.BONUSES.POWER']
]);

/** Renvoie les cibles disponibles et l'option actuellement sélectionnée. */
export function getBonusTargetChoices(selected = '') {
  const localize = (key) => key.startsWith('ETERN.') ? game.i18n.localize(key) : key;
  const targets = COMMON.map(([key, label]) => [key, localize(label)]);
  for (const [key, attribute] of Object.entries(ETERNAME_ATTRIBUTES)) {
    const label = game.i18n.localize(attribute.label);
    targets.push([`attributesValue.${key}`, `${label} · ${game.i18n.localize('ETERN.BONUSES.VALUE_BONUS')}`]);
    targets.push([`attributesIndex.${key}`, `${label} · ${game.i18n.localize('ETERN.BONUSES.INDEX_BONUS')}`]);
    targets.push([`attributesDice.${key}`, `${label} · ${game.i18n.localize('ETERN.BONUSES.DICE_BONUS')}`]);
  }
  for (const key of Object.keys(buildEmptySaveBonusMap())) {
    targets.push([`saves.${key}`, `${game.i18n.localize('ETERN.BONUSES.SAVES_TITLE')} · ${game.i18n.localize(`ETERN.SAVE.${key.toUpperCase()}`)}`]);
  }
  return targets.map(([value, label]) => ({ value, label, selected: selected === value }));
}
