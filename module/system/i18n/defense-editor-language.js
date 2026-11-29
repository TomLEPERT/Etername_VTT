/**
 * Localisation des armures et boucliers officiels, sans imposer une double saisie.
 * Les créations libres utilisent leur nom et leur compétence tels que saisis.
 * Aucun calcul ni écriture dans les documents Foundry.
 */

/** Prépare les champs localisés et éditables d'une armure ou d'un bouclier. */
export function getDefenseEditorLanguage(item, language = 'fr') {
  const english = String(language).toLowerCase().startsWith('en');
  const flags = item?.flags?.etername ?? {};
  const catalog = Boolean(flags.catalogId);
  const enName = english && catalog && flags.translatedNameEn;
  const enSkill = english && catalog && flags.translatedSkillNameEn;
  const enDescription = english && catalog && flags.translatedSkillDescriptionEn;
  return {
    name: enName ? String(flags.translatedNameEn) : String(item?.name ?? ''),
    nameField: enName ? 'flags.etername.translatedNameEn' : 'name',
    skillName: enSkill ? String(flags.translatedSkillNameEn) : String(item?.system?.skill?.name ?? ''),
    skillNameField: enSkill ? 'flags.etername.translatedSkillNameEn' : 'system.skill.name',
    skillDescription: enDescription
      ? String(flags.translatedSkillDescriptionEn)
      : String(item?.system?.skill?.description ?? ''),
    skillDescriptionField: enDescription
      ? 'flags.etername.translatedSkillDescriptionEn' : 'system.skill.description',
    isArmor: item?.type === 'armor'
  };
}
