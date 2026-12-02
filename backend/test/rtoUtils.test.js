const { test } = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateRtoStats, groupByStatus, isValidDateString, todayString, percentOf,
} = require('../src/rtoUtils');

// December 2026: Tue–Thu are 1-3, 8-10, 15-17, 22-24, 29-31 → 15 RTO days.
const Y = 2026, M = 12;
const PAST = '2027-01-15';   // whole month in scope
const FUTURE = '2026-11-01'; // whole month out of scope

test('full past month: expected counts every Tue–Thu', () => {
  const s = calculateRtoStats(Y, M, { today: PAST });
  assert.equal(s.expectedDays, 15);
  assert.equal(s.expectedDaysMonth, 15);
  assert.equal(s.actualDays, 0);
  assert.equal(s.percentage, 0);
  assert.equal(s.remainingDays, 15);
});

test('holidays and Tue–Thu leave reduce expected; Mon/Fri leave does not', () => {
  const s = calculateRtoStats(Y, M, {
    holidays: ['2026-12-24', '2026-12-25', '2026-12-30', '2026-12-31'], // Thu, Fri, Wed, Thu
    approvedAbsences: ['2026-12-01', '2026-12-04'],                     // Tue, Fri
    today: PAST,
  });
  assert.equal(s.expectedDays, 15 - 3 - 1);
  assert.equal(s.approvedAbsences, 2);
});

test('Mon/Fri attendance is a bonus day; holiday attendance is ignored', () => {
  const s = calculateRtoStats(Y, M, {
    inOffice: ['2026-12-01', '2026-12-04', '2026-12-25'], // Tue, Fri, Fri(holiday)
    holidays: ['2026-12-25'],
    today: PAST,
  });
  assert.equal(s.actualDays, 2);
});

test('business events count exactly like in-office days', () => {
  const a = calculateRtoStats(Y, M, { inOffice: ['2026-12-01', '2026-12-02'], today: PAST });
  const b = calculateRtoStats(Y, M, { inOffice: ['2026-12-01'], businessEvents: ['2026-12-02'], today: PAST });
  assert.equal(b.actualDays, a.actualDays);
  assert.equal(b.percentage, a.percentage);
  assert.equal(b.businessEvents, 1);
});

test('current month counts to date only: future days do not lower the %', () => {
  // Today Wed 9 Dec, not yet logged. In scope: Tue–Thu 1-3, 8 → 4 expected.
  const s = calculateRtoStats(Y, M, {
    inOffice: ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-08'],
    today: '2026-12-09',
  });
  assert.equal(s.expectedDays, 4);
  assert.equal(s.actualDays, 4);
  assert.equal(s.percentage, 100);
  assert.equal(s.expectedDaysMonth, 15);
  assert.equal(s.remainingDays, 11);
});

test('today joins the scope once logged', () => {
  const s = calculateRtoStats(Y, M, { inOffice: ['2026-12-09'], today: '2026-12-09' });
  assert.equal(s.expectedDays, 5); // 1,2,3,8 + today
  assert.equal(s.actualDays, 1);
});

test('pre-logged future events reduce remaining but not the to-date stats', () => {
  const s = calculateRtoStats(Y, M, { businessEvents: ['2026-12-16'], today: '2026-12-09' });
  assert.equal(s.actualDays, 0);
  assert.equal(s.remainingDays, 14);
});

test('future month: nothing in scope, percentage is null', () => {
  const s = calculateRtoStats(Y, M, { today: FUTURE });
  assert.equal(s.expectedDays, 0);
  assert.equal(s.percentage, null);
  assert.equal(s.expectedDaysMonth, 15);
});

test('first working day before check-in shows null, not 0% "At Risk"', () => {
  const s = calculateRtoStats(Y, M, { today: '2026-12-01' });
  assert.equal(s.percentage, null);
});

test('calculateRtoStats requires today', () => {
  assert.throws(() => calculateRtoStats(Y, M, {}));
});

test('groupByStatus splits rows by status', () => {
  const g = groupByStatus([
    { date: 'a', status: 'IN_OFFICE' },
    { date: 'b', status: 'BUSINESS_EVENT' },
    { date: 'c', status: 'APPROVED_ABSENCE' },
  ]);
  assert.deepEqual(g, { inOffice: ['a'], businessEvents: ['b'], approvedAbsences: ['c'] });
});

test('isValidDateString rejects impossible and malformed dates', () => {
  assert.equal(isValidDateString('2026-02-28'), true);
  assert.equal(isValidDateString('2028-02-29'), true);
  assert.equal(isValidDateString('2026-02-30'), false);
  assert.equal(isValidDateString('2026-13-01'), false);
  assert.equal(isValidDateString('2026-1-01'), false);
  assert.equal(isValidDateString(20260101), false);
});

test('todayString uses Manila time: 23:30 UTC is already the next day', () => {
  assert.equal(todayString(new Date('2026-12-01T23:30:00Z')), '2026-12-02');
  assert.equal(todayString(new Date('2026-12-01T15:59:00Z')), '2026-12-01');
});

test('percentOf rounds and guards zero', () => {
  assert.equal(percentOf(2, 3), 67);
  assert.equal(percentOf(0, 0), null);
});

test('month progress counts days logged ahead; the to-date pace does not', () => {
  // Dec 2026, today = Wed Dec 2. Event Dec 1, leave Thu Dec 10 (future), office Tue Dec 15 + Wed Dec 16 (future).
  const s = calculateRtoStats(2026, 12, {
    businessEvents: ['2026-12-01'], approvedAbsences: ['2026-12-10'],
    inOffice: ['2026-12-15', '2026-12-16'], today: '2026-12-02',
  });
  assert.equal(s.expectedDaysMonth, 14);  // 15 Tue–Thu minus the leave
  assert.equal(s.attendedDaysMonth, 3);   // past event + 2 days logged ahead
  assert.equal(s.remainingDays, 11);
  assert.equal(s.actualDays, 1);          // pace: only days that have passed
  assert.equal(s.percentage, 100);
});
