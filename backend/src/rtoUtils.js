/**
 * Business logic helpers for RTO calculations.
 *
 * Rules:
 *  - Attended       = IN_OFFICE or BUSINESS_EVENT (a business event is work done away from the desk)
 *  - Expected days  = Tue/Wed/Thu, minus holidays, minus approved absences
 *  - Actual days    = ANY weekday (Mon–Fri) attended, excluding holidays
 *  - Percentage     = actualDays / expectedDays × 100 (to date: the pace)
 *  - Month progress = attendedDaysMonth / expectedDaysMonth, counting every logged
 *                     day in the month, including days logged ahead
 *
 * "To date": a day only counts once it has happened. Days after today are out of
 * scope, and today is in scope only once it has a record, so the percentage does
 * not drop in the morning before you check in. Past months are fully in scope;
 * future months are fully out of scope (percentage is null).
 *
 * Attending on Mon or Fri counts toward actual (bonus days).
 * Leave on Mon or Fri does NOT reduce expected (only Tue–Thu absences do).
 */

const RTO_DAYS = new Set([2, 3, 4]); // Tue, Wed, Thu (0=Sun)
const APP_TIMEZONE = process.env.APP_TIMEZONE || 'Asia/Manila';

const STATUSES = Object.freeze(['IN_OFFICE', 'APPROVED_ABSENCE', 'BUSINESS_EVENT']);
/** PH regular holiday, special non-working day, or local/company holiday. */
const HOLIDAY_KINDS = Object.freeze(['REGULAR', 'SPECIAL', 'LOCAL']);
const ATTENDED_STATUSES = new Set(['IN_OFFICE', 'BUSINESS_EVENT']);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isRtoDay(date) {
  return RTO_DAYS.has(date.getDay());
}

function isWeekday(date) {
  const d = date.getDay();
  return d >= 1 && d <= 5;
}

function toDateString(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** True for a real calendar date in YYYY-MM-DD form (rejects 2026-02-30). */
function isValidDateString(str) {
  if (typeof str !== 'string' || !DATE_RE.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const date = new Date(y, m - 1, d, 12);
  return toDateString(date) === str;
}

/**
 * Today's date as YYYY-MM-DD in APP_TIMEZONE, independent of the server's TZ
 * (hosted servers usually run UTC, which is still "yesterday" before 08:00 PHT).
 */
function todayString(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: APP_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

function percentOf(actual, expected) {
  return expected > 0 ? Math.round((actual / expected) * 100) : null;
}

/**
 * @param {number} year
 * @param {number} month  1-based
 * @param {object} input
 * @param {string[]} [input.inOffice]          YYYY-MM-DD
 * @param {string[]} [input.businessEvents]    YYYY-MM-DD (counts like IN_OFFICE)
 * @param {string[]} [input.approvedAbsences]  YYYY-MM-DD (reduces expected when Tue–Thu)
 * @param {string[]} [input.holidays]          YYYY-MM-DD
 * @param {string}   input.today               YYYY-MM-DD in APP_TIMEZONE
 */
function calculateRtoStats(year, month, input) {
  const {
    inOffice = [], businessEvents = [], approvedAbsences = [], holidays = [], today,
  } = input;
  if (!DATE_RE.test(today || '')) throw new Error('calculateRtoStats: today (YYYY-MM-DD) is required');

  const holidaySet = new Set(holidays);
  const absenceSet = new Set(approvedAbsences);
  const attendedSet = new Set([...inOffice, ...businessEvents]);

  let expectedDays = 0;       // to date
  let actualDays = 0;         // to date
  let expectedDaysMonth = 0;  // whole month
  let attendedDaysMonth = 0;  // whole month, incl. pre-logged future events

  const daysInMonth = new Date(year, month, 0).getDate();

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month - 1, day, 12, 0, 0);
    if (!isWeekday(date)) continue;

    const dateStr = toDateString(date);
    if (holidaySet.has(dateStr)) continue;

    const attended = attendedSet.has(dateStr);
    const expected = isRtoDay(date) && !absenceSet.has(dateStr);
    const inScope = dateStr < today || (dateStr === today && (attended || absenceSet.has(dateStr)));

    if (expected) expectedDaysMonth++;
    if (attended) attendedDaysMonth++;
    if (!inScope) continue;
    if (expected) expectedDays++;
    if (attended) actualDays++;
  }

  return {
    expectedDays,
    actualDays,
    percentage: percentOf(actualDays, expectedDays),
    expectedDaysMonth,
    attendedDaysMonth,
    remainingDays: Math.max(0, expectedDaysMonth - attendedDaysMonth),
    approvedAbsences: approvedAbsences.length,
    businessEvents: businessEvents.length,
  };
}

/** Split DB rows ({date, status}) into the per-status date lists calculateRtoStats takes. */
function groupByStatus(rows) {
  const out = { inOffice: [], businessEvents: [], approvedAbsences: [] };
  for (const r of rows) {
    if (r.status === 'IN_OFFICE') out.inOffice.push(r.date);
    else if (r.status === 'BUSINESS_EVENT') out.businessEvents.push(r.date);
    else if (r.status === 'APPROVED_ABSENCE') out.approvedAbsences.push(r.date);
  }
  return out;
}

module.exports = {
  STATUSES,
  HOLIDAY_KINDS,
  ATTENDED_STATUSES,
  isRtoDay,
  isWeekday,
  isValidDateString,
  toDateString,
  todayString,
  percentOf,
  calculateRtoStats,
  groupByStatus,
};
