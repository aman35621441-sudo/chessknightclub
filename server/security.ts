import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { serverConfig } from './config.ts';

export type UserRole =
  | 'player'
  | 'admin'
  | 'finance'
  | 'marketing'
  | 'tournament_manager'
  | 'coach'
  | 'custom';

export type PanelPermission =
  | 'players'
  | 'tournaments'
  | 'registrations'
  | 'finance'
  | 'inquiries'
  | 'academy'
  | 'announcements'
  | 'cms'
  | 'certificates'
  | 'reports'
  | 'settings'
  | 'audit_logs'
  | 'team';

export const ALL_PANEL_PERMISSIONS: PanelPermission[] = [
  'players',
  'tournaments',
  'registrations',
  'finance',
  'inquiries',
  'academy',
  'announcements',
  'cms',
  'certificates',
  'reports',
  'settings',
  'audit_logs',
  'team',
];

export const ROLE_DEFAULT_PERMISSIONS: Record<
  Exclude<UserRole, 'player'>,
  PanelPermission[]
> = {
  admin: ALL_PANEL_PERMISSIONS,
  finance: ['finance', 'registrations', 'players', 'reports'],
  marketing: ['announcements', 'cms', 'inquiries', 'reports'],
  tournament_manager: ['tournaments', 'registrations', 'players', 'certificates', 'reports'],
  coach: ['academy', 'players'],
  custom: [],
};

export interface AuthTokenPayload {
  sub: string;
  email: string;
  username?: string;
  fullName?: string;
  role: UserRole;
  panelPermissions: PanelPermission[];
  ckcPlayerId: string;
  iat: number;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  auth?: AuthTokenPayload;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

function base64UrlDecode(input: string): string {
  const padded = input + '='.repeat((4 - (input.length % 4)) % 4);
  return Buffer.from(
    padded.replaceAll('-', '+').replaceAll('_', '/'),
    'base64'
  ).toString('utf8');
}

export function signAuthToken(
  payload: Omit<AuthTokenPayload, 'iat' | 'exp'>,
  ttlSeconds = 60 * 60 * 24 * 7
): string {
  const now = Math.floor(Date.now() / 1000);
  const fullPayload: AuthTokenPayload = {
    ...payload,
    iat: now,
    exp: now + ttlSeconds,
  };
  const headerSegment = base64UrlEncode(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' })
  );
  const payloadSegment = base64UrlEncode(JSON.stringify(fullPayload));
  const data = `${headerSegment}.${payloadSegment}`;
  const sig = base64UrlEncode(
    crypto.createHmac('sha256', serverConfig.jwtSecret).update(data).digest()
  );
  return `${data}.${sig}`;
}

export function verifyAuthToken(token: string): AuthTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [headerSeg, payloadSeg, sigSeg] = parts;
  const data = `${headerSeg}.${payloadSeg}`;
  const expectedSig = base64UrlEncode(
    crypto.createHmac('sha256', serverConfig.jwtSecret).update(data).digest()
  );

  const actualBuf = Buffer.from(sigSeg);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    actualBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(actualBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const parsed = JSON.parse(base64UrlDecode(payloadSeg)) as AuthTokenPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    if (!Array.isArray(parsed.panelPermissions)) {
      parsed.panelPermissions = [];
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    return header.slice(7).trim() || null;
  }
  const queryToken = typeof req.query.token === 'string' ? req.query.token.trim() : '';
  return queryToken || null;
}

export function attachAuthOptional(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  if (token) {
    const decoded = verifyAuthToken(token);
    if (decoded) {
      req.auth = decoded;
    }
  }
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const decoded = verifyAuthToken(token);
  if (!decoded) {
    res.status(401).json({ error: 'Invalid or expired authentication token.' });
    return;
  }
  req.auth = decoded;
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!allowedRoles.includes(req.auth.role)) {
      res.status(403).json({
        error: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
      return;
    }
    next();
  };
}

export function hasAnyPanelAccess(auth?: AuthTokenPayload): boolean {
  if (!auth) return false;
  if (auth.role === 'admin') return true;
  if (auth.role !== 'player') return true;
  return auth.panelPermissions.length > 0;
}

export function hasPanelPermission(
  auth: AuthTokenPayload | undefined,
  permission: PanelPermission
): boolean {
  if (!auth) return false;
  if (auth.role === 'admin') return true;
  return auth.panelPermissions.includes(permission);
}

export function requireAnyPanelAccess(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): void {
  if (!req.auth) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  if (!hasAnyPanelAccess(req.auth)) {
    res.status(403).json({ error: 'Panel access required.' });
    return;
  }
  next();
}

export function requirePanelPermission(permission: PanelPermission) {
  return (
    req: AuthenticatedRequest,
    res: Response,
    next: NextFunction
  ): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!hasPanelPermission(req.auth, permission)) {
      res.status(403).json({
        error: `Access denied. Missing panel permission: ${permission}.`,
      });
      return;
    }
    next();
  };
}
