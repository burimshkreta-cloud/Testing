import { Router, Request, Response } from 'express';
import getDb from '../database';
import { authenticate, requireRole } from '../middleware/auth';

const router = Router();
router.use(authenticate);

// Clock in
router.post('/clock-in', (req: Request, res: Response) => {
  const db = getDb();
  const active = db.prepare(
    "SELECT id FROM time_entries WHERE user_id=? AND clock_out IS NULL AND status='active'"
  ).get(req.user!.id);
  if (active) { res.status(409).json({ error: 'Already clocked in' }); return; }

  const entry = db.prepare(`
    INSERT INTO time_entries (user_id, company_id, clock_in, status)
    VALUES (?, ?, datetime('now'), 'active') RETURNING *
  `).get(req.user!.id, req.user!.company_id) as any;
  res.status(201).json(entry);
});

// Clock out
router.post('/clock-out', (req: Request, res: Response) => {
  const { notes, project } = req.body;
  const db = getDb();
  const entry = db.prepare(
    "SELECT * FROM time_entries WHERE user_id=? AND clock_out IS NULL AND status='active'"
  ).get(req.user!.id) as any;
  if (!entry) { res.status(404).json({ error: 'No active clock-in found' }); return; }

  // Close any open break
  const openBreak = db.prepare(
    'SELECT * FROM breaks WHERE time_entry_id=? AND end_time IS NULL'
  ).get(entry.id) as any;
  if (openBreak) {
    db.prepare("UPDATE breaks SET end_time=datetime('now') WHERE id=?").run(openBreak.id);
  }

  // Sum break minutes
  const breakSum = db.prepare(
    "SELECT COALESCE(SUM(CAST((julianday(COALESCE(end_time, datetime('now'))) - julianday(start_time)) * 1440 AS INTEGER)),0) as mins FROM breaks WHERE time_entry_id=?"
  ).get(entry.id) as any;

  const updated = db.prepare(`
    UPDATE time_entries SET clock_out=datetime('now'), status='pending', notes=?, project=?, total_break_minutes=?
    WHERE id=? RETURNING *
  `).get(notes ?? null, project ?? null, breakSum.mins, entry.id) as any;
  res.json(updated);
});

// Start break
router.post('/break/start', (req: Request, res: Response) => {
  const db = getDb();
  const entry = db.prepare(
    "SELECT * FROM time_entries WHERE user_id=? AND clock_out IS NULL AND status='active'"
  ).get(req.user!.id) as any;
  if (!entry) { res.status(404).json({ error: 'Not clocked in' }); return; }
  const openBreak = db.prepare('SELECT id FROM breaks WHERE time_entry_id=? AND end_time IS NULL').get(entry.id);
  if (openBreak) { res.status(409).json({ error: 'Break already active' }); return; }
  const brk = db.prepare("INSERT INTO breaks (time_entry_id, start_time) VALUES (?, datetime('now')) RETURNING *").get(entry.id);
  res.status(201).json(brk);
});

// End break
router.post('/break/end', (req: Request, res: Response) => {
  const db = getDb();
  const entry = db.prepare(
    "SELECT * FROM time_entries WHERE user_id=? AND clock_out IS NULL AND status='active'"
  ).get(req.user!.id) as any;
  if (!entry) { res.status(404).json({ error: 'Not clocked in' }); return; }
  const brk = db.prepare('SELECT * FROM breaks WHERE time_entry_id=? AND end_time IS NULL').get(entry.id) as any;
  if (!brk) { res.status(404).json({ error: 'No active break' }); return; }
  const updated = db.prepare("UPDATE breaks SET end_time=datetime('now') WHERE id=? RETURNING *").get(brk.id);
  res.json(updated);
});

// Get current status
router.get('/status', (req: Request, res: Response) => {
  const db = getDb();
  const entry = db.prepare(
    "SELECT * FROM time_entries WHERE user_id=? AND clock_out IS NULL AND status='active'"
  ).get(req.user!.id) as any;
  if (!entry) { res.json({ clocked_in: false }); return; }
  const activeBreak = db.prepare('SELECT * FROM breaks WHERE time_entry_id=? AND end_time IS NULL').get(entry.id);
  res.json({ clocked_in: true, entry, on_break: !!activeBreak, break: activeBreak || null });
});

// List time entries (own, or all for manager/admin)
router.get('/entries', (req: Request, res: Response) => {
  const db = getDb();
  const { from, to, user_id, status } = req.query;
  const isManager = ['admin', 'manager'].includes(req.user!.role);
  const targetUserId = isManager && user_id ? Number(user_id) : req.user!.id;

  let query = `
    SELECT te.*, u.first_name, u.last_name, u.email,
      ROUND((julianday(COALESCE(te.clock_out, datetime('now'))) - julianday(te.clock_in)) * 1440 - te.total_break_minutes, 2) as net_minutes
    FROM time_entries te
    JOIN users u ON u.id = te.user_id
    WHERE te.company_id = ?
  `;
  const params: any[] = [req.user!.company_id];

  if (!isManager || !user_id) {
    query += ' AND te.user_id = ?'; params.push(req.user!.id);
  } else if (user_id) {
    query += ' AND te.user_id = ?'; params.push(Number(user_id));
  }
  if (from) { query += ' AND date(te.clock_in) >= ?'; params.push(from); }
  if (to) { query += ' AND date(te.clock_in) <= ?'; params.push(to); }
  if (status) { query += ' AND te.status = ?'; params.push(status); }

  query += ' ORDER BY te.clock_in DESC LIMIT 500';
  const entries = db.prepare(query).all(...params);
  res.json(entries);
});

// Get single entry with breaks
router.get('/entries/:id', (req: Request, res: Response) => {
  const db = getDb();
  const entry = db.prepare(`
    SELECT te.*, u.first_name, u.last_name
    FROM time_entries te JOIN users u ON u.id = te.user_id
    WHERE te.id=? AND te.company_id=?
  `).get(Number(req.params.id), req.user!.company_id) as any;
  if (!entry) { res.status(404).json({ error: 'Not found' }); return; }
  if (entry.user_id !== req.user!.id && !['admin','manager'].includes(req.user!.role)) {
    res.status(403).json({ error: 'Forbidden' }); return;
  }
  const breaks = db.prepare('SELECT * FROM breaks WHERE time_entry_id=?').all(entry.id);
  res.json({ ...entry, breaks });
});

// Update entry (admin/manager or own pending)
router.put('/entries/:id', (req: Request, res: Response) => {
  const db = getDb();
  const entry = db.prepare('SELECT * FROM time_entries WHERE id=? AND company_id=?')
    .get(Number(req.params.id), req.user!.company_id) as any;
  if (!entry) { res.status(404).json({ error: 'Not found' }); return; }

  const canEdit = ['admin','manager'].includes(req.user!.role) ||
    (entry.user_id === req.user!.id && entry.status === 'pending');
  if (!canEdit) { res.status(403).json({ error: 'Forbidden' }); return; }

  const { clock_in, clock_out, notes, project, total_break_minutes } = req.body;
  const updated = db.prepare(`
    UPDATE time_entries SET
      clock_in = COALESCE(?, clock_in),
      clock_out = COALESCE(?, clock_out),
      notes = COALESCE(?, notes),
      project = COALESCE(?, project),
      total_break_minutes = COALESCE(?, total_break_minutes)
    WHERE id=? RETURNING *
  `).get(clock_in ?? null, clock_out ?? null, notes ?? null, project ?? null,
         total_break_minutes ?? null, entry.id);
  res.json(updated);
});

// Approve / reject entries (manager/admin)
router.post('/entries/:id/approve', authenticate, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const db = getDb();
  const entry = db.prepare('SELECT * FROM time_entries WHERE id=? AND company_id=?')
    .get(Number(req.params.id), req.user!.company_id) as any;
  if (!entry) { res.status(404).json({ error: 'Not found' }); return; }
  const updated = db.prepare(`
    UPDATE time_entries SET status='approved', approved_by=?, approved_at=datetime('now') WHERE id=? RETURNING *
  `).get(req.user!.id, entry.id);
  res.json(updated);
});

router.post('/entries/:id/reject', authenticate, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const { reason } = req.body;
  const db = getDb();
  const entry = db.prepare('SELECT * FROM time_entries WHERE id=? AND company_id=?')
    .get(Number(req.params.id), req.user!.company_id) as any;
  if (!entry) { res.status(404).json({ error: 'Not found' }); return; }
  const updated = db.prepare(`
    UPDATE time_entries SET status='rejected', notes=?, approved_by=?, approved_at=datetime('now') WHERE id=? RETURNING *
  `).get(reason ?? entry.notes, req.user!.id, entry.id);
  res.json(updated);
});

// Daily stats
router.get('/stats/daily', (req: Request, res: Response) => {
  const db = getDb();
  const { date } = req.query;
  const d = (date as string) || new Date().toISOString().split('T')[0];
  const stats = db.prepare(`
    SELECT
      COUNT(*) as entries,
      ROUND(SUM(COALESCE((julianday(COALESCE(clock_out, datetime('now'))) - julianday(clock_in)) * 1440 - total_break_minutes, 0)) / 60.0, 2) as total_hours,
      ROUND(SUM(total_break_minutes) / 60.0, 2) as break_hours
    FROM time_entries
    WHERE user_id=? AND date(clock_in)=? AND status != 'active'
  `).get(req.user!.id, d);
  const week = db.prepare(`
    SELECT
      ROUND(SUM(COALESCE((julianday(COALESCE(clock_out, datetime('now'))) - julianday(clock_in)) * 1440 - total_break_minutes, 0)) / 60.0, 2) as total_hours
    FROM time_entries
    WHERE user_id=? AND strftime('%Y-%W', clock_in) = strftime('%Y-%W', ?) AND status != 'active'
  `).get(req.user!.id, d);
  const month = db.prepare(`
    SELECT
      ROUND(SUM(COALESCE((julianday(COALESCE(clock_out, datetime('now'))) - julianday(clock_in)) * 1440 - total_break_minutes, 0)) / 60.0, 2) as total_hours
    FROM time_entries
    WHERE user_id=? AND strftime('%Y-%m', clock_in) = strftime('%Y-%m', ?) AND status != 'active'
  `).get(req.user!.id, d);
  res.json({ daily: stats, weekly: week, monthly: month });
});

// Manager: team overview
router.get('/team/today', authenticate, requireRole('admin', 'manager'), (req: Request, res: Response) => {
  const db = getDb();
  const today = new Date().toISOString().split('T')[0];
  const team = db.prepare(`
    SELECT u.id, u.first_name, u.last_name, u.department, u.position,
      te.id as entry_id, te.clock_in, te.clock_out, te.status as entry_status,
      b.id as break_id, b.start_time as break_start,
      CASE WHEN te.clock_out IS NULL AND te.status='active' THEN 1 ELSE 0 END as is_clocked_in,
      CASE WHEN b.id IS NOT NULL AND b.end_time IS NULL THEN 1 ELSE 0 END as is_on_break
    FROM users u
    LEFT JOIN time_entries te ON te.user_id = u.id AND date(te.clock_in) = ? AND te.status IN ('active','pending','approved')
    LEFT JOIN breaks b ON b.time_entry_id = te.id AND b.end_time IS NULL
    WHERE u.company_id=? AND u.is_active=1
    ORDER BY u.last_name, u.first_name
  `).all(today, req.user!.company_id);
  res.json(team);
});

export default router;
