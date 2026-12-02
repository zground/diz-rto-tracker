import { Component, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { RtoService } from '../../services/rto.service';
import { AnalyticsService } from '../../core/analytics.service';
import { ToastService } from '../../core/toast.service';
import { STATUS_META, STATUS_ORDER, complianceTier } from '../../core/status';
import { HOLIDAY_KIND_META, HOLIDAY_KIND_ORDER, holidayIcon } from '../../core/holiday';
import { AttendanceStatus, CalendarDay, HolidayKind, MonthlyData, RtoStats, YtdData } from '../../models/rto.models';
import { AdSlotComponent, AD_SLOTS, isAdSlotConfigured } from '../ad-slot/ad-slot.component';
import { SheetComponent } from '../sheet/sheet.component';

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
const APP_TIMEZONE = 'Asia/Manila';
const RING_R = 54;
const RING_C = 2 * Math.PI * RING_R;

/** Today's date (YYYY-MM-DD) in Manila, whatever the device timezone. */
function appTodayStr(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: APP_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date());
}

/** Local-noon Date for a YYYY-MM-DD string: getDay()/getDate() are then timezone-safe. */
function dateAt(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, m - 1, d, 12);
}

function fmt(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

const haptic = () => { try { navigator.vibrate?.(12); } catch { /* unsupported */ } };

type MonthPhase = 'past' | 'current' | 'future';

@Component({
  selector: 'app-calendar',
  standalone: true,
  imports: [FormsModule, AdSlotComponent, SheetComponent],
  templateUrl: './calendar.component.html',
  styleUrls: ['./calendar.component.css'],
})
export class CalendarComponent implements OnInit {
  readonly meta = STATUS_META;
  readonly statusOrder = STATUS_ORDER;
  readonly ringC = RING_C;
  readonly holidayKinds = HOLIDAY_KIND_META;
  readonly holidayKindOrder = HOLIDAY_KIND_ORDER;
  readonly weekdayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
  readonly adSlot = AD_SLOTS.dashboardBottom;
  readonly showAd = isAdSlotConfigured(this.adSlot);

  year!: number;
  month!: number; // 1-based
  data: MonthlyData | null = null;
  weeks: CalendarDay[][] = [];
  stats: RtoStats | null = null;
  ytd: YtdData | null = null;

  loading = true;
  loadError = false;
  /** Date currently being saved, for per-cell / per-button spinners. */
  busyDate: string | null = null;

  selectedDay: CalendarDay | null = null;
  holidayDraft = '';
  holidayKindDraft: HolidayKind = 'LOCAL';
  holidayOpen = false;
  savingHoliday = false;

  private touchX = 0;
  private touchY = 0;
  private loadSeq = 0;

  constructor(
    private rto: RtoService,
    private analytics: AnalyticsService,
    private toast: ToastService,
    private route: ActivatedRoute,
    private router: Router,
  ) {}

  ngOnInit(): void {
    const t = dateAt(this.todayStr);
    this.year = t.getFullYear();
    this.month = t.getMonth() + 1;
    this.load({ afterLoad: () => this.handleShortcut() });
  }

  // ── Derived state ──────────────────────────────────────────

  /** Re-evaluated on access so a tab left open past midnight rolls over. */
  get todayStr(): string { return appTodayStr(); }

  get monthName(): string { return MONTH_NAMES[this.month - 1]; }

  get monthValue(): string { return `${this.year}-${String(this.month).padStart(2, '0')}`; }

  get phase(): MonthPhase {
    const cur = this.todayStr.slice(0, 7);
    return this.monthValue < cur ? 'past' : this.monthValue > cur ? 'future' : 'current';
  }

  /** Label and ring colour follow the % on the ring (month progress). */
  get tier() { return complianceTier(this.monthProgress); }
  get ytdTier() { return complianceTier(this.ytd?.ytdPercentage ?? null); }

  /**
   * Ring = progress toward the whole month's target: every day logged as
   * attended this month (past or ahead) ÷ the month's expected days. The tier label and colour
   * follow this number; the pace line shows the to-date % for context.
   */
  get monthProgress(): number | null {
    const s = this.stats;
    if (!s || s.expectedDaysMonth === 0) return null;
    return Math.min(100, Math.round((s.attendedDaysMonth / s.expectedDaysMonth) * 100));
  }

  get ringOffset(): number {
    return RING_C * (1 - (this.monthProgress ?? 0) / 100);
  }

  /** "1 of 1 RTO days so far (100%)": the to-date pace, current month only. */
  get paceLine(): string {
    const s = this.stats;
    if (!s || this.phase !== 'current' || s.percentage === null) return '';
    return `So far: ${s.actualDays} of ${s.expectedDays} RTO day${s.expectedDays === 1 ? '' : 's'} attended (${s.percentage}%)`;
  }

  get todayDate(): Date { return dateAt(this.todayStr); }
  get todayIsWeekend(): boolean { const d = this.todayDate.getDay(); return d === 0 || d === 6; }
  get todayIsRto(): boolean { const d = this.todayDate.getDay(); return d >= 2 && d <= 4; }
  get todayLabel(): string {
    return this.todayDate.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  }

  /** Today's cell, only available while the current month is on screen. */
  get todayCell(): CalendarDay | null {
    if (this.phase !== 'current') return null;
    for (const w of this.weeks) for (const d of w) if (d.isToday) return d;
    return null;
  }

  get summaryLine(): string {
    const s = this.stats;
    if (!s) return '';
    if (this.phase === 'future') return `${s.expectedDaysMonth} RTO days planned this month`;
    if (this.phase === 'past') {
      const short = Math.max(0, s.expectedDays - s.actualDays);
      return short === 0 ? 'Month target met' : `Finished ${short} day${short === 1 ? '' : 's'} short`;
    }
    if (s.remainingDays === 0) return 'Month target met. Nice work!';
    return `${s.remainingDays} more office day${s.remainingDays === 1 ? '' : 's'} to hit 100% this month`;
  }

  dayAria(day: CalendarDay): string {
    const parts = [dateAt(day.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })];
    if (day.isHoliday) parts.push(`${HOLIDAY_KIND_META[day.holidayKind ?? 'LOCAL'].label}: ${day.holidayName}`);
    if (day.status) parts.push(STATUS_META[day.status].label);
    else if (day.isMissed) parts.push('Missed RTO day');
    else if (day.isRtoDay) parts.push('RTO day');
    return parts.join(', ');
  }

  sheetTitle(day: CalendarDay): string {
    return dateAt(day.date).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  }

  // ── Data ───────────────────────────────────────────────────

  load(opts: { silent?: boolean; afterLoad?: () => void } = {}): void {
    const seq = ++this.loadSeq;
    const { year, month } = this;
    if (!opts.silent) {
      this.loading = true;
      this.ytd = null;
    }
    this.loadError = false;

    this.rto.getMonthlyData(year, month).subscribe({
      next: data => {
        if (seq !== this.loadSeq) return; // a newer request superseded this one
        this.apply(data);
        this.loading = false;
        opts.afterLoad?.();
      },
      error: () => {
        if (seq !== this.loadSeq) return;
        this.loading = false;
        this.loadError = true;
      },
    });

    this.rto.getYtdData(year, month).subscribe({
      next: ytd => { if (seq === this.loadSeq) this.ytd = ytd; },
      error: () => { if (seq === this.loadSeq) this.ytd = null; },
    });
  }

  private apply(data: MonthlyData): void {
    this.data = data;
    this.stats = data.stats;
    this.weeks = this.buildWeeks(data);
    if (this.selectedDay) {
      this.selectedDay = this.weeks.flat().find(d => d.date === this.selectedDay!.date) ?? null;
    }
  }

  // ── Navigation ─────────────────────────────────────────────

  shiftMonth(delta: number, method?: 'swipe'): void {
    const d = new Date(this.year, this.month - 1 + delta, 1);
    this.year = d.getFullYear();
    this.month = d.getMonth() + 1;
    this.analytics.track('change_month', { direction: delta < 0 ? 'prev' : 'next', ...(method ? { method } : {}) });
    this.load();
  }

  pickMonth(value: string): void {
    if (!/^\d{4}-\d{2}$/.test(value)) return;
    const [y, m] = value.split('-').map(Number);
    if (y === this.year && m === this.month) return;
    this.year = y;
    this.month = m;
    this.analytics.track('change_month', { direction: 'pick' });
    this.load();
  }

  goToday(): void {
    const t = this.todayDate;
    this.year = t.getFullYear();
    this.month = t.getMonth() + 1;
    this.analytics.track('change_month', { direction: 'today' });
    this.load();
  }

  onTouchStart(e: TouchEvent): void {
    this.touchX = e.changedTouches[0].clientX;
    this.touchY = e.changedTouches[0].clientY;
  }

  onTouchEnd(e: TouchEvent): void {
    const dx = e.changedTouches[0].clientX - this.touchX;
    const dy = e.changedTouches[0].clientY - this.touchY;
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) this.shiftMonth(dx < 0 ? 1 : -1, 'swipe');
  }

  // ── Attendance actions ─────────────────────────────────────

  /** Quick action from the Today card. Tapping the active status again clears it. */
  quickLog(status: AttendanceStatus): void {
    const cell = this.todayCell;
    if (!cell || this.busyDate) return;
    if (cell.status === status) {
      this.clearStatus(cell, 'quick');
    } else {
      this.setStatus(cell, status, 'quick');
    }
  }

  setStatus(day: CalendarDay, status: AttendanceStatus, source: 'quick' | 'calendar' = 'calendar'): void {
    if (this.busyDate) return;
    const previous = day.status;
    if (previous === status) return;

    haptic();
    this.patchLocal(day.date, status);
    this.busyDate = day.date;

    this.rto.setStatus(day.date, status).subscribe({
      next: () => {
        this.busyDate = null;
        this.analytics.track('log_attendance', { status, source, day_type: day.isRtoDay ? 'rto' : 'bonus' });
        const when = day.date === this.todayStr ? 'today' : this.shortDate(day.date);
        this.toast.show(`${STATUS_META[status].icon} ${STATUS_META[status].label} logged for ${when}`, 'success', {
          action: { label: 'Undo', run: () => this.revert(day.date, previous) },
        });
        this.load({ silent: true });
      },
      error: () => this.fail('Could not save. Check your connection and try again.'),
    });
  }

  clearStatus(day: CalendarDay, source: 'quick' | 'calendar' = 'calendar'): void {
    if (this.busyDate || !day.status) return;
    const previous = day.status;

    haptic();
    this.patchLocal(day.date, null);
    this.busyDate = day.date;

    this.rto.removeAttendance(day.date).subscribe({
      next: () => {
        this.busyDate = null;
        this.analytics.track('remove_attendance', { source });
        this.toast.show('Record cleared', 'success', {
          action: { label: 'Undo', run: () => this.revert(day.date, previous) },
        });
        this.load({ silent: true });
      },
      error: () => this.fail('Could not clear the record. Try again.'),
    });
  }

  private revert(date: string, status: AttendanceStatus | null): void {
    const req = status ? this.rto.setStatus(date, status) : this.rto.removeAttendance(date);
    this.patchLocal(date, status);
    req.subscribe({
      next: () => this.load({ silent: true }),
      error: () => this.fail('Undo failed. Please set the day again.'),
    });
  }

  private fail(message: string): void {
    this.busyDate = null;
    this.toast.error(message);
    this.load({ silent: true }); // resync with the server after an optimistic change
  }

  /** Optimistic update: reflect the change instantly, the server reload settles the stats. */
  private patchLocal(date: string, status: AttendanceStatus | null): void {
    if (!this.data) return;
    const attendance = this.data.attendance.filter(a => a.date !== date);
    if (status) attendance.push({ date, status });
    this.apply({ ...this.data, attendance });
  }

  // ── Day sheet ──────────────────────────────────────────────

  openDay(day: CalendarDay): void {
    if (!day.isCurrentMonth) return;
    this.selectedDay = day;
    this.holidayDraft = day.isSharedHoliday ? '' : (day.holidayName ?? '');
    this.holidayKindDraft = day.isSharedHoliday ? 'LOCAL' : (day.holidayKind ?? 'LOCAL');
    this.holidayOpen = day.isHoliday && !day.isSharedHoliday;
  }

  closeDay(): void {
    this.selectedDay = null;
    this.holidayOpen = false;
    this.holidayDraft = '';
  }

  pickStatus(status: AttendanceStatus | null): void {
    const day = this.selectedDay;
    if (!day) return;
    if (status === null) this.clearStatus(day);
    else this.setStatus(day, status);
    this.closeDay();
  }

  saveHoliday(): void {
    const day = this.selectedDay;
    const name = this.holidayDraft.trim();
    if (!day || !name || this.savingHoliday) return;

    this.savingHoliday = true;
    this.rto.saveHoliday(day.date, name.slice(0, 150), this.holidayKindDraft).subscribe({
      next: () => {
        this.savingHoliday = false;
        this.analytics.track('save_holiday');
        this.toast.show(`${holidayIcon(name, this.holidayKindDraft)} Holiday saved for ${this.shortDate(day.date)}`);
        this.closeDay();
        this.load({ silent: true });
      },
      error: () => {
        this.savingHoliday = false;
        this.toast.error('Could not save the holiday. Try again.');
      },
    });
  }

  removeHoliday(): void {
    const day = this.selectedDay;
    if (!day || this.savingHoliday) return;

    this.savingHoliday = true;
    this.rto.removeHoliday(day.date).subscribe({
      next: () => {
        this.savingHoliday = false;
        this.analytics.track('remove_holiday');
        this.toast.show(`Holiday removed for ${this.shortDate(day.date)}`);
        this.closeDay();
        this.load({ silent: true });
      },
      error: () => {
        this.savingHoliday = false;
        this.toast.error('Could not remove the holiday. Try again.');
      },
    });
  }

  // ── Helpers ────────────────────────────────────────────────

  /** Home-screen shortcut: /?action=checkin logs today as In Office. */
  private handleShortcut(): void {
    if (this.route.snapshot.queryParamMap.get('action') !== 'checkin') return;
    this.router.navigate([], { queryParams: {}, replaceUrl: true });
    const cell = this.todayCell;
    if (!cell || this.todayIsWeekend) return;
    if (cell.status) {
      this.toast.show(`Already logged today: ${STATUS_META[cell.status].label}`, 'info');
    } else {
      this.setStatus(cell, 'IN_OFFICE', 'quick');
    }
  }

  private shortDate(date: string): string {
    return dateAt(date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  }

  private buildWeeks(data: MonthlyData): CalendarDay[][] {
    const statusByDate = new Map(data.attendance.map(a => [a.date, a.status]));
    const holidayByDate = new Map(data.holidays.map(h => [h.date, h]));
    const today = this.todayStr;

    const first = new Date(data.year, data.month - 1, 1, 12);
    const start = new Date(first);
    start.setDate(1 - ((first.getDay() + 6) % 7)); // back to Monday
    const last = new Date(data.year, data.month, 0, 12);

    const weeks: CalendarDay[][] = [];
    const cursor = new Date(start);
    while (cursor <= last || cursor.getDay() !== 1) {
      if (cursor.getDay() === 1) weeks.push([]);
      const dow = cursor.getDay();
      if (dow >= 1 && dow <= 5) {
        const date = fmt(cursor);
        const holiday = holidayByDate.get(date);
        const status = statusByDate.get(date) ?? null;
        const isCurrentMonth = cursor.getMonth() === data.month - 1;
        const isRtoDay = dow >= 2 && dow <= 4;
        const isPast = date < today;
        weeks[weeks.length - 1].push({
          date,
          dayNumber: cursor.getDate(),
          dayOfWeek: dow,
          isCurrentMonth,
          isToday: date === today,
          isRtoDay,
          status,
          isHoliday: !!holiday,
          holidayName: holiday?.name,
          holidayKind: holiday?.kind,
          holidayIcon: holiday ? holidayIcon(holiday.name, holiday.kind) : undefined,
          isSharedHoliday: !!holiday?.isShared,
          isPast,
          isMissed: isCurrentMonth && isRtoDay && isPast && !holiday && !status,
        });
      }
      cursor.setDate(cursor.getDate() + 1);
    }
    return weeks;
  }
}
