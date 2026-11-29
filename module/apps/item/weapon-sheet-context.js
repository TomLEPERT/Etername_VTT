/**
 * Contexte d'affichage de la fiche arme.
 * Affiche un seul nom et une seule description modifiables par compétence.
 * Seules les armes officielles utilisent leur traduction interne FR/EN.
 * Aucun calcul de règle ni écriture de document.
 */
import { getBonusTargetChoices } from '../../system/bonuses/bonus-target-choices.js';
import { WEAPON_CATEGORIES } from '../../system/constants/weapons.js';
import { getWeaponEditorLanguage } from '../../system/i18n/weapon-editor-language.js';

export function buildWeaponSheetContext(item) {
  if (item?.type !== 'weapon') return {};
  const system = item.system ?? {};
  const editorLanguage = getWeaponEditorLanguage(item, game.i18n.lang);
  const skills = editorLanguage.skills.map((localizedSkill) => {
    const skill = system.skills?.[localizedSkill.index] ?? {};
    const effect = skill.effects?.[0] ?? { target: '', value: 0 };
    return {
      ...localizedSkill,
      learned: Boolean(skill.learned),
      active: Boolean(skill.active),
      hasDescription: Boolean(localizedSkill.description),
      hasName: Boolean(localizedSkill.name),
      bonusTarget: String(effect.target ?? ''),
      bonusValue: Number(effect.value ?? 0),
      targetChoices: [
        { value: '', label: game.i18n.localize('ETERN.WEAPON_UI.NO_BONUS'), selected: !effect.target },
        ...getBonusTargetChoices(effect.target)
      ]
    };
  });
  const categories = Object.entries(WEAPON_CATEGORIES).map(([value, key]) => ({
    value,
    label: game.i18n.localize(key),
    selected: system.category === value
  }));
  return {
    weaponEditor: {
      ...editorLanguage,
      skills,
      categories,
      pricePa: Number(system.price?.pa ?? 0)
    }
  };
}
