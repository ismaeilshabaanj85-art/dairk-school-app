import React, { useMemo, useState } from 'react';
import { BookOpen, FileText, ExternalLink, Plus, Trash2 } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { StudyMaterial } from '../types/school';
import { canWrite, filterMaterialsForUser } from '../utils/permissions';
import { sanitizeUrl } from '../utils/security';

export const LibraryView: React.FC = () => {
  const { db, currentUser, classNames, getSubjectsForClass, addStudyMaterial, deleteStudyMaterial, pushToast } = useSchool();
  const [filterKind, setFilterKind] = useState<'ALL' | StudyMaterial['kind']>('ALL');
  const [title, setTitle] = useState('');
  const [className, setClassName] = useState<string>(classNames[0] ?? '');
  const [subject, setSubject] = useState<string>('');
  const [kind, setKind] = useState<StudyMaterial['kind']>('ملخص');
  const [url, setUrl] = useState('');

  if (!currentUser) return null;
  const allowWrite = canWrite(currentUser, 'library');

  const classOptions = currentUser.assignedClasses?.length
    ? currentUser.assignedClasses
    : classNames;
  const activeClassName = classOptions.includes(className) ? className : classOptions[0] ?? '';
  const classSubjectOptions = getSubjectsForClass(activeClassName);
  const subjectOptions = currentUser.assignedSubjects?.length
    ? currentUser.assignedSubjects
    : classSubjectOptions;
  const activeSubject = subjectOptions.includes(subject) ? subject : subjectOptions[0] ?? '';

  const allMaterials = useMemo(
    () => filterMaterialsForUser(currentUser, Object.values(db.studyMaterials ?? {}), Object.values(db.students)),
    [currentUser, db.studyMaterials, db.students]
  );

  const materials =
    filterKind === 'ALL' ? allMaterials : allMaterials.filter((m) => m.kind === filterKind);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      pushToast('أدخل عنوان الملف أو المرجع', undefined, 'warning');
      return;
    }
    const safeLink = sanitizeUrl(url.trim());
    if (!safeLink) {
      pushToast('رابط غير آمن', 'يرجى إدخال رابط يبدأ بـ https:// أو http://', 'warning');
      return;
    }
    await addStudyMaterial({
      className: activeClassName,
      subject: activeSubject,
      title: title.trim(),
      kind,
      url: safeLink,
      uploadedBy: currentUser.fullName,
    });
    setTitle('');
    setUrl('');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-slate-900 dark:text-white">
            المكتبة والملفات التعليمية
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            مستودع الملخصات وأوراق العمل والمراجع الرقمية المعزولة حسب صف ومادة كل حساب.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 self-start sm:self-auto shrink-0">
          {(['ALL', 'ملخص', 'أوراق عمل', 'مرجع'] as const).map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilterKind(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                filterKind === k
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {k === 'ALL' ? 'الكل' : k}
            </button>
          ))}
        </div>
      </div>

      {allowWrite && (
        <form onSubmit={handleAdd} className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="lib-class" className="block text-xs font-bold mb-1">الصف</label>
              <select
                id="lib-class"
                value={activeClassName}
                onChange={(e) => {
                  const next = e.target.value;
                  setClassName(next);
                  const nextSubs = currentUser.assignedSubjects?.length ? currentUser.assignedSubjects : getSubjectsForClass(next);
                  if (nextSubs.length && !nextSubs.includes(subject)) setSubject(nextSubs[0]);
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {classOptions.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="lib-sub" className="block text-xs font-bold mb-1">المادة</label>
              <select id="lib-sub" value={activeSubject} onChange={(e) => setSubject(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                {subjectOptions.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="lib-kind" className="block text-xs font-bold mb-1">نوع الملف</label>
              <select id="lib-kind" value={kind} onChange={(e) => setKind(e.target.value as StudyMaterial['kind'])} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                <option value="ملخص">ملخص</option>
                <option value="أوراق عمل">أوراق عمل</option>
                <option value="مرجع">مرجع</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان الملخص أو ورقة العمل أو المرجع..."
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <input
              type="url"
              dir="ltr"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-left"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold cursor-pointer">
              <Plus className="w-4 h-4" />
              <span>إضافة إلى المكتبة</span>
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {materials.map((mat) => {
          const safeLink = sanitizeUrl(mat.url);
          return (
            <div key={mat.id} className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
                    <FileText className="w-3.5 h-3.5" />
                    {mat.kind}
                  </span>
                  {allowWrite && (
                    <button type="button" onClick={() => deleteStudyMaterial(mat.id)} aria-label={`حذف ${mat.title}`} className="text-slate-400 hover:text-rose-600 cursor-pointer">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <h2 className="font-display font-bold text-base text-slate-900 dark:text-white mt-3 leading-snug">
                  {mat.title}
                </h2>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mt-1">
                  {mat.subject} · {mat.className}
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                <span className="text-[11px] text-slate-500 truncate">{mat.uploadedBy}</span>
                {safeLink ? (
                  <a
                    href={safeLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-xs font-bold text-blue-700 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-900/40 shrink-0"
                  >
                    <span>فتح الملف</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span className="text-[11px] text-slate-400">رابط غير صالح</span>
                )}
              </div>
            </div>
          );
        })}
        {materials.length === 0 && (
          <div className="md:col-span-2 lg:col-span-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center">
            <BookOpen className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
            <p className="text-sm text-slate-500">لا توجد ملفات أو مراجع رقمية مطابقة ضمن نطاق هذا الحساب.</p>
          </div>
        )}
      </div>
    </div>
  );
};
