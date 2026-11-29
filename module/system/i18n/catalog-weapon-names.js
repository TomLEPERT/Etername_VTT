/**
 * Affichage des noms d'armes officielles selon la langue de Foundry.
 * Les noms librement créés par les joueurs ne sont jamais traduits.
 */
export function localizeWeaponName(item) {
  if (item?.type !== 'weapon') return item?.name ?? '';
  const source = String(item.name ?? '');
  const catalogId = item?.flags?.etername?.catalogId
    ?? item?.getFlag?.('etername', 'catalogId');
  const english = String(item.system?.nameEn ?? '');
  return catalogId && String(game.i18n.lang).toLowerCase().startsWith('en') && english
    ? english : source;
}
