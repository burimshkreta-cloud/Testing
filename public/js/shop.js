import { plate, tray } from './art.js';
import { cartLines, quantityOf, setQuantity } from './cart.js';
import { $, $$, api, dayLabel, fillShopDetails, hoursRows, html, money, put, raw } from './lib.js';

let shop;

const picture = (p) => (p.image ? html`<img src="${p.image}" alt="" loading="lazy" width="200" height="200">` : raw(plate(p.art)));

function stepper(p) {
  const n = quantityOf(p.id);
  if (!p.available) return html`<span class="soldout">Heute ausverkauft</span>`;
  if (!n) return html`<button class="btn btn-add" data-set="${p.id}" data-n="1" aria-label="${p.name} in den Warenkorb">Hinzufügen</button>`;
  return html`<div class="stepper" role="group" aria-label="Menge ${p.name}">
    <button data-set="${p.id}" data-n="${n - 1}" aria-label="Eins weniger">−</button><output>${n}</output>
    <button data-set="${p.id}" data-n="${n + 1}" aria-label="Eins mehr">+</button></div>`;
}

const product = (p) => html`<li class="product ${p.available ? '' : 'is-out'}">
  <div class="product-pic">${picture(p)}</div>
  <div class="product-text"><h4>${p.name}</h4><p>${p.description}</p>
    ${p.allergens && html`<p class="allergens">Enthält: ${p.allergens}</p>`}</div>
  <div class="product-buy"><strong>${money(p.priceCents)}</strong><span data-stepper="${p.id}">${stepper(p)}</span></div></li>`;

function renderMenu() {
  const groups = shop.categories
    .map((c) => ({ ...c, products: shop.products.filter((p) => p.category === c.id) }))
    .filter((c) => c.products.length);
  put($('#chips'), groups.map((c) => html`<a href="#k-${c.id}">${c.name}</a>`));
  put($('#menu'), groups.map((c) => html`<section class="category" id="k-${c.id}"><h3>${c.name}</h3>
    <ul class="products">${c.products.map(product)}</ul></section>`));
}

function renderCart() {
  const { lines, count, subtotal } = cartLines(shop.products);
  const body = lines.length
    ? html`<ul class="cart-lines">${lines.map((l) => html`<li><span class="cart-name">${l.name}</span>
        <span>${money(l.priceCents * l.quantity)}</span><span data-cart-stepper>${stepper(l)}</span></li>`)}</ul>
        <p class="cart-sum"><span>Zwischensumme</span><strong>${money(subtotal)}</strong></p>
        ${shop.settings.acceptingOrders
          ? html`<a class="btn btn-main" href="/kasse">Zur Kasse</a>`
          : html`<p class="notice">Online-Bestellungen sind gerade pausiert. Ruf uns gern an: ${shop.settings.phone}</p>`}`
    : html`<p class="cart-empty">Noch leer. Tippe bei einem Produkt auf „Hinzufügen“.</p>`;
  for (const target of $$('[data-cart]')) put(target, body);
  $('#cart-bar').hidden = count === 0;
  put($('#cart-bar'), html`<span>${count} ${count === 1 ? 'Teil' : 'Teile'} · ${money(subtotal)}</span><strong>Warenkorb</strong>`);
  if (!count && $('#cart-dialog').open) $('#cart-dialog').close();
}

function renderStatus() {
  const { date, time, opening } = shop.today;
  const open = opening && time >= opening.open && time < opening.close;
  let message = 'Heute geschlossen. Vorbestellen geht trotzdem.';
  if (open) message = `Jetzt geöffnet, heute bis ${opening.close} Uhr`;
  else if (opening && time < opening.open) message = `Heute ab ${opening.open} Uhr geöffnet. Vorbestellen geht jetzt schon.`;
  else if (opening) message = 'Für heute geschlossen. Bestell für morgen vor.';
  if (!shop.settings.acceptingOrders) message = `Online-Bestellungen sind gerade pausiert. Telefon: ${shop.settings.phone}`;
  $('#status').textContent = message;
  $('#status').classList.toggle('is-open', Boolean(open && shop.settings.acceptingOrders));
  put($('#hours'), hoursRows(shop.settings.hours).map((r) => html`<div><dt>${r.days}</dt><dd>${r.label}</dd></div>`));
  const closed = shop.settings.closedDates.filter((d) => d >= date).slice(0, 5);
  $('#closed').hidden = !closed.length;
  $('#closed').textContent = `Außerdem geschlossen: ${closed.map((d) => dayLabel(d, date)).join(', ')}`;
}

function renderDelivery() {
  put($('#zones'), shop.settings.zones.map((z) => html`<div><dt>${z.zip}</dt><dd>${money(z.feeCents)} Lieferung, ab ${money(z.minCents)} Warenwert</dd></div>`));
  $('#delivery').hidden = !shop.settings.zones.length;
  const { street, city, shopName } = shop.settings;
  $('#route').href = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${shopName}, ${street}, ${city}`)}`;
}

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-set]');
  if (!button) return;
  const id = Number(button.dataset.set);
  const holder = button.closest('[data-stepper]') ? `[data-stepper="${id}"]` : null;
  const label = button.getAttribute('aria-label');
  setQuantity(id, Number(button.dataset.n));
  const changed = shop.products.find((p) => p.id === id);
  put($(`[data-stepper="${id}"]`), stepper(changed));
  renderCart();
  $('#live').textContent = `${changed.name}: ${quantityOf(id)} im Warenkorb`;
  // The pressed button was replaced, so keyboard focus moves to its successor.
  if (holder) ($(`${holder} [aria-label="${label}"]`) ?? $(`${holder} button:last-child`))?.focus();
  else ($$(`[data-cart-stepper] [data-set="${id}"][aria-label="${label}"]`).find((b) => b.offsetParent))?.focus();
});

$('#cart-bar').addEventListener('click', () => $('#cart-dialog').showModal());
$('#cart-close').addEventListener('click', () => $('#cart-dialog').close());
$('#cart-dialog').addEventListener('click', (event) => { if (event.target === event.currentTarget) event.currentTarget.close(); });

put($('#tray'), raw(tray()));
try {
  shop = await api('/shop');
  fillShopDetails(shop.settings);
  renderMenu();
  renderStatus();
  renderDelivery();
  renderCart();
  if (location.hash) $(location.hash)?.scrollIntoView();
} catch (error) {
  put($('#menu'), html`<p class="notice">${error.message}</p>`);
}
