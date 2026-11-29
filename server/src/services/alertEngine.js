import { pool } from '../config/db.js';
import { sendPush } from './fcm.js';
import { sendSms } from './sms.js';

export async function findSubscribersNear(reportId) {
  const { rows } = await pool.query(
    `SELECT s.id, s.channel, s.fcm_token, s.phone, r.incident_type
     FROM subscribers s
     JOIN reports r ON r.id = $1
     WHERE ST_DWithin(s.location, r.location, s.radius_m)
       AND s.alerts_today < s.max_alerts_per_day`,
    [reportId]
  );
  return rows;
}

export async function alertNearby(reportId) {
  const subs = await findSubscribersNear(reportId);
  if (!subs.length) return { notified: 0 };

  const type = subs[0].incident_type.replace(/_/g, ' ');
  const text = `SAFETY ALERT: a ${type} was reported near your area. Stay alert and take care.`;

  const push = subs.filter((s) => s.channel === 'push' && s.fcm_token);
  const sms = subs.filter((s) => s.channel === 'sms' && s.phone);

  if (push.length) {
    try {
      const { invalidTokens } = await sendPush(push.map((s) => s.fcm_token), 'Safety alert', text);
      if (invalidTokens.length) {
        await pool.query('DELETE FROM subscribers WHERE fcm_token = ANY($1::text[])', [invalidTokens]);
      }
    } catch (err) {
      console.error('Push failed:', err.message);
    }
  }

  for (const s of sms) {
    try {
      await sendSms(s.phone, text);
    } catch (err) {
      console.error('SMS failed:', err.message);
    }
  }

  await pool.query(
    'UPDATE subscribers SET alerts_today = alerts_today + 1 WHERE id = ANY($1::int[])',
    [subs.map((s) => s.id)]
  );
  return { notified: subs.length };
}