import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import express from 'express';
import { createAuth, rateLimit } from './auth.js';
import { UserError } from './errors.js';
import { createEvents } from './events.js';
import { activeOrders, changeStatus, freeSlots, getOrderByToken, ordersOn, placeOrder } from './orders.js';
import { archiveProduct, getProduct, listProducts, saveProduct, setAvailability, setImage } from './products.js';
import { berlinTime, openingFor } from './schedule.js';
import { CATEGORIES } from './seed.js';
import { cleanSettings, readSettings, writeSettings } from './settings.js';

const PUBLIC = join(import.meta.dirname, '..', 'public');
const PAGES = {
  '/': 'index.html', '/kasse': 'kasse.html', '/bestellung/:token': 'bestellung.html',
  '/team': 'team.html', '/impressum': 'impressum.html', '/datenschutz': 'datenschutz.html',
};

function imageExtension(buffer) {
  if (buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'png';
  if (buffer.toString('latin1', 0, 4) === 'RIFF' && buffer.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  throw new UserError('Bitte ein Foto als JPG, PNG oder WebP hochladen.');
}

function securityHeaders(req, res, next) {
  res.set({
    'Content-Security-Policy': "default-src 'self'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
  });
  next();
}

export function createApp({ db, dataDir, kitchenPassword, adminPassword, secureCookies = false, trustProxy = 0, now = () => new Date() }) {
  const app = express();
  const events = createEvents();
  const auth = createAuth(db, { kitchenPassword, adminPassword, secureCookies });
  const uploads = join(dataDir, 'uploads');
  mkdirSync(uploads, { recursive: true });

  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);
  app.use(securityHeaders);

  for (const [route, file] of Object.entries(PAGES)) {
    app.get(route, (req, res) => res.sendFile(file, { root: PUBLIC }));
  }
  app.use(express.static(PUBLIC, { index: false }));
  app.use('/uploads', express.static(uploads, { maxAge: '30d', immutable: true }));

  const api = express.Router();
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); }, api);
  const json = express.json({ limit: '100kb' });

  // ---- Shop ----
  api.get('/shop', (req, res) => {
    const settings = readSettings(db);
    const { date, time } = berlinTime(now());
    res.json({ categories: CATEGORIES, products: listProducts(db), settings, today: { date, time, opening: openingFor(settings, date) } });
  });

  api.get('/slots', (req, res) => {
    res.json({ days: freeSlots(db, req.query.type === 'delivery' ? 'delivery' : 'pickup', now()) });
  });

  const orderLimit = rateLimit({ max: 20, windowMs: 600_000, message: 'Zu viele Bestellungen hintereinander. Bitte ruf uns kurz an.' });
  api.post('/orders', orderLimit, json, (req, res) => {
    const { order, created } = placeOrder(db, req.body ?? {}, now());
    if (created) events.publish('staff', 'new_order');
    res.status(created ? 201 : 200).json({ token: order.token, id: order.id });
  });

  api.get('/orders/:token', (req, res) => res.json(getOrderByToken(db, req.params.token)));

  api.get('/orders/:token/events', (req, res) => {
    getOrderByToken(db, req.params.token);
    events.subscribe(req.params.token, req, res);
  });

  api.post('/orders/:token/cancel', (req, res) => {
    const order = getOrderByToken(db, req.params.token);
    if (order.status !== 'new') {
      throw new UserError('Deine Bestellung ist schon in Arbeit. Bitte ruf uns an.', { status: 409, code: 'too_late' });
    }
    const updated = changeStatus(db, order.id, { from: 'new', to: 'cancelled', reason: 'Vom Kunden storniert' });
    events.publish('staff', 'order_changed');
    res.json(updated);
  });

  // ---- Team ----
  const loginLimit = rateLimit({ max: 10, windowMs: 900_000, message: 'Zu viele Versuche. Bitte 15 Minuten warten.' });
  api.post('/staff/login', loginLimit, json, auth.login);
  api.post('/staff/logout', auth.logout);

  const staff = express.Router();
  api.use('/staff', auth.requireStaff, json, staff);
  staff.get('/me', (req, res) => res.json({ role: req.role }));
  staff.get('/events', (req, res) => events.subscribe('staff', req, res));

  staff.get('/orders', (req, res) => {
    const { date } = req.query;
    res.json({ today: berlinTime(now()).date, orders: date ? ordersOn(db, String(date)) : activeOrders(db) });
  });

  staff.post('/orders/:id/status', (req, res) => {
    const order = changeStatus(db, Number(req.params.id), req.body ?? {});
    events.publish('staff', 'order_changed');
    events.publish(order.token, 'order_changed');
    res.json(order);
  });

  staff.post('/products/:id/availability', (req, res) => {
    setAvailability(db, Number(req.params.id), req.body?.available === true);
    events.publish('staff', 'shop_changed');
    res.json({ ok: true });
  });

  staff.post('/accepting', (req, res) => {
    writeSettings(db, { ...readSettings(db), acceptingOrders: req.body?.accepting === true });
    events.publish('staff', 'shop_changed');
    res.json({ ok: true });
  });

  // ---- Leitung ----
  const admin = express.Router();
  staff.use('/admin', auth.requireAdmin, admin);

  admin.put('/settings', (req, res) => {
    const settings = cleanSettings(req.body ?? {});
    writeSettings(db, settings);
    events.publish('staff', 'shop_changed');
    res.json(settings);
  });
  admin.post('/products', (req, res) => res.status(201).json(saveProduct(db, null, req.body ?? {})));
  admin.put('/products/:id', (req, res) => res.json(saveProduct(db, Number(req.params.id), req.body ?? {})));
  admin.delete('/products/:id', (req, res) => {
    archiveProduct(db, Number(req.params.id));
    res.json({ ok: true });
  });
  admin.put('/products/:id/image', express.raw({ type: 'image/*', limit: '8mb' }), async (req, res) => {
    const product = getProduct(db, Number(req.params.id));
    if (!Buffer.isBuffer(req.body)) throw new UserError('Kein Foto empfangen.');
    const file = `${randomBytes(12).toString('hex')}.${imageExtension(req.body)}`;
    await writeFile(join(uploads, file), req.body);
    setImage(db, product.id, `/uploads/${file}`);
    if (product.image) await rm(join(dataDir, product.image), { force: true });
    res.json(getProduct(db, product.id));
  });

  api.use((req, res) => res.status(404).json({ error: 'Nicht gefunden.', code: 'not_found' }));
  app.use((req, res) => res.status(404).sendFile('404.html', { root: PUBLIC }));

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    if (error instanceof UserError) {
      return res.status(error.status).json({ error: error.message, code: error.code, field: error.field });
    }
    if (error.status >= 400 && error.status < 500) {
      return res.status(error.status).json({ error: 'Ungültige Anfrage.', code: 'invalid' });
    }
    console.error(`${req.method} ${req.path}`, error);
    return res.status(500).json({ error: 'Da ist etwas schiefgelaufen. Bitte versuche es noch einmal.', code: 'server' });
  });

  return app;
}
