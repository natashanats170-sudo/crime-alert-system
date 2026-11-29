import cron from 'node-cron';
import { pool } from '../config/db.js';

// Every night at midnight (Nairobi time).
cron.schedule(
  '0 0 * * *',
  async () => {
    try {
      await pool.query('DELETE FROM reports WHERE expires_at < now()');
      await pool.query('UPDATE subscribers SET alerts_today = 0');
      console.log('Nightly cleanup done.');
    } catch (err) {
      console.error('Nightly cleanup failed:', err.message);
    }
  },
  { timezone: 'Africa/Nairobi' }
);