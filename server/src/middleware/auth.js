import '../config/env.js';
import jwt from 'jsonwebtoken';

// Usage: router.use(requireRole('moderator', 'admin'))
export const requireRole = (...roles) => (req, res, next) => {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) return res.status(401).json({ error: 'Login required' });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!roles.includes(payload.role)) {
      return res.status(403).json({ error: 'You do not have access to this' });
    }
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired login' });
  }
};