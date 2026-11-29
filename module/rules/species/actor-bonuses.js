/**
 * Bonus d'une espèce équipée à un acteur.
 * N'applique que les bonus déclarés sur l'Item espèce sélectionné ;
 * l'héritage culturel, librement choisi, continue d'être traité séparément.
 */
import { normalizeBonusTree } from '../bonuses/bonus-tree.js';
import { applyActorBonusTarget } from '../bonuses/actor-bonus-targets.js';
import { isSupportedEnchantmentActorTarget } from '../../system/enchantments/supported-targets.js';

export function getSelectedSpeciesItem(actor) {
  const selectedId = String(actor?.system?.identity?.speciesItemId ?? '');
  const species = (actor?.items?.contents ?? []).filter((item) => item.type === 'species');
  return species.find((item) => item.id === selectedId) ?? species[0] ?? null;
}

export function collectSpeciesActorBonuses(actor) {
  const bonus = normalizeBonusTree({});
  const item = getSelectedSpeciesItem(actor);
  // La copie du nouvel héritage ancestral remplace les bonus d'espèce historiques.
  const hasAncestry = (actor?.items?.contents ?? []).some(candidate =>
    candidate.type === 'heritage' && candidate.system?.heritageType === 'ancestral'
    && candidate.system?.active && candidate.flags?.etername?.heritageVariant);
  for (const entry of hasAncestry ? [] : item?.system?.actorBonuses ?? []) {
    const target = String(entry?.targetKey ?? '');
    if (isSupportedEnchantmentActorTarget(target)) {
      applyActorBonusTarget(bonus, target, entry.value);
    }
  }
  return normalizeBonusTree(bonus);
}
