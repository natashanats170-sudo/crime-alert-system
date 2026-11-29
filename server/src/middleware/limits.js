import '../config/env.js';
import rateLimit from 'express-rate-limit';

export const reportLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: Number(process.env.REPORT_LIMIT_PER_HOUR) || 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many reports from this connection. Please try again later.' },
});

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.LOGIN_LIMIT_PER_15MIN) || 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts. Please try again later.' },
});