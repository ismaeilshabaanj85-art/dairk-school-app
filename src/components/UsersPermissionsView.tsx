import React, { useMemo, useState } from 'react';
import {
  UserPlus,
  ChevronDown,
  ChevronUp,
  Shield,
  Check,
  Eye,
  Lock,
  Trash2,
  Edit3,
  Save,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import {
  MODULE_LIST,
  ModuleKey,
  ModulePermissions,
  PERMISSION_LABELS,
  PermissionState,
  ROLE_LABELS,
  UserAccount,
  UserRole,
} from '../types/school';
import { buildDefaultPermissions } from '../utils/permissions';
import { SCHOOL_CLASSES, SCHOOL_SUBJECTS } from '../data/seedData';
import { getTodayIso } from '../utils/arabicMatch';
import { Avatar } from './common/Avatar';

const GROUPS = Array.from(new Set(MODULE_LIST.map((m) => m.group)));

export const UsersPermissionsView: React.FC = () => {
  const { db, currentUser, upsertUser, deleteUser, pushToast } = useSchool();
  const users = useMemo(() => Object.values(db.users), [db.users]);
  const students = useMemo(() => Object.values(db.students), [db.students]);

  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'إدارة النظام': true,
    'شؤون الطلاب والحضور': true,
    'الأكاديميات والدرجات': false,
    'المالية والتواصل': false,
  });

  // Form state for create/edit
  const [form, setForm] = useState<{
    id: string;
    username: string;
    password: string;
    fullName: string;
    role: UserRole;
    title: string;
    phone: string;
    active: boolean;
    assignedClasses: string[];
    assignedSubjects: string[];
    studentId: string;
    permissions: ModulePermissions;
  }>(() => ({
    id: '',
    username: '',
    password: '123',
    fullName: '',
    role: 'supervisor',
    title: 'موجّه تربوي',
    phone: '',
    active: true,
    assignedClasses: [],
    assignedSubjects: [],
    studentId: students[0]?.id ?? '',
    permissions: buildDefaultPermissions('supervisor'),
  }));

  if (!currentUser || currentUser.role !== 'principal') {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
        <Lock className="w-8 h-8 mx-auto text-slate-400 mb-3" />
        <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
          قسم مخصّص للمدير العام فقط
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          يُدار إنشاء الحسابات والصلاحيات التفصيلية حصراً من قِبل المدير العام لضمان العزل الكامل.
        </p>
      </div>
    );
  }

  const startNewUser = (role: UserRole = 'supervisor') => {
    setSelectedUserId(null);
    setForm({
      id: '',
      username: '',
      password: '123',
      fullName: '',
      role,
      title: ROLE_LABELS[role],
      phone: '',
      active: true,
      assignedClasses: role === 'teacher' ? [SCHOOL_CLASSES[0]] : [],
      assignedSubjects: role === 'teacher' ? [SCHOOL_SUBJECTS[0]] : [],
      studentId: role === 'student' ? students[0]?.id ?? '' : '',
      permissions: buildDefaultPermissions(role),
    });
  };

  const editUser = (user: UserAccount) => {
    setSelectedUserId(user.id);
    setForm({
      id: user.id,
      username: user.username,
      password: user.password,
      fullName: user.fullName,
      role: user.role,
      title: user.title,
      phone: user.phone ?? '',
      active: user.active,
      assignedClasses: user.assignedClasses ?? [],
      assignedSubjects: user.assignedSubjects ?? [],
      studentId: user.studentId ?? students[0]?.id ?? '',
      permissions: { ...buildDefaultPermissions(user.role), ...user.permissions },
    });
  };

  const handleRoleChange = (role: UserRole) => {
    setForm((prev) => ({
      ...prev,
      role,
      title: prev.id ? prev.title : ROLE_LABELS[role],
      permissions: buildDefaultPermissions(role),
    }));
  };

  const setModulePermission = (modKey: ModuleKey, state: PermissionState) => {
    setForm((prev) => ({
      ...prev,
      permissions: {
        ...prev.permissions,
        [modKey]: state,
      },
    }));
  };

  const toggleClass = (cls: string) => {
    setForm((prev) => ({
      ...prev,
      assignedClasses: prev.assignedClasses.includes(cls)
        ? prev.assignedClasses.filter((c) => c !== cls)
        : [...prev.assignedClasses, cls],
    }));
  };

  const toggleSubject = (sub: string) => {
    setForm((prev) => ({
      ...prev,
      assignedSubjects: prev.assignedSubjects.includes(sub)
        ? prev.assignedSubjects.filter((s) => s !== sub)
        : [...prev.assignedSubjects, sub],
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim() || !form.username.trim() || !form.password.trim()) {
      pushToast('بيانات ناقصة', 'يرجى إدخال الاسم الكامل واسم المستخدم وكلمة المرور.', 'warning');
      return;
    }

    const id = form.id || `u-${Date.now()}`;
    const userPayload: UserAccount = {
      id,
      username: form.username.trim(),
      password: form.password.trim(),
      fullName: form.fullName.trim(),
      role: form.role,
      title: form.title.trim() || ROLE_LABELS[form.role],
      phone: form.phone.trim(),
      active: form.active,
      permissions: form.role === 'principal' ? buildDefaultPermissions('principal') : form.permissions,
      assignedClasses: form.role === 'teacher' ? form.assignedClasses : undefined,
      assignedSubjects: form.role === 'teacher' ? form.assignedSubjects : undefined,
      studentId: form.role === 'student' ? form.studentId : undefined,
      createdAt: form.id ? db.users[form.id]?.createdAt ?? getTodayIso() : getTodayIso(),
    };

    await upsertUser(userPayload);
    setSelectedUserId(id);
    setForm((prev) => ({ ...prev, id }));
  };

  const filteredUsers = users.filter((u) => roleFilter === 'all' || u.role === roleFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            إدارة الحسابات والصلاحيات التفصيلية
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            أنشئ حسابات الموجّهين والمدرّسين والطلاب مع تحكم كامل بكل قسم (مفعّل / مشاهدة فقط / مقفل).
          </p>
        </div>
        <button
          type="button"
          onClick={() => startNewUser('supervisor')}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          <span>حساب جديد</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Users Directory */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap gap-1.5">
            {(['all', 'principal', 'supervisor', 'teacher', 'student'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRoleFilter(r)}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  roleFilter === r
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {r === 'all' ? `الكل (${users.length})` : ROLE_LABELS[r]}
              </button>
            ))}
          </div>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[620px] overflow-y-auto">
            {filteredUsers.map((user) => {
              const selected = selectedUserId === user.id;
              return (
                <div
                  key={user.id}
                  className={`p-4 flex items-center gap-3 transition-colors ${
                    selected
                      ? 'bg-blue-50/70 dark:bg-blue-950/25'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <Avatar
                    name={user.fullName}
                    src={user.avatarUrl}
                    size="md"
                    tone={user.role === 'principal' ? 'gold' : user.role === 'supervisor' ? 'emerald' : 'blue'}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {user.fullName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {ROLE_LABELS[user.role]} · <span className="font-mono">{user.username}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => editUser(user)}
                      aria-label={`تعديل صلاحيات ${user.fullName}`}
                      className="p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-700 cursor-pointer"
                    >
                      <Edit3 className="w-4 h-4" />
                    </button>
                    {user.role !== 'principal' && (
                      <button
                        type="button"
                        onClick={() => deleteUser(user.id)}
                        aria-label={`حذف ${user.fullName}`}
                        className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* User Creator & Granular 3-State Permissions Matrix */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6"
        >
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
            <div className="flex items-center gap-2.5">
              <Shield className="w-5 h-5 text-blue-700 dark:text-blue-400" />
              <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
                {form.id ? `تعديل حساب: ${form.fullName}` : 'إنشاء حساب جديد وتخصيص الصلاحيات'}
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="usr-fullname" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                الاسم الكامل
              </label>
              <input
                id="usr-fullname"
                type="text"
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="مثال: أ. مازن عبد الله"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
            </div>

            <div>
              <label htmlFor="usr-role" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                نوع الحساب / الدور
              </label>
              <select
                id="usr-role"
                value={form.role}
                onChange={(e) => handleRoleChange(e.target.value as UserRole)}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              >
                <option value="supervisor">الموجّه التربوي</option>
                <option value="teacher">المدرّس</option>
                <option value="student">الطالب وولي الأمر</option>
                <option value="principal">المدير العام</option>
              </select>
            </div>

            <div>
              <label htmlFor="usr-username" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                اسم المستخدم (للدخول)
              </label>
              <input
                id="usr-username"
                type="text"
                dir="ltr"
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
                placeholder="mazen.sup"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-right font-mono focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
            </div>

            <div>
              <label htmlFor="usr-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                كلمة المرور
              </label>
              <input
                id="usr-password"
                type="text"
                dir="ltr"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-right font-mono focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
            </div>

            <div>
              <label htmlFor="usr-title" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                المسمى الوظيفي
              </label>
              <input
                id="usr-title"
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
            </div>

            <div>
              <label htmlFor="usr-phone" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                رقم الهاتف
              </label>
              <input
                id="usr-phone"
                type="text"
                dir="ltr"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="0944000000"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-right font-mono focus:outline-none focus:ring-2 focus:ring-blue-600/30"
              />
            </div>
          </div>

          {/* Strict Isolation Scope per Role */}
          {form.role === 'teacher' && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
              <p className="text-xs font-bold text-slate-900 dark:text-white">
                نطاق العزل للمدرّس (الصفوف والمواد المسموح له بالوصول إليها فقط)
              </p>
              <div>
                <p className="text-xs text-slate-500 mb-2">الصفوف المخصّصة:</p>
                <div className="flex flex-wrap gap-2">
                  {SCHOOL_CLASSES.map((cls) => {
                    const active = form.assignedClasses.includes(cls);
                    return (
                      <button
                        key={cls}
                        type="button"
                        onClick={() => toggleClass(cls)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'border-blue-600 bg-blue-700 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {cls}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-2">المواد المخصّصة:</p>
                <div className="flex flex-wrap gap-2">
                  {SCHOOL_SUBJECTS.map((sub) => {
                    const active = form.assignedSubjects.includes(sub);
                    return (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => toggleSubject(sub)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                          active
                            ? 'border-emerald-600 bg-emerald-700 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {sub}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {form.role === 'student' && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800">
              <label htmlFor="usr-student-lock" className="block text-xs font-bold text-slate-900 dark:text-white mb-2">
                ربط وعزل الحساب بسجل طالب محدد (studentId Lock)
              </label>
              <select
                id="usr-student-lock"
                value={form.studentId}
                onChange={(e) => setForm({ ...form, studentId: e.target.value })}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} — {s.className} (#{s.code})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Collapsible 3-State Granular Permission Groups */}
          {form.role !== 'principal' && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              <p className="text-xs font-bold text-slate-900 dark:text-white mb-2">
                مصفوفة الصلاحيات التفصيلية لكل وحدة (قابلة للطي)
              </p>

              {GROUPS.map((group) => {
                const isOpen = !!openGroups[group];
                const items = MODULE_LIST.filter((m) => m.group === group);
                return (
                  <div
                    key={group}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenGroups((p) => ({ ...p, [group]: !p[group] }))}
                      aria-expanded={isOpen}
                      className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-950/60 flex items-center justify-between text-sm font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <span>{group}</span>
                      {isOpen ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
                    </button>

                    {isOpen && (
                      <div className="divide-y divide-slate-100 dark:divide-slate-800">
                        {items.map((mod) => {
                          const current = form.permissions[mod.key] ?? 'locked';
                          return (
                            <div
                              key={mod.key}
                              className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{mod.label}</p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400">{mod.description}</p>
                              </div>

                              <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 shrink-0">
                                {(['enabled', 'readonly', 'locked'] as PermissionState[]).map((state) => {
                                  const active = current === state;
                                  const Icon = state === 'enabled' ? Check : state === 'readonly' ? Eye : Lock;
                                  return (
                                    <button
                                      key={state}
                                      type="button"
                                      onClick={() => setModulePermission(mod.key, state)}
                                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                                        active
                                          ? state === 'enabled'
                                            ? 'bg-emerald-700 text-white'
                                            : state === 'readonly'
                                              ? 'bg-amber-600 text-white'
                                              : 'bg-slate-700 text-white dark:bg-slate-950'
                                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                                      }`}
                                    >
                                      <Icon className="w-3 h-3" />
                                      <span>{PERMISSION_LABELS[state]}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>حفظ الحساب والصلاحيات</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
