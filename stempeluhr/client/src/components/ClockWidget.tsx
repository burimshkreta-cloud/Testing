import { useState, useEffect, useCallback } from 'react';
import api from '../lib/api';
import { ClockStatus } from '../types';
import { formatTime, formatDuration, calcNetMinutes } from '../lib/utils';

interface Props {
  onStatusChange?: () => void;
}

export default function ClockWidget({ onStatusChange }: Props) {
  const [status, setStatus] = useState<ClockStatus>({ clocked_in: false });
  const [loading, setLoading] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [clockTime, setClockTime] = useState('');
  const [note, setNote] = useState('');
  const [project, setProject] = useState('');

  const fetchStatus = useCallback(async () => {
    try {
      const { data } = await api.get<ClockStatus>('/time/status');
      setStatus(data);
    } catch {}
  }, []);

  useEffect(() => { fetchStatus(); }, [fetchStatus]);

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      setClockTime(now.toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      if (status.clocked_in && status.entry) {
        const net = calcNetMinutes(status.entry.clock_in, null, status.entry.total_break_minutes + (status.on_break && status.break ? Math.floor((now.getTime() - new Date(status.break.start_time).getTime()) / 60000) : 0));
        setElapsed(net);
      }
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [status]);

  const clockIn = async () => {
    setLoading(true);
    try {
      await api.post('/time/clock-in');
      await fetchStatus();
      onStatusChange?.();
    } catch (e: any) {
      alert(e.response?.data?.error ?? 'Fehler beim Einstempeln');
    } finally { setLoading(false); }
  };

  const clockOut = async () => {
    setLoading(true);
    try {
      await api.post('/time/clock-out', { notes: note || undefined, project: project || undefined });
      setNote(''); setProject('');
      await fetchStatus();
      onStatusChange?.();
    } catch (e: any) {
      alert(e.response?.data?.error ?? 'Fehler beim Ausstempeln');
    } finally { setLoading(false); }
  };

  const toggleBreak = async () => {
    setLoading(true);
    try {
      if (status.on_break) await api.post('/time/break/end');
      else await api.post('/time/break/start');
      await fetchStatus();
    } catch (e: any) {
      alert(e.response?.data?.error ?? 'Fehler');
    } finally { setLoading(false); }
  };

  const ringColor = status.clocked_in
    ? status.on_break ? 'border-amber-400' : 'border-emerald-400'
    : 'border-gray-300';

  return (
    <div className="card p-6">
      <div className="flex flex-col items-center gap-4">
        {/* Clock face */}
        <div className={`w-40 h-40 rounded-full border-8 ${ringColor} flex flex-col items-center justify-center transition-colors duration-500`}>
          <span className="text-3xl font-bold text-gray-800 tabular-nums">{clockTime.slice(0,5)}</span>
          <span className="text-xs text-gray-400 mt-0.5">{clockTime.slice(6)}</span>
        </div>

        {/* Status label */}
        <div className="text-center">
          {status.clocked_in ? (
            <>
              <p className={`font-semibold ${status.on_break ? 'text-amber-600' : 'text-emerald-600'}`}>
                {status.on_break ? '☕ Pause' : '● Eingestempelt'}
              </p>
              <p className="text-sm text-gray-500">
                seit {formatTime(status.entry!.clock_in)} · {formatDuration(elapsed)} netto
              </p>
            </>
          ) : (
            <p className="text-gray-500 font-medium">Nicht eingestempelt</p>
          )}
        </div>

        {/* Input fields (visible when clocked in, for clock-out) */}
        {status.clocked_in && (
          <div className="w-full space-y-2">
            <input
              className="input text-sm"
              placeholder="Projekt (optional)"
              value={project}
              onChange={e => setProject(e.target.value)}
            />
            <input
              className="input text-sm"
              placeholder="Notiz (optional)"
              value={note}
              onChange={e => setNote(e.target.value)}
            />
          </div>
        )}

        {/* Action buttons */}
        <div className="flex gap-2 w-full">
          {!status.clocked_in ? (
            <button className="btn-success flex-1 py-3 text-base" onClick={clockIn} disabled={loading}>
              ▶ Einstempeln
            </button>
          ) : (
            <>
              <button className="btn-warning flex-1" onClick={toggleBreak} disabled={loading}>
                {status.on_break ? '▶ Weiter' : '⏸ Pause'}
              </button>
              <button className="btn-danger flex-1" onClick={clockOut} disabled={loading}>
                ■ Ausstempeln
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
