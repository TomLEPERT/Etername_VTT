/**
 * Mise à jour conservatrice du catalogue distribué.
 * Un Item personnalisé ne doit jamais être écrasé : comparaison au snapshot précédent.
 * Aucun Item de monde, d'acteur ou de compendium personnel n'est modifié ici.
 */

/** Vérifie si le document a encore les valeurs distribuées précédemment. */
export function isUnmodifiedCatalogEntry(document, baseline) {
  const source = document?.toObject?.() ?? document ?? {};
  if (!baseline || source.type !== baseline.type || source.name !== baseline.name) return false;
  for (const [key, value] of Object.entries(baseline.system ?? {})) {
    const current = source.system?.[key];
    // Les schémas peuvent ajouter des champs ; comparer uniquement la source distribuée.
    if (JSON.stringify(current) !== JSON.stringify(value)) return false;
  }
  return true;
}

/** Prépare les créations et les mises à jour sans toucher aux entrées personnelles. */
export function planCatalogUpdates(existing, catalog, previousCatalog = []) {
  const oldById = new Map(previousCatalog.map((entry) =>
    [entry.flags?.etername?.catalogId, entry]));
  const currentById = new Map(existing.filter((document) => document.getFlag?.('etername', 'catalogId'))
    .map((document) => [document.getFlag('etername', 'catalogId'), document]));
  const create = [], update = [], preserved = [];
  for (const fresh of catalog) {
    const id = fresh.flags?.etername?.catalogId;
    const document = currentById.get(id);
    if (!document) {
      create.push(fresh);
      continue;
    }
    const installedRevision = Number(document.getFlag('etername', 'catalogRevision') ?? 0);
    if (installedRevision >= Number(fresh.flags?.etername?.catalogRevision ?? 0)) continue;
    const previous = oldById.get(id);
    if (!isUnmodifiedCatalogEntry(document, previous)) {
      preserved.push(document);
      continue;
    }
    update.push({ _id: document.id, name: fresh.name,
      system: fresh.system, 'flags.etername.catalogRevision': fresh.flags.etername.catalogRevision });
  }
  return { create, update, preserved };
}
