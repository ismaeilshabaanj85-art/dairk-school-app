import test from 'node:test';
import assert from 'node:assert/strict';
import {
  hashPasswordWithSalt,
  verifyPassword,
  sanitizeText,
  sanitizeExcelCell,
  sanitizeUrl,
  evaluateLoginLockout,
  recordFailedAttemptInMap,
  MAX_FAILED_ATTEMPTS,
  createSignedSession,
  verifySignedSession,
} from './security';
import { buildDefaultPermissions } from './permissions';
import type { UserAccount } from '../types/school';

test('hashPasswordWithSalt produces salted SHA-256 and verifies correctly', async () => {
  const hash = await hashPasswordWithSalt('StrongPass!2026');
  assert.ok(hash.includes('$'));
  assert.ok(!hash.includes('StrongPass!2026'));

  assert.equal(await verifyPassword('StrongPass!2026', hash), true);
  assert.equal(await verifyPassword('WrongPass', hash), false);
});

test('sanitizeText, sanitizeExcelCell, and sanitizeUrl neutralize XSS and formula injection', () => {
  assert.equal(sanitizeText('<script>alert(1)</script>أحمد خالد'), 'أحمد خالد');
  assert.equal(sanitizeText('onclick=alert(1) test'), 'alert(1) test');
  assert.equal(sanitizeExcelCell('=CMD|"/C calc"!A0'), 'CMD|"/C calc"!A0');
  assert.equal(sanitizeUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeUrl('https://example.com/file.pdf'), 'https://example.com/file.pdf');
});

test('brute-force shield locks login for 5 minutes after 5 consecutive failures', () => {
  let map = {};
  const t0 = 1_700_000_000_000;
  for (let i = 0; i < MAX_FAILED_ATTEMPTS; i++) {
    map = recordFailedAttemptInMap(map, 'dairak', t0);
  }
  const during = evaluateLoginLockout(map, 'dairak', t0 + 10_000);
  assert.equal(during.locked, true);
  assert.equal(during.remainingSeconds, 290);

  const after = evaluateLoginLockout(map, 'dairak', t0 + 5 * 60 * 1000 + 1000);
  assert.equal(after.locked, false);
  assert.equal(after.attemptsLeft, MAX_FAILED_ATTEMPTS);
});

test('signed session guard detects role and scope tampering immediately', async () => {
  const student: UserAccount = {
    id: 'u-stu-1',
    username: 'student',
    passwordHash: 'salt$hash',
    fullName: 'أحمد إبراهيم خليل',
    role: 'student',
    title: 'طالب',
    active: true,
    studentId: 'stu-1001',
    permissions: buildDefaultPermissions('student'),
    createdAt: '2026-09-01',
  };

  const session = await createSignedSession(student);
  assert.equal((await verifySignedSession(session, student)).valid, true);

  // Tamper role escalation attempt
  const tamperedRole = { ...session, role: 'principal' as const };
  assert.equal((await verifySignedSession(tamperedRole, student)).valid, false);

  // Tamper studentId attempt
  const tamperedScope = { ...session, studentId: 'stu-1002' };
  assert.equal((await verifySignedSession(tamperedScope, student)).valid, false);

  // Tamper MAC directly
  const tamperedMac = { ...session, mac: '0'.repeat(64) };
  assert.equal((await verifySignedSession(tamperedMac, student)).valid, false);
});
