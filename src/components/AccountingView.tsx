import React, { useMemo, useState } from 'react';
import { Wallet, Printer, Plus, Lock, X } from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { CurrencyCode, PaymentRecord } from '../types/school';
import { canAccess, canWrite } from '../utils/permissions';
import { formatCurrency, getTodayIso } from '../utils/arabicMatch';

export const AccountingView: React.FC = () => {
  const { db, currentUser, recordPayment, pushToast } = useSchool();
  const students = useMemo(() => Object.values(db.students), [db.students]);
  const payments = useMemo(
    () => Object.values(db.payments).sort((a, b) => b.timestamp - a.timestamp),
    [db.payments]
  );

  const [studentId, setStudentId] = useState(students[0]?.id ?? '');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<CurrencyCode>('USD');
  const [method, setMethod] = useState<PaymentRecord['method']>('نقدي');
  const [description, setDescription] = useState('دفعة قسط مدرسي');
  const [receipt, setReceipt] = useState<PaymentRecord | null>(null);

  if (!currentUser || !canAccess(currentUser, 'accounting')) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center">
        <Lock className="w-8 h-8 mx-auto text-slate-400 mb-3" />
        <h2 className="font-display font-bold text-lg text-slate-900 dark:text-white">
          قسم مالي محمي
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          الوصول إلى الأقساط والمحاسبة مقتصر على المدير العام والحسابات المخوّلة صراحةً.
        </p>
      </div>
    );
  }

  const allowWrite = canWrite(currentUser, 'accounting');
  const totalUsd = payments.filter((p) => p.currency === 'USD').reduce((s, p) => s + p.amount, 0);
  const totalSyp = payments.filter((p) => p.currency === 'SYP').reduce((s, p) => s + p.amount, 0);
  const expectedUsd = students.reduce((s, st) => s + st.tuitionTotalUsd, 0);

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

  return (
    <div className="space-y-6">
      <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            الأقساط والمحاسبة (USD / SYP)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            متابعة تحصيل الأقساط بالليرة السورية والدولار الأمريكي مع إصدار إيصالات دفع رسمية قابلة للطباعة.
          </p>
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          سعر الصرف المرجعي: <span className="font-mono font-semibold text-slate-900 dark:text-white">1 USD = {db.meta.exchangeRateSypPerUsd.toLocaleString()} SYP</span>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="no-print grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500">المقبوضات بالدولار (USD)</p>
          <p className="font-display font-bold text-2xl tabular-nums text-emerald-700 dark:text-emerald-400 mt-1">
            {formatCurrency(totalUsd, 'USD')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500">المقبوضات بالليرة السورية (SYP)</p>
          <p className="font-display font-bold text-2xl tabular-nums text-blue-700 dark:text-blue-400 mt-1">
            {formatCurrency(totalSyp, 'SYP')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <p className="text-xs text-slate-500">إجمالي الأقساط المستحقة (USD)</p>
          <p className="font-display font-bold text-2xl tabular-nums text-slate-900 dark:text-white mt-1">
            {formatCurrency(expectedUsd, 'USD')}
          </p>
        </div>
      </div>

      {/* Record Payment Form */}
      {allowWrite && (
        <form onSubmit={handleRecord} className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="font-display font-bold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
            <Wallet className="w-4 h-4 text-emerald-600" />
            <span>تسجيل دفعة جديدة وإصدار إيصال</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
            <div>
              <label htmlFor="pay-stu" className="block text-xs font-semibold mb-1">الطالب</label>
              <select id="pay-stu" value={studentId} onChange={(e) => setStudentId(e.target.value)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                {students.map((s) => (
                  <option key={s.id} value={s.id}>{s.fullName} (#{s.code})</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="pay-amt" className="block text-xs font-semibold mb-1">المبلغ</label>
              <input id="pay-amt" type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="250" className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono tabular-nums" />
            </div>
            <div>
              <label htmlFor="pay-cur" className="block text-xs font-semibold mb-1">العملة</label>
              <select id="pay-cur" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                <option value="USD">دولار أمريكي (USD)</option>
                <option value="SYP">ليرة سورية (SYP)</option>
              </select>
            </div>
            <div>
              <label htmlFor="pay-met" className="block text-xs font-semibold mb-1">طريقة الدفع</label>
              <select id="pay-met" value={method} onChange={(e) => setMethod(e.target.value as PaymentRecord['method'])} className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm">
                <option value="نقدي">نقدي</option>
                <option value="تحويل بنكي">تحويل بنكي</option>
                <option value="شام كاش">شام كاش</option>
              </select>
            </div>
            <button type="submit" className="h-10 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer">
              <Plus className="w-4 h-4" />
              <span>إصدار الإيصال</span>
            </button>
          </div>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="البيان / وصف الدفعة..."
            className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
          />
        </form>
      )}

      {/* Printable Official Receipt Modal / Card */}
      {receipt && (
        <div className="rounded-2xl border-2 border-amber-500/50 bg-white text-slate-900 p-6 space-y-4 shadow-sm print-shadow-none">
          <div className="flex items-start justify-between border-b border-slate-200 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-lg bg-slate-900 text-amber-400 flex items-center justify-center font-display font-bold text-base border border-amber-500/50 shrink-0">
                DS
              </div>
              <div>
                <h3 className="font-display font-bold text-lg">{db.meta.schoolName}</h3>
                <p className="text-xs font-semibold text-amber-700">إيصال قبض رسمي — {receipt.receiptNo}</p>
              </div>
            </div>
            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>طباعة</span>
              </button>
              <button
                type="button"
                onClick={() => setReceipt(null)}
                aria-label="إغلاق الإيصال"
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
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
              <p className="font-mono font-bold text-emerald-700 text-base tabular-nums mt-0.5">
                {formatCurrency(receipt.amount, receipt.currency)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">طريقة الدفع</p>
              <p className="font-semibold mt-0.5">{receipt.method}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">التاريخ</p>
              <p className="font-mono tabular-nums mt-0.5">{receipt.date}</p>
            </div>
          </div>
          <p className="text-xs text-slate-600 pt-2 border-t border-slate-100">البيان: {receipt.description} · أمين الصندوق: {receipt.recordedBy}</p>
        </div>
      )}

      {/* Ledger Table */}
      <div className="no-print rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-500 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="text-right font-semibold px-5 py-3">رقم الإيصال</th>
                <th className="text-right font-semibold px-4 py-3">الطالب</th>
                <th className="text-right font-semibold px-4 py-3">المبلغ</th>
                <th className="text-right font-semibold px-4 py-3">الطريقة</th>
                <th className="text-right font-semibold px-4 py-3">التاريخ</th>
                <th className="text-right font-semibold px-5 py-3">إجراء</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="px-5 py-3 font-mono text-xs font-semibold text-slate-700 dark:text-slate-300 whitespace-nowrap">{p.receiptNo}</td>
                  <td className="px-4 py-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">{p.studentName}</td>
                  <td className="px-4 py-3 font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                    {formatCurrency(p.amount, p.currency)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">{p.method}</td>
                  <td className="px-4 py-3 font-mono text-xs tabular-nums text-slate-500 whitespace-nowrap">{p.date}</td>
                  <td className="px-5 py-3 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setReceipt(p)}
                      className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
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
    </div>
  );
};
