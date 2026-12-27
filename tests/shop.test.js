import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, beforeEach, test } from 'node:test';
import { createApp } from '../src/app.js';
import { openDatabase } from '../src/db.js';
import { anonymiseOldOrders } from '../src/orders.js';
import { availableSlots, berlinTime } from '../src/schedule.js';
import { SETTINGS } from '../src/seed.js';

const MONDAY_NOON = new Date('2026-05-04T10:00:00Z'); // 12:00 in Berlin
let dir; let db; let server; let base; let key = 0;

async function call(path, { method = 'GET', body, cookie } = {}) {
  const response = await fetch(`${base}/api${path}`, {
    method, headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }) }, body: body && JSON.stringify(body),
  });
  return { status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0], ...await response.json() };
}
const login = async (password) => (await call('/staff/login', { method: 'POST', body: { password } })).cookie;

const order = (changes = {}) => ({
  requestKey: `test-request-key-${key += 1}`, type: 'pickup', payment: 'cash', name: 'Test Kunde', phone: '02251 123456',
  date: '2026-05-04', time: '14:00', items: [{ productId: 1, quantity: 2 }], expectedTotalCents: 900, ...changes,
});
const send = (changes) => call('/orders', { method: 'POST', body: order(changes) });

beforeEach(async () => {
  await stop();
  dir = mkdtempSync(join(tmpdir(), 'liana-'));
  db = openDatabase(join(dir, 'test.db'));
  const app = createApp({ db, dataDir: dir, kitchenPassword: 'kueche', adminPassword: 'leitung', now: () => MONDAY_NOON });
  await new Promise((resolve) => { server = app.listen(0, '127.0.0.1', resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
async function stop() {
  if (!server) return;
  server.closeAllConnections();
  await new Promise((resolve) => { server.close(resolve); });
  db.close();
  rmSync(dir, { recursive: true });
  server = null;
}
after(stop);

test('an order travels from the shop through the kitchen to completion', async () => {
  const placed = await send();
  assert.equal(placed.status, 201);
  const cookie = await login('kueche');
  for (const [from, to] of [['new', 'preparing'], ['preparing', 'ready'], ['ready', 'completed']]) {
    const moved = await call(`/staff/orders/${placed.id}/status`, { method: 'POST', cookie, body: { from, to } });
    assert.equal(moved.status, to);
    // The order's own status overrides the HTTP status in `call`.
    assert.equal((await call(`/orders/${placed.token}`)).status, to);
  }
  assert.equal((await call('/staff/orders', { cookie })).orders.length, 0);
});

test('deliveries pass through "on the way" and cannot skip it', async () => {
  const placed = await send({ type: 'delivery', street: 'Teststraße 1', zip: '53879', items: [{ productId: 1, quantity: 4 }], expectedTotalCents: 2050 });
  const cookie = await login('kueche');
  const move = (from, to) => call(`/staff/orders/${placed.id}/status`, { method: 'POST', cookie, body: { from, to } });
  await move('new', 'preparing');
  await move('preparing', 'ready');
  assert.equal((await move('ready', 'completed')).code, 'bad_step');
  assert.equal((await move('ready', 'on_the_way')).status, 'on_the_way');
});

test('repeating a request does not create a second order', async () => {
  const body = order();
  const first = await call('/orders', { method: 'POST', body });
  const second = await call('/orders', { method: 'POST', body });
  assert.equal(second.status, 200);
  assert.equal(second.id, first.id);
});

test('the server refuses wrong prices, sold-out products and impossible quantities', async () => {
  assert.equal((await send({ expectedTotalCents: 1 })).code, 'price_changed');
  assert.equal((await send({ items: [{ productId: 1, quantity: -2 }] })).status, 400);
  assert.equal((await send({ items: [] })).code, 'empty');
  await call('/staff/products/1/availability', { method: 'POST', cookie: await login('kueche'), body: { available: false } });
  assert.equal((await send()).code, 'unavailable');
});

test('delivery checks area, address and minimum order', async () => {
  const delivery = { type: 'delivery', street: 'Teststraße 1', zip: '53879' };
  assert.equal((await send({ ...delivery, zip: '50667' })).field, 'zip');
  assert.equal((await send({ ...delivery, street: '', items: [{ productId: 1, quantity: 4 }] })).field, 'street');
  assert.equal((await send(delivery)).code, 'minimum');
});

test('times in the past, before the lead time or fully booked are refused', async () => {
  assert.equal((await send({ time: '11:00' })).code, 'slot_taken');
  assert.equal((await send({ time: '12:15' })).code, 'slot_taken');
  for (let i = 0; i < SETTINGS.ordersPerSlot; i += 1) assert.equal((await send()).status, 201);
  assert.equal((await send()).code, 'slot_taken');
});

test('customers can cancel only until the kitchen starts', async () => {
  const cookie = await login('kueche');
  const first = await send();
  assert.equal((await call(`/orders/${first.token}/cancel`, { method: 'POST' })).status, 'cancelled');
  const second = await send();
  await call(`/staff/orders/${second.id}/status`, { method: 'POST', cookie, body: { from: 'new', to: 'preparing' } });
  assert.equal((await call(`/orders/${second.token}/cancel`, { method: 'POST' })).code, 'too_late');
});

test('two devices cannot move the same order twice', async () => {
  const cookie = await login('kueche');
  const { id } = await send();
  const body = { from: 'new', to: 'preparing' };
  await call(`/staff/orders/${id}/status`, { method: 'POST', cookie, body });
  assert.equal((await call(`/staff/orders/${id}/status`, { method: 'POST', cookie, body })).code, 'stale');
});

test('staff areas need a login, and prices need the admin password', async () => {
  assert.equal((await call('/staff/orders')).code, 'login_required');
  assert.equal((await call('/staff/login', { method: 'POST', body: { password: 'falsch' } })).code, 'bad_password');
  assert.equal((await call('/staff/admin/products/1', { method: 'DELETE', cookie: await login('kueche') })).code, 'admin_only');
  const cookie = await login('leitung');
  const product = { category: 'brot', name: 'Maisbrot', description: '', priceCents: 350, art: 'brot', allergens: '' };
  assert.equal((await call('/staff/admin/products', { method: 'POST', cookie, body: product })).status, 201);
  assert.equal((await call('/staff/admin/products', { method: 'POST', cookie, body: { ...product, priceCents: 3.5 } })).status, 400);
});

test('pausing stops new orders', async () => {
  await call('/staff/accepting', { method: 'POST', cookie: await login('kueche'), body: { accepting: false } });
  assert.equal((await send()).code, 'paused');
});

test('uploads accept real images only', async () => {
  const cookie = await login('leitung');
  const upload = (bytes) => fetch(`${base}/api/staff/admin/products/1/image`, { method: 'PUT', headers: { cookie, 'Content-Type': 'image/png' }, body: bytes });
  assert.equal((await upload(Buffer.from('<script>alert(1)</script>'))).status, 400);
  const good = await upload(Buffer.from('89504e470d0a1a0a00000000', 'hex'));
  assert.match((await good.json()).image, /^\/uploads\/[0-9a-f]+\.png$/);
});

test('personal data of old finished orders is removed', async () => {
  const placed = await send();
  await call(`/orders/${placed.token}/cancel`, { method: 'POST' });
  assert.equal(anonymiseOldOrders(db, 90), 0);
  assert.equal(anonymiseOldOrders(db, 90, new Date(Date.now() + 91 * 86_400_000)), 1);
  assert.equal((await call(`/orders/${placed.token}`)).phone, '');
});

test('slots follow Berlin time, closed days and the lead time across midnight', () => {
  assert.deepEqual(berlinTime(new Date('2026-01-05T23:30:00Z')), { date: '2026-01-06', time: '00:30' });
  const settings = { ...SETTINGS, closedDates: ['2026-05-05'], daysAhead: 2 };
  const days = availableSlots(settings, 'pickup', new Date('2026-05-04T21:50:00Z'), new Map());
  assert.deepEqual(days.map((d) => d.date), ['2026-05-06']);
  assert.equal(days[0].times[0], '06:15');
});
