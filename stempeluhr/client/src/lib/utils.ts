import { format, formatDistanceStrict, parseISO, differenceInMinutes } from 'date-fns';
import { de } from 'date-fns/locale';

export function formatTime(iso: string): string {
  try { return format(parseISO(iso), 'HH:mm'); } catch { return '--:--'; }
}

export function formatDate(iso: string): string {
  try { return format(parseISO(iso), 'dd.MM.yyyy'); } catch { return '—'; }
}

export function formatDateTime(iso: string): string {
  try { return format(parseISO(iso), 'dd.MM.yyyy HH:mm'); } catch { return '—'; }
}

export function formatDuration(minutes: number): string {
  if (isNaN(minutes) || minutes < 0) return '0:00 h';
  const h = Math.floor(minutes / 60);
  const m = Math.floor(minutes % 60);
  return `${h}:${String(m).padStart(2, '0')} h`;
}

export function formatHours(hours: number): string {
  if (isNaN(hours) || hours == null) return '0:00 h';
  return formatDuration(hours * 60);
}

export function calcNetMinutes(clockIn: string, clockOut: string | null, breakMins: number): number {
  if (!clockOut) {
    const now = new Date();
    return Math.max(0, differenceInMinutes(now, parseISO(clockIn)) - breakMins);
  }
  return Math.max(0, differenceInMinutes(parseISO(clockOut), parseISO(clockIn)) - breakMins);
}

export function statusLabel(status: string): string {
  const map: Record<string, string> = { active: 'Aktiv', pending: 'Ausstehend', approved: 'Genehmigt', rejected: 'Abgelehnt' };
  return map[status] ?? status;
}

export function statusClass(status: string): string {
  const map: Record<string, string> = { active: 'badge-green', pending: 'badge-yellow', approved: 'badge-blue', rejected: 'badge-red' };
  return map[status] ?? 'badge-gray';
}

export function todayISO(): string {
  return new Date().toISOString().split('T')[0];
}

export function weekRange(): { from: string; to: string } {
  const now = new Date();
  const day = now.getDay() || 7;
  const mon = new Date(now); mon.setDate(now.getDate() - day + 1);
  const sun = new Date(mon); sun.setDate(mon.getDate() + 6);
  return { from: mon.toISOString().split('T')[0], to: sun.toISOString().split('T')[0] };
}

export function monthRange(): { from: string; to: string } {
  const now = new Date();
  const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const to = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString().split('T')[0];
  return { from, to };
}
