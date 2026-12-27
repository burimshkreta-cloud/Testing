import { alarmOn, ring, startAlarm } from './alarm.js';
import { ART_NAMES, plate } from './art.js';
import { $, $$, api, dayLabel, html, money, put, raw, telHref } from './lib.js';
import { REASONS, TEXT } from './team-i18n.js';

const LANG_KEY = 'liana-team-lang';
const RING_EVERY_MS = 6000;

const state = {
  lang: localStorage.getItem(LANG_KEY) === 'de' ? 'de' : 'sq',
  role: null, tab: 'kitchen', scope: 'today', orders: [], today: '', shop: null, historyDate: '', history: [], online: true,
};
const t = (key) => TEXT[state.lang][key];
const day = (date) => dayLabel(date, state.today, { locale: t('locale'), todayWord: t('today'), tomorrowWord: t('tomorrow') });
const berlinClock = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Berlin', timeStyle: 'short' }).format(new Date());

let toastTimer;
function toast(message) {
  $('#toast').textContent = message;
  $('#toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 5000);
}

// ---------- Kitchen ----------
const NEXT_LABEL = { preparing: 'toPreparing', ready: 'toReady', on_the_way: 'toOnTheWay' };

function nextStep(order) {
  const to = order.steps[order.steps.indexOf(order.status) + 1];
  return { to, label: to === 'completed' ? t(order.type === 'pickup' ? 'pickupDone' : 'deliveryDone') : t(NEXT_LABEL[to]) };
}

function card(order) {
  const next = nextStep(order);
  const late = ['new', 'preparing'].includes(order.status) && `${order.date} ${order.time}` < `${state.today} ${berlinClock()}`;
  return html`<li class="card ${late ? 'is-late' : ''}">
    <header><strong class="card-time">${order.time}</strong><span class="tag ${order.type}">${t(order.type)}</span><span>${t('order')} ${order.id}</span></header>
    ${order.date !== state.today && html`<p class="card-day">${day(order.date)}</p>`}
    ${late && html`<p class="card-late">${t('late')}</p>`}
    ${order.status === 'on_the_way' && html`<p class="card-day">${t('on_the_way')}</p>`}
    <ul class="card-items">${order.items.map((i) => html`<li><b>${i.quantity}×</b> ${i.name}</li>`)}</ul>
    ${order.note && html`<p class="card-note">${t('note')}: ${order.note}</p>`}
    <p>${order.name}, <a href="${telHref(order.phone)}">${order.phone}</a>${order.type === 'delivery' && html`<br>${order.street}, ${order.zip}`}</p>
    <p><strong>${money(order.totalCents)}</strong>, ${t(order.payment)}</p>
    <button class="btn btn-main" data-move="${order.id}" data-to="${next.to}">${next.label}</button>
    <div class="card-more">${order.status !== 'new' && html`<button data-move="${order.id}" data-to="${order.steps[order.steps.indexOf(order.status) - 1]}">${t('back')}</button>`}
      <button data-print="${order.id}">${t('print')}</button><button data-cancel="${order.id}">${t('cancel')}</button></div></li>`;
}

function kitchenView() {
  const isLater = (o) => o.date > state.today;
  const later = state.orders.filter(isLater);
  const shown = state.scope === 'later' ? later : state.orders.filter((o) => !isLater(o));
  const columns = [['new', ['new']], ['preparing', ['preparing']], ['ready', ['ready', 'on_the_way']]];
  const accepting = state.shop.settings.acceptingOrders;
  const scopeButton = (scope, count) => html`<button data-scope="${scope}" aria-pressed="${state.scope === scope}">${t(scope)} (${count})</button>`;
  return html`<div class="tools"><div class="switch">${scopeButton('today', state.orders.length - later.length)}${scopeButton('later', later.length)}</div>
      <button class="btn ${alarmOn() ? 'btn-quiet' : 'btn-gold'}" id="sound" ${alarmOn() ? raw('disabled') : ''}>${t(alarmOn() ? 'soundOff' : 'soundOn')}</button>
      <p class="accepting ${accepting ? '' : 'is-paused'}">${t(accepting ? 'accepting' : 'paused')}</p>
      <button class="btn btn-quiet" id="accepting">${t(accepting ? 'pause' : 'resume')}</button></div>
    <div class="board">${columns.map(([title, statuses]) => {
      const orders = shown.filter((o) => statuses.includes(o.status));
      return html`<section class="column ${title}"><h2>${t(title)} <span>${orders.length}</span></h2>
        ${orders.length ? html`<ul>${orders.map(card)}</ul>` : html`<p class="empty">${t('none')}</p>`}</section>`;
    })}</div>`;
}

function printTicket(order) {
  put($('#ticket'), html`<h1>${t('order')} ${order.id}</h1><h2>${day(order.date)}, ${order.time}</h2><p><b>${t(order.type)}</b></p>
    <ul>${order.items.map((i) => html`<li><b>${i.quantity}×</b> ${i.name}</li>`)}</ul>
    ${order.note && html`<p><b>${t('note')}:</b> ${order.note}</p>`}
    <p>${order.name}<br>${order.phone}${order.type === 'delivery' && html`<br>${order.street}<br>${order.zip} Euskirchen`}</p>
    <p><b>${money(order.totalCents)}</b>, ${t(order.payment)}</p>`);
  window.print();
}

async function move(order, to, reason) {
  try {
    await api(`/staff/orders/${order.id}/status`, { method: 'POST', body: { from: order.status, to, reason } });
  } catch (error) {
    toast(error.message);
  }
  await refresh();
}

function openDialog(content) {
  const dialog = document.createElement('dialog');
  dialog.className = 'dialog';
  put(dialog, content);
  dialog.addEventListener('close', () => dialog.remove());
  dialog.addEventListener('click', (event) => { if (event.target.closest('[data-close]')) dialog.close(); });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

function askCancel(order) {
  const dialog = openDialog(html`<h2>${t('order')} ${order.id}</h2><p>${t('whyCancel')}</p>
    <div class="stack">${Object.keys(REASONS).map((key) => html`<button class="btn btn-quiet" data-reason="${key}">${t(key)}</button>`)}
    <button class="btn" data-close>${t('close')}</button></div>`);
  dialog.addEventListener('click', (event) => {
    const key = event.target.dataset.reason;
    if (!key) return;
    dialog.close();
    move(order, 'cancelled', REASONS[key]);
  });
}

// ---------- History ----------
function historyView() {
  const done = state.history.filter((o) => o.status === 'completed');
  const open = state.history.filter((o) => !['completed', 'cancelled'].includes(o.status));
  return html`<div class="tools"><label class="inline">${t('date')} <input type="date" id="history-date" value="${state.historyDate}"></label></div>
    <dl class="figures"><div><dt>${t('count')}</dt><dd>${state.history.length}</dd></div>
      <div><dt>${t('revenue')}</dt><dd>${money(done.reduce((n, o) => n + o.totalCents, 0))}</dd></div>
      <div><dt>${t('open')}</dt><dd>${open.length}</dd></div></dl>
    ${state.history.length ? html`<div class="scroll"><table><thead><tr>${['time', 'order', 'customerName', 'products', 'total', 'status'].map((k) => html`<th>${t(k)}</th>`)}</tr></thead>
      <tbody>${state.history.map((o) => html`<tr><td>${o.time}</td><td>${o.id}</td><td>${o.name}<br><small>${t(o.type)}</small></td>
        <td>${o.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</td><td>${money(o.totalCents)}</td>
        <td>${t(o.status)}${o.status === 'completed' && html` <button class="link" data-reopen="${o.id}">${t('back')}</button>`}</td></tr>`)}</tbody></table></div>` : html`<p class="empty">${t('none')}</p>`}`;
}

// ---------- Products ----------
function productsView() {
  const { categories, products } = state.shop;
  return html`${state.role === 'admin' && html`<div class="tools"><button class="btn btn-main" data-edit="new">${t('add')}</button></div>`}
    ${categories.map((c) => html`<section class="list"><h2>${c.name}</h2><ul>${products.filter((p) => p.category === c.id).map((p) => html`<li>
      <span class="thumb">${p.image ? html`<img src="${p.image}" alt="">` : raw(plate(p.art))}</span><span class="grow"><strong>${p.name}</strong><br>${money(p.priceCents)}</span>
      <button class="toggle" data-available="${p.id}" aria-pressed="${p.available}">${t(p.available ? 'available' : 'sold')}</button>
      ${state.role === 'admin' && html`<button class="btn btn-quiet" data-edit="${p.id}">${t('edit')}</button>`}</li>`)}</ul></section>`)}`;
}

/** "2,50" or "2.50" to cents; NaN when it is not an amount. */
const toCents = (value) => (/^\d+([.,]\d{1,2})?$/.test(value.trim()) ? Math.round(Number(value.trim().replace(',', '.')) * 100) : NaN);
const fromCents = (cents) => (cents / 100).toFixed(2).replace('.', ',');

function editProduct(product) {
  const p = product ?? { name: '', description: '', priceCents: null, category: 'burek', allergens: '', art: 'somun', available: true };
  const option = (value, label, chosen) => html`<option value="${value}" ${value === chosen ? raw('selected') : ''}>${label}</option>`;
  const dialog = openDialog(html`<form class="stack"><h2>${product ? product.name : t('add')}</h2>
    <label>${t('name')}<input name="name" required minlength="2" maxlength="80" value="${p.name}"></label>
    <label>${t('description')}<textarea name="description" rows="2" maxlength="300">${p.description}</textarea></label>
    <div class="pair"><label>${t('price')}<input name="price" inputmode="decimal" required value="${p.priceCents === null ? '' : fromCents(p.priceCents)}"></label>
    <label>${t('category')}<select name="category">${state.shop.categories.map((c) => option(c.id, c.name, p.category))}</select></label></div>
    <label>${t('allergens')}<input name="allergens" maxlength="200" value="${p.allergens}"></label>
    <label>${t('photo')}<input name="photo" type="file" accept="image/jpeg,image/png,image/webp"></label>
    <label>${t('drawing')}<select name="art">${ART_NAMES.map((a) => option(a, a, p.art))}</select></label>
    <p class="error" role="alert" hidden></p>
    <button class="btn btn-main">${t('save')}</button>${product && html`<button type="button" class="btn btn-quiet" data-remove>${t('remove')}</button>`}<button type="button" class="btn" data-close>${t('close')}</button></form>`);
  const form = $('form', dialog);
  const fail = (message) => { $('.error', form).hidden = false; $('.error', form).textContent = message; };
  let saved = product;

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    const priceCents = toCents(data.price);
    if (!(priceCents > 0)) return fail(t('badNumber'));
    try {
      const body = { name: data.name, description: data.description, category: data.category, allergens: data.allergens, art: data.art, priceCents, available: p.available };
      saved = await api(saved ? `/staff/admin/products/${saved.id}` : '/staff/admin/products', { method: saved ? 'PUT' : 'POST', body });
      if (data.photo.size) await api(`/staff/admin/products/${saved.id}/image`, { method: 'PUT', file: data.photo });
      dialog.close();
      toast(t('saved'));
      await refresh();
    } catch (error) {
      fail(error.message);
    }
    return undefined;
  });
  $('[data-remove]', form)?.addEventListener('click', async () => {
    if (!confirm(t('removeAsk'))) return;
    try {
      await api(`/staff/admin/products/${product.id}`, { method: 'DELETE' });
      dialog.close();
      await refresh();
    } catch (error) {
      fail(error.message);
    }
  });
}

// ---------- Settings ----------
const zoneRow = (z) => html`<div class="zone"><label>${t('zip')}<input data-zip inputmode="numeric" maxlength="5" value="${z.zip}"></label>
  <label>${t('fee')}<input data-fee inputmode="decimal" value="${z.feeCents === null ? '' : fromCents(z.feeCents)}"></label>
  <label>${t('minimum')}<input data-min inputmode="decimal" value="${z.minCents === null ? '' : fromCents(z.minCents)}"></label>
  <button type="button" class="btn btn-quiet" data-remove-zone>${t('removeZone')}</button></div>`;

function settingsView() {
  const s = state.shop.settings;
  const field = (name, label, type = 'text') => html`<label>${t(label)}<input name="${name}" type="${type}" value="${s[name]}"></label>`;
  return html`<form id="settings" class="settings">
    <section><label class="check"><input type="checkbox" name="previewMode" ${s.previewMode ? raw('checked') : ''}> ${t('preview')}</label><p class="hint">${t('previewHint')}</p></section>
    <section><h2>${t('hours')}</h2>${[1, 2, 3, 4, 5, 6, 0].map((i) => html`<div class="hours" data-day="${i}"><strong>${t('weekdays')[i]}</strong>
      <input type="time" step="900" data-open aria-label="${t('weekdays')[i]} 1" value="${s.hours[i]?.open ?? '06:00'}"><input type="time" step="900" data-shut aria-label="${t('weekdays')[i]} 2" value="${s.hours[i]?.close ?? '21:00'}">
      <label class="check"><input type="checkbox" data-closed ${s.hours[i] ? '' : raw('checked')}> ${t('closed')}</label></div>`)}
      <label>${t('closedDates')}<input name="closedDates" value="${s.closedDates.join(', ')}"></label></section>
    <section><h2>${t('ordering')}</h2><div class="pair">${field('pickupLeadMinutes', 'pickupLead', 'number')}${field('deliveryLeadMinutes', 'deliveryLead', 'number')}${field('ordersPerSlot', 'perSlot', 'number')}${field('daysAhead', 'daysAhead', 'number')}</div></section>
    <section><h2>${t('zones')}</h2><div id="zones">${s.zones.map(zoneRow)}</div><button type="button" class="btn btn-quiet" id="add-zone">${t('addZone')}</button></section>
    <section><h2>${t('business')}</h2><div class="pair">${field('shopName', 'shopName')}${field('phone', 'phone')}${field('street', 'street')}${field('city', 'city')}${field('legalOwner', 'owner')}${field('legalEmail', 'email')}${field('legalVatId', 'vat')}</div></section>
    <p class="error" role="alert" hidden></p><button class="btn btn-main">${t('save')}</button></form>`;
}

async function saveSettings(form) {
  const data = Object.fromEntries(new FormData(form));
  const hours = Array(7).fill(null);
  for (const row of $$('[data-day]', form)) {
    if (!$('[data-closed]', row).checked) hours[Number(row.dataset.day)] = { open: $('[data-open]', row).value, close: $('[data-shut]', row).value };
  }
  const zones = $$('.zone', form).map((row) => ({ zip: $('[data-zip]', row).value.trim(), feeCents: toCents($('[data-fee]', row).value), minCents: toCents($('[data-min]', row).value) }));
  const numbers = Object.fromEntries(['pickupLeadMinutes', 'deliveryLeadMinutes', 'ordersPerSlot', 'daysAhead'].map((k) => [k, data[k] === '' ? NaN : Number(data[k])]));
  const box = $('.error', form);
  try {
    if ([...Object.values(numbers), ...zones.flatMap((z) => [z.feeCents, z.minCents])].some(Number.isNaN)) throw new Error(t('badNumber'));
    state.shop.settings = await api('/staff/admin/settings', {
      method: 'PUT',
      body: {
        ...data, ...numbers, hours, zones, previewMode: data.previewMode === 'on',
        // Pausing happens in the kitchen, possibly while this form is open, so the current value is kept.
        acceptingOrders: (await api('/shop')).settings.acceptingOrders,
        closedDates: data.closedDates.split(',').map((d) => d.trim()).filter(Boolean),
      },
    });
    box.hidden = true;
    toast(t('saved'));
  } catch (error) {
    box.hidden = false;
    box.textContent = error.message;
  }
}

// ---------- Frame ----------
const VIEWS = { kitchen: kitchenView, history: historyView, products: productsView, settings: settingsView };

function render() {
  document.documentElement.lang = state.lang;
  if (!state.role) {
    put($('#app'), html`<main class="login"><p class="logo">Liana</p><form id="login"><h1>${t('login')}</h1>
      <label>${t('password')}<input type="password" name="password" autocomplete="current-password" required autofocus></label>
      <p class="error" role="alert" hidden></p><button class="btn btn-main">${t('enter')}</button></form><button class="link" id="lang">${t('switchLang')}</button></main>`);
    return;
  }
  const fresh = state.orders.filter((o) => o.status === 'new').length;
  document.title = fresh ? `(${fresh}) ${t('new')} – Liana` : 'Team – Liana';
  const tabs = Object.keys(VIEWS).filter((k) => k !== 'settings' || state.role === 'admin');
  put($('#app'), html`<header class="top"><p class="logo">Liana</p><nav>${tabs.map((k) => html`<button data-tab="${k}" ${k === state.tab ? raw('aria-current="page"') : ''}>${t(k)}${k === 'kitchen' && fresh ? html` <b>${fresh}</b>` : ''}</button>`)}</nav>
    <button class="link" id="lang">${t('switchLang')}</button><button class="link" id="logout">${t('logout')}</button></header>
    <p class="offline" id="offline" role="alert" ${state.online ? raw('hidden') : ''}>${t('offline')}</p><main class="main">${VIEWS[state.tab]()}</main>`);
}

async function refresh() {
  try {
    const [active, shop] = await Promise.all([api('/staff/orders'), api('/shop')]);
    Object.assign(state, { orders: active.orders, today: active.today, shop, historyDate: state.historyDate || active.today });
    if (state.tab === 'history') state.history = (await api(`/staff/orders?date=${encodeURIComponent(state.historyDate)}`)).orders;
    // The settings form is not redrawn, so live updates never wipe what someone is typing.
    if (state.tab !== 'settings' || !$('#settings')) render();
  } catch (error) {
    if (error.status === 401) { stop(); render(); } else toast(error.message);
  }
}

let events;
let clock;
let bell;
function start() {
  events = new EventSource('/api/staff/events');
  events.onmessage = async (event) => {
    await refresh();
    if (JSON.parse(event.data).type === 'new_order') ring();
  };
  const online = (value) => { state.online = value; if ($('#offline')) $('#offline').hidden = value; };
  events.onopen = () => { online(true); refresh(); };
  events.onerror = () => {
    online(false);
    // A refused connection is not retried by the browser, e.g. after a restart behind a proxy.
    if (events.readyState === EventSource.CLOSED) setTimeout(() => { if (state.role) { stopTimers(); start(); } }, 5000);
  };
  clock = setInterval(refresh, 60_000);
  bell = setInterval(() => { if (state.orders.some((o) => o.status === 'new')) ring(); }, RING_EVERY_MS);
}
function stopTimers() { events?.close(); clearInterval(clock); clearInterval(bell); }
function stop() { stopTimers(); state.role = null; state.orders = []; }

const byId = (id) => state.orders.find((o) => o.id === Number(id));

document.addEventListener('click', async (event) => {
  const button = event.target.closest('button');
  if (!button) return;
  const { tab, scope, move: moveId, print, cancel, available, edit, reopen } = button.dataset;
  if (tab) { state.tab = tab; put($('.main'), ''); await refresh(); }
  else if (scope) { state.scope = scope; render(); }
  else if (moveId) { button.disabled = true; await move(byId(moveId), button.dataset.to); }
  else if (print) printTicket(byId(print));
  else if (cancel) askCancel(byId(cancel));
  else if (reopen) { const o = state.history.find((x) => x.id === Number(reopen)); await move(o, o.steps.at(-2)); }
  else if (edit) editProduct(state.shop.products.find((p) => p.id === Number(edit)));
  else if (available) {
    const turnOn = button.getAttribute('aria-pressed') !== 'true';
    await api(`/staff/products/${available}/availability`, { method: 'POST', body: { available: turnOn } }).catch((e) => toast(e.message));
    await refresh();
  } else if (button.id === 'sound') { startAlarm(); render(); }
  else if (button.id === 'accepting') {
    await api('/staff/accepting', { method: 'POST', body: { accepting: !state.shop.settings.acceptingOrders } }).catch((e) => toast(e.message));
    await refresh();
  } else if (button.id === 'lang') { state.lang = state.lang === 'sq' ? 'de' : 'sq'; localStorage.setItem(LANG_KEY, state.lang); render(); }
  else if (button.id === 'logout') { await api('/staff/logout', { method: 'POST' }).catch(() => {}); stop(); render(); }
  else if (button.id === 'add-zone') $('#zones').insertAdjacentHTML('beforeend', zoneRow({ zip: '', feeCents: null, minCents: null }));
  else if ('removeZone' in button.dataset) button.closest('.zone').remove();
});

document.addEventListener('change', async (event) => {
  if (event.target.id === 'history-date' && event.target.value) { state.historyDate = event.target.value; await refresh(); }
});

document.addEventListener('submit', async (event) => {
  if (event.target.id === 'settings') { event.preventDefault(); await saveSettings(event.target); }
  if (event.target.id !== 'login') return;
  event.preventDefault();
  const form = event.target;
  try {
    state.role = (await api('/staff/login', { method: 'POST', body: { password: form.elements.password.value } })).role;
    await refresh();
    start();
  } catch (error) {
    $('.error', form).hidden = false;
    $('.error', form).textContent = error.message;
  }
});

try {
  state.role = (await api('/staff/me')).role;
  await refresh();
  start();
} catch {
  render();
}
