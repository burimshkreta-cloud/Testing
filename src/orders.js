import { randomBytes } from 'node:crypto';
import { transaction } from './db.js';
import { UserError } from './errors.js';
import { availableSlots, berlinTime } from './schedule.js';
import { readSettings } from './settings.js';
import { integer, oneOf, text } from './validate.js';

const FLOW = {
  pickup: ['new', 'preparing', 'ready', 'completed'],
  delivery: ['new', 'preparing', 'ready', 'on_the_way', 'completed'],
};
const FINAL = ['completed', 'cancelled'];
const MAX_QUANTITY = 50;

function withItems(db, row) {
  const items = db.prepare('SELECT product_id, name, price_cents, quantity FROM order_items WHERE order_id = ? ORDER BY rowid').all(row.id);
  return {
    id: row.id,
    token: row.token,
    type: row.type,
    status: row.status,
    steps: FLOW[row.type],
    date: row.slot_date,
    time: row.slot_time,
    name: row.customer_name,
    phone: row.phone,
    street: row.street,
    zip: row.zip,
    note: row.note,
    payment: row.payment,
    subtotalCents: row.subtotal_cents,
    feeCents: row.fee_cents,
    totalCents: row.total_cents,
    cancelReason: row.cancel_reason,
    createdAt: row.created_at,
    items: items.map((i) => ({ productId: i.product_id, name: i.name, priceCents: i.price_cents, quantity: i.quantity })),
  };
}

const notFound = () => new UserError('Bestellung nicht gefunden.', { status: 404, code: 'not_found' });

export function getOrder(db, id) {
  const row = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  if (!row) throw notFound();
  return withItems(db, row);
}

export function getOrderByToken(db, token) {
  const row = db.prepare('SELECT * FROM orders WHERE token = ?').get(token);
  if (!row) throw notFound();
  return withItems(db, row);
}

export function freeSlots(db, type, now) {
  const rows = db.prepare(
    "SELECT slot_date, slot_time, COUNT(*) AS n FROM orders WHERE status != 'cancelled' AND slot_date >= ? GROUP BY slot_date, slot_time",
  ).all(berlinTime(now).date);
  const taken = new Map(rows.map((r) => [`${r.slot_date} ${r.slot_time}`, r.n]));
  return availableSlots(readSettings(db), type, now, taken);
}

function priceItems(db, items) {
  if (!Array.isArray(items) || items.length === 0) throw new UserError('Der Warenkorb ist leer.', { code: 'empty' });
  if (items.length > 100) throw new UserError('Zu viele Positionen.');
  const seen = new Set();
  const find = db.prepare('SELECT * FROM products WHERE id = ? AND archived = 0');
  const lines = items.map((item) => {
    const quantity = integer(item?.quantity, 'Menge', { min: 1, max: MAX_QUANTITY });
    const id = integer(item?.productId, 'Produkt', { min: 1, max: Number.MAX_SAFE_INTEGER });
    if (seen.has(id)) throw new UserError('Produkt doppelt im Warenkorb.');
    seen.add(id);
    return { id, quantity, row: find.get(id) };
  });
  const missing = lines.filter((l) => !l.row || !l.row.available);
  if (missing.length) {
    const names = missing.map((l) => l.row?.name ?? 'Ein Produkt').join(', ');
    throw new UserError(`Leider nicht mehr verfügbar: ${names}. Bitte aus dem Warenkorb nehmen.`, { status: 409, code: 'unavailable' });
  }
  return lines;
}

function deliveryDetails(settings, input, subtotal) {
  const zip = text(input.zip, 'zip', { max: 5 });
  const zone = settings.zones.find((z) => z.zip === zip);
  if (!zone) {
    throw new UserError(`Wir liefern nur nach ${settings.zones.map((z) => z.zip).join(', ')}. Abholen geht immer.`, { field: 'zip' });
  }
  const street = text(input.street, 'street', { min: 5, max: 120, message: 'Bitte Straße und Hausnummer angeben.' });
  if (subtotal < zone.minCents) {
    const min = (zone.minCents / 100).toFixed(2).replace('.', ',');
    throw new UserError(`Für ${zip} liefern wir ab ${min} € Warenwert.`, { code: 'minimum' });
  }
  return { zip, street, fee: zone.feeCents };
}

export function placeOrder(db, input, now = new Date()) {
  const requestKey = text(input.requestKey, 'requestKey', { min: 16, max: 64 });
  return transaction(db, () => {
    // A repeated tap or a retry after a lost connection must not create a second order.
    const existing = db.prepare('SELECT * FROM orders WHERE request_key = ?').get(requestKey);
    if (existing) return { order: withItems(db, existing), created: false };

    const settings = readSettings(db);
    if (!settings.acceptingOrders) {
      throw new UserError('Wir nehmen gerade keine Online-Bestellungen an. Bitte ruf uns an.', { status: 409, code: 'paused' });
    }
    const type = oneOf(input.type, 'type', ['pickup', 'delivery']);
    const payment = oneOf(input.payment, 'payment', ['cash', 'card']);
    const name = text(input.name, 'name', { min: 2, max: 80, message: 'Bitte deinen Namen angeben.' });
    const phone = text(input.phone, 'phone', { max: 30 });
    if (!/^[+\d][\d\s/()-]*$/.test(phone) || phone.replace(/\D/g, '').length < 6) {
      throw new UserError('Bitte eine gültige Telefonnummer angeben.', { field: 'phone' });
    }
    const note = text(input.note, 'note', { max: 300 });

    const lines = priceItems(db, input.items);
    const subtotal = lines.reduce((sum, l) => sum + l.row.price_cents * l.quantity, 0);
    const delivery = type === 'delivery' ? deliveryDetails(settings, input, subtotal) : { zip: '', street: '', fee: 0 };
    const total = subtotal + delivery.fee;
    if (input.expectedTotalCents !== total) {
      throw new UserError('Ein Preis hat sich geändert. Bitte prüfe die neue Summe und bestelle noch einmal.', { status: 409, code: 'price_changed' });
    }
    const day = freeSlots(db, type, now).find((d) => d.date === input.date);
    if (!day?.times.includes(input.time)) {
      throw new UserError('Diese Uhrzeit ist nicht mehr frei. Bitte wähle eine andere.', { status: 409, code: 'slot_taken', field: 'time' });
    }

    const token = randomBytes(18).toString('base64url');
    const stamp = now.toISOString();
    const { lastInsertRowid: id } = db.prepare(`
      INSERT INTO orders (token, request_key, type, slot_date, slot_time, customer_name, phone, street, zip, note,
        payment, subtotal_cents, fee_cents, total_cents, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(token, requestKey, type, input.date, input.time, name, phone, delivery.street, delivery.zip, note,
      payment, subtotal, delivery.fee, total, stamp, stamp);
    const addItem = db.prepare('INSERT INTO order_items (order_id, product_id, name, price_cents, quantity) VALUES (?, ?, ?, ?, ?)');
    for (const l of lines) addItem.run(id, l.id, l.row.name, l.row.price_cents, l.quantity);
    return { order: getOrder(db, id), created: true };
  });
}

/** Moves an order one step forward or back, or cancels it. `from` guards against two devices acting at once. */
export function changeStatus(db, id, { from, to, reason = '' }) {
  return transaction(db, () => {
    const order = getOrder(db, id);
    if (order.status !== from) {
      throw new UserError('Die Bestellung wurde inzwischen geändert.', { status: 409, code: 'stale' });
    }
    const steps = FLOW[order.type];
    const isNeighbour = steps.includes(to) && Math.abs(steps.indexOf(to) - steps.indexOf(from)) === 1;
    const allowed = to === 'cancelled' ? !FINAL.includes(from) : from !== 'cancelled' && isNeighbour;
    if (!allowed) throw new UserError('Dieser Schritt ist nicht möglich.', { status: 409, code: 'bad_step' });
    db.prepare('UPDATE orders SET status = ?, cancel_reason = ?, updated_at = ? WHERE id = ?').run(
      to, to === 'cancelled' ? text(reason, 'Grund', { max: 200 }) : '', new Date().toISOString(), id,
    );
    return getOrder(db, id);
  });
}

export function activeOrders(db) {
  return db.prepare("SELECT * FROM orders WHERE status NOT IN ('completed', 'cancelled') ORDER BY slot_date, slot_time, id")
    .all().map((row) => withItems(db, row));
}

export function ordersOn(db, date) {
  return db.prepare('SELECT * FROM orders WHERE slot_date = ? ORDER BY slot_time, id').all(date).map((row) => withItems(db, row));
}

/** Removes personal data from finished orders older than the given number of days. */
export function anonymiseOldOrders(db, days, now = new Date()) {
  const limit = new Date(now.getTime() - days * 86_400_000).toISOString();
  return db.prepare(`
    UPDATE orders SET customer_name = '–', phone = '', street = '', note = '', cancel_reason = ''
    WHERE status IN ('completed', 'cancelled') AND updated_at < ? AND phone != ''`).run(limit).changes;
}
