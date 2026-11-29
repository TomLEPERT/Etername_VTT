/**
 * Catalogue du système : secours d’import et mises à jour conservatrices.
 * Les Items personnalisés ou utilisés par les acteurs ne sont jamais écrasés.
 * Le système ne fait aucune modification si le chargement des sources échoue.
 */
import { planCatalogUpdates } from './catalog-updater.js';

const STARTER_PACKS = Object.freeze([
  { collection: 'etername.weapons-natural', source: 'weapons-natural.json' },
  { collection: 'etername.weapons-sidearm', source: 'weapons-sidearm.json' },
  { collection: 'etername.weapons-wooden', source: 'weapons-wooden.json' },
  { collection: 'etername.weapons-mechanical', source: 'weapons-mechanical.json' },
  { collection: 'etername.armors', source: 'armors.json' },
  { collection: 'etername.shields', source: 'shields.json' },
  { collection: 'etername.species', source: 'species.json' },
  { collection: 'etername.heritages', source: 'heritages.json' },
  { collection: 'etername.professions', source: 'professions.json' },
  { collection: 'etername.specializations', source: 'specializations.json' },
  { collection: 'etername.passives', source: 'passives.json' },
  { collection: 'etername.keys', source: 'keys.json' },
  { collection: 'etername.conditions', source: 'conditions.json' },
  { collection: 'etername.mechanics', source: 'mechanics.json' },
  { collection: 'etername.states', source: 'states.json' },
  { collection: 'etername.consumables', source: 'consumables.json' },
  { collection: 'etername.tools', source: 'tools.json' },
  { collection: 'etername.objects', source: 'objects.json' },
  { collection: 'etername.engineering-materials', source: 'engineering-materials.json' }
]);

async function loadCatalog(source) {
  const response = await fetch(`systems/etername/data/catalog/${source}`);
  if (!response.ok) throw new Error(`HTTP ${response.status} : ${source}`);
  const entries = await response.json();
  if (!Array.isArray(entries)) throw new Error(`Format de catalogue invalide : ${source}`);
  return entries;
}

/** Importer seulement les entrées absentes et réviser les anciennes non modifiées. */
async function synchronizePack(entry, pack) {
  const catalog = await loadCatalog(entry.source);
  if (!catalog.length) return;
  const index = await pack.getIndex();
  const existing = index.size > 0 ? await pack.getDocuments() : [];
  const previous = entry.previous && existing.length ? await loadCatalog(entry.previous) : [];
  const changes = planCatalogUpdates(existing, catalog, previous);
  if (!changes.create.length && !changes.update.length) return;
  const locked = pack.locked;
  if (locked) await pack.configure({ locked: false });
  try {
    if (changes.update.length) {
      await Item.implementation.updateDocuments(changes.update, { pack: entry.collection });
    }
    if (changes.create.length) {
      await Item.implementation.createDocuments(changes.create, { pack: entry.collection, keepId: true });
    }
  } finally {
    if (locked) await pack.configure({ locked: true });
  }
  if (changes.preserved.length) {
    console.warn(`Etern’Âme | ${changes.preserved.length} entrées personnalisées conservées dans ${entry.collection}`);
  }
}

/** Vérifier et compléter les catalogues côté MJ si des entrées sont absentes. */
export async function initializeDefaultCompendiums() {
  for (const entry of STARTER_PACKS) {
    const pack = game.packs.get(entry.collection);
    if (!pack) continue;
    try {
      await synchronizePack(entry, pack);
    } catch (error) {
      console.error(`Etern’Âme | Échec du catalogue ${entry.collection}`, error);
      ui.notifications?.warn(game.i18n.format('ETERN.CATALOG.INIT_FAILED', { pack: entry.collection }));
    }
  }
}
