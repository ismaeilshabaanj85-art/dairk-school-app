import React, { useEffect } from 'react';
import { Award, Printer, X, Medal } from 'lucide-react';

export interface CertificateData {
  studentName: string;
  studentCode: string;
  className: string;
  section: string;
  rank: number;
  overallPercent: number;
  gradeLabel: string;
  term: string;
  academicYear: string;
  schoolName: string;
  schoolNameEn: string;
  principalName: string;
  issueDate: string;
}

interface ExcellenceCertificateModalProps {
  data: CertificateData | null;
  onClose: () => void;
}

function getRankTitle(rank: number): string {
  if (rank === 1) return 'المركز الأول — تفوق ذهبي';
  if (rank === 2) return 'المركز الثاني — تفوق فضي';
  if (rank === 3) return 'المركز الثالث — تفوق برونزي';
  return `المركز ${rank} — تميز أكاديمي`;
}

function getRankStyle(rank: number): { badge: string; accent: string } {
  if (rank === 1) {
    return {
      badge: 'bg-amber-100 text-amber-900 border-amber-400',
      accent: 'text-amber-700',
    };
  }
  if (rank === 2) {
    return {
      badge: 'bg-slate-200 text-slate-800 border-slate-400',
      accent: 'text-slate-600',
    };
  }
  if (rank === 3) {
    return {
      badge: 'bg-orange-100 text-orange-900 border-orange-400',
      accent: 'text-orange-700',
    };
  }
  return {
    badge: 'bg-blue-100 text-blue-900 border-blue-400',
    accent: 'text-blue-700',
  };
}

export const ExcellenceCertificateModal: React.FC<ExcellenceCertificateModalProps> = ({
  data,
  onClose,
}) => {
  useEffect(() => {
    if (!data) return;
    document.body.classList.add('printing-certificate');
    return () => {
      document.body.classList.remove('printing-certificate');
    };
  }, [data]);

  if (!data) return null;

  const rankStyle = getRankStyle(data.rank);

  const handlePrint = () => {
    document.body.classList.add('printing-certificate');
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="شهادة تفوق وتقدير"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 overflow-hidden my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Toolbar (hidden in print) */}
        <div className="no-print px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <Award className="w-5 h-5 text-amber-600 shrink-0" />
            <span className="font-display font-bold text-sm text-slate-900 dark:text-white truncate">
              معاينة شهادة التفوق والتقدير — A4
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handlePrint}
              className="inline-flex items-center gap-1.5 px-4 h-9 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>طباعة الشهادة A4</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الشهادة"
              className="min-w-[36px] min-h-[36px] rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Official A4 Certificate Surface */}
        <div className="certificate-print-surface bg-white text-slate-900 p-5 sm:p-8">
          <div className="relative rounded-xl border-[6px] border-double border-amber-600/90 p-6 sm:p-10 bg-gradient-to-b from-amber-50/40 via-white to-slate-50/60">
            {/* Inner subtle geometric border */}
            <div className="border border-slate-900/15 rounded-lg p-6 sm:p-8 text-center space-y-6">
              {/* Executive Monogram Header */}
              <div className="flex flex-col items-center gap-2">
                <div className="w-16 h-16 rounded-2xl bg-slate-900 text-amber-400 flex items-center justify-center font-display font-black text-2xl border-2 border-amber-500 shadow-sm">
                  DS
                </div>
                <h2 className="font-display font-black text-2xl sm:text-3xl text-slate-900 tracking-tight">
                  {data.schoolName}
                </h2>
                <p className="font-mono text-[11px] tracking-[0.25em] text-amber-700 font-semibold">
                  {data.schoolNameEn}
                </p>
              </div>

              <div className="flex items-center justify-center gap-3">
                <span className="h-px w-16 bg-amber-500/60" />
                <Award className="w-6 h-6 text-amber-600" />
                <span className="h-px w-16 bg-amber-500/60" />
              </div>

              {/* Certificate Title */}
              <div className="space-y-2">
                <h3 className="font-display font-black text-3xl sm:text-4xl text-blue-900">
                  شهادة تفوق وتقدير
                </h3>
                <p className="text-sm font-semibold text-slate-600">
                  تتشرف إدارة {data.schoolName} بمنح هذه الشهادة التقديرية إلى الطالب/ة المتميز/ة
                </p>
              </div>

              {/* Student Name Highlight */}
              <div className="py-3 px-4 border-b-2 border-amber-500/80 inline-block min-w-[240px] max-w-full">
                <p className="font-display font-black text-2xl sm:text-3xl text-slate-900">
                  {data.studentName}
                </p>
              </div>

              {/* Metadata & Rank */}
              <div className="space-y-4">
                <p className="text-sm sm:text-base text-slate-700 leading-relaxed max-w-xl mx-auto">
                  وذلك تقديراً لتفوقه/ا العلمي وانضباطه/ا المشرّف في{' '}
                  <span className="font-bold text-slate-900">
                    {data.className} (شعبة {data.section})
                  </span>{' '}
                  خلال{' '}
                  <span className="font-bold text-slate-900">{data.term}</span> من العام الدراسي{' '}
                  <span dir="ltr" className="font-mono font-bold text-slate-900 inline-block">
                    {data.academicYear}
                  </span>
                  ، محققاً/ةً معدلاً عاماً قدره{' '}
                  <span dir="ltr" className="font-mono font-black text-blue-800 inline-block">
                    {data.overallPercent}%
                  </span>{' '}
                  بتقدير <span className="font-bold text-emerald-700">{data.gradeLabel}</span>.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  <span
                    className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full border text-xs font-extrabold ${rankStyle.badge}`}
                  >
                    <Medal className={`w-4 h-4 ${rankStyle.accent}`} />
                    <span>{getRankTitle(data.rank)}</span>
                  </span>
                  <span className="inline-flex items-center px-3 py-1.5 rounded-full border border-slate-200 bg-white text-xs font-mono font-bold text-slate-600 tabular-nums">
                    #{data.studentCode}
                  </span>
                </div>
              </div>

              {/* Signatures & Official Stamp Footer */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-6 pt-8 items-end text-xs">
                <div className="space-y-2 text-center">
                  <p className="font-bold text-slate-700">تاريخ الإصدار</p>
                  <p dir="ltr" className="font-mono font-semibold text-slate-600 tabular-nums">
                    {data.issueDate}
                  </p>
                </div>

                <div className="hidden sm:flex flex-col items-center justify-center">
                  <div className="w-20 h-20 rounded-full border-2 border-dashed border-amber-600/70 flex flex-col items-center justify-center text-[9px] font-bold text-amber-800 leading-tight">
                    <span>خاتم</span>
                    <span>{data.schoolName}</span>
                    <span>الرسمي</span>
                  </div>
                </div>

                <div className="space-y-2 text-center">
                  <p className="font-bold text-slate-700">مدير المدرسة</p>
                  <p className="font-display font-extrabold text-sm text-slate-900">
                    {data.principalName}
                  </p>
                  <p className="text-[11px] font-semibold text-amber-700">{data.schoolName}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
