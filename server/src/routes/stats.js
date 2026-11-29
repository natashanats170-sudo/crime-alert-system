import { Router } from 'express';
import { pool } from '../config/db.js';
import { requireRole } from '../middleware/auth.js';

const router = Router();
router.use(requireRole('security', 'moderator', 'admin'));

router.get('/', async (req, res, next) => {
  try {
    const days = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 90);

    const byType = await pool.query(
      `SELECT incident_type, count(*)::int AS total FROM reports
       WHERE status = 'verified' AND occurred_at > now() - make_interval(days => $1::int)
       GROUP BY incident_type ORDER BY total DESC`,
      [days]
    );
    const byDay = await pool.query(
      `SELECT to_char(date_trunc('day', occurred_at), 'YYYY-MM-DD') AS day, count(*)::int AS total
       FROM reports
       WHERE status = 'verified' AND occurred_at > now() - make_interval(days => $1::int)
       GROUP BY 1 ORDER BY 1`,
      [days]
    );
    const pending = await pool.query(
      `SELECT count(*)::int AS n FROM reports WHERE status IN ('pending', 'flagged')`
    );

    res.json({ days, byType: byType.rows, byDay: byDay.rows, pending: pending.rows[0].n });
  } catch (err) {
    next(err);
  }
});

export default router;