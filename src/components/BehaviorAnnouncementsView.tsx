import React, { useMemo, useState } from 'react';
import { Award, AlertTriangle, Megaphone, Plus } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { canWrite, filterBehaviorForUser, filterStudentsForUser } from '../utils/permissions';
import { getTodayIso } from '../utils/arabicMatch';
import { AnnouncementItem } from '../types/school';

export const BehaviorView: React.FC = () => {
  const { db, currentUser, addBehaviorRecord, pushToast } = useSchool();
  const allowWrite = canWrite(currentUser, 'behavior');

  const students = useMemo(
    () => (currentUser ? filterStudentsForUser(currentUser, Object.values(db.students)) : []),
    [currentUser, db.students]
  );
  const records = useMemo(
    () => (currentUser ? filterBehaviorForUser(currentUser, Object.values(db.behavior)) : []),
    [currentUser, db.behavior]
  );

  const [studentId, setStudentId] = useState(students[0]?.id ?? '');
  const [type, setType] = useState<'positive' | 'warning'>('positive');
  const [points, setPoints] = useState(10);
  const [reason, setReason] = useState('');

  if (!currentUser) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === studentId);
    if (!stu || !reason.trim()) {
      pushToast('يرجى تحديد الطالب وكتابة سبب التقييم', undefined, 'warning');
      return;
    }
    await addBehaviorRecord({
      studentId: stu.id,
      studentName: stu.fullName,
      className: stu.className,
      type,
      points: type === 'positive' ? Math.abs(points) : -Math.abs(points),
      reason: reason.trim(),
      date: getTodayIso(),
      recordedBy: currentUser.fullName,
    });
    setReason('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
          سجل السلوك ونقاط التميز
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          توثيق المبادرات الإيجابية والملاحظات السلوكية مع إشعار فوري لولي الأمر.
        </p>
      </div>

      {allowWrite && (
        <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="bh-stu" className="block text-xs font-semibold mb-1">الطالب</label>
              <select id="bh-stu" value={studentId} onChange={(e) => setStudentId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.fullName} ({s.excellencePoints} نقطة)</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="bh-type" className="block text-xs font-semibold mb-1">النوع</label>
              <select id="bh-type" value={type} onChange={(e) => setType(e.target.value as 'positive' | 'warning')} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                <option value="positive">نقاط تميز إيجابية (+)</option>
                <option value="warning">ملاحظة سلوكية (-)</option>
              </select>
            </div>
            <div>
              <label htmlFor="bh-pts" className="block text-xs font-semibold mb-1">عدد النقاط</label>
              <input id="bh-pts" type="number" min={1} max={50} value={points} onChange={(e) => setPoints(Number(e.target.value) || 5)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums" />
            </div>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="السبب أو الملاحظة التربوية..."
              className="flex-1 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <button type="submit" className="h-10 px-5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer">
              <Plus className="w-4 h-4" />
              <span>حفظ وإشعار</span>
            </button>
          </div>
        </form>
      )}

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {records.map((r) => (
          <div key={r.id} className="p-4 sm:p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {r.type === 'positive' ? (
                <Award className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="text-sm font-bold text-slate-900 dark:text-white">
                  {r.studentName} <span className="text-xs font-normal text-slate-500">· {r.className}</span>
                </p>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-0.5">{r.reason}</p>
                <p className="text-[11px] text-slate-400 mt-1 tabular-nums">{r.recordedBy} · {r.date}</p>
              </div>
            </div>
            <span
              className={`font-mono font-bold text-sm tabular-nums shrink-0 ${
                r.type === 'positive' ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {r.type === 'positive' ? `+${Math.abs(r.points)}` : `-${Math.abs(r.points)}`}
            </span>
          </div>
        ))}
        {records.length === 0 && (
          <p className="p-10 text-center text-sm text-slate-500">لا توجد ملاحظات سلوكية أو نقاط مسجلة حالياً.</p>
        )}
      </div>
    </div>
  );
};

export const AnnouncementsView: React.FC = () => {
  const { db, currentUser, addAnnouncement, pushToast } = useSchool();
  const allowWrite = canWrite(currentUser, 'announcements');

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [audience, setAudience] = useState<AnnouncementItem['audience']>('الجميع');
  const [priority, setPriority] = useState<AnnouncementItem['priority']>('normal');

  if (!currentUser) return null;

  const list = Object.values(db.announcements).sort((a, b) => b.timestamp - a.timestamp);

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      pushToast('أدخل عنوان ونص الإعلان', undefined, 'warning');
      return;
    }
    await addAnnouncement({
      title: title.trim(),
      body: body.trim(),
      audience,
      priority,
      author: currentUser.fullName,
    });
    setTitle('');
    setBody('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
          لوحة إعلانات المدرسة والتعاميم
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          نشر الأخبار الرسمية والمواعيد المهمة مع تنبيه لحظي لجميع الحسابات.
        </p>
      </div>

      {allowWrite && (
        <form onSubmit={handlePublish} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="عنوان الإعلان الرسمي..."
              className="sm:col-span-1 h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
            />
            <select aria-label="الفئة المستهدفة" value={audience} onChange={(e) => setAudience(e.target.value as AnnouncementItem['audience'])} className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
              <option value="الجميع">الجميع</option>
              <option value="الطلاب وأولياء الأمور">الطلاب وأولياء الأمور</option>
              <option value="الكادر التدريسي">الكادر التدريسي</option>
            </select>
            <select aria-label="الأولوية" value={priority} onChange={(e) => setPriority(e.target.value as AnnouncementItem['priority'])} className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
              <option value="normal">إعلان اعتيادي</option>
              <option value="important">هام وعاجل</option>
            </select>
          </div>
          <textarea
            rows={2}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="نص التعميم أو الإعلان..."
            className="w-full p-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
          <div className="flex justify-end">
            <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold cursor-pointer">
              <Megaphone className="w-4 h-4" />
              <span>نشر الإعلان الآن</span>
            </button>
          </div>
        </form>
      )}

      <div className="space-y-4">
        {list.map((item) => (
          <article key={item.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span className={item.priority === 'important' ? 'font-bold text-amber-700 dark:text-amber-400' : ''}>
                {item.priority === 'important' ? 'إعلان هام' : 'إعلان'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{item.audience}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{item.date}</span>
            </div>
            <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white mt-1.5">{item.title}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">{item.body}</p>
            <p className="text-xs text-slate-400 mt-3">صادر عن: {item.author}</p>
          </article>
        ))}
      </div>
    </div>
  );
};
