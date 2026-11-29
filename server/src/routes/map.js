import { Router } from 'express';
import { pool } from '../config/db.js';

const router = Router();

const getDays = (req) => Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), 90);

router.get('/incidents', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT incident_type, occurred_at,
              ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng
       FROM reports
       WHERE status = 'verified' AND occurred_at > now() - make_interval(days => $1::int)
       ORDER BY occurred_at DESC
       LIMIT 2000`,
      [getDays(req)]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

// Hotspots: verified incidents grouped into grid cells of about 500 m.
router.get('/hotspots', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      `SELECT ST_Y(ST_SnapToGrid(location::geometry, 0.005)) AS lat,
              ST_X(ST_SnapToGrid(location::geometry, 0.005)) AS lng,
              count(*)::int AS count
       FROM reports
       WHERE status = 'verified' AND occurred_at > now() - make_interval(days => $1::int)
       GROUP BY 1, 2`,
      [getDays(req)]
    );
    res.json(rows);
  } catch (err) {
    next(err);
  }
});

export default router;