const KEY = 'liana-cart';
const MAX_QUANTITY = 50;

function load() {
  try {
    const entries = Object.entries(JSON.parse(localStorage.getItem(KEY)) ?? {});
    return new Map(entries.filter(([, n]) => Number.isInteger(n) && n > 0).map(([id, n]) => [Number(id), Math.min(n, MAX_QUANTITY)]));
  } catch {
    return new Map();
  }
}

let quantities = load();

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(quantities)));
  } catch {
    // Private browsing can block storage; the cart then lasts for this page only.
  }
}

export const quantityOf = (id) => quantities.get(id) ?? 0;

export function setQuantity(id, quantity) {
  if (quantity > 0) quantities.set(id, Math.min(quantity, MAX_QUANTITY));
  else quantities.delete(id);
  save();
}

export function clearCart() {
  quantities = new Map();
  save();
}

/** Lines for products that can still be ordered; anything else is dropped and reported by count. */
export function cartLines(products) {
  let removed = 0;
  for (const id of [...quantities.keys()]) {
    if (!products.some((p) => p.id === id && p.available)) { quantities.delete(id); removed += 1; }
  }
  if (removed) save();
  const lines = products.filter((p) => quantities.has(p.id)).map((p) => ({ ...p, quantity: quantities.get(p.id) }));
  return { lines, removed, count: lines.reduce((n, l) => n + l.quantity, 0), subtotal: lines.reduce((n, l) => n + l.quantity * l.priceCents, 0) };
}
