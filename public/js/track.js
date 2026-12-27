import { $, api, dayLabel, fillShopDetails, html, money, put } from './lib.js';

const token = location.pathname.split('/').pop();
const path = `/orders/${encodeURIComponent(token)}`;

const LABELS = {
  new: ['Eingegangen', 'Deine Bestellung ist bei uns. Wir bestätigen sie, sobald die Küche anfängt.'],
  preparing: ['In der Küche', 'Wir bereiten deine Bestellung gerade zu.'],
  ready: ['Fertig', 'Alles ist fertig.'],
  on_the_way: ['Unterwegs', 'Deine Bestellung ist auf dem Weg zu dir.'],
  completed: ['Abgeschlossen', 'Guten Appetit und bis bald!'],
};

let shop;

function detail(order) {
  if (order.status !== 'ready') return LABELS[order.status][1];
  return order.type === 'pickup' ? `Du kannst sie abholen: ${shop.settings.street}.` : 'Gleich geht sie auf den Weg zu dir.';
}

function render(order) {
  document.title = `Bestellung ${order.id} – Liana`;
  const cancelled = order.status === 'cancelled';
  const at = order.steps.indexOf(order.status);
  put($('#order'), html`
    <p class="order-no">Bestellung ${order.id}</p>
    <h1>${cancelled ? 'Storniert' : LABELS[order.status][0]}</h1>
    <p class="lead">${cancelled ? `Diese Bestellung wurde storniert.${order.cancelReason ? ` Grund: ${order.cancelReason}.` : ''}` : detail(order)}</p>
    ${!cancelled && html`<ol class="steps">${order.steps.map((s, i) => html`<li class="${i < at ? 'is-done' : i === at ? 'is-now' : ''}" ${i === at ? html`aria-current="step"` : ''}>${LABELS[s][0]}</li>`)}</ol>`}
    <div class="order-grid"><section><h2>${order.type === 'pickup' ? 'Abholung' : 'Lieferung'}</h2>
      <p><strong>${dayLabel(order.date, shop.today.date)}, ${order.time} Uhr</strong><br>
      ${order.type === 'pickup' ? html`${shop.settings.street}, ${shop.settings.city}` : html`${order.street}, ${order.zip} Euskirchen`}</p>
      <p>Zahlung: ${order.payment === 'cash' ? 'bar' : 'mit Karte'} ${order.type === 'pickup' ? 'im Laden' : 'an der Haustür'}</p>
      ${order.note && html`<p>Notiz: ${order.note}</p>`}</section>
    <section><h2>Bestellt</h2><ul class="cart-lines">${order.items.map((i) => html`<li><span class="cart-name">${i.quantity} × ${i.name}</span><span>${money(i.priceCents * i.quantity)}</span></li>`)}</ul>
      ${order.feeCents > 0 && html`<p class="cart-sum is-small"><span>Lieferung</span><span>${money(order.feeCents)}</span></p>`}
      <p class="cart-sum"><span>Gesamt</span><strong>${money(order.totalCents)}</strong></p></section></div>
    ${order.status === 'new' && html`<button class="btn btn-quiet" id="cancel">Bestellung stornieren</button>`}`);
}

async function refresh() {
  try {
    render(await api(path));
    $('#error').hidden = true;
  } catch (error) {
    $('#error').hidden = false;
    $('#error').textContent = error.message;
  }
}

document.addEventListener('click', async (event) => {
  if (event.target.id !== 'cancel' || !confirm('Bestellung wirklich stornieren?')) return;
  try {
    render(await api(`${path}/cancel`, { method: 'POST' }));
  } catch (error) {
    await refresh();
    $('#error').hidden = false;
    $('#error').textContent = error.message;
  }
});

try {
  shop = await api('/shop');
  fillShopDetails(shop.settings);
  await refresh();
  const events = new EventSource(`/api${path}/events`);
  events.onmessage = refresh;
  events.onopen = refresh;
} catch (error) {
  $('#error').hidden = false;
  $('#error').textContent = error.message;
}
