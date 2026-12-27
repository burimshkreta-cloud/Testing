import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { UserError } from './errors.js';

const COOKIE = 'liana_team';
const SESSION_MS = 30 * 86_400_000;
const sha256 = (value) => createHash('sha256').update(value).digest();

export function rateLimit({ max, windowMs, message }) {
  const hits = new Map();
  return (req, res, next) => {
    const now = Date.now();
    if (hits.size > 5000) for (const [ip, h] of hits) if (h.until < now) hits.delete(ip);
    const current = hits.get(req.ip);
    const entry = current && current.until > now ? current : { count: 0, until: now + windowMs };
    entry.count += 1;
    hits.set(req.ip, entry);
    if (entry.count > max) throw new UserError(message, { status: 429, code: 'rate_limited' });
    next();
  };
}

function readCookie(req) {
  const match = (req.headers.cookie ?? '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  return match?.[1];
}

export function createAuth(db, { kitchenPassword, adminPassword, secureCookies }) {
  const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: secureCookies, path: '/', maxAge: SESSION_MS };
  // Changing a password must sign out every device that used the old one.
  const fingerprint = sha256(`${kitchenPassword}\0${adminPassword}`).toString('hex');
  const hashOf = (token) => sha256(`${fingerprint}${token}`).toString('hex');

  function login(req, res) {
    const given = sha256(String(req.body?.password ?? ''));
    const role = timingSafeEqual(given, sha256(adminPassword)) ? 'admin'
      : timingSafeEqual(given, sha256(kitchenPassword)) ? 'kitchen' : null;
    if (!role) throw new UserError('Falsches Passwort.', { status: 401, code: 'bad_password' });
    const token = randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    db.prepare('INSERT INTO sessions (hash, role, expires_at) VALUES (?, ?, ?)').run(hashOf(token), role, Date.now() + SESSION_MS);
    res.cookie(COOKIE, token, cookieOptions).json({ role });
  }

  function logout(req, res) {
    db.prepare('DELETE FROM sessions WHERE hash = ?').run(hashOf(readCookie(req) ?? ''));
    res.clearCookie(COOKIE, { ...cookieOptions, maxAge: undefined }).json({ ok: true });
  }

  function requireStaff(req, res, next) {
    const token = readCookie(req);
    const session = token && db.prepare('SELECT role FROM sessions WHERE hash = ? AND expires_at > ?').get(hashOf(token), Date.now());
    if (!session) throw new UserError('Bitte anmelden.', { status: 401, code: 'login_required' });
    req.role = session.role;
    next();
  }

  function requireAdmin(req, res, next) {
    if (req.role !== 'admin') throw new UserError('Nur für die Leitung.', { status: 403, code: 'admin_only' });
    next();
  }

  return { login, logout, requireStaff, requireAdmin };
}
