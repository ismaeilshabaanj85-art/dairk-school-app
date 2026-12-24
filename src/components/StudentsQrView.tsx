import React, { useMemo, useState } from 'react';
import { Printer, UserPlus, Search, QrCode, X } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { StudentRecord } from '../types/school';
import { canWrite, filterStudentsForUser } from '../utils/permissions';
import { QrCodeCanvas } from './common/QrCodeCanvas';
import { Avatar } from './common/Avatar';

const VipStudentIdCard: React.FC<{ student: StudentRecord; schoolName: string }> = ({ student, schoolName }) => (
  <div className="print-avoid-break rounded-2xl border border-amber-500/40 bg-white text-slate-900 overflow-hidden shadow-sm print-shadow-none flex flex-col">
    <div className="bg-gradient-to-l from-slate-950 via-blue-950 to-slate-900 px-4 py-3 text-white flex items-center justify-between">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-white/10 border border-amber-400/50 text-amber-300 flex items-center justify-center font-display font-bold text-xs shrink-0">
          DS
        </div>
        <div>
          <p className="font-display font-bold text-sm leading-tight">{schoolName}</p>
          <p className="text-[10px] text-amber-300 font-mono tracking-wider">DAIRAK SCHOOL · VIP ID</p>
        </div>
      </div>
      <span className="text-[10px] font-mono tabular-nums text-slate-300">{student.academicYear}</span>
    </div>

    <div className="p-4 flex items-center justify-between gap-4">
      <div className="flex items-center gap-3 min-w-0">
        <Avatar
          name={student.fullName}
          size="lg"
          tone={student.gender === 'female' ? 'gold' : 'blue'}
        />
        <div className="min-w-0">
          <p className="font-display font-bold text-base text-slate-900 truncate">{student.fullName}</p>
          <p className="text-xs text-slate-600 mt-0.5">
            {student.className} · شعبة {student.section}
          </p>
          <p dir="ltr" className="text-xs font-mono font-semibold text-blue-800 mt-1 tabular-nums text-right">
            ID: {student.code}
          </p>
          <p className="text-[10px] text-slate-500 mt-0.5">ولي الأمر: {student.parentName}</p>
        </div>
      </div>
      <div className="shrink-0 flex flex-col items-center">
        <QrCodeCanvas value={student.qrToken} size={86} alt={`QR ${student.fullName}`} />
        <span className="text-[9px] font-mono text-slate-500 mt-1 tracking-tight">{student.qrToken.slice(0, 14)}</span>
      </div>
    </div>

    <div className="px-4 py-2 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-600">
      <span>امسح الرمز عند البوابة لتوثيق الحضور</span>
      <span className="font-semibold text-amber-700">معتمدة رسمياً</span>
    </div>
  </div>
);

export const StudentsQrView: React.FC = () => {
  const { db, currentUser, classNames, getSectionsForClass, upsertStudent, pushToast } = useSchool();
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [printMode, setPrintMode] = useState<'none' | 'single' | 'bulk'>('none');
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  const [newStu, setNewStu] = useState({
    fullName: '',
    code: '',
    className: classNames[0] ?? '',
    section: getSectionsForClass(classNames[0] ?? '')[0] ?? 'أ',
    gender: 'male' as 'male' | 'female',
    parentName: '',
    parentPhone: '',
    tuitionTotalUsd: 650,
    tuitionTotalSyp: 6500000,
  });

  if (!currentUser) return null;

  const allowWrite = canWrite(currentUser, 'students_qr');
  const activeNewClass = classNames.includes(newStu.className) ? newStu.className : classNames[0] ?? '';
  const availableSections = getSectionsForClass(activeNewClass);
  const activeNewSection = availableSections.includes(newStu.section) ? newStu.section : availableSections[0] ?? 'أ';

  const visibleStudents = useMemo(
    () => filterStudentsForUser(currentUser, Object.values(db.students)),
    [currentUser, db.students]
  );

  const filtered = visibleStudents.filter((s) => {
    const matchesClass = classFilter === 'all' || s.className === classFilter;
    const q = search.trim().toLowerCase();
    const matchesQuery =
      !q || s.fullName.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || s.qrToken.toLowerCase().includes(q);
    return matchesClass && matchesQuery;
  });

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStu.fullName.trim() || !newStu.code.trim()) {
      pushToast('بيانات مطلوبة', 'يرجى إدخال اسم الطالب ورقمه المدرسي.', 'warning');
      return;
    }
    const id = `stu-${newStu.code.trim()}`;
    await upsertStudent({
      id,
      code: newStu.code.trim(),
      fullName: newStu.fullName.trim(),
      className: activeNewClass,
      section: activeNewSection,
      gender: newStu.gender,
      parentName: newStu.parentName.trim() || 'ولي الأمر',
      parentPhone: newStu.parentPhone.trim() || '0944000000',
      academicYear: db.meta.academicYear,
      tuitionTotalUsd: Number(newStu.tuitionTotalUsd) || 0,
      tuitionTotalSyp: Number(newStu.tuitionTotalSyp) || 0,
      excellencePoints: 0,
      behaviorNotesCount: 0,
    });
    setNewStu({
      fullName: '',
      code: '',
      className: classNames[0] ?? '',
      section: getSectionsForClass(classNames[0] ?? '')[0] ?? 'أ',
      gender: 'male',
      parentName: '',
      parentPhone: '',
      tuitionTotalUsd: 650,
      tuitionTotalSyp: 6500000,
    });
    setShowAddForm(false);
  };

  const triggerSinglePrint = (student: StudentRecord) => {
    setSelectedStudent(student);
    setPrintMode('single');
    setTimeout(() => window.print(), 250);
  };

  const triggerBulkPrint = () => {
    setPrintMode('bulk');
    setTimeout(() => window.print(), 300);
  };

  return (
    <div className="space-y-6">
      {/* Header Toolbar */}
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            الطلاب وبطاقات QR الذكية
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            توليد تلقائي لرمز QR موقّع لكل طالب مع طباعة البطاقة المفردة أو كشف A4 جماعي للصف.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {filtered.length > 1 && (
            <button
              type="button"
              onClick={triggerBulkPrint}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة جماعية A4 ({filtered.length})</span>
            </button>
          )}
          {allowWrite && (
            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              <span>إضافة طالب وتوليد QR</span>
            </button>
          )}
        </div>
      </div>

      {/* Add Student Form */}
      {showAddForm && allowWrite && (
        <form
          onSubmit={handleAddStudent}
          className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">تسجيل طالب جديد</h2>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              aria-label="إغلاق النموذج"
              className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label htmlFor="stu-name" className="block text-xs font-semibold mb-1">اسم الطالب الكامل</label>
              <input
                id="stu-name"
                type="text"
                value={newStu.fullName}
                onChange={(e) => setNewStu({ ...newStu, fullName: e.target.value })}
                placeholder="مثال: رامي عبد القادر"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label htmlFor="stu-code" className="block text-xs font-semibold mb-1">الرقم المدرسي (ID)</label>
              <input
                id="stu-code"
                type="text"
                dir="ltr"
                value={newStu.code}
                onChange={(e) => setNewStu({ ...newStu, code: e.target.value })}
                placeholder="1009"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-right"
              />
            </div>
            <div>
              <label htmlFor="stu-class" className="block text-xs font-semibold mb-1">الصف الدراسي</label>
              <select
                id="stu-class"
                value={activeNewClass}
                onChange={(e) => {
                  const nextClass = e.target.value;
                  const secs = getSectionsForClass(nextClass);
                  setNewStu({ ...newStu, className: nextClass, section: secs[0] ?? 'أ' });
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {classNames.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="stu-section" className="block text-xs font-semibold mb-1">الشعبة</label>
              <select
                id="stu-section"
                value={activeNewSection}
                onChange={(e) => setNewStu({ ...newStu, section: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {availableSections.map((sec) => (
                  <option key={sec} value={sec}>{sec}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="stu-parent" className="block text-xs font-semibold mb-1">اسم ولي الأمر</label>
              <input
                id="stu-parent"
                type="text"
                value={newStu.parentName}
                onChange={(e) => setNewStu({ ...newStu, parentName: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </div>
            <div>
              <label htmlFor="stu-phone" className="block text-xs font-semibold mb-1">رقم واتساب ولي الأمر</label>
              <input
                id="stu-phone"
                type="text"
                dir="ltr"
                value={newStu.parentPhone}
                onChange={(e) => setNewStu({ ...newStu, parentPhone: e.target.value })}
                placeholder="0944123456"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-right"
              />
            </div>
            <div>
              <label htmlFor="stu-usd" className="block text-xs font-semibold mb-1">القسط السنوي (USD)</label>
              <input
                id="stu-usd"
                type="number"
                value={newStu.tuitionTotalUsd}
                onChange={(e) => setNewStu({ ...newStu, tuitionTotalUsd: Number(e.target.value) })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono"
              />
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                className="w-full h-10 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold cursor-pointer"
              >
                حفظ وتوليد البطاقة
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Search & Filter */}
      {visibleStudents.length > 1 && (
        <div className="no-print flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث بالاسم أو الرقم المدرسي أو رمز QR..."
              className="w-full h-10 pr-10 pl-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>
          <select
            aria-label="تصفية حسب الصف"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-sm"
          >
            <option value="all">جميع الصفوف</option>
            {classNames.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
      )}

      {/* Screen Cards Grid / Print Output */}
      <div
        className={`grid gap-5 ${
          printMode === 'single'
            ? 'grid-cols-1 max-w-md mx-auto'
            : 'grid-cols-1 md:grid-cols-2'
        }`}
      >
        {(printMode === 'single' && selectedStudent ? [selectedStudent] : filtered).map((student) => (
          <div key={student.id} className="space-y-2">
            <VipStudentIdCard student={student} schoolName={db.meta.schoolName} />
            <div className="no-print flex items-center justify-between px-1">
              <span className="text-[11px] font-mono text-slate-500 truncate max-w-[240px]">
                {student.qrToken}
              </span>
              <button
                type="button"
                onClick={() => triggerSinglePrint(student)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة البطاقة</span>
              </button>
            </div>
          </div>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
          <QrCode className="w-8 h-8 mx-auto text-slate-400 mb-3" />
          <p className="text-sm text-slate-500">لا توجد بطاقات طلاب مطابقة لعملية البحث.</p>
        </div>
      )}
    </div>
  );
};
