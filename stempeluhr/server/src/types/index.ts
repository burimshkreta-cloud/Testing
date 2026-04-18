export interface Company {
  id: number;
  name: string;
  subdomain: string;
  logo_url: string | null;
  work_hours_per_day: number;
  work_days_per_week: number;
  timezone: string;
  created_at: string;
}

export interface User {
  id: number;
  company_id: number;
  email: string;
  password_hash: string;
  first_name: string;
  last_name: string;
  role: 'admin' | 'manager' | 'employee';
  department: string | null;
  position: string | null;
  hourly_rate: number | null;
  is_active: boolean;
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
  created_at: string;
}

export interface Break {
  id: number;
  time_entry_id: number;
  start_time: string;
  end_time: string | null;
}

export interface AuthRequest extends Express.Request {
  user?: {
    id: number;
    company_id: number;
    role: string;
    email: string;
  };
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: number;
        company_id: number;
        role: string;
        email: string;
      };
    }
  }
}
