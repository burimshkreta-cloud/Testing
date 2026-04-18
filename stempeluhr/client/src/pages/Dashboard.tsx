import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import ClockWidget from '../components/ClockWidget';
import StatsCard from '../components/StatsCard';
import api from '../lib/api';
import { DailyStats, TimeEntry, AdminStats, TeamMember } from '../types';
import { formatDate, formatTime, formatHours, statusLabel, statusClass, formatDuration, calcNetMinutes } from '../lib/utils';

export default function Dashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState<DailyStats | null>(null);
  const [recentEntries, setRecentEntries] = useState<TimeEntry[]>([]);
  const [adminStats, setAdminStats] = useState<AdminStats | null>(null);
  const [team, setTeam] = useState<TeamMember[]>([]);

  const isManager = ['admin', 'manager'].includes(user?.role ?? '');

  const loadData = useCallback(async () => {
    try {
      const [s, e] = await Promise.all([
        api.get<DailyStats>('/time/stats/daily'),
        api.get<TimeEntry[]>('/time/entries', { params: { from: new Date(Date.now() - 7 * 86400000).toISOString().split('T')[0] } }),
      ]);
      setStats(s.data);
      setRecentEntries(e.data.slice(0, 5));
    } catch {}

    if (isManager) {
      try {
        const [a, t] = await Promise.all([
          api.get<AdminStats>('/admin/stats'),
          api.get<TeamMember[]>('/time/team/today'),
        ]);
        setAdminStats(a.data);
        setTeam(t.data);
      } catch {}
    }
  }, [isManager]);

  useEffect(() => { loadData(); }, [loadData]);

  const greeting = () => {
    const h = new Date().getHours();
    if (h < 12) return 'Guten Morgen';
    if (h < 17) return 'Guten Tag';
    return 'Guten Abend';
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">{greeting()}, {user?.first_name}!</h1>
        <p className="text-gray-500 text-sm mt-0.5">{new Date().toLocaleDateString('de-DE', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </div>

      {/* Admin stats */}
      {isManager && adminStats && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard title="Mitarbeiter" value={String(adminStats.total_users)} icon={<PeopleIcon />} color="blue" />
          <StatsCard title="Heute anwesend" value={String(adminStats.clocked_in_today)} icon={<CheckIcon />} color="green" />
          <StatsCard title="Offene Genehmigungen" value={String(adminStats.pending_approvals)} icon={<ClockWaitIcon />} color="amber" />
          <StatsCard title="Stunden diesen Monat" value={formatHours(adminStats.month_hours)} icon={<ChartIcon />} color="purple" />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Clock widget */}
        <div className="lg:col-span-1">
          <ClockWidget onStatusChange={loadData} />

          {/* My stats */}
          {stats && (
            <div className="card p-4 mt-4 space-y-3">
              <h3 className="text-sm font-semibold text-gray-700">Meine Zeiten</h3>
              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="bg-blue-50 rounded-lg p-2">
                  <p className="text-xs text-blue-500 font-medium">Heute</p>
                  <p className="text-lg font-bold text-blue-700">{formatHours(stats.daily?.total_hours ?? 0)}</p>
                </div>
                <div className="bg-emerald-50 rounded-lg p-2">
                  <p className="text-xs text-emerald-500 font-medium">Woche</p>
                  <p className="text-lg font-bold text-emerald-700">{formatHours(stats.weekly?.total_hours ?? 0)}</p>
                </div>
                <div className="bg-purple-50 rounded-lg p-2">
                  <p className="text-xs text-purple-500 font-medium">Monat</p>
                  <p className="text-lg font-bold text-purple-700">{formatHours(stats.monthly?.total_hours ?? 0)}</p>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Team overview or recent entries */}
        <div className="lg:col-span-2 space-y-4">
          {isManager && team.length > 0 && (
            <div className="card overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100">
                <h3 className="font-semibold text-gray-900">Team heute</h3>
              </div>
              <div className="divide-y divide-gray-50">
                {team.slice(0, 8).map(m => (
                  <div key={m.id} className="flex items-center justify-between px-5 py-3">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-full bg-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
                        {m.first_name[0]}{m.last_name[0]}
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900">{m.first_name} {m.last_name}</p>
                        <p className="text-xs text-gray-400">{m.department ?? 'Keine Abteilung'}</p>
                      </div>
                    </div>
                    <div className="text-right">
                      {m.is_clocked_in ? (
                        <span className={`badge ${m.is_on_break ? 'badge-yellow' : 'badge-green'}`}>
                          {m.is_on_break ? 'Pause' : `Seit ${formatTime(m.clock_in!)}`}
                        </span>
                      ) : (
                        <span className="badge badge-gray">Abwesend</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Recent entries */}
          <div className="card overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h3 className="font-semibold text-gray-900">Letzte Buchungen</h3>
            </div>
            {recentEntries.length === 0 ? (
              <div className="p-8 text-center text-gray-400">
                <p>Noch keine Buchungen vorhanden</p>
              </div>
            ) : (
              <div className="divide-y divide-gray-50">
                {recentEntries.map(e => (
                  <div key={e.id} className="flex items-center justify-between px-5 py-3">
                    <div>
                      <p className="text-sm font-medium text-gray-900">{formatDate(e.clock_in)}</p>
                      <p className="text-xs text-gray-400">
                        {formatTime(e.clock_in)} → {e.clock_out ? formatTime(e.clock_out) : 'läuft'}
                        {e.project && <span className="ml-2 text-blue-500">· {e.project}</span>}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      {e.clock_out && (
                        <span className="text-sm font-semibold text-gray-700">
                          {formatDuration(calcNetMinutes(e.clock_in, e.clock_out, e.total_break_minutes))}
                        </span>
                      )}
                      <span className={statusClass(e.status)}>{statusLabel(e.status)}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function PeopleIcon() { return <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>; }
function CheckIcon() { return <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>; }
function ClockWaitIcon() { return <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>; }
function ChartIcon() { return <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>; }
