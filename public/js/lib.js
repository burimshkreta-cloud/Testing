const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

class Markup {
  constructor(value) { this.value = value; }
  toString() { return this.value; }
}
export const raw = (markup) => new Markup(markup);

function render(value) {
  if (value instanceof Markup) return value.value;
  if (Array.isArray(value)) return value.map(render).join('');
  if (value === null || value === undefined || value === false) return '';
  return String(value).replace(/[&<>"']/g, (c) => ENTITIES[c]);
}

/** Template tag that escapes every inserted value unless it is markup itself. */
export const html = (strings, ...values) =>
  new Markup(strings.reduce((out, part, i) => out + render(values[i - 1]) + part));

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const put = (element, markup) => { element.innerHTML = render(markup); };

const euro = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' });
export const money = (cents) => euro.format(cents / 100);

export class ApiError extends Error {
  constructor(status, body) {
    super(body.error ?? 'Da ist etwas schiefgelaufen. Bitte versuche es noch einmal.');
    this.status = status;
    this.code = body.code;
    this.field = body.field;
  }
}

export async function api(path, { method = 'GET', body, file } = {}) {
  const options = { method };
  if (file) Object.assign(options, { body: file, headers: { 'Content-Type': file.type } });
  else if (method !== 'GET') Object.assign(options, { body: JSON.stringify(body ?? {}), headers: { 'Content-Type': 'application/json' } });
  let response;
  try {
    response = await fetch(`/api${path}`, options);
  } catch {
    throw new ApiError(0, { error: 'Keine Verbindung. Bitte prüfe dein Internet und versuche es noch einmal.', code: 'offline' });
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(response.status, data);
  return data;
}

export function addDays(date, days) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function dayLabel(date, today, { locale = 'de-DE', todayWord = 'Heute', tomorrowWord = 'Morgen' } = {}) {
  if (date === today) return todayWord;
  if (date === addDays(today, 1)) return tomorrowWord;
  return new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`));
}

const WEEKDAYS = ['Sonntag', 'Montag', 'Dienstag', 'Mittwoch', 'Donnerstag', 'Freitag', 'Samstag'];

/** Opening hours from Monday to Sunday, with equal neighbouring days merged. */
export function hoursRows(hours) {
  const rows = [];
  for (const index of [1, 2, 3, 4, 5, 6, 0]) {
    const label = hours[index] ? `${hours[index].open} – ${hours[index].close} Uhr` : 'geschlossen';
    const last = rows.at(-1);
    if (last?.label === label) last.to = WEEKDAYS[index];
    else rows.push({ from: WEEKDAYS[index], to: null, label });
  }
  return rows.map((r) => ({ days: r.to ? `${r.from} – ${r.to}` : r.from, label: r.label }));
}

export const telHref = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`;

export function fillShopDetails(settings) {
  for (const el of $$('[data-shop]')) el.textContent = settings[el.dataset.shop] || el.dataset.missing || '';
  for (const el of $$('[data-tel]')) el.href = telHref(settings.phone);
  for (const el of $$('[data-preview]')) el.hidden = !settings.previewMode;
}
