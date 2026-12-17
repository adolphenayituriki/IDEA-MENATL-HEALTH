import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { randomId } from '../utils/crypto.js';

export type SessionKind = 'anon' | 'registered';
export type Role = 'user' | 'counsellor' | 'admin';

interface SessionPayload {
  sub: string;
  kind: SessionKind;
  role: Role;
}

const COOKIE_NAME = 'urumuri_session';

function signSession(payload: SessionPayload): string {
  return jwt.sign(payload, env.JWT_SECRET, { expiresIn: '365d' });
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    maxAge: 365 * 24 * 60 * 60 * 1000,
    path: '/'
  });
}

function readToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) return header.slice(7);
  return (req.cookies as Record<string, string> | undefined)?.[COOKIE_NAME] || null;
}

function startAnonymousSession(req: Request, res: Response): void {
  const publicId = randomId();
  const token = signSession({ sub: publicId, kind: 'anon', role: 'user' });
  setSessionCookie(res, token);
  req.ownerId = publicId;
  req.anonId = publicId;
  req.userRole = 'user';
}

export async function attachIdentity(req: Request, res: Response, next: NextFunction): Promise<void> {
  const token = readToken(req);
  if (!token) {
    startAnonymousSession(req, res);
    return next();
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as SessionPayload;
    if (payload.kind === 'anon') {
      req.ownerId = payload.sub;
      req.anonId = payload.sub;
      req.userRole = 'user';
      return next();
    }

    const user = await User.findOne({ publicId: payload.sub, deletedAt: null }).select('+pinHash').lean();
    // A paused staff account is signed out on its next request.
    if (!user || user.disabledAt) {
      startAnonymousSession(req, res);
      return next();
    }

    req.ownerId = user.publicId;
    req.userId = user.publicId;
    req.userRole = user.role;
    req.pinProtected = Boolean(user.pinHash);
    if (req.pinProtected && hasValidUnlock(req, user.publicId)) {
      req.unlocked = true;
      // Sliding timeout: each request while unlocked keeps the device unlocked a little longer.
      grantUnlock(res, user.publicId);
    }
    return next();
  } catch {
    startAnonymousSession(req, res);
    return next();
  }
}

export function upgradeToRegistered(res: Response, publicId: string, role: Role = 'user'): void {
  setSessionCookie(res, signSession({ sub: publicId, kind: 'registered', role }));
}

export function clearSession(res: Response): void {
  res.clearCookie(COOKIE_NAME, { path: '/' });
  clearUnlock(res);
}

// PIN lock. A separate short-lived cookie proves the PIN was entered recently on this device.
// It has no maxAge, so it also ends when the browser is closed.
const UNLOCK_COOKIE = 'urumuri_unlock';
export const UNLOCK_IDLE_MINUTES = 15;

function hasValidUnlock(req: Request, publicId: string): boolean {
  const token = (req.cookies as Record<string, string> | undefined)?.[UNLOCK_COOKIE];
  if (!token) return false;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as { sub?: string; kind?: string };
    return payload.kind === 'unlock' && payload.sub === publicId;
  } catch {
    return false;
  }
}

export function grantUnlock(res: Response, publicId: string): void {
  const token = jwt.sign({ sub: publicId, kind: 'unlock' }, env.JWT_SECRET, { expiresIn: `${UNLOCK_IDLE_MINUTES}m` });
  res.cookie(UNLOCK_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.NODE_ENV === 'production',
    path: '/'
  });
}

export function clearUnlock(res: Response): void {
  res.clearCookie(UNLOCK_COOKIE, { path: '/' });
}

/** Personal data stays closed on a PIN-protected account until the PIN is entered on this device. */
export function requireUnlocked(req: Request, res: Response, next: NextFunction): void {
  if (req.pinProtected && !req.unlocked) {
    res.status(423).json({ message: 'Enter your PIN to open your space.', code: 'pin_locked' });
    return;
  }
  next();
}

export function requireRegistered(req: Request, res: Response, next: NextFunction): void {
  if (!req.userId) {
    res.status(401).json({ message: 'Create an optional account to use this feature.' });
    return;
  }
  next();
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.userRole || !roles.includes(req.userRole)) {
      res.status(403).json({ message: 'Forbidden' });
      return;
    }
    next();
  };
}
