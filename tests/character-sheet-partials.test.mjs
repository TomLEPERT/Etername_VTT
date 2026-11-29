/**
 * Test statique des partials Handlebars des fiches Foundry.
 * Une référence vers un partial non préchargé empêche le rendu de la fiche.
 * Ce test ne remplace pas une ouverture réelle dans Foundry V14.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const init = readFileSync(join(root, 'module/etername.js'), 'utf8');

function templatesIn(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const file = join(directory, entry.name);
    return entry.isDirectory() ? templatesIn(file) : file.endsWith('.hbs') ? [file] : [];
  });
}

test('tous les partials cités sont présents et préchargés', () => {
  const loaded = new Set(init.match(/systems\/etername\/templates\/[\w/-]+\.hbs/g) ?? []);
  const unresolved = [];
  for (const file of templatesIn(join(root, 'templates'))) {
    const source = readFileSync(file, 'utf8');
    const refs = source.matchAll(/\{\{>\s*["'](systems\/etername\/templates\/[^"']+\.hbs)["']/g);
    for (const match of refs) {
      const ref = match[1];
      if (!existsSync(join(root, ref.replace('systems/etername/', ''))) || !loaded.has(ref)) {
        unresolved.push(`${file}: ${ref}`);
      }
    }
  }
  assert.deepEqual(unresolved, []);
});

test('le gestionnaire de bonus de la fiche personnage est bien préchargé', () => {
  assert.match(init, /"systems\/etername\/templates\/actor\/parts\/stats\/bonus-entries\.hbs"/);
});
