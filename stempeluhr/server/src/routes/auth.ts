import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import getDb from '../database';
import { signToken, authenticate } from '../middleware/auth';

const router = Router();

router.post('/register-company', async (req: Request, res: Response) => {
  const { company_name, subdomain, first_name, last_name, email, password } = req.body;
  if (!company_name || !subdomain || !first_name || !last_name || !email || !password) {
    res.status(400).json({ error: 'All fields required' });
    return;
  }
  const db = getDb();
  const existing = db.prepare('SELECT id FROM companies WHERE subdomain = ?').get(subdomain);
  if (existing) {
    res.status(409).json({ error: 'Subdomain already taken' });
    return;
  }
  const emailExists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (emailExists) {
    res.status(409).json({ error: 'Email already registered' });
    return;
  }
  const hash = await bcrypt.hash(password, 12);
  const tx = db.transaction(() => {
    const company = db.prepare(
      'INSERT INTO companies (name, subdomain) VALUES (?, ?) RETURNING *'
    ).get(company_name, subdomain) as any;
    const user = db.prepare(
      `INSERT INTO users (company_id, email, password_hash, first_name, last_name, role)
       VALUES (?, ?, ?, ?, ?, 'admin') RETURNING *`
    ).get(company.id, email, hash, first_name, last_name) as any;
    return { company, user };
  });
  const { company, user } = tx() as any;
  const token = signToken({ id: user.id, company_id: company.id, role: user.role, email: user.email });
  res.status(201).json({ token, user: sanitizeUser(user), company });
});

router.post('/login', async (req: Request, res: Response) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password required' });
    return;
  }
  const db = getDb();
  const user = db.prepare(`
    SELECT u.*, c.name as company_name, c.subdomain, c.work_hours_per_day, c.work_days_per_week, c.timezone
    FROM users u JOIN companies c ON c.id = u.company_id
    WHERE u.email = ? AND u.is_active = 1
  `).get(email) as any;
  if (!user) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }
  const valid = await bcrypt.compare(password, user.password_hash);
  if (!valid) {
    res.status(401).json({ error: 'Invalid credentials' });
    return;
  }
  const token = signToken({ id: user.id, company_id: user.company_id, role: user.role, email: user.email });
  res.json({ token, user: sanitizeUser(user) });
});

router.get('/me', authenticate, (req: Request, res: Response) => {
  const db = getDb();
  const user = db.prepare(`
    SELECT u.*, c.name as company_name, c.subdomain, c.work_hours_per_day, c.work_days_per_week, c.timezone, c.overtime_threshold
    FROM users u JOIN companies c ON c.id = u.company_id
    WHERE u.id = ?
  `).get(req.user!.id) as any;
  if (!user) { res.status(404).json({ error: 'User not found' }); return; }
  res.json(sanitizeUser(user));
});

router.put('/me', authenticate, async (req: Request, res: Response) => {
  const { first_name, last_name, position, department, current_password, new_password } = req.body;
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user!.id) as any;
  if (!user) { res.status(404).json({ error: 'Not found' }); return; }

  let hash = user.password_hash;
  if (new_password) {
    if (!current_password) { res.status(400).json({ error: 'Current password required' }); return; }
    const valid = await bcrypt.compare(current_password, user.password_hash);
    if (!valid) { res.status(400).json({ error: 'Current password incorrect' }); return; }
    hash = await bcrypt.hash(new_password, 12);
  }

  const updated = db.prepare(`
    UPDATE users SET first_name=?, last_name=?, position=?, department=?, password_hash=?
    WHERE id=? RETURNING *
  `).get(first_name ?? user.first_name, last_name ?? user.last_name,
         position ?? user.position, department ?? user.department, hash, user.id) as any;
  res.json(sanitizeUser(updated));
});

function sanitizeUser(u: any) {
  const { password_hash, ...rest } = u;
  return rest;
}

export default router;
