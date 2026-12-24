export type UserRole = 'principal' | 'supervisor' | 'teacher' | 'student';

/**
 * 3-state granular permission per module controlled by the Principal:
 * - enabled: full read & write access
 * - readonly: view only, mutations blocked
 * - locked: completely hidden & inaccessible
 */
export type PermissionState = 'enabled' | 'readonly' | 'locked';

export type ModuleKey =
  | 'dashboard'
  | 'users'
  | 'students_qr'
  | 'gate_scanner'
  | 'grades'
  | 'report_card'
  | 'timetable'
  | 'homework'
  | 'behavior'
  | 'announcements'
  | 'accounting'
  | 'notifications';

export type ModulePermissions = Record<ModuleKey, PermissionState>;

export interface ModuleMeta {
  key: ModuleKey;
  label: string;
  description: string;
  group: 'إدارة النظام' | 'شؤون الطلاب والحضور' | 'الأكاديميات والدرجات' | 'المالية والتواصل';
}

export const MODULE_LIST: ModuleMeta[] = [
  { key: 'dashboard', label: 'لوحة التحكم الرئيسية', description: 'ملخص الأداء والإحصاءات اليومية', group: 'إدارة النظام' },
  { key: 'users', label: 'المستخدمون والصلاحيات', description: 'إنشاء الحسابات وتحديد الصلاحيات التفصيلية', group: 'إدارة النظام' },
  { key: 'students_qr', label: 'الطلاب وبطاقات QR', description: 'سجل الطلاب وتوليد وطباعة البطاقات الذكية', group: 'شؤون الطلاب والحضور' },
  { key: 'gate_scanner', label: 'ماسح الحضور (QR)', description: 'مسح بطاقات البوابة وتنبيهات الواتساب الفورية', group: 'شؤون الطلاب والحضور' },
  { key: 'behavior', label: 'السلوك ونقاط التميز', description: 'توثيق نقاط التميز والملاحظات السلوكية', group: 'شؤون الطلاب والحضور' },
  { key: 'grades', label: 'رصد ورفع العلامات', description: 'الإدخال اليدوي واستيراد ملفات إكسل الذكي', group: 'الأكاديميات والدرجات' },
  { key: 'report_card', label: 'الجلاء المدرسي الرسمي', description: 'كشف العلامات والترتيب القابل للطباعة A4', group: 'الأكاديميات والدرجات' },
  { key: 'timetable', label: 'البرنامج الأسبوعي', description: 'جدول الحصص الأسبوعي حسب الصف والشعبة', group: 'الأكاديميات والدرجات' },
  { key: 'homework', label: 'الواجبات المنزلية', description: 'إدارة ومتابعة الواجبات والمهام اليومية', group: 'الأكاديميات والدرجات' },
  { key: 'announcements', label: 'لوحة الإعلانات', description: 'التعاميم والإعلانات الرسمية للمدرسة', group: 'المالية والتواصل' },
  { key: 'accounting', label: 'الأقساط والمحاسبة', description: 'رسوم الطلاب وإيصالات الدفع بعملتين SYP / USD', group: 'المالية والتواصل' },
  { key: 'notifications', label: 'مركز الإشعارات', description: 'تنبيهات الحضور والعلامات الفورية', group: 'المالية والتواصل' },
];

export const ROLE_LABELS: Record<UserRole, string> = {
  principal: 'المدير العام',
  supervisor: 'الموجّه التربوي',
  teacher: 'المدرّس',
  student: 'الطالب وولي الأمر',
};

export const PERMISSION_LABELS: Record<PermissionState, string> = {
  enabled: 'مفعّل',
  readonly: 'مشاهدة فقط',
  locked: 'مقفل',
};

export interface UserAccount {
  id: string;
  username: string;
  password: string;
  fullName: string;
  role: UserRole;
  title: string;
  phone?: string;
  avatarUrl?: string;
  active: boolean;
  permissions: ModulePermissions;
  /** Strict isolation for Teacher accounts */
  assignedClasses?: string[];
  assignedSubjects?: string[];
  /** Strict isolation for Student/Parent accounts */
  studentId?: string;
  createdAt: string;
}

export interface StudentRecord {
  id: string;
  code: string;
  fullName: string;
  className: string;
  section: string;
  gender: 'male' | 'female';
  parentName: string;
  parentPhone: string;
  academicYear: string;
  qrToken: string;
  avatarUrl?: string;
  tuitionTotalUsd: number;
  tuitionTotalSyp: number;
  excellencePoints: number;
  behaviorNotesCount: number;
  birthDate?: string;
}

export type AttendanceStatus = 'present' | 'late' | 'absent' | 'excused';

export interface AttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  status: AttendanceStatus;
  method: 'qr' | 'manual';
  recordedBy: string;
  note?: string;
  timestamp: number;
}

export type GradeType = 'oral' | 'quiz' | 'exam';

export interface GradeRecord {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  subject: string;
  term: 'الفصل الأول' | 'الفصل الثاني';
  type: GradeType;
  score: number;
  maxScore: number;
  date: string;
  recordedBy: string;
  timestamp: number;
}

export interface SchoolNotification {
  id: string;
  recipientStudentId?: string; // If set, ONLY that student/parent account sees it
  recipientUserId?: string; // Optional direct user target
  recipientRole?: UserRole | 'all';
  title: string;
  message: string;
  category: 'grade' | 'attendance' | 'behavior' | 'announcement' | 'accounting';
  createdAt: string;
  timestamp: number;
  readBy: string[];
}

export interface TimetableSlot {
  id: string;
  className: string;
  day: 'الأحد' | 'الإثنين' | 'الثلاثاء' | 'الأربعاء' | 'الخميس';
  period: number; // 1..6
  timeRange: string;
  subject: string;
  teacherName: string;
  room: string;
}

export interface HomeworkItem {
  id: string;
  className: string;
  subject: string;
  title: string;
  description: string;
  dueDate: string;
  teacherName: string;
  createdAt: string;
}

export interface BehaviorRecord {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  type: 'positive' | 'warning';
  points: number;
  reason: string;
  date: string;
  recordedBy: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  audience: 'الجميع' | 'الطلاب وأولياء الأمور' | 'الكادر التدريسي';
  priority: 'normal' | 'important';
  author: string;
  date: string;
  timestamp: number;
}

export type CurrencyCode = 'USD' | 'SYP';

export interface PaymentRecord {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  className: string;
  amount: number;
  currency: CurrencyCode;
  method: 'نقدي' | 'تحويل بنكي' | 'شام كاش';
  description: string;
  date: string;
  recordedBy: string;
  timestamp: number;
}

export interface SchoolDatabase {
  meta: {
    schoolName: string;
    academicYear: string;
    exchangeRateSypPerUsd: number;
    gateLateTime: string; // HH:mm
    principalName: string;
  };
  users: Record<string, UserAccount>;
  students: Record<string, StudentRecord>;
  attendance: Record<string, AttendanceRecord>;
  grades: Record<string, GradeRecord>;
  notifications: Record<string, SchoolNotification>;
  timetable: Record<string, TimetableSlot>;
  homework: Record<string, HomeworkItem>;
  behavior: Record<string, BehaviorRecord>;
  announcements: Record<string, AnnouncementItem>;
  payments: Record<string, PaymentRecord>;
}

export interface PendingSyncOp {
  id: string;
  path: string;
  value: unknown;
  method: 'set' | 'remove';
  timestamp: number;
}
