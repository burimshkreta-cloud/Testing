import { useState, useEffect, useCallback } from 'react';
import api from '../lib/api';
import { TimeEntry } from '../types';
import { formatDate, formatTime, formatDuration, calcNetMinutes, statusLabel, statusClass, monthRange } from '../lib/utils';
import Modal from '../components/Modal';

export default function Timesheet() {
  const [entries, setEntries] = useState<TimeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const range = monthRange();
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  const [editEntry, setEditEntry] = useState<TimeEntry | null>(null);
  const [editForm, setEditForm] = useState({ clock_in: '', clock_out: '', notes: '', project: '', total_break_minutes: 0 });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<TimeEntry[]>('/time/entries', { params: { from, to } });
      setEntries(data);
    } catch {} finally { setLoading(false); }
  }, [from, to]);

  useEffect(() => { load(); }, [load]);

  const openEdit = (e: TimeEntry) => {
    setEditEntry(e);
    setEditForm({
      clock_in: e.clock_in.replace(' ', 'T').slice(0, 16),
      clock_out: e.clock_out ? e.clock_out.replace(' ', 'T').slice(0, 16) : '',
      notes: e.notes ?? '',
      project: e.project ?? '',
      total_break_minutes: e.total_break_minutes,
    });
  };

  const saveEdit = async () => {
    if (!editEntry) return;
    setSaving(true);
    try {
      await api.put(`/time/entries/${editEntry.id}`, {
        clock_in: editForm.clock_in.replace('T', ' ') + ':00',
        clock_out: editForm.clock_out ? editForm.clock_out.replace('T', ' ') + ':00' : undefined,
        notes: editForm.notes || null,
        project: editForm.project || null,
        total_break_minutes: Number(editForm.total_break_minutes),
      });
      setEditEntry(null);
      await load();
    } catch (e: any) {
      alert(e.response?.data?.error ?? 'Fehler');
    } finally { setSaving(false); }
  };

  const totalHours = entries.reduce((s, e) => {
    if (!e.clock_out) return s;
    return s + calcNetMinutes(e.clock_in, e.clock_out, e.total_break_minutes) / 60;
  }, 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Zeiterfassung</h1>
          <p className="text-gray-500 text-sm">Ihre Arbeitszeiten im Überblick</p>
        </div>
      </div>

      {/* Filter bar */}
      <div className="card p-4 flex flex-wrap items-end gap-4">
        <div>
          <label className="label">Von</label>
          <input className="input w-40" type="date" value={from} onChange={e => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label">Bis</label>
          <input className="input w-40" type="date" value={to} onChange={e => setTo(e.target.value)} />
        </div>
        <button className="btn-primary" onClick={load}>Anzeigen</button>

        <div className="ml-auto flex items-center gap-3">
          <div className="text-right">
            <p className="text-xs text-gray-500">Gesamt netto</p>
            <p className="text-lg font-bold text-gray-900">{totalHours.toFixed(1)} h</p>
          </div>
          <div className="text-right">
            <p className="text-xs text-gray-500">Einträge</p>
            <p className="text-lg font-bold text-gray-900">{entries.length}</p>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {loading ? (
          <div className="p-8 text-center"><div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-600 border-t-transparent mx-auto" /></div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
            <p>Keine Buchungen im gewählten Zeitraum</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {['Datum', 'Beginn', 'Ende', 'Pause', 'Netto', 'Projekt', 'Notiz', 'Status', ''].map(h => (
                  <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {entries.map(e => (
                <tr key={e.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-4 py-3 font-medium text-gray-900">{formatDate(e.clock_in)}</td>
                  <td className="px-4 py-3 text-gray-600">{formatTime(e.clock_in)}</td>
                  <td className="px-4 py-3 text-gray-600">{e.clock_out ? formatTime(e.clock_out) : <span className="badge-green badge">läuft</span>}</td>
                  <td className="px-4 py-3 text-gray-500">{e.total_break_minutes} min</td>
                  <td className="px-4 py-3 font-semibold text-gray-900">
                    {e.clock_out ? formatDuration(calcNetMinutes(e.clock_in, e.clock_out, e.total_break_minutes)) : '—'}
                  </td>
                  <td className="px-4 py-3 text-gray-500">{e.project ?? <span className="text-gray-300">—</span>}</td>
                  <td className="px-4 py-3 text-gray-400 max-w-xs truncate">{e.notes ?? '—'}</td>
                  <td className="px-4 py-3"><span className={statusClass(e.status)}>{statusLabel(e.status)}</span></td>
                  <td className="px-4 py-3">
                    {e.status === 'pending' && (
                      <button onClick={() => openEdit(e)} className="text-blue-600 hover:underline text-xs font-medium">Bearbeiten</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Edit modal */}
      <Modal open={!!editEntry} onClose={() => setEditEntry(null)} title="Buchung bearbeiten">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Arbeitsbeginn</label>
              <input className="input" type="datetime-local" value={editForm.clock_in} onChange={e => setEditForm(f => ({ ...f, clock_in: e.target.value }))} />
            </div>
            <div>
              <label className="label">Arbeitsende</label>
              <input className="input" type="datetime-local" value={editForm.clock_out} onChange={e => setEditForm(f => ({ ...f, clock_out: e.target.value }))} />
            </div>
          </div>
          <div>
            <label className="label">Pause (Minuten)</label>
            <input className="input" type="number" min={0} value={editForm.total_break_minutes} onChange={e => setEditForm(f => ({ ...f, total_break_minutes: Number(e.target.value) }))} />
          </div>
          <div>
            <label className="label">Projekt</label>
            <input className="input" value={editForm.project} onChange={e => setEditForm(f => ({ ...f, project: e.target.value }))} placeholder="Projektname" />
          </div>
          <div>
            <label className="label">Notiz</label>
            <textarea className="input" rows={3} value={editForm.notes} onChange={e => setEditForm(f => ({ ...f, notes: e.target.value }))} placeholder="Optionale Notiz..." />
          </div>
          <div className="flex gap-3 justify-end pt-2">
            <button className="btn-secondary" onClick={() => setEditEntry(null)}>Abbrechen</button>
            <button className="btn-primary" onClick={saveEdit} disabled={saving}>{saving ? 'Speichern...' : 'Speichern'}</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
