/**
 * Modèle persistant des composants réutilisables d'Etern'Âme.
 *
 * Un passif, une clé, une condition, une mécanique et un état ont chacun un
 * type d'Item Foundry distinct, mais partagent ces champs. Un métier ne les
 * possède pas physiquement : il référence leurs UUID et une copie de secours.
 * Ce modèle ne calcule ni n'exécute une règle de combat.
 */
import { numberField, stringField } from './fields.js';

const { fields } = foundry.data;

export class ComponentModel extends foundry.abstract.TypeDataModel {
  static defineSchema() {
    return {
      description: stringField(''),
      xpCost: numberField(0, { integer: true }),
      // Les conditions et mécaniques peuvent accorder des places libres.
      extraStatisticSlots: numberField(0, { integer: true, min: 0 }),
      notes: stringField(''),
      sourceReference: stringField(''),
      bonusTarget: stringField(''),
      bonusValue: numberField(0, { integer: true }),
      bonuses: new fields.ArrayField(new fields.SchemaField({
        target: stringField(''), value: numberField(0, { integer: true })
      }), { required: true, initial: [] })
    };
  }
}
