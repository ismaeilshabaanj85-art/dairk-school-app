import React, { useMemo, useState } from 'react';
import { Bus, Plus, Trash2, Phone, Clock, MapPin } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { canWrite } from '../utils/permissions';

export const BusRoutesView: React.FC = () => {
  const { db, currentUser, addBusRoute, deleteBusRoute, pushToast } = useSchool();
  const [showAdd, setShowAdd] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [busCode, setBusCode] = useState('BUS-04');
  const [driverName, setDriverName] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [morningTime, setMorningTime] = useState('07:15');
  const [returnTime, setReturnTime] = useState('13:45');
  const [stopsText, setStopsText] = useState('');
  const [capacity, setCapacity] = useState(26);

  if (!currentUser) return null;
  const allowWrite = canWrite(currentUser, 'bus_routes');

  const routes = useMemo(() => Object.values(db.busRoutes ?? {}), [db.busRoutes]);
  const students = useMemo(() => Object.values(db.students), [db.students]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName.trim() || !driverName.trim()) {
      pushToast('بيانات ناقصة', 'يرجى إدخال اسم المسار واسم السائق.', 'warning');
      return;
    }
    const stops = stopsText
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);

    await addBusRoute({
      routeName: routeName.trim(),
      busCode: busCode.trim() || 'BUS',
      driverName: driverName.trim(),
      driverPhone: driverPhone.trim() || '0944000000',
      morningTime,
      returnTime,
      stops: stops.length > 0 ? stops : ['مدرسة ديرك الخاصة'],
      capacity: Number(capacity) || 26,
    });
    setRouteName('');
    setDriverName('');
    setDriverPhone('');
    setStopsText('');
    setShowAdd(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            إدارة الحافلات والمسارات المدرسية
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            متابعة خطوط النقل المدرسي، السائقين، أوقات الذهاب والإياب، ونقاط التوقف اليومية.
          </p>
        </div>

        {allowWrite && (
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>إضافة مسار جديد</span>
          </button>
        )}
      </div>

      {showAdd && allowWrite && (
        <form onSubmit={handleAdd} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <input type="text" value={routeName} onChange={(e) => setRouteName(e.target.value)} placeholder="اسم الخط (مثال: الحي الجنوبي)" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
            <input type="text" dir="ltr" value={busCode} onChange={(e) => setBusCode(e.target.value)} placeholder="BUS-04" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-right" />
            <input type="text" value={driverName} onChange={(e) => setDriverName(e.target.value)} placeholder="اسم السائق" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
            <input type="text" dir="ltr" value={driverPhone} onChange={(e) => setDriverPhone(e.target.value)} placeholder="رقم الهاتف" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono text-right" />
            <div>
              <label htmlFor="bus-am" className="block text-xs font-semibold mb-1">انطلاق الصباح</label>
              <input id="bus-am" type="time" value={morningTime} onChange={(e) => setMorningTime(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono" />
            </div>
            <div>
              <label htmlFor="bus-pm" className="block text-xs font-semibold mb-1">عودة المساء</label>
              <input id="bus-pm" type="time" value={returnTime} onChange={(e) => setReturnTime(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono" />
            </div>
            <div>
              <label htmlFor="bus-cap" className="block text-xs font-semibold mb-1">السعة</label>
              <input id="bus-cap" type="number" min={5} max={60} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums" />
            </div>
            <input type="text" value={stopsText} onChange={(e) => setStopsText(e.target.value)} placeholder="المحطات مفصولة بفاصلة" className="h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm self-end" />
          </div>
          <div className="flex justify-end">
            <button type="submit" className="px-5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold cursor-pointer">
              حفظ المسار
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {routes.map((route) => {
          const assignedCount = students.filter((s) => s.busRouteId === route.id).length;
          return (
            <article key={route.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span className="p-2 rounded-lg bg-amber-50 dark:bg-amber-950/35 text-amber-700 dark:text-amber-400">
                      <Bus className="w-5 h-5" />
                    </span>
                    <div>
                      <span dir="ltr" className="text-[11px] font-mono font-semibold text-blue-700 dark:text-blue-400 block text-right">
                        {route.busCode}
                      </span>
                      <h2 className="font-display font-bold text-base text-slate-900 dark:text-white leading-snug">
                        {route.routeName}
                      </h2>
                    </div>
                  </div>
                  {allowWrite && (
                    <button
                      type="button"
                      onClick={() => deleteBusRoute(route.id)}
                      aria-label={`حذف ${route.routeName}`}
                      className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <p className="font-medium text-slate-900 dark:text-slate-200">السائق: {route.driverName}</p>
                  <p className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    <span dir="ltr">{route.driverPhone}</span>
                  </p>
                  <p className="flex items-center gap-1.5 font-mono tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                    <span>ذهاب {route.morningTime} · عودة {route.returnTime}</span>
                  </p>
                </div>

                <div className="pt-2 space-y-1.5">
                  <p className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    نقاط التوقف:
                  </p>
                  <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                    {route.stops.join(' ← ')}
                  </p>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500 tabular-nums">
                <span>المسجّلون: {assignedCount} طالب</span>
                <span>السعة: {route.capacity} مقعد</span>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
