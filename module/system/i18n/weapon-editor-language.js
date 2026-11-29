/**
 * Présentation linguistique de l'éditeur d'armes.
 *
 * Responsabilités :
 * - fournir un seul champ éditable par nom ou description ;
 * - conserver les traductions des armes du catalogue officiel ;
 * - laisser les créations personnelles dans la langue librement saisie.
 *
 * N'altère aucun document Foundry ni aucune traduction sauvegardée.
 */

/**
 * Construit les champs de saisie pour une arme.
 * Seul un Item explicitement issu du catalogue possède deux versions internes.
 * Les Items personnels éditent toujours `name` et `description`.
 *
 * @param {object} item - Item Foundry ou donnée analogue (tests unitaires).
 * @param {string} language - Langue active de Foundry.
 * @returns {{nameField: string, name: string, skills: object[]}}
 */
export function getWeaponEditorLanguage(item, language = 'fr') {
  const english = String(language).toLowerCase().startsWith('en');
  const catalogId = item?.flags?.etername?.catalogId
    ?? item?.getFlag?.('etername', 'catalogId');
  const catalogEnglish = Boolean(english && catalogId);
  const system = item?.system ?? {};
  const englishName = String(system.nameEn ?? '');
  const useEnglishName = catalogEnglish && Boolean(englishName);

  const skills = Array.from({ length: 3 }, (_, index) => {
    const skill = system.skills?.[index] ?? {};
    const englishSkillName = String(skill.nameEn ?? '');
    const englishSkillDescription = String(skill.descriptionEn ?? '');
    const translatedName = catalogEnglish && englishSkillName;
    const translatedDescription = catalogEnglish && englishSkillDescription;
    return {
      index,
      number: index + 1,
      nameField: `system.skills.${index}.${translatedName ? 'nameEn' : 'name'}`,
      descriptionField: `system.skills.${index}.${translatedDescription ? 'descriptionEn' : 'description'}`,
      name: translatedName || String(skill.name ?? ''),
      description: translatedDescription || String(skill.description ?? '')
    };
  });

  return {
    nameField: useEnglishName ? 'system.nameEn' : 'name',
    name: useEnglishName ? englishName : String(item?.name ?? ''),
    skills
  };
}
