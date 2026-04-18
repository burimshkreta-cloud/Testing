import bcrypt from 'bcryptjs';
import getDb from './database';

async function seed() {
  const db = getDb();
  console.log('Seeding database...');

  const existing = db.prepare("SELECT id FROM companies WHERE subdomain='demo'").get();
  if (existing) { console.log('Demo data already exists.'); return; }

  const hash = await bcrypt.hash('demo1234', 12);
  const company = db.prepare(
    "INSERT INTO companies (name, subdomain, work_hours_per_day, work_days_per_week) VALUES ('Demo GmbH','demo',8,5) RETURNING *"
  ).get() as any;

  const adminUser = db.prepare(`
    INSERT INTO users (company_id, email, password_hash, first_name, last_name, role)
    VALUES (?,?,?,?,?,'admin') RETURNING *
  `).get(company.id, 'admin@demo.de', hash, 'Max', 'Admin') as any;

  const managerHash = await bcrypt.hash('manager123', 12);
  const manager = db.prepare(`
    INSERT INTO users (company_id, email, password_hash, first_name, last_name, role, department)
    VALUES (?,?,?,?,?,'manager','Engineering') RETURNING *
  `).get(company.id, 'manager@demo.de', managerHash, 'Anna', 'Manager') as any;

  const empHash = await bcrypt.hash('emp123', 12);
  const emp1 = db.prepare(`
    INSERT INTO users (company_id, email, password_hash, first_name, last_name, role, department, position, hourly_rate)
    VALUES (?,?,?,?,?,'employee','Engineering','Software Engineer',75) RETURNING *
  `).get(company.id, 'peter@demo.de', empHash, 'Peter', 'Müller') as any;

  db.prepare(`INSERT INTO users (company_id, email, password_hash, first_name, last_name, role, department, position) VALUES (?,?,?,?,?,'employee','Marketing','Designer')`)
    .run(company.id, 'lisa@demo.de', empHash, 'Lisa', 'Schmidt');

  // Create some past time entries
  const days = 14;
  const now = new Date();
  for (let i = days; i >= 1; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    const dateStr = d.toISOString().split('T')[0];
    for (const uid of [emp1.id, manager.id]) {
      const start = `${dateStr}T08:${String(Math.floor(Math.random()*15)).padStart(2,'0')}:00`;
      const end = `${dateStr}T${16+Math.floor(Math.random()*2)}:${String(Math.floor(Math.random()*30)).padStart(2,'0')}:00`;
      db.prepare(`
        INSERT INTO time_entries (user_id, company_id, clock_in, clock_out, total_break_minutes, status, project)
        VALUES (?,?,?,?,?,'approved',?)
      `).run(uid, company.id, start, end, 30, ['Website Relaunch','Backend API','Marketing Q2',null][Math.floor(Math.random()*4)]);
    }
  }

  db.prepare("INSERT INTO projects (company_id, name, color) VALUES (?,?,?)").run(company.id, 'Website Relaunch', '#3B82F6');
  db.prepare("INSERT INTO projects (company_id, name, color) VALUES (?,?,?)").run(company.id, 'Backend API', '#10B981');
  db.prepare("INSERT INTO projects (company_id, name, color) VALUES (?,?,?)").run(company.id, 'Marketing Q2', '#F59E0B');

  console.log('✓ Demo company: Demo GmbH (subdomain: demo)');
  console.log('✓ Admin: admin@demo.de / demo1234');
  console.log('✓ Manager: manager@demo.de / manager123');
  console.log('✓ Employee: peter@demo.de / emp123');
  console.log('✓ Employee: lisa@demo.de / emp123');
  process.exit(0);
}

seed().catch(e => { console.error(e); process.exit(1); });
