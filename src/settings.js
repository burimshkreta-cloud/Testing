import { UserError } from './errors.js';
import { SETTINGS } from './seed.js';
import { integer, text } from './validate.js';

const TIME = /^([01]\d|2[0-3]):(00|15|30|45)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function readSettings(db) {
  return { ...SETTINGS, ...JSON.parse(db.prepare('SELECT json FROM settings').get().json) };
}

export function writeSettings(db, settings) {
  db.prepare('UPDATE settings SET json = ? WHERE id = 1').run(JSON.stringify(settings));
}

function cleanHours(hours) {
  if (!Array.isArray(hours) || hours.length !== 7) throw new UserError('Ungültige Öffnungszeiten', { field: 'hours' });
  return hours.map((day) => {
    if (day === null) return null;
    if (!TIME.test(day?.open) || !TIME.test(day?.close) || day.open >= day.close) {
      throw new UserError('Öffnungszeiten: Beginn muss vor dem Ende liegen, in Schritten von 15 Minuten.', { field: 'hours' });
    }
    return { open: day.open, close: day.close };
  });
}

function cleanZones(zones) {
  if (!Array.isArray(zones) || zones.length > 50) throw new UserError('Ungültige Liefergebiete', { field: 'zones' });
  return zones.map((zone) => {
    if (!/^\d{5}$/.test(zone?.zip)) throw new UserError('Postleitzahl muss fünf Ziffern haben.', { field: 'zones' });
    return {
      zip: zone.zip,
      feeCents: integer(zone.feeCents, 'Liefergebühr', { min: 0, max: 10000 }),
      minCents: integer(zone.minCents, 'Mindestbestellwert', { min: 0, max: 100000 }),
    };
  });
}

export function cleanSettings(input) {
  const closedDates = input.closedDates ?? [];
  if (!Array.isArray(closedDates) || !closedDates.every((d) => DATE.test(d))) {
    throw new UserError('Schließtage im Format JJJJ-MM-TT angeben.', { field: 'closedDates' });
  }
  return {
    previewMode: input.previewMode === true,
    acceptingOrders: input.acceptingOrders === true,
    shopName: text(input.shopName, 'Name', { min: 2 }),
    street: text(input.street, 'Straße', { min: 2 }),
    city: text(input.city, 'PLZ und Ort', { min: 2 }),
    phone: text(input.phone, 'Telefon', { min: 5, max: 40 }),
    hours: cleanHours(input.hours),
    closedDates: [...new Set(closedDates)].sort(),
    pickupLeadMinutes: integer(input.pickupLeadMinutes, 'Vorlauf Abholung', { min: 0, max: 2880 }),
    deliveryLeadMinutes: integer(input.deliveryLeadMinutes, 'Vorlauf Lieferung', { min: 0, max: 2880 }),
    ordersPerSlot: integer(input.ordersPerSlot, 'Bestellungen pro Viertelstunde', { min: 1, max: 100 }),
    daysAhead: integer(input.daysAhead, 'Tage im Voraus', { min: 0, max: 30 }),
    zones: cleanZones(input.zones),
    legalOwner: text(input.legalOwner, 'Inhaber'),
    legalEmail: text(input.legalEmail, 'E-Mail'),
    legalVatId: text(input.legalVatId, 'USt-IdNr.', { max: 40 }),
  };
}
