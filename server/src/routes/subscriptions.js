import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../config/db.js';

const base = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  radius_m: z.number().int().min(200).max(5000).default(1000),
});

const subscribeSchema = z.discriminatedUnion('channel', [
  base.extend({ channel: z.literal('push'), fcm_token: z.string().min(20).max(4096) }),
  base.extend({ channel: z.literal('sms'), phone: z.string().regex(/^[+]254[17][0-9]{8}$/) }),
]);

const router = Router();

router.post('/', async (req, res, next) => {
  try {
    const parsed = subscribeSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid subscription details' });

    const d = parsed.data;
    const lat = Number(d.lat.toFixed(3));
    const lng = Number(d.lng.toFixed(3));

    if (d.channel === 'push') {
      await pool.query(
        `INSERT INTO subscribers (channel, fcm_token, location, radius_m)
         VALUES ('push', $1, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, $4)
         ON CONFLICT (fcm_token) WHERE fcm_token IS NOT NULL
         DO UPDATE SET location = EXCLUDED.location, radius_m = EXCLUDED.radius_m`,
        [d.fcm_token, lng, lat, d.radius_m]
      );
    } else {
      await pool.query(
        `INSERT INTO subscribers (channel, phone, location, radius_m)
         VALUES ('sms', $1, ST_SetSRID(ST_MakePoint($2, $3), 4326)::geography, $4)
         ON CONFLICT (phone) WHERE phone IS NOT NULL
         DO UPDATE SET location = EXCLUDED.location, radius_m = EXCLUDED.radius_m`,
        [d.phone, lng, lat, d.radius_m]
      );
    }
    res.status(201).json({ message: 'You are subscribed to alerts.' });
  } catch (err) {
    next(err);
  }
});

router.delete('/', async (req, res, next) => {
  try {
    const { fcm_token, phone } = req.body || {};
    if (typeof fcm_token === 'string') {
      await pool.query('DELETE FROM subscribers WHERE fcm_token = $1', [fcm_token]);
    } else if (typeof phone === 'string') {
      await pool.query('DELETE FROM subscribers WHERE phone = $1', [phone]);
    } else {
      return res.status(400).json({ error: 'Provide fcm_token or phone' });
    }
    res.json({ message: 'You have been unsubscribed.' });
  } catch (err) {
    next(err);
  }
});

export default router;