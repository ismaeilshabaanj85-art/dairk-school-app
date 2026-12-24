import { GradeRecord, StudentRecord } from '../types/school';

/**
 * Normalizes Arabic text for accurate fuzzy student name matching:
 * - أ / إ / آ / ٱ -> ا
 * - ة -> ه
 * - ى -> ي
 * - Removes Arabic diacritics (tashkeel) and tatweel (ـ)
 * - Unifies whitespace and lowercases Latin chars
 */
export function normalizeArabic(text: string): string {
  if (!text) return '';
  return text
    .toString()
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // remove tashkeel & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

export function similarityScore(rawA: string, rawB: string): number {
  const a = normalizeArabic(rawA);
  const b = normalizeArabic(rawB);
  if (!a || !b) return 0;
  if (a === b) return 1;

  // Token overlap bonus for partial/reordered names
  const tokensA = a.split(' ');
  const tokensB = b.split(' ');
  const shared = tokensA.filter((t) => tokensB.includes(t)).length;
  const tokenRatio = shared / Math.max(tokensA.length, tokensB.length);

  const dist = levenshteinDistance(a, b);
  const charRatio = 1 - dist / Math.max(a.length, b.length);

  // Prefix / contains boost
  if (a.includes(b) || b.includes(a)) {
    return Math.min(0.97, Math.max(charRatio, tokenRatio, 0.86));
  }

  return Math.max(charRatio, charRatio * 0.65 + tokenRatio * 0.35);
}

export interface FuzzyMatchResult {
  student: StudentRecord | null;
  confidence: number;
  status: 'exact' | 'fuzzy' | 'unmatched';
}

export function matchStudentByArabicName(
  queryName: string,
  students: StudentRecord[],
  threshold = 0.72
): FuzzyMatchResult {
  const normalizedQuery = normalizeArabic(queryName);
  if (!normalizedQuery || students.length === 0) {
    return { student: null, confidence: 0, status: 'unmatched' };
  }

  // Exact match after normalization
  const exact = students.find((s) => normalizeArabic(s.fullName) === normalizedQuery);
  if (exact) {
    return { student: exact, confidence: 1, status: 'exact' };
  }

  let bestStudent: StudentRecord | null = null;
  let bestScore = 0;

  for (const s of students) {
    const score = similarityScore(queryName, s.fullName);
    if (score > bestScore) {
      bestScore = score;
      bestStudent = s;
    }
  }

  if (bestStudent && bestScore >= threshold) {
    return {
      student: bestStudent,
      confidence: Number(bestScore.toFixed(2)),
      status: bestScore >= 0.99 ? 'exact' : 'fuzzy',
    };
  }

  return { student: null, confidence: Number(bestScore.toFixed(2)), status: 'unmatched' };
}

/**
 * Generates a deterministic signed QR token: DAIRAK-STU-<ID>-<SIGNATURE>
 */
const QR_SECRET_SALT = 'DAIRAK_SCHOOL_2026_SECURE';

function simpleHashSignature(input: string): string {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return ((h1 >>> 0).toString(16).slice(0, 4) + (h2 >>> 0).toString(16).slice(0, 4)).toUpperCase();
}

export function generateStudentQrToken(studentCode: string): string {
  const cleanCode = studentCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  const sig = simpleHashSignature(`${cleanCode}:${QR_SECRET_SALT}`);
  return `DAIRAK-STU-${cleanCode}-${sig}`;
}

export function parseStudentQrToken(raw: string): { code: string; validSignature: boolean } | null {
  const cleaned = raw.trim().toUpperCase();
  const match = cleaned.match(/^(?:DAIRAK|DERIK)-STU-([A-Z0-9_]+)-([A-F0-9]{8})$/);
  if (match) {
    const code = match[1];
    const sig = match[2];
    const expected = simpleHashSignature(`${code}:${QR_SECRET_SALT}`);
    return { code, validSignature: sig === expected };
  }
  // Allow short code lookup like DAIRAK-STU-1001 or 1001
  const shortMatch = cleaned.match(/^(?:(?:DAIRAK|DERIK)-STU-)?([A-Z0-9_]+)$/);
  if (shortMatch) {
    return { code: shortMatch[1], validSignature: false };
  }
  return null;
}

export function formatWhatsAppPhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.startsWith('00')) return digits.slice(2);
  if (digits.startsWith('09') && digits.length === 10) return `963${digits.slice(1)}`;
  return digits;
}

export function buildWhatsAppAlertUrl(params: {
  parentPhone: string;
  studentName: string;
  status: 'present' | 'late' | 'absent';
  time: string;
  date: string;
}): string {
  const phone = formatWhatsAppPhone(params.parentPhone);
  const statusText =
    params.status === 'present'
      ? `وصل بالموعد المحدد الساعة ${params.time}`
      : params.status === 'late'
        ? `وصل متأخراً الساعة ${params.time}`
        : `غائب عن الدوام اليوم`;

  const message =
    `مدرسة ديرك الخاصة\n` +
    `السادة أولياء الأمور الكرام، نُحيطكم علماً بأن الطالب/ة: ${params.studentName}\n` +
    `الحالة: ${statusText}\n` +
    `التاريخ: ${params.date}\n` +
    `مع تمنياتنا بالتوفيق والنجاح.`;

  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function isArrivalLate(arrivalTime: string, gateLateTime: string): boolean {
  const [ah, am] = arrivalTime.split(':').map(Number);
  const [lh, lm] = gateLateTime.split(':').map(Number);
  if ([ah, am, lh, lm].some(Number.isNaN)) return false;
  return ah * 60 + am > lh * 60 + lm;
}

export interface SubjectReportRow {
  subject: string;
  oralAvg: number | null;
  quizAvg: number | null;
  examAvg: number | null;
  finalPercent: number;
  maxEquivalent: number;
  gradeLabel: string;
}

export interface StudentReportSummary {
  studentId: string;
  rows: SubjectReportRow[];
  overallPercent: number;
  gpa: number;
  rank: number;
  totalInClass: number;
  overallLabel: string;
}

export function getArabicGradeLabel(percent: number): string {
  if (percent >= 90) return 'امتياز';
  if (percent >= 80) return 'جيد جداً';
  if (percent >= 70) return 'جيد';
  if (percent >= 60) return 'مقبول';
  if (percent >= 50) return 'ناجح';
  return 'يحتاج متابعة';
}

function averagePercent(items: GradeRecord[]): number | null {
  if (items.length === 0) return null;
  const total = items.reduce((sum, g) => sum + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0);
  return Math.round((total / items.length) * 10) / 10;
}

export function computeStudentReport(
  student: StudentRecord,
  allGrades: GradeRecord[],
  classStudents: StudentRecord[],
  term: 'الفصل الأول' | 'الفصل الثاني'
): StudentReportSummary {
  const studentGrades = allGrades.filter((g) => g.studentId === student.id && g.term === term);
  const subjects = Array.from(new Set(studentGrades.map((g) => g.subject))).sort();

  const rows: SubjectReportRow[] = subjects.map((subject) => {
    const subGrades = studentGrades.filter((g) => g.subject === subject);
    const oralAvg = averagePercent(subGrades.filter((g) => g.type === 'oral'));
    const quizAvg = averagePercent(subGrades.filter((g) => g.type === 'quiz'));
    const examAvg = averagePercent(subGrades.filter((g) => g.type === 'exam'));

    // Weighted average: Oral 20%, Quiz 30%, Exam 50% (re-normalized if a component is absent)
    const parts: Array<{ value: number; weight: number }> = [];
    if (oralAvg !== null) parts.push({ value: oralAvg, weight: 0.2 });
    if (quizAvg !== null) parts.push({ value: quizAvg, weight: 0.3 });
    if (examAvg !== null) parts.push({ value: examAvg, weight: 0.5 });

    const weightSum = parts.reduce((acc, p) => acc + p.weight, 0);
    const finalPercent =
      weightSum > 0
        ? Math.round((parts.reduce((acc, p) => acc + p.value * p.weight, 0) / weightSum) * 10) / 10
        : 0;

    return {
      subject,
      oralAvg,
      quizAvg,
      examAvg,
      finalPercent,
      maxEquivalent: 100,
      gradeLabel: getArabicGradeLabel(finalPercent),
    };
  });

  const overallPercent =
    rows.length > 0
      ? Math.round((rows.reduce((sum, r) => sum + r.finalPercent, 0) / rows.length) * 10) / 10
      : 0;

  // Compute rank among classmates in same class & section
  const peerScores = classStudents.map((peer) => {
    const peerGrades = allGrades.filter((g) => g.studentId === peer.id && g.term === term);
    const peerSubjects = Array.from(new Set(peerGrades.map((g) => g.subject)));
    if (peerSubjects.length === 0) return { id: peer.id, avg: 0 };
    const subAvgs = peerSubjects.map((sub) => {
      const sg = peerGrades.filter((g) => g.subject === sub);
      const o = averagePercent(sg.filter((g) => g.type === 'oral'));
      const q = averagePercent(sg.filter((g) => g.type === 'quiz'));
      const e = averagePercent(sg.filter((g) => g.type === 'exam'));
      const ps: Array<{ v: number; w: number }> = [];
      if (o !== null) ps.push({ v: o, w: 0.2 });
      if (q !== null) ps.push({ v: q, w: 0.3 });
      if (e !== null) ps.push({ v: e, w: 0.5 });
      const ws = ps.reduce((a, b) => a + b.w, 0);
      return ws > 0 ? ps.reduce((a, b) => a + b.v * b.w, 0) / ws : 0;
    });
    return { id: peer.id, avg: subAvgs.reduce((a, b) => a + b, 0) / subAvgs.length };
  });

  peerScores.sort((a, b) => b.avg - a.avg);
  const rankIndex = peerScores.findIndex((p) => p.id === student.id);

  return {
    studentId: student.id,
    rows,
    overallPercent,
    gpa: Math.round((overallPercent / 25) * 100) / 100, // 4.0 scale
    rank: rankIndex >= 0 ? rankIndex + 1 : 1,
    totalInClass: Math.max(1, classStudents.length),
    overallLabel: getArabicGradeLabel(overallPercent),
  };
}

export function formatCurrency(amount: number, currency: 'USD' | 'SYP'): string {
  const formatted = new Intl.NumberFormat('en-US', {
    maximumFractionDigits: currency === 'USD' ? 2 : 0,
  }).format(amount);
  return currency === 'USD' ? `$${formatted}` : `${formatted} ل.س`;
}

export function convertCurrency(
  amount: number,
  from: 'USD' | 'SYP',
  exchangeRate: number
): { usd: number; syp: number } {
  const safeRate = exchangeRate > 0 ? exchangeRate : 1;
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  if (from === 'USD') {
    return {
      usd: Math.round(safeAmount * 100) / 100,
      syp: Math.round(safeAmount * safeRate),
    };
  }
  return {
    usd: Math.round((safeAmount / safeRate) * 100) / 100,
    syp: Math.round(safeAmount),
  };
}

export function buildWhatsAppGradesUrl(params: {
  parentPhone: string;
  studentName: string;
  className: string;
  section: string;
  term: string;
  overallPercent: number;
  overallLabel: string;
  rank: number;
  totalInClass: number;
  rows: Array<{ subject: string; finalPercent: number; gradeLabel: string }>;
}): string {
  const phone = formatWhatsAppPhone(params.parentPhone);
  const lines = params.rows
    .map((r) => `• ${r.subject}: ${r.finalPercent}% (${r.gradeLabel})`)
    .join('\n');
  const message =
    `مدرسة ديرك الخاصة\n` +
    `السادة أولياء الأمور الكرام، نُرفق لكم كشف علامات الطالب/ة:\n` +
    `الاسم: ${params.studentName}\n` +
    `الصف: ${params.className} (شعبة ${params.section}) — ${params.term}\n` +
    (lines ? `\n${lines}\n` : '\n') +
    `\nالمعدل العام: ${params.overallPercent}% (${params.overallLabel})\n` +
    `الترتيب على الشعبة: المركز ${params.rank} من ${params.totalInClass}\n` +
    `مع أطيب التمنيات بدوام التفوق والنجاح.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppExamUrl(params: {
  parentPhone: string;
  studentName: string;
  subject: string;
  kind: string;
  date: string;
  day: string;
  timeRange: string;
  room: string;
  topics: string;
}): string {
  const phone = formatWhatsAppPhone(params.parentPhone);
  const message =
    `مدرسة ديرك الخاصة\n` +
    `تذكير بموعد ${params.kind} للطالب/ة: ${params.studentName}\n` +
    `المادة: ${params.subject}\n` +
    `اليوم والتاريخ: ${params.day} ${params.date}\n` +
    `الوقت: ${params.timeRange} — ${params.room}\n` +
    `الموضوعات المطلوبة: ${params.topics}\n` +
    `بالتوفيق والنجاح لجميع طلابنا.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export function buildWhatsAppTuitionUrl(params: {
  parentPhone: string;
  studentName: string;
  remainingUsd: number;
  remainingSyp: number;
}): string {
  const phone = formatWhatsAppPhone(params.parentPhone);
  const message =
    `مدرسة ديرك الخاصة\n` +
    `تحية طيبة ولي أمر الطالب/ة: ${params.studentName}\n` +
    `نود تذكيركم بلطف بوجود رصيد متبقٍ من القسط المدرسي قدره:\n` +
    `${formatCurrency(params.remainingUsd, 'USD')} (أو ما يعادل ${formatCurrency(params.remainingSyp, 'SYP')})\n` +
    `شاكرين لكم حسن تعاونكم واهتمامكم.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
}

export interface RankedStudentEntry {
  student: StudentRecord;
  avg: number;
  gradesCount: number;
  rank: number;
  totalInGroup: number;
  label: string;
}

export function computeTopStudentsByClass(
  students: StudentRecord[],
  grades: GradeRecord[],
  className = 'ALL',
  section = 'ALL',
  limit = 3
): RankedStudentEntry[] {
  const filtered = students.filter(
    (s) =>
      (className === 'ALL' || s.className === className) &&
      (section === 'ALL' || s.section === section)
  );
  const stuGrades = new Map<string, { sum: number; count: number }>();
  for (const g of grades) {
    const pct = g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0;
    const prev = stuGrades.get(g.studentId) ?? { sum: 0, count: 0 };
    stuGrades.set(g.studentId, { sum: prev.sum + pct, count: prev.count + 1 });
  }
  const ranked = filtered
    .map((student) => {
      const stats = stuGrades.get(student.id);
      const avg = stats && stats.count > 0 ? Math.round((stats.sum / stats.count) * 10) / 10 : 0;
      return {
        student,
        avg,
        gradesCount: stats?.count ?? 0,
        rank: 1,
        totalInGroup: filtered.length,
        label: getArabicGradeLabel(avg),
      };
    })
    .sort(
      (a, b) =>
        b.avg - a.avg ||
        b.student.excellencePoints - a.student.excellencePoints ||
        a.student.fullName.localeCompare(b.student.fullName, 'ar')
    )
    .map((entry, idx) => ({ ...entry, rank: idx + 1 }));

  return ranked.slice(0, Math.max(1, limit));
}

export function getTodayIso(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getNowTime(): string {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}
