import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createApp } from './app.js';
import { openDatabase } from './db.js';
import { anonymiseOldOrders } from './orders.js';

const KEEP_PERSONAL_DATA_DAYS = 90;

const dataDir = resolve(process.env.DATA_DIR || './data');
const port = Number(process.env.PORT || 3000);
mkdirSync(dataDir, { recursive: true });

function password(name) {
  if (process.env[name]) return process.env[name];
  const generated = randomBytes(6).toString('hex');
  console.warn(`${name} ist nicht gesetzt. Passwort bis zum nächsten Neustart: ${generated}`);
  return generated;
}

const kitchenPassword = password('KITCHEN_PASSWORD');
const adminPassword = password('ADMIN_PASSWORD');
if (kitchenPassword === adminPassword) {
  console.error('KITCHEN_PASSWORD und ADMIN_PASSWORD müssen verschieden sein.');
  process.exit(1);
}

const db = openDatabase(join(dataDir, 'liana.db'));
const app = createApp({
  db, dataDir, kitchenPassword, adminPassword,
  secureCookies: process.env.NODE_ENV === 'production',
  trustProxy: Number(process.env.TRUST_PROXY || 0),
});

const cleanUp = () => anonymiseOldOrders(db, KEEP_PERSONAL_DATA_DAYS);
cleanUp();
setInterval(cleanUp, 86_400_000).unref();

app.listen(port, (error) => {
  if (error) throw error;
  console.log(`Bäckerei Liana läuft auf http://localhost:${port} (Team: /team)`);
});
