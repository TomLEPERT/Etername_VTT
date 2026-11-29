/**
 * Ouvre le profil de l'invocation liée à une technique embarquée.
 * N'édite jamais un modèle de compendium depuis l'Actor du joueur.
 */
export function bindInvocationTechniqueProfileLink(sheet, root) {
  for (const button of root?.querySelectorAll?.('[data-action="open-linked-invocation-profile"]') ?? []) {
    button.addEventListener('click', (event) => {
      event.preventDefault();
      const id = String(button.dataset.itemId ?? '');
      const profile = sheet.item?.parent?.items?.get?.(id);
      if (profile?.type === 'invocation' && profile.system?.techniqueId === sheet.item?.id) {
        profile.sheet?.render(true);
      }
    });
  }
}
