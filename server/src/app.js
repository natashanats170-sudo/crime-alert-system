import './config/env.js';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import reports from './routes/reports.js';
import map from './routes/map.js';
import auth from './routes/auth.js';
import moderation from './routes/moderation.js';
import subscriptions from './routes/subscriptions.js';
import stats from './routes/stats.js';

const app = express();

app.set('trust proxy', 1); // needed behind Render/Railway so rate limiting sees the real client
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_ORIGIN }));
app.use(express.json({ limit: '10kb' }));

app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
app.use('/api/reports', reports);
app.use('/api/map', map);
app.use('/api/auth', auth);
app.use('/api/moderation', moderation);
app.use('/api/subscriptions', subscriptions);
app.use('/api/stats', stats);

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// Error handler: logs only the error message, never the request.
app.use((err, req, res, next) => {
  const status = err.status && err.status < 500 ? err.status : 500;
  if (status === 500) console.error('Server error:', err.message);
  res.status(status).json({ error: status === 500 ? 'Server error' : 'Bad request' });
});

export default app;