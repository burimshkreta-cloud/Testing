export interface User {
  id: number;
  company_id: number;
  email: string;
  first_name: string;
  last_name: string;
  role: 'admin' | 'manager' | 'employee';
  department: string | null;
  position: string | null;
  hourly_rate: number | null;
  is_active: boolean | number;
  company_name?: string;
  subdomain?: string;
  work_hours_per_day?: number;
  work_days_per_week?: number;
  overtime_threshold?: number;
  timezone?: string;
  created_at: string;
}

export interface TimeEntry {
  id: number;
  user_id: number;
  company_id: number;
  clock_in: string;
  clock_out: string | null;
  total_break_minutes: number;
  notes: string | null;
  project: string | null;
  status: 'active' | 'pending' | 'approved' | 'rejected';
  approved_by: number | null;
  approved_at: string | null;
  net_minutes?: number;
  first_name?: string;
  last_name?: string;
  email?: string;
  created_at: string;
}

export interface Break {
  id: number;
  time_entry_id: number;
  start_time: string;
  end_time: string | null;
}

export interface ClockStatus {
  clocked_in: boolean;
  entry?: TimeEntry;
  on_break?: boolean;
  break?: Break | null;
}

export interface DailyStats {
  daily: { entries: number; total_hours: number; break_hours: number } | null;
  weekly: { total_hours: number } | null;
  monthly: { total_hours: number } | null;
}

export interface TeamMember {
  id: number;
  first_name: string;
  last_name: string;
  department: string | null;
  position: string | null;
  entry_id: number | null;
  clock_in: string | null;
  clock_out: string | null;
  is_clocked_in: number;
  is_on_break: number;
}

export interface AdminStats {
  total_users: number;
  clocked_in_today: number;
  pending_approvals: number;
  month_hours: number;
}

export interface Company {
  id: number;
  name: string;
  subdomain: string;
  work_hours_per_day: number;
  work_days_per_week: number;
  overtime_threshold: number;
  timezone: string;
}
