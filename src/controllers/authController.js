import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getDb } from '../config/db.js';
import { env } from '../config/env.js';
import {
  AppError,
  validateLoginInput,
  validateRegisterInput,
} from '../utils/validators.js';

function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function setAuthCookie(res, token) {
  res.cookie('token', token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });
}

export function register(req, res, next) {
  try {
    const { name, email, student_id, password } = validateRegisterInput(req.body);
    const db = getDb();

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      throw new AppError(409, 'An account with this email address already exists.');
    }

    const passwordHash = bcrypt.hashSync(password, 10);
    const result = db
      .prepare(
        `INSERT INTO users (name, email, student_id, password_hash, role)
         VALUES (?, ?, ?, ?, 'student')`
      )
      .run(name, email, student_id, passwordHash);

    const user = db
      .prepare('SELECT id, name, email, student_id, role, created_at FROM users WHERE id = ?')
      .get(Number(result.lastInsertRowid));

    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(201).json({
      success: true,
      message: 'Registration successful.',
      user,
      token,
    });
  } catch (err) {
    return next(err);
  }
}

export function login(req, res, next) {
  try {
    const { email, password } = validateLoginInput(req.body);
    const db = getDb();

    const record = db
      .prepare(
        'SELECT id, name, email, student_id, password_hash, role, created_at FROM users WHERE email = ?'
      )
      .get(email);

    if (!record || !bcrypt.compareSync(password, record.password_hash)) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const { password_hash: _ignored, ...user } = record;
    const token = signToken(user);
    setAuthCookie(res, token);

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      user,
      token,
    });
  } catch (err) {
    return next(err);
  }
}

export function logout(_req, res) {
  res.clearCookie('token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
  });
  return res.status(200).json({
    success: true,
    message: 'Logged out successfully.',
  });
}

export function getMe(req, res) {
  return res.status(200).json({
    success: true,
    user: req.user,
  });
}
