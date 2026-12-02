const jwt  = require('jsonwebtoken');
const pool = require('../db');

/**
 * Verifies the Bearer JWT, then checks the user still exists and the token's
 * version matches users.token_version. A password reset bumps the version, which
 * signs out every session issued before it. Tokens issued before v6 carry no
 * `tv` claim and are treated as version 0.
 */
async function authMiddleware(req, res, next) {
  const header = req.headers['authorization'];
  if (!header || !header.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  let payload;
  try {
    payload = jwt.verify(header.slice(7), process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }

  try {
    const [rows] = await pool.query('SELECT token_version FROM users WHERE id = ?', [payload.id]);
    if (rows.length === 0 || rows[0].token_version !== (payload.tv ?? 0)) {
      return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    }
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'Internal server error.' });
  }

  req.user = payload; // { id, employeeNo, fullName, tv }
  next();
}

module.exports = authMiddleware;
