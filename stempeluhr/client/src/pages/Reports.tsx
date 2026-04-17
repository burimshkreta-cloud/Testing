import { useState, useEffect, useCallback } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import api from '../lib/api';
import { monthRange } from '../lib/utils';

interface SummaryRow { user_id: number; full_name: string; department: string | null; work_date: string; net_hours: number; break_hours: number; gross_hours: number; }
interface OvertimeRow { user_id: number; full_name: string; work_date: string; net_hours: number; overtime_hours: number; undertime_hours: number; }
interface ProjectRow { project: string; total_hours: number; entries: number; }

const COLORS = ['#3B82F6','#10B981','#F59E0B','#EF4444','#8B5CF6','#EC4899'];

export default function Reports() {
  const r = monthRange();
  const [from, setFrom] = useState(r.from);
  const [to, setTo] = useState(r.to);
  const [summary, setSummary] = useState<SummaryRow[]>([]);
  const [overtime, setOvertime] = useState<OvertimeRow[]>([]);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'summary' | 'overtime' | 'projects'>('summary');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, o, p] = await Promise.all([
        api.get<SummaryRow[]>('/reports/summary', { params: { from, to } }),
        api.get<OvertimeRow[]>('/reports/overtime', { params: { from, to } }),
        api.get<ProjectRow[]>('/reports/projects', { params: { from, to } }),
      ]);
      setSummary(s.data);
      setOvertime(o.data);
      setProjects(p.data);
    } catch {} finally { setLoading(false); }
  }, [from, to]);

  useEffect(() => { load(); }, [load]);

  const exportCsv = () => {
    window.open(`/api/reports/export/csv?from=${from}&to=${to}`);
  };

  // Aggregate summary by date for chart
  const chartData = Object.values(
    summary.reduce((acc: Record<string, any>, r) => {
      if (!acc[r.work_date]) acc[r.work_date] = { date: r.work_date.slice(5), hours: 0 };
      acc[r.work_date].hours += r.net_hours;
      return acc;
    }, {})
  ).slice(-14);

  const totalNet = summary.reduce((s, r) => s + r.net_hours, 0);
  const totalOvertime = overtime.reduce((s, r) => s + r.overtime_hours, 0);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Berichte</h1>
          <p className="text-gray-500 text-sm">Auswertungen und Analysen</p>
        </div>
        <button className="btn-secondary" onClick={exportCsv}>
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
          CSV Export
        </button>
      </div>

      {/* Filter */}
      <div className="card p-4 flex flex-wrap items-end gap-4">
        <div><label className="label">Von</label><input className="input w-40" type="date" value={from} onChange={e => setFrom(e.target.value)} /></div>
        <div><label className="label">Bis</label><input className="input w-40" type="date" value={to} onChange={e => setTo(e.target.value)} /></div>
        <button className="btn-primary" onClick={load}>Auswerten</button>
        <div className="ml-auto flex gap-6 text-center">
          <div><p className="text-xs text-gray-500">Netto-Stunden</p><p className="text-xl font-bold text-gray-900">{totalNet.toFixed(1)} h</p></div>
          <div><p className="text-xs text-gray-500">Überstunden</p><p className="text-xl font-bold text-amber-600">{totalOvertime.toFixed(1)} h</p></div>
        </div>
      </div>

      {/* Chart */}
      {chartData.length > 0 && (
        <div className="card p-5">
          <h3 className="font-semibold text-gray-900 mb-4">Arbeitsstunden pro Tag</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} unit="h" />
              <Tooltip formatter={(v: any) => [`${v} h`, 'Stunden']} labelFormatter={l => `Datum: ${l}`} />
              <Bar dataKey="hours" fill="#3B82F6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200">
        {([['summary', 'Übersicht'], ['overtime', 'Überstunden'], ['projects', 'Projekte']] as const).map(([key, label]) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors ${tab === key ? 'border-blue-600 text-blue-600' : 'border-transparent text-gray-500 hover:text-gray-700'}`}>
            {label}
          </button>
        ))}
      </div>

      {loading && <div className="text-center py-8"><div className="animate-spin rounded-full h-8 w-8 border-4 border-blue-600 border-t-transparent mx-auto" /></div>}

      {!loading && tab === 'summary' && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>{['Name','Abteilung','Datum','Netto','Pause','Brutto'].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {summary.map((r, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{r.full_name}</td>
                  <td className="px-4 py-3 text-gray-500">{r.department ?? '—'}</td>
                  <td className="px-4 py-3 text-gray-600">{r.work_date}</td>
                  <td className="px-4 py-3 font-semibold">{r.net_hours.toFixed(2)} h</td>
                  <td className="px-4 py-3 text-gray-500">{r.break_hours.toFixed(2)} h</td>
                  <td className="px-4 py-3 text-gray-500">{r.gross_hours.toFixed(2)} h</td>
                </tr>
              ))}
              {summary.length === 0 && <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-400">Keine Daten</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'overtime' && (
        <div className="card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>{['Name','Datum','Ist-Stunden','Überstunden','Minderstunden'].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {overtime.map((r, i) => (
                <tr key={i} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{r.full_name}</td>
                  <td className="px-4 py-3 text-gray-600">{r.work_date}</td>
                  <td className="px-4 py-3 font-semibold">{r.net_hours.toFixed(2)} h</td>
                  <td className="px-4 py-3"><span className={r.overtime_hours > 0 ? 'text-amber-600 font-semibold' : 'text-gray-400'}>+{r.overtime_hours.toFixed(2)} h</span></td>
                  <td className="px-4 py-3"><span className={r.undertime_hours > 0 ? 'text-red-500 font-semibold' : 'text-gray-400'}>-{r.undertime_hours.toFixed(2)} h</span></td>
                </tr>
              ))}
              {overtime.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-400">Keine Daten</td></tr>}
            </tbody>
          </table>
        </div>
      )}

      {!loading && tab === 'projects' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>{['Projekt','Stunden','Buchungen'].map(h => <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">{h}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {projects.map((p, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900 flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                      {p.project}
                    </td>
                    <td className="px-4 py-3 font-semibold">{p.total_hours.toFixed(1)} h</td>
                    <td className="px-4 py-3 text-gray-500">{p.entries}</td>
                  </tr>
                ))}
                {projects.length === 0 && <tr><td colSpan={3} className="px-4 py-8 text-center text-gray-400">Keine Daten</td></tr>}
              </tbody>
            </table>
          </div>
          {projects.length > 0 && (
            <div className="card p-5">
              <h3 className="font-semibold text-gray-900 mb-4">Verteilung</h3>
              <ResponsiveContainer width="100%" height={250}>
                <PieChart>
                  <Pie data={projects} dataKey="total_hours" nameKey="project" cx="50%" cy="50%" outerRadius={90} label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}>
                    {projects.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Pie>
                  <Tooltip formatter={(v: any) => [`${Number(v).toFixed(1)} h`]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
