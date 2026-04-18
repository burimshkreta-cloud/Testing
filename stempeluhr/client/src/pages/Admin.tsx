import { useState, useEffect, useCallback, FormEvent } from 'react';
import api from '../lib/api';
import { User, Company } from '../types';
import Modal from '../components/Modal';

export default function Admin() {
  const [users, setUsers] = useState<User[]>([]);
  const [company, setCompany] = useState<Company | null>(null);
  const [tab, setTab] = useState<'users' | 'settings' | 'projects'>('users');
  const [showAddUser, setShowAddUser] = useState(false);
  const [editUser, setEditUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<{ id: number; name: string; color: string }[]>([]);
  const [newProject, setNewProject] = useState({ name: '', color: '#3B82F6' });

  const [userForm, setUserForm] = useState({ email: '', password: '', first_name: '', last_name: '', role: 'employee', department: '', position: '', hourly_rate: '' });
  const [companyForm, setCompanyForm] = useState({ name: '', work_hours_per_day: 8, work_days_per_week: 5, overtime_threshold: 8, timezone: 'Europe/Berlin' });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const [u, c, p] = await Promise.all([
        api.get<User[]>('/users'),
        api.get<Company>('/admin/company'),
        api.get<any[]>('/admin/projects'),
      ]);
      setUsers(u.data);
      setCompany(c.data);
      setCompanyForm({ name: c.data.name, work_hours_per_day: c.data.work_hours_per_day, work_days_per_week: c.data.work_days_per_week, overtime_threshold: c.data.overtime_threshold, timezone: c.data.timezone });
      setProjects(p.data);
    } catch {}
  }, []);

  useEffect(() => { load(); }, [load]);

  const addUser = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/users', { ...userForm, hourly_rate: userForm.hourly_rate ? Number(userForm.hourly_rate) : null });
      setShowAddUser(false);
      setUserForm({ email: '', password: '', first_name: '', last_name: '', role: 'employee', department: '', position: '', hourly_rate: '' });
      await load();
    } catch (err: any) { alert(err.response?.data?.error ?? 'Fehler'); }
    finally { setSaving(false); }
  };

  const updateUser = async (e: FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setSaving(true);
    try {
      await api.put(`/users/${editUser.id}`, { ...userForm, hourly_rate: userForm.hourly_rate ? Number(userForm.hourly_rate) : null });
      setEditUser(null);
      await load();
    } catch (err: any) { alert(err.response?.data?.error ?? 'Fehler'); }
    finally { setSaving(false); }
  };

  const deactivateUser = async (id: number) => {
    if (!confirm('Mitarbeiter deaktivieren?')) return;
    try { await api.delete(`/users/${id}`); await load(); }
    catch (err: any) { alert(err.response?.data?.error ?? 'Fehler'); }
  };

  const saveCompany = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try { await api.put('/admin/company', companyForm); await load(); alert('Einstellungen gespeichert'); }
    catch { alert('Fehler beim Speichern'); }
    finally { setSaving(false); }
  };

  const addProject = async () => {
    if (!newProject.name) return;
    try {
      await api.post('/admin/projects', newProject);
      setNewProject({ name: '', color: '#3B82F6' });
      await load();
    } catch {}
  };

  const deleteProject = async (id: number) => {
    if (!confirm('Projekt löschen?')) return;
    try { await api.delete(`/admin/projects/${id}`); await load(); } catch {}
  };

  const openEditUser = (u: User) => {
    setEditUser(u);
    setUserForm({ email: u.email, password: '', first_name: u.first_name, last_name: u.last_name, role: u.role, department: u.department ?? '', position: u.position ?? '', hourly_rate: u.hourly_rate ? String(u.hourly_rate) : '' });
  };

  const UF = ({ field, label, type = 'text', options }: { field: string; label: string; type?: string; options?: string[] }) => (
    <div>
      <label className="label">{label}</label>
      {options ? (
        <select className="input" value={(userForm as any)[field]} onChange={e => setUserForm(f => ({ ...f, [field]: e.target.value }))}>
          {options.map(o => <option key={o} value={o}>{o === 'admin' ? 'Administrator' : o === 'manager' ? 'Manager' : 'Mitarbeiter'}</option>)}
        </select>
      ) : (
        <input className="input" type={type} value={(userForm as any)[field]} onChange={e => setUserForm(f => ({ ...f, [field]: e.target.value }))} />
      )}
    </div>
  );

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Verwaltung</h1>
        <p className="text-gray-500 text-sm">{company?.name}</p>
      </div>

      <div className="flex gap-1 border-b border-gray-200">
        {([['users', `Mitarbeiter (${users.length})`], ['settings', 'Einstellungen'], ['projects', 'Projekte']] as const).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === key ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <>
          <div className="flex justify-end">
            <button className="btn-primary" onClick={() => setShowAddUser(true)}>+ Mitarbeiter hinzufügen</button>
          </div>
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>{['Name','E-Mail','Rolle','Abteilung','Position','Std.-Satz','Status','Aktionen'].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {users.map(u => (
                  <tr key={u.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{u.first_name} {u.last_name}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs">{u.email}</td>
                    <td className="px-4 py-3"><span className={`badge ${u.role === 'admin' ? 'badge-blue' : u.role === 'manager' ? 'badge-green' : 'badge-gray'}`}>{u.role === 'admin' ? 'Admin' : u.role === 'manager' ? 'Manager' : 'Mitarbeiter'}</span></td>
                    <td className="px-4 py-3 text-gray-500">{u.department ?? '—'}</td>
                    <td className="px-4 py-3 text-gray-500">{u.position ?? '—'}</td>
                    <td className="px-4 py-3 text-gray-500">{u.hourly_rate ? `${u.hourly_rate} €/h` : '—'}</td>
                    <td className="px-4 py-3"><span className={u.is_active ? 'badge-green badge' : 'badge-red badge'}>{u.is_active ? 'Aktiv' : 'Inaktiv'}</span></td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button className="text-blue-600 hover:underline text-xs" onClick={() => openEditUser(u)}>Bearbeiten</button>
                        {u.is_active && <button className="text-red-500 hover:underline text-xs" onClick={() => deactivateUser(u.id)}>Deaktivieren</button>}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'settings' && company && (
        <div className="card p-6 max-w-lg">
          <h3 className="font-semibold text-gray-900 mb-4">Unternehmenseinstellungen</h3>
          <form onSubmit={saveCompany} className="space-y-4">
            <div><label className="label">Firmenname</label><input className="input" value={companyForm.name} onChange={e => setCompanyForm(f => ({ ...f, name: e.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-4">
              <div><label className="label">Stunden/Tag (Soll)</label><input className="input" type="number" step="0.5" value={companyForm.work_hours_per_day} onChange={e => setCompanyForm(f => ({ ...f, work_hours_per_day: Number(e.target.value) }))} /></div>
              <div><label className="label">Arbeitstage/Woche</label><input className="input" type="number" min={1} max={7} value={companyForm.work_days_per_week} onChange={e => setCompanyForm(f => ({ ...f, work_days_per_week: Number(e.target.value) }))} /></div>
            </div>
            <div><label className="label">Überstunden-Schwelle (h/Tag)</label><input className="input" type="number" step="0.5" value={companyForm.overtime_threshold} onChange={e => setCompanyForm(f => ({ ...f, overtime_threshold: Number(e.target.value) }))} /></div>
            <div><label className="label">Zeitzone</label>
              <select className="input" value={companyForm.timezone} onChange={e => setCompanyForm(f => ({ ...f, timezone: e.target.value }))}>
                {['Europe/Berlin','Europe/Vienna','Europe/Zurich','Europe/London','America/New_York','America/Los_Angeles'].map(tz => <option key={tz}>{tz}</option>)}
              </select>
            </div>
            <button className="btn-primary" type="submit" disabled={saving}>{saving ? 'Speichern...' : 'Einstellungen speichern'}</button>
          </form>
        </div>
      )}

      {tab === 'projects' && (
        <div className="max-w-lg space-y-4">
          <div className="card p-4 flex items-end gap-3">
            <div className="flex-1"><label className="label">Projektname</label><input className="input" value={newProject.name} onChange={e => setNewProject(f => ({ ...f, name: e.target.value }))} placeholder="Neues Projekt" /></div>
            <div><label className="label">Farbe</label><input type="color" className="h-9 w-14 rounded border border-gray-300 cursor-pointer" value={newProject.color} onChange={e => setNewProject(f => ({ ...f, color: e.target.value }))} /></div>
            <button className="btn-primary" onClick={addProject}>Hinzufügen</button>
          </div>
          <div className="card divide-y divide-gray-50">
            {projects.map(p => (
              <div key={p.id} className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="w-4 h-4 rounded-full" style={{ backgroundColor: p.color }} />
                  <span className="text-sm font-medium text-gray-900">{p.name}</span>
                </div>
                <button className="text-red-500 hover:underline text-xs" onClick={() => deleteProject(p.id)}>Löschen</button>
              </div>
            ))}
            {projects.length === 0 && <div className="px-4 py-6 text-center text-gray-400 text-sm">Noch keine Projekte</div>}
          </div>
        </div>
      )}

      {/* Add user modal */}
      <Modal open={showAddUser} onClose={() => setShowAddUser(false)} title="Mitarbeiter hinzufügen">
        <form onSubmit={addUser} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <UF field="first_name" label="Vorname" />
            <UF field="last_name" label="Nachname" />
          </div>
          <UF field="email" label="E-Mail" type="email" />
          <UF field="password" label="Passwort" type="password" />
          <UF field="role" label="Rolle" options={['employee', 'manager', 'admin']} />
          <div className="grid grid-cols-2 gap-3">
            <UF field="department" label="Abteilung" />
            <UF field="position" label="Position" />
          </div>
          <UF field="hourly_rate" label="Stundensatz (€)" type="number" />
          <div className="flex gap-3 justify-end pt-2">
            <button type="button" className="btn-secondary" onClick={() => setShowAddUser(false)}>Abbrechen</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Erstellen...' : 'Erstellen'}</button>
          </div>
        </form>
      </Modal>

      {/* Edit user modal */}
      <Modal open={!!editUser} onClose={() => setEditUser(null)} title="Mitarbeiter bearbeiten">
        <form onSubmit={updateUser} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <UF field="first_name" label="Vorname" />
            <UF field="last_name" label="Nachname" />
          </div>
          <UF field="role" label="Rolle" options={['employee', 'manager', 'admin']} />
          <div className="grid grid-cols-2 gap-3">
            <UF field="department" label="Abteilung" />
            <UF field="position" label="Position" />
          </div>
          <UF field="hourly_rate" label="Stundensatz (€)" type="number" />
          <UF field="password" label="Neues Passwort (leer lassen = unverändert)" type="password" />
          <div className="flex gap-3 justify-end pt-2">
            <button type="button" className="btn-secondary" onClick={() => setEditUser(null)}>Abbrechen</button>
            <button type="submit" className="btn-primary" disabled={saving}>{saving ? 'Speichern...' : 'Speichern'}</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
