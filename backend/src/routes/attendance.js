const express = require('express');
const router  = express.Router();
const pool    = require('../db');
const auth    = require('../middleware/auth');
const {
  STATUSES, isValidDateString, toDateString, todayString, percentOf, calculateRtoStats, groupByStatus,
} = require('../rtoUtils');

/** Zero-pad a number to 2 digits. */
const pad = n => String(n).padStart(2, '0');

/** mysql2 returns DATE columns as Date objects; normalise to YYYY-MM-DD. */
const dateOf = v => (v instanceof Date ? toDateString(v) : String(v));

function parseYearMonth(query) {
  const year  = parseInt(query.year,  10);
  const month = parseInt(query.month, 10);
  if (!year || year < 2000 || year > 2100 || !month || month < 1 || month > 12) return null;
  return { year, month };
}

const monthRange = (year, month) => ({
  start: `${year}-${pad(month)}-01`,
  end:   `${year}-${pad(month)}-${pad(new Date(year, month, 0).getDate())}`,
});

/**
 * GET /api/attendance?year=2026&month=4
 */
router.get('/', auth, async (req, res) => {
  try {
    const ym = parseYearMonth(req.query);
    if (!ym) return res.status(400).json({ error: 'Valid year (2000-2100) and month (1-12) are required.' });
    const { year, month } = ym;
    const { start, end } = monthRange(year, month);

    const [attendanceRows] = await pool.query(
      'SELECT date, status FROM attendance WHERE user_id = ? AND date BETWEEN ? AND ? ORDER BY date',
      [req.user.id, start, end]
    );
    const [holidayRows] = await pool.query(
      'SELECT user_id, date, name, kind FROM holidays WHERE date BETWEEN ? AND ? AND (user_id = ? OR user_id = 0) ORDER BY date, user_id ASC',
      [start, end, req.user.id]
    );

    const attendance = attendanceRows.map(r => ({ date: dateOf(r.date), status: r.status }));

    // Deduplicate holidays by date; ORDER BY user_id ASC means the personal entry
    // is processed last and overrides the shared one (user_id 0).
    const holidayByDate = new Map();
    for (const h of holidayRows) {
      holidayByDate.set(dateOf(h.date), { name: h.name, kind: h.kind, isShared: h.user_id === 0 });
    }
    const holidays = Array.from(holidayByDate, ([date, h]) => ({ date, ...h }));

    const stats = calculateRtoStats(year, month, {
      ...groupByStatus(attendance),
      holidays: holidays.map(h => h.date),
      today: todayString(),
    });

    res.json({ year, month, today: todayString(), attendance, holidays, stats });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * POST /api/attendance/checkin
 * Body: { date?: 'YYYY-MM-DD', status?: 'IN_OFFICE' | 'APPROVED_ABSENCE' | 'BUSINESS_EVENT' }
 */
router.post('/checkin', auth, async (req, res) => {
  try {
    const dateStr = req.body.date ?? todayString();
    const status  = req.body.status ?? 'IN_OFFICE';

    if (!isValidDateString(dateStr)) {
      return res.status(400).json({ error: 'Invalid date. Use YYYY-MM-DD.' });
    }
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }

    await pool.query(
      `INSERT INTO attendance (user_id, date, status) VALUES (?, ?, ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status)`,
      [req.user.id, dateStr, status]
    );

    res.json({ success: true, date: dateStr, status });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * GET /api/attendance/ytd?year=YYYY&month=MM
 * Year-to-date stats from January through the given month, counted to date
 * (so the in-progress month and future months never drag the figure down).
 */
router.get('/ytd', auth, async (req, res) => {
  try {
    const ym = parseYearMonth(req.query);
    if (!ym) return res.status(400).json({ error: 'Valid year (2000-2100) and month (1-12) are required.' });
    const { year, month } = ym;
    const start = `${year}-01-01`;
    const { end } = monthRange(year, month);

    const [attendanceRows] = await pool.query(
      'SELECT date, status FROM attendance WHERE user_id = ? AND date BETWEEN ? AND ?',
      [req.user.id, start, end]
    );
    const [holidayRows] = await pool.query(
      'SELECT DISTINCT date FROM holidays WHERE date BETWEEN ? AND ? AND (user_id = ? OR user_id = 0)',
      [start, end, req.user.id]
    );

    const attendance = attendanceRows.map(r => ({ date: dateOf(r.date), status: r.status }));
    const holidayDates = holidayRows.map(h => dateOf(h.date));
    const today = todayString();

    let ytdActualDays = 0;
    let ytdExpectedDays = 0;
    for (let m = 1; m <= month; m++) {
      const { start: ms, end: me } = monthRange(year, m);
      const inMonth = d => d >= ms && d <= me;
      const s = calculateRtoStats(year, m, {
        ...groupByStatus(attendance.filter(r => inMonth(r.date))),
        holidays: holidayDates.filter(inMonth),
        today,
      });
      ytdActualDays   += s.actualDays;
      ytdExpectedDays += s.expectedDays;
    }

    res.json({
      year, month, ytdActualDays, ytdExpectedDays,
      ytdPercentage: percentOf(ytdActualDays, ytdExpectedDays),
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * DELETE /api/attendance/:date
 */
router.delete('/:date', auth, async (req, res) => {
  try {
    const dateStr = req.params.date;
    if (!isValidDateString(dateStr)) {
      return res.status(400).json({ error: 'Invalid date. Use YYYY-MM-DD.' });
    }

    const [result] = await pool.query(
      'DELETE FROM attendance WHERE user_id = ? AND date = ?',
      [req.user.id, dateStr]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'No attendance record found for this date.' });
    }

    res.json({ success: true, date: dateStr });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

module.exports = router;
