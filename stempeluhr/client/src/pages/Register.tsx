import { useState, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../lib/api';

export default function Register() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ company_name: '', subdomain: '', first_name: '', last_name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const update = (field: string, value: string) => setForm(f => ({ ...f, [field]: value }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.password.length < 8) { setError('Passwort muss mindestens 8 Zeichen haben'); return; }
    setLoading(true);
    try {
      const { data } = await api.post('/auth/register-company', form);
      localStorage.setItem('token', data.token);
      window.location.href = '/app';
    } catch (err: any) {
      setError(err.response?.data?.error ?? 'Registrierung fehlgeschlagen');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-950 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-lg">
        <div className="text-center mb-8">
          <div className="inline-flex w-16 h-16 bg-blue-600 rounded-2xl items-center justify-center mb-4 shadow-lg">
            <svg className="w-9 h-9 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white">StempelUhr</h1>
          <p className="text-blue-300 mt-1 text-sm">Unternehmen registrieren</p>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8">
          <h2 className="text-xl font-bold text-gray-900 mb-6">Kostenfrei starten</h2>
          {error && <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="label">Vorname</label>
                <input className="input" value={form.first_name} onChange={e => update('first_name', e.target.value)} required placeholder="Max" />
              </div>
              <div>
                <label className="label">Nachname</label>
                <input className="input" value={form.last_name} onChange={e => update('last_name', e.target.value)} required placeholder="Mustermann" />
              </div>
            </div>
            <div>
              <label className="label">E-Mail-Adresse (Admin)</label>
              <input className="input" type="email" value={form.email} onChange={e => update('email', e.target.value)} required placeholder="admin@meinefirma.de" />
            </div>
            <div>
              <label className="label">Passwort</label>
              <input className="input" type="password" value={form.password} onChange={e => update('password', e.target.value)} required placeholder="Mindestens 8 Zeichen" />
            </div>
            <div className="border-t pt-4 mt-2">
              <label className="label">Firmenname</label>
              <input className="input" value={form.company_name} onChange={e => update('company_name', e.target.value)} required placeholder="Meine Firma GmbH" />
            </div>
            <div>
              <label className="label">Subdomain</label>
              <div className="flex">
                <input className="input rounded-r-none border-r-0" value={form.subdomain} onChange={e => update('subdomain', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))} required placeholder="meinefirma" pattern="[a-z0-9-]+" />
                <span className="flex items-center px-3 bg-gray-100 border border-l-0 border-gray-300 rounded-r-lg text-sm text-gray-500 whitespace-nowrap">.stempeluhr.app</span>
              </div>
            </div>
            <button type="submit" className="btn-primary w-full py-3 text-base mt-2" disabled={loading}>
              {loading ? 'Wird registriert...' : 'Unternehmen registrieren'}
            </button>
          </form>
          <p className="text-center text-sm text-gray-500 mt-6">
            Bereits registriert?{' '}
            <Link to="/login" className="text-blue-600 hover:underline font-medium">Anmelden</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
