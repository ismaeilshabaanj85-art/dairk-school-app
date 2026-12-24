import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDefaultPermissions,
  computeOverdueTuitionBalances,
  filterExamSchedulesForUser,
  filterMessagesForUser,
} from './permissions';
import {
  buildWhatsAppExamUrl,
  buildWhatsAppGradesUrl,
  buildWhatsAppTuitionUrl,
  computeTopStudentsByClass,
  convertCurrency,
} from './arabicMatch';
import { DirectMessage, ExamScheduleItem, GradeRecord, PaymentRecord, StudentRecord, UserAccount } from '../types/school';

const baseUser = (overrides: Partial<UserAccount>): UserAccount => ({
  id: 'u-1',
  username: 'u1',
  passwordHash: 'salt$hash',
  fullName: 'User One',
  role: 'student',
  title: 'Student',
  active: true,
  permissions: buildDefaultPermissions('student'),
  createdAt: '2026-09-01',
  ...overrides,
});

const students: StudentRecord[] = [
  {
    id: 'stu-1',
    code: '1001',
    fullName: 'أحمد خليل',
    className: 'التاسع الأساسي',
    section: 'أ',
    gender: 'male',
    parentName: 'إبراهيم خليل',
    parentPhone: '0944112233',
    academicYear: '2026-2027',
    qrToken: 'DAIRAK-STU-1001-XXXX',
    tuitionTotalUsd: 650,
    tuitionTotalSyp: 6500000,
    excellencePoints: 40,
    behaviorNotesCount: 0,
  },
  {
    id: 'stu-2',
    code: '1002',
    fullName: 'آية ناصر',
    className: 'البكالوريا العلمي',
    section: 'أ',
    gender: 'female',
    parentName: 'ناصر العيسى',
    parentPhone: '0944990011',
    academicYear: '2026-2027',
    qrToken: 'DAIRAK-STU-1002-YYYY',
    tuitionTotalUsd: 900,
    tuitionTotalSyp: 9000000,
    excellencePoints: 65,
    behaviorNotesCount: 0,
  },
];

test('filterExamSchedulesForUser strictly isolates exams by student class and teacher assigned classes', () => {
  const exams: ExamScheduleItem[] = [
    {
      id: 'ex-1',
      className: 'التاسع الأساسي',
      section: 'أ',
      subject: 'الرياضيات',
      kind: 'مذاكرة',
      date: '2026-12-28',
      day: 'الإثنين',
      timeRange: '08:30 - 09:30',
      room: 'قاعة 101',
      topics: 'الجبر',
      publishedBy: 'أ. سامر',
      timestamp: 1,
    },
    {
      id: 'ex-2',
      className: 'البكالوريا العلمي',
      section: 'أ',
      subject: 'الفيزياء',
      kind: 'امتحان فصلي',
      date: '2027-01-04',
      day: 'الإثنين',
      timeRange: '09:00 - 11:00',
      room: 'قاعة 301',
      topics: 'الكهرباء',
      publishedBy: 'الإدارة',
      timestamp: 2,
    },
  ];

  const principal = baseUser({ role: 'principal', permissions: buildDefaultPermissions('principal') });
  const teacher = baseUser({
    role: 'teacher',
    assignedClasses: ['البكالوريا العلمي'],
    permissions: buildDefaultPermissions('teacher'),
  });
  const student = baseUser({ role: 'student', studentId: 'stu-1' });

  assert.equal(filterExamSchedulesForUser(principal, exams, students).length, 2);
  assert.deepEqual(
    filterExamSchedulesForUser(teacher, exams, students).map((e) => e.id),
    ['ex-2']
  );
  assert.deepEqual(
    filterExamSchedulesForUser(student, exams, students).map((e) => e.id),
    ['ex-1']
  );
});

test('filterMessagesForUser isolates direct messages strictly to student thread', () => {
  const msgs: DirectMessage[] = [
    {
      id: 'm-1',
      studentId: 'stu-1',
      studentName: 'أحمد خليل',
      className: 'التاسع الأساسي',
      senderId: 'u-1',
      senderName: 'ولي أمر أحمد',
      senderRole: 'student',
      body: 'استفسار',
      createdAt: '2026-12-24 08:00',
      timestamp: 1,
    },
    {
      id: 'm-2',
      studentId: 'stu-2',
      studentName: 'آية ناصر',
      className: 'البكالوريا العلمي',
      senderId: 'u-2',
      senderName: 'ولي أمر آية',
      senderRole: 'student',
      body: 'ملاحظة خاصة',
      createdAt: '2026-12-24 09:00',
      timestamp: 2,
    },
  ];

  const student1 = baseUser({ role: 'student', studentId: 'stu-1' });
  const principal = baseUser({ role: 'principal', permissions: buildDefaultPermissions('principal') });

  assert.deepEqual(filterMessagesForUser(student1, msgs).map((m) => m.id), ['m-1']);
  assert.equal(filterMessagesForUser(principal, msgs).length, 2);
});

test('computeOverdueTuitionBalances combines USD and SYP payments accurately', () => {
  const payments: PaymentRecord[] = [
    {
      id: 'p-1',
      receiptNo: 'DRK-1',
      studentId: 'stu-1',
      studentName: 'أحمد خليل',
      className: 'التاسع الأساسي',
      amount: 400,
      currency: 'USD',
      method: 'نقدي',
      description: 'دفعة أولى',
      date: '2026-12-01',
      recordedBy: 'الإدارة',
      timestamp: 1,
    },
    {
      id: 'p-2',
      receiptNo: 'DRK-2',
      studentId: 'stu-1',
      studentName: 'أحمد خليل',
      className: 'التاسع الأساسي',
      amount: 2500000,
      currency: 'SYP',
      method: 'نقدي',
      description: 'تكملة القسط',
      date: '2026-12-10',
      recordedBy: 'الإدارة',
      timestamp: 2,
    },
    {
      id: 'p-3',
      receiptNo: 'DRK-3',
      studentId: 'stu-2',
      studentName: 'آية ناصر',
      className: 'البكالوريا العلمي',
      amount: 300,
      currency: 'USD',
      method: 'تحويل بنكي',
      description: 'دفعة جزئية',
      date: '2026-12-12',
      recordedBy: 'الإدارة',
      timestamp: 3,
    },
  ];

  const overdue = computeOverdueTuitionBalances(students, payments, 10000);
  // stu-1 paid 400 + 2500000/10000 = 650 (paid in full!)
  // stu-2 paid 300 of 900 -> remaining 600
  assert.equal(overdue.length, 1);
  assert.equal(overdue[0].student.id, 'stu-2');
  assert.equal(overdue[0].remainingUsd, 600);
});

test('convertCurrency accurately converts USD <-> SYP at live exchange rate', () => {
  assert.deepEqual(convertCurrency(250, 'USD', 12000), { usd: 250, syp: 3000000 });
  assert.deepEqual(convertCurrency(600000, 'SYP', 12000), { usd: 50, syp: 600000 });
  assert.deepEqual(convertCurrency(-10, 'USD', 12000), { usd: 0, syp: 0 });
});

test('WhatsApp smart templates encode Arabic school name and student details cleanly', () => {
  const gradesUrl = buildWhatsAppGradesUrl({
    parentPhone: '0944112233',
    studentName: 'أحمد خليل',
    className: 'التاسع الأساسي',
    section: 'أ',
    term: 'الفصل الأول',
    overallPercent: 94.5,
    overallLabel: 'امتياز',
    rank: 1,
    totalInClass: 20,
    rows: [{ subject: 'الرياضيات', finalPercent: 96, gradeLabel: 'امتياز' }],
  });
  assert.ok(gradesUrl.startsWith('https://wa.me/963944112233?text='));
  const decodedGrades = decodeURIComponent(gradesUrl);
  assert.ok(decodedGrades.includes('مدرسة ديرك الخاصة'));
  assert.ok(decodedGrades.includes('أحمد خليل'));
  assert.ok(decodedGrades.includes('الرياضيات: 96%'));

  const examUrl = buildWhatsAppExamUrl({
    parentPhone: '0944990011',
    studentName: 'آية ناصر',
    subject: 'الفيزياء',
    kind: 'مذاكرة',
    date: '2026-12-28',
    day: 'الإثنين',
    timeRange: '08:30 - 09:30',
    room: 'قاعة 101',
    topics: 'الوحدة الثانية',
  });
  assert.ok(decodeURIComponent(examUrl).includes('تذكير بموعد مذاكرة'));

  const tuitionUrl = buildWhatsAppTuitionUrl({
    parentPhone: '0944990011',
    studentName: 'آية ناصر',
    remainingUsd: 200,
    remainingSyp: 2400000,
  });
  const decodedTuition = decodeURIComponent(tuitionUrl);
  assert.ok(decodedTuition.includes('$200'));
  assert.ok(decodedTuition.includes('2,400,000 ل.س'));
});

test('computeTopStudentsByClass filters by class/section and ranks top 3 correctly', () => {
  const grades: GradeRecord[] = [
    {
      id: 'g-1',
      studentId: 'stu-1',
      studentName: 'أحمد خليل',
      className: 'التاسع الأساسي',
      subject: 'الرياضيات',
      type: 'exam',
      score: 88,
      maxScore: 100,
      term: 'الفصل الأول',
      date: '2026-12-20',
      recordedBy: 'أ. سامر',
      timestamp: 1,
    },
    {
      id: 'g-2',
      studentId: 'stu-2',
      studentName: 'آية ناصر',
      className: 'البكالوريا العلمي',
      subject: 'الفيزياء',
      type: 'exam',
      score: 97,
      maxScore: 100,
      term: 'الفصل الأول',
      date: '2026-12-20',
      recordedBy: 'أ. سامر',
      timestamp: 2,
    },
  ];
  const allTop = computeTopStudentsByClass(students, grades, 'ALL', 'ALL', 3);
  assert.equal(allTop[0].student.id, 'stu-2');
  assert.equal(allTop[0].rank, 1);
  assert.equal(allTop[1].student.id, 'stu-1');
  assert.equal(allTop[1].rank, 2);

  const ninthOnly = computeTopStudentsByClass(students, grades, 'التاسع الأساسي', 'أ', 3);
  assert.equal(ninthOnly.length, 1);
  assert.equal(ninthOnly[0].student.id, 'stu-1');
});

