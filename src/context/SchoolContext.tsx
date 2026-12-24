import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AnnouncementItem,
  AttendanceRecord,
  BehaviorRecord,
  GradeRecord,
  HomeworkItem,
  ModuleKey,
  PaymentRecord,
  SchoolDatabase,
  SchoolNotification,
  StudentRecord,
  TimetableSlot,
  UserAccount,
  UserRole,
} from '../types/school';
import { createSeedDatabase } from '../data/seedData';
import {
  flushPendingOps,
  loadCachedDatabase,
  loadPendingOps,
  removeSchoolNode,
  saveCachedDatabase,
  seedDatabaseIfEmpty,
  subscribeSchoolDatabase,
  writeSchoolNode,
} from '../services/firebase';
import { generateStudentQrToken, getNowTime, getTodayIso } from '../utils/arabicMatch';
import { canAccess } from '../utils/permissions';

export type ThemeMode = 'light' | 'dark';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface SchoolContextValue {
  db: SchoolDatabase;
  currentUser: UserAccount | null;
  activeModule: ModuleKey;
  setActiveModule: (module: ModuleKey) => void;
  theme: ThemeMode;
  toggleTheme: () => void;
  syncStatus: 'connected' | 'offline' | 'syncing';
  pendingCount: number;
  toasts: ToastMessage[];
  pushToast: (title: string, description?: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;
  // Auth
  loginWithCredentials: (username: string, password: string) => { ok: boolean; error?: string };
  loginAsRoleDemo: (role: UserRole) => void;
  logout: () => void;
  // CRUD Mutations
  upsertUser: (user: UserAccount) => Promise<void>;
  deleteUser: (userId: string) => Promise<void>;
  upsertStudent: (student: Omit<StudentRecord, 'qrToken'> & { qrToken?: string }) => Promise<StudentRecord>;
  logAttendance: (record: Omit<AttendanceRecord, 'id' | 'timestamp'>) => Promise<AttendanceRecord>;
  saveGradesBatch: (records: Array<Omit<GradeRecord, 'id' | 'timestamp'>>) => Promise<void>;
  addNotification: (notif: Omit<SchoolNotification, 'id' | 'timestamp' | 'createdAt' | 'readBy'>) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  addTimetableSlot: (slot: Omit<TimetableSlot, 'id'>) => Promise<void>;
  deleteTimetableSlot: (slotId: string) => Promise<void>;
  addHomework: (item: Omit<HomeworkItem, 'id' | 'createdAt'>) => Promise<void>;
  deleteHomework: (id: string) => Promise<void>;
  addBehaviorRecord: (item: Omit<BehaviorRecord, 'id'>) => Promise<void>;
  addAnnouncement: (item: Omit<AnnouncementItem, 'id' | 'timestamp' | 'date'>) => Promise<void>;
  recordPayment: (item: Omit<PaymentRecord, 'id' | 'timestamp' | 'receiptNo'>) => Promise<PaymentRecord>;
  updateSchoolMeta: (partial: Partial<SchoolDatabase['meta']>) => Promise<void>;
}

const SchoolContext = createContext<SchoolContextValue | null>(null);

const USER_SESSION_KEY = 'derik_school_active_user_id_v1';
const THEME_KEY_PREFIX = 'derik_school_theme_';

function ensureDbShape(raw: Partial<SchoolDatabase> | null, fallback: SchoolDatabase): SchoolDatabase {
  if (!raw) return fallback;
  return {
    meta: { ...fallback.meta, ...(raw.meta ?? {}) },
    users: raw.users && Object.keys(raw.users).length > 0 ? raw.users : fallback.users,
    students: raw.students ?? fallback.students,
    attendance: raw.attendance ?? {},
    grades: raw.grades ?? {},
    notifications: raw.notifications ?? {},
    timetable: raw.timetable ?? fallback.timetable,
    homework: raw.homework ?? {},
    behavior: raw.behavior ?? {},
    announcements: raw.announcements ?? {},
    payments: raw.payments ?? {},
  };
}

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const seed = useMemo(() => createSeedDatabase(), []);
  const [db, setDb] = useState<SchoolDatabase>(() => {
    const cached = loadCachedDatabase();
    return ensureDbShape(cached, seed);
  });

  const [currentUserId, setCurrentUserId] = useState<string | null>(() => {
    try {
      return localStorage.getItem(USER_SESSION_KEY);
    } catch {
      return null;
    }
  });

  const [activeModule, setActiveModuleState] = useState<ModuleKey>('dashboard');
  const [syncStatus, setSyncStatus] = useState<'connected' | 'offline' | 'syncing'>(
    typeof navigator !== 'undefined' && navigator.onLine ? 'syncing' : 'offline'
  );
  const [pendingCount, setPendingCount] = useState<number>(() => loadPendingOps().length);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Per-user persisted theme
  const themeStorageKey = `${THEME_KEY_PREFIX}${currentUserId ?? 'global'}`;
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(`${THEME_KEY_PREFIX}global`);
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(themeStorageKey);
      if (saved === 'dark' || saved === 'light') {
        setTheme(saved);
      }
    } catch {
      // ignore
    }
  }, [themeStorageKey]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(themeStorageKey, theme);
      localStorage.setItem(`${THEME_KEY_PREFIX}global`, theme);
    } catch {
      // ignore
    }
  }, [theme, themeStorageKey]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const pushToast = useCallback(
    (title: string, description?: string, tone: ToastMessage['tone'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [{ id, title, description, tone }, ...prev].slice(0, 4));
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Save offline cache whenever db changes
  useEffect(() => {
    saveCachedDatabase(db);
  }, [db]);

  // Live Firebase RTDB subscription & auto-seed if empty
  useEffect(() => {
    let mounted = true;
    seedDatabaseIfEmpty(seed).catch(() => {});

    const unsub = subscribeSchoolDatabase(
      (remote) => {
        if (!mounted) return;
        if (remote) {
          setDb((prev) => {
            const next = ensureDbShape(remote, prev);
            saveCachedDatabase(next);
            return next;
          });
        }
      },
      (status) => {
        if (!mounted) return;
        setSyncStatus(status);
      }
    );

    const handleOnline = async () => {
      setSyncStatus('syncing');
      const res = await flushPendingOps();
      if (!mounted) return;
      setPendingCount(res.remaining);
      setSyncStatus(res.remaining === 0 ? 'connected' : 'offline');
      if (res.flushed > 0) {
        pushToast('تمت مزامنة البيانات بنجاح', `تم رفع ${res.flushed} تعديل محفوظ محلياً إلى السحابة.`, 'success');
      }
    };

    const handleOffline = () => {
      if (!mounted) return;
      setSyncStatus('offline');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Flush any queued offline operations on boot if online
    if (typeof navigator !== 'undefined' && navigator.onLine && loadPendingOps().length > 0) {
      handleOnline();
    }

    return () => {
      mounted = false;
      unsub();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [seed, pushToast]);

  const currentUser = useMemo<UserAccount | null>(() => {
    if (!currentUserId) return null;
    const found = db.users[currentUserId];
    return found && found.active ? found : null;
  }, [currentUserId, db.users]);

  // Ensure activeModule stays permitted when switching accounts
  const setActiveModule = useCallback(
    (mod: ModuleKey) => {
      if (currentUser && !canAccess(currentUser, mod)) {
        pushToast('صلاحية مقيّدة', 'لا يملك هذا الحساب صلاحية الوصول إلى هذا القسم.', 'warning');
        return;
      }
      setActiveModuleState(mod);
    },
    [currentUser, pushToast]
  );

  useEffect(() => {
    if (currentUser && !canAccess(currentUser, activeModule)) {
      setActiveModuleState('dashboard');
    }
  }, [currentUser, activeModule]);

  const loginWithCredentials = useCallback(
    (username: string, password: string) => {
      const cleanUser = username.trim().toLowerCase();
      const users = Object.values(db.users);
      const match = users.find((u) => u.username.toLowerCase() === cleanUser && u.password === password);
      if (!match) {
        return { ok: false, error: 'اسم المستخدم أو كلمة المرور غير صحيحة.' };
      }
      if (!match.active) {
        return { ok: false, error: 'هذا الحساب موقوف مؤقتاً من قِبل الإدارة.' };
      }
      setCurrentUserId(match.id);
      setActiveModuleState('dashboard');
      try {
        localStorage.setItem(USER_SESSION_KEY, match.id);
      } catch {
        // ignore
      }
      pushToast(`مرحباً ${match.fullName}`, `تم تسجيل الدخول بصفة ${match.title}.`, 'success');
      return { ok: true };
    },
    [db.users, pushToast]
  );

  const loginAsRoleDemo = useCallback(
    (role: UserRole) => {
      const users = Object.values(db.users).filter((u) => u.active && u.role === role);
      const target = users[0];
      if (!target) {
        pushToast('تعذر الدخول التجريبي', 'لم يتم العثور على حساب نشط لهذا الدور.', 'error');
        return;
      }
      setCurrentUserId(target.id);
      setActiveModuleState('dashboard');
      try {
        localStorage.setItem(USER_SESSION_KEY, target.id);
      } catch {
        // ignore
      }
      pushToast(`مرحباً ${target.fullName}`, `تم تفعيل وضع العرض المعزول (${target.title}).`, 'info');
    },
    [db.users, pushToast]
  );

  const logout = useCallback(() => {
    setCurrentUserId(null);
    setActiveModuleState('dashboard');
    try {
      localStorage.removeItem(USER_SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const syncWrite = useCallback(async (path: string, value: unknown) => {
    const result = await writeSchoolNode(path, value);
    setPendingCount(loadPendingOps().length);
    setSyncStatus(result === 'synced' ? 'connected' : 'offline');
  }, []);

  const syncRemove = useCallback(async (path: string) => {
    const result = await removeSchoolNode(path);
    setPendingCount(loadPendingOps().length);
    setSyncStatus(result === 'synced' ? 'connected' : 'offline');
  }, []);

  const upsertUser = useCallback(
    async (user: UserAccount) => {
      setDb((prev) => ({
        ...prev,
        users: { ...prev.users, [user.id]: user },
      }));
      await syncWrite(`users/${user.id}`, user);
      pushToast('تم حفظ الحساب والصلاحيات', `حساب "${user.fullName}" جاهز ومحدّث.`, 'success');
    },
    [syncWrite, pushToast]
  );

  const deleteUser = useCallback(
    async (userId: string) => {
      setDb((prev) => {
        const nextUsers = { ...prev.users };
        delete nextUsers[userId];
        return { ...prev, users: nextUsers };
      });
      await syncRemove(`users/${userId}`);
      pushToast('تم حذف الحساب', 'تمت إزالة الحساب من قاعدة البيانات.', 'info');
    },
    [syncRemove, pushToast]
  );

  const upsertStudent = useCallback(
    async (studentInput: Omit<StudentRecord, 'qrToken'> & { qrToken?: string }) => {
      const student: StudentRecord = {
        ...studentInput,
        qrToken: studentInput.qrToken || generateStudentQrToken(studentInput.code),
      };
      setDb((prev) => ({
        ...prev,
        students: { ...prev.students, [student.id]: student },
      }));
      await syncWrite(`students/${student.id}`, student);
      pushToast('تم حفظ بيانات الطالب', `تم توليد رمز QR الذكي للطالب ${student.fullName}.`, 'success');
      return student;
    },
    [syncWrite, pushToast]
  );

  const addNotification = useCallback(
    async (notifInput: Omit<SchoolNotification, 'id' | 'timestamp' | 'createdAt' | 'readBy'>) => {
      const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const notif: SchoolNotification = {
        ...notifInput,
        id,
        createdAt: `${getTodayIso()} ${getNowTime()}`,
        timestamp: Date.now(),
        readBy: [],
      };
      setDb((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, [id]: notif },
      }));
      await syncWrite(`notifications/${id}`, notif);
    },
    [syncWrite]
  );

  const logAttendance = useCallback(
    async (input: Omit<AttendanceRecord, 'id' | 'timestamp'>) => {
      const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const record: AttendanceRecord = {
        ...input,
        id,
        timestamp: Date.now(),
      };
      setDb((prev) => ({
        ...prev,
        attendance: { ...prev.attendance, [id]: record },
      }));
      await syncWrite(`attendance/${id}`, record);

      const statusLabel =
        record.status === 'present'
          ? 'حاضر في الموعد'
          : record.status === 'late'
            ? 'متأخر عن الموعد'
            : record.status === 'absent'
              ? 'غائب'
              : 'إذن رسمي';

      await addNotification({
        recipientStudentId: record.studentId,
        title: `تحديث الحضور اليومي — ${statusLabel}`,
        message: `تم تسجيل الطالب/ة ${record.studentName} (${statusLabel}) الساعة ${record.time} بتاريخ ${record.date}.`,
        category: 'attendance',
      });

      pushToast(
        `تم تسجيل ${record.studentName}`,
        `${statusLabel} · ${record.time}`,
        record.status === 'late' ? 'warning' : 'success'
      );
      return record;
    },
    [syncWrite, addNotification, pushToast]
  );

  const saveGradesBatch = useCallback(
    async (items: Array<Omit<GradeRecord, 'id' | 'timestamp'>>) => {
      const now = Date.now();
      const created: Record<string, GradeRecord> = {};
      const notifUpdates: Record<string, SchoolNotification> = {};

      items.forEach((item, idx) => {
        const id = `g-${now}-${idx}`;
        const record: GradeRecord = { ...item, id, timestamp: now + idx };
        created[id] = record;

        const nid = `notif-${now}-${idx}`;
        const typeLabel = item.type === 'oral' ? 'شفهي' : item.type === 'quiz' ? 'مذاكرة' : 'امتحان';
        notifUpdates[nid] = {
          id: nid,
          recipientStudentId: item.studentId,
          title: `علامة جديدة — ${item.subject} (${typeLabel})`,
          message: `تم رصد علامة ${item.score} من ${item.maxScore} للطالب/ة ${item.studentName} في مادة ${item.subject}.`,
          category: 'grade',
          createdAt: `${getTodayIso()} ${getNowTime()}`,
          timestamp: now + idx,
          readBy: [],
        };
      });

      setDb((prev) => ({
        ...prev,
        grades: { ...prev.grades, ...created },
        notifications: { ...prev.notifications, ...notifUpdates },
      }));

      for (const [id, rec] of Object.entries(created)) {
        await syncWrite(`grades/${id}`, rec);
      }
      for (const [id, n] of Object.entries(notifUpdates)) {
        await syncWrite(`notifications/${id}`, n);
      }

      pushToast(
        `تم اعتماد ${items.length} علامة بنجاح`,
        'تم إرسال إشعارات فورية إلى حسابات الطلاب المعنيين.',
        'success'
      );
    },
    [syncWrite, pushToast]
  );

  const markNotificationRead = useCallback(
    async (notifId: string) => {
      if (!currentUser) return;
      const target = db.notifications[notifId];
      if (!target) return;
      const readBy = Array.from(new Set([...(target.readBy ?? []), currentUser.id]));
      const updated = { ...target, readBy };
      setDb((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, [notifId]: updated },
      }));
      await syncWrite(`notifications/${notifId}`, updated);
    },
    [currentUser, db.notifications, syncWrite]
  );

  const markAllNotificationsRead = useCallback(async () => {
    if (!currentUser) return;
    const nextNotifications = { ...db.notifications };
    const changed: SchoolNotification[] = [];
    for (const [id, n] of Object.entries(nextNotifications)) {
      if (!(n.readBy ?? []).includes(currentUser.id)) {
        const updated = { ...n, readBy: [...(n.readBy ?? []), currentUser.id] };
        nextNotifications[id] = updated;
        changed.push(updated);
      }
    }
    setDb((prev) => ({ ...prev, notifications: nextNotifications }));
    for (const n of changed) {
      await syncWrite(`notifications/${n.id}`, n);
    }
  }, [currentUser, db.notifications, syncWrite]);

  const addTimetableSlot = useCallback(
    async (slot: Omit<TimetableSlot, 'id'>) => {
      const id = `tt-${Date.now()}`;
      const record: TimetableSlot = { ...slot, id };
      setDb((prev) => ({ ...prev, timetable: { ...prev.timetable, [id]: record } }));
      await syncWrite(`timetable/${id}`, record);
      pushToast('تم إضافة الحصة', `${slot.subject} · ${slot.day} الحصة ${slot.period}`, 'success');
    },
    [syncWrite, pushToast]
  );

  const deleteTimetableSlot = useCallback(
    async (slotId: string) => {
      setDb((prev) => {
        const next = { ...prev.timetable };
        delete next[slotId];
        return { ...prev, timetable: next };
      });
      await syncRemove(`timetable/${slotId}`);
    },
    [syncRemove]
  );

  const addHomework = useCallback(
    async (item: Omit<HomeworkItem, 'id' | 'createdAt'>) => {
      const id = `hw-${Date.now()}`;
      const record: HomeworkItem = { ...item, id, createdAt: getTodayIso() };
      setDb((prev) => ({ ...prev, homework: { ...prev.homework, [id]: record } }));
      await syncWrite(`homework/${id}`, record);
      pushToast('تم نشر الواجب المنزلي', `${item.subject} — ${item.className}`, 'success');
    },
    [syncWrite, pushToast]
  );

  const deleteHomework = useCallback(
    async (id: string) => {
      setDb((prev) => {
        const next = { ...prev.homework };
        delete next[id];
        return { ...prev, homework: next };
      });
      await syncRemove(`homework/${id}`);
    },
    [syncRemove]
  );

  const addBehaviorRecord = useCallback(
    async (item: Omit<BehaviorRecord, 'id'>) => {
      const id = `bh-${Date.now()}`;
      const record: BehaviorRecord = { ...item, id };
      const student = db.students[item.studentId];
      const updatedStudent = student
        ? {
            ...student,
            excellencePoints:
              item.type === 'positive'
                ? student.excellencePoints + Math.abs(item.points)
                : Math.max(0, student.excellencePoints - Math.abs(item.points)),
            behaviorNotesCount:
              item.type === 'warning' ? student.behaviorNotesCount + 1 : student.behaviorNotesCount,
          }
        : null;

      setDb((prev) => ({
        ...prev,
        behavior: { ...prev.behavior, [id]: record },
        students: updatedStudent ? { ...prev.students, [updatedStudent.id]: updatedStudent } : prev.students,
      }));
      await syncWrite(`behavior/${id}`, record);
      if (updatedStudent) {
        await syncWrite(`students/${updatedStudent.id}`, updatedStudent);
      }

      await addNotification({
        recipientStudentId: item.studentId,
        title: item.type === 'positive' ? 'مكافأة نقاط تميز جديدة' : 'ملاحظة سلوكية',
        message: `${item.reason} (${item.type === 'positive' ? `+${Math.abs(item.points)}` : `-${Math.abs(item.points)}`} نقطة).`,
        category: 'behavior',
      });

      pushToast(
        item.type === 'positive' ? 'تم منح نقاط تميز' : 'تم تسجيل ملاحظة سلوكية',
        item.studentName,
        item.type === 'positive' ? 'success' : 'warning'
      );
    },
    [db.students, syncWrite, addNotification, pushToast]
  );

  const addAnnouncement = useCallback(
    async (item: Omit<AnnouncementItem, 'id' | 'timestamp' | 'date'>) => {
      const id = `ann-${Date.now()}`;
      const record: AnnouncementItem = {
        ...item,
        id,
        date: getTodayIso(),
        timestamp: Date.now(),
      };
      setDb((prev) => ({
        ...prev,
        announcements: { ...prev.announcements, [id]: record },
      }));
      await syncWrite(`announcements/${id}`, record);
      await addNotification({
        recipientRole: 'all',
        title: `إعلان مدرسي: ${item.title}`,
        message: item.body,
        category: 'announcement',
      });
      pushToast('تم نشر الإعلان الرسمي', item.title, 'success');
    },
    [syncWrite, addNotification, pushToast]
  );

  const recordPayment = useCallback(
    async (item: Omit<PaymentRecord, 'id' | 'timestamp' | 'receiptNo'>) => {
      const id = `pay-${Date.now()}`;
      const existingCount = Object.keys(db.payments).length + 101;
      const receiptNo = `DRK-2026-${existingCount}`;
      const record: PaymentRecord = {
        ...item,
        id,
        receiptNo,
        timestamp: Date.now(),
      };
      setDb((prev) => ({ ...prev, payments: { ...prev.payments, [id]: record } }));
      await syncWrite(`payments/${id}`, record);
      pushToast('تم إصدار إيصال الدفع', `رقم الإيصال ${receiptNo}`, 'success');
      return record;
    },
    [db.payments, syncWrite, pushToast]
  );

  const updateSchoolMeta = useCallback(
    async (partial: Partial<SchoolDatabase['meta']>) => {
      const nextMeta = { ...db.meta, ...partial };
      setDb((prev) => ({ ...prev, meta: nextMeta }));
      await syncWrite('meta', nextMeta);
      pushToast('تم تحديث إعدادات المدرسة', undefined, 'success');
    },
    [db.meta, syncWrite, pushToast]
  );

  const value: SchoolContextValue = {
    db,
    currentUser,
    activeModule,
    setActiveModule,
    theme,
    toggleTheme,
    syncStatus,
    pendingCount,
    toasts,
    pushToast,
    dismissToast,
    loginWithCredentials,
    loginAsRoleDemo,
    logout,
    upsertUser,
    deleteUser,
    upsertStudent,
    logAttendance,
    saveGradesBatch,
    addNotification,
    markNotificationRead,
    markAllNotificationsRead,
    addTimetableSlot,
    deleteTimetableSlot,
    addHomework,
    deleteHomework,
    addBehaviorRecord,
    addAnnouncement,
    recordPayment,
    updateSchoolMeta,
  };

  return <SchoolContext.Provider value={value}>{children}</SchoolContext.Provider>;
};

export function useSchool(): SchoolContextValue {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error('useSchool must be used inside SchoolProvider');
  return ctx;
}
