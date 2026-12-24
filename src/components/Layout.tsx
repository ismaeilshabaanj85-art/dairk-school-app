import React, { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  QrCode,
  ScanLine,
  FileSpreadsheet,
  CalendarClock,
  FileText,
  Building2,
  CalendarDays,
  BookOpenCheck,
  Library,
  Sparkles,
  Bus,
  Megaphone,
  MessageSquareText,
  Wallet,
  Bell,
  Moon,
  Sun,
  LogOut,
  Menu,
  X,
  PanelRightClose,
  PanelRightOpen,
  ChevronDown,
  Wifi,
  WifiOff,
  RefreshCw,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { ModuleKey, ROLE_LABELS } from '../types/school';
import { canAccess, filterNotificationsForUser } from '../utils/permissions';
import { Avatar } from './common/Avatar';
import { DeveloperBadge } from './common/DeveloperBadge';

interface NavItem {
  key: ModuleKey;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}

interface NavSection {
  id: string;
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    id: 'overview',
    title: 'لوحة القيادة',
    items: [
      { key: 'dashboard', label: 'لوحة القيادة الذكية', shortLabel: 'الرئيسية', icon: <LayoutDashboard className="w-[18px] h-[18px]" /> },
    ],
  },
  {
    id: 'students_qr',
    title: 'الطلاب والحضور الذكي',
    items: [
      { key: 'students_qr', label: 'الطلاب وبطاقات QR', shortLabel: 'البطاقات', icon: <QrCode className="w-[18px] h-[18px]" /> },
      { key: 'gate_scanner', label: 'ماسح الحضور والباركود', shortLabel: 'الماسح', icon: <ScanLine className="w-[18px] h-[18px]" /> },
    ],
  },
  {
    id: 'academics',
    title: 'الشؤون الأكاديمية والعلامات',
    items: [
      { key: 'classes_teachers', label: 'الصفوف والشعب والكادر', shortLabel: 'الصفوف', icon: <Building2 className="w-[18px] h-[18px]" /> },
      { key: 'grades', label: 'رصد ورفع العلامات', shortLabel: 'العلامات', icon: <FileSpreadsheet className="w-[18px] h-[18px]" /> },
      { key: 'exam_schedule', label: 'برنامج المذاكرات والامتحانات', shortLabel: 'الامتحانات', icon: <CalendarClock className="w-[18px] h-[18px]" /> },
      { key: 'report_card', label: 'الجلاء المدرسي الرسمي', shortLabel: 'الجلاء', icon: <FileText className="w-[18px] h-[18px]" /> },
      { key: 'timetable', label: 'البرنامج الأسبوعي', shortLabel: 'البرنامج', icon: <CalendarDays className="w-[18px] h-[18px]" /> },
      { key: 'homework', label: 'الواجبات المنزلية', shortLabel: 'الواجبات', icon: <BookOpenCheck className="w-[18px] h-[18px]" /> },
      { key: 'library', label: 'المكتبة والملفات التعليمية', shortLabel: 'المكتبة', icon: <Library className="w-[18px] h-[18px]" /> },
    ],
  },
  {
    id: 'campus_life',
    title: 'التواصل والسلوك والحافلات',
    items: [
      { key: 'behavior', label: 'السلوك ونقاط التميز', shortLabel: 'السلوك', icon: <Sparkles className="w-[18px] h-[18px]" /> },
      { key: 'bus_routes', label: 'إدارة الحافلات', shortLabel: 'الحافلات', icon: <Bus className="w-[18px] h-[18px]" /> },
      { key: 'announcements', label: 'لوحة الإعلانات', shortLabel: 'الإعلانات', icon: <Megaphone className="w-[18px] h-[18px]" /> },
      { key: 'messages', label: 'تواصل الإدارة وأولياء الأمور', shortLabel: 'الرسائل', icon: <MessageSquareText className="w-[18px] h-[18px]" /> },
      { key: 'notifications', label: 'مركز الإشعارات', shortLabel: 'الإشعارات', icon: <Bell className="w-[18px] h-[18px]" /> },
    ],
  },
  {
    id: 'finance',
    title: 'المالية والأقساط',
    items: [
      { key: 'accounting', label: 'الأقساط والرواتب والمحاسبة', shortLabel: 'المالية', icon: <Wallet className="w-[18px] h-[18px]" /> },
    ],
  },
  {
    id: 'access',
    title: 'الحسابات والصلاحيات',
    items: [
      { key: 'users', label: 'إدارة الحسابات والصلاحيات', shortLabel: 'الصلاحيات', icon: <Users className="w-[18px] h-[18px]" /> },
    ],
  },
];

const ALL_NAV_ITEMS: NavItem[] = NAV_SECTIONS.flatMap((s) => s.items);
const MOBILE_PRIORITY: ModuleKey[] = ['dashboard', 'gate_scanner', 'students_qr', 'exam_schedule', 'grades', 'messages'];

export const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    db,
    currentUser,
    activeModule,
    setActiveModule,
    theme,
    toggleTheme,
    syncStatus,
    pendingCount,
    logout,
    markNotificationRead,
  } = useSchool();

  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    overview: true,
    students_qr: true,
    academics: true,
    campus_life: true,
    finance: true,
    access: true,
  });

  // Always auto-expand the section containing the active module
  useEffect(() => {
    const parent = NAV_SECTIONS.find((s) => s.items.some((i) => i.key === activeModule));
    if (parent) {
      setOpenSections((prev) => (prev[parent.id] ? prev : { ...prev, [parent.id]: true }));
    }
  }, [activeModule]);

  const visibleSections = useMemo(() => {
    if (!currentUser) return [];
    return NAV_SECTIONS.map((section) => ({
      ...section,
      items: section.items.filter((item) => canAccess(currentUser, item.key)),
    })).filter((section) => section.items.length > 0);
  }, [currentUser]);

  const mobileBottomNav = useMemo(() => {
    if (!currentUser) return [];
    const prioritized = MOBILE_PRIORITY.map((key) => ALL_NAV_ITEMS.find((i) => i.key === key))
      .filter((i): i is NavItem => Boolean(i && canAccess(currentUser, i.key)));
    return prioritized.slice(0, 5);
  }, [currentUser]);

  const userNotifications = useMemo(() => {
    if (!currentUser) return [];
    return filterNotificationsForUser(currentUser, Object.values(db.notifications)).sort(
      (a, b) => b.timestamp - a.timestamp
    );
  }, [currentUser, db.notifications]);

  const unreadCount = useMemo(() => {
    if (!currentUser) return 0;
    return userNotifications.filter((n) => !(n.readBy ?? []).includes(currentUser.id)).length;
  }, [userNotifications, currentUser]);

  const currentNavMeta = ALL_NAV_ITEMS.find((n) => n.key === activeModule);

  const handleSelectNav = (key: ModuleKey) => {
    setActiveModule(key);
    setMobileDrawerOpen(false);
    setBellOpen(false);
  };

  const toggleSection = (id: string) => {
    setOpenSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  if (!currentUser) return null;

  const renderSectionedNav = (compact: boolean) => (
    <div className="space-y-3">
      {visibleSections.map((section) => {
        const isOpen = compact || openSections[section.id] !== false;
        const showHeader = !compact && section.id !== 'overview';
        return (
          <div key={section.id} className="space-y-1">
            {showHeader && (
              <button
                type="button"
                onClick={() => toggleSection(section.id)}
                className="w-full flex items-center justify-between px-3 py-1.5 text-[11px] font-extrabold text-slate-400 dark:text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 transition-colors cursor-pointer"
              >
                <span className="truncate">{section.title}</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
                    isOpen ? 'rotate-0' : 'rotate-90'
                  }`}
                />
              </button>
            )}

            {isOpen && (
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const isActive = activeModule === item.key;
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => handleSelectNav(item.key)}
                      title={compact ? item.label : undefined}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-[13px] font-bold transition-all cursor-pointer whitespace-nowrap ${
                        isActive
                          ? 'bg-blue-700 text-white dark:bg-blue-600 shadow-sm'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                      }`}
                    >
                      <span className="shrink-0 relative">
                        {item.icon}
                        {item.key === 'notifications' && unreadCount > 0 && compact && (
                          <span className="absolute -top-1.5 -left-1.5 min-w-[16px] h-4 px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black flex items-center justify-center">
                            {unreadCount}
                          </span>
                        )}
                      </span>
                      {!compact && <span className="truncate flex-1 text-right">{item.label}</span>}
                      {!compact && item.key === 'notifications' && unreadCount > 0 && (
                        <span
                          className={`min-w-[20px] h-5 px-1.5 rounded-full text-[11px] font-black tabular-nums flex items-center justify-center ${
                            isActive ? 'bg-white text-blue-700' : 'bg-amber-500 text-slate-950'
                          }`}
                        >
                          {unreadCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex">
      {/* Desktop Right-Hand RTL Collapsible 6-Section Sidebar */}
      <aside
        className={`no-print hidden lg:flex flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shrink-0 transition-[width] duration-200 sticky top-0 h-screen ${
          sidebarCollapsed ? 'w-[76px]' : 'w-[276px]'
        }`}
      >
        <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-blue-600 text-amber-400 dark:text-white flex items-center justify-center font-display font-black text-xs border border-amber-500/40 shrink-0">
              DS
            </div>
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <span className="block font-display font-black text-sm text-slate-900 dark:text-white truncate leading-tight">
                  {db.meta.schoolName}
                </span>
                <span className="block font-mono text-[9px] tracking-[0.18em] text-amber-700 dark:text-amber-400 truncate mt-0.5">
                  {db.meta.schoolNameEn}
                </span>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'توسيع القائمة الجانبية' : 'طي القائمة الجانبية'}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            {sidebarCollapsed ? <PanelRightOpen className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
          </button>
        </div>

        <nav aria-label="القائمة الرئيسية" className="flex-1 overflow-y-auto px-3 py-4">
          {renderSectionedNav(sidebarCollapsed)}
        </nav>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className={`flex items-center gap-2.5 ${sidebarCollapsed ? 'justify-center' : ''}`}>
            <Avatar
              name={currentUser.fullName}
              size="sm"
              tone={currentUser.role === 'principal' ? 'gold' : currentUser.role === 'supervisor' ? 'emerald' : 'blue'}
            />
            {!sidebarCollapsed && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-slate-900 dark:text-slate-100 truncate">
                  {currentUser.fullName}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {ROLE_LABELS[currentUser.role]}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={logout}
            title="تسجيل الخروج"
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 dark:hover:bg-rose-950/30 dark:hover:text-rose-300 dark:hover:border-rose-900/50 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!sidebarCollapsed && <span>تسجيل الخروج</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileDrawerOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] bg-white dark:bg-slate-900 h-full border-l border-slate-200 dark:border-slate-800 flex flex-col shadow-xl">
            <div className="safe-top-header border-b border-slate-200 dark:border-slate-800">
              <div className="min-h-[60px] px-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-slate-900 dark:bg-blue-600 text-amber-400 dark:text-white flex items-center justify-center font-display font-black text-xs border border-amber-500/40 shrink-0">
                    DS
                  </div>
                  <span className="font-display font-black text-sm truncate">{db.meta.schoolName}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="relative z-50 pointer-events-auto min-w-[44px] min-h-[44px] rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="px-4 pt-3">
              <DeveloperBadge compact />
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-3">
              {renderSectionedNav(false)}
            </nav>
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 safe-bottom-nav">
              <button
                type="button"
                onClick={logout}
                className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-bold text-rose-700 dark:text-rose-400 flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print safe-top-header sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur">
          <div className="min-h-[60px] px-3 sm:px-6 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                aria-label="فتح القائمة الجانبية"
                className="lg:hidden relative z-50 pointer-events-auto min-w-[44px] min-h-[44px] rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0"
              >
                <Menu className="w-5 h-5" />
              </button>

              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-display font-extrabold text-sm sm:text-lg text-slate-900 dark:text-white whitespace-nowrap truncate">
                  {currentNavMeta?.label ?? db.meta.schoolName}
                </span>
                <div className="hidden md:block shrink-0">
                  <DeveloperBadge />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative z-50">
              {/* 100% Offline-First Queue & Sync Indicator */}
              <div
                data-testid="sync-status-pill"
                className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2 sm:px-2.5 py-1.5 rounded-xl border shrink-0 whitespace-nowrap ${
                  syncStatus === 'connected'
                    ? 'border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/80 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-400'
                    : syncStatus === 'syncing'
                      ? 'border-blue-200 dark:border-blue-900/60 bg-blue-50/80 dark:bg-blue-950/35 text-blue-700 dark:text-blue-400'
                      : 'border-amber-200 dark:border-amber-900/60 bg-amber-50/80 dark:bg-amber-950/35 text-amber-800 dark:text-amber-300'
                }`}
                title={
                  syncStatus === 'connected'
                    ? 'متصل بالسحابة — المزامنة اللحظية نشطة'
                    : syncStatus === 'syncing'
                      ? 'جاري المزامنة مع السحابة...'
                      : pendingCount > 0
                        ? `وضع أوفلاين — ${pendingCount} عمليات محفوظة محلياً بانتظار المزامنة`
                        : 'وضع أوفلاين — محفوظ محلياً'
                }
              >
                {syncStatus === 'connected' ? (
                  <>
                    <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0" aria-hidden="true" />
                    <Wifi className="w-3.5 h-3.5 hidden sm:block shrink-0" />
                    <span className="sm:hidden">متصل</span>
                    <span className="hidden sm:inline">متصل بالسحابة</span>
                  </>
                ) : syncStatus === 'syncing' ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span>جاري المزامنة</span>
                  </>
                ) : (
                  <>
                    <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                    <WifiOff className="w-3.5 h-3.5 hidden sm:block shrink-0" />
                    <span className="sm:hidden tabular-nums">
                      {pendingCount > 0 ? `أوفلاين (${pendingCount})` : 'أوفلاين'}
                    </span>
                    <span className="hidden sm:inline tabular-nums">
                      {pendingCount > 0
                        ? `وضع أوفلاين — محفوظ محلياً (${pendingCount})`
                        : 'وضع أوفلاين — محفوظ محلياً'}
                    </span>
                  </>
                )}
              </div>

              <div className="relative z-50">
                <button
                  type="button"
                  onClick={() => setBellOpen((o) => !o)}
                  aria-label="الإشعارات"
                  className="relative z-50 pointer-events-auto min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center justify-center cursor-pointer"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -left-1 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black tabular-nums flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {bellOpen && (
                  <div className="absolute left-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xl z-50 overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                      <span className="text-sm font-bold text-slate-900 dark:text-white">أحدث الإشعارات</span>
                      <button
                        type="button"
                        onClick={() => handleSelectNav('notifications')}
                        className="text-xs font-bold text-blue-700 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        عرض الكل
                      </button>
                    </div>
                    <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                      {userNotifications.slice(0, 5).length === 0 ? (
                        <p className="p-4 text-xs text-slate-500 text-center">لا توجد إشعارات حالياً.</p>
                      ) : (
                        userNotifications.slice(0, 5).map((n) => {
                          const isRead = (n.readBy ?? []).includes(currentUser.id);
                          return (
                            <button
                              key={n.id}
                              type="button"
                              onClick={() => {
                                markNotificationRead(n.id);
                                setBellOpen(false);
                                setActiveModule('notifications');
                              }}
                              className={`w-full text-right p-3 hover:bg-slate-50 dark:hover:bg-slate-800/70 transition-colors cursor-pointer ${
                                !isRead ? 'bg-blue-50/50 dark:bg-blue-950/20' : ''
                              }`}
                            >
                              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">{n.title}</p>
                              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 line-clamp-2">
                                {n.message}
                              </p>
                              <p className="text-[10px] text-slate-400 mt-1 tabular-nums">{n.createdAt}</p>
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === 'dark' ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الداكن'}
                className="relative z-50 pointer-events-auto min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center justify-center cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-blue-700" />}
              </button>

              <button
                type="button"
                onClick={logout}
                aria-label="تسجيل الخروج"
                title="تسجيل الخروج"
                className="lg:hidden relative z-50 pointer-events-auto min-w-[44px] min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors flex items-center justify-center cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-8 max-w-[1440px] w-full mx-auto">
          {children}
        </main>

        <nav
          aria-label="التنقل السريع"
          className="no-print safe-bottom-nav lg:hidden fixed bottom-0 inset-x-0 z-30 min-h-[64px] border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur grid grid-cols-5"
        >
          {mobileBottomNav.map((item) => {
            const isActive = activeModule === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => handleSelectNav(item.key)}
                className={`min-h-[56px] flex flex-col items-center justify-center gap-1 text-[10px] font-bold transition-colors cursor-pointer ${
                  isActive ? 'text-blue-700 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {item.icon}
                <span className="truncate max-w-full px-1">{item.shortLabel}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
};
