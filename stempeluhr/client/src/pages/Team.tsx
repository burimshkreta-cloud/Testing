import { useState, useEffect, useCallback } from 'react';
import api from '../lib/api';
import { User, TimeEntry } from '../types';
import { formatDate, formatTime, formatDuration, calcNetMinutes, statusLabel, statusClass } from '../lib/utils';
import Modal from '../components/Modal';

export default function Team() {
  const [users, setUsers] = useState<User[]>([]);
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [pendingEntries, setPendingEntries] = useState<TimeEntry[]>([]);
  const [selectedUser, setSelectedUser] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'overview' | 'approve'>('overview');
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const today = new Date().toISOString().split('T')[0];
      const weekAgo = new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0];
      const [u, p, e] = await Promise.all([
        api.get<User[]>('/users'),
        api.get<TimeEntry[]>('/time/entries', { params: { status: 'pending' } }),
        selectedUser ? api.get<TimeEntry[]>('/time/entries', { params: { user_id: selectedUser, from: weekAgo, to: today } }) : Promise.resolve({ data: [] }),
      ]);
      setUsers(u.data);
      setPendingEntries(p.data);
      setEntries(e.data);
    } catch {} finally { setLoading(false); }
  }, [selectedUser]);

  useEffect(() => { load(); }, [load]);

  const approve = async (id: number) => {
    setActionLoading(id);
    try { await api.post(`/time/entries/${id}/approve`); await load(); }
    catch (e: any) { alert(e.response?.data?.error ?? 'Fehler'); }
    finally { setActionLoading(null); }
  };

  const reject = async (id: number) => {
    const reason = prompt('Ablehnungsgrund (optional):');
    if (reason === null) return;
    setActionLoading(id);
    try { await api.post(`/time/entries/${id}/reject`, { reason }); await load(); }
    catch (e: any) { alert(e.response?.data?.error ?? 'Fehler'); }
    finally { setActionLoading(null); }
  };

  const byDept = users.reduce((acc: Record<string, User[]>, u) => {
    const d = u.department ?? 'Keine Abteilung';
    if (!acc[d]) acc[d] = [];
    acc[d].push(u);
    return acc;
  }, {});

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Team</h1>
          <p className="text-gray-500 text-sm">{users.length} Mitarbeiter</p>
        </div>
        {pendingEntries.length > 0 && (
          <span className="badge bg-amber-100 text-amber-700 text-sm px-3 py-1">
            {pendingEntries.length} ausstehende Genehmigungen
          </span>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {(['overview', 'approve'] as const).map(t => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === t ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {t === 'overview' ? 'Übersicht' : `Genehmigungen ${pendingEntries.length > 0 ? `(${pendingEntries.length})` : ''}`}
          </button>
        ))}
      </div>

      {loading && <div className="text-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-600 border-t-transparent mx-auto" /></div>}

      {!loading && tab === 'overview' && (
        <div className="space-y-6">
          {Object.entries(byDept).map(([dept, members]) => (
            <div key={dept}>
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">{dept}</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {members.map(u => (
                  <div key={u.id} className="card p-4 flex items-start gap-3">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-blue-700 flex items-center justify-center text-white font-bold flex-shrink-0">
                      {u.first_name[0]}{u.last_name[0]}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-gray-900">{u.first_name} {u.last_name}</p>
                      <p className="text-xs text-gray-500">{u.position ?? 'Keine Position'}</p>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className={`badge ${u.role === 'admin' ? 'badge-blue' : u.role === 'manager' ? 'badge-green' : 'badge-gray'}`}>
                          {u.role === 'admin' ? 'Admin' : u.role === 'manager' ? 'Manager' : 'Mitarbeiter'}
                        </span>
                        {!u.is_active && <span className="badge badge-red">Inaktiv</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {!loading && tab === 'approve' && (
        <div className="card overflow-hidden">
          {pendingEntries.length === 0 ? (
            <div className="p-12 text-center text-gray-400">
              <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
              <p>Keine ausstehenden Genehmigungen</p>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>{['Mitarbeiter','Datum','Beginn','Ende','Netto','Projekt','Notiz','Aktionen'].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {pendingEntries.map(e => (
                  <tr key={e.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{e.first_name} {e.last_name}</td>
                    <td className="px-4 py-3 text-gray-600">{formatDate(e.clock_in)}</td>
                    <td className="px-4 py-3 text-gray-600">{formatTime(e.clock_in)}</td>
                    <td className="px-4 py-3 text-gray-600">{e.clock_out ? formatTime(e.clock_out) : '—'}</td>
                    <td className="px-4 py-3 font-semibold">{e.clock_out ? formatDuration(calcNetMinutes(e.clock_in, e.clock_out, e.total_break_minutes)) : '—'}</td>
                    <td className="px-4 py-3 text-gray-500">{e.project ?? '—'}</td>
                    <td className="px-4 py-3 text-gray-400 max-w-xs truncate">{e.notes ?? '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button className="btn-success text-xs px-2 py-1" onClick={() => approve(e.id)} disabled={actionLoading === e.id}>✓</button>
                        <button className="btn-danger text-xs px-2 py-1" onClick={() => reject(e.id)} disabled={actionLoading === e.id}>✕</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
