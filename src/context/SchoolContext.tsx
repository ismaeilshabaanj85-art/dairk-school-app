import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AnnouncementItem,
  AttendanceRecord,
  BehaviorRecord,
  BusRoute,
  DirectMessage,
  ExamScheduleItem,
  GradeRecord,
  HomeworkItem,
  ModuleKey,
  PaymentRecord,
  PayrollRecord,
  SchoolClassItem,
  SchoolDatabase,
  SchoolNotification,
  StudentRecord,
  StudyMaterial,
  TeacherRecord,
  TimetableSlot,
  UserAccount,
} from '../types/school';
import { createSeedDatabase, SCHOOL_CLASSES, SCHOOL_SUBJECTS } from '../data/seedData';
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
import { buildDefaultPermissions, canAccess } from '../utils/permissions';
import {
  SignedSession,
  clearFailedAttempts,
  createSignedSession,
  evaluateLoginLockout,
  hashPasswordWithSalt,
  loadAttemptMap,
  recordFailedAttemptInMap,
  sanitizeText,
  sanitizeUrl,
  saveAttemptMap,
  verifyPassword,
  verifySignedSession,
} from '../utils/security';

export type ThemeMode = 'light' | 'dark';

export interface ToastMessage {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface LoginResult {
  ok: boolean;
  error?: string;
  lockedSeconds?: number;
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
  // Hardened Auth (No demo role switcher!)
  loginWithCredentials: (username: string, password: string) => Promise<LoginResult>;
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
  addStudyMaterial: (item: Omit<StudyMaterial, 'id' | 'createdAt'>) => Promise<void>;
  deleteStudyMaterial: (id: string) => Promise<void>;
  addBusRoute: (route: Omit<BusRoute, 'id'>) => Promise<void>;
  deleteBusRoute: (id: string) => Promise<void>;
  addBehaviorRecord: (item: Omit<BehaviorRecord, 'id'>) => Promise<void>;
  addAnnouncement: (item: Omit<AnnouncementItem, 'id' | 'timestamp' | 'date'>) => Promise<void>;
  upsertExamSchedule: (item: Omit<ExamScheduleItem, 'id' | 'timestamp'> & { id?: string }) => Promise<void>;
  deleteExamSchedule: (id: string) => Promise<void>;
  sendDirectMessage: (studentId: string, body: string) => Promise<void>;
  addPayrollRecord: (item: Omit<PayrollRecord, 'id' | 'timestamp'>) => Promise<void>;
  togglePayrollStatus: (id: string) => Promise<void>;
  deletePayrollRecord: (id: string) => Promise<void>;
  recordPayment: (item: Omit<PaymentRecord, 'id' | 'timestamp' | 'receiptNo'>) => Promise<PaymentRecord>;
  updateSchoolMeta: (partial: Partial<SchoolDatabase['meta']>) => Promise<void>;
  // Dynamic Classes, Sections, Subjects & Teachers
  classNames: string[];
  subjectNames: string[];
  getSectionsForClass: (className: string) => string[];
  getSubjectsForClass: (className: string) => string[];
  upsertSchoolClass: (item: Omit<SchoolClassItem, 'id' | 'createdAt'> & { id?: string }) => Promise<SchoolClassItem>;
  deleteSchoolClass: (id: string) => Promise<void>;
  upsertTeacher: (
    item: Omit<TeacherRecord, 'id' | 'createdAt'> & { id?: string },
    autoAccount?: { username: string; password: string }
  ) => Promise<TeacherRecord>;
  deleteTeacher: (id: string) => Promise<void>;
}

const SchoolContext = createContext<SchoolContextValue | null>(null);

const SESSION_KEY = 'dairak_signed_session_v2';
const LEGACY_USER_SESSION_KEY = 'derik_school_active_user_id_v1';
const THEME_KEY_PREFIX = 'dairak_theme_';

function ensureDbShape(raw: Partial<SchoolDatabase> | null, fallback: SchoolDatabase): SchoolDatabase {
  const mergedUsers: Record<string, UserAccount> = {};
  const sourceUsers = raw?.users ?? {};

  // Strip any legacy plaintext password fields if encountered from prior RTDB state
  for (const [id, u] of Object.entries(sourceUsers)) {
    if (!u || typeof u !== 'object') continue;
    const legacy = u as UserAccount & { password?: string };
    // Skip legacy unhashed demo admin account — replaced by hashed 'dairak' super admin
    if (legacy.username === 'admin' && !legacy.passwordHash) continue;
    if (!legacy.passwordHash) continue;
    mergedUsers[id] = {
      id: legacy.id || id,
      username: sanitizeText(legacy.username, 64),
      passwordHash: legacy.passwordHash,
      fullName: sanitizeText(legacy.fullName, 120),
      role: legacy.role,
      title: sanitizeText(legacy.title, 120),
      phone: legacy.phone ? sanitizeText(legacy.phone, 32) : undefined,
      active: legacy.active !== false,
      permissions: { ...buildDefaultPermissions(legacy.role), ...(legacy.permissions ?? {}) },
      assignedClasses: legacy.assignedClasses,
      assignedSubjects: legacy.assignedSubjects,
      studentId: legacy.studentId,
      createdAt: legacy.createdAt ?? getTodayIso(),
    };
  }

  // Always guarantee Super Admin 'dairak' account exists with hashed credentials
  const hasDairak = Object.values(mergedUsers).some((u) => u.username.toLowerCase() === 'dairak');
  if (!hasDairak) {
    mergedUsers['u-super-dairak'] = fallback.users['u-super-dairak'];
  }

  // Ensure every student record has valid DAIRAK-STU- prefix or existing qrToken
  const students = raw?.students && Object.keys(raw.students).length > 0 ? raw.students : fallback.students;
  const normalizedStudents: Record<string, StudentRecord> = {};
  for (const [id, s] of Object.entries(students)) {
    normalizedStudents[id] = {
      ...s,
      qrToken: s.qrToken && s.qrToken.startsWith('DAIRAK-STU-') ? s.qrToken : generateStudentQrToken(s.code),
    };
  }

  return {
    meta: { ...fallback.meta, ...(raw?.meta ?? {}), schoolNameEn: 'DAIRAK SCHOOL' },
    classes: raw?.classes && Object.keys(raw.classes).length > 0 ? raw.classes : fallback.classes,
    teachers: raw?.teachers ?? fallback.teachers,
    users: Object.keys(mergedUsers).length > 0 ? mergedUsers : fallback.users,
    students: normalizedStudents,
    attendance: raw?.attendance ?? {},
    grades: raw?.grades ?? {},
    examSchedules: raw?.examSchedules ?? fallback.examSchedules,
    notifications: raw?.notifications ?? {},
    timetable: raw?.timetable ?? fallback.timetable,
    homework: raw?.homework ?? fallback.homework,
    studyMaterials: raw?.studyMaterials ?? fallback.studyMaterials,
    busRoutes: raw?.busRoutes ?? fallback.busRoutes,
    behavior: raw?.behavior ?? {},
    announcements: raw?.announcements ?? fallback.announcements,
    directMessages: raw?.directMessages ?? fallback.directMessages,
    payments: raw?.payments ?? {},
    payroll: raw?.payroll ?? fallback.payroll,
  };
}

function readStoredSession(): SignedSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SignedSession;
  } catch {
    return null;
  }
}

export const SchoolProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const seed = useMemo(() => createSeedDatabase(), []);
  const [db, setDb] = useState<SchoolDatabase>(() => {
    const cached = loadCachedDatabase();
    return ensureDbShape(cached, seed);
  });

  // Clean up legacy unsigned session key if present
  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_USER_SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const [sessionState, setSessionState] = useState<SignedSession | null>(() => readStoredSession());
  const [activeModule, setActiveModuleState] = useState<ModuleKey>('dashboard');
  const [syncStatus, setSyncStatus] = useState<'connected' | 'offline' | 'syncing'>(
    typeof navigator !== 'undefined' && navigator.onLine ? 'syncing' : 'offline'
  );
  const [pendingCount, setPendingCount] = useState<number>(() => loadPendingOps().length);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const currentUser = useMemo<UserAccount | null>(() => {
    if (!sessionState) return null;
    const found = db.users[sessionState.userId];
    return found && found.active ? found : null;
  }, [sessionState, db.users]);

  // Per-user persisted theme
  const themeStorageKey = `${THEME_KEY_PREFIX}${currentUser?.id ?? 'global'}`;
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

  const forceKillSession = useCallback(
    (message?: string) => {
      setSessionState(null);
      setActiveModuleState('dashboard');
      try {
        localStorage.removeItem(SESSION_KEY);
      } catch {
        // ignore
      }
      if (message) {
        pushToast('تنبيه أمني', message, 'error');
      }
    },
    [pushToast]
  );

  // Session Integrity & Role-Tamper Guard (runs on mount, storage mutation, and interval)
  useEffect(() => {
    let active = true;
    const validate = async () => {
      const stored = readStoredSession();
      if (!stored && !sessionState) return;
      if (!stored && sessionState) {
        if (active) forceKillSession();
        return;
      }
      if (stored) {
        const authUser = db.users[stored.userId];
        const result = await verifySignedSession(stored, authUser);
        if (!result.valid && active) {
          forceKillSession('تم إنهاء الجلسة تلقائياً لحماية الحساب من أي تعديل غير مصرّح.');
        }
      }
    };

    validate();
    const timer = setInterval(validate, 3000);
    const onStorage = (e: StorageEvent) => {
      if (e.key === SESSION_KEY || e.key === null) {
        validate();
      }
    };
    window.addEventListener('storage', onStorage);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener('storage', onStorage);
    };
  }, [db.users, sessionState, forceKillSession]);

  // Persist sanitized offline cache
  useEffect(() => {
    saveCachedDatabase(db);
  }, [db]);

  // Live Firebase RTDB subscription & auto-seed/migration if empty or legacy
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
          // Guarantee hashed Super Admin 'dairak' is synced under /derik_school/users
          const remoteUsers = remote.users ?? {};
          const hasRemoteDairak = Object.values(remoteUsers).some(
            (u) => u && u.username?.toLowerCase() === 'dairak' && (u as UserAccount).passwordHash
          );
          if (!hasRemoteDairak) {
            writeSchoolNode('users/u-super-dairak', seed.users['u-super-dairak']).catch(() => {});
          }
          // Auto-migrate v3.1 classes & teachers into legacy Firebase RTDB if missing
          if (!remote.classes || Object.keys(remote.classes).length === 0) {
            writeSchoolNode('classes', seed.classes).catch(() => {});
          }
          if (!remote.teachers || Object.keys(remote.teachers).length === 0) {
            writeSchoolNode('teachers', seed.teachers).catch(() => {});
          }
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
    async (username: string, password: string): Promise<LoginResult> => {
      const cleanUser = sanitizeText(username, 64).toLowerCase();
      const attemptMap = loadAttemptMap();
      const lockState = evaluateLoginLockout(attemptMap, cleanUser);

      if (lockState.locked) {
        return {
          ok: false,
          error: 'تم قفل تسجيل الدخول مؤقتاً بسبب تكرار المحاولات الخاطئة.',
          lockedSeconds: lockState.remainingSeconds,
        };
      }

      const match = Object.values(db.users).find((u) => u.username.toLowerCase() === cleanUser);
      const valid = match ? await verifyPassword(password, match.passwordHash) : false;

      if (!match || !valid) {
        const nextMap = recordFailedAttemptInMap(attemptMap, cleanUser);
        saveAttemptMap(nextMap);
        const updatedState = evaluateLoginLockout(nextMap, cleanUser);
        if (updatedState.locked) {
          return {
            ok: false,
            error: 'تجاوزت الحد المسموح من المحاولات. تم قفل الدخول لمدة 5 دقائق.',
            lockedSeconds: updatedState.remainingSeconds,
          };
        }
        return {
          ok: false,
          error: `بيانات الدخول غير صحيحة. المحاولات المتبقية قبل القفل المؤقت: ${updatedState.attemptsLeft}.`,
        };
      }

      if (!match.active) {
        return { ok: false, error: 'هذا الحساب موقوف من قِبل الإدارة.' };
      }

      clearFailedAttempts(cleanUser);
      const signed = await createSignedSession(match);
      setSessionState(signed);
      setActiveModuleState('dashboard');
      try {
        localStorage.setItem(SESSION_KEY, JSON.stringify(signed));
      } catch {
        // ignore
      }
      pushToast(`مرحباً ${match.fullName}`, `تم تسجيل الدخول الآمن بصفة ${match.title}.`, 'success');
      return { ok: true };
    },
    [db.users, pushToast]
  );

  const logout = useCallback(() => {
    forceKillSession();
  }, [forceKillSession]);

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
    async (rawUser: UserAccount) => {
      const user: UserAccount = {
        ...rawUser,
        username: sanitizeText(rawUser.username, 64),
        fullName: sanitizeText(rawUser.fullName, 120),
        title: sanitizeText(rawUser.title, 120),
        phone: rawUser.phone ? sanitizeText(rawUser.phone, 32) : undefined,
      };
      setDb((prev) => ({ ...prev, users: { ...prev.users, [user.id]: user } }));
      await syncWrite(`users/${user.id}`, user);
      pushToast('تم حفظ الحساب والصلاحيات', `حساب "${user.fullName}" جاهز ومشفّر.`, 'success');
    },
    [syncWrite, pushToast]
  );

  const deleteUser = useCallback(
    async (userId: string) => {
      if (db.users[userId]?.username.toLowerCase() === 'dairak') {
        pushToast('محمي', 'لا يمكن حذف حساب المدير العام الأساسي.', 'warning');
        return;
      }
      setDb((prev) => {
        const nextUsers = { ...prev.users };
        delete nextUsers[userId];
        return { ...prev, users: nextUsers };
      });
      await syncRemove(`users/${userId}`);
      pushToast('تم حذف الحساب', 'تمت إزالة الحساب من قاعدة البيانات.', 'info');
    },
    [db.users, syncRemove, pushToast]
  );

  const upsertStudent = useCallback(
    async (studentInput: Omit<StudentRecord, 'qrToken'> & { qrToken?: string }) => {
      const cleanCode = sanitizeText(studentInput.code, 32);
      const student: StudentRecord = {
        ...studentInput,
        code: cleanCode,
        fullName: sanitizeText(studentInput.fullName, 120),
        parentName: sanitizeText(studentInput.parentName, 120),
        parentPhone: sanitizeText(studentInput.parentPhone, 32),
        section: sanitizeText(studentInput.section, 16),
        qrToken: studentInput.qrToken || generateStudentQrToken(cleanCode),
      };
      setDb((prev) => ({ ...prev, students: { ...prev.students, [student.id]: student } }));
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
        title: sanitizeText(notifInput.title, 140),
        message: sanitizeText(notifInput.message, 600),
        id,
        createdAt: `${getTodayIso()} ${getNowTime()}`,
        timestamp: Date.now(),
        readBy: [],
      };
      setDb((prev) => ({ ...prev, notifications: { ...prev.notifications, [id]: notif } }));
      await syncWrite(`notifications/${id}`, notif);
    },
    [syncWrite]
  );

  const logAttendance = useCallback(
    async (input: Omit<AttendanceRecord, 'id' | 'timestamp'>) => {
      const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const record: AttendanceRecord = {
        ...input,
        note: input.note ? sanitizeText(input.note, 200) : undefined,
        id,
        timestamp: Date.now(),
      };
      setDb((prev) => ({ ...prev, attendance: { ...prev.attendance, [id]: record } }));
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
        const record: GradeRecord = {
          ...item,
          subject: sanitizeText(item.subject, 80),
          id,
          timestamp: now + idx,
        };
        created[id] = record;

        const nid = `notif-${now}-${idx}`;
        const typeLabel = item.type === 'oral' ? 'شفهي' : item.type === 'quiz' ? 'مذاكرة' : 'امتحان';
        notifUpdates[nid] = {
          id: nid,
          recipientStudentId: item.studentId,
          title: `علامة جديدة — ${record.subject} (${typeLabel})`,
          message: `تم رصد علامة ${item.score} من ${item.maxScore} للطالب/ة ${item.studentName} في مادة ${record.subject}.`,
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
      setDb((prev) => ({ ...prev, notifications: { ...prev.notifications, [notifId]: updated } }));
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
      const record: TimetableSlot = { ...slot, room: sanitizeText(slot.room, 40), id };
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
      const record: HomeworkItem = {
        ...item,
        title: sanitizeText(item.title, 150),
        description: sanitizeText(item.description, 800),
        attachmentUrl: item.attachmentUrl ? sanitizeUrl(item.attachmentUrl) : undefined,
        id,
        createdAt: getTodayIso(),
      };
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

  const addStudyMaterial = useCallback(
    async (item: Omit<StudyMaterial, 'id' | 'createdAt'>) => {
      const cleanUrl = sanitizeUrl(item.url);
      if (!cleanUrl) {
        pushToast('رابط غير صالح', 'يجب أن يبدأ الرابط بـ https:// أو http://', 'warning');
        return;
      }
      const id = `mat-${Date.now()}`;
      const record: StudyMaterial = {
        ...item,
        title: sanitizeText(item.title, 150),
        url: cleanUrl,
        id,
        createdAt: getTodayIso(),
      };
      setDb((prev) => ({ ...prev, studyMaterials: { ...prev.studyMaterials, [id]: record } }));
      await syncWrite(`studyMaterials/${id}`, record);
      pushToast('تم إضافة الملف الدراسي', record.title, 'success');
    },
    [syncWrite, pushToast]
  );

  const deleteStudyMaterial = useCallback(
    async (id: string) => {
      setDb((prev) => {
        const next = { ...prev.studyMaterials };
        delete next[id];
        return { ...prev, studyMaterials: next };
      });
      await syncRemove(`studyMaterials/${id}`);
    },
    [syncRemove]
  );

  const addBusRoute = useCallback(
    async (route: Omit<BusRoute, 'id'>) => {
      const id = `bus-${Date.now()}`;
      const record: BusRoute = {
        ...route,
        routeName: sanitizeText(route.routeName, 120),
        busCode: sanitizeText(route.busCode, 24),
        driverName: sanitizeText(route.driverName, 100),
        driverPhone: sanitizeText(route.driverPhone, 32),
        stops: route.stops.map((s) => sanitizeText(s, 80)).filter(Boolean),
        id,
      };
      setDb((prev) => ({ ...prev, busRoutes: { ...prev.busRoutes, [id]: record } }));
      await syncWrite(`busRoutes/${id}`, record);
      pushToast('تم إضافة مسار الحافلة', record.routeName, 'success');
    },
    [syncWrite, pushToast]
  );

  const deleteBusRoute = useCallback(
    async (id: string) => {
      setDb((prev) => {
        const next = { ...prev.busRoutes };
        delete next[id];
        return { ...prev, busRoutes: next };
      });
      await syncRemove(`busRoutes/${id}`);
    },
    [syncRemove]
  );

  const addBehaviorRecord = useCallback(
    async (item: Omit<BehaviorRecord, 'id'>) => {
      const id = `bh-${Date.now()}`;
      const record: BehaviorRecord = { ...item, reason: sanitizeText(item.reason, 400), id };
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
        message: `${record.reason} (${item.type === 'positive' ? `+${Math.abs(item.points)}` : `-${Math.abs(item.points)}`} نقطة).`,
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
        title: sanitizeText(item.title, 150),
        body: sanitizeText(item.body, 1000),
        id,
        date: getTodayIso(),
        timestamp: Date.now(),
      };
      setDb((prev) => ({ ...prev, announcements: { ...prev.announcements, [id]: record } }));
      await syncWrite(`announcements/${id}`, record);
      await addNotification({
        recipientRole: 'all',
        title: `إعلان مدرسي: ${record.title}`,
        message: record.body,
        category: 'announcement',
      });
      pushToast('تم نشر الإعلان الرسمي', record.title, 'success');
    },
    [syncWrite, addNotification, pushToast]
  );

  const upsertExamSchedule = useCallback(
    async (item: Omit<ExamScheduleItem, 'id' | 'timestamp'> & { id?: string }) => {
      const isEdit = Boolean(item.id);
      const id = item.id || `ex-${Date.now()}`;
      const record: ExamScheduleItem = {
        ...item,
        section: sanitizeText(item.section, 16),
        subject: sanitizeText(item.subject, 80),
        day: sanitizeText(item.day, 24),
        timeRange: sanitizeText(item.timeRange, 40),
        room: sanitizeText(item.room, 40),
        topics: sanitizeText(item.topics, 500),
        id,
        timestamp: Date.now(),
      };
      const targetStudents = Object.values(db.students).filter(
        (s) => s.className === record.className
      );
      const nowTs = Date.now();
      const notifUpdates: Record<string, SchoolNotification> = {};
      if (!isEdit) {
        targetStudents.forEach((stu, idx) => {
          const nid = `notif-ex-${nowTs}-${idx}`;
          notifUpdates[nid] = {
            id: nid,
            recipientStudentId: stu.id,
            title: `${record.kind} جديدة — ${record.subject}`,
            message: `تم نشر موعد ${record.kind} لمادة ${record.subject} يوم ${record.day} (${record.date}) الساعة ${record.timeRange} في ${record.room}. المطلوب: ${record.topics}`,
            category: 'announcement',
            createdAt: `${getTodayIso()} ${getNowTime()}`,
            timestamp: nowTs + idx,
            readBy: [],
          };
        });
      }

      setDb((prev) => ({
        ...prev,
        examSchedules: { ...prev.examSchedules, [id]: record },
        notifications: isEdit ? prev.notifications : { ...prev.notifications, ...notifUpdates },
      }));
      await syncWrite(`examSchedules/${id}`, record);
      for (const [nid, n] of Object.entries(notifUpdates)) {
        await syncWrite(`notifications/${nid}`, n);
      }

      pushToast(
        isEdit ? 'تم تحديث موعد الامتحان' : 'تم نشر جدول الامتحان بنجاح',
        isEdit
          ? `${record.subject} — ${record.className}`
          : `تم إرسال إشعار فوري إلى ${targetStudents.length} طالب في ${record.className}.`,
        'success'
      );
    },
    [db.students, syncWrite, pushToast]
  );

  const deleteExamSchedule = useCallback(
    async (id: string) => {
      setDb((prev) => {
        const next = { ...prev.examSchedules };
        delete next[id];
        return { ...prev, examSchedules: next };
      });
      await syncRemove(`examSchedules/${id}`);
      pushToast('تم حذف الموعد من الجدول', undefined, 'info');
    },
    [syncRemove, pushToast]
  );

  const sendDirectMessage = useCallback(
    async (studentId: string, body: string) => {
      if (!currentUser) return;
      const cleanBody = sanitizeText(body, 800);
      if (!cleanBody) return;
      const student = db.students[studentId];
      if (!student) return;
      // Strict isolation: students may only message within their own studentId thread
      if (currentUser.role === 'student' && currentUser.studentId !== studentId) {
        pushToast('وصول مرفوض', 'لا يمكن مراسلة حساب طالب آخر.', 'error');
        return;
      }
      const id = `dm-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const record: DirectMessage = {
        id,
        studentId: student.id,
        studentName: student.fullName,
        className: student.className,
        senderId: currentUser.id,
        senderName: currentUser.fullName,
        senderRole: currentUser.role,
        body: cleanBody,
        createdAt: `${getTodayIso()} ${getNowTime()}`,
        timestamp: Date.now(),
      };
      setDb((prev) => ({
        ...prev,
        directMessages: { ...prev.directMessages, [id]: record },
      }));
      await syncWrite(`directMessages/${id}`, record);

      await addNotification({
        recipientStudentId: currentUser.role === 'student' ? undefined : student.id,
        recipientRole: currentUser.role === 'student' ? 'principal' : undefined,
        title: `رسالة جديدة — ${student.fullName}`,
        message: cleanBody.slice(0, 140),
        category: 'announcement',
      });
      pushToast('تم إرسال الرسالة', student.fullName, 'success');
    },
    [currentUser, db.students, syncWrite, addNotification, pushToast]
  );

  const addPayrollRecord = useCallback(
    async (item: Omit<PayrollRecord, 'id' | 'timestamp'>) => {
      const id = `pr-${Date.now()}`;
      const record: PayrollRecord = {
        ...item,
        staffName: sanitizeText(item.staffName, 120),
        roleTitle: sanitizeText(item.roleTitle, 120),
        note: item.note ? sanitizeText(item.note, 240) : undefined,
        id,
        timestamp: Date.now(),
      };
      setDb((prev) => ({ ...prev, payroll: { ...prev.payroll, [id]: record } }));
      await syncWrite(`payroll/${id}`, record);
      pushToast('تم إضافة بند راتب جديد', record.staffName, 'success');
    },
    [syncWrite, pushToast]
  );

  const togglePayrollStatus = useCallback(
    async (id: string) => {
      const existing = db.payroll[id];
      if (!existing) return;
      const nextStatus: PayrollRecord['status'] = existing.status === 'paid' ? 'pending' : 'paid';
      const updated: PayrollRecord = {
        ...existing,
        status: nextStatus,
        paidAt: nextStatus === 'paid' ? getTodayIso() : undefined,
      };
      setDb((prev) => ({ ...prev, payroll: { ...prev.payroll, [id]: updated } }));
      await syncWrite(`payroll/${id}`, updated);
      pushToast(
        nextStatus === 'paid' ? 'تم تسجيل صرف الراتب' : 'تمت إعادة البند إلى قيد الانتظار',
        updated.staffName,
        'info'
      );
    },
    [db.payroll, syncWrite, pushToast]
  );

  const deletePayrollRecord = useCallback(
    async (id: string) => {
      setDb((prev) => {
        const next = { ...prev.payroll };
        delete next[id];
        return { ...prev, payroll: next };
      });
      await syncRemove(`payroll/${id}`);
    },
    [syncRemove]
  );

  const recordPayment = useCallback(
    async (item: Omit<PaymentRecord, 'id' | 'timestamp' | 'receiptNo'>) => {
      const id = `pay-${Date.now()}`;
      const existingCount = Object.keys(db.payments).length + 101;
      const receiptNo = `DRK-2026-${existingCount}`;
      const record: PaymentRecord = {
        ...item,
        description: sanitizeText(item.description, 300),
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

  // Dynamic cascading selectors pulled live from /derik_school/classes
  const classNames = useMemo(() => {
    const names = Object.values(db.classes ?? {}).map((c) => c.name).filter(Boolean);
    return names.length > 0 ? Array.from(new Set(names)) : [...SCHOOL_CLASSES];
  }, [db.classes]);

  const subjectNames = useMemo(() => {
    const set = new Set<string>(SCHOOL_SUBJECTS);
    Object.values(db.classes ?? {}).forEach((c) => {
      (c.subjects ?? []).forEach((s) => {
        if (s.trim()) set.add(s.trim());
      });
    });
    Object.values(db.teachers ?? {}).forEach((t) => {
      (t.assignedSubjects ?? []).forEach((s) => {
        if (s.trim()) set.add(s.trim());
      });
    });
    return Array.from(set);
  }, [db.classes, db.teachers]);

  const getSectionsForClass = useCallback(
    (className: string): string[] => {
      const match = Object.values(db.classes ?? {}).find((c) => c.name === className);
      return match && match.sections?.length > 0 ? match.sections : ['أ'];
    },
    [db.classes]
  );

  const getSubjectsForClass = useCallback(
    (className: string): string[] => {
      const match = Object.values(db.classes ?? {}).find((c) => c.name === className);
      return match && match.subjects?.length > 0 ? match.subjects : subjectNames;
    },
    [db.classes, subjectNames]
  );

  const upsertSchoolClass = useCallback(
    async (item: Omit<SchoolClassItem, 'id' | 'createdAt'> & { id?: string }) => {
      const existing = item.id ? db.classes[item.id] : undefined;
      const id = item.id || `cls-${Date.now()}`;
      const record: SchoolClassItem = {
        id,
        name: sanitizeText(item.name, 80),
        sections: Array.from(new Set(item.sections.map((s) => sanitizeText(s, 20)).filter(Boolean))),
        capacity: Math.max(1, Number(item.capacity) || 30),
        room: sanitizeText(item.room, 60),
        subjects: Array.from(new Set(item.subjects.map((s) => sanitizeText(s, 60)).filter(Boolean))),
        createdAt: existing?.createdAt ?? getTodayIso(),
      };
      if (record.sections.length === 0) record.sections = ['أ'];
      const nextClasses = { ...db.classes, [id]: record };
      setDb((prev) => ({ ...prev, classes: { ...prev.classes, [id]: record } }));
      await syncWrite(`classes/${id}`, record);
      // Guarantee existing seeded classes exist if RTDB was migrated just now
      if (Object.keys(db.classes).length > 0) {
        await Promise.all(
          Object.entries(nextClasses)
            .filter(([k]) => k !== id && k in seed.classes)
            .map(([k, v]) => writeSchoolNode(`classes/${k}`, v).catch(() => {}))
        );
      }
      pushToast(existing ? 'تم تحديث بيانات الصف' : 'تم إضافة الصف الجديد', record.name, 'success');
      return record;
    },
    [db.classes, seed.classes, syncWrite, pushToast]
  );

  const deleteSchoolClass = useCallback(
    async (id: string) => {
      setDb((prev) => {
        const next = { ...prev.classes };
        delete next[id];
        return { ...prev, classes: next };
      });
      await syncRemove(`classes/${id}`);
      pushToast('تم حذف الصف الدراسي', undefined, 'info');
    },
    [syncRemove, pushToast]
  );

  const upsertTeacher = useCallback(
    async (
      item: Omit<TeacherRecord, 'id' | 'createdAt'> & { id?: string },
      autoAccount?: { username: string; password: string }
    ) => {
      const existing = item.id ? db.teachers[item.id] : undefined;
      const id = item.id || `tch-${Date.now()}`;
      let linkedUserId = item.linkedUserId ?? existing?.linkedUserId;

      if (autoAccount && autoAccount.username.trim() && autoAccount.password.length >= 6) {
        const cleanUsername = sanitizeText(autoAccount.username, 64).toLowerCase();
        const passwordHash = await hashPasswordWithSalt(autoAccount.password);
        const existingUser = linkedUserId
          ? db.users[linkedUserId]
          : Object.values(db.users).find((u) => u.username.toLowerCase() === cleanUsername);
        const uid = existingUser?.id || `u-tch-${Date.now()}`;
        const userAccount: UserAccount = {
          id: uid,
          username: cleanUsername,
          passwordHash,
          fullName: sanitizeText(item.fullName, 120),
          role: 'teacher',
          title: sanitizeText(item.specialty ? `مدرّس ${item.specialty}` : 'مدرّس', 120),
          phone: item.phone ? sanitizeText(item.phone, 32) : undefined,
          active: true,
          assignedClasses: item.assignedClasses,
          assignedSubjects: item.assignedSubjects,
          permissions: existingUser?.permissions ?? buildDefaultPermissions('teacher'),
          createdAt: existingUser?.createdAt ?? getTodayIso(),
        };
        linkedUserId = uid;
        setDb((prev) => ({ ...prev, users: { ...prev.users, [uid]: userAccount } }));
        await syncWrite(`users/${uid}`, userAccount);
      } else if (linkedUserId && db.users[linkedUserId]) {
        // Keep linked teacher user's assigned classes & subjects strictly synchronized!
        const syncedUser: UserAccount = {
          ...db.users[linkedUserId],
          fullName: sanitizeText(item.fullName, 120),
          assignedClasses: item.assignedClasses,
          assignedSubjects: item.assignedSubjects,
        };
        setDb((prev) => ({ ...prev, users: { ...prev.users, [syncedUser.id]: syncedUser } }));
        await syncWrite(`users/${syncedUser.id}`, syncedUser);
      }

      const record: TeacherRecord = {
        id,
        fullName: sanitizeText(item.fullName, 120),
        specialty: sanitizeText(item.specialty, 120),
        phone: sanitizeText(item.phone, 32),
        salary: Math.max(0, Number(item.salary) || 0),
        salaryCurrency: item.salaryCurrency,
        assignedClasses: Array.from(new Set(item.assignedClasses)),
        assignedSections: Array.from(new Set(item.assignedSections)),
        assignedSubjects: Array.from(new Set(item.assignedSubjects)),
        linkedUserId,
        createdAt: existing?.createdAt ?? getTodayIso(),
      };
      setDb((prev) => ({ ...prev, teachers: { ...prev.teachers, [id]: record } }));
      await syncWrite(`teachers/${id}`, record);
      pushToast(
        existing ? 'تم تحديث بيانات المدرّس' : 'تم إضافة المدرّس بنجاح',
        autoAccount ? `تم إنشاء حساب دخول معزول (${autoAccount.username})` : record.fullName,
        'success'
      );
      return record;
    },
    [db.teachers, db.users, syncWrite, pushToast]
  );

  const deleteTeacher = useCallback(
    async (id: string) => {
      setDb((prev) => {
        const next = { ...prev.teachers };
        delete next[id];
        return { ...prev, teachers: next };
      });
      await syncRemove(`teachers/${id}`);
      pushToast('تم حذف سجل المدرّس', undefined, 'info');
    },
    [syncRemove, pushToast]
  );

  return (
    <SchoolContext.Provider
      value={{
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
        addStudyMaterial,
        deleteStudyMaterial,
        addBusRoute,
        deleteBusRoute,
        addBehaviorRecord,
        addAnnouncement,
        upsertExamSchedule,
        deleteExamSchedule,
        sendDirectMessage,
        addPayrollRecord,
        togglePayrollStatus,
        deletePayrollRecord,
        recordPayment,
        updateSchoolMeta,
        classNames,
        subjectNames,
        getSectionsForClass,
        getSubjectsForClass,
        upsertSchoolClass,
        deleteSchoolClass,
        upsertTeacher,
        deleteTeacher,
      }}
    >
      {children}
    </SchoolContext.Provider>
  );
};

export function useSchool(): SchoolContextValue {
  const ctx = useContext(SchoolContext);
  if (!ctx) throw new Error('useSchool must be used inside SchoolProvider');
  return ctx;
}
