import crypto from 'crypto';
import type express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../..');

function readFirebaseProjectId(): string {
  try {
    const cfgPath = path.join(PROJECT_ROOT, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
      if (parsed.projectId) return parsed.projectId;
    }
  } catch {
    // fallback below
  }
  return process.env.FIREBASE_PROJECT_ID || '';
}

const FIREBASE_PROJECT_ID = readFirebaseProjectId();
const ADMIN_EMAIL = (process.env.ADMIN_EMAIL || 'chomarselemanej@gmail.com').toLowerCase();

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  isAdmin: boolean;
}

export interface SecurityEvent {
  id: string;
  timestamp: string;
  type:
    | 'AUTH_DENIED'
    | 'ADMIN_FORBIDDEN'
    | 'RATE_LIMIT'
    | 'CSRF_BLOCKED'
    | 'CORS_BLOCKED'
    | 'INVALID_PAYLOAD'
    | 'EXPOSED_FILE_BLOCKED';
  ip: string;
  method: string;
  path: string;
  reason: string;
}

const securityEvents: SecurityEvent[] = [];

export function logSecurityEvent(
  event: Omit<SecurityEvent, 'id' | 'timestamp'>
): void {
  const entry: SecurityEvent = {
    id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    ...event,
  };
  securityEvents.unshift(entry);
  if (securityEvents.length > 200) {
    securityEvents.length = 200;
  }
  console.warn(`[SECURITY:${entry.type}] ${entry.method} ${entry.path} (${entry.ip}) - ${entry.reason}`);
}

export function getSecurityEvents(): SecurityEvent[] {
  return [...securityEvents];
}

// ============== GOOGLE FIREBASE X.509 PUBLIC CERTS & ID TOKEN VERIFIER ==============
let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  if (Date.now() < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Falha ao obter certificados públicos Firebase.');
  }
  const cacheControl = resp.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedCerts = (await resp.json()) as Record<string, string>;
  certsExpiresAt = Date.now() + Math.max(60, maxAgeSec) * 1000;
  return cachedCerts;
}

function decodeBase64Url(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (normalized.length % 4)) % 4;
  return Buffer.from(normalized + '='.repeat(padLen), 'base64');
}

export async function verifyFirebaseIdToken(
  token: string
): Promise<VerifiedFirebaseUser | null> {
  if (!token || !FIREBASE_PROJECT_ID) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;

  try {
    const header = JSON.parse(decodeBase64Url(parts[0]).toString('utf-8')) as {
      alg?: string;
      kid?: string;
    };
    const payload = JSON.parse(decodeBase64Url(parts[1]).toString('utf-8')) as {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
    };

    if (header.alg !== 'RS256' || !header.kid) return null;
    const certs = await getFirebasePublicCerts();
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${parts[0]}.${parts[1]}`);
    verifier.end();
    const validSig = verifier.verify(cert, decodeBase64Url(parts[2]));
    if (!validSig) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (
      payload.aud !== FIREBASE_PROJECT_ID ||
      payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}` ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300
    ) {
      return null;
    }

    const email = String(payload.email || '').toLowerCase();
    const emailVerified = Boolean(payload.email_verified);
    return {
      uid: payload.sub,
      email,
      emailVerified,
      isAdmin: emailVerified && email === ADMIN_EMAIL,
    };
  } catch {
    return null;
  }
}

export async function extractVerifiedUser(
  req: express.Request
): Promise<VerifiedFirebaseUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return verifyFirebaseIdToken(token);
}

export async function requireAdmin(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): Promise<void> {
  const user = await extractVerifiedUser(req);
  const ip = getClientIp(req);
  if (!user) {
    logSecurityEvent({
      type: 'AUTH_DENIED',
      ip,
      method: req.method,
      path: req.originalUrl,
      reason: 'Missing or invalid Bearer ID token on admin endpoint.',
    });
    res.status(401).json({ error: 'Autenticação obrigatória.' });
    return;
  }
  if (!user.isAdmin) {
    logSecurityEvent({
      type: 'ADMIN_FORBIDDEN',
      ip,
      method: req.method,
      path: req.originalUrl,
      reason: `Non-admin UID (${user.uid}) attempted privileged route.`,
    });
    res.status(403).json({ error: 'Acesso reservado ao administrador verificado.' });
    return;
  }
  (req as express.Request & { verifiedUser?: VerifiedFirebaseUser }).verifiedUser = user;
  next();
}

export function getClientIp(req: express.Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

// ============== HTTPS, SECURITY HEADERS, CORS, CSRF & EXPOSED FILES ==============
export function httpsAndHeadersMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const proto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const host = String(req.headers.host || '');
  const isLocal = host.startsWith('localhost') || host.startsWith('127.0.0.1');

  if (process.env.NODE_ENV === 'production' && proto === 'http' && !isLocal && host) {
    res.redirect(301, `https://${host}${req.originalUrl}`);
    return;
  }

  if (process.env.NODE_ENV === 'production' || proto === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-XSS-Protection', '0');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(self)');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://apis.google.com https://accounts.google.com https://www.gstatic.com https://www.googletagmanager.com",
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com data:",
      "img-src 'self' data: blob: https:",
      "connect-src 'self' https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com https://*.googleapis.com https://*.firebaseio.com https://*.firebaseapp.com https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com https://accounts.google.com",
      "frame-src 'self' https://accounts.google.com https://*.firebaseapp.com",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
    ].join('; ')
  );

  next();
}

export function blockExposedFilesMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const cleanPath = req.path.toLowerCase();
  const isViteModuleImport =
    process.env.NODE_ENV !== 'production' && Object.prototype.hasOwnProperty.call(req.query, 'import');

  if (cleanPath === '/firebase-applet-config.json' && isViteModuleImport) {
    next();
    return;
  }

  const blockedPatterns = [
    /^\/\.(?!well-known)/,
    /^\/(server\.ts|package\.json|package-lock\.json|bun\.lock|tsconfig\.json|vite\.config\.ts)$/,
    /^\/(firebase-blueprint\.json|firebase-applet-config\.json|firestore\.rules|firestore\.rules\.test\.ts|security_spec\.md|walkthrough\.md|eslint\.config\.mjs)$/,
  ];
  if (blockedPatterns.some((re) => re.test(cleanPath))) {
    logSecurityEvent({
      type: 'EXPOSED_FILE_BLOCKED',
      ip: getClientIp(req),
      method: req.method,
      path: req.originalUrl,
      reason: 'Blocked request to sensitive internal or dotfile path.',
    });
    res.status(404).send('Not found');
    return;
  }
  next();
}

function getAllowedOrigins(req: express.Request): Set<string> {
  const allowed = new Set<string>([
    'http://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  const host = req.headers.host;
  if (host) {
    allowed.add(`https://${host}`);
    allowed.add(`http://${host}`);
  }
  const forwardedHost = req.headers['x-forwarded-host'];
  if (typeof forwardedHost === 'string' && forwardedHost) {
    for (const fh of forwardedHost.split(',')) {
      const trimmed = fh.trim();
      if (trimmed) {
        allowed.add(`https://${trimmed}`);
        allowed.add(`http://${trimmed}`);
      }
    }
  }
  const appUrl = process.env.APP_URL;
  if (appUrl && appUrl.startsWith('http')) {
    try {
      allowed.add(new URL(appUrl).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }
  return allowed;
}

export function strictCorsAndCsrfMiddleware(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction
): void {
  const origin = req.headers.origin;
  const allowed = getAllowedOrigins(req);

  if (origin) {
    if (!allowed.has(origin)) {
      logSecurityEvent({
        type: 'CORS_BLOCKED',
        ip: getClientIp(req),
        method: req.method,
        path: req.originalUrl,
        reason: `Disallowed origin: ${origin}`,
      });
      res.status(403).json({ error: 'Origem não autorizada (CORS).' });
      return;
    }
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  }

  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }

  // CSRF check on mutating API calls (server-to-server webhooks verify x-webhook-secret directly)
  const isWebhookCallback =
    req.path.startsWith('/payments/webhook/') ||
    req.originalUrl.startsWith('/api/payments/webhook/');
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method);
  if (isMutation && !isWebhookCallback) {
    const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '));
    const hasCustomHeader = Boolean(req.headers['x-requested-with']);
    const refererOrigin = (() => {
      try {
        return req.headers.referer ? new URL(req.headers.referer).origin : null;
      } catch {
        return null;
      }
    })();

    const sameOriginValid =
      (origin && allowed.has(origin)) || (refererOrigin && allowed.has(refererOrigin));

    if (!sameOriginValid && !hasBearer && !hasCustomHeader) {
      logSecurityEvent({
        type: 'CSRF_BLOCKED',
        ip: getClientIp(req),
        method: req.method,
        path: req.originalUrl,
        reason: 'Missing same-origin header, Bearer token, or X-Requested-With on mutation.',
      });
      res.status(403).json({ error: 'Falha na verificação de segurança CSRF.' });
      return;
    }
  }

  next();
}

// ============== RATE LIMITER ==============
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  label: string;
}) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return (req: express.Request, res: express.Response, next: express.NextFunction): void => {
    const ip = getClientIp(req);
    const key = `${options.label}:${ip}`;
    const now = Date.now();
    const record = hits.get(key);

    if (!record || now > record.resetAt) {
      hits.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    if (record.count >= options.maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      logSecurityEvent({
        type: 'RATE_LIMIT',
        ip,
        method: req.method,
        path: req.originalUrl,
        reason: `Exceeded ${options.maxRequests} req/${options.windowMs}ms on ${options.label}.`,
      });
      res.status(429).json({
        error: 'Muitas requisições em pouco tempo. Aguarde alguns segundos e tente novamente.',
      });
      return;
    }

    record.count += 1;
    next();
  };
}

// ============== PAYLOAD SANITIZATION & PROTOTYPE / NOSQL OPERATOR GUARD ==============
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function hasDangerousKeys(value: unknown, depth = 0): boolean {
  if (depth > 10 || value === null || typeof value !== 'object') return false;
  if (Array.isArray(value)) {
    return value.some((item) => hasDangerousKeys(item, depth + 1));
  }
  for (const key of Object.keys(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key) || key.startsWith('$')) {
      return true;
    }
    if (hasDangerousKeys((value as Record<string, unknown>)[key], depth + 1)) {
      return true;
    }
  }
  return false;
}

export function isValidSafeImageDataUrl(value: string, maxLength = 400000): boolean {
  if (!value) return true;
  if (value.length > maxLength) return false;
  return /^data:image\/(png|jpeg|webp|svg\+xml);(base64|utf8),/i.test(value);
}

export function clampString(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, maxLen);
}
