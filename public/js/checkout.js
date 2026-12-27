import { cartLines, clearCart } from './cart.js';
import { $, $$, api, dayLabel, fillShopDetails, html, money, put } from './lib.js';

const form = $('#checkout');
const newKey = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');

let shop;
let days = [];
let requestKey = newKey();

const type = () => form.elements.type.value;
const zone = () => shop.settings.zones.find((z) => z.zip === form.elements.zip.value.trim());

function totals() {
  const cart = cartLines(shop.products);
  const fee = type() === 'delivery' ? zone()?.feeCents ?? 0 : 0;
  return { ...cart, fee, total: cart.subtotal + fee };
}

function showError(message, field) {
  for (const el of $$('[aria-invalid]', form)) el.removeAttribute('aria-invalid');
  const box = $('#error');
  box.hidden = !message;
  box.textContent = message ?? '';
  const input = field && form.elements[field];
  if (input?.focus) { input.setAttribute('aria-invalid', 'true'); input.focus(); }
  else if (message) box.scrollIntoView({ block: 'center' });
}

function renderSummary() {
  const { lines, subtotal, fee, total } = totals();
  if (!lines.length) {
    form.hidden = true;
    $('#empty').hidden = false;
    return;
  }
  const delivery = type() === 'delivery';
  const chosen = zone();
  const missing = delivery && chosen ? chosen.minCents - subtotal : 0;
  put($('#summary'), html`<ul class="cart-lines">${lines.map((l) => html`<li><span class="cart-name">${l.quantity} × ${l.name}
      ${l.allergens && html`<small>Enthält: ${l.allergens}</small>`}</span><span>${money(l.priceCents * l.quantity)}</span></li>`)}</ul>
    ${delivery && html`<p class="cart-sum is-small"><span>Lieferung</span><span>${chosen ? money(fee) : 'PLZ angeben'}</span></p>`}
    <p class="cart-sum"><span>Gesamt <small>inkl. MwSt.</small></span><strong>${money(total)}</strong></p>
    ${missing > 0 && html`<p class="notice">Für ${chosen.zip} fehlen noch ${money(missing)} bis zum Mindestbestellwert. <a href="/#angebot">Etwas dazulegen</a></p>`}`);
}

function renderType() {
  const delivery = type() === 'delivery';
  $('#address').hidden = !delivery;
  for (const name of ['street', 'zip']) form.elements[name].required = delivery;
  $('#time-title').textContent = delivery ? 'Wann sollen wir liefern?' : 'Wann holst du ab?';
  $('#cash-label').textContent = delivery ? 'Bar an der Haustür' : 'Bar im Laden';
  $('#card-label').textContent = delivery ? 'Karte an der Haustür' : 'Karte im Laden';
}

function renderTimes() {
  const day = days.find((d) => d.date === form.elements.date.value);
  const previous = form.elements.time.value;
  put(form.elements.time, (day?.times ?? []).map((t) => html`<option value="${t}">${t} Uhr</option>`));
  if (day?.times.includes(previous)) form.elements.time.value = previous;
}

async function loadSlots() {
  const wanted = type();
  const result = await api(`/slots?type=${wanted}`);
  if (wanted !== type()) return;
  days = result.days;
  const previous = form.elements.date.value;
  put(form.elements.date, days.map((d) => html`<option value="${d.date}">${dayLabel(d.date, shop.today.date)}</option>`));
  if (days.some((d) => d.date === previous)) form.elements.date.value = previous;
  renderTimes();
  $('#no-slots').hidden = days.length > 0;
}

form.addEventListener('change', async (event) => {
  if (event.target.name === 'date') renderTimes();
  if (event.target.name === 'type') {
    renderType();
    renderSummary();
    try { await loadSlots(); } catch (error) { showError(error.message); }
  }
});
form.elements.zip.addEventListener('input', renderSummary);

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  showError(null);
  const button = $('#submit');
  button.disabled = true;
  const { lines, total } = totals();
  const data = Object.fromEntries(new FormData(form));
  try {
    const order = await api('/orders', {
      method: 'POST',
      body: { ...data, requestKey, expectedTotalCents: total, items: lines.map((l) => ({ productId: l.id, quantity: l.quantity })) },
    });
    clearCart();
    location.replace(`/bestellung/${order.token}`);
  } catch (error) {
    button.disabled = false;
    // Without an answer the order may have arrived, so the key stays the same and a retry finds it.
    if (error.status !== 0 && error.status < 500) requestKey = newKey();
    if (['unavailable', 'price_changed', 'paused'].includes(error.code)) shop = await api('/shop').catch(() => shop);
    if (error.code === 'slot_taken') await loadSlots().catch(() => {});
    renderSummary();
    showError(error.message, error.field);
  }
});

try {
  shop = await api('/shop');
  fillShopDetails(shop.settings);
  if (!shop.settings.zones.length) $('#type-delivery').hidden = true;
  put($('#zips'), shop.settings.zones.map((z) => html`<option value="${z.zip}">`));
  $('#zip-hint').textContent = `Wir liefern nach ${shop.settings.zones.map((z) => z.zip).join(' und ')}.`;
  renderType();
  renderSummary();
  if (!shop.settings.acceptingOrders) showError(`Online-Bestellungen sind gerade pausiert. Ruf uns gern an: ${shop.settings.phone}`);
  await loadSlots();
} catch (error) {
  showError(error.message);
}
