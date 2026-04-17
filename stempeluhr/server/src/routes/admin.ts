import { Router, Request, Response } from 'express';
import getDb from '../database';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();
router.use(authenticate, requireRole('admin'));

// Get company settings
router.get('/company', (req: Request, res: Response) => {
  const db = getDb();
  const company = db.prepare('SELECT * FROM companies WHERE id=?').get(req.user!.company_id);
  res.json(company);
});

// Update company settings
router.put('/company', (req: Request, res: Response) => {
  const { name, work_hours_per_day, work_days_per_week, overtime_threshold, timezone } = req.body;
  const db = getDb();
  const updated = db.prepare(`
    UPDATE companies SET
      name = COALESCE(?, name),
      work_hours_per_day = COALESCE(?, work_hours_per_day),
      work_days_per_week = COALESCE(?, work_days_per_week),
      overtime_threshold = COALESCE(?, overtime_threshold),
      timezone = COALESCE(?, timezone)
    WHERE id=? RETURNING *
  `).get(name ?? null, work_hours_per_day ?? null, work_days_per_week ?? null,
         overtime_threshold ?? null, timezone ?? null, req.user!.company_id);
  res.json(updated);
});

// Dashboard stats for admin
router.get('/stats', (req: Request, res: Response) => {
  const db = getDb();
  const today = new Date().toISOString().split('T')[0];
  const totalUsers = db.prepare('SELECT COUNT(*) as n FROM users WHERE company_id=? AND is_active=1').get(req.user!.company_id) as any;
  const clockedIn = db.prepare("SELECT COUNT(DISTINCT user_id) as n FROM time_entries WHERE company_id=? AND date(clock_in)=? AND status='active'").get(req.user!.company_id, today) as any;
  const pending = db.prepare("SELECT COUNT(*) as n FROM time_entries WHERE company_id=? AND status='pending'").get(req.user!.company_id) as any;
  const monthHours = db.prepare(`
    SELECT ROUND(SUM((julianday(COALESCE(clock_out,datetime('now')))-julianday(clock_in))*1440-total_break_minutes)/60.0,1) as h
    FROM time_entries WHERE company_id=? AND strftime('%Y-%m',clock_in)=strftime('%Y-%m','now') AND status IN ('approved','pending')
  `).get(req.user!.company_id) as any;
  res.json({
    total_users: totalUsers.n,
    clocked_in_today: clockedIn.n,
    pending_approvals: pending.n,
    month_hours: monthHours.h ?? 0,
  });
});

// Projects CRUD
router.get('/projects', (req: Request, res: Response) => {
  const db = getDb();
  res.json(db.prepare('SELECT * FROM projects WHERE company_id=? ORDER BY name').all(req.user!.company_id));
});

router.post('/projects', (req: Request, res: Response) => {
  const { name, color } = req.body;
  if (!name) { res.status(400).json({ error: 'name required' }); return; }
  const db = getDb();
  const p = db.prepare('INSERT INTO projects (company_id, name, color) VALUES (?,?,?) RETURNING *')
    .get(req.user!.company_id, name, color ?? '#3B82F6');
  res.status(201).json(p);
});

router.delete('/projects/:id', (req: Request, res: Response) => {
  const db = getDb();
  db.prepare('DELETE FROM projects WHERE id=? AND company_id=?').run(Number(req.params.id), req.user!.company_id);
  res.json({ success: true });
});

export default router;
