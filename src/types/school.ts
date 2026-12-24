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
  | 'classes_teachers'
  | 'students_qr'
  | 'gate_scanner'
  | 'grades'
  | 'exam_schedule'
  | 'report_card'
  | 'timetable'
  | 'homework'
  | 'library'
  | 'behavior'
  | 'bus_routes'
  | 'announcements'
  | 'messages'
  | 'notifications'
  | 'accounting'
  | 'users';

export type ModulePermissions = Record<ModuleKey, PermissionState>;

export interface ModuleMeta {
  key: ModuleKey;
  label: string;
  description: string;
  group:
    | 'لوحة القيادة'
    | 'الطلاب والحضور الذكي'
    | 'الشؤون الأكاديمية والعلامات'
    | 'التواصل والسلوك والحافلات'
    | 'المالية والأقساط'
    | 'الحسابات والصلاحيات';
}

export const MODULE_LIST: ModuleMeta[] = [
  { key: 'dashboard', label: 'لوحة القيادة الذكية', description: 'ملخص الأداء والمخططات ولوحة الشرف', group: 'لوحة القيادة' },
  { key: 'classes_teachers', label: 'الصفوف والشعب والكادر التدريسي', description: 'إنشاء الصفوف والشعب والمواد وإدارة المدرّسين بحرية كاملة', group: 'الشؤون الأكاديمية والعلامات' },
  { key: 'students_qr', label: 'الطلاب وبطاقات QR', description: 'سجل الطلاب وتوليد وطباعة البطاقات الذكية A4', group: 'الطلاب والحضور الذكي' },
  { key: 'gate_scanner', label: 'ماسح الحضور والباركود', description: 'مسح بطاقات البوابة وتنبيهات الواتساب الفورية', group: 'الطلاب والحضور الذكي' },
  { key: 'grades', label: 'رصد ورفع العلامات', description: 'الإدخال اليدوي واستيراد ملفات إكسل الذكي', group: 'الشؤون الأكاديمية والعلامات' },
  { key: 'exam_schedule', label: 'برنامج المذاكرات والامتحانات', description: 'جدولة ونشر الامتحانات وإرسال إشعارات تلقائية', group: 'الشؤون الأكاديمية والعلامات' },
  { key: 'report_card', label: 'الجلاء المدرسي الرسمي', description: 'كشف العلامات والترتيب القابل للطباعة A4', group: 'الشؤون الأكاديمية والعلامات' },
  { key: 'timetable', label: 'البرنامج الأسبوعي', description: 'جدول الحصص الأسبوعي حسب الصف والشعبة', group: 'الشؤون الأكاديمية والعلامات' },
  { key: 'homework', label: 'الواجبات المنزلية', description: 'نشر ومتابعة الوظائف اليومية للطلاب', group: 'الشؤون الأكاديمية والعلامات' },
  { key: 'library', label: 'المكتبة والملفات التعليمية', description: 'الملخصات وأوراق العمل والمراجع الرقمية', group: 'الشؤون الأكاديمية والعلامات' },
  { key: 'behavior', label: 'السلوك ونقاط التميز', description: 'توثيق نقاط التميز والملاحظات السلوكية', group: 'التواصل والسلوك والحافلات' },
  { key: 'bus_routes', label: 'إدارة الحافلات والمسارات', description: 'خطوط النقل المدرسي والسائقون والمحطات', group: 'التواصل والسلوك والحافلات' },
  { key: 'announcements', label: 'لوحة الإعلانات', description: 'التعاميم والإعلانات الرسمية للمدرسة', group: 'التواصل والسلوك والحافلات' },
  { key: 'messages', label: 'تواصل الإدارة وأولياء الأمور', description: 'مراسلات مباشرة معزولة لكل طالب وولي أمر', group: 'التواصل والسلوك والحافلات' },
  { key: 'notifications', label: 'مركز الإشعارات', description: 'تنبيهات الحضور والعلامات والامتحانات الفورية', group: 'التواصل والسلوك والحافلات' },
  { key: 'accounting', label: 'المالية والأقساط والرواتب', description: 'الأقساط بعملتين وإيصالات القبض والرواتب', group: 'المالية والأقساط' },
  { key: 'users', label: 'إدارة الحسابات والصلاحيات', description: 'إنشاء الحسابات وتحديد الصلاحيات التفصيلية', group: 'الحسابات والصلاحيات' },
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

export type ExamKind = 'مذاكرة' | 'امتحان فصلي' | 'شفهي';

export interface ExamScheduleItem {
  id: string;
  className: string;
  section: string;
  subject: string;
  kind: ExamKind;
  date: string; // YYYY-MM-DD
  day: string;
  timeRange: string;
  room: string;
  topics: string;
  publishedBy: string;
  timestamp: number;
}

export interface DirectMessage {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  body: string;
  createdAt: string;
  timestamp: number;
}

export interface PayrollRecord {
  id: string;
  staffName: string;
  roleTitle: string;
  month: string; // e.g. 2026-12
  amount: number;
  currency: CurrencyCode;
  status: 'paid' | 'pending';
  note?: string;
  paidAt?: string;
  timestamp: number;
}

export interface SchoolClassItem {
  id: string;
  name: string;
  sections: string[];
  capacity: number;
  room: string;
  subjects: string[];
  createdAt: string;
}

export interface TeacherRecord {
  id: string;
  fullName: string;
  specialty: string;
  phone: string;
  salary: number;
  salaryCurrency: CurrencyCode;
  assignedClasses: string[];
  assignedSections: string[];
  assignedSubjects: string[];
  linkedUserId?: string;
  createdAt: string;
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
  classes: Record<string, SchoolClassItem>;
  teachers: Record<string, TeacherRecord>;
  users: Record<string, UserAccount>;
  students: Record<string, StudentRecord>;
  attendance: Record<string, AttendanceRecord>;
  grades: Record<string, GradeRecord>;
  examSchedules: Record<string, ExamScheduleItem>;
  notifications: Record<string, SchoolNotification>;
  timetable: Record<string, TimetableSlot>;
  homework: Record<string, HomeworkItem>;
  studyMaterials: Record<string, StudyMaterial>;
  busRoutes: Record<string, BusRoute>;
  behavior: Record<string, BehaviorRecord>;
  announcements: Record<string, AnnouncementItem>;
  directMessages: Record<string, DirectMessage>;
  payments: Record<string, PaymentRecord>;
  payroll: Record<string, PayrollRecord>;
}

export interface PendingSyncOp {
  id: string;
  path: string;
  value: unknown;
  method: 'set' | 'remove';
  timestamp: number;
}
