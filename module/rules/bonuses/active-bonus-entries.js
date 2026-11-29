/**
 * Moteur pur des bonus activables et de leur provenance.
 * Ne persiste rien et ne modifie aucun document Foundry.
 * Les bonus d'arme exigent le port de l'arme et l'activation d'une compétence apprise.
 */
import { normalizeBonusTree } from './bonus-tree.js';
import { applyActorBonusTarget } from './actor-bonus-targets.js';

/** Construit les bonus à partir des lignes manuelles et des compétences d'arme. */
export function collectActiveBonusEntries(actor) {
  const entries = [];
  for (const row of actor?.system?.bonusEntries ?? []) {
    if (!row?.enabled) continue;
    entries.push({ source: 'manual', sourceId: String(row.id ?? ''),
      label: String(row.name || 'Bonus'), target: String(row.target || ''),
      value: Number(row.value ?? 0) });
  }
  for (const weapon of actor?.items ?? []) {
    if (weapon.type !== 'weapon' || !weapon.system?.equipped) continue;
    for (const [index, skill] of (weapon.system?.skills ?? []).entries()) {
      if (!skill?.learned || !skill?.active) continue;
      for (const effect of skill.effects ?? []) {
        entries.push({ source: 'weapon', sourceId: `${weapon.id}:${index}`,
          label: `${weapon.name} — ${skill.name}`, target: String(effect?.target ?? ''),
          value: Number(effect?.value ?? 0) });
      }
    }
  }
  return entries;
}

/** Agrège uniquement les cibles de bonus reconnues dans l'arbre métier. */
export function deriveActiveBonusEntries(actor) {
  const bonus = normalizeBonusTree({});
  const entries = collectActiveBonusEntries(actor).map((row) => ({
    ...row, valid: applyActorBonusTarget(bonus, row.target, row.value)
  }));
  return { bonus, entries };
}
