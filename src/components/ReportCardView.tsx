import React, { useMemo, useState } from 'react';
import { Award, MessageCircle, Printer } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { buildWhatsAppGradesUrl, computeStudentReport, getTodayIso } from '../utils/arabicMatch';
import { filterStudentsForUser } from '../utils/permissions';
import { ExcellenceCertificateModal, CertificateData } from './common/ExcellenceCertificateModal';

export const ReportCardView: React.FC = () => {
  const { db, currentUser } = useSchool();
  const visibleStudents = useMemo(
    () => (currentUser ? filterStudentsForUser(currentUser, Object.values(db.students)) : []),
    [currentUser, db.students]
  );

  const [selectedStudentId, setSelectedStudentId] = useState(visibleStudents[0]?.id ?? '');
  const [term, setTerm] = useState<'الفصل الأول' | 'الفصل الثاني'>('الفصل الأول');
  const [certificate, setCertificate] = useState<CertificateData | null>(null);

  if (!currentUser) return null;

  const student =
    visibleStudents.find((s) => s.id === selectedStudentId) ?? visibleStudents[0];

  if (!student) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
        لا يوجد طالب ضمن نطاق هذا الحساب لعرض الجلاء المدرسي.
      </div>
    );
  }

  const classPeers = Object.values(db.students).filter(
    (s) => s.className === student.className && s.section === student.section
  );
  const allGrades = Object.values(db.grades);
  const summary = computeStudentReport(student, allGrades, classPeers, term);
  const gradesWaUrl = buildWhatsAppGradesUrl({
    parentPhone: student.parentPhone,
    studentName: student.fullName,
    className: student.className,
    section: student.section,
    term,
    overallPercent: summary.overallPercent,
    overallLabel: summary.overallLabel,
    rank: summary.rank,
    totalInClass: summary.totalInClass,
    rows: summary.rows.map((r) => ({
      subject: r.subject,
      finalPercent: r.finalPercent,
      gradeLabel: r.gradeLabel,
    })),
  });

  const openCertificate = () => {
    setCertificate({
      studentName: student.fullName,
      studentCode: student.code,
      className: student.className,
      section: student.section,
      rank: summary.rank,
      overallPercent: summary.overallPercent,
      gradeLabel: summary.overallLabel,
      term,
      academicYear: db.meta.academicYear,
      schoolName: db.meta.schoolName,
      schoolNameEn: db.meta.schoolNameEn,
      principalName: db.meta.principalName,
      issueDate: getTodayIso(),
    });
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="no-print flex flex-col gap-3.5">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-slate-900 dark:text-white">
            الجلاء المدرسي الرسمي (A4)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            حساب تلقائي لمعدلات الشفهي والمذاكرة والامتحان مع الترتيب الصفي والمعدل التراكمي GPA.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {visibleStudents.length > 1 && (
            <select
              aria-label="اختيار الطالب"
              value={student.id}
              onChange={(e) => setSelectedStudentId(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              {visibleStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} — {s.className}
                </option>
              ))}
            </select>
          )}
          <select
            aria-label="اختيار الفصل"
            value={term}
            onChange={(e) => setTerm(e.target.value as 'الفصل الأول' | 'الفصل الثاني')}
            className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          >
            <option value="الفصل الأول">الفصل الأول</option>
            <option value="الفصل الثاني">الفصل الثاني</option>
          </select>
          <a
            href={gradesWaUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold whitespace-nowrap"
          >
            <MessageCircle className="w-4 h-4" />
            <span>إرسال واتساب</span>
          </a>
          <button
            type="button"
            onClick={openCertificate}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-sm font-bold cursor-pointer whitespace-nowrap"
          >
            <Award className="w-4 h-4" />
            <span>شهادة تقدير</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            <span>طباعة الجلاء A4</span>
          </button>
        </div>
      </div>

      {/* Printable Official A4 Report Card */}
      <article className="mx-auto max-w-4xl rounded-2xl border-2 border-slate-900/15 dark:border-slate-700 bg-white text-slate-900 p-6 sm:p-10 shadow-sm print-shadow-none space-y-6">
        {/* Official Crest Header */}
        <div className="flex items-center justify-between border-b-2 border-amber-600 pb-5 gap-4">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center font-display font-extrabold text-xl border border-amber-500/50 shrink-0">
              DS
            </div>
            <div>
              <h2 className="font-display font-bold text-2xl text-slate-900">
                {db.meta.schoolName}
              </h2>
              <p className="font-mono text-[11px] tracking-[0.18em] text-slate-500 mt-0.5">
                {db.meta.schoolNameEn}
              </p>
              <p className="text-sm font-semibold text-amber-700 mt-0.5">
                كشف العلامات والجلاء المدرسي الرسمي — {term}
              </p>
              <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                العام الدراسي {db.meta.academicYear}
              </p>
            </div>
          </div>

          <div className="text-left hidden sm:block">
            <p className="text-xs text-slate-500">الرقم المدرسي</p>
            <p className="font-mono font-bold text-lg text-blue-800 tabular-nums">#{student.code}</p>
          </div>
        </div>

        {/* Student Metadata */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 px-5 rounded-xl bg-slate-50 border border-slate-200 text-sm">
          <div>
            <p className="text-xs text-slate-500">اسم الطالب</p>
            <p className="font-bold text-slate-900 mt-0.5">{student.fullName}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">الصف والشعبة</p>
            <p className="font-bold text-slate-900 mt-0.5">
              {student.className} ({student.section})
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">الترتيب على الشعبة</p>
            <p className="font-bold text-blue-800 tabular-nums mt-0.5">
              المركز {summary.rank} من {summary.totalInClass}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">المعدل التراكمي (GPA)</p>
            <p className="font-bold text-emerald-700 tabular-nums mt-0.5">
              <span dir="ltr" className="inline-block">{summary.gpa} / 4.00</span>
            </p>
          </div>
        </div>

        {/* Grades Breakdown Table */}
        <div className="overflow-x-auto border border-slate-200 rounded-xl">
          <table className="w-full text-sm">
            <thead className="bg-slate-900 text-white text-xs">
              <tr>
                <th className="text-right font-semibold px-4 py-3">المادة الدراسية</th>
                <th className="text-center font-semibold px-3 py-3">الشفهي (20%)</th>
                <th className="text-center font-semibold px-3 py-3">المذاكرة (30%)</th>
                <th className="text-center font-semibold px-3 py-3">الامتحان (50%)</th>
                <th className="text-center font-semibold px-3 py-3">المعدل النهائي</th>
                <th className="text-right font-semibold px-4 py-3">التقدير</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {summary.rows.map((row) => (
                <tr key={row.subject}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{row.subject}</td>
                  <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-700">
                    {row.oralAvg !== null ? `${row.oralAvg}%` : '—'}
                  </td>
                  <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-700">
                    {row.quizAvg !== null ? `${row.quizAvg}%` : '—'}
                  </td>
                  <td className="px-3 py-3 text-center font-mono tabular-nums text-slate-700">
                    {row.examAvg !== null ? `${row.examAvg}%` : '—'}
                  </td>
                  <td className="px-3 py-3 text-center font-mono font-bold tabular-nums text-blue-800">
                    {row.finalPercent}%
                  </td>
                  <td className="px-4 py-3 font-semibold text-emerald-700">{row.gradeLabel}</td>
                </tr>
              ))}
              {summary.rows.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    لا توجد علامات مرصودة لهذا الفصل الدراسي بعد.
                  </td>
                </tr>
              )}
            </tbody>
            {summary.rows.length > 0 && (
              <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-bold">
                <tr>
                  <td colSpan={4} className="px-4 py-3.5 text-slate-900">
                    المعدل العام النهائي ({term})
                  </td>
                  <td className="px-3 py-3.5 text-center font-mono text-lg tabular-nums text-blue-800">
                    {summary.overallPercent}%
                  </td>
                  <td className="px-4 py-3.5 text-emerald-700">{summary.overallLabel}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Remarks & Official Signatures */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 text-sm">
          <div className="rounded-xl border border-slate-200 p-4 space-y-1.5">
            <p className="text-xs font-bold text-slate-600">ملاحظة الإدارة التربوية</p>
            <p className="text-slate-800 leading-relaxed">
              {summary.overallPercent >= 90
                ? 'أداء أكاديمي استثنائي وتفوق واضح في جميع المواد الدراسية. نتمنى لك دوام التميز.'
                : summary.overallPercent >= 75
                  ? 'مستوى ممتاز وانضباط مشرّف خلال الفصل الدراسي مع تمنياتنا بمزيد من التقدم.'
                  : 'يُوصى بتعزيز المتابعة اليومية للواجبات المنزلية لتحقيق نتائج أعلى في الفصل القادم.'}
            </p>
            <p className="text-xs text-slate-500 pt-1 tabular-nums">
              نقاط التميز والسلوك: {student.excellencePoints} نقطة
            </p>
          </div>
          <div className="flex flex-col justify-between gap-6 p-4">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
              <span>توقيع الموجّه التربوي</span>
              <span>ختم وتوقيع المدير العام</span>
            </div>
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>___________________</span>
              <span className="font-semibold text-slate-800">{db.meta.principalName}</span>
            </div>
          </div>
        </div>
      </article>

      <ExcellenceCertificateModal data={certificate} onClose={() => setCertificate(null)} />
    </div>
  );
};
