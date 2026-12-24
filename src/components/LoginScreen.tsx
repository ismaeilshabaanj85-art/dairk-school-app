import React, { useEffect, useState } from 'react';
import { Moon, Sun, ArrowLeft, Lock, ShieldAlert } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { DeveloperBadge } from './common/DeveloperBadge';
import { evaluateLoginLockout, loadAttemptMap } from '../utils/security';

export const LoginScreen: React.FC = () => {
  const { db, theme, toggleTheme, loginWithCredentials, syncStatus } = useSchool();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lockSeconds, setLockSeconds] = useState(0);

  // Sync live lockout countdown timer
  useEffect(() => {
    const check = () => {
      const state = evaluateLoginLockout(loadAttemptMap(), username);
      setLockSeconds(state.locked ? state.remainingSeconds : 0);
    };
    check();
    const id = setInterval(check, 1000);
    return () => clearInterval(id);
  }, [username]);

  const formatCountdown = (total: number) => {
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lockSeconds > 0 || submitting) return;
    setError('');
    if (!username.trim() || !password) {
      setError('يرجى إدخال اسم المستخدم وكلمة المرور.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await loginWithCredentials(username, password);
      if (!res.ok) {
        setError(res.error ?? 'تعذر تسجيل الدخول.');
        if (res.lockedSeconds) {
          setLockSeconds(res.lockedSeconds);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* Top Executive Header */}
      <header className="safe-top-header sticky top-0 z-40 w-full border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
        <div className="min-h-[60px] px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-slate-900 dark:bg-blue-600 text-white flex items-center justify-center font-display font-bold text-sm shrink-0 border border-amber-500/40">
              DS
            </div>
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
            className="relative z-50 pointer-events-auto min-w-[44px] min-h-[44px] inline-flex items-center justify-center gap-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-700" />}
            <span className="hidden sm:inline">{theme === 'dark' ? 'الوضع النهاري' : 'الوضع الداكن'}</span>
          </button>
        </div>
      </header>

      {/* Clean Minimalist Centered Executive Login */}
      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-[440px] rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 sm:p-10 shadow-sm space-y-8">
          {/* Geometric Typography Brand Block */}
          <div className="text-center space-y-3">
            <div className="mx-auto w-12 h-12 rounded-xl bg-slate-900 dark:bg-blue-600 text-amber-400 dark:text-white flex items-center justify-center font-display font-extrabold text-lg border border-amber-500/40 tracking-tight">
              DS
            </div>
            <div>
              <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white tracking-tight">
                {db.meta.schoolName}
              </h1>
              <p className="font-mono text-[11px] tracking-[0.22em] text-amber-700 dark:text-amber-400 mt-1">
                {db.meta.schoolNameEn}
              </p>
            </div>
            <div className="sm:hidden pt-1 flex justify-center">
              <DeveloperBadge compact />
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400 pt-1">
              بوابة الدخول الآمنة للإدارة والكادر التدريسي والطلاب
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                اسم المستخدم
              </label>
              <input
                id="login-username"
                type="text"
                dir="ltr"
                autoComplete="username"
                disabled={lockSeconds > 0}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="اسم المستخدم"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm text-right placeholder:text-right placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60"
              />
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                كلمة المرور
              </label>
              <input
                id="login-password"
                type="password"
                dir="ltr"
                autoComplete="current-password"
                disabled={lockSeconds > 0}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 text-sm text-right placeholder:text-right placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 disabled:opacity-60"
              />
            </div>

            {lockSeconds > 0 && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-lg border border-amber-300 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/35 px-3.5 py-3 text-xs font-medium text-amber-900 dark:text-amber-300"
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold">تم تفعيل الحماية ضد المحاولات المتكررة</p>
                  <p className="mt-0.5 tabular-nums">
                    يمكنك المحاولة مجدداً خلال{' '}
                    <span dir="ltr" className="font-mono font-bold inline-block">
                      {formatCountdown(lockSeconds)}
                    </span>
                  </p>
                </div>
              </div>
            )}

            {error && lockSeconds === 0 && (
              <div
                role="alert"
                className="flex items-center gap-2 rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:text-rose-300"
              >
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={lockSeconds > 0 || submitting}
              className="w-full h-11 rounded-lg bg-blue-700 hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500 disabled:opacity-50 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer mt-2"
            >
              <span>{submitting ? 'جاري التحقق الآمن...' : 'تسجيل الدخول'}</span>
              <ArrowLeft className="w-4 h-4" />
            </button>
          </form>

          <div className="pt-5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span>حماية مشفّرة SHA-256</span>
            <span className="inline-flex items-center gap-1.5">
              <span
                className={`w-2 h-2 rounded-full ${
                  syncStatus === 'connected'
                    ? 'bg-emerald-500'
                    : syncStatus === 'syncing'
                      ? 'bg-blue-500 animate-pulse'
                      : 'bg-amber-500'
                }`}
              />
              {syncStatus === 'connected'
                ? 'متصل بالسحابة'
                : syncStatus === 'syncing'
                  ? 'جاري المزامنة'
                  : 'وضع أوفلاين — محفوظ محلياً'}
            </span>
          </div>
        </div>
      </main>
    </div>
  );
};
