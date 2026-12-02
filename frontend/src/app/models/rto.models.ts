export type AttendanceStatus = 'IN_OFFICE' | 'APPROVED_ABSENCE' | 'BUSINESS_EVENT';

export interface AttendanceRecord {
  date: string;   // YYYY-MM-DD
  status: AttendanceStatus;
}

/** PH regular holiday, special non-working day, or local/company holiday. */
export type HolidayKind = 'REGULAR' | 'SPECIAL' | 'LOCAL';

export interface Holiday {
  date: string;   // YYYY-MM-DD
  name: string;
  kind: HolidayKind;
  isShared?: boolean;
}

export interface RtoStats {
  /** Tue–Thu counted so far (to date), minus holidays and leave. */
  expectedDays: number;
  /** Days attended (office or business event) so far. */
  actualDays: number;
  /** null when no day is in scope yet (start of month, future month). */
  percentage: number | null;
  /** Tue–Thu in the whole month, minus holidays and leave. */
  expectedDaysMonth: number;
  /** Days logged as attended anywhere in the month, including days logged ahead. */
  attendedDaysMonth: number;
  /** Attended days still needed to hit 100% for the whole month. */
  remainingDays: number;
  approvedAbsences: number;
  businessEvents: number;
}

export interface MonthlyData {
  year: number;
  month: number;
  today: string;
  attendance: AttendanceRecord[];
  holidays: Holiday[];
  stats: RtoStats;
}

export interface YtdData {
  year: number;
  month: number;
  ytdActualDays: number;
  ytdExpectedDays: number;
  ytdPercentage: number | null;
}

export interface CalendarDay {
  date: string;          // YYYY-MM-DD
  dayNumber: number;
  dayOfWeek: number;     // 0=Sun … 6=Sat
  isCurrentMonth: boolean;
  isToday: boolean;
  isRtoDay: boolean;     // Tue–Thu
  status: AttendanceStatus | null;
  isHoliday: boolean;
  holidayName?: string;
  holidayKind?: HolidayKind;
  /** Occasion icon (🎄, ✝️, 🎖️ …), falling back to the kind's icon. */
  holidayIcon?: string;
  isSharedHoliday?: boolean;
  isPast: boolean;
  /** Past Tue–Thu with no record and no holiday: counts against compliance. */
  isMissed: boolean;
}

export interface AuthResponse {
  token: string;
  fullName: string;
  employeeNo: string;
}

export interface RegisterPayload {
  fullName: string;
  employeeNo: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  employeeNo: string;
  password: string;
}
