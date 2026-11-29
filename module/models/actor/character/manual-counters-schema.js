/**
 * Schéma des compteurs libres de la fiche personnage.
 * Ces compteurs servent au suivi manuel ; ils n'affectent pas les calculs de combat.
 * Les valeurs sont enregistrées dans l'Actor pour rester indépendantes entre PJ.
 */
const { fields } = foundry.data;

/** @returns {foundry.data.fields.ArrayField} Compteurs personnalisés persistants. */
export function createManualCountersSchema() {
  return new fields.ArrayField(new fields.SchemaField({
    id: new fields.StringField({ required: true, initial: '' }),
    name: new fields.StringField({ required: false, blank: true, initial: '' }),
    current: new fields.NumberField({ required: true, integer: true, min: 0, initial: 0 }),
    max: new fields.NumberField({ required: true, integer: true, min: 1, initial: 1 })
  }), { required: true, initial: [] });
}
