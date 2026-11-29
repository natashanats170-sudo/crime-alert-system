import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';
import { anonymise } from '../services/anonymiser.js';
import { screen } from '../services/moderation.js';
import { reportLimiter } from '../middleware/limits.js';

const schema = z
  .object({
    incident_type: z.enum(['theft', 'mugging', 'burglary', 'assault', 'vandalism', 'suspicious_activity', 'other']),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    occurred_at: z.string().datetime(),
    description: z.string().max(280).optional(),
  })
  .strict();

const router = Router();

router.post('/', reportLimiter, async (req, res, next) => {
  try {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid report' });

    const r = anonymise(parsed.data);
    const reasons = await screen(r);

    await pool.query(
      `INSERT INTO reports (incident_type, description, location, occurred_at, status, flag_reason)
       VALUES ($1, $2, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, $5, $6, $7)`,
      [
        r.incident_type,
        r.description,
        r.lng,
        r.lat,
        r.occurred_at,
        reasons.length ? 'flagged' : 'pending',
        reasons.length ? reasons.join('; ') : null,
      ]
    );

    res.status(201).json({ message: 'Report received. It will appear on the map after review.' });
  } catch (err) {
    next(err);
  }
});

export default router;