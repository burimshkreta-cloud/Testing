import { Router, Request, Response } from 'express';
import getDb from '../database';
import { authenticate } from '../middleware/auth';

const router = Router();
router.use(authenticate);

// Summary report: hours per user per day in a date range
router.get('/summary', (req: Request, res: Response) => {
  const { from, to, user_id } = req.query;
  if (!from || !to) { res.status(400).json({ error: 'from and to required' }); return; }
  const db = getDb();
  const isManager = ['admin', 'manager'].includes(req.user!.role);

  let query = `
    SELECT
      u.id as user_id,
      u.first_name || ' ' || u.last_name as full_name,
      u.department,
      date(te.clock_in) as work_date,
      COUNT(te.id) as entry_count,
      ROUND(SUM((julianday(COALESCE(te.clock_out, datetime('now'))) - julianday(te.clock_in)) * 1440 - te.total_break_minutes) / 60.0, 2) as net_hours,
      ROUND(SUM(te.total_break_minutes) / 60.0, 2) as break_hours,
      ROUND(SUM((julianday(COALESCE(te.clock_out, datetime('now'))) - julianday(te.clock_in)) * 1440) / 60.0, 2) as gross_hours
    FROM time_entries te
    JOIN users u ON u.id = te.user_id
    WHERE te.company_id = ?
      AND date(te.clock_in) >= ?
      AND date(te.clock_in) <= ?
      AND te.status IN ('approved','pending')
  `;
  const params: any[] = [req.user!.company_id, from, to];
  if (!isManager || !user_id) {
    query += ' AND te.user_id = ?'; params.push(req.user!.id);
  } else if (user_id) {
    query += ' AND te.user_id = ?'; params.push(Number(user_id));
  }
  query += ' GROUP BY u.id, date(te.clock_in) ORDER BY work_date DESC, u.last_name';
  const rows = db.prepare(query).all(...params);
  res.json(rows);
});

// CSV export
router.get('/export/csv', (req: Request, res: Response) => {
  const { from, to } = req.query;
  if (!from || !to) { res.status(400).json({ error: 'from and to required' }); return; }
  const db = getDb();
  const isManager = ['admin', 'manager'].includes(req.user!.role);

  let query = `
    SELECT
      u.first_name || ' ' || u.last_name as "Name",
      u.email as "E-Mail",
      u.department as "Abteilung",
      date(te.clock_in) as "Datum",
      time(te.clock_in) as "Arbeitsbeginn",
      time(te.clock_out) as "Arbeitsende",
      te.total_break_minutes as "Pause (Min)",
      ROUND((julianday(COALESCE(te.clock_out, datetime('now'))) - julianday(te.clock_in)) * 1440 - te.total_break_minutes, 0) as "Netto (Min)",
      te.project as "Projekt",
      te.status as "Status",
      te.notes as "Notizen"
    FROM time_entries te
    JOIN users u ON u.id = te.user_id
    WHERE te.company_id=? AND date(te.clock_in)>=? AND date(te.clock_in)<=? AND te.status IN ('approved','pending')
  `;
  const params: any[] = [req.user!.company_id, from, to];
  if (!isManager) { query += ' AND te.user_id=?'; params.push(req.user!.id); }
  query += ' ORDER BY te.clock_in DESC';
  const rows = db.prepare(query).all(...params) as any[];

  if (rows.length === 0) { res.json([]); return; }
  const headers = Object.keys(rows[0]);
  const csv = [
    headers.join(';'),
    ...rows.map(r => headers.map(h => JSON.stringify(r[h] ?? '')).join(';'))
  ].join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="stempeluhr-${from}-${to}.csv"`);
  res.send('\uFEFF' + csv);
});

// Overtime report
router.get('/overtime', (req: Request, res: Response) => {
  const { from, to } = req.query;
  if (!from || !to) { res.status(400).json({ error: 'from and to required' }); return; }
  const db = getDb();
  const isManager = ['admin', 'manager'].includes(req.user!.role);
  const company = db.prepare('SELECT * FROM companies WHERE id=?').get(req.user!.company_id) as any;

  let query = `
    SELECT
      u.id, u.first_name || ' ' || u.last_name as full_name,
      date(te.clock_in) as work_date,
      ROUND(SUM((julianday(COALESCE(te.clock_out, datetime('now'))) - julianday(te.clock_in)) * 1440 - te.total_break_minutes) / 60.0, 2) as net_hours
    FROM time_entries te JOIN users u ON u.id=te.user_id
    WHERE te.company_id=? AND date(te.clock_in)>=? AND date(te.clock_in)<=? AND te.status IN ('approved','pending')
  `;
  const params: any[] = [req.user!.company_id, from, to];
  if (!isManager) { query += ' AND te.user_id=?'; params.push(req.user!.id); }
  query += ' GROUP BY u.id, date(te.clock_in) ORDER BY work_date DESC';
  const rows = db.prepare(query).all(...params) as any[];
  const threshold = company?.overtime_threshold ?? 8;
  const result = rows.map(r => ({
    ...r,
    overtime_hours: Math.max(0, r.net_hours - threshold),
    undertime_hours: Math.max(0, threshold - r.net_hours),
  }));
  res.json(result);
});

// Projects list
router.get('/projects', (req: Request, res: Response) => {
  const { from, to } = req.query;
  const db = getDb();
  let query = `
    SELECT project, COUNT(*) as entries,
      ROUND(SUM((julianday(COALESCE(clock_out, datetime('now'))) - julianday(clock_in)) * 1440 - total_break_minutes) / 60.0, 2) as total_hours
    FROM time_entries
    WHERE company_id=? AND project IS NOT NULL AND status IN ('approved','pending')
  `;
  const params: any[] = [req.user!.company_id];
  if (from) { query += ' AND date(clock_in)>=?'; params.push(from); }
  if (to) { query += ' AND date(clock_in)<=?'; params.push(to); }
  query += ' GROUP BY project ORDER BY total_hours DESC';
  res.json(db.prepare(query).all(...params));
});

export default router;
