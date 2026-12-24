import React, { useMemo, useState } from 'react';
import { CalendarDays, Plus, Trash2, BookOpenCheck } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { canWrite, filterHomeworkForUser, filterTimetableForUser } from '../utils/permissions';
import { SCHOOL_CLASSES, SCHOOL_SUBJECTS } from '../data/seedData';
import { TimetableSlot } from '../types/school';
import { getTodayIso } from '../utils/arabicMatch';

const DAYS: Array<TimetableSlot['day']> = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'];

export const TimetableView: React.FC = () => {
  const { db, currentUser, addTimetableSlot, deleteTimetableSlot, pushToast } = useSchool();
  const [selectedClass, setSelectedClass] = useState<string>(SCHOOL_CLASSES[0]);
  const [day, setDay] = useState<TimetableSlot['day']>('الأحد');
  const [period, setPeriod] = useState(1);
  const [subject, setSubject] = useState<string>(SCHOOL_SUBJECTS[0]);
  const [room, setRoom] = useState('قاعة 101');
  const [showAdd, setShowAdd] = useState(false);

  if (!currentUser) return null;
  const allowWrite = canWrite(currentUser, 'timetable');

  const slots = useMemo(
    () => filterTimetableForUser(currentUser, Object.values(db.timetable), Object.values(db.students)),
    [currentUser, db.timetable, db.students]
  );

  const classOptions = useMemo(() => {
    if (currentUser.role === 'student') {
      const own = db.students[currentUser.studentId ?? ''];
      return own ? [own.className] : [];
    }
    if (currentUser.role === 'teacher' && currentUser.assignedClasses?.length) {
      return currentUser.assignedClasses;
    }
    return [...SCHOOL_CLASSES];
  }, [currentUser, db.students]);

  const activeClass = classOptions.includes(selectedClass) ? selectedClass : classOptions[0] ?? SCHOOL_CLASSES[0];
  const filteredSlots = slots.filter((s) => s.className === activeClass);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!room.trim()) {
      pushToast('أدخل رقم القاعة', undefined, 'warning');
      return;
    }
    await addTimetableSlot({
      className: activeClass,
      day,
      period,
      timeRange: period === 1 ? '08:00 - 08:45' : period === 2 ? '08:55 - 09:40' : period === 3 ? '10:00 - 10:45' : '11:00 - 11:45',
      subject,
      teacherName: currentUser.fullName,
      room: room.trim(),
    });
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            البرنامج الأسبوعي للحصص
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            جدول الحصص التفاعلي حسب الصف الدراسي مع أوقات الدوام والقاعات.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {classOptions.length > 1 && (
            <select
              aria-label="اختيار الصف"
              value={activeClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="h-10 px-3 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              {classOptions.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          )}
          {allowWrite && (
            <button
              type="button"
              onClick={() => setShowAdd((v) => !v)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>إضافة حصة</span>
            </button>
          )}
        </div>
      </div>

      {showAdd && allowWrite && (
        <form onSubmit={handleAdd} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
          <div>
            <label htmlFor="tt-day" className="block text-xs font-semibold mb-1">اليوم</label>
            <select id="tt-day" value={day} onChange={(e) => setDay(e.target.value as TimetableSlot['day'])} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
              {DAYS.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="tt-period" className="block text-xs font-semibold mb-1">رقم الحصة</label>
            <select id="tt-period" value={period} onChange={(e) => setPeriod(Number(e.target.value))} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
              {[1, 2, 3, 4, 5, 6].map((p) => <option key={p} value={p}>الحصة {p}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="tt-sub" className="block text-xs font-semibold mb-1">المادة</label>
            <select id="tt-sub" value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
              {SCHOOL_SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="tt-room" className="block text-xs font-semibold mb-1">القاعة</label>
            <input id="tt-room" type="text" value={room} onChange={(e) => setRoom(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
          </div>
          <button type="submit" className="h-10 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold cursor-pointer">حفظ الحصة</button>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
        {DAYS.map((d) => {
          const daySlots = filteredSlots.filter((s) => s.day === d).sort((a, b) => a.period - b.period);
          return (
            <div key={d} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between">
                <span className="font-display font-bold text-sm text-slate-900 dark:text-white inline-flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                  {d}
                </span>
                <span className="text-[11px] font-mono text-slate-500">{daySlots.length}</span>
              </div>
              <div className="p-3 space-y-2.5">
                {daySlots.map((slot) => (
                  <div key={slot.id} className="p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 relative group">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900 dark:text-white">{slot.subject}</p>
                        <p className="text-[11px] font-mono tabular-nums text-blue-700 dark:text-blue-400 mt-0.5">
                          الحصة {slot.period} · {slot.timeRange}
                        </p>
                      </div>
                      {allowWrite && (
                        <button
                          type="button"
                          onClick={() => deleteTimetableSlot(slot.id)}
                          aria-label={`حذف حصة ${slot.subject}`}
                          className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5">
                      {slot.teacherName} · {slot.room}
                    </p>
                  </div>
                ))}
                {daySlots.length === 0 && (
                  <p className="text-xs text-slate-400 text-center py-6">لا توجد حصص مسجلة</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const HomeworkView: React.FC = () => {
  const { db, currentUser, addHomework, deleteHomework, pushToast } = useSchool();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [className, setClassName] = useState<string>(SCHOOL_CLASSES[0]);
  const [subject, setSubject] = useState<string>(SCHOOL_SUBJECTS[0]);
  const [dueDate, setDueDate] = useState(getTodayIso());

  if (!currentUser) return null;
  const allowWrite = canWrite(currentUser, 'homework');

  const items = useMemo(
    () => filterHomeworkForUser(currentUser, Object.values(db.homework), Object.values(db.students)),
    [currentUser, db.homework, db.students]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      pushToast('أدخل عنوان ووصف الواجب', undefined, 'warning');
      return;
    }
    await addHomework({
      className,
      subject,
      title: title.trim(),
      description: description.trim(),
      dueDate,
      teacherName: currentUser.fullName,
    });
    setTitle('');
    setDescription('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
          لوحة الواجبات المنزلية اليومية
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          نشر ومتابعة الوظائف اليومية معزولة حسب صفوف ومواد كل حساب.
        </p>
      </div>

      {allowWrite && (
        <form onSubmit={handleCreate} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="hw-class" className="block text-xs font-semibold mb-1">الصف</label>
              <select id="hw-class" value={className} onChange={(e) => setClassName(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                {(currentUser.assignedClasses?.length ? currentUser.assignedClasses : SCHOOL_CLASSES).map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="hw-sub" className="block text-xs font-semibold mb-1">المادة</label>
              <select id="hw-sub" value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                {(currentUser.assignedSubjects?.length ? currentUser.assignedSubjects : SCHOOL_SUBJECTS).map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="hw-due" className="block text-xs font-semibold mb-1">موعد التسليم</label>
              <input id="hw-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono" />
            </div>
          </div>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان الواجب المنزلي..."
            className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="التفاصيل والتعليمات للطلاب..."
            className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <div className="flex justify-end">
            <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer">
              <Plus className="w-4 h-4" />
              <span>نشر الواجب</span>
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {items.map((item) => (
          <div key={item.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-3">
            <div>
              <div className="flex items-start justify-between gap-3">
                <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                  {item.subject} · {item.className}
                </span>
                {allowWrite && (
                  <button type="button" onClick={() => deleteHomework(item.id)} aria-label={`حذف ${item.title}`} className="text-slate-400 hover:text-rose-600 cursor-pointer">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mt-1.5">{item.title}</h2>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-1.5 leading-relaxed">{item.description}</p>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 tabular-nums">
              <span>{item.teacherName}</span>
              <span className="inline-flex items-center gap-1">
                <BookOpenCheck className="w-3.5 h-3.5" />
                التسليم: {item.dueDate}
              </span>
            </div>
          </div>
        ))}
        {items.length === 0 && (
          <p className="md:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
            لا توجد واجبات منزلية منشورة ضمن نطاق هذا الحساب حالياً.
          </p>
        )}
      </div>
    </div>
  );
};
