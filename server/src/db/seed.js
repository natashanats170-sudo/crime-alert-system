import '../config/env.js';
import bcrypt from 'bcryptjs';
import { pool } from '../config/db.js';

const [, , email, password, role = 'moderator'] = process.argv;

if (!email || !password || !['moderator', 'security', 'admin'].includes(role)) {
  console.log('Usage: node src/db/seed.js <email> <password> [moderator|security|admin]');
  process.exit(1);
}

try {
  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role`,
    [email.toLowerCase().trim(), hash, role]
  );
  console.log(`Saved ${role}: ${email}`);
} catch (err) {
  console.error('Seed failed:', err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}