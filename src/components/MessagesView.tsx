import React, { useMemo, useState } from 'react';
import { MessageSquareText, Send, ShieldCheck } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { ROLE_LABELS } from '../types/school';
import { canWrite, filterMessagesForUser, filterStudentsForUser } from '../utils/permissions';
import { Avatar } from './common/Avatar';

export const MessagesView: React.FC = () => {
  const { db, currentUser, sendDirectMessage } = useSchool();
  const [body, setBody] = useState('');

  if (!currentUser) return null;
  const allowWrite = canWrite(currentUser, 'messages');

  const visibleStudents = useMemo(
    () => filterStudentsForUser(currentUser, Object.values(db.students)),
    [currentUser, db.students]
  );

  const visibleMessages = useMemo(
    () =>
      filterMessagesForUser(currentUser, Object.values(db.directMessages ?? {})).sort(
        (a, b) => a.timestamp - b.timestamp
      ),
    [currentUser, db.directMessages]
  );

  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    currentUser.role === 'student'
      ? currentUser.studentId ?? ''
      : visibleStudents[0]?.id ?? ''
  );

  const activeStudentId =
    currentUser.role === 'student'
      ? currentUser.studentId ?? ''
      : visibleStudents.some((s) => s.id === selectedStudentId)
        ? selectedStudentId
        : visibleStudents[0]?.id ?? '';

  const activeStudent = visibleStudents.find((s) => s.id === activeStudentId);
  const threadMessages = visibleMessages.filter((m) => m.studentId === activeStudentId);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStudentId || !body.trim()) return;
    await sendDirectMessage(activeStudentId, body.trim());
    setBody('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display font-extrabold text-2xl text-slate-900 dark:text-white">
          تواصل الإدارة وأولياء الأمور
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          قناة مراسلات مباشرة ومعزولة تماماً لكل طالب وولي أمر مع إدارة المدرسة والكادر التدريسي.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Thread Selector (hidden for single student) */}
        {currentUser.role !== 'student' && (
          <div className="lg:col-span-4 exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col max-h-[540px]">
            <div className="px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60">
              <p className="text-xs font-bold text-slate-700 dark:text-slate-200">
                محادثات الطلاب ({visibleStudents.length})
              </p>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {visibleStudents.map((stu) => {
                const count = visibleMessages.filter((m) => m.studentId === stu.id).length;
                const isActive = stu.id === activeStudentId;
                return (
                  <button
                    key={stu.id}
                    type="button"
                    onClick={() => setSelectedStudentId(stu.id)}
                    className={`w-full px-4 py-3 flex items-center gap-3 text-right transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50 dark:bg-blue-950/40'
                        : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <Avatar name={stu.fullName} size="sm" tone={isActive ? 'blue' : 'gold'} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 dark:text-white truncate">{stu.fullName}</p>
                      <p className="text-[11px] text-slate-500 truncate">{stu.parentName} · {stu.className}</p>
                    </div>
                    {count > 0 && (
                      <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-slate-200 dark:bg-slate-800 text-[10px] font-bold tabular-nums flex items-center justify-center">
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Active Conversation Panel */}
        <div
          className={`${
            currentUser.role !== 'student' ? 'lg:col-span-8' : 'lg:col-span-12'
          } exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col min-h-[460px] max-h-[540px] overflow-hidden`}
        >
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <MessageSquareText className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {activeStudent ? `ملف الطالب: ${activeStudent.fullName}` : 'اختر طالباً'}
                </p>
                {activeStudent && (
                  <p className="text-[11px] text-slate-500 truncate">
                    ولي الأمر: {activeStudent.parentName} · {activeStudent.className}
                  </p>
                )}
              </div>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>محادثة معزولة</span>
            </span>
          </div>

          <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50/40 dark:bg-slate-950/30">
            {threadMessages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-10">
                <MessageSquareText className="w-8 h-8 text-slate-300 dark:text-slate-700 mb-2" />
                <p className="text-sm font-semibold text-slate-500">لا توجد رسائل في هذه المحادثة بعد.</p>
                <p className="text-xs text-slate-400 mt-1">ابدأ بإرسال رسالة مباشرة وستصل فورياً إلى الطرف الآخر.</p>
              </div>
            ) : (
              threadMessages.map((msg) => {
                const isMine = msg.senderId === currentUser.id;
                return (
                  <div key={msg.id} className={`flex ${isMine ? 'justify-start' : 'justify-end'}`}>
                    <div
                      className={`max-w-[85%] sm:max-w-[72%] rounded-2xl px-4 py-3 border ${
                        isMine
                          ? 'bg-blue-700 text-white border-blue-700'
                          : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3 text-[10px] opacity-80 mb-1">
                        <span className="font-bold">
                          {msg.senderName} ({ROLE_LABELS[msg.senderRole]})
                        </span>
                        <span dir="ltr" className="font-mono tabular-nums">{msg.createdAt}</span>
                      </div>
                      <p className="text-sm leading-relaxed">{msg.body}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {allowWrite && activeStudent && (
            <form onSubmit={handleSend} className="p-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2.5">
              <input
                type="text"
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="اكتب رسالتك هنا..."
                className="flex-1 h-11 px-4 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
              <button
                type="submit"
                className="h-11 px-5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold inline-flex items-center gap-2 cursor-pointer shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>إرسال</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
