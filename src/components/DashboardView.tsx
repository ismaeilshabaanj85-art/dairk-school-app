import React, { useMemo } from 'react';
import {
  Users,
  ScanLine,
  FileSpreadsheet,
  Wallet,
  GraduationCap,
  Award,
  ArrowLeft,
  CalendarDays,
  Megaphone,
  QrCode,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { ROLE_LABELS } from '../types/school';
import {
  canAccess,
  filterAttendanceForUser,
  filterGradesForUser,
  filterNotificationsForUser,
  filterPaymentsForUser,
  filterStudentsForUser,
} from '../utils/permissions';
import { formatCurrency, getTodayIso } from '../utils/arabicMatch';
import { QrCodeCanvas } from './common/QrCodeCanvas';

export const DashboardView: React.FC = () => {
  const { db, currentUser, setActiveModule } = useSchool();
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

  const avgPercent = useMemo(() => {
    if (visibleGrades.length === 0) return 0;
    const total = visibleGrades.reduce((sum, g) => sum + (g.maxScore > 0 ? (g.score / g.maxScore) * 100 : 0), 0);
    return Math.round((total / visibleGrades.length) * 10) / 10;
  }, [visibleGrades]);

  const totalUsdCollected = useMemo(
    () => visiblePayments.filter((p) => p.currency === 'USD').reduce((s, p) => s + p.amount, 0),
    [visiblePayments]
  );
  const totalSypCollected = useMemo(
    () => visiblePayments.filter((p) => p.currency === 'SYP').reduce((s, p) => s + p.amount, 0),
    [visiblePayments]
  );

  const announcements = useMemo(
    () => Object.values(db.announcements).sort((a, b) => b.timestamp - a.timestamp).slice(0, 3),
    [db.announcements]
  );

  const ownStudent = currentUser.role === 'student' ? visibleStudents[0] : undefined;

  return (
    <div className="space-y-6">
      {/* Executive Welcome Header */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {db.meta.schoolName} · {ROLE_LABELS[currentUser.role]} · العام الدراسي {db.meta.academicYear}
          </p>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white mt-1">
            أهلاً بك، {currentUser.fullName}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {currentUser.role === 'principal'
              ? 'مركز القيادة الإداري الشامل — متابعة الحضور، الصلاحيات، العلامات، والمحاسبة لحظياً.'
              : currentUser.role === 'supervisor'
                ? 'بيئة عمل الموجّه التربوي المعزولة — جاهز لمسح بطاقات البوابة ورصد السلوك والعلامات.'
                : currentUser.role === 'teacher'
                  ? `صفوفك المخصّصة: ${(currentUser.assignedClasses ?? []).join('، ') || 'غير محددة'} · موادك: ${(currentUser.assignedSubjects ?? []).join('، ') || 'غير محددة'}.`
                  : 'حساب الطالب وولي الأمر المعزول — يمكنك متابعة الحضور والعلامات والجلاء والواجبات اليومية.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {canAccess(currentUser, 'gate_scanner') && (
            <button
              type="button"
              onClick={() => setActiveModule('gate_scanner')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ScanLine className="w-4 h-4" />
              <span>فتح ماسح البوابة</span>
            </button>
          )}
          {canAccess(currentUser, 'grades') && currentUser.role !== 'student' && (
            <button
              type="button"
              onClick={() => setActiveModule('grades')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>رصد العلامات</span>
            </button>
          )}
          {currentUser.role === 'student' && (
            <button
              type="button"
              onClick={() => setActiveModule('report_card')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>عرض الجلاء المدرسي</span>
            </button>
          )}
        </div>
      </div>

      {/* Role-Adapted KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">
              {currentUser.role === 'student' ? 'نقاط التميز' : 'الطلاب ضمن نطاقك'}
            </span>
            <Users className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          </div>
          <p className="mt-2 font-display font-bold text-2xl tabular-nums text-slate-900 dark:text-white">
            {currentUser.role === 'student' ? ownStudent?.excellencePoints ?? 0 : visibleStudents.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {currentUser.role === 'student'
              ? `${ownStudent?.className ?? ''} · شعبة ${ownStudent?.section ?? ''}`
              : 'معزول حسب صلاحيات الحساب'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">الحضور اليومي</span>
            <ScanLine className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="mt-2 font-display font-bold text-2xl tabular-nums text-slate-900 dark:text-white">
            {presentToday} <span className="text-sm font-normal text-slate-500">حاضر · {lateToday} متأخر</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">بتاريخ {today}</p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">المعدل العام للعلامات</span>
            <GraduationCap className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="mt-2 font-display font-bold text-2xl tabular-nums text-slate-900 dark:text-white">
            {avgPercent}%
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            من إجمالي {visibleGrades.length} علامة مرصودة
          </p>
        </div>

        {canAccess(currentUser, 'accounting') && currentUser.role !== 'student' ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-medium">المقبوضات المحصّلة</span>
              <Wallet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            </div>
            <p className="mt-2 font-display font-bold text-xl tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(totalUsdCollected, 'USD')}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              + {formatCurrency(totalSypCollected, 'SYP')}
            </p>
          </div>
        ) : (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
              <span className="text-xs font-medium">الإشعارات الواردة</span>
              <CalendarDays className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            </div>
            <p className="mt-2 font-display font-bold text-2xl tabular-nums text-slate-900 dark:text-white">
              {visibleNotifications.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">تنبيهات العلامات والحضور</p>
          </div>
        )}
      </div>

      {/* Main Content Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left/Primary Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Student Digital QR Card Preview (for Student role) */}
          {ownStudent && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row items-center gap-6">
              <QrCodeCanvas value={ownStudent.qrToken} size={132} alt={`بطاقة ${ownStudent.fullName}`} />
              <div className="flex-1 text-center sm:text-right">
                <p className="text-xs font-medium text-amber-700 dark:text-amber-400">بطاقة الطالب الذكية</p>
                <h2 className="font-display font-bold text-xl text-slate-900 dark:text-white mt-1">
                  {ownStudent.fullName}
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  {ownStudent.className} · شعبة {ownStudent.section} · الرقم #{ownStudent.code}
                </p>
                <p className="text-xs font-mono text-slate-500 mt-2">{ownStudent.qrToken}</p>
                <button
                  type="button"
                  onClick={() => setActiveModule('students_qr')}
                  className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold cursor-pointer"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>فتح البطاقة للطباعة</span>
                </button>
              </div>
            </div>
          )}

          {/* Recent Attendance Table */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                سجل الحضور الأخير
              </h2>
              {canAccess(currentUser, 'gate_scanner') && (
                <button
                  type="button"
                  onClick={() => setActiveModule('gate_scanner')}
                  className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <span>ماسح البوابة</span>
                  <ArrowLeft className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-right font-semibold px-5 py-3">الطالب</th>
                    <th className="text-right font-semibold px-4 py-3">الصف</th>
                    <th className="text-right font-semibold px-4 py-3">الوقت</th>
                    <th className="text-right font-semibold px-4 py-3">الطريقة</th>
                    <th className="text-right font-semibold px-5 py-3">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {visibleAttendance
                    .slice()
                    .sort((a, b) => b.timestamp - a.timestamp)
                    .slice(0, 6)
                    .map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {row.studentName}
                        </td>
                        <td className="px-4 py-3 text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {row.className}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {row.time} · {row.date}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {row.method === 'qr' ? 'بطاقة QR' : 'إدخال يدوي'}
                        </td>
                        <td className="px-5 py-3 whitespace-nowrap text-xs font-semibold">
                          <span
                            className={
                              row.status === 'present'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : row.status === 'late'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-rose-700 dark:text-rose-400'
                            }
                          >
                            {row.status === 'present' ? 'حاضر' : row.status === 'late' ? 'متأخر' : row.status === 'absent' ? 'غائب' : 'إذن'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  {visibleAttendance.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-sm text-slate-500">
                        لا توجد سجلات حضور مسجّلة حتى الآن.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Side Column: Announcements & Recent Alerts */}
        <div className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span>إعلانات المدرسة</span>
              </h2>
              {canAccess(currentUser, 'announcements') && (
                <button
                  type="button"
                  onClick={() => setActiveModule('announcements')}
                  className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  الكل
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {announcements.map((ann) => (
                <div key={ann.id} className="py-3 first:pt-0 last:pb-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {ann.title}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {ann.body}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-1.5 tabular-nums">
                    {ann.audience} · {ann.date}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                أحدث الإشعارات الفورية
              </h2>
              <button
                type="button"
                onClick={() => setActiveModule('notifications')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                الصندوق
              </button>
            </div>
            <div className="space-y-3">
              {visibleNotifications.slice(0, 4).map((n) => (
                <div key={n.id} className="pb-3 border-b border-slate-100 dark:border-slate-800 last:border-b-0 last:pb-0">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{n.title}</p>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {n.message}
                  </p>
                  <p className="text-[10px] text-slate-400 mt-1 tabular-nums">{n.createdAt}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
