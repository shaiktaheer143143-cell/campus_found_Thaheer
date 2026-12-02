import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getDb } from '../config/db.js';
import { AppError } from '../utils/validators.js';

export function extractToken(req) {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  if (req.cookies && req.cookies.token) {
    return req.cookies.token;
  }
  return null;
}

function loadUserByToken(token) {
  const payload = jwt.verify(token, env.jwtSecret);
  const db = getDb();
  const user = db
    .prepare('SELECT id, name, email, student_id, role, created_at FROM users WHERE id = ?')
    .get(payload.sub);
  return user || null;
}

export function requireAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      throw new AppError(401, 'Authentication required. Please log in.');
    }
    const user = loadUserByToken(token);
    if (!user) {
      throw new AppError(401, 'Invalid or expired session. Please log in again.');
    }
    req.user = user;
    next();
  } catch (err) {
    if (err instanceof AppError) {
      return next(err);
    }
    return next(new AppError(401, 'Invalid or expired authentication token.'));
  }
}

export function optionalAuth(req, _res, next) {
  try {
    const token = extractToken(req);
    if (token) {
      const user = loadUserByToken(token);
      if (user) req.user = user;
    }
  } catch {
    // Ignore invalid optional tokens
  }
  next();
}

export function requireAdmin(req, _res, next) {
  if (!req.user) {
    return next(new AppError(401, 'Authentication required.'));
  }
  if (req.user.role !== 'admin') {
    return next(new AppError(403, 'Forbidden. Administrator access required.'));
  }
  return next();
}
