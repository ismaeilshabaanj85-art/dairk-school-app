import React, { useMemo, useState } from 'react';
import {
  Wallet,
  Printer,
  Plus,
  Lock,
  X,
  AlertCircle,
  MessageCircle,
  Banknote,
  CheckCircle2,
  Clock,
  Trash2,
  ArrowLeftRight,
  Save,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { CurrencyCode, PaymentRecord } from '../types/school';
import { canAccess, canWrite, computeOverdueTuitionBalances } from '../utils/permissions';
import { buildWhatsAppTuitionUrl, convertCurrency, formatCurrency, getTodayIso } from '../utils/arabicMatch';

type FinanceTab = 'tuition' | 'overdue' | 'payroll';

export const AccountingView: React.FC = () => {
  const {
    db,
    currentUser,
    recordPayment,
    addPayrollRecord,
    togglePayrollStatus,
    deletePayrollRecord,
    updateSchoolMeta,
    pushToast,
  } = useSchool();

  const [tab, setTab] = useState<FinanceTab>('tuition');

  const students = useMemo(() => Object.values(db.students), [db.students]);
  const payments = useMemo(
    () => Object.values(db.payments).sort((a, b) => b.timestamp - a.timestamp),
    [db.payments]
  );
  const payrollItems = useMemo(
    () => Object.values(db.payroll ?? {}).sort((a, b) => b.timestamp - a.timestamp),
    [db.payroll]
  );

  // Tuition payment form
  const [studentId, setStudentId] = useState(students[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [method, setMethod] = useState<PaymentRecord['method']>('نقدي');
  const [description, setDescription] = useState('دفعة قسط مدرسي');
  const [receipt, setReceipt] = useState<PaymentRecord | null>(null);

  // Staff payroll form
  const [staffName, setStaffName] = useState('');
  const [roleTitle, setRoleTitle] = useState('مدرّس');
  const [month, setMonth] = useState('2026-12');
  const [payAmount, setPayAmount] = useState('');
  const [payCurrency, setPayCurrency] = useState<CurrencyCode>('USD');
  const [payNote, setPayNote] = useState('');

  // Live exchange rate editor
  const [rateDraft, setRateDraft] = useState(String(db.meta.exchangeRateSypPerUsd));
  const [savingRate, setSavingRate] = useState(false);

  if (!currentUser || !canAccess(currentUser, 'accounting')) {
    return (
      <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
        <Lock className="w-8 h-8 mx-auto text-slate-400 mb-3" />
        <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
          قسم مالي محمي
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          الوصول إلى المالية والأقساط والرواتب مقتصر على المدير العام والحسابات المخوّلة صراحةً.
        </p>
      </div>
    );
  }

  const allowWrite = canWrite(currentUser, 'accounting');
  const liveRate = db.meta.exchangeRateSypPerUsd > 0 ? db.meta.exchangeRateSypPerUsd : 1;
  const today = getTodayIso();

  const totalUsd = payments.filter((p) => p.currency === 'USD').reduce((s, p) => s + p.amount, 0);
  const totalSyp = payments.filter((p) => p.currency === 'SYP').reduce((s, p) => s + p.amount, 0);
  const totalCollectedEquivalent = useMemo(() => {
    const usdEquiv = totalUsd + totalSyp / liveRate;
    return {
      usd: Math.round(usdEquiv * 100) / 100,
      syp: Math.round(usdEquiv * liveRate),
    };
  }, [totalUsd, totalSyp, liveRate]);

  const dailyCashbox = useMemo(() => {
    const todays = payments.filter((p) => p.date === today);
    const usd = todays.filter((p) => p.currency === 'USD').reduce((s, p) => s + p.amount, 0);
    const syp = todays.filter((p) => p.currency === 'SYP').reduce((s, p) => s + p.amount, 0);
    const equivUsd = usd + syp / liveRate;
    return {
      count: todays.length,
      usd: Math.round(equivUsd * 100) / 100,
      syp: Math.round(equivUsd * liveRate),
    };
  }, [payments, today, liveRate]);

  const expectedUsd = students.reduce((s, st) => s + st.tuitionTotalUsd, 0);
  const expectedSyp = Math.round(expectedUsd * liveRate);

  const overdueList = useMemo(
    () => computeOverdueTuitionBalances(students, payments, liveRate),
    [students, payments, liveRate]
  );

  const totalRemainingUsd = useMemo(
    () => Math.round(overdueList.reduce((s, e) => s + e.remainingUsd, 0) * 100) / 100,
    [overdueList]
  );
  const totalRemainingSyp = Math.round(totalRemainingUsd * liveRate);

  const parsedPaymentAmount = Number(amount);
  const livePreview = convertCurrency(
    Number.isFinite(parsedPaymentAmount) ? parsedPaymentAmount : 0,
    currency,
    liveRate
  );

  const handleSaveRate = async () => {
    const nextRate = Math.round(Number(rateDraft));
    if (!Number.isFinite(nextRate) || nextRate < 100) {
      pushToast('سعر صرف غير صالح', 'يرجى إدخال سعر صرف صحيح أكبر من 100 ليرة للدولار.', 'warning');
      return;
    }
    setSavingRate(true);
    try {
      await updateSchoolMeta({ exchangeRateSypPerUsd: nextRate });
      pushToast('تم تحديث سعر الصرف', `السعر الجديد: 1 USD = ${nextRate.toLocaleString('en-US')} SYP`, 'success');
    } finally {
      setSavingRate(false);
    }
  };

  const totalPayrollPendingUsd = payrollItems
    .filter((p) => p.status === 'pending' && p.currency === 'USD')
    .reduce((s, p) => s + p.amount, 0);

  const handleRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    const stu = students.find((s) => s.id === studentId);
    const numAmount = Number(amount);
    if (!stu || amount.trim() === '' || Number.isNaN(numAmount) || numAmount <= 0) {
      pushToast('بيانات غير مكتملة', 'يرجى تحديد الطالب والمبلغ الصحيح.', 'warning');
      return;
    }
    const created = await recordPayment({
      studentId: stu.id,
      studentName: stu.fullName,
      className: stu.className,
      amount: numAmount,
      currency,
      method,
      description: description.trim() || 'دفعة قسط مدرسي',
      date: getTodayIso(),
      recordedBy: currentUser.fullName,
    });
    setAmount('');
    setReceipt(created);
  };

  const handleAddPayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(payAmount);
    if (!staffName.trim() || Number.isNaN(num) || num <= 0) {
      pushToast('بيانات غير مكتملة', 'أدخل اسم الموظف وقيمة الراتب الصحيحة.', 'warning');
      return;
    }
    await addPayrollRecord({
      staffName: staffName.trim(),
      roleTitle: roleTitle.trim() || 'كادر مدرسي',
      month,
      amount: num,
      currency: payCurrency,
      status: 'pending',
      note: payNote.trim() || undefined,
    });
    setStaffName('');
    setPayAmount('');
    setPayNote('');
  };

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display font-extrabold text-2xl text-slate-900 dark:text-white">
            المالية والأقساط والرواتب (USD / SYP)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            تحصيل الأقساط، إصدار إيصالات القبض، تذكير المتأخرين، وإدارة رواتب الكادر — سعر الصرف:{' '}
            <span dir="ltr" className="font-mono font-bold text-slate-900 dark:text-white inline-block">
              1 USD = {db.meta.exchangeRateSypPerUsd.toLocaleString()} SYP
            </span>
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 shrink-0 self-start lg:self-auto flex-wrap">
          <button
            type="button"
            onClick={() => setTab('tuition')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              tab === 'tuition'
                ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>الأقساط والإيصالات</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('overdue')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              tab === 'overdue'
                ? 'bg-white dark:bg-slate-800 text-amber-700 dark:text-amber-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <AlertCircle className="w-3.5 h-3.5" />
            <span>المتأخرات ({overdueList.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('payroll')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap ${
              tab === 'payroll'
                ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Banknote className="w-3.5 h-3.5" />
            <span>رواتب الكادر ({payrollItems.length})</span>
          </button>
        </div>
      </div>

      {/* Live Exchange Rate Engine Bar */}
      <div className="no-print exec-card rounded-2xl border border-blue-200/80 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-950/20 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-blue-700 text-white flex items-center justify-center shrink-0">
            <ArrowLeftRight className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-extrabold text-slate-900 dark:text-white">
              محرّك الصرف الفوري المزدوج (USD ⇄ SYP)
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              السعر المعتمد حالياً:{' '}
              <span dir="ltr" className="font-mono font-bold text-blue-800 dark:text-blue-300 inline-block">
                1 USD = {liveRate.toLocaleString('en-US')} SYP
              </span>
            </p>
          </div>
        </div>

        {allowWrite && (
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <div dir="ltr" className="inline-flex items-center gap-2">
              <label htmlFor="live-exchange-rate" className="text-xs font-bold text-slate-700 dark:text-slate-300 font-mono">
                1 USD =
              </label>
              <input
                id="live-exchange-rate"
                type="number"
                dir="ltr"
                min={100}
                step={100}
                value={rateDraft}
                onChange={(e) => setRateDraft(e.target.value)}
                className="w-28 h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono font-bold tabular-nums text-left"
              />
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 font-mono">SYP</span>
            </div>
            <button
              type="button"
              disabled={savingRate}
              onClick={handleSaveRate}
              className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingRate ? 'حفظ...' : 'تحديث السعر'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Dual-Currency KPI Strip */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-semibold text-slate-500">صندوق اليوم ({dailyCashbox.count} حركات)</p>
          <p dir="ltr" className="font-display font-extrabold text-xl tabular-nums text-emerald-700 dark:text-emerald-400 mt-1 text-right">
            {formatCurrency(dailyCashbox.usd, 'USD')}
          </p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            ≈ {formatCurrency(dailyCashbox.syp, 'SYP')}
          </p>
        </div>
        <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-semibold text-slate-500">إجمالي المقبوضات المحصّلة</p>
          <p dir="ltr" className="font-display font-extrabold text-xl tabular-nums text-blue-700 dark:text-blue-400 mt-1 text-right">
            {formatCurrency(totalCollectedEquivalent.usd, 'USD')}
          </p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            ≈ {formatCurrency(totalCollectedEquivalent.syp, 'SYP')}
          </p>
        </div>
        <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-semibold text-slate-500">الرصيد المتبقي للتحصيل</p>
          <p dir="ltr" className="font-display font-extrabold text-xl tabular-nums text-amber-600 dark:text-amber-400 mt-1 text-right">
            {formatCurrency(totalRemainingUsd, 'USD')}
          </p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            ≈ {formatCurrency(totalRemainingSyp, 'SYP')} · من أصل{' '}
            <span dir="ltr" className="inline-block font-mono">{formatCurrency(expectedUsd, 'USD')}</span>
          </p>
        </div>
        <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs font-semibold text-slate-500">رواتب بانتظار الصرف (USD)</p>
          <p dir="ltr" className="font-display font-extrabold text-xl tabular-nums text-slate-900 dark:text-white mt-1 text-right">
            {formatCurrency(totalPayrollPendingUsd, 'USD')}
          </p>
          <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            إجمالي الأقساط: {formatCurrency(expectedSyp, 'SYP')}
          </p>
        </div>
      </div>

      {tab === 'tuition' && (
        <>
          {allowWrite && (
            <form onSubmit={handleRecord} className="no-print exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
                <Wallet className="w-4 h-4 text-emerald-600" />
                <span>تسجيل دفعة جديدة وإصدار إيصال قبض</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
                <div>
                  <label htmlFor="pay-stu" className="block text-xs font-bold mb-1">الطالب</label>
                  <select id="pay-stu" value={studentId} onChange={(e) => setStudentId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>{s.fullName} (#{s.code})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="pay-amt" className="block text-xs font-bold mb-1">المبلغ</label>
                  <input id="pay-amt" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="250" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums" />
                </div>
                <div>
                  <label htmlFor="pay-cur" className="block text-xs font-bold mb-1">العملة</label>
                  <select id="pay-cur" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                    <option value="USD">دولار أمريكي (USD)</option>
                    <option value="SYP">ليرة سورية (SYP)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="pay-met" className="block text-xs font-bold mb-1">طريقة الدفع</label>
                  <select id="pay-met" value={method} onChange={(e) => setMethod(e.target.value as PaymentRecord['method'])} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                    <option value="نقدي">نقدي</option>
                    <option value="تحويل بنكي">تحويل بنكي</option>
                    <option value="شام كاش">شام كاش</option>
                  </select>
                </div>
                <button type="submit" className="h-10 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer">
                  <Plus className="w-4 h-4" />
                  <span>إصدار الإيصال</span>
                </button>
              </div>
              {parsedPaymentAmount > 0 && (
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2 inline-flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-emerald-800 dark:text-emerald-300">
                    المقابل الفوري حسب سعر الصرف الحالي:
                  </span>
                  <span
                    dir={currency === 'USD' ? 'rtl' : 'ltr'}
                    className="font-mono font-extrabold text-emerald-900 dark:text-emerald-200 tabular-nums inline-block"
                  >
                    {currency === 'USD'
                      ? `≈ ${formatCurrency(livePreview.syp, 'SYP')}`
                      : `≈ ${formatCurrency(livePreview.usd, 'USD')}`}
                  </span>
                </div>
              )}
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="البيان / وصف الدفعة..."
                className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
              />
            </form>
          )}

          {receipt && (
            <div className="rounded-2xl border-2 border-amber-500/50 bg-white text-slate-900 p-6 space-y-4 shadow-sm print-shadow-none">
              <div className="flex items-start justify-between border-b border-slate-200 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-lg bg-slate-900 text-amber-400 flex items-center justify-center font-display font-black text-base border border-amber-500/50 shrink-0">
                    DS
                  </div>
                  <div>
                    <h3 className="font-display font-extrabold text-lg">{db.meta.schoolName}</h3>
                    <p className="text-xs font-bold text-amber-700">إيصال قبض رسمي — <span dir="ltr">{receipt.receiptNo}</span></p>
                  </div>
                </div>
                <div className="no-print flex items-center gap-2">
                  <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-bold cursor-pointer">
                    <Printer className="w-3.5 h-3.5" />
                    <span>طباعة</span>
                  </button>
                  <button type="button" onClick={() => setReceipt(null)} aria-label="إغلاق الإيصال" className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                <div>
                  <p className="text-xs text-slate-500">استلمنا من الطالب</p>
                  <p className="font-bold mt-0.5">{receipt.studentName}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">المبلغ المدفوع</p>
                  <p dir="ltr" className="font-mono font-bold text-emerald-700 text-base tabular-nums mt-0.5 text-right">
                    {formatCurrency(receipt.amount, receipt.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">طريقة الدفع</p>
                  <p className="font-bold mt-0.5">{receipt.method}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">التاريخ</p>
                  <p dir="ltr" className="font-mono tabular-nums mt-0.5 text-right">{receipt.date}</p>
                </div>
              </div>
              <p className="text-xs text-slate-600 pt-2 border-t border-slate-100">
                البيان: {receipt.description} · أمين الصندوق: {receipt.recordedBy}
              </p>
            </div>
          )}

          <div className="no-print exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs font-bold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-right px-5 py-3">رقم الإيصال</th>
                    <th className="text-right px-4 py-3">الطالب</th>
                    <th className="text-right px-4 py-3">المبلغ</th>
                    <th className="text-right px-4 py-3">الطريقة</th>
                    <th className="text-right px-4 py-3">التاريخ</th>
                    <th className="text-right px-5 py-3">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payments.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">{p.receiptNo}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white whitespace-nowrap">{p.studentName}</td>
                      <td className="px-4 py-3 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                        {formatCurrency(p.amount, p.currency)}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{p.method}</td>
                      <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">{p.date}</td>
                      <td className="px-5 py-3 whitespace-nowrap">
                        <button type="button" onClick={() => setReceipt(p)} className="text-xs font-bold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer">
                          <Printer className="w-3.5 h-3.5" />
                          <span>الإيصال</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {tab === 'overdue' && (
        <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600" />
              <span>كشف الأقساط المتبقية وتذكير أولياء الأمور</span>
            </h2>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">{overdueList.length} طلاب</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs font-bold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="text-right px-5 py-3">الطالب</th>
                  <th className="text-right px-4 py-3">القسط السنوي</th>
                  <th className="text-right px-4 py-3">المدفوع (ما يعادل USD)</th>
                  <th className="text-right px-4 py-3">المتبقي</th>
                  <th className="text-right px-5 py-3">تذكير واتساب</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {overdueList.map((entry) => {
                  const remainingSyp = Math.round(entry.remainingUsd * liveRate);
                  const waUrl = buildWhatsAppTuitionUrl({
                    parentPhone: entry.student.parentPhone,
                    studentName: entry.student.fullName,
                    remainingUsd: entry.remainingUsd,
                    remainingSyp,
                  });
                  return (
                    <tr key={entry.student.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="font-bold text-slate-900 dark:text-white">{entry.student.fullName}</p>
                        <p className="text-[11px] text-slate-500">{entry.student.className} · ولي الأمر: {entry.student.parentName}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums whitespace-nowrap">
                        <span dir="ltr" className="inline-block">{formatCurrency(entry.student.tuitionTotalUsd, 'USD')}</span>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400 tabular-nums whitespace-nowrap">
                        <span dir="ltr" className="inline-block">{formatCurrency(entry.paidUsdEquivalent, 'USD')}</span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p dir="ltr" className="font-mono text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums text-right">
                          {formatCurrency(entry.remainingUsd, 'USD')}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          ≈ {formatCurrency(remainingSyp, 'SYP')}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          <span>تذكير بقسط مستحق</span>
                        </a>
                      </td>
                    </tr>
                  );
                })}
                {overdueList.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-sm text-emerald-700 dark:text-emerald-400 font-semibold">
                      ممتاز! جميع أقساط الطلاب مسدّدة بالكامل.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'payroll' && (
        <>
          {allowWrite && (
            <form onSubmit={handleAddPayroll} className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
                <Banknote className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <span>إضافة راتب كادر تعليمي أو إداري</span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                <div className="lg:col-span-3">
                  <label htmlFor="pr-name" className="block text-xs font-bold mb-1">اسم الموظف</label>
                  <input id="pr-name" type="text" value={staffName} onChange={(e) => setStaffName(e.target.value)} placeholder="أ. ..." className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
                </div>
                <div className="lg:col-span-2">
                  <label htmlFor="pr-role" className="block text-xs font-bold mb-1">الصفة</label>
                  <input id="pr-role" type="text" value={roleTitle} onChange={(e) => setRoleTitle(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
                </div>
                <div className="lg:col-span-2">
                  <label htmlFor="pr-month" className="block text-xs font-bold mb-1">الشهر</label>
                  <input id="pr-month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-full h-10 px-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-mono" />
                </div>
                <div className="lg:col-span-3 flex gap-2">
                  <div className="flex-1 min-w-0">
                    <label htmlFor="pr-amount" className="block text-xs font-bold mb-1">المبلغ</label>
                    <input id="pr-amount" type="number" min={1} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} placeholder="350" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums" />
                  </div>
                  <div className="w-20 shrink-0">
                    <label htmlFor="pr-cur" className="block text-xs font-bold mb-1">العملة</label>
                    <select id="pr-cur" value={payCurrency} onChange={(e) => setPayCurrency(e.target.value as CurrencyCode)} className="w-full h-10 px-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-bold">
                      <option value="USD">USD</option>
                      <option value="SYP">SYP</option>
                    </select>
                  </div>
                </div>
                <button type="submit" className="lg:col-span-2 h-10 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer">
                  <Plus className="w-4 h-4" />
                  <span>حفظ الراتب</span>
                </button>
              </div>
              <input type="text" value={payNote} onChange={(e) => setPayNote(e.target.value)} placeholder="ملاحظة اختيارية..." className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm" />
            </form>
          )}

          <div className="exec-card rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs font-bold text-slate-500 border-b border-slate-200 dark:border-slate-800">
                  <tr>
                    <th className="text-right px-5 py-3">الموظف والصفة</th>
                    <th className="text-right px-4 py-3">الشهر</th>
                    <th className="text-right px-4 py-3">القيمة</th>
                    <th className="text-right px-4 py-3">الحالة</th>
                    {allowWrite && <th className="text-right px-5 py-3">إجراء</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {payrollItems.map((pr) => (
                    <tr key={pr.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <p className="font-bold text-slate-900 dark:text-white">{pr.staffName}</p>
                        <p className="text-[11px] text-slate-500">{pr.roleTitle}{pr.note ? ` · ${pr.note}` : ''}</p>
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums whitespace-nowrap">{pr.month}</td>
                      <td className="px-4 py-3.5 font-mono font-bold tabular-nums whitespace-nowrap">
                        {formatCurrency(pr.amount, pr.currency)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold ${
                            pr.status === 'paid'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-400'
                          }`}
                        >
                          {pr.status === 'paid' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                          {pr.status === 'paid' ? 'مدفوع' : 'قيد الانتظار'}
                        </span>
                      </td>
                      {allowWrite && (
                        <td className="px-5 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => togglePayrollStatus(pr.id)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                              {pr.status === 'paid' ? 'إرجاع لانتظار' : 'تأكيد الصرف'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deletePayrollRecord(pr.id)}
                              aria-label={`حذف راتب ${pr.staffName}`}
                              className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
