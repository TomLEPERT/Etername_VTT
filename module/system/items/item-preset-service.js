/**
 * Service d’application des presets d’équipement.
 *
 * Responsabilités :
 * - résoudre un preset d’item depuis son type et sa base ;
 * - créer un snapshot d’item après application d’un preset ;
 * - appliquer les données d’un preset sur un item existant ;
 * - construire les données système finales d’une arme, armure ou bouclier ;
 * - préserver les champs personnalisés lors d’un changement de preset ;
 * - localiser les descriptions et compétences fournies par les presets.
 *
 * Ce fichier doit rester dédié à la transformation des données d’item.
 * Il ne doit pas gérer le rendu de fiche, les événements DOM, les jets ou l’application
 * des bonus en jeu.
 */

import {
  localizeCategorySkill,
  localizePresetDescription,
  localizePresetName,
  localizePresetSkill
} from "../i18n/preset-localization.js";

import {
  normalizeDamageType,
  normalizeRange
} from "../nomenclature.js";

import { ITEM_SAVE_KEYS } from "../constants/save-keys.js";
import { resolvePresetBaseId } from "./preset-id-mapping.js";

import {
  getDefaultBaseForItemType,
  getDefaultCategoryForItemType,
  getItemPreset,
  getItemPresetConfig
} from "./preset-registry.js";

/**
 * Résout un preset d’item.
 *
 * La fonction récupère :
 * - la configuration du type d’item ;
 * - la base canonique du preset ;
 * - le preset cloné correspondant.
 *
 * @param {string} type - Type d’item : weapon, armor ou shield.
 * @param {string} baseName - Base de preset demandée.
 * @returns {{config: object, baseName: string, preset: object|null}|null} Preset résolu, ou `null`.
 */
export function getResolvedItemPreset(type, baseName) {
  const config = getItemPresetConfig(type);

  if (!config) return null;

  const defaultBase = getDefaultBaseForItemType(type) ?? "";
  const resolvedBaseName = resolvePresetBaseId(type, baseName, defaultBase);

  return {
    config,
    baseName: resolvedBaseName,
    preset: getItemPreset(type, resolvedBaseName)
  };
}

/**
 * Crée un snapshot d’item après application d’un preset.
 *
 * Cette fonction permet de construire les données finales sans modifier directement
 * l’item d’origine.
 *
 * @param {string} type - Type d’item.
 * @param {string} baseName - Base de preset à appliquer.
 * @param {object} [seed={}] - Données initiales utilisées comme point de départ.
 * @returns {{name: string, img: string, system: object, preset: object|null}|null} Snapshot d’item.
 */
export function createPresetItemSnapshot(type, baseName, seed = {}) {
  const itemData = applyItemPreset(
    type,
    {
      name: String(seed.name ?? ""),
      type,
      img: seed.img,
      system: foundry.utils.deepClone(seed.system ?? {})
    },
    baseName
  );

  if (!itemData) return null;

  const resolved = getResolvedItemPreset(type, itemData.system?.base ?? baseName);

  return {
    name: itemData.name,
    img: itemData.img,
    system: foundry.utils.deepClone(itemData.system ?? {}),
    preset: foundry.utils.deepClone(resolved?.preset ?? null)
  };
}

/**
 * Applique un preset à des données d’item.
 *
 * La fonction :
 * - résout la base de preset ;
 * - clone les données système existantes ;
 * - applique les valeurs du preset ;
 * - remplace le nom par le nom localisé du preset ;
 * - garantit une image valide.
 *
 * @param {string} type - Type d’item.
 * @param {object} itemData - Données d’item à transformer.
 * @param {string} baseName - Base de preset à appliquer.
 * @returns {object} Données d’item transformées.
 */
export function applyItemPreset(type, itemData, baseName) {
  const resolved = getResolvedItemPreset(type, baseName);

  if (!resolved?.config) return itemData;

  const nextItem = {
    ...itemData,
    type,
    name: itemData?.name,
    img: itemData?.img,
    system: foundry.utils.deepClone(itemData?.system ?? {})
  };

  nextItem.system = buildPresetSystemData(
    type,
    resolved.baseName,
    nextItem.system,
    resolved.preset
  );

  nextItem.name = localizePresetName(type, resolved.baseName, resolved.baseName);
  nextItem.img = String(nextItem.img ?? resolved.config.defaultImage ?? "icons/svg/item-bag.svg");

  return nextItem;
}

/**
 * Construit les données système finales après application d’un preset.
 *
 * Cette fonction applique :
 * - les champs communs à tous les items ;
 * - la base et la catégorie ;
 * - les champs propres aux armures, boucliers ou armes ;
 * - l’état partagé final.
 *
 * @param {string} type - Type d’item.
 * @param {string} baseName - Base de preset.
 * @param {object} [currentSystem={}] - Données système actuelles.
 * @param {object|null} [presetOverride=null] - Preset déjà résolu, si disponible.
 * @returns {object} Données système finales.
 */
export function buildPresetSystemData(
  type,
  baseName,
  currentSystem = {},
  presetOverride = null
) {
  const resolved = getResolvedItemPreset(type, baseName);
  const preset = presetOverride
    ? foundry.utils.deepClone(presetOverride)
    : foundry.utils.deepClone(resolved?.preset ?? null);

  const config = resolved?.config;

  if (!config) {
    return foundry.utils.deepClone(currentSystem ?? {});
  }

  const system = foundry.utils.deepClone(currentSystem ?? {});

  applySharedItemDefaults(system);

  system.base = resolved.baseName;
  system.category = config.normalizeCategory?.(
    preset?.category ?? system.category ?? config.defaultCategory,
    config.defaultCategory
  ) ?? String(preset?.category ?? system.category ?? config.defaultCategory ?? "");

  if (type === "armor") {
    applyArmorPresetSystemData(system, resolved.baseName, preset, config);
  } else if (type === "shield") {
    applyShieldPresetSystemData(system, resolved.baseName, preset);
  } else if (type === "weapon") {
    applyWeaponPresetSystemData(system, resolved.baseName, preset);
  }

  applySharedItemDefaults(system);

  return system;
}

/**
 * Construit le payload d’update pour changer ou réappliquer un preset sur un item.
 *
 * En mode `preserve`, la fonction conserve les champs personnalisés :
 * - nom personnalisé ;
 * - description personnalisée ;
 * - compétences personnalisées ;
 * - tags d’arme personnalisés ;
 * - quantité, emplacement, équipement et enchantements.
 *
 * @param {Item} item - Item à mettre à jour.
 * @param {string} baseName - Base de preset à appliquer.
 * @param {object} [options={}] - Options de construction.
 * @param {string} [options.mode="preserve"] - Mode d’application.
 * @param {string|null} [options.category] - Catégorie forcée.
 * @param {boolean} [options.preserveName=true] - Conserve le nom personnalisé.
 * @returns {{name: string, img: string, system: object}} Payload d’update.
 */
export function buildPresetUpdatePayload(item, baseName, options = {}) {
  const mode = String(options.mode ?? "preserve");
  const currentSystem = foundry.utils.deepClone(item.system ?? {});
  const categoryOverride = options.category != null
    ? String(options.category)
    : null;

  if (categoryOverride !== null) {
    currentSystem.category = categoryOverride;
  }

  const snapshot = createPresetItemSnapshot(item.type, baseName, {
    name: item.name,
    img: item.img,
    system: currentSystem
  });

  if (!snapshot) {
    return {
      name: item.name,
      img: item.img,
      system: currentSystem
    };
  }

  if (categoryOverride !== null) {
    snapshot.system.category = categoryOverride;
  }

  if (mode === "preserve") {
    preserveCustomFields(item.type, snapshot, currentSystem, item.name, {
      preserveName: options.preserveName !== false
    });
  }

  return {
    name: snapshot.name,
    img: snapshot.img,
    system: snapshot.system
  };
}

/**
 * Détermine si un texte courant doit être remplacé par le texte localisé du preset.
 *
 * Le remplacement est autorisé si :
 * - le texte courant est vide ;
 * - le texte courant correspond encore au texte brut du preset.
 *
 * @param {unknown} currentValue - Valeur actuellement stockée.
 * @param {unknown} presetValue - Valeur brute du preset.
 * @returns {boolean} `true` si le texte peut être remplacé.
 */
export function shouldReplacePresetText(currentValue, presetValue) {
  const current = String(currentValue ?? "");
  const preset = String(presetValue ?? "");

  return !current || current === preset;
}

/**
 * Construit la compétence localisée liée à une catégorie d’armure.
 *
 * @param {string} category - Catégorie d’armure.
 * @returns {{name: string, description: string}} Compétence localisée.
 */
export function buildLocalizedArmorSkill(category) {
  const config = getItemPresetConfig("armor");
  const defaultCategory = getDefaultCategoryForItemType("armor");

  const normalizedCategory = config?.normalizeCategory?.(
    category ?? defaultCategory,
    defaultCategory
  ) ?? defaultCategory;

  const skillPreset = config?.skillPresets?.[normalizedCategory]
    ?? config?.skillPresets?.natural
    ?? { name: "", description: "" };

  return localizeCategorySkill(
    "armor",
    normalizedCategory,
    skillPreset.name,
    skillPreset.description
  );
}

/**
 * Construit la compétence localisée d’un bouclier.
 *
 * @param {string} baseName - Base de bouclier.
 * @param {object|null} [preset=null] - Preset déjà résolu.
 * @returns {{name: string, description: string}} Compétence localisée.
 */
export function buildLocalizedShieldSkill(baseName, preset = null) {
  const resolved = getResolvedItemPreset("shield", baseName);
  const sourcePreset = preset ?? resolved?.preset ?? {};

  return localizePresetSkill(
    "shield",
    resolved?.baseName ?? String(baseName ?? ""),
    0,
    String(sourcePreset.skill?.name ?? ""),
    String(sourcePreset.skill?.description ?? "")
  );
}

/**
 * Construit les compétences localisées d’une arme.
 *
 * Si des compétences courantes existent, elles sont utilisées comme base.
 * Sinon, les compétences du preset sont utilisées.
 *
 * Les textes sont remplacés seulement s’ils ne semblent pas personnalisés.
 *
 * @param {string} baseName - Base d’arme.
 * @param {Array<object>|null} currentSkills - Compétences actuellement stockées.
 * @param {Array<object>} presetSkills - Compétences du preset.
 * @returns {object[]} Compétences localisées.
 */
export function buildLocalizedWeaponSkills(baseName, currentSkills, presetSkills) {
  const sourceSkills = Array.isArray(currentSkills) && currentSkills.length
    ? currentSkills.slice(0, 3)
    : foundry.utils.deepClone(presetSkills ?? []);

  return sourceSkills.map((skill, index) => {
    const presetSkill = presetSkills?.[index] ?? {};

    const localizedSkill = localizePresetSkill(
      "weapon",
      String(baseName ?? ""),
      index,
      String(presetSkill?.name ?? skill?.name ?? ""),
      String(presetSkill?.description ?? skill?.description ?? "")
    );

    return {
      ...skill,
      name: shouldReplacePresetText(skill?.name, presetSkill?.name)
        ? localizedSkill.name
        : String(skill?.name ?? localizedSkill.name ?? ""),
      description: shouldReplacePresetText(skill?.description, presetSkill?.description)
        ? localizedSkill.description
        : String(skill?.description ?? localizedSkill.description ?? "")
    };
  });
}

import { applyArmorPresetSystemData, applyShieldPresetSystemData, applyWeaponPresetSystemData, applySharedItemDefaults, preserveCustomFields } from './item-preset-service-helpers.js';
