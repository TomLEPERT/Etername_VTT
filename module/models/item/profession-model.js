/**
 * DataModel d’item : Profession model.
 *
 * Responsabilités :
 * - déclarer les champs persistants du type d’item ;
 * - définir les valeurs initiales et contraintes de formulaire ;
 * - laisser les labels, totaux et résumés calculés à `system.derived`.
 *
 * Ce fichier doit rester déclaratif et ne pas contenir de logique UI.
 */

import { buildProfessionEntryArrayField, numberField, stringField } from './fields.js';

const { fields } = foundry.data;

/** Références UUID + données secours des composants liés. */
function linkedComponentsField() {
  return new fields.ArrayField(new fields.SchemaField({
    uuid: stringField(''), type: stringField(''), name: stringField(''),
    actorItemId: stringField(''), sourceUuid: stringField(''),
    description: stringField(''), xpCost: numberField(0, { integer: true }),
    bonusTarget: stringField(''), bonusValue: numberField(0, { integer: true }),
    bonuses: new fields.ArrayField(new fields.SchemaField({
      target: stringField(''), value: numberField(0, { integer: true })
    }), { required: true, initial: [] })
  }), { required: true, initial: [] });
}


export class ProfessionModel extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      description: stringField(''),
      profile: stringField(''),
      kind: stringField('profession'),
      parentName: stringField(''),
      parentUuid: stringField(''),
      specializations: new fields.ArrayField(stringField(''), { required: true, initial: [] }),
      sourceText: stringField(''),
      components: linkedComponentsField(),
      passives: buildProfessionEntryArrayField({ withActive: true }),
      keys: buildProfessionEntryArrayField({ withUniversal: true }),
      conditions: buildProfessionEntryArrayField({ withUniversal: true }),
      mechanics: buildProfessionEntryArrayField({ withUniversal: true }),
      states: buildProfessionEntryArrayField({ withUniversal: true })
    };
  }
}
