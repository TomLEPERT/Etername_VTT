/**
 * Espèce : Item porteur de son identité et des bonus ancestraux applicables.
 * La culture reste un héritage indépendant, conformément au Guide de l'Aventurier.
 * Aucun bonus n'est appliqué en fonction du simple libellé de l'espèce.
 */
import { BaseItemModel } from './base-item-model.js';
import { stringField, numberField } from './fields.js';
const { fields } = foundry.data;

export class SpeciesModel extends BaseItemModel {
  static defineSchema() {
    return {
      ...super.defineSchema(),
      speciesKey: stringField(''),
      ancestralDescription: stringField(''),
      culturalDescription: stringField(''),
      actorBonuses: new fields.ArrayField(new fields.SchemaField({
        targetKey: stringField(''),
        value: numberField(0, { integer: true })
      }), { required: true, initial: [] })
    };
  }
}
