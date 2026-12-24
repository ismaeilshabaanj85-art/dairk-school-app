import type { UserAccount, UserRole } from '../types/school';

/**
 * Pure Web Crypto SHA-256 + Salt hashing, input sanitization,
 * brute-force lockout shield, and session integrity tamper guard.
 * Works across browsers, Capacitor Android WebView, and Node.js.
 */

export async function sha256Hex(message: string): Promise<string> {
  const data = new TextEncoder().encode(message);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function generateSalt(byteLength = 12): string {
  const bytes = new Uint8Array(byteLength);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function hashPasswordWithSalt(password: string, customSalt?: string): Promise<string> {
  const salt = customSalt || generateSalt(10);
  const hash = await sha256Hex(`${salt}::${password}`);
  return `${salt}$${hash}`;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  if (!password || !storedHash || !storedHash.includes('$')) return false;
  const idx = storedHash.indexOf('$');
  const salt = storedHash.slice(0, idx);
  const expected = storedHash.slice(idx + 1);
  if (!salt || !expected) return false;
  const actual = await sha256Hex(`${salt}::${password}`);
  return timingSafeEqualStr(actual, expected);
}

/**
 * Input Sanitization against XSS, HTML injection, and script schemes
 */
export function sanitizeText(input: unknown, maxLength = 500): string {
  if (input === null || input === undefined) return '';
  return String(input)
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]*>/g, '')
    .replace(/javascript\s*:/gi, '')
    .replace(/vbscript\s*:/gi, '')
    .replace(/data\s*:\s*text\/html/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLength);
}

export function sanitizeExcelCell(input: unknown, maxLength = 200): string {
  const clean = sanitizeText(input, maxLength);
  // Neutralize spreadsheet formula injection prefixes (=, +, -, @)
  if (/^[=+\-@\t\r]/.test(clean)) {
    return clean.replace(/^[=+\-@\t\r]+/, '').trim();
  }
  return clean;
}

export function sanitizeUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('./') || trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

/**
 * Anti-Brute-Force Login Shield (5 failed attempts -> 5-minute lockout)
 */
export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // 5 minutes
const LOCKOUT_STORAGE_KEY = 'dairak_auth_shield_v1';

export interface AttemptRecord {
  count: number;
  lockedUntil: number;
}

export type AttemptMap = Record<string, AttemptRecord>;

export function evaluateLoginLockout(
  map: AttemptMap,
  username: string,
  now = Date.now()
): { locked: boolean; remainingSeconds: number; attemptsLeft: number } {
  const key = sanitizeText(username, 64).toLowerCase() || '__device__';
  const entry = map[key];
  const deviceEntry = map['__device__'];
  const effectiveLockedUntil = Math.max(entry?.lockedUntil ?? 0, deviceEntry?.lockedUntil ?? 0);

  if (effectiveLockedUntil > now) {
    return {
      locked: true,
      remainingSeconds: Math.ceil((effectiveLockedUntil - now) / 1000),
      attemptsLeft: 0,
    };
  }

  const count = entry && entry.lockedUntil <= now && entry.lockedUntil > 0 ? 0 : entry?.count ?? 0;
  return {
    locked: false,
    remainingSeconds: 0,
    attemptsLeft: Math.max(0, MAX_FAILED_ATTEMPTS - count),
  };
}

export function recordFailedAttemptInMap(
  map: AttemptMap,
  username: string,
  now = Date.now()
): AttemptMap {
  const key = sanitizeText(username, 64).toLowerCase() || '__device__';
  const next: AttemptMap = { ...map };

  const bump = (k: string) => {
    const prev = next[k];
    const baseCount = prev && prev.lockedUntil > 0 && prev.lockedUntil <= now ? 0 : prev?.count ?? 0;
    const count = baseCount + 1;
    next[k] = {
      count,
      lockedUntil: count >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_DURATION_MS : 0,
    };
  };

  bump(key);
  if (key !== '__device__') bump('__device__');
  return next;
}

export function loadAttemptMap(): AttemptMap {
  try {
    const raw = localStorage.getItem(LOCKOUT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as AttemptMap) : {};
  } catch {
    return {};
  }
}

export function saveAttemptMap(map: AttemptMap): void {
  try {
    localStorage.setItem(LOCKOUT_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export function clearFailedAttempts(username: string): AttemptMap {
  const key = sanitizeText(username, 64).toLowerCase();
  const map = loadAttemptMap();
  delete map[key];
  delete map['__device__'];
  saveAttemptMap(map);
  return map;
}

/**
 * Signed Session Envelope & Role-Tamper Guard
 */
export interface SignedSession {
  userId: string;
  role: UserRole;
  studentId?: string;
  assignedClassesSig: string;
  issuedAt: number;
  nonce: string;
  mac: string;
}

const SESSION_GUARD_PEPPER = 'DAIRAK-SEC-ENVELOPE-2026';

export async function createSignedSession(user: UserAccount): Promise<SignedSession> {
  const assignedClassesSig = [...(user.assignedClasses ?? [])].sort().join('|');
  const nonce = generateSalt(8);
  const issuedAt = Date.now();
  const payload = `${user.id}::${user.role}::${user.studentId ?? ''}::${assignedClassesSig}::${issuedAt}::${nonce}::${SESSION_GUARD_PEPPER}`;
  const mac = await sha256Hex(payload);
  return {
    userId: user.id,
    role: user.role,
    studentId: user.studentId,
    assignedClassesSig,
    issuedAt,
    nonce,
    mac,
  };
}

export async function verifySignedSession(
  session: unknown,
  authoritativeUser: UserAccount | undefined
): Promise<{ valid: boolean; reason?: string }> {
  if (!session || typeof session !== 'object') {
    return { valid: false, reason: 'missing_session' };
  }
  const s = session as Partial<SignedSession>;
  if (!s.userId || !s.role || !s.mac || !s.nonce || typeof s.issuedAt !== 'number') {
    return { valid: false, reason: 'malformed_session' };
  }
  if (!authoritativeUser || !authoritativeUser.active) {
    return { valid: false, reason: 'inactive_or_missing_user' };
  }
  if (s.userId !== authoritativeUser.id || s.role !== authoritativeUser.role) {
    return { valid: false, reason: 'role_tampered' };
  }
  if ((s.studentId ?? '') !== (authoritativeUser.studentId ?? '')) {
    return { valid: false, reason: 'student_scope_tampered' };
  }

  const expectedClassesSig = [...(authoritativeUser.assignedClasses ?? [])].sort().join('|');
  if ((s.assignedClassesSig ?? '') !== expectedClassesSig) {
    return { valid: false, reason: 'class_scope_tampered' };
  }

  const payload = `${s.userId}::${s.role}::${s.studentId ?? ''}::${s.assignedClassesSig ?? ''}::${s.issuedAt}::${s.nonce}::${SESSION_GUARD_PEPPER}`;
  const expectedMac = await sha256Hex(payload);
  if (!timingSafeEqualStr(s.mac, expectedMac)) {
    return { valid: false, reason: 'mac_mismatch' };
  }

  // Max session age: 7 days
  if (Date.now() - s.issuedAt > 7 * 24 * 60 * 60 * 1000) {
    return { valid: false, reason: 'session_expired' };
  }

  return { valid: true };
}
