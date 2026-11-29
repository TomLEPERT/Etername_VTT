/**
 * Persistance sûre des compétences d'armes (Foundry V14).
 *
 * Responsabilités :
 * - regrouper les mises à jour de champs de compétences dans un tableau complet ;
 * - conserver les trois compétences, leurs traductions et leurs effets ;
 * - éviter l'écriture de chemins numériques partiels dans un ArrayField.
 *
 * Aucun accès au DOM ni aucune mutation du document source.
 */

const SKILL_PATH = /^system\.skills\.(\d+)\.(name|nameEn|description|descriptionEn|learned|active|effects(?:\.\d+\.(?:target|value))?)$/;

/**
 * Copie des données sérialisables sans conserver de référence aux champs sources.
 * Les entrées sont des objets de schéma simples (texte, booléens, nombres).
 *
 * @param {unknown} value - Valeur du champ.
 * @returns {unknown} Copie sérialisable.
 */
function cloneValue(value) {
  if (value?.toObject) return cloneValue(value.toObject());
  if (Array.isArray(value)) return value.map(cloneValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, cloneValue(entry)]));
  }
  return value;
}

/**
 * Retourne le tableau persisté, et non les valeurs dérivées affichées.
 *
 * @param {object} item - Document d'arme.
 * @returns {object[]} Compétences sauvegardées et copiées.
 */
function readSkills(item) {
  const raw = item?._source?.system?.skills
    ?? item?.toObject?.()?.system?.skills
    ?? item?.system?.skills
    ?? [];
  return Array.isArray(raw) ? cloneValue(raw) : [];
}

/**
 * Applique la modification ciblée à une copie de compétence.
 * Les indices des effets sont conservés ; seul le champ demandé change.
 *
 * @param {object} skill - Compétence copiée.
 * @param {string} path - Chemin relatif à la compétence.
 * @param {unknown} value - Nouvelle valeur.
 */
function setSkillField(skill, path, value) {
  const parts = path.split('.');
  let target = skill;
  for (let i = 0; i < parts.length - 1; i += 1) {
    const part = parts[i];
    if (part === 'effects') target.effects ??= [];
    if (Array.isArray(target) && /^\d+$/.test(part)) target[Number(part)] ??= {};
    target = target[part];
    if (!target || typeof target !== 'object') throw new Error(`Chemin de compétence invalide : ${path}`);
  }
  target[parts.at(-1)] = value;
}

/**
 * Transforme les updates `system.skills.0.learned` en `system.skills` complet.
 * Foundry ne garantit pas une fusion élément par élément des ArrayField.
 *
 * @param {object} item - Document d'arme actuel.
 * @param {object} changes - Ensemble des modifications demandées.
 * @returns {object} Modification documentaire sans écriture partielle du tableau.
 */
export function normalizeWeaponSkillChanges(item, changes) {
  if (item?.type !== 'weapon' || !changes || typeof changes !== 'object') return changes;
  const fields = Object.entries(changes).filter(([key]) => key.startsWith('system.skills.'));
  if (!fields.length) return changes;

  const skills = readSkills(item);
  const normalized = { ...changes };
  for (const [key, value] of fields) {
    const match = SKILL_PATH.exec(key);
    if (!match) throw new Error(`Modification de compétence non prise en charge : ${key}`);
    const index = Number(match[1]);
    if (!Number.isSafeInteger(index) || index >= skills.length) {
      throw new Error(`Compétence inexistante : ${index}`);
    }
    setSkillField(skills[index], match[2], value);
    delete normalized[key];
  }
  normalized['system.skills'] = skills;
  return normalized;
}
