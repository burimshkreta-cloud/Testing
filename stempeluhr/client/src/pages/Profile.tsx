import { useState, FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { formatDate } from '../lib/utils';

export default function Profile() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({ first_name: user?.first_name ?? '', last_name: user?.last_name ?? '', position: user?.position ?? '', department: user?.department ?? '', current_password: '', new_password: '', confirm_password: '' });
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  const update = (field: string, value: string) => setForm(f => ({ ...f, [field]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(''); setSuccess('');
    if (form.new_password && form.new_password !== form.confirm_password) {
      setError('Passwörter stimmen nicht überein'); return;
    }
    setSaving(true);
    try {
      await api.put('/auth/me', {
        first_name: form.first_name,
        last_name: form.last_name,
        position: form.position || null,
        department: form.department || null,
        current_password: form.new_password ? form.current_password : undefined,
        new_password: form.new_password || undefined,
      });
      await refreshUser();
      setSuccess('Profil erfolgreich gespeichert');
      setForm(f => ({ ...f, current_password: '', new_password: '', confirm_password: '' }));
    } catch (err: any) {
      setError(err.response?.data?.error ?? 'Fehler beim Speichern');
    } finally { setSaving(false); }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Mein Profil</h1>
        <p className="text-gray-500 text-sm">Persönliche Einstellungen und Passwort</p>
      </div>

      {/* Profile header */}
      <div className="card p-6 flex items-center gap-5">
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white text-2xl font-bold flex-shrink-0">
          {user?.first_name?.[0]}{user?.last_name?.[0]}
        </div>
        <div>
          <h2 className="text-xl font-bold text-gray-900">{user?.first_name} {user?.last_name}</h2>
          <p className="text-gray-500">{user?.email}</p>
          <div className="flex items-center gap-3 mt-2">
            <span className={`badge ${user?.role === 'admin' ? 'badge-blue' : user?.role === 'manager' ? 'badge-green' : 'badge-gray'}`}>
              {user?.role === 'admin' ? 'Administrator' : user?.role === 'manager' ? 'Manager' : 'Mitarbeiter'}
            </span>
            {user?.company_name && <span className="text-xs text-gray-400">{user.company_name}</span>}
            <span className="text-xs text-gray-400">Seit {formatDate(user?.created_at ?? '')}</span>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {success && <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-700">{success}</div>}
        {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>}

        <div className="card p-6 space-y-4">
          <h3 className="font-semibold text-gray-900">Persönliche Daten</h3>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Vorname</label><input className="input" value={form.first_name} onChange={e => update('first_name', e.target.value)} required /></div>
            <div><label className="label">Nachname</label><input className="input" value={form.last_name} onChange={e => update('last_name', e.target.value)} required /></div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Abteilung</label><input className="input" value={form.department} onChange={e => update('department', e.target.value)} placeholder="z.B. Engineering" /></div>
            <div><label className="label">Position</label><input className="input" value={form.position} onChange={e => update('position', e.target.value)} placeholder="z.B. Entwickler" /></div>
          </div>
        </div>

        <div className="card p-6 space-y-4">
          <h3 className="font-semibold text-gray-900">Passwort ändern</h3>
          <div><label className="label">Aktuelles Passwort</label><input className="input" type="password" value={form.current_password} onChange={e => update('current_password', e.target.value)} placeholder="Leer lassen wenn unverändert" /></div>
          <div className="grid grid-cols-2 gap-4">
            <div><label className="label">Neues Passwort</label><input className="input" type="password" value={form.new_password} onChange={e => update('new_password', e.target.value)} placeholder="Mindestens 8 Zeichen" /></div>
            <div><label className="label">Passwort bestätigen</label><input className="input" type="password" value={form.confirm_password} onChange={e => update('confirm_password', e.target.value)} placeholder="Nochmals eingeben" /></div>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" className="btn-primary px-6" disabled={saving}>{saving ? 'Speichern...' : 'Änderungen speichern'}</button>
        </div>
      </form>
    </div>
  );
}
