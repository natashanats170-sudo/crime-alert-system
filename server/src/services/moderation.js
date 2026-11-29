import '../config/env.js';
import { pool } from '../config/db.js';

const [minLng, minLat, maxLng, maxLat] = process.env.PILOT_BBOX.split(',').map(Number);

export async function screen(r) {
  const reasons = [];

  if (r.lng < minLng || r.lng > maxLng || r.lat < minLat || r.lat > maxLat) {
    reasons.push('outside pilot area');
  }

  const when = new Date(r.occurred_at).getTime();
  if (when > Date.now() + 5 * 60 * 1000) reasons.push('time is in the future');
  if (when < Date.now() - 7 * 24 * 60 * 60 * 1000) reasons.push('older than 7 days');

  // Same type, within 200 m and 60 minutes of an existing report.
  const near = await pool.query(
    `SELECT count(*)::int AS n FROM reports
     WHERE incident_type = $1
       AND status <> 'rejected'
       AND occurred_at BETWEEN $2::timestamptz - interval '60 minutes'
                           AND $2::timestamptz + interval '60 minutes'
       AND ST_DWithin(location, ST_SetSRID(ST_MakePoint($3, $4), 4326)::geography, 200)`,
    [r.incident_type, r.occurred_at, r.lng, r.lat]
  );
  const n = near.rows[0].n;
  if (n > 0) reasons.push('possible duplicate');
  if (n >= 4) reasons.push('unusual burst of reports at one spot');

  return reasons;
}