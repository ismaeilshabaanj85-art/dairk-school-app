import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  FileSpreadsheet,
  Upload,
  Download,
  CheckCircle2,
  AlertCircle,
  BellRing,
  Plus,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { GradeType, StudentRecord } from '../types/school';
import { canWrite, filterGradesForUser, filterStudentsForUser } from '../utils/permissions';
import { getTodayIso, matchStudentByArabicName } from '../utils/arabicMatch';
import { sanitizeExcelCell } from '../utils/security';

interface ParsedRowPreview {
  rowId: number;
  rawName: string;
  score: number;
  matchedStudent: StudentRecord | null;
  confidence: number;
  status: 'exact' | 'fuzzy' | 'unmatched';
}

export const GradesUploaderView: React.FC = () => {
  const { db, currentUser, subjectNames, saveGradesBatch, pushToast } = useSchool();
  const [mode, setMode] = useState<'excel' | 'manual' | 'ledger'>('excel');

  const allowWrite = canWrite(currentUser, 'grades');
  const visibleStudents = useMemo(
    () => (currentUser ? filterStudentsForUser(currentUser, Object.values(db.students)) : []),
    [currentUser, db.students]
  );
  const visibleGrades = useMemo(
    () => (currentUser ? filterGradesForUser(currentUser, Object.values(db.grades)) : []),
    [currentUser, db.grades]
  );

  const allowedSubjects = useMemo(() => {
    if (currentUser?.role === 'teacher' && currentUser.assignedSubjects?.length) {
      return currentUser.assignedSubjects;
    }
    return subjectNames;
  }, [currentUser, subjectNames]);

  const [subject, setSubject] = useState(allowedSubjects[0] ?? 'الرياضيات');
  const activeSubject = allowedSubjects.includes(subject) ? subject : allowedSubjects[0] ?? 'الرياضيات';
  const [term, setTerm] = useState<'الفصل الأول' | 'الفصل الثاني'>('الفصل الأول');
  const [gradeType, setGradeType] = useState<GradeType>('exam');
  const [maxScore, setMaxScore] = useState(50);

  // Excel preview state
  const [previewRows, setPreviewRows] = useState<ParsedRowPreview[]>([]);
  const [saving, setSaving] = useState(false);

  // Manual entry state
  const [manualStudentId, setManualStudentId] = useState(visibleStudents[0]?.id ?? '');
  const [manualScore, setManualScore] = useState('');

  if (!currentUser) return null;

  const downloadExcelTemplate = () => {
    const sampleData = [
      { 'اسم الطالب': 'احمد ابراهيم خليل', 'العلامة': 47 },
      { 'اسم الطالب': 'فاطمه مصطفي على', 'العلامة': 49 },
      { 'اسم الطالب': 'عمر حسن الداوود', 'العلامة': 41 },
      { 'اسم الطالب': 'ليان سليمان الاحمد', 'العلامة': 45 },
    ];
    const ws = XLSX.utils.json_to_sheet(sampleData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'العلامات');
    XLSX.writeFile(wb, 'نموذج_علامات_مدرسة_ديرك.xlsx');
    pushToast('تم تحميل النموذج الجاهز', 'يمكنك تعديل الأسماء والعلامات وإعادة رفعه.', 'success');
  };

  const processRows = (rawObjects: Array<Record<string, unknown>>) => {
    const allStudentsPool =
      currentUser.role === 'teacher' ? visibleStudents : Object.values(db.students);

    const parsed: ParsedRowPreview[] = rawObjects
      .map((obj, idx) => {
        const keys = Object.keys(obj);
        const nameKey =
          keys.find((k) => k.includes('اسم') || k.toLowerCase().includes('name')) ?? keys[0];
        const scoreKey =
          keys.find((k) => k.includes('علام') || k.includes('درج') || k.toLowerCase().includes('score') || k.toLowerCase().includes('grade')) ??
          keys[1];

        const rawName = sanitizeExcelCell(obj[nameKey], 120);
        const rawScore = Number(obj[scoreKey]);
        if (!rawName || Number.isNaN(rawScore)) return null;

        const match = matchStudentByArabicName(rawName, allStudentsPool, 0.72);
        return {
          rowId: idx + 1,
          rawName,
          score: Math.min(maxScore, Math.max(0, rawScore)),
          matchedStudent: match.student,
          confidence: match.confidence,
          status: match.status,
        };
      })
      .filter((x): x is ParsedRowPreview => x !== null);

    setPreviewRows(parsed);
    if (parsed.length === 0) {
      pushToast('لم يتم العثور على صفوف صالحة', 'تأكد من وجود عمودي: اسم الطالب و العلامة.', 'warning');
    } else {
      const matched = parsed.filter((r) => r.matchedStudent).length;
      pushToast(`تم تحليل ${parsed.length} صف`, `تمت مطابقة ${matched} طالب بالذكاء اللغوي العربي.`, 'info');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      processRows(rows);
    } catch {
      pushToast('خطأ في قراءة الملف', 'تأكد من اختيار ملف .xlsx أو .csv صالح.', 'error');
    }
    e.target.value = '';
  };

  const handleLoadFuzzyDemo = () => {
    processRows([
      { 'اسم الطالب': 'احمد ابراهيم خليل', 'العلامة': 48 },
      { 'اسم الطالب': 'فاطمه مصطفي على', 'العلامة': 50 },
      { 'اسم الطالب': 'عمر حسن الداوود', 'العلامة': 42 },
      { 'اسم الطالب': 'ليان سليمان الاحمد', 'العلامة': 46 },
      { 'اسم الطالب': 'طالب غير مسجل بالصف', 'العلامة': 35 },
    ]);
  };

  const handleConfirmBatchSave = async () => {
    const valid = previewRows.filter((r) => r.matchedStudent !== null);
    if (valid.length === 0) {
      pushToast('لا توجد صفوف مطابقة للحفظ', undefined, 'warning');
      return;
    }
    setSaving(true);
    await saveGradesBatch(
      valid.map((r) => ({
        studentId: r.matchedStudent!.id,
        studentName: r.matchedStudent!.fullName,
        className: r.matchedStudent!.className,
        subject: activeSubject,
        term,
        type: gradeType,
        score: r.score,
        maxScore,
        date: getTodayIso(),
        recordedBy: currentUser.fullName,
      }))
    );
    setSaving(false);
    setPreviewRows([]);
  };

  const handleManualSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = visibleStudents.find((s) => s.id === manualStudentId);
    const numScore = Number(manualScore);
    if (!stu || manualScore.trim() === '' || Number.isNaN(numScore)) {
      pushToast('يرجى تحديد الطالب والعلامة الصحيحة', undefined, 'warning');
      return;
    }
    await saveGradesBatch([
      {
        studentId: stu.id,
        studentName: stu.fullName,
        className: stu.className,
        subject: activeSubject,
        term,
        type: gradeType,
        score: Math.min(maxScore, Math.max(0, numScore)),
        maxScore,
        date: getTodayIso(),
        recordedBy: currentUser.fullName,
      },
    ]);
    setManualScore('');
  };

  const matchedCount = previewRows.filter((r) => r.matchedStudent).length;
  const unmatchedCount = previewRows.length - matchedCount;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            رصد ورفع العلامات + الإشعارات الفورية
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            استيراد ذكي من ملفات إكسل / CSV مع معالجة الإملاء العربي (أ/إ/آ ← ا، ة ← ه، ى ← ي) وإشعار فوري للطلاب.
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="inline-flex items-center p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 shrink-0">
          {allowWrite && (
            <>
              <button
                type="button"
                onClick={() => setMode('excel')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'excel'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                رفع إكسل الذكي
              </button>
              <button
                type="button"
                onClick={() => setMode('manual')}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'manual'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                إدخال يدوي
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setMode('ledger')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              mode === 'ledger' || !allowWrite
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            سجل العلامات ({visibleGrades.length})
          </button>
        </div>
      </div>

      {/* Assessment Context Bar */}
      {allowWrite && mode !== 'ledger' && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label htmlFor="gr-subject" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">المادة الدراسية</label>
            <select
              id="gr-subject"
              value={activeSubject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              {allowedSubjects.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="gr-term" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">الفصل الدراسي</label>
            <select
              id="gr-term"
              value={term}
              onChange={(e) => setTerm(e.target.value as 'الفصل الأول' | 'الفصل الثاني')}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="الفصل الأول">الفصل الأول</option>
              <option value="الفصل الثاني">الفصل الثاني</option>
            </select>
          </div>
          <div>
            <label htmlFor="gr-type" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">نوع التقييم</label>
            <select
              id="gr-type"
              value={gradeType}
              onChange={(e) => {
                const t = e.target.value as GradeType;
                setGradeType(t);
                setMaxScore(t === 'oral' ? 20 : t === 'quiz' ? 30 : 50);
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              <option value="oral">شفهي ومشاركة (من 20)</option>
              <option value="quiz">مذاكرة فصلية (من 30)</option>
              <option value="exam">امتحان نهائي (من 50)</option>
            </select>
          </div>
          <div>
            <label htmlFor="gr-max" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">العلامة العظمى</label>
            <input
              id="gr-max"
              type="number"
              min={5}
              max={100}
              value={maxScore}
              onChange={(e) => setMaxScore(Number(e.target.value) || 50)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
            />
          </div>
        </div>
      )}

      {/* Smart Excel/CSV Upload Mode */}
      {allowWrite && mode === 'excel' && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center space-y-4">
            <FileSpreadsheet className="w-10 h-10 mx-auto text-blue-700 dark:text-blue-400" />
            <div>
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                استيراد ملف العلامات (.xlsx أو .csv)
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-lg mx-auto">
                يقرأ النظام عمودي «اسم الطالب» و«العلامة» ويطابق الأسماء العربية تلقائياً حتى مع اختلاف الهمزات والتاء المربوطة والألف المقصورة.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>اختيار ملف إكسل / CSV</span>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={downloadExcelTemplate}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-sm font-semibold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>تحميل نموذج إكسل جاهز</span>
              </button>
              <button
                type="button"
                onClick={handleLoadFuzzyDemo}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-amber-500/40 bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 text-sm font-semibold cursor-pointer"
              >
                <span>تجربة المطابقة العربية الذكية</span>
              </button>
            </div>
          </div>

          {previewRows.length > 0 && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <span className="font-display font-bold text-slate-900 dark:text-white">
                    معاينة المطابقة قبل الاعتماد
                  </span>
                  <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    متطابق: {matchedCount}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                    غير متطابق: {unmatchedCount}
                  </span>
                </div>

                <button
                  type="button"
                  disabled={saving || matchedCount === 0}
                  onClick={handleConfirmBatchSave}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
                >
                  <BellRing className="w-4 h-4" />
                  <span>اعتماد {matchedCount} علامة وإرسال إشعار فوري</span>
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                    <tr>
                      <th className="text-right font-semibold px-5 py-3">الاسم في الملف</th>
                      <th className="text-right font-semibold px-4 py-3">الطالب المطابق في المدرسة</th>
                      <th className="text-right font-semibold px-4 py-3">الدقة</th>
                      <th className="text-right font-semibold px-4 py-3">العلامة</th>
                      <th className="text-right font-semibold px-5 py-3">الحالة</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {previewRows.map((row) => (
                      <tr key={row.rowId}>
                        <td className="px-5 py-3 text-slate-800 dark:text-slate-200">{row.rawName}</td>
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-white">
                          {row.matchedStudent ? `${row.matchedStudent.fullName} (${row.matchedStudent.className})` : '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500">
                          {Math.round(row.confidence * 100)}%
                        </td>
                        <td className="px-4 py-3 font-mono font-bold tabular-nums text-blue-700 dark:text-blue-400">
                          <span dir="ltr" className="inline-block">{row.score} / {maxScore}</span>
                        </td>
                        <td className="px-5 py-3 text-xs font-semibold">
                          {row.matchedStudent ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {row.status === 'exact' ? 'تطابق تام' : 'مطابقة ذكية'}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-400">
                              <AlertCircle className="w-3.5 h-3.5" /> غير متطابق
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Manual Entry Mode */}
      {allowWrite && mode === 'manual' && (
        <form
          onSubmit={handleManualSave}
          className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row items-end gap-4"
        >
          <div className="flex-1 w-full">
            <label htmlFor="man-stu" className="block text-xs font-semibold mb-1.5">الطالب</label>
            <select
              id="man-stu"
              value={manualStudentId}
              onChange={(e) => setManualStudentId(e.target.value)}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            >
              {visibleStudents.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} — {s.className} (#{s.code})
                </option>
              ))}
            </select>
          </div>
          <div className="w-full sm:w-44">
            <label htmlFor="man-score" className="block text-xs font-semibold mb-1.5">العلامة (من {maxScore})</label>
            <input
              id="man-score"
              type="number"
              min={0}
              max={maxScore}
              step="0.5"
              value={manualScore}
              onChange={(e) => setManualScore(e.target.value)}
              placeholder={`0 - ${maxScore}`}
              className="w-full h-11 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums"
            />
          </div>
          <button
            type="submit"
            className="w-full sm:w-auto h-11 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>حفظ وإشعار الطالب</span>
          </button>
        </form>
      )}

      {/* Grades Ledger */}
      {(mode === 'ledger' || !allowWrite) && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-right font-semibold px-5 py-3">الطالب</th>
                  <th className="text-right font-semibold px-4 py-3">المادة</th>
                  <th className="text-right font-semibold px-4 py-3">النوع</th>
                  <th className="text-right font-semibold px-4 py-3">العلامة</th>
                  <th className="text-right font-semibold px-4 py-3">النسبة</th>
                  <th className="text-right font-semibold px-5 py-3">التاريخ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {visibleGrades
                  .slice()
                  .sort((a, b) => b.timestamp - a.timestamp)
                  .map((g) => {
                    const pct = g.maxScore > 0 ? Math.round((g.score / g.maxScore) * 100) : 0;
                    return (
                      <tr key={g.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="px-5 py-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">{g.studentName}</td>
                        <td className="px-4 py-3 whitespace-nowrap text-slate-700 dark:text-slate-300">{g.subject}</td>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {g.type === 'oral' ? 'شفهي' : g.type === 'quiz' ? 'مذاكرة' : 'امتحان'}
                        </td>
                        <td className="px-4 py-3 font-mono font-bold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                          <span dir="ltr" className="inline-block">{g.score} / {g.maxScore}</span>
                        </td>
                        <td className="px-4 py-3 font-mono text-xs tabular-nums whitespace-nowrap font-semibold text-blue-700 dark:text-blue-400">
                          {pct}%
                        </td>
                        <td className="px-5 py-3 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">
                          {g.date}
                        </td>
                      </tr>
                    );
                  })}
                {visibleGrades.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-500">
                      لا توجد علامات مسجّلة ضمن نطاق هذا الحساب حالياً.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
