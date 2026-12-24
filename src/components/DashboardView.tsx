import React, { useMemo, useState } from 'react';
import {
  Users,
  ScanLine,
  FileSpreadsheet,
  Wallet,
  GraduationCap,
  Award,
  ArrowLeft,
  Bus,
  Megaphone,
  QrCode,
  BarChart3,
  Trophy,
  Activity,
  CalendarClock,
  Medal,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { ROLE_LABELS } from '../types/school';
import {
  canAccess,
  filterAttendanceForUser,
  filterExamSchedulesForUser,
  filterGradesForUser,
  filterNotificationsForUser,
  filterPaymentsForUser,
  filterStudentsForUser,
} from '../utils/permissions';
import { computeTopStudentsByClass, formatCurrency, getTodayIso } from '../utils/arabicMatch';
import { QrCodeCanvas } from './common/QrCodeCanvas';
import { CertificateData, ExcellenceCertificateModal } from './common/ExcellenceCertificateModal';

export const DashboardView: React.FC = () => {
  const { db, currentUser, classNames, getSectionsForClass, setActiveModule } = useSchool();
  const [honorClass, setHonorClass] = useState<string>('ALL');
  const [honorSection, setHonorSection] = useState<string>('ALL');
  const [certificate, setCertificate] = useState<CertificateData | null>(null);
  if (!currentUser) return null;

  const today = getTodayIso();
  const visibleStudents = useMemo(
    () => filterStudentsForUser(currentUser, Object.values(db.students)),
    [currentUser, db.students]
  );
  const visibleAttendance = useMemo(
    () => filterAttendanceForUser(currentUser, Object.values(db.attendance)),
    [currentUser, db.attendance]
  );
  const visibleGrades = useMemo(
    () => filterGradesForUser(currentUser, Object.values(db.grades)),
    [currentUser, db.grades]
  );
  const visibleExams = useMemo(
    () =>
      filterExamSchedulesForUser(
        currentUser,
        Object.values(db.examSchedules ?? {}),
        Object.values(db.students)
      ).sort((a, b) => a.date.localeCompare(b.date)),
    [currentUser, db.examSchedules, db.students]
  );
  const visiblePayments = useMemo(
    () => filterPaymentsForUser(currentUser, Object.values(db.payments)),
    [currentUser, db.payments]
  );
  const visibleNotifications = useMemo(
    () =>
      filterNotificationsForUser(currentUser, Object.values(db.notifications)).sort(
        (a, b) => b.timestamp - a.timestamp
      ),
    [currentUser, db.notifications]
  );

  const todayAttendance = visibleAttendance.filter((a) => a.date === today);
  const presentToday = todayAttendance.filter((a) => a.status === 'present').length;
  const lateToday = todayAttendance.filter((a) => a.status === 'late').length;
  const attendanceDenominator = Math.max(1, visibleStudents.length);
  const presentRate = Math.min(100, Math.round((presentToday / attendanceDenominator) * 100));
  const lateRate = Math.min(100, Math.round((lateToday / attendanceDenominator) * 100));

  const avgPercent = useMemo(() => {
    if (visibleGrades.length === 0) return 0;
    const total = visibleGrades.reduce((sum, g) => sum + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0);
    return Math.round((total / visibleGrades.length) * 10) / 10;
  }, [visibleGrades]);

  // Subject analytics horizontal bars
  const subjectStats = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    for (const g of visibleGrades) {
      const pct = g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0;
      const prev = map.get(g.subject) ?? { sum: 0, count: 0 };
      map.set(g.subject, { sum: prev.sum + pct, count: prev.count + 1 });
    }
    return Array.from(map.entries())
      .map(([subject, s]) => ({
        subject,
        avg: Math.round((s.sum / s.count) * 10) / 10,
        count: s.count,
      }))
      .sort((a, b) => b.avg - a.avg);
  }, [visibleGrades]);

  // Honor Roll Leaderboard (لوحة الشرف — أوائل كل صف وشعبة)
  const honorSectionOptions = useMemo(
    () => (honorClass === 'ALL' ? [] : getSectionsForClass(honorClass)),
    [honorClass, getSectionsForClass]
  );
  const effectiveHonorSection =
    honorClass === 'ALL' || !honorSectionOptions.includes(honorSection) ? 'ALL' : honorSection;

  const leaderboard = useMemo(
    () => computeTopStudentsByClass(visibleStudents, visibleGrades, honorClass, effectiveHonorSection, 3),
    [visibleStudents, visibleGrades, honorClass, effectiveHonorSection]
  );

  // Live Activity Feed merging attendance, grades, exams, announcements
  const activityFeed = useMemo(() => {
    type FeedItem = { id: string; title: string; detail: string; time: string; tone: 'emerald' | 'blue' | 'amber'; ts: number };
    const items: FeedItem[] = [];
    for (const a of visibleAttendance.slice(0, 6)) {
      items.push({
        id: `feed-a-${a.id}`,
        title: a.status === 'present' ? `حضور: ${a.studentName}` : `تأخر: ${a.studentName}`,
        detail: `${a.className} · ${a.method === 'qr' ? 'مسح QR' : 'يدوي'}`,
        time: `${a.time}`,
        tone: a.status === 'present' ? 'emerald' : 'amber',
        ts: a.timestamp,
      });
    }
    for (const ex of visibleExams.slice(0, 3)) {
      items.push({
        id: `feed-ex-${ex.id}`,
        title: `${ex.kind}: ${ex.subject}`,
        detail: `${ex.className} · ${ex.day} ${ex.date}`,
        time: ex.timeRange,
        tone: 'blue',
        ts: ex.timestamp,
      });
    }
    for (const ann of Object.values(db.announcements).slice(0, 3)) {
      items.push({
        id: `feed-ann-${ann.id}`,
        title: ann.title,
        detail: `إعلان · ${ann.audience}`,
        time: ann.date,
        tone: 'amber',
        ts: ann.timestamp,
      });
    }
    return items.sort((a, b) => b.ts - a.ts).slice(0, 6);
  }, [visibleAttendance, visibleExams, db.announcements]);

  const totalUsdCollected = useMemo(
    () => visiblePayments.filter((p) => p.currency === 'USD').reduce((s, p) => s + p.amount, 0),
    [visiblePayments]
  );
  const totalSypCollected = useMemo(
    () => visiblePayments.filter((p) => p.currency === 'SYP').reduce((s, p) => s + p.amount, 0),
    [visiblePayments]
  );

  const ownStudent = currentUser.role === 'student' ? visibleStudents[0] : undefined;

  return (
    <div className="space-y-6">
      {/* Executive Welcome Banner */}
      <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold text-amber-700 dark:text-amber-400">
            {db.meta.schoolName} · {db.meta.schoolNameEn} · {ROLE_LABELS[currentUser.role]}
          </p>
          <h1 className="font-display font-black text-2xl sm:text-[26px] text-slate-900 dark:text-white mt-1">
            أهلاً بك، {currentUser.fullName}
          </h1>
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400 mt-1">
            {currentUser.role === 'principal'
              ? 'مركز القيادة الشامل — متابعة الحضور، لوحة الشرف، الامتحانات، الحافلات، والمالية بعملتين.'
              : currentUser.role === 'supervisor'
                ? 'بيئة عمل الموجّه التربوي — ماسح البوابة، السلوك، الحافلات، وجدول الامتحانات.'
                : currentUser.role === 'teacher'
                  ? `صفوفك المخصّصة: ${(currentUser.assignedClasses ?? []).join('، ') || 'غير محددة'} · موادك: ${(currentUser.assignedSubjects ?? []).join('، ') || 'غير محددة'}.`
                  : 'حساب الطالب وولي الأمر المعزول — متابعة الحضور، العلامات، الامتحانات، والواجبات.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canAccess(currentUser, 'gate_scanner') && (
            <button
              type="button"
              onClick={() => setActiveModule('gate_scanner')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-sm"
            >
              <ScanLine className="w-4 h-4" />
              <span>ماسح البوابة</span>
            </button>
          )}
          {canAccess(currentUser, 'exam_schedule') && (
            <button
              type="button"
              onClick={() => setActiveModule('exam_schedule')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarClock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <span>الامتحانات</span>
            </button>
          )}
          {canAccess(currentUser, 'grades') && currentUser.role !== 'student' && (
            <button
              type="button"
              onClick={() => setActiveModule('grades')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>العلامات</span>
            </button>
          )}
          {currentUser.role === 'student' && (
            <button
              type="button"
              onClick={() => setActiveModule('report_card')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>عرض الجلاء</span>
            </button>
          )}
        </div>
      </div>

      {/* Role-Adapted KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-bold">
              {currentUser.role === 'student' ? 'نقاط التميز' : 'الطلاب ضمن نطاقك'}
            </span>
            <Users className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          </div>
          <p className="mt-2 font-display font-black text-2xl tabular-nums text-slate-900 dark:text-white">
            {currentUser.role === 'student' ? ownStudent?.excellencePoints ?? 0 : visibleStudents.length}
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">
            {currentUser.role === 'student'
              ? `${ownStudent?.className ?? ''} · شعبة ${ownStudent?.section ?? ''}`
              : 'معزول حسب صلاحيات الحساب'}
          </p>
        </div>

        <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-bold">الحضور اليومي</span>
            <ScanLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 font-display font-black text-2xl tabular-nums text-slate-900 dark:text-white">
            {presentToday} <span className="text-sm font-semibold text-slate-500">حاضر · {lateToday} متأخر</span>
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">نسبة الانضباط <span dir="ltr">{presentRate}%</span></p>
        </div>

        <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-bold">المعدل العام للعلامات</span>
            <GraduationCap className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p dir="ltr" className="mt-2 font-display font-black text-2xl tabular-nums text-slate-900 dark:text-white text-right">
            {avgPercent}%
          </p>
          <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
            من إجمالي {visibleGrades.length} علامة مرصودة
          </p>
        </div>

        {canAccess(currentUser, 'accounting') && currentUser.role !== 'student' ? (
          <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-bold">المقبوضات المحصّلة</span>
              <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p dir="ltr" className="mt-2 font-display font-black text-xl tabular-nums text-slate-900 dark:text-white text-right">
              {formatCurrency(totalUsdCollected, 'USD')}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
              + {formatCurrency(totalSypCollected, 'SYP')}
            </p>
          </div>
        ) : (
          <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-bold">الامتحانات القادمة</span>
              <CalendarClock className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            </div>
            <p className="mt-2 font-display font-black text-2xl tabular-nums text-slate-900 dark:text-white">
              {visibleExams.length}
            </p>
            <p className="mt-1 text-xs font-medium text-slate-500 dark:text-slate-400">مواعيد مجدولة ضمن نطاقك</p>
          </div>
        )}
      </div>

      {/* Analytics Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-extrabold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span>تحليل متوسط العلامات حسب المادة</span>
            </h2>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">{subjectStats.length} مواد</span>
          </div>
          {subjectStats.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">لا توجد بيانات علامات لعرض التحليل بعد.</p>
          ) : (
            <div className="space-y-3.5">
              {subjectStats.map((item) => (
                <div key={item.subject} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">{item.subject}</span>
                    <span dir="ltr" className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                      {item.avg}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        item.avg >= 90
                          ? 'bg-emerald-600 dark:bg-emerald-500'
                          : item.avg >= 80
                            ? 'bg-blue-700 dark:bg-blue-500'
                            : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, item.avg)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <h2 className="font-display font-extrabold text-base text-slate-900 dark:text-white">
              توزيع الحضور اليومي
            </h2>
            <div className="h-4 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden flex">
              <div className="h-full bg-emerald-600" style={{ width: `${presentRate}%` }} title={`حاضر ${presentRate}%`} />
              <div className="h-full bg-amber-500" style={{ width: `${lateRate}%` }} title={`متأخر ${lateRate}%`} />
            </div>
            <div className="grid grid-cols-3 gap-3 text-center pt-1">
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                <p className="text-lg font-display font-black text-emerald-700 dark:text-emerald-400 tabular-nums">{presentToday}</p>
                <p className="text-[11px] font-bold text-slate-500 mt-0.5">حاضر</p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                <p className="text-lg font-display font-black text-amber-600 dark:text-amber-400 tabular-nums">{lateToday}</p>
                <p className="text-[11px] font-bold text-slate-500 mt-0.5">متأخر</p>
              </div>
              <div className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50">
                <p className="text-lg font-display font-black text-slate-700 dark:text-slate-300 tabular-nums">
                  {Math.max(0, visibleStudents.length - presentToday - lateToday)}
                </p>
                <p className="text-[11px] font-bold text-slate-500 mt-0.5">لم يُسجّل</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
            {canAccess(currentUser, 'bus_routes') && (
              <button
                type="button"
                onClick={() => setActiveModule('bus_routes')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <Bus className="w-3.5 h-3.5 text-amber-600" />
                <span>الحافلات</span>
              </button>
            )}
            {canAccess(currentUser, 'students_qr') && (
              <button
                type="button"
                onClick={() => setActiveModule('students_qr')}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer whitespace-nowrap"
              >
                <QrCode className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                <span>بطاقات QR</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Honor Roll Leaderboard (لوحة الشرف) & Live Activity Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-display font-extrabold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>لوحة الشرف وشهادات التقدير (أوائل 3)</span>
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="تصفية لوحة الشرف حسب الصف"
                value={honorClass}
                onChange={(e) => {
                  setHonorClass(e.target.value);
                  setHonorSection('ALL');
                }}
                className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
              >
                <option value="ALL">كل الصفوف</option>
                {classNames.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
              {honorClass !== 'ALL' && honorSectionOptions.length > 0 && (
                <select
                  aria-label="تصفية لوحة الشرف حسب الشعبة"
                  value={effectiveHonorSection}
                  onChange={(e) => setHonorSection(e.target.value)}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                >
                  <option value="ALL">كل الشعب</option>
                  {honorSectionOptions.map((sec) => (
                    <option key={sec} value={sec}>شعبة {sec}</option>
                  ))}
                </select>
              )}
              {canAccess(currentUser, 'report_card') && (
                <button
                  type="button"
                  onClick={() => setActiveModule('report_card')}
                  className="text-xs font-bold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>الجلاء</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {leaderboard.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">لا يوجد طلاب ضمن هذا الصف/الشعبة حالياً.</p>
            ) : (
              leaderboard.map((entry) => (
                <div key={entry.student.id} className="px-5 py-3.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-8 h-8 rounded-xl font-mono font-black text-xs flex items-center justify-center shrink-0 border ${
                        entry.rank === 1
                          ? 'bg-amber-400 text-slate-950 border-amber-500'
                          : entry.rank === 2
                            ? 'bg-slate-200 dark:bg-slate-700 text-slate-900 dark:text-white border-slate-300 dark:border-slate-600'
                            : 'bg-orange-100 dark:bg-orange-950/60 text-orange-800 dark:text-orange-300 border-orange-300 dark:border-orange-800'
                      }`}
                      title={entry.rank === 1 ? 'ذهبية' : entry.rank === 2 ? 'فضية' : 'برونزية'}
                    >
                      <Medal className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                        {entry.student.fullName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        المركز {entry.rank} · {entry.student.className} ({entry.student.section}) · نقاط التميز: {entry.student.excellencePoints}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      dir="ltr"
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 font-mono text-xs font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums"
                    >
                      {entry.avg > 0 ? `${entry.avg}%` : '—'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCertificate({
                          studentName: entry.student.fullName,
                          studentCode: entry.student.code,
                          className: entry.student.className,
                          section: entry.student.section,
                          rank: entry.rank,
                          overallPercent: entry.avg,
                          gradeLabel: entry.label,
                          term: 'الفصل الأول',
                          academicYear: db.meta.academicYear,
                          schoolName: db.meta.schoolName,
                          schoolNameEn: db.meta.schoolNameEn,
                          principalName: db.meta.principalName,
                          issueDate: getTodayIso(),
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      <Award className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">شهادة تقدير</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-5 exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display font-extrabold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
              <Activity className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span>آخر الأنشطة المباشرة</span>
            </h2>
            {canAccess(currentUser, 'announcements') && (
              <button
                type="button"
                onClick={() => setActiveModule('announcements')}
                className="text-xs font-bold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>الإعلانات</span>
              </button>
            )}
          </div>
          <div className="space-y-3">
            {activityFeed.map((item) => (
              <div key={item.id} className="flex items-start gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0">
                <span
                  className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${
                    item.tone === 'emerald'
                      ? 'bg-emerald-500'
                      : item.tone === 'blue'
                        ? 'bg-blue-600'
                        : 'bg-amber-500'
                  }`}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-slate-100 leading-snug">{item.title}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{item.detail}</p>
                </div>
                <span dir="ltr" className="text-[10px] font-mono text-slate-400 shrink-0 tabular-nums">{item.time}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Student QR Card Preview for Student Accounts */}
      {ownStudent && (
        <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row items-center gap-6">
          <QrCodeCanvas value={ownStudent.qrToken} size={132} alt={`بطاقة ${ownStudent.fullName}`} />
          <div className="flex-1 text-center sm:text-right">
            <p className="text-xs font-bold text-amber-700 dark:text-amber-400">بطاقة الطالب الذكية</p>
            <h2 className="font-display font-extrabold text-xl text-slate-900 dark:text-white mt-1">
              {ownStudent.fullName}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              {ownStudent.className} · شعبة {ownStudent.section} · الرقم #{ownStudent.code}
            </p>
            <p dir="ltr" className="text-xs font-mono text-slate-500 mt-2 text-center sm:text-right">
              {ownStudent.qrToken}
            </p>
            <button
              type="button"
              onClick={() => setActiveModule('students_qr')}
              className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>فتح البطاقة للطباعة</span>
            </button>
          </div>
        </div>
      )}

      <ExcellenceCertificateModal data={certificate} onClose={() => setCertificate(null)} />
    </div>
  );
};
