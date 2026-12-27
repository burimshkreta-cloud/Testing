import { UserError } from './errors.js';
import { CATEGORIES } from './seed.js';
import { integer, oneOf, text } from './validate.js';

const toProduct = (row) => ({
  id: row.id,
  category: row.category,
  name: row.name,
  description: row.description,
  priceCents: row.price_cents,
  art: row.art,
  image: row.image,
  allergens: row.allergens,
  available: row.available === 1,
});

export function listProducts(db) {
  return db.prepare('SELECT * FROM products WHERE archived = 0 ORDER BY id').all().map(toProduct);
}

export function getProduct(db, id) {
  const row = db.prepare('SELECT * FROM products WHERE id = ? AND archived = 0').get(id);
  if (!row) throw new UserError('Produkt nicht gefunden.', { status: 404, code: 'not_found' });
  return toProduct(row);
}

export function saveProduct(db, id, input) {
  const values = [
    oneOf(input.category, 'Kategorie', CATEGORIES.map((c) => c.id)),
    text(input.name, 'Name', { min: 2, max: 80 }),
    text(input.description, 'Beschreibung', { max: 300 }),
    integer(input.priceCents, 'Preis', { min: 1, max: 100000 }),
    text(input.art, 'Zeichnung', { min: 1, max: 40 }),
    text(input.allergens, 'Allergene', { max: 200 }),
    input.available === false ? 0 : 1,
  ];
  if (id === null) {
    const { lastInsertRowid } = db.prepare(
      'INSERT INTO products (category, name, description, price_cents, art, allergens, available) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run(...values);
    return getProduct(db, lastInsertRowid);
  }
  getProduct(db, id);
  db.prepare(
    'UPDATE products SET category = ?, name = ?, description = ?, price_cents = ?, art = ?, allergens = ?, available = ? WHERE id = ?',
  ).run(...values, id);
  return getProduct(db, id);
}

export function setAvailability(db, id, available) {
  getProduct(db, id);
  db.prepare('UPDATE products SET available = ? WHERE id = ?').run(available ? 1 : 0, id);
}

export function setImage(db, id, image) {
  getProduct(db, id);
  db.prepare('UPDATE products SET image = ? WHERE id = ?').run(image, id);
}

/** Past orders keep their own copy of name and price, so archiving is safe. */
export function archiveProduct(db, id) {
  getProduct(db, id);
  db.prepare('UPDATE products SET archived = 1 WHERE id = ?').run(id);
}
