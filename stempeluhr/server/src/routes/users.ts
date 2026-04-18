import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import getDb from '../database';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();
router.use(authenticate, requireRole('admin', 'manager'));

router.get('/', (req: Request, res: Response) => {
  const db = getDb();
  const users = db.prepare(`
    SELECT id, company_id, email, first_name, last_name, role, department, position, hourly_rate, is_active, created_at
    FROM users WHERE company_id=? ORDER BY last_name, first_name
  `).all(req.user!.company_id);
  res.json(users);
});

router.post('/', requireRole('admin'), async (req: Request, res: Response) => {
  const { email, password, first_name, last_name, role, department, position, hourly_rate } = req.body;
  if (!email || !password || !first_name || !last_name) {
    res.status(400).json({ error: 'email, password, first_name, last_name required' }); return;
  }
  const db = getDb();
  const exists = db.prepare('SELECT id FROM users WHERE company_id=? AND email=?').get(req.user!.company_id, email);
  if (exists) { res.status(409).json({ error: 'Email already exists in company' }); return; }
  const hash = await bcrypt.hash(password, 12);
  const user = db.prepare(`
    INSERT INTO users (company_id, email, password_hash, first_name, last_name, role, department, position, hourly_rate)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id, company_id, email, first_name, last_name, role, department, position, hourly_rate, is_active, created_at
  `).get(req.user!.company_id, email, hash, first_name, last_name, role ?? 'employee', department ?? null, position ?? null, hourly_rate ?? null);
  res.status(201).json(user);
});

router.put('/:id', requireRole('admin'), async (req: Request, res: Response) => {
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id=? AND company_id=?')
    .get(Number(req.params.id), req.user!.company_id) as any;
  if (!user) { res.status(404).json({ error: 'Not found' }); return; }
  const { first_name, last_name, role, department, position, hourly_rate, is_active, password } = req.body;
  let hash = user.password_hash;
  if (password) hash = await bcrypt.hash(password, 12);
  const updated = db.prepare(`
    UPDATE users SET first_name=?, last_name=?, role=?, department=?, position=?, hourly_rate=?, is_active=?, password_hash=?
    WHERE id=? RETURNING id, company_id, email, first_name, last_name, role, department, position, hourly_rate, is_active, created_at
  `).get(
    first_name ?? user.first_name, last_name ?? user.last_name, role ?? user.role,
    department ?? user.department, position ?? user.position,
    hourly_rate ?? user.hourly_rate, is_active !== undefined ? (is_active ? 1 : 0) : user.is_active,
    hash, user.id
  );
  res.json(updated);
});

router.delete('/:id', requireRole('admin'), (req: Request, res: Response) => {
  const db = getDb();
  const user = db.prepare('SELECT * FROM users WHERE id=? AND company_id=?')
    .get(Number(req.params.id), req.user!.company_id) as any;
  if (!user) { res.status(404).json({ error: 'Not found' }); return; }
  if (user.id === req.user!.id) { res.status(400).json({ error: 'Cannot delete yourself' }); return; }
  db.prepare('UPDATE users SET is_active=0 WHERE id=?').run(user.id);
  res.json({ success: true });
});

export default router;
