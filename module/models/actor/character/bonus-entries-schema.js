/**
 * Schéma persistant des lignes manuelles de bonus d'un personnage.
 * Ne contient jamais de lignes auto-générées : celles-ci proviennent des Items.
 */
const { fields } = foundry.data;
export function createBonusEntriesSchema() {
  return new fields.ArrayField(new fields.SchemaField({
    id: new fields.StringField({ required: true, initial: '' }),
    name: new fields.StringField({ required: false, blank: true, initial: '' }),
    target: new fields.StringField({ required: false, blank: true, initial: 'combat.def' }),
    value: new fields.NumberField({ required: true, integer: true, initial: 0 }),
    enabled: new fields.BooleanField({ required: true, initial: true })
  }), { required: true, initial: [] });
}
