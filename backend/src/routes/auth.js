const express  = require('express');
const router   = express.Router();
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const crypto   = require('crypto');
const pool     = require('../db');
const { sendPasswordResetEmail } = require('../email');

const JWT_SECRET  = process.env.JWT_SECRET;
const JWT_EXPIRES = process.env.JWT_EXPIRES_IN || '24h';
const APP_URL     = process.env.APP_URL || 'http://localhost:4200';

const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72; // bcrypt ignores bytes past 72
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Trimmed string, or null when the value is missing or not a string. */
const str = v => (typeof v === 'string' ? v.trim() : null);

function passwordError(password) {
  if (typeof password !== 'string') return 'Password is required.';
  if (password.length < PASSWORD_MIN) return `Password must be at least ${PASSWORD_MIN} characters.`;
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX) return `Password must be ${PASSWORD_MAX} characters or fewer.`;
  return null;
}

/** Reset tokens are stored hashed, so a DB leak does not hand out live reset links. */
const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');

function signSession(user) {
  return jwt.sign(
    { id: user.id, employeeNo: user.employeeNo, fullName: user.fullName, tv: user.tokenVersion ?? 0 },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
}

/**
 * POST /api/auth/register
 * Body: { fullName, employeeNo, email, password }
 */
router.post('/register', async (req, res) => {
  try {
    const body = req.body || {};
    const fullName   = str(body.fullName);
    const employeeNo = str(body.employeeNo);
    const email      = str(body.email)?.toLowerCase() ?? null;
    const password   = body.password;

    if (!fullName || !employeeNo || !email || !password) {
      return res.status(400).json({ error: 'All fields are required.' });
    }
    if (fullName.length > 100)   return res.status(400).json({ error: 'Full name must be 100 characters or fewer.' });
    if (employeeNo.length > 50)  return res.status(400).json({ error: 'Employee number must be 50 characters or fewer.' });
    if (email.length > 150 || !EMAIL_RE.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address (150 characters or fewer).' });
    }
    const pwErr = passwordError(password);
    if (pwErr) return res.status(400).json({ error: pwErr });

    const [existing] = await pool.query(
      'SELECT id FROM users WHERE employee_no = ? OR email = ?',
      [employeeNo, email]
    );
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Employee number or email already registered.' });
    }

    const hash = await bcrypt.hash(password, 12);
    const [result] = await pool.query(
      'INSERT INTO users (full_name, employee_no, email, password_hash) VALUES (?, ?, ?, ?)',
      [fullName, employeeNo, email, hash]
    );

    const token = signSession({ id: result.insertId, employeeNo, fullName, tokenVersion: 0 });
    res.status(201).json({ token, fullName, employeeNo });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Employee number or email already registered.' });
    }
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * POST /api/auth/login
 * Body: { employeeNo, password }
 */
router.post('/login', async (req, res) => {
  try {
    const body = req.body || {};
    const employeeNo = str(body.employeeNo);
    const password   = typeof body.password === 'string' ? body.password : null;
    if (!employeeNo || !password) {
      return res.status(400).json({ error: 'Employee number and password are required.' });
    }

    const [rows] = await pool.query(
      'SELECT id, full_name, employee_no, password_hash, token_version FROM users WHERE employee_no = ?',
      [employeeNo]
    );
    const user = rows[0];
    const valid = user ? await bcrypt.compare(password, user.password_hash) : false;
    if (!valid) {
      return res.status(401).json({ error: 'Invalid employee number or password.' });
    }

    const token = signSession({
      id: user.id, employeeNo: user.employee_no, fullName: user.full_name, tokenVersion: user.token_version,
    });
    res.json({ token, fullName: user.full_name, employeeNo: user.employee_no });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * POST /api/auth/forgot-password
 * Body: { email }
 */
router.post('/forgot-password', async (req, res) => {
  const genericReply = { message: 'If that email is registered, a reset link has been sent.' };
  try {
    const email = str((req.body || {}).email)?.toLowerCase();
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    const [rows] = await pool.query('SELECT id, full_name FROM users WHERE email = ?', [email]);

    // Always respond the same to prevent email enumeration
    if (rows.length === 0) return res.json(genericReply);

    const user    = rows[0];
    const token   = crypto.randomBytes(32).toString('hex');
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Invalidate any existing unused tokens for this user before creating a new one
    await pool.query('UPDATE password_reset_tokens SET used = 1 WHERE user_id = ? AND used = 0', [user.id]);
    await pool.query(
      'INSERT INTO password_reset_tokens (user_id, token, expires_at) VALUES (?, ?, ?)',
      [user.id, hashToken(token), expires]
    );

    const resetLink = `${APP_URL}/reset-password?token=${token}`;
    try {
      await sendPasswordResetEmail(email, user.full_name, resetLink);
    } catch (mailErr) {
      // Log but do not expose mail delivery failures to the client
      console.error('Failed to send password reset email:', mailErr);
    }

    res.json(genericReply);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

/**
 * POST /api/auth/reset-password
 * Body: { token, password }
 */
router.post('/reset-password', async (req, res) => {
  const body = req.body || {};
  const token = str(body.token);
  const password = body.password;
  if (!token || !password) {
    return res.status(400).json({ error: 'Token and new password are required.' });
  }
  const pwErr = passwordError(password);
  if (pwErr) return res.status(400).json({ error: pwErr });

  let conn;
  try {
    conn = await pool.getConnection();
    await conn.beginTransaction();

    // FOR UPDATE: two concurrent requests with the same link cannot both succeed.
    const [rows] = await conn.query(
      'SELECT id, user_id FROM password_reset_tokens WHERE token = ? AND used = 0 AND expires_at > NOW() FOR UPDATE',
      [hashToken(token)]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(400).json({ error: 'Reset link is invalid or has expired.' });
    }

    const { id: tokenId, user_id } = rows[0];
    const hash = await bcrypt.hash(password, 12);

    // Bumping token_version signs out every existing session for this user.
    await conn.query(
      'UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?',
      [hash, user_id]
    );
    await conn.query('UPDATE password_reset_tokens SET used = 1 WHERE id = ?', [tokenId]);
    await conn.commit();

    res.json({ message: 'Password reset successfully. You can now log in.' });
  } catch (err) {
    if (conn) await conn.rollback().catch(() => {});
    console.error(err);
    res.status(500).json({ error: 'Internal server error.' });
  } finally {
    if (conn) conn.release();
  }
});

module.exports = router;
