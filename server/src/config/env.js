import dotenv from 'dotenv';

// Tests use .env.test, everything else uses .env.
// On Render/Railway there is no .env file; real environment variables are used instead.
dotenv.config({ path: process.env.NODE_ENV === 'test' ? '.env.test' : '.env' });

for (const key of ['DATABASE_URL', 'JWT_SECRET', 'PILOT_BBOX']) {
  if (!process.env[key]) {
    throw new Error(`Missing environment variable: ${key}`);
  }
}