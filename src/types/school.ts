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
  | 'bus_routes'
  | 'announcements'
  | 'accounting'
  | 'notifications';

export type ModulePermissions = Record<ModuleKey, PermissionState>;

export interface ModuleMeta {
  key: ModuleKey;
  label: string;
  description: string;
  group: 'إدارة النظام' | 'شؤون الطلاب والحضور' | 'الأكاديميات والدرجات' | 'الخدمات والمالية والتواصل';
}

export const MODULE_LIST: ModuleMeta[] = [
  { key: 'dashboard', label: 'لوحة القيادة الذكية', description: 'ملخص الأداء والمخططات التحليلية اليومية', group: 'إدارة النظام' },
  { key: 'users', label: 'إدارة الحسابات والصلاحيات', description: 'إنشاء الحسابات وتحديد الصلاحيات التفصيلية', group: 'إدارة النظام' },
  { key: 'students_qr', label: 'الطلاب وبطاقات QR', description: 'سجل الطلاب وتوليد وطباعة البطاقات الذكية', group: 'شؤون الطلاب والحضور' },
  { key: 'gate_scanner', label: 'ماسح الحضور والباركود', description: 'مسح بطاقات البوابة وتنبيهات الواتساب الفورية', group: 'شؤون الطلاب والحضور' },
  { key: 'behavior', label: 'السلوك ونقاط التميز', description: 'توثيق نقاط التميز والملاحظات السلوكية', group: 'شؤون الطلاب والحضور' },
  { key: 'grades', label: 'رصد ورفع العلامات', description: 'الإدخال اليدوي واستيراد ملفات إكسل الذكي', group: 'الأكاديميات والدرجات' },
  { key: 'report_card', label: 'الجلاء المدرسي الرسمي', description: 'كشف العلامات والترتيب القابل للطباعة A4', group: 'الأكاديميات والدرجات' },
  { key: 'timetable', label: 'البرنامج الأسبوعي', description: 'جدول الحصص الأسبوعي حسب الصف والشعبة', group: 'الأكاديميات والدرجات' },
  { key: 'homework', label: 'الواجبات والملفات', description: 'إدارة الواجبات المنزلية والمواد الدراسية', group: 'الأكاديميات والدرجات' },
  { key: 'bus_routes', label: 'إدارة الحافلات والمسارات', description: 'خطوط النقل المدرسي والسائقون والمحطات', group: 'الخدمات والمالية والتواصل' },
  { key: 'announcements', label: 'لوحة الإعلانات', description: 'التعاميم والإعلانات الرسمية للمدرسة', group: 'الخدمات والمالية والتواصل' },
  { key: 'accounting', label: 'الأقساط والمحاسبة', description: 'رسوم الطلاب وإيصالات الدفع بعملتين SYP / USD', group: 'الخدمات والمالية والتواصل' },
  { key: 'notifications', label: 'مركز الإشعارات', description: 'تنبيهات الحضور والعلامات الفورية', group: 'الخدمات والمالية والتواصل' },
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
  /** Cryptographic salted SHA-256 password hash (salt$hexDigest). Never plaintext. */
  passwordHash: string;
  fullName: string;
  role: UserRole;
  title: string;
  phone?: string;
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
  tuitionTotalUsd: number;
  tuitionTotalSyp: number;
  excellencePoints: number;
  behaviorNotesCount: number;
  birthDate?: string;
  busRouteId?: string;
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
  recipientStudentId?: string;
  recipientUserId?: string;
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
  period: number;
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
  attachmentLabel?: string;
  attachmentUrl?: string;
  createdAt: string;
}

export interface StudyMaterial {
  id: string;
  className: string;
  subject: string;
  title: string;
  kind: 'ملخص' | 'أوراق عمل' | 'مرجع';
  url: string;
  uploadedBy: string;
  createdAt: string;
}

export interface BusRoute {
  id: string;
  routeName: string;
  busCode: string;
  driverName: string;
  driverPhone: string;
  morningTime: string;
  returnTime: string;
  stops: string[];
  capacity: number;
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
    schoolNameEn: string;
    academicYear: string;
    exchangeRateSypPerUsd: number;
    gateLateTime: string;
    principalName: string;
  };
  users: Record<string, UserAccount>;
  students: Record<string, StudentRecord>;
  attendance: Record<string, AttendanceRecord>;
  grades: Record<string, GradeRecord>;
  notifications: Record<string, SchoolNotification>;
  timetable: Record<string, TimetableSlot>;
  homework: Record<string, HomeworkItem>;
  studyMaterials: Record<string, StudyMaterial>;
  busRoutes: Record<string, BusRoute>;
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
