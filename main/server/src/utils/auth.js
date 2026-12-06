import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { customAlphabet } from 'nanoid';
import { config } from '../config.js';

const nanoid = customAlphabet('0123456789abcdefghijklmnopqrstuvwxyz', 16);

export function newId(prefix = '') {
  return prefix ? `${prefix}_${nanoid()}` : nanoid();
}

export async function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function signToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn, algorithm: 'HS256' }
  );
}

export function signHandoffToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role, email: user.email, purpose: 'interview_handoff' },
    config.jwtSecret,
    { expiresIn: '5m', algorithm: 'HS256' }
  );
}

export function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
}

export function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
    ...(config.cookieDomain ? { domain: config.cookieDomain } : {}),
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
}

export function safeUser(user) {
  if (!user) return null;
  const { password_hash, ...rest } = user;
  return rest;
}
