import React, { useMemo } from 'react';
import { Bell, CheckCheck, FileSpreadsheet, ScanLine, Award, Megaphone, Wallet } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { filterNotificationsForUser } from '../utils/permissions';

export const NotificationsView: React.FC = () => {
  const { db, currentUser, markNotificationRead, markAllNotificationsRead } = useSchool();
  if (!currentUser) return null;

  const list = useMemo(
    () =>
      filterNotificationsForUser(currentUser, Object.values(db.notifications)).sort(
        (a, b) => b.timestamp - a.timestamp
      ),
    [currentUser, db.notifications]
  );

  const unreadCount = list.filter((n) => !(n.readBy ?? []).includes(currentUser.id)).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            مركز الإشعارات الفورية
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            تنبيهات الحضور والعلامات والسلوك والإعلانات المرسلة مباشرة لحسابك المعزول.
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllNotificationsRead}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <CheckCheck className="w-4 h-4 text-emerald-600" />
            <span>تحديد الكل كمقروء ({unreadCount})</span>
          </button>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
        {list.map((n) => {
          const isRead = (n.readBy ?? []).includes(currentUser.id);
          const Icon =
            n.category === 'grade'
              ? FileSpreadsheet
              : n.category === 'attendance'
                ? ScanLine
                : n.category === 'behavior'
                  ? Award
                  : n.category === 'accounting'
                    ? Wallet
                    : Megaphone;

          return (
            <div
              key={n.id}
              className={`p-5 flex items-start justify-between gap-4 transition-colors ${
                !isRead ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
              }`}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <span className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-blue-700 dark:text-blue-400 shrink-0">
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 dark:text-white">{n.title}</p>
                  <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">{n.message}</p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-400 mt-1.5">{n.createdAt}</p>
                </div>
              </div>
              {!isRead && (
                <button
                  type="button"
                  onClick={() => markNotificationRead(n.id)}
                  className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  تمت القراءة
                </button>
              )}
            </div>
          );
        })}

        {list.length === 0 && (
          <div className="p-12 text-center">
            <Bell className="w-8 h-8 mx-auto text-slate-400 mb-3" />
            <p className="text-sm text-slate-500">لا توجد إشعارات في صندوقك حالياً.</p>
          </div>
        )}
      </div>
    </div>
  );
};
