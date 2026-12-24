import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  CameraOff,
  ScanLine,
  MessageCircle,
  CheckCircle2,
  Clock,
  Search,
  AlertTriangle,
} from 'lucide-react';
import { useSchool } from '../context/SchoolContext';
import { AttendanceRecord, StudentRecord } from '../types/school';
import {
  buildWhatsAppAlertUrl,
  getNowTime,
  getTodayIso,
  isArrivalLate,
  matchStudentByArabicName,
  parseStudentQrToken,
} from '../utils/arabicMatch';
import { canWrite } from '../utils/permissions';
import { Avatar } from './common/Avatar';

export const GateScannerView: React.FC = () => {
  const { db, currentUser, logAttendance, pushToast } = useSchool();
  const students = useMemo(() => Object.values(db.students), [db.students]);
  const today = getTodayIso();

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [lastScanned, setLastScanned] = useState<{
    student: StudentRecord;
    record: AttendanceRecord;
    validSignature: boolean;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const lastScanRef = useRef<{ token: string; at: number }>({ token: '', at: 0 });
  const rafRef = useRef<number | null>(null);

  const allowWrite = canWrite(currentUser, 'gate_scanner');

  const todayLogs = useMemo(() => {
    return Object.values(db.attendance)
      .filter((a) => a.date === today)
      .sort((a, b) => b.timestamp - a.timestamp);
  }, [db.attendance, today]);

  const notCheckedInStudents = useMemo(() => {
    const presentIds = new Set(todayLogs.map((l) => l.studentId));
    return students.filter((s) => !presentIds.has(s.id));
  }, [students, todayLogs]);

  const handleResolveCode = useCallback(
    async (raw: string, method: 'qr' | 'manual') => {
      if (!currentUser || !allowWrite) return;
      const trimmed = raw.trim();
      if (!trimmed) return;

      let matchedStudent: StudentRecord | undefined;
      let validSignature = true;

      const parsed = parseStudentQrToken(trimmed);
      if (parsed) {
        matchedStudent = students.find((s) => s.code.toUpperCase() === parsed.code);
        validSignature = parsed.validSignature;
      }

      if (!matchedStudent) {
        const fuzzy = matchStudentByArabicName(trimmed, students, 0.72);
        matchedStudent = fuzzy.student ?? undefined;
        validSignature = method === 'manual';
      }

      if (!matchedStudent) {
        pushToast('لم يتم العثور على الطالب', `تحقق من الرمز أو الاسم: "${trimmed}"`, 'error');
        return;
      }

      const nowTime = getNowTime();
      const status = isArrivalLate(nowTime, db.meta.gateLateTime) ? 'late' : 'present';

      const record = await logAttendance({
        studentId: matchedStudent.id,
        studentName: matchedStudent.fullName,
        className: matchedStudent.className,
        date: today,
        time: nowTime,
        status,
        method,
        recordedBy: currentUser.fullName,
      });

      setLastScanned({ student: matchedStudent, record, validSignature });
      setManualInput('');
    },
    [currentUser, allowWrite, students, db.meta.gateLateTime, today, logAttendance, pushToast]
  );

  const stopCamera = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError('');
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('المتصفح الحالي لا يدعم تشغيل الكاميرا مباشرة. استخدم البحث السريع أدناه.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      const scanFrame = () => {
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA) {
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height);
            if (decoded?.data) {
              const now = Date.now();
              if (
                decoded.data !== lastScanRef.current.token ||
                now - lastScanRef.current.at > 4000
              ) {
                lastScanRef.current = { token: decoded.data, at: now };
                handleResolveCode(decoded.data, 'qr');
              }
            }
          }
        }
        rafRef.current = requestAnimationFrame(scanFrame);
      };
      rafRef.current = requestAnimationFrame(scanFrame);
    } catch {
      setCameraError('تعذر الوصول إلى الكاميرا (تحقق من الأذونات). يمكنك استخدام الإدخال السريع أو اختيار الطالب.');
      stopCamera();
    }
  }, [handleResolveCode, stopCamera]);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleResolveCode(manualInput, 'manual');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
            ماسح الحضور والانصراف (QR)
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            امسح بطاقة الطالب بالكاميرا أو أدخل الرقم/الاسم لتوثيق الوصول فورياً وإشعار ولي الأمر عبر الواتساب.
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          موعد بدء التأخير: <span className="font-mono font-semibold text-slate-900 dark:text-white">{db.meta.gateLateTime}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Camera + Lookup Column */}
        <div className="lg:col-span-7 space-y-5">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
                <ScanLine className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                <span>الماسح المباشر بالكاميرا</span>
              </h2>
              {allowWrite && (
                <button
                  type="button"
                  onClick={cameraActive ? stopCamera : startCamera}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    cameraActive
                      ? 'bg-rose-600 hover:bg-rose-700 text-white'
                      : 'bg-blue-700 hover:bg-blue-800 text-white'
                  }`}
                >
                  {cameraActive ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
                  <span>{cameraActive ? 'إيقاف الكاميرا' : 'تشغيل الكاميرا'}</span>
                </button>
              )}
            </div>

            <div className="relative rounded-xl overflow-hidden bg-slate-950 aspect-[16/9] flex items-center justify-center border border-slate-800">
              <video ref={videoRef} playsInline muted className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`} />
              <canvas ref={canvasRef} className="hidden" />
              {!cameraActive && (
                <div className="text-center px-6 text-slate-300 space-y-2">
                  <ScanLine className="w-10 h-10 mx-auto text-blue-400/80" />
                  <p className="text-sm font-semibold">جاهز لمسح بطاقات QR عند البوابة</p>
                  <p className="text-xs text-slate-400">
                    اضغط "تشغيل الكاميرا" أو استخدم البحث السريع / محاكاة المسح أدناه.
                  </p>
                </div>
              )}
              {cameraActive && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div className="w-48 h-48 rounded-2xl border-2 border-amber-400/90 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)]" />
                </div>
              )}
            </div>

            {cameraError && (
              <div className="flex items-center gap-2 rounded-lg border border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{cameraError}</span>
              </div>
            )}

            {/* Fast Manual / QR Token Lookup */}
            <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder="أدخل رمز QR أو الرقم المدرسي (مثال: 1001) أو اسم الطالب..."
                  disabled={!allowWrite}
                  className="w-full h-11 pr-10 pl-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
              </div>
              <button
                type="submit"
                disabled={!allowWrite}
                className="h-11 px-5 rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-semibold whitespace-nowrap cursor-pointer"
              >
                تسجيل الوصول
              </button>
            </form>

            {/* Quick Student Chips for instant gate tap */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <p className="text-[11px] font-semibold text-slate-500 mb-2">تسجيل سريع بنقرة واحدة (بوابة المدرسة):</p>
              <div className="flex flex-wrap gap-2">
                {students.slice(0, 6).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={!allowWrite}
                    onClick={() => handleResolveCode(s.qrToken, 'qr')}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:border-blue-500 text-xs font-medium text-slate-800 dark:text-slate-200 transition-colors cursor-pointer"
                  >
                    {s.fullName} ({s.code})
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Instant Scan Result + 1-Click WhatsApp Alert */}
          {lastScanned && (
            <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <Avatar name={lastScanned.student.fullName} size="lg" tone="emerald" />
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    {lastScanned.record.status === 'present' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" /> حاضر في الموعد
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                        <Clock className="w-3.5 h-3.5" /> متأخر عن الموعد
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums text-slate-500">{lastScanned.record.time}</span>
                  </div>
                  <h3 className="font-display font-bold text-lg text-slate-900 dark:text-white mt-0.5">
                    {lastScanned.student.fullName}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {lastScanned.student.className} · تم إرسال إشعار فوري لحساب الطالب
                  </p>
                </div>
              </div>

              <a
                href={buildWhatsAppAlertUrl({
                  parentPhone: lastScanned.student.parentPhone,
                  studentName: lastScanned.student.fullName,
                  status: lastScanned.record.status === 'late' ? 'late' : 'present',
                  time: lastScanned.record.time,
                  date: lastScanned.record.date,
                })}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4" />
                <span>تنبيه واتساب لولي الأمر</span>
              </a>
            </div>
          )}
        </div>

        {/* Today's Live Attendance Log */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              سجل البوابة لليوم ({todayLogs.length})
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">{today}</span>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[540px] overflow-y-auto">
            {todayLogs.map((log) => {
              const student = db.students[log.studentId];
              return (
                <div key={log.id} className="p-4 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{log.studentName}</p>
                    <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                      {log.time} · {log.className} · {log.method === 'qr' ? 'QR' : 'يدوي'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-semibold ${
                        log.status === 'present'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {log.status === 'present' ? 'حاضر' : 'متأخر'}
                    </span>
                    {student && (
                      <a
                        href={buildWhatsAppAlertUrl({
                          parentPhone: student.parentPhone,
                          studentName: student.fullName,
                          status: log.status === 'late' ? 'late' : 'present',
                          time: log.time,
                          date: log.date,
                        })}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`إرسال تنبيه واتساب لولي أمر ${student.fullName}`}
                        className="p-1.5 rounded-lg text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"
                      >
                        <MessageCircle className="w-4 h-4" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
            {todayLogs.length === 0 && (
              <p className="p-8 text-center text-sm text-slate-500">لم تُسجّل حركات حضور اليوم بعد.</p>
            )}
          </div>
        </div>
      </div>

      {/* 1-Tap Parent WhatsApp Absence Alert Template for Unchecked Students */}
      {notCheckedInStudents.length > 0 && (
        <div className="exec-card rounded-2xl border border-rose-200/80 dark:border-rose-900/50 bg-white dark:bg-slate-900 p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white inline-flex items-center gap-2">
                <MessageCircle className="w-4 h-4 text-rose-600" />
                <span>قالب تنبيه الغياب السريع عبر واتساب ({notCheckedInStudents.length})</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                طلاب لم يُسجَّل حضورهم اليوم — اضغط لإرسال رسالة غياب جاهزة باسم الطالب ومدرسة ديرك الخاصة.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {notCheckedInStudents.slice(0, 9).map((student) => (
              <div
                key={student.id}
                className="flex items-center justify-between gap-2 p-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{student.fullName}</p>
                  <p className="text-[11px] text-slate-500 truncate">{student.className} · شعبة {student.section}</p>
                </div>
                <a
                  href={buildWhatsAppAlertUrl({
                    parentPhone: student.parentPhone,
                    studentName: student.fullName,
                    status: 'absent',
                    time: getNowTime(),
                    date: today,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold shrink-0 whitespace-nowrap"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>إشعار غياب</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
