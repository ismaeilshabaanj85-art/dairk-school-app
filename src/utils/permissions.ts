import {
  AttendanceRecord,
  BehaviorRecord,
  GradeRecord,
  HomeworkItem,
  ModuleKey,
  ModulePermissions,
  PaymentRecord,
  PermissionState,
  SchoolNotification,
  StudentRecord,
  TimetableSlot,
  UserAccount,
  UserRole,
} from '../types/school';

export function buildDefaultPermissions(role: UserRole): ModulePermissions {
  if (role === 'principal') {
    return {
      dashboard: 'enabled',
      users: 'enabled',
      students_qr: 'enabled',
      gate_scanner: 'enabled',
      grades: 'enabled',
      report_card: 'enabled',
      timetable: 'enabled',
      homework: 'enabled',
      behavior: 'enabled',
      bus_routes: 'enabled',
      announcements: 'enabled',
      accounting: 'enabled',
      notifications: 'enabled',
    };
  }
  if (role === 'supervisor') {
    return {
      dashboard: 'enabled',
      users: 'locked',
      students_qr: 'enabled',
      gate_scanner: 'enabled',
      grades: 'enabled',
      report_card: 'readonly',
      timetable: 'enabled',
      homework: 'readonly',
      behavior: 'enabled',
      bus_routes: 'enabled',
      announcements: 'enabled',
      accounting: 'locked',
      notifications: 'enabled',
    };
  }
  if (role === 'teacher') {
    return {
      dashboard: 'enabled',
      users: 'locked',
      students_qr: 'readonly',
      gate_scanner: 'locked',
      grades: 'enabled',
      report_card: 'readonly',
      timetable: 'readonly',
      homework: 'enabled',
      behavior: 'enabled',
      bus_routes: 'readonly',
      announcements: 'readonly',
      accounting: 'locked',
      notifications: 'enabled',
    };
  }
  // student / parent strictly isolated
  return {
    dashboard: 'enabled',
    users: 'locked',
    students_qr: 'readonly',
    gate_scanner: 'locked',
    grades: 'readonly',
    report_card: 'readonly',
    timetable: 'readonly',
    homework: 'readonly',
    behavior: 'readonly',
    bus_routes: 'readonly',
    announcements: 'readonly',
    accounting: 'locked',
    notifications: 'enabled',
  };
}

export function getPermission(user: UserAccount | null, module: ModuleKey): PermissionState {
  if (!user || !user.active) return 'locked';
  if (user.role === 'principal') return 'enabled';
  return user.permissions?.[module] ?? 'locked';
}

export function canAccess(user: UserAccount | null, module: ModuleKey): boolean {
  return getPermission(user, module) !== 'locked';
}

export function canWrite(user: UserAccount | null, module: ModuleKey): boolean {
  return getPermission(user, module) === 'enabled';
}

/**
 * Strict data isolation filters per account role
 */
export function filterStudentsForUser(user: UserAccount, students: StudentRecord[]): StudentRecord[] {
  if (user.role === 'principal' || user.role === 'supervisor') {
    return students;
  }
  if (user.role === 'teacher') {
    const allowed = new Set(user.assignedClasses ?? []);
    if (allowed.size === 0) return [];
    return students.filter((s) => allowed.has(s.className));
  }
  // student / parent ONLY sees their exact studentId
  return students.filter((s) => s.id === user.studentId);
}

export function filterGradesForUser(user: UserAccount, grades: GradeRecord[]): GradeRecord[] {
  if (user.role === 'principal' || user.role === 'supervisor') {
    return grades;
  }
  if (user.role === 'teacher') {
    const classes = new Set(user.assignedClasses ?? []);
    const subjects = new Set(user.assignedSubjects ?? []);
    return grades.filter(
      (g) => (classes.size === 0 || classes.has(g.className)) && (subjects.size === 0 || subjects.has(g.subject))
    );
  }
  return grades.filter((g) => g.studentId === user.studentId);
}

export function filterAttendanceForUser(user: UserAccount, records: AttendanceRecord[]): AttendanceRecord[] {
  if (user.role === 'principal' || user.role === 'supervisor') {
    return records;
  }
  if (user.role === 'teacher') {
    const classes = new Set(user.assignedClasses ?? []);
    return records.filter((r) => classes.has(r.className));
  }
  return records.filter((r) => r.studentId === user.studentId);
}

export function filterBehaviorForUser(user: UserAccount, records: BehaviorRecord[]): BehaviorRecord[] {
  if (user.role === 'principal' || user.role === 'supervisor') {
    return records;
  }
  if (user.role === 'teacher') {
    const classes = new Set(user.assignedClasses ?? []);
    return records.filter((r) => classes.has(r.className));
  }
  return records.filter((r) => r.studentId === user.studentId);
}

export function filterTimetableForUser(
  user: UserAccount,
  slots: TimetableSlot[],
  students: StudentRecord[]
): TimetableSlot[] {
  if (user.role === 'principal' || user.role === 'supervisor') return slots;
  if (user.role === 'teacher') {
    const classes = new Set(user.assignedClasses ?? []);
    const subjects = new Set(user.assignedSubjects ?? []);
    return slots.filter((s) => classes.has(s.className) || subjects.has(s.subject));
  }
  const ownStudent = students.find((s) => s.id === user.studentId);
  return ownStudent ? slots.filter((s) => s.className === ownStudent.className) : [];
}

export function filterHomeworkForUser(
  user: UserAccount,
  items: HomeworkItem[],
  students: StudentRecord[]
): HomeworkItem[] {
  if (user.role === 'principal' || user.role === 'supervisor') return items;
  if (user.role === 'teacher') {
    const classes = new Set(user.assignedClasses ?? []);
    const subjects = new Set(user.assignedSubjects ?? []);
    return items.filter((h) => classes.has(h.className) && (subjects.size === 0 || subjects.has(h.subject)));
  }
  const ownStudent = students.find((s) => s.id === user.studentId);
  return ownStudent ? items.filter((h) => h.className === ownStudent.className) : [];
}

export function filterPaymentsForUser(user: UserAccount, payments: PaymentRecord[]): PaymentRecord[] {
  if (getPermission(user, 'accounting') === 'locked') return [];
  if (user.role === 'student') return payments.filter((p) => p.studentId === user.studentId);
  return payments;
}

export function filterNotificationsForUser(
  user: UserAccount,
  notifications: SchoolNotification[]
): SchoolNotification[] {
  return notifications.filter((n) => {
    if (n.recipientUserId && n.recipientUserId === user.id) return true;
    if (n.recipientStudentId) {
      if (user.role === 'student') return n.recipientStudentId === user.studentId;
      return user.role === 'principal';
    }
    if (n.recipientRole === 'all') return true;
    if (n.recipientRole === user.role) return true;
    if (user.role === 'principal' && !n.recipientStudentId) return true;
    return false;
  });
}
