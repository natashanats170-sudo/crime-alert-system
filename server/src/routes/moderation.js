import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';
import { alertNearby } from '../services/alertEngine.js';

const router = Router();
router.use(requireRole('moderator', 'admin'));

router.get('/queue', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT id, incident_type, description, occurred_at, status, flag_reason, created_at,
              ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng
       FROM reports
       WHERE status IN ('pending', 'flagged')
       ORDER BY (status = 'flagged') DESC, created_at ASC, id ASC
       LIMIT 200`
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const { action } = req.body || {};
    if (!['verify', 'reject'].includes(action)) {
      return res.status(400).json({ error: 'action must be verify or reject' });
    }
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid id' });

    const status = action === 'verify' ? 'verified' : 'rejected';
    const { rows } = await pool.query(
      `UPDATE reports SET status = $1, verified_at = $2
       WHERE id = $3 AND status IN ('pending', 'flagged')
       RETURNING id`,
      [status, action === 'verify' ? new Date() : null, id]
    );
    if (!rows[0]) return res.status(404).json({ error: 'Report not found or already reviewed' });

    await pool.query(
      'INSERT INTO moderation_log (report_id, moderator_id, action) VALUES ($1, $2, $3)',
      [id, req.user.id, action]
    );

    // Fire the alerts in the background so the moderator is not kept waiting.
    if (action === 'verify') {
      alertNearby(id).catch((err) => console.error('Alert error:', err.message));
    }

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

export default router;