import request from 'supertest';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { pool } from '../src/config/db.js';
import { findSubscribersNear } from '../src/services/alertEngine.js';

const schemaSql = fs.readFileSync(path.join(process.cwd(), 'src/db/schema.sql'), 'utf8');

const report = (over = {}) => ({
  incident_type: 'theft',
  lat: -1.286,
  lng: 36.817,
  occurred_at: new Date().toISOString(),
  ...over,
});

let modToken;
let secToken;

async function makeUser(email, role) {
  const hash = await bcrypt.hash('Passw0rd!', 4);
  await pool.query(
    `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3)
     ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash, role = EXCLUDED.role`,
    [email, hash, role]
  );
  const res = await request(app).post('/api/auth/login').send({ email, password: 'Passw0rd!' });
  return res.body.token;
}

beforeAll(async () => {
  await pool.query(schemaSql);
  modToken = await makeUser('mod@test.local', 'moderator');
  secToken = await makeUser('sec@test.local', 'security');
});

beforeEach(async () => {
  await pool.query('TRUNCATE reports, subscribers, moderation_log RESTART IDENTITY CASCADE');
});

afterAll(async () => {
  await pool.end();
});

describe('general', () => {
  test('health check responds', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
  });

  test('unknown API routes return 404', async () => {
    const res = await request(app).get('/api/nothing-here');
    expect(res.status).toBe(404);
  });

  test('malformed JSON returns 400', async () => {
    const res = await request(app).post('/api/reports').set('Content-Type', 'application/json').send('{bad json');
    expect(res.status).toBe(400);
  });
});

describe('POST /api/reports', () => {
  test('accepts a valid anonymous report and returns no id', async () => {
    const res = await request(app).post('/api/reports').send(report());
    expect(res.status).toBe(201);
    expect(res.body).not.toHaveProperty('id');
  });

  test('rejects an unknown incident type', async () => {
    const res = await request(app).post('/api/reports').send(report({ incident_type: 'alien' }));
    expect(res.status).toBe(400);
  });

  test('rejects unexpected fields such as ip', async () => {
    const res = await request(app).post('/api/reports').send({ ...report(), ip: '1.2.3.4' });
    expect(res.status).toBe(400);
  });

  test('rejects a description over 280 characters', async () => {
    const res = await request(app).post('/api/reports').send(report({ description: 'x'.repeat(281) }));
    expect(res.status).toBe(400);
  });

  test('rejects impossible coordinates', async () => {
    const res = await request(app).post('/api/reports').send(report({ lat: 200 }));
    expect(res.status).toBe(400);
  });

  test('rejects a malformed time', async () => {
    const res = await request(app).post('/api/reports').send(report({ occurred_at: 'yesterday' }));
    expect(res.status).toBe(400);
  });

  test('stores no IP address or device data', async () => {
    await request(app)
      .post('/api/reports')
      .set('User-Agent', 'TestAgent/1.0')
      .set('X-Forwarded-For', '9.9.9.9')
      .send(report());
    const { rows } = await pool.query('SELECT * FROM reports');
    expect(Object.keys(rows[0]).sort()).toEqual([
      'created_at', 'description', 'expires_at', 'flag_reason', 'id',
      'incident_type', 'location', 'occurred_at', 'status', 'verified_at',
    ]);
    const text = JSON.stringify(rows);
    expect(text).not.toContain('9.9.9.9');
    expect(text).not.toContain('TestAgent');
  });

  test('blurs the stored location to 3 decimals', async () => {
    await request(app).post('/api/reports').send(report({ lat: -1.286389, lng: 36.817223 }));
    const { rows } = await pool.query(
      'SELECT ST_Y(location::geometry) AS lat, ST_X(location::geometry) AS lng FROM reports'
    );
    expect(rows[0].lat).toBeCloseTo(-1.286, 6);
    expect(rows[0].lng).toBeCloseTo(36.817, 6);
  });

  test('leaves a normal report pending', async () => {
    await request(app).post('/api/reports').send(report());
    const { rows } = await pool.query('SELECT status, flag_reason FROM reports');
    expect(rows[0].status).toBe('pending');
    expect(rows[0].flag_reason).toBeNull();
  });

  test('flags a possible duplicate', async () => {
    await request(app).post('/api/reports').send(report());
    await request(app).post('/api/reports').send(report());
    const { rows } = await pool.query('SELECT status, flag_reason FROM reports ORDER BY id');
    expect(rows[0].status).toBe('pending');
    expect(rows[1].status).toBe('flagged');
    expect(rows[1].flag_reason).toContain('possible duplicate');
  });

  test('flags reports outside the pilot area', async () => {
    await request(app).post('/api/reports').send(report({ lat: 10, lng: 10 }));
    const { rows } = await pool.query('SELECT status, flag_reason FROM reports');
    expect(rows[0].status).toBe('flagged');
    expect(rows[0].flag_reason).toContain('outside pilot area');
  });

  test('flags reports dated in the future', async () => {
    const future = new Date(Date.now() + 3600000).toISOString();
    await request(app).post('/api/reports').send(report({ occurred_at: future }));
    const { rows } = await pool.query('SELECT status FROM reports');
    expect(rows[0].status).toBe('flagged');
  });
});

describe('authentication and roles', () => {
  test('rejects a wrong password', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'mod@test.local', password: 'nope' });
    expect(res.status).toBe(401);
  });

  test('returns a token and role for correct credentials', async () => {
    const res = await request(app).post('/api/auth/login').send({ email: 'mod@test.local', password: 'Passw0rd!' });
    expect(res.status).toBe(200);
    expect(res.body.role).toBe('moderator');
    expect(typeof res.body.token).toBe('string');
  });

  test('moderation queue needs a login', async () => {
    const res = await request(app).get('/api/moderation/queue');
    expect(res.status).toBe(401);
  });

  test('a forged token is rejected', async () => {
    const res = await request(app).get('/api/moderation/queue').set('Authorization', 'Bearer not-a-real-token');
    expect(res.status).toBe(401);
  });

  test('security viewers cannot open the moderation queue', async () => {
    const res = await request(app).get('/api/moderation/queue').set('Authorization', `Bearer ${secToken}`);
    expect(res.status).toBe(403);
  });

  test('moderators can open the moderation queue', async () => {
    const res = await request(app).get('/api/moderation/queue').set('Authorization', `Bearer ${modToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  test('security viewers can read statistics', async () => {
    const res = await request(app).get('/api/stats').set('Authorization', `Bearer ${secToken}`);
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('byType');
  });

  test('statistics need a login', async () => {
    const res = await request(app).get('/api/stats');
    expect(res.status).toBe(401);
  });
});

describe('moderation and the public map', () => {
  const review = (id, action) =>
    request(app).patch(`/api/moderation/${id}`).set('Authorization', `Bearer ${modToken}`).send({ action });

  test('pending reports are not on the public map', async () => {
    await request(app).post('/api/reports').send(report());
    const res = await request(app).get('/api/map/incidents');
    expect(res.body).toHaveLength(0);
  });

  test('verified reports appear on the map without a description', async () => {
    await request(app).post('/api/reports').send(report({ description: 'secret detail' }));
    const { rows } = await pool.query('SELECT id FROM reports');
    await review(rows[0].id, 'verify').expect(200);
    const res = await request(app).get('/api/map/incidents');
    expect(res.body).toHaveLength(1);
    expect(res.body[0].incident_type).toBe('theft');
    expect(res.body[0]).not.toHaveProperty('description');
  });

  test('rejected reports never appear on the map', async () => {
    await request(app).post('/api/reports').send(report());
    const { rows } = await pool.query('SELECT id FROM reports');
    await review(rows[0].id, 'reject').expect(200);
    const res = await request(app).get('/api/map/incidents');
    expect(res.body).toHaveLength(0);
  });

  test('a report cannot be reviewed twice', async () => {
    await request(app).post('/api/reports').send(report());
    const { rows } = await pool.query('SELECT id FROM reports');
    await review(rows[0].id, 'verify').expect(200);
    await review(rows[0].id, 'verify').expect(404);
  });

  test('moderator decisions are logged', async () => {
    await request(app).post('/api/reports').send(report());
    const { rows } = await pool.query('SELECT id FROM reports');
    await review(rows[0].id, 'verify').expect(200);
    const log = await pool.query('SELECT moderator_id, action FROM moderation_log');
    expect(log.rows).toHaveLength(1);
    expect(log.rows[0].action).toBe('verify');
    expect(log.rows[0].moderator_id).not.toBeNull();
  });

  test('hotspots group nearby verified incidents into one cell', async () => {
    await request(app).post('/api/reports').send(report({ lat: -1.286, lng: 36.817 }));
    await request(app).post('/api/reports').send(report({ lat: -1.287, lng: 36.817, incident_type: 'mugging' }));
    const { rows } = await pool.query('SELECT id FROM reports ORDER BY id');
    await review(rows[0].id, 'verify').expect(200);
    await review(rows[1].id, 'verify').expect(200);
    const res = await request(app).get('/api/map/hotspots');
    expect(res.body).toHaveLength(1);
    expect(res.body[0].count).toBe(2);
  });
});

describe('subscriptions and alert selection', () => {
  const sms = (phone, lat, lng) =>
    request(app).post('/api/subscriptions').send({ channel: 'sms', phone, lat, lng, radius_m: 1000 });

  test('rejects an invalid phone number', async () => {
    const res = await sms('0712345678', -1.286, 36.817);
    expect(res.status).toBe(400);
  });

  test('rejects a push token that is too short', async () => {
    const res = await request(app)
      .post('/api/subscriptions')
      .send({ channel: 'push', fcm_token: 'abc', lat: -1.286, lng: 36.817 });
    expect(res.status).toBe(400);
  });

  test('accepts a valid SMS subscription', async () => {
    const res = await sms('+254711000001', -1.286, 36.817);
    expect(res.status).toBe(201);
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM subscribers');
    expect(rows[0].n).toBe(1);
  });

  test('the same phone twice updates instead of duplicating', async () => {
    await sms('+254711000001', -1.286, 36.817);
    await sms('+254711000001', -1.3, 36.9);
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM subscribers');
    expect(rows[0].n).toBe(1);
  });

  test('alert engine selects only subscribers inside their radius', async () => {
    await sms('+254711000001', -1.286, 36.817); // right at the incident
    await sms('+254711000002', -1.2, 36.7); // roughly 15 km away
    await request(app).post('/api/reports').send(report());
    const { rows } = await pool.query('SELECT id FROM reports');
    const found = await findSubscribersNear(rows[0].id);
    expect(found.map((s) => s.phone)).toEqual(['+254711000001']);
  });

  test('alert engine respects the daily alert cap', async () => {
    await sms('+254711000001', -1.286, 36.817);
    await pool.query('UPDATE subscribers SET alerts_today = max_alerts_per_day');
    await request(app).post('/api/reports').send(report());
    const { rows } = await pool.query('SELECT id FROM reports');
    expect(await findSubscribersNear(rows[0].id)).toEqual([]);
  });
});

describe('false-report detection (Objective 3: at least 80 percent)', () => {
  test('flags at least 80 percent of fake reports and none of the genuine ones', async () => {
    const hour = 3600000;

    // 10 genuine reports in different places, at different times.
    const genuine = [];
    for (let i = 0; i < 10; i++) {
      genuine.push(
        report({
          incident_type: i % 2 ? 'mugging' : 'theft',
          lat: -1.2 - i * 0.012,
          lng: 36.7 + i * 0.02,
          occurred_at: new Date(Date.now() - (i + 1) * 2 * hour).toISOString(),
        })
      );
    }

    // 10 fake reports: 4 duplicates, 3 outside the area, 3 dated in the future.
    const fakes = [
      ...genuine.slice(0, 4).map((g) => ({ ...g })),
      report({ lat: 10, lng: 10 }),
      report({ lat: 40.7, lng: -74 }),
      report({ lat: -33.9, lng: 18.4 }),
      ...[1, 2, 3].map((n) =>
        report({ lat: -1.35 + n * 0.001, lng: 36.9, occurred_at: new Date(Date.now() + n * hour).toISOString() })
      ),
    ];

    const lastStatus = async () =>
      (await pool.query('SELECT status FROM reports ORDER BY id DESC LIMIT 1')).rows[0].status;

    let genuineFlagged = 0;
    for (const g of genuine) {
      await request(app).post('/api/reports').send(g).expect(201);
      if ((await lastStatus()) === 'flagged') genuineFlagged++;
    }

    let caught = 0;
    for (const f of fakes) {
      await request(app).post('/api/reports').send(f).expect(201);
      if ((await lastStatus()) === 'flagged') caught++;
    }

    console.log(`False-report detection: ${caught} of ${fakes.length} caught`);
    expect(genuineFlagged).toBe(0);
    expect(caught / fakes.length).toBeGreaterThanOrEqual(0.8);
  });
});
