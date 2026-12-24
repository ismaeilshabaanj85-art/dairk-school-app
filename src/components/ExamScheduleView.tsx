import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Plus,
  Printer,
  Trash2,
  Pencil,
  BellRing,
  X,
  BookMarked,
  Clock,
  MapPin,
  MessageCircle,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { ExamKind, ExamScheduleItem } from '../types/school';
import { canWrite, filterExamSchedulesForUser } from '../utils/permissions';
import { buildWhatsAppExamUrl, getTodayIso } from '../utils/arabicMatch';

const ARABIC_DAYS = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'السبت'] as const;
const EXAM_KINDS: ExamKind[] = ['مذاكرة', 'امتحان فصلي', 'شفهي'];

export const ExamScheduleView: React.FC = () => {
  const { db, currentUser, classNames, getSectionsForClass, getSubjectsForClass, upsertExamSchedule, deleteExamSchedule, pushToast } = useSchool();
  const [selectedClass, setSelectedClass] = useState<string>('ALL');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [reminderExam, setReminderExam] = useState<ExamScheduleItem | null>(null);

  const [className, setClassName] = useState<string>(classNames[0] ?? '');
  const [section, setSection] = useState<string>(getSectionsForClass(classNames[0] ?? '')[0] ?? 'أ');
  const [subject, setSubject] = useState<string>('');
  const [kind, setKind] = useState<ExamKind>('مذاكرة');
  const [date, setDate] = useState(getTodayIso());
  const [day, setDay] = useState<string>('الإثنين');
  const [timeRange, setTimeRange] = useState('08:30 - 09:30');
  const [room, setRoom] = useState('قاعة 101');
  const [topics, setTopics] = useState('');

  if (!currentUser) return null;
  const allowWrite = canWrite(currentUser, 'exam_schedule');

  const classOptions = useMemo(() => {
    if (currentUser.role === 'student') {
      const own = db.students[currentUser.studentId ?? ''];
      return own ? [own.className] : [];
    }
    if (currentUser.role === 'teacher' && currentUser.assignedClasses?.length) {
      return currentUser.assignedClasses;
    }
    return classNames;
  }, [currentUser, db.students, classNames]);

  const activeClassName = classOptions.includes(className) ? className : classOptions[0] ?? '';
  const sectionOptions = getSectionsForClass(activeClassName);
  const activeSection = sectionOptions.includes(section) ? section : sectionOptions[0] ?? 'أ';
  const classSubjectOptions = getSubjectsForClass(activeClassName);
  const subjectOptions = currentUser.assignedSubjects?.length ? currentUser.assignedSubjects : classSubjectOptions;
  const activeSubject = subjectOptions.includes(subject) ? subject : subjectOptions[0] ?? '';

  const visibleExams = useMemo(
    () =>
      filterExamSchedulesForUser(
        currentUser,
        Object.values(db.examSchedules ?? {}),
        Object.values(db.students)
      ).sort((a, b) => a.date.localeCompare(b.date)),
    [currentUser, db.examSchedules, db.students]
  );

  const filteredExams =
    selectedClass === 'ALL' ? visibleExams : visibleExams.filter((e) => e.className === selectedClass);

  const resetForm = () => {
    setEditingId(null);
    const nextClass = classOptions[0] ?? classNames[0] ?? '';
    const nextSecs = getSectionsForClass(nextClass);
    const nextSubs = currentUser.assignedSubjects?.length ? currentUser.assignedSubjects : getSubjectsForClass(nextClass);
    setClassName(nextClass);
    setSection(nextSecs[0] ?? 'أ');
    setSubject(nextSubs[0] ?? '');
    setKind('مذاكرة');
    setDate(getTodayIso());
    setDay('الإثنين');
    setTimeRange('08:30 - 09:30');
    setRoom('قاعة 101');
    setTopics('');
  };

  const handleEdit = (item: ExamScheduleItem) => {
    setEditingId(item.id);
    setClassName(item.className);
    setSection(item.section);
    setSubject(item.subject);
    setKind(item.kind);
    setDate(item.date);
    setDay(item.day);
    setTimeRange(item.timeRange);
    setRoom(item.room);
    setTopics(item.topics);
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!topics.trim() || !date) {
      pushToast('بيانات ناقصة', 'يرجى تحديد التاريخ والموضوعات/الصفحات المطلوبة.', 'warning');
      return;
    }
    await upsertExamSchedule({
      id: editingId ?? undefined,
      className: activeClassName,
      section: activeSection,
      subject: activeSubject,
      kind,
      date,
      day,
      timeRange: timeRange.trim() || '08:30 - 09:30',
      room: room.trim() || 'قاعة 101',
      topics: topics.trim(),
      publishedBy: currentUser.fullName,
    });
    resetForm();
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-slate-900 dark:text-white">
            برنامج المذاكرات والامتحانات
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            جدولة ونشر مواعيد الامتحانات مع إرسال إشعار تلقائي فوري لجميع طلاب الصف وطباعة A4 بضغطة واحدة.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {classOptions.length > 1 && (
            <select
              aria-label="تصفية حسب الصف"
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
            >
              <option value="ALL">كل الصفوف ({visibleExams.length})</option>
              {classOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-4 h-10 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4 text-blue-700 dark:text-blue-400" />
            <span>طباعة A4</span>
          </button>
          {allowWrite && (
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-4 h-10 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>نشر موعد جديد</span>
            </button>
          )}
        </div>
      </div>

      {/* Add / Edit Exam Schedule Form */}
      {showForm && allowWrite && (
        <form
          onSubmit={handleSubmit}
          className="no-print exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
              <BellRing className="w-4 h-4 text-amber-600" />
              <span>{editingId ? 'تعديل موعد امتحان' : 'نشر موعد مذاكرة/امتحان (مع إشعار تلقائي للطلاب)'}</span>
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              aria-label="إغلاق النموذج"
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="ex-class" className="block text-xs font-bold mb-1">الصف</label>
              <select
                id="ex-class"
                value={activeClassName}
                onChange={(e) => {
                  const next = e.target.value;
                  setClassName(next);
                  const nextSecs = getSectionsForClass(next);
                  if (nextSecs.length && !nextSecs.includes(section)) setSection(nextSecs[0]);
                  const nextSubs = currentUser.assignedSubjects?.length ? currentUser.assignedSubjects : getSubjectsForClass(next);
                  if (nextSubs.length && !nextSubs.includes(subject)) setSubject(nextSubs[0]);
                }}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {classOptions.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ex-sec" className="block text-xs font-bold mb-1">الشعبة</label>
              <select id="ex-sec" value={activeSection} onChange={(e) => setSection(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                {sectionOptions.map((sec) => <option key={sec} value={sec}>{sec}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ex-sub" className="block text-xs font-bold mb-1">المادة</label>
              <select id="ex-sub" value={activeSubject} onChange={(e) => setSubject(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                {subjectOptions.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ex-kind" className="block text-xs font-bold mb-1">النوع</label>
              <select id="ex-kind" value={kind} onChange={(e) => setKind(e.target.value as ExamKind)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                {EXAM_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label htmlFor="ex-date" className="block text-xs font-bold mb-1">التاريخ</label>
              <input id="ex-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono" />
            </div>
            <div>
              <label htmlFor="ex-day" className="block text-xs font-bold mb-1">اليوم</label>
              <select id="ex-day" value={day} onChange={(e) => setDay(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                {ARABIC_DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="ex-time" className="block text-xs font-bold mb-1">الوقت</label>
              <input id="ex-time" type="text" dir="ltr" value={timeRange} onChange={(e) => setTimeRange(e.target.value)} placeholder="08:30 - 09:30" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-right" />
            </div>
            <div>
              <label htmlFor="ex-room" className="block text-xs font-bold mb-1">القاعة</label>
              <input id="ex-room" type="text" value={room} onChange={(e) => setRoom(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
            </div>
          </div>

          <div>
            <label htmlFor="ex-topics" className="block text-xs font-bold mb-1">الموضوعات والصفحات المطلوبة</label>
            <textarea
              id="ex-topics"
              rows={2}
              value={topics}
              onChange={(e) => setTopics(e.target.value)}
              placeholder="مثال: الوحدة الثانية كاملة مع التمارين ص 40 حتى ص 65..."
              className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
          </div>

          <div className="flex justify-end">
            <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold cursor-pointer">
              <BellRing className="w-4 h-4" />
              <span>{editingId ? 'حفظ التعديلات' : 'نشر وإشعار الطلاب'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Official Printable Header (only shown in print) */}
      <div className="hidden print-only border-b-2 border-slate-900 pb-4 mb-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl font-black text-slate-900">{db.meta.schoolName} — برنامج المذاكرات والامتحانات</h2>
            <p className="text-xs text-slate-600 mt-1">
              {selectedClass === 'ALL' ? 'جميع الصفوف' : selectedClass} · العام الدراسي {db.meta.academicYear}
            </p>
          </div>
          <span className="font-mono text-xs text-slate-600">DAIRAK SCHOOL</span>
        </div>
      </div>

      {/* Printable Schedule Table + Responsive Executive Cards */}
      <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden print-shadow-none">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950/70 text-xs font-bold text-slate-600 dark:text-slate-300 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-right px-5 py-3.5">اليوم والتاريخ</th>
                <th className="text-right px-4 py-3.5">المادة والنوع</th>
                <th className="text-right px-4 py-3.5">الصف</th>
                <th className="text-right px-4 py-3.5">الموضوعات المطلوبة</th>
                <th className="text-right px-4 py-3.5">الوقت والقاعة</th>
                <th className="no-print text-right px-5 py-3.5">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filteredExams.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 print-avoid-break">
                  <td className="px-5 py-4 whitespace-nowrap">
                    <p className="font-bold text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                      <CalendarClock className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400 no-print" />
                      {item.day}
                    </p>
                    <p dir="ltr" className="font-mono text-xs text-slate-500 mt-0.5 text-right tabular-nums">
                      {item.date}
                    </p>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap">
                    <p className="font-bold text-slate-900 dark:text-white">{item.subject}</p>
                    <span
                      className={`inline-block mt-1 px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        item.kind === 'امتحان فصلي'
                          ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                          : item.kind === 'مذاكرة'
                            ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                            : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                      }`}
                    >
                      {item.kind}
                    </span>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {item.className} · شعبة {item.section}
                  </td>
                  <td className="px-4 py-4 text-xs text-slate-600 dark:text-slate-300 max-w-sm leading-relaxed">
                    <span className="inline-flex items-start gap-1.5">
                      <BookMarked className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0 no-print" />
                      <span>{item.topics}</span>
                    </span>
                  </td>
                  <td className="px-4 py-4 whitespace-nowrap text-xs">
                    <p className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-slate-400 no-print" />
                      <span dir="ltr">{item.timeRange}</span>
                    </p>
                    <p className="inline-flex items-center gap-1 text-slate-500 mt-1 mr-3 sm:mr-0 sm:flex">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 no-print" />
                      <span>{item.room}</span>
                    </p>
                  </td>
                  <td className="no-print px-5 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setReminderExam(item)}
                        aria-label={`تذكير واتساب لامتحان ${item.subject}`}
                        title="إرسال تذكير واتساب للأهالي"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>واتساب</span>
                      </button>
                      {allowWrite && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleEdit(item)}
                            aria-label={`تعديل ${item.subject}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-blue-700 hover:bg-blue-50 dark:hover:bg-blue-950/30 cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteExamSchedule(item.id)}
                            aria-label={`حذف ${item.subject}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {filteredExams.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    لا توجد مواعيد مذاكرات أو امتحانات منشورة ضمن هذا النطاق حالياً.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 1-Tap WhatsApp Exam Reminder Picker Modal */}
      {reminderExam && (() => {
        const classStudents = Object.values(db.students).filter(
          (s) => s.className === reminderExam.className
        );
        return (
          <div
            className="no-print fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
            role="dialog"
            aria-modal="true"
            aria-label="تذكير واتساب بموعد الامتحان"
            onClick={() => setReminderExam(null)}
          >
            <div
              className="w-full max-w-lg rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-2xl overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display font-bold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-emerald-600" />
                    <span>تذكير بموعد {reminderExam.kind}: {reminderExam.subject}</span>
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {reminderExam.className} · {reminderExam.day} {reminderExam.date} ({reminderExam.timeRange})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReminderExam(null)}
                  aria-label="إغلاق"
                  className="min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-4 max-h-80 overflow-y-auto space-y-2">
                {classStudents.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-6">
                    لا يوجد طلاب مسجلون في هذا الصف حالياً.
                  </p>
                ) : (
                  classStudents.map((stu) => (
                    <div
                      key={stu.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{stu.fullName}</p>
                        <p className="text-[11px] text-slate-500 truncate">
                          ولي الأمر: {stu.parentName} · شعبة {stu.section}
                        </p>
                      </div>
                      <a
                        href={buildWhatsAppExamUrl({
                          parentPhone: stu.parentPhone,
                          studentName: stu.fullName,
                          subject: reminderExam.subject,
                          kind: reminderExam.kind,
                          date: reminderExam.date,
                          day: reminderExam.day,
                          timeRange: reminderExam.timeRange,
                          room: reminderExam.room,
                          topics: reminderExam.topics,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>إرسال</span>
                      </a>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
