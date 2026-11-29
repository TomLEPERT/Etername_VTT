/**
 * Extension de fiche acteur : Actor sheet context.
 *
 * Responsabilités :
 * - ajouter à l’ActorSheetV2 les comportements propres à cette section ;
 * - lire ou mettre à jour uniquement les champs nécessaires à l’interface ;
 * - conserver les calculs de règles dans les modules `rules` ou `system`.
 *
 * Ce fichier doit rester un module UI spécialisé et ne pas devenir un service métier.
 */

import { buildCharacterHeritageSelectionContext } from './actor-sheet-heritages.js';
import { buildTechniqueXpSummary } from '../../system/techniques/xp-service.js';
import { buildCharacterCoreContext } from './actor-sheet-context-core.js';
import { buildCharacterProfessionContext } from './actor-sheet-context-professions.js';
import { buildCharacterAttackContext } from './actor-sheet-context-attacks.js';

export async function prepareCharacterSheetContext(context, options = {}) {
  const heritageContext = await buildCharacterHeritageSelectionContext(this.document);
  const characterTechniqueCards = this.document.items.contents
    .filter(item => item.type === "technique")
    .map(item => ({ id: item.id, name: item.name, img: item.img,
      power: Number(item.system?.power ?? 0), prepared: Boolean(item.system?.prepared),
      invocationProfileId: this.document.items.contents.find((entry) =>
        entry.type === 'invocation' && String(entry.system?.techniqueId ?? '') === String(item.id ?? '')
      )?.id ?? '',
      xp: buildTechniqueXpSummary(item.system).totalXp }));
  return {
    ...heritageContext, characterTechniqueCards,
    ...context,
    ...buildCharacterCoreContext(this.document, options),
    ...buildCharacterAttackContext(this.document, options),
    ...buildCharacterProfessionContext(this.document)
  };
}
