import React, { useState } from 'react';
import { Moon, Sun, ShieldCheck, BookOpen, GraduationCap, ClipboardCheck, ArrowLeft, Lock } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { UserRole } from '../types/school';
import { DeveloperBadge } from './common/DeveloperBadge';
import campusHero from '../assets/images/login_campus_hero_1798112791108.jpg';
import schoolCrest from '../assets/images/school_crest_emblem_1798112792603.jpg';

const DEMO_ROLES: Array<{ role: UserRole; label: string; desc: string; icon: React.ReactNode }> = [
  { role: 'principal', label: 'المدير العام', desc: 'صلاحيات كاملة · إدارة الحسابات والمحاسبة', icon: <ShieldCheck className="w-4 h-4" /> },
  { role: 'supervisor', label: 'الموجّه التربوي', desc: 'ماسح QR · السلوك · رفع العلامات', icon: <ClipboardCheck className="w-4 h-4" /> },
  { role: 'teacher', label: 'المدرّس', desc: 'معزول لصفوفه ومواده فقط', icon: <BookOpen className="w-4 h-4" /> },
  { role: 'student', label: 'الطالب وولي الأمر', desc: 'معزول لسجل الطالب الواحد فقط', icon: <GraduationCap className="w-4 h-4" /> },
];

export const LoginScreen: React.FC = () => {
  const { db, theme, toggleTheme, loginWithCredentials, loginAsRoleDemo, syncStatus } = useSchool();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!username.trim() || !password.trim()) {
      setError('يرجى إدخال اسم المستخدم وكلمة المرور.');
      return;
    }
    const res = loginWithCredentials(username, password);
    if (!res.ok) {
      setError(res.error ?? 'تعذر تسجيل الدخول.');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Bar */}
      <header className="w-full border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src={schoolCrest}
            alt="شعار مدرسة ديرك الخاصة"
            className="w-9 h-9 rounded-lg object-cover border border-amber-500/30 shrink-0"
          />
          <span className="font-display font-bold text-base sm:text-lg text-slate-900 dark:text-white whitespace-nowrap truncate">
            {db.meta.schoolName}
          </span>
          <div className="hidden sm:block shrink-0">
            <DeveloperBadge />
          </div>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الداكن'}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-700" />}
          <span>{theme === 'dark' ? 'الوضع النهاري' : 'الوضع الداكن'}</span>
        </button>
      </header>

      {/* Main Split Content */}
      <main className="flex-1 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 items-stretch rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm">
          {/* Campus Visual Side */}
          <div className="lg:col-span-6 relative min-h-[240px] lg:min-h-[560px] bg-slate-900 overflow-hidden">
            <img
              src={campusHero}
              alt="حرم مدرسة ديرك الخاصة"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-blue-950/35" />

            <div className="relative h-full p-6 sm:p-10 flex flex-col justify-between text-white">
              <div className="flex items-center gap-3">
                <img
                  src={schoolCrest}
                  alt="شعار الأكاديمية"
                  className="w-12 h-12 rounded-xl object-cover border border-amber-400/50 shadow-md"
                />
                <div>
                  <p className="font-display font-bold text-lg leading-tight">{db.meta.schoolName}</p>
                  <p className="text-xs text-slate-300 mt-0.5 tabular-nums">العام الدراسي {db.meta.academicYear}</p>
                </div>
              </div>

              <div className="space-y-4">
                <h1 className="font-display font-bold text-2xl sm:text-3xl leading-snug text-balance">
                  منصة الإدارة المدرسية الذكية والربط الفوري مع أولياء الأمور
                </h1>
                <p className="text-sm text-slate-200 leading-relaxed max-w-md">
                  نظام متكامل يضم بطاقات الطلاب المزوّدة برمز QR، ماسح البوابة المباشر، استيراد العلامات الذكي من إكسل، والجلاء المدرسي الرسمي القابل للطباعة مع عمل كامل دون اتصال.
                </p>
                <div className="pt-2 flex flex-wrap items-center gap-3 text-xs text-slate-300">
                  <span>عزل شامل بين الحسابات</span>
                  <span aria-hidden="true">·</span>
                  <span>مزامنة لحظية Firebase</span>
                  <span aria-hidden="true">·</span>
                  <span>{syncStatus === 'connected' ? 'متصل بالسحابة' : 'جاهز للعمل المحلي'}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Login Form Side */}
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-between gap-8">
            <div>
              <div className="sm:hidden mb-4">
                <DeveloperBadge compact />
              </div>

              <div className="mb-6">
                <h2 className="font-display font-bold text-xl sm:text-2xl text-slate-900 dark:text-white">
                  تسجيل الدخول إلى النظام
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  أدخل بيانات حسابك المدرسي أو اختر أحد أدوار العرض السريع أدناه.
                </p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                <div>
                  <label htmlFor="login-username" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    اسم المستخدم
                  </label>
                  <input
                    id="login-username"
                    type="text"
                    dir="ltr"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="admin / supervisor / teacher / student"
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm text-right placeholder:text-right placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                  />
                </div>

                <div>
                  <label htmlFor="login-password" className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    كلمة المرور
                  </label>
                  <input
                    id="login-password"
                    type="password"
                    dir="ltr"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="كلمة المرور التجريبية: 123"
                    className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm text-right placeholder:text-right placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600"
                  />
                </div>

                {error && (
                  <div className="flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full h-11 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>دخول إلى المنصة</span>
                  <ArrowLeft className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* 1-Click Demo Role Switchers */}
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800">
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-400 mb-3">
                دخول سريع لتجربة العزل والصلاحيات حسب الدور (كلمة المرور: 123)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEMO_ROLES.map((item) => (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => loginAsRoleDemo(item.role)}
                    className="group text-right p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/60 hover:border-blue-600/50 hover:bg-blue-50/50 dark:hover:bg-blue-950/25 transition-colors cursor-pointer flex items-start gap-2.5"
                  >
                    <span className="mt-0.5 text-blue-700 dark:text-blue-400 shrink-0">{item.icon}</span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {item.label}
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {item.desc}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
