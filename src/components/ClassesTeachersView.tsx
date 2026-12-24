import React, { useMemo, useState } from 'react';
import {
  Building2,
  GraduationCap,
  Plus,
  Pencil,
  Trash2,
  X,
  KeyRound,
  Phone,
  Users,
  BookOpen,
  Check,
  ShieldCheck,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { CurrencyCode, SchoolClassItem, TeacherRecord } from '../types/school';
import { canWrite } from '../utils/permissions';
import { formatCurrency } from '../utils/arabicMatch';
import { Avatar } from './common/Avatar';

type ManagerTab = 'classes' | 'teachers';

export const ClassesTeachersView: React.FC = () => {
  const {
    db,
    currentUser,
    classNames,
    subjectNames,
    upsertSchoolClass,
    deleteSchoolClass,
    upsertTeacher,
    deleteTeacher,
    pushToast,
  } = useSchool();

  const [tab, setTab] = useState<ManagerTab>('classes');

  // Class modal / drawer state
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClassId, setEditingClassId] = useState<string | null>(null);
  const [clsName, setClsName] = useState('');
  const [clsRoom, setClsRoom] = useState('');
  const [clsCapacity, setClsCapacity] = useState(30);
  const [clsSections, setClsSections] = useState<string[]>(['أ', 'ب']);
  const [clsSubjects, setClsSubjects] = useState<string[]>([]);
  const [newSectionInput, setNewSectionInput] = useState('');
  const [newSubjectInput, setNewSubjectInput] = useState('');
  // Inline quick-add chips on cards
  const [inlineSubDraft, setInlineSubDraft] = useState<Record<string, string>>({});
  const [inlineSecDraft, setInlineSecDraft] = useState<Record<string, string>>({});

  // Teacher drawer / modal state
  const [teacherModalOpen, setTeacherModalOpen] = useState(false);
  const [editingTeacherId, setEditingTeacherId] = useState<string | null>(null);
  const [tchName, setTchName] = useState('');
  const [tchSpecialty, setTchSpecialty] = useState('');
  const [tchPhone, setTchPhone] = useState('');
  const [tchSalary, setTchSalary] = useState('');
  const [tchCurrency, setTchCurrency] = useState<CurrencyCode>('USD');
  const [tchClasses, setTchClasses] = useState<string[]>([]);
  const [tchSections, setTchSections] = useState<string[]>(['أ']);
  const [tchSubjects, setTchSubjects] = useState<string[]>([]);
  const [tchLinkedUserId, setTchLinkedUserId] = useState<string | undefined>(undefined);
  const [createLogin, setCreateLogin] = useState(false);
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [savingTeacher, setSavingTeacher] = useState(false);

  if (!currentUser) return null;
  const allowWrite = canWrite(currentUser, 'classes_teachers');

  const classesList = useMemo(
    () => Object.values(db.classes ?? {}).sort((a, b) => a.name.localeCompare(b.name, 'ar')),
    [db.classes]
  );
  const teachersList = useMemo(
    () => Object.values(db.teachers ?? {}).sort((a, b) => a.fullName.localeCompare(b.fullName, 'ar')),
    [db.teachers]
  );
  const allStudents = useMemo(() => Object.values(db.students ?? {}), [db.students]);

  const allAvailableSections = useMemo(() => {
    const set = new Set<string>(['أ', 'ب', 'ج', 'د']);
    classesList.forEach((c) => c.sections.forEach((s) => set.add(s)));
    return Array.from(set);
  }, [classesList]);

  // Class modal helpers
  const openNewClassModal = () => {
    setEditingClassId(null);
    setClsName('');
    setClsRoom('');
    setClsCapacity(30);
    setClsSections(['أ', 'ب']);
    setClsSubjects(subjectNames.slice(0, 4));
    setNewSectionInput('');
    setNewSubjectInput('');
    setClassModalOpen(true);
  };

  const openEditClassModal = (item: SchoolClassItem) => {
    setEditingClassId(item.id);
    setClsName(item.name);
    setClsRoom(item.room);
    setClsCapacity(item.capacity);
    setClsSections([...item.sections]);
    setClsSubjects([...item.subjects]);
    setNewSectionInput('');
    setNewSubjectInput('');
    setClassModalOpen(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clsName.trim()) {
      pushToast('أدخل اسم الصف الدراسي', undefined, 'warning');
      return;
    }
    await upsertSchoolClass({
      id: editingClassId ?? undefined,
      name: clsName.trim(),
      room: clsRoom.trim() || 'قاعة دراسية',
      capacity: clsCapacity,
      sections: clsSections.length > 0 ? clsSections : ['أ'],
      subjects: clsSubjects,
    });
    setClassModalOpen(false);
  };

  const handleInlineAddSubject = async (cls: SchoolClassItem) => {
    const val = (inlineSubDraft[cls.id] ?? '').trim();
    if (!val) return;
    await upsertSchoolClass({
      id: cls.id,
      name: cls.name,
      room: cls.room,
      capacity: cls.capacity,
      sections: cls.sections,
      subjects: Array.from(new Set([...cls.subjects, val])),
    });
    setInlineSubDraft((prev) => ({ ...prev, [cls.id]: '' }));
  };

  const handleInlineRemoveSubject = async (cls: SchoolClassItem, sub: string) => {
    await upsertSchoolClass({
      id: cls.id,
      name: cls.name,
      room: cls.room,
      capacity: cls.capacity,
      sections: cls.sections,
      subjects: cls.subjects.filter((s) => s !== sub),
    });
  };

  const handleInlineAddSection = async (cls: SchoolClassItem) => {
    const val = (inlineSecDraft[cls.id] ?? '').trim();
    if (!val) return;
    await upsertSchoolClass({
      id: cls.id,
      name: cls.name,
      room: cls.room,
      capacity: cls.capacity,
      sections: Array.from(new Set([...cls.sections, val])),
      subjects: cls.subjects,
    });
    setInlineSecDraft((prev) => ({ ...prev, [cls.id]: '' }));
  };

  const handleInlineRemoveSection = async (cls: SchoolClassItem, sec: string) => {
    if (cls.sections.length <= 1) {
      pushToast('يجب الإبقاء على شعبة واحدة على الأقل', undefined, 'warning');
      return;
    }
    await upsertSchoolClass({
      id: cls.id,
      name: cls.name,
      room: cls.room,
      capacity: cls.capacity,
      sections: cls.sections.filter((s) => s !== sec),
      subjects: cls.subjects,
    });
  };

  // Teacher modal helpers
  const openNewTeacherModal = () => {
    setEditingTeacherId(null);
    setTchName('');
    setTchSpecialty('');
    setTchPhone('');
    setTchSalary('');
    setTchCurrency('USD');
    setTchClasses(classNames[0] ? [classNames[0]] : []);
    setTchSections(['أ']);
    setTchSubjects(subjectNames[0] ? [subjectNames[0]] : []);
    setTchLinkedUserId(undefined);
    setCreateLogin(false);
    setLoginUsername('');
    setLoginPassword('');
    setTeacherModalOpen(true);
  };

  const openEditTeacherModal = (t: TeacherRecord) => {
    setEditingTeacherId(t.id);
    setTchName(t.fullName);
    setTchSpecialty(t.specialty);
    setTchPhone(t.phone);
    setTchSalary(String(t.salary || ''));
    setTchCurrency(t.salaryCurrency);
    setTchClasses([...(t.assignedClasses ?? [])]);
    setTchSections([...(t.assignedSections ?? [])]);
    setTchSubjects([...(t.assignedSubjects ?? [])]);
    setTchLinkedUserId(t.linkedUserId);
    setCreateLogin(false);
    setLoginUsername(t.linkedUserId && db.users[t.linkedUserId] ? db.users[t.linkedUserId].username : '');
    setLoginPassword('');
    setTeacherModalOpen(true);
  };

  const toggleArr = (arr: string[], val: string, setter: (next: string[]) => void) => {
    setter(arr.includes(val) ? arr.filter((x) => x !== val) : [...arr, val]);
  };

  const handleSaveTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tchName.trim()) {
      pushToast('أدخل الاسم الكامل للمدرّس', undefined, 'warning');
      return;
    }
    if (createLogin) {
      if (!loginUsername.trim() || loginPassword.length < 6) {
        pushToast('بيانات حساب الدخول غير مكتملة', 'أدخل اسم المستخدم وكلمة مرور من 6 أحرف على الأقل.', 'warning');
        return;
      }
    }
    setSavingTeacher(true);
    try {
      await upsertTeacher(
        {
          id: editingTeacherId ?? undefined,
          fullName: tchName.trim(),
          specialty: tchSpecialty.trim() || 'كادر تدريسي',
          phone: tchPhone.trim(),
          salary: Number(tchSalary) || 0,
          salaryCurrency: tchCurrency,
          assignedClasses: tchClasses,
          assignedSections: tchSections,
          assignedSubjects: tchSubjects,
          linkedUserId: tchLinkedUserId,
        },
        createLogin ? { username: loginUsername.trim(), password: loginPassword } : undefined
      );
      setTeacherModalOpen(false);
    } finally {
      setSavingTeacher(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-black text-2xl text-slate-900 dark:text-white">
            إدارة الصفوف والشعب والكادر التدريسي
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            مرونة كاملة لإنشاء أي صف وشعبة ومادة ومدرّس — تتحدّث القوائم المنسدلة في كامل المنصة تلقائياً وبشكل فوري.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="inline-flex p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setTab('classes')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                tab === 'classes'
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <Building2 className="w-4 h-4" />
              <span>الصفوف والشعب ({classesList.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('teachers')}
              className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
                tab === 'teachers'
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <GraduationCap className="w-4 h-4" />
              <span>الكادر التدريسي ({teachersList.length})</span>
            </button>
          </div>

          {allowWrite && (
            <button
              type="button"
              onClick={tab === 'classes' ? openNewClassModal : openNewTeacherModal}
              className="inline-flex items-center gap-2 px-4 h-10 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>{tab === 'classes' ? 'إضافة صف جديد' : 'إضافة مدرّس جديد'}</span>
            </button>
          )}
        </div>
      </div>

      {/* TAB 1: DYNAMIC CLASSES, SECTIONS & SUBJECTS */}
      {tab === 'classes' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {classesList.map((cls) => {
            const enrolled = allStudents.filter((s) => s.className === cls.name).length;
            return (
              <div
                key={cls.id}
                className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-display font-extrabold text-lg text-slate-900 dark:text-white truncate">
                      {cls.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                      {cls.room}
                    </p>
                  </div>
                  {allowWrite && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditClassModal(cls)}
                        aria-label={`تعديل ${cls.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteSchoolClass(cls.id)}
                        aria-label={`حذف ${cls.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Live Enrollment / Capacity */}
                <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-100 dark:border-slate-800">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 dark:text-slate-300">
                    <Users className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
                    الطلاب المسجّلون
                  </span>
                  <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                    {enrolled} <span className="text-slate-400 font-semibold">من</span> {cls.capacity}
                  </span>
                </div>

                {/* Sections inline chips */}
                <div className="space-y-2">
                  <p className="text-[11px] font-bold text-slate-500">الشعب المتاحة</p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {cls.sections.map((sec) => (
                      <span
                        key={sec}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-xs font-bold"
                      >
                        شعبة {sec}
                        {allowWrite && (
                          <button
                            type="button"
                            onClick={() => handleInlineRemoveSection(cls, sec)}
                            aria-label={`حذف شعبة ${sec}`}
                            className="hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    ))}
                    {allowWrite && (
                      <div className="inline-flex items-center gap-1">
                        <input
                          type="text"
                          value={inlineSecDraft[cls.id] ?? ''}
                          onChange={(e) => setInlineSecDraft((p) => ({ ...p, [cls.id]: e.target.value }))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleInlineAddSection(cls);
                            }
                          }}
                          placeholder="+ شعبة"
                          className="w-16 h-7 px-2 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-transparent text-xs focus:outline-none focus:border-blue-600"
                        />
                        <button
                          type="button"
                          onClick={() => handleInlineAddSection(cls)}
                          aria-label={`إضافة شعبة إلى ${cls.name}`}
                          className="h-7 px-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-blue-700 hover:text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Subjects inline chips */}
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="text-[11px] font-bold text-slate-500 inline-flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5 text-emerald-600" />
                    <span>المواد الدراسية ({cls.subjects.length})</span>
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {cls.subjects.map((sub) => (
                      <span
                        key={sub}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold"
                      >
                        {sub}
                        {allowWrite && (
                          <button
                            type="button"
                            onClick={() => handleInlineRemoveSubject(cls, sub)}
                            aria-label={`حذف مادة ${sub}`}
                            className="hover:text-rose-600 cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>
                  {allowWrite && (
                    <div className="flex items-center gap-1.5 pt-1">
                      <input
                        type="text"
                        value={inlineSubDraft[cls.id] ?? ''}
                        onChange={(e) => setInlineSubDraft((p) => ({ ...p, [cls.id]: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleInlineAddSubject(cls);
                          }
                        }}
                        placeholder="+ إضافة مادة مخصّصة..."
                        className="flex-1 min-w-0 h-8 px-2.5 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-transparent text-xs focus:outline-none focus:border-emerald-600"
                      />
                      <button
                        type="button"
                        onClick={() => handleInlineAddSubject(cls)}
                        className="h-8 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer shrink-0"
                      >
                        إضافة
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
          {classesList.length === 0 && (
            <div className="md:col-span-2 xl:col-span-3 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-12 text-center">
              <p className="text-sm font-semibold text-slate-500">لا توجد صفوف دراسية مضافة بعد. ابدأ بإنشاء أول صف!</p>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TEACHERS DIRECTORY & AUTO-LOGIN */}
      {tab === 'teachers' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {teachersList.map((t) => {
            const linkedAccount = t.linkedUserId ? db.users[t.linkedUserId] : undefined;
            return (
              <div
                key={t.id}
                className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={t.fullName} size="md" tone="emerald" />
                      <div className="min-w-0">
                        <h2 className="font-display font-extrabold text-base text-slate-900 dark:text-white truncate">
                          {t.fullName}
                        </h2>
                        <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 truncate">
                          {t.specialty}
                        </p>
                      </div>
                    </div>
                    {allowWrite && (
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => openEditTeacherModal(t)}
                          aria-label={`تعديل ${t.fullName}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTeacher(t.id)}
                          aria-label={`حذف ${t.fullName}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950/60">
                    <span dir="ltr" className="inline-flex items-center gap-1 font-mono">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {t.phone || '—'}
                    </span>
                    <span dir={t.salaryCurrency === 'USD' ? 'ltr' : 'rtl'} className="font-mono font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatCurrency(t.salary, t.salaryCurrency)}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-500">الصفوف المسندة</p>
                    <div className="flex flex-wrap gap-1.5">
                      {t.assignedClasses.map((c) => (
                        <span key={c} className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-[11px] font-bold">
                          {c}
                        </span>
                      ))}
                      {t.assignedClasses.length === 0 && <span className="text-[11px] text-slate-400">غير محددة</span>}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="text-[11px] font-bold text-slate-500">المواد الدراسية</p>
                    <div className="flex flex-wrap gap-1.5">
                      {t.assignedSubjects.map((s) => (
                        <span key={s} className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-[11px] font-bold">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
                  {linkedAccount ? (
                    <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>حساب مفعّل: <span dir="ltr" className="font-mono">{linkedAccount.username}</span></span>
                    </span>
                  ) : (
                    <span className="text-slate-400 font-medium">بدون حساب دخول</span>
                  )}
                  <span className="text-[11px] text-slate-400">
                    الشعب: {t.assignedSections?.join('، ') || 'الكل'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* CLASS CREATE / EDIT MODAL */}
      {classModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs">
          <form
            onSubmit={handleSaveClass}
            className="w-full max-w-xl rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display font-extrabold text-lg text-slate-900 dark:text-white">
                {editingClassId ? 'تعديل الصف الدراسي' : 'إنشاء صف دراسي جديد'}
              </h2>
              <button type="button" onClick={() => setClassModalOpen(false)} aria-label="إغلاق" className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label htmlFor="cls-name" className="block text-xs font-bold mb-1">اسم الصف الدراسي</label>
                  <input id="cls-name" type="text" value={clsName} onChange={(e) => setClsName(e.target.value)} placeholder="مثال: الأول الابتدائي، السابع الأساسي، البكالوريا العلمي..." className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" required />
                </div>
                <div>
                  <label htmlFor="cls-room" className="block text-xs font-bold mb-1">رقم القاعة / الجناح</label>
                  <input id="cls-room" type="text" value={clsRoom} onChange={(e) => setClsRoom(e.target.value)} placeholder="قاعة 104 — الطابق الأول" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
                </div>
                <div>
                  <label htmlFor="cls-cap" className="block text-xs font-bold mb-1">السعة الاستيعابية</label>
                  <input id="cls-cap" type="number" min={1} max={200} value={clsCapacity} onChange={(e) => setClsCapacity(Number(e.target.value))} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono" />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold">الشعب</label>
                <div className="flex flex-wrap gap-1.5">
                  {clsSections.map((sec) => (
                    <span key={sec} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-xs font-bold">
                      {sec}
                      <button type="button" onClick={() => setClsSections((p) => p.filter((x) => x !== sec))} className="cursor-pointer"><X className="w-3 h-3" /></button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSectionInput}
                    onChange={(e) => setNewSectionInput(e.target.value)}
                    placeholder="إضافة شعبة (مثال: ج، د، المتميزين)..."
                    className="flex-1 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const v = newSectionInput.trim();
                      if (v && !clsSections.includes(v)) setClsSections((p) => [...p, v]);
                      setNewSectionInput('');
                    }}
                    className="px-4 h-9 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
                  >
                    + إضافة
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-bold">المواد الدراسية لهذا الصف</label>
                <div className="flex flex-wrap gap-1.5">
                  {clsSubjects.map((sub) => (
                    <span key={sub} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs font-bold">
                      {sub}
                      <button type="button" onClick={() => setClsSubjects((p) => p.filter((x) => x !== sub))} className="cursor-pointer"><X className="w-3 h-3" /></button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newSubjectInput}
                    onChange={(e) => setNewSubjectInput(e.target.value)}
                    placeholder="إضافة مادة (مثال: التاريخ، المعلوماتية، اللغة الفرنسية)..."
                    className="flex-1 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const v = newSubjectInput.trim();
                      if (v && !clsSubjects.includes(v)) setClsSubjects((p) => [...p, v]);
                      setNewSubjectInput('');
                    }}
                    className="px-4 h-9 rounded-lg bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    + إضافة
                  </button>
                </div>
              </div>
            </div>
            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button type="button" onClick={() => setClassModalOpen(false)} className="px-4 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">
                إلغاء
              </button>
              <button type="submit" className="px-5 h-10 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer">
                حفظ الصف
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TEACHER CREATE / EDIT DRAWER */}
      {teacherModalOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-xs">
          <form
            onSubmit={handleSaveTeacher}
            className="w-full max-w-lg h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="font-display font-extrabold text-lg text-slate-900 dark:text-white">
                {editingTeacherId ? 'تعديل بيانات المدرّس' : 'إضافة مدرّس جديد'}
              </h2>
              <button type="button" onClick={() => setTeacherModalOpen(false)} aria-label="إغلاق" className="p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label htmlFor="tch-name" className="block text-xs font-bold mb-1">الاسم الكامل</label>
                <input id="tch-name" type="text" value={tchName} onChange={(e) => setTchName(e.target.value)} placeholder="أ. ..." className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" required />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tch-spec" className="block text-xs font-bold mb-1">التخصص</label>
                  <input id="tch-spec" type="text" value={tchSpecialty} onChange={(e) => setTchSpecialty(e.target.value)} placeholder="رياضيات وفيزياء" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
                </div>
                <div>
                  <label htmlFor="tch-phone" className="block text-xs font-bold mb-1">رقم الهاتف</label>
                  <input id="tch-phone" type="tel" dir="ltr" value={tchPhone} onChange={(e) => setTchPhone(e.target.value)} placeholder="0944..." className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-right" />
                </div>
              </div>

              <div className="flex gap-2">
                <div className="flex-1">
                  <label htmlFor="tch-sal" className="block text-xs font-bold mb-1">الراتب الشهري</label>
                  <input id="tch-sal" type="number" min={0} value={tchSalary} onChange={(e) => setTchSalary(e.target.value)} placeholder="350" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono" />
                </div>
                <div className="w-24">
                  <label htmlFor="tch-cur" className="block text-xs font-bold mb-1">العملة</label>
                  <select id="tch-cur" value={tchCurrency} onChange={(e) => setTchCurrency(e.target.value as CurrencyCode)} className="w-full h-10 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold">
                    <option value="USD">USD</option>
                    <option value="SYP">SYP</option>
                  </select>
                </div>
              </div>

              {/* Multi-select pills: Classes */}
              <div className="space-y-2">
                <p className="text-xs font-bold">الصفوف المخصّصة</p>
                <div className="flex flex-wrap gap-1.5">
                  {classNames.map((c) => {
                    const active = tchClasses.includes(c);
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => toggleArr(tchClasses, c, setTchClasses)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-700 border-blue-700 text-white'
                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {active && <Check className="w-3 h-3" />}
                        {c}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Multi-select pills: Sections */}
              <div className="space-y-2">
                <p className="text-xs font-bold">الشعب</p>
                <div className="flex flex-wrap gap-1.5">
                  {allAvailableSections.map((sec) => {
                    const active = tchSections.includes(sec);
                    return (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => toggleArr(tchSections, sec, setTchSections)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-emerald-700 border-emerald-700 text-white'
                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        شعبة {sec}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Multi-select pills: Subjects */}
              <div className="space-y-2">
                <p className="text-xs font-bold">المواد الدراسية</p>
                <div className="flex flex-wrap gap-1.5">
                  {subjectNames.map((sub) => {
                    const active = tchSubjects.includes(sub);
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => toggleArr(tchSubjects, sub, setTchSubjects)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-amber-500 border-amber-500 text-slate-950'
                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {sub}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Auto-Create Isolated Teacher Account Toggle */}
              <div className="rounded-xl border border-blue-200 dark:border-blue-900/60 bg-blue-50/50 dark:bg-blue-950/20 p-4 space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold text-blue-900 dark:text-blue-200">
                    <KeyRound className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <span>{tchLinkedUserId ? 'تحديث كلمة مرور حساب المدرّس' : 'إنشاء حساب دخول تلقائي للمدرّس'}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={createLogin}
                    onChange={(e) => setCreateLogin(e.target.checked)}
                    className="w-4 h-4 accent-blue-700 cursor-pointer"
                  />
                </label>

                {createLogin && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label htmlFor="tch-user" className="block text-[11px] font-bold mb-1">اسم المستخدم</label>
                      <input id="tch-user" type="text" dir="ltr" value={loginUsername} onChange={(e) => setLoginUsername(e.target.value)} placeholder="e.g. reem_t" className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-left" required />
                    </div>
                    <div>
                      <label htmlFor="tch-pass" className="block text-[11px] font-bold mb-1">كلمة المرور (6+ أحرف)</label>
                      <input id="tch-pass" type="password" dir="ltr" value={loginPassword} onChange={(e) => setLoginPassword(e.target.value)} placeholder="••••••" className="w-full h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono text-left" required />
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex justify-end gap-2">
              <button type="button" onClick={() => setTeacherModalOpen(false)} className="px-4 h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold cursor-pointer">
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingTeacher}
                className="px-5 h-10 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {savingTeacher ? 'جاري الحفظ...' : 'حفظ بيانات المدرّس'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
