import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeArabic,
  matchStudentByArabicName,
  generateStudentQrToken,
  parseStudentQrToken,
  isArrivalLate,
  computeStudentReport,
  buildWhatsAppAlertUrl,
} from './arabicMatch';
import {
  buildDefaultPermissions,
  canAccess,
  canWrite,
  filterStudentsForUser,
  filterGradesForUser,
  filterPaymentsForUser,
} from './permissions';
import type { GradeRecord, PaymentRecord, StudentRecord, UserAccount } from '../types/school';

const sampleStudents: StudentRecord[] = [
  {
    id: 'stu-1',
    code: '1001',
    fullName: 'أحمد إبراهيم خليل',
    className: 'التاسع الأساسي',
    section: 'أ',
    gender: 'male',
    parentName: 'إبراهيم خليل',
    parentPhone: '0944123456',
    academicYear: '2026-2027',
    qrToken: generateStudentQrToken('1001'),
    tuitionTotalUsd: 600,
    tuitionTotalSyp: 6000000,
    excellencePoints: 20,
    behaviorNotesCount: 0,
  },
  {
    id: 'stu-2',
    code: '1002',
    fullName: 'فاطمة مصطفى علي',
    className: 'التاسع الأساسي',
    section: 'أ',
    gender: 'female',
    parentName: 'مصطفى علي',
    parentPhone: '0933987654',
    academicYear: '2026-2027',
    qrToken: generateStudentQrToken('1002'),
    tuitionTotalUsd: 600,
    tuitionTotalSyp: 6000000,
    excellencePoints: 35,
    behaviorNotesCount: 0,
  },
];

test('normalizeArabic standardizes hamza, ta marbuta, alif maqsura, diacritics, and whitespace', () => {
  assert.equal(normalizeArabic('  أَحْمَد   إبراهيم  '), 'احمد ابراهيم');
  assert.equal(normalizeArabic('فاطمة مصطفى على'), 'فاطمه مصطفي علي');
});

test('matchStudentByArabicName resolves spelling variations accurately', () => {
  const m1 = matchStudentByArabicName('احمد ابراهيم خليل', sampleStudents);
  assert.equal(m1.student?.id, 'stu-1');
  assert.equal(m1.status, 'exact');

  const m2 = matchStudentByArabicName('فاطمه مصطفي على', sampleStudents);
  assert.equal(m2.student?.id, 'stu-2');
  assert.equal(m2.status, 'exact');

  const m3 = matchStudentByArabicName('احمد ابراهيم خليلو', sampleStudents);
  assert.equal(m3.student?.id, 'stu-1');
  assert.ok(m3.confidence >= 0.72);

  const m4 = matchStudentByArabicName('اسم غير موجود إطلاقاً', sampleStudents);
  assert.equal(m4.student, null);
  assert.equal(m4.status, 'unmatched');
});

test('QR token generation and verification detects valid vs tampered tokens', () => {
  const token = generateStudentQrToken('1001');
  assert.ok(token.startsWith('DAIRAK-STU-1001-'));

  const validParsed = parseStudentQrToken(token);
  assert.deepEqual(validParsed, { code: '1001', validSignature: true });

  const tamperedParsed = parseStudentQrToken('DAIRAK-STU-1001-DEADBEEF');
  assert.equal(tamperedParsed?.code, '1001');
  assert.equal(tamperedParsed?.validSignature, false);
});

test('isArrivalLate compares gate cutoff time accurately', () => {
  assert.equal(isArrivalLate('07:55', '08:05'), false);
  assert.equal(isArrivalLate('08:05', '08:05'), false);
  assert.equal(isArrivalLate('08:06', '08:05'), true);
});

test('buildWhatsAppAlertUrl formats Syrian phone numbers cleanly', () => {
  const url = buildWhatsAppAlertUrl({
    parentPhone: '0944123456',
    studentName: 'أحمد إبراهيم خليل',
    status: 'present',
    time: '07:50',
    date: '2026-12-24',
  });
  assert.ok(url.startsWith('https://wa.me/963944123456?text='));
});

test('computeStudentReport computes weighted averages, GPA, and class rank', () => {
  const grades: GradeRecord[] = [
    { id: 'g1', studentId: 'stu-1', studentName: 'أحمد', className: 'التاسع الأساسي', subject: 'الرياضيات', term: 'الفصل الأول', type: 'oral', score: 18, maxScore: 20, date: '2026-12-01', recordedBy: 't1', timestamp: 1 },
    { id: 'g2', studentId: 'stu-1', studentName: 'أحمد', className: 'التاسع الأساسي', subject: 'الرياضيات', term: 'الفصل الأول', type: 'quiz', score: 24, maxScore: 30, date: '2026-12-05', recordedBy: 't1', timestamp: 2 },
    { id: 'g3', studentId: 'stu-1', studentName: 'أحمد', className: 'التاسع الأساسي', subject: 'الرياضيات', term: 'الفصل الأول', type: 'exam', score: 45, maxScore: 50, date: '2026-12-10', recordedBy: 't1', timestamp: 3 },
    { id: 'g4', studentId: 'stu-2', studentName: 'فاطمة', className: 'التاسع الأساسي', subject: 'الرياضيات', term: 'الفصل الأول', type: 'exam', score: 49, maxScore: 50, date: '2026-12-10', recordedBy: 't1', timestamp: 4 },
  ];

  const r1 = computeStudentReport(sampleStudents[0], grades, sampleStudents, 'الفصل الأول');
  // Oral 90%*0.2=18, Quiz 80%*0.3=24, Exam 90%*0.5=45 => 87%
  assert.equal(r1.overallPercent, 87);
  assert.equal(r1.rank, 2);
  assert.equal(r1.totalInClass, 2);

  const r2 = computeStudentReport(sampleStudents[1], grades, sampleStudents, 'الفصل الأول');
  assert.equal(r2.overallPercent, 98);
  assert.equal(r2.rank, 1);
});

test('strict role isolation prevents unauthorized access to students, grades, and accounting', () => {
  const supervisor: UserAccount = {
    id: 'u-sup', username: 'sup', passwordHash: 'salt$hash', fullName: 'موجّه', role: 'supervisor', title: 'موجّه', active: true,
    permissions: buildDefaultPermissions('supervisor'), createdAt: '2026-01-01',
  };
  const teacher: UserAccount = {
    id: 'u-tch', username: 'tch', passwordHash: 'salt$hash', fullName: 'مدرّس', role: 'teacher', title: 'مدرّس', active: true,
    assignedClasses: ['البكالوريا العلمي'], assignedSubjects: ['الفيزياء'],
    permissions: buildDefaultPermissions('teacher'), createdAt: '2026-01-01',
  };
  const studentUser: UserAccount = {
    id: 'u-stu', username: 'stu', passwordHash: 'salt$hash', fullName: 'أحمد', role: 'student', title: 'طالب', active: true,
    studentId: 'stu-1', permissions: buildDefaultPermissions('student'), createdAt: '2026-01-01',
  };

  // Supervisor has no accounting or users
  assert.equal(canAccess(supervisor, 'accounting'), false);
  assert.equal(canAccess(supervisor, 'users'), false);
  assert.equal(canWrite(supervisor, 'gate_scanner'), true);

  // Teacher only sees assigned class & subject
  assert.equal(filterStudentsForUser(teacher, sampleStudents).length, 0);
  const grades: GradeRecord[] = [
    { id: 'g1', studentId: 'stu-1', studentName: 'أحمد', className: 'التاسع الأساسي', subject: 'الرياضيات', term: 'الفصل الأول', type: 'exam', score: 45, maxScore: 50, date: '2026-12-10', recordedBy: 't1', timestamp: 1 },
  ];
  assert.equal(filterGradesForUser(teacher, grades).length, 0);

  // Student strictly locked to own studentId
  assert.deepEqual(filterStudentsForUser(studentUser, sampleStudents).map((s) => s.id), ['stu-1']);
  assert.equal(canWrite(studentUser, 'grades'), false);
  const payments: PaymentRecord[] = [
    { id: 'p1', receiptNo: 'R1', studentId: 'stu-1', studentName: 'أحمد', className: 'التاسع الأساسي', amount: 200, currency: 'USD', method: 'نقدي', description: 'قسط', date: '2026-12-01', recordedBy: 'p', timestamp: 1 },
  ];
  assert.equal(filterPaymentsForUser(studentUser, payments).length, 0);
});
