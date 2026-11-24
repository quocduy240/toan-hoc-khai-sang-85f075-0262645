import { useState, useEffect } from 'react';
import { CheckCircle2, AlertCircle, Copy, Check, Calendar, Loader2, FileSpreadsheet, Mail, ExternalLink } from 'lucide-react';
import type { BookingReceipt, CmsCourse, Lang } from '../types/app';
import { isValidGmailAddress, normalizeEmail } from '../services/academyService';

interface BookingWidgetProps {
  lang: Lang;
  courses: CmsCourse[];
  selectedPackageId: string;
  prefilledGrade: string;
  prefilledNote: string;
  onSelectPackage: (id: string) => void;
  onBookingSuccess?: (receipt: BookingReceipt, rawNote: string) => void;
}

const SCHEDULE_SLOTS_VI = [
  'Sáng 08:30 – 11:00 (Thứ 7 / CN)',
  'Chiều 15:00 – 17:30 (Trong tuần)',
  'Tối 19:00 – 21:00 (Linh hoạt qua Zoom / Tại lớp)',
];

const SCHEDULE_SLOTS_EN = [
  'Morning 08:30 – 11:00 (Sat / Sun)',
  'Afternoon 15:00 – 17:30 (Weekdays)',
  'Evening 19:00 – 21:00 (Online / In-person)',
];

const GRADES = ['Lớp 4', 'Lớp 5', 'Lớp 6', 'Lớp 7', 'Lớp 8', 'Lớp 9', 'Lớp 10', 'Lớp 11', 'Lớp 12'];

export function BookingWidget({
  lang,
  courses,
  selectedPackageId,
  prefilledGrade,
  prefilledNote,
  onSelectPackage,
  onBookingSuccess,
}: BookingWidgetProps) {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [emailOwnerType, setEmailOwnerType] = useState<'student' | 'parent_guardian'>('student');
  const [grade, setGrade] = useState('Lớp 8');
  const [scheduleSlot, setScheduleSlot] = useState(SCHEDULE_SLOTS_VI[2]);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (prefilledGrade) {
      const normalized = prefilledGrade.replace(/^Grade\s*/i, 'Lớp ');
      if (GRADES.includes(normalized)) {
        setGrade(normalized);
      }
    }
  }, [prefilledGrade]);

  useEffect(() => {
    if (prefilledNote) {
      setNote(prefilledNote);
    }
  }, [prefilledNote]);

  const slots = lang === 'vi' ? SCHEDULE_SLOTS_VI : SCHEDULE_SLOTS_EN;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const cleanedPhone = phone.replace(/[\s.-]/g, '');
    if (fullName.trim().length < 2) {
      setError(
        lang === 'vi'
          ? 'Vui lòng nhập họ tên phụ huynh hoặc học sinh.'
          : 'Please enter the parent or student full name.'
      );
      return;
    }

    if (!/^(0|\+84)[35789][0-9]{8}$/.test(cleanedPhone)) {
      setError(
        lang === 'vi'
          ? 'Số điện thoại / Zalo chưa đúng định dạng Việt Nam (ví dụ: 0912345678).'
          : 'Please enter a valid Vietnamese phone / Zalo number (e.g., 0912345678).'
      );
      return;
    }

    const normalizedGmail = normalizeEmail(studentEmail);
    if (normalizedGmail && !isValidGmailAddress(normalizedGmail)) {
      setError(
        lang === 'vi'
          ? 'Địa chỉ Gmail chưa đúng định dạng (ví dụ: hocsinh@gmail.com). Nếu con chưa có Gmail, có thể nhập Gmail của Phụ huynh.'
          : 'Please enter a valid Gmail address (e.g., student@gmail.com) or parent Gmail.'
      );
      return;
    }

    const combinedNote = normalizedGmail
      ? `[Gmail vào lớp (${emailOwnerType === 'parent_guardian' ? 'PH bảo trợ' : 'Học sinh'}): ${normalizedGmail}] ${note.trim()}`.trim()
      : note.trim();

    setSubmitting(true);
    try {
      const res = await fetch('/api/booking', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          phone: cleanedPhone,
          grade,
          packageId: selectedPackageId,
          scheduleSlot,
          note: combinedNote,
          lang,
        }),
      });
      const data = (await res.json()) as BookingReceipt & { error?: string };
      if (!res.ok || !data.ticketCode) {
        throw new Error(
          data.error ||
            (lang === 'vi' ? 'Không thể gửi đăng ký lúc này.' : 'Unable to submit booking right now.')
        );
      }
      setReceipt(data);
      if (onBookingSuccess) {
        onBookingSuccess(data, note.trim());
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyZaloSummary() {
    if (!receipt) return;
    const summary = `[Toán Học Khai Sáng] Mã đăng ký: ${receipt.ticketCode} | Học sinh/PH: ${receipt.fullName} | ${receipt.grade} | Chương trình: ${receipt.packageTitle} | Khung giờ: ${receipt.scheduleSlot}`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section
      id="dang-ky"
      className="py-16 lg:py-24 bg-[#F8FAFC] border-t border-slate-200"
      aria-labelledby="booking-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Left Explanatory Column (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            <div>
              <p className="text-xs font-medium text-slate-500 mb-3">
                {lang === 'vi'
                  ? 'Đặt lịch đánh giá năng lực 1-1 · Hoàn toàn miễn phí'
                  : 'Complimentary 1-on-1 Diagnostic Assessment'}
              </p>
              <h2
                id="booking-heading"
                className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0F2D52] leading-tight"
              >
                {lang === 'vi'
                  ? 'Bắt đầu bằng một buổi đo lường tư duy chính xác'
                  : 'Begin with a precise mathematical thinking diagnostic'}
              </h2>
              <p className="mt-4 text-slate-600 text-base leading-relaxed">
                {lang === 'vi'
                  ? 'Không gọi điện làm phiền, không ép mua khóa học. Trong 45 phút đánh giá, giáo viên chuyên môn sẽ phân tích điểm mạnh và gửi lộ trình 4 tuần riêng cho gia đình.'
                  : 'Zero sales pressure. During the 45-minute session, a senior instructor maps reasoning strengths and delivers a written 4-week study plan.'}
              </p>
            </div>

            <div className="divide-y divide-slate-200 border-y border-slate-200">
              {[
                {
                  num: '01',
                  titleVi: 'Xác nhận lịch qua Zalo trong 15 phút làm việc',
                  titleEn: 'Confirmed via Zalo within 15 working minutes',
                  descVi: 'Chọn học trực tiếp tại phòng học hoặc trực tuyến qua Zoom bảng viết tương tác.',
                  descEn: 'Choose in-person classroom or interactive digital whiteboard via Zoom.',
                },
                {
                  num: '02',
                  titleVi: '45 phút chẩn đoán tư duy không áp lực điểm số',
                  titleEn: '45-minute low-pressure reasoning diagnostic',
                  descVi: 'Đánh giá khả năng đọc hiểu giả thiết, vẽ mô hình và tự phát hiện lỗi lập luận.',
                  descEn: 'Assesses problem framing, visual modeling, and self-correction habits.',
                },
                {
                  num: '03',
                  titleVi: 'Nhận báo cáo năng lực & kích hoạt dùng thử AI 24/7',
                  titleEn: 'Receive skill map & activate 24/7 AI trial',
                  descVi: 'Gia đình toàn quyền quyết định sau khi xem báo cáo chi tiết và trải nghiệm thực tế.',
                  descEn: 'Families decide calmly after reviewing the written report and AI experience.',
                },
              ].map((step) => (
                <div key={step.num} className="py-4 flex items-start gap-4">
                  <span className="font-mono text-sm font-semibold text-[#C8102E] tabular-nums shrink-0 mt-0.5">
                    {step.num}.
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-[#0F2D52]">
                      {lang === 'vi' ? step.titleVi : step.titleEn}
                    </h3>
                    <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                      {lang === 'vi' ? step.descVi : step.descEn}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Right Form Card (7 cols) */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
            {receipt ? (
              <div className="space-y-6">
                <div className="flex items-start gap-3 pb-5 border-b border-slate-200">
                  <CheckCircle2 className="w-6 h-6 text-[#0F2D52] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      {lang === 'vi' ? 'Đăng ký thành công' : 'Booking Confirmed'}
                    </p>
                    <h3 className="text-xl font-bold text-[#0F2D52] mt-1">
                      {lang === 'vi'
                        ? 'Đã tiếp nhận lịch đánh giá năng lực 1-1'
                        : 'Your 1-on-1 diagnostic request is confirmed'}
                    </h3>
                  </div>
                </div>

                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-3.5 bg-[#F8FAFC] border border-slate-200 rounded-lg">
                    <dt className="text-xs text-slate-500">
                      {lang === 'vi' ? 'Mã hồ sơ' : 'Reference Code'}
                    </dt>
                    <dd className="font-mono font-semibold text-[#C8102E] mt-1 tabular-nums">
                      {receipt.ticketCode}
                    </dd>
                  </div>
                  <div className="p-3.5 bg-[#F8FAFC] border border-slate-200 rounded-lg">
                    <dt className="text-xs text-slate-500">
                      {lang === 'vi' ? 'Phụ huynh / Học sinh' : 'Parent / Student'}
                    </dt>
                    <dd className="font-semibold text-[#0F2D52] mt-1">{receipt.fullName}</dd>
                  </div>
                  <div className="p-3.5 bg-[#F8FAFC] border border-slate-200 rounded-lg">
                    <dt className="text-xs text-slate-500">
                      {lang === 'vi' ? 'Số Zalo xác nhận' : 'Verified Zalo Number'}
                    </dt>
                    <dd className="font-mono font-medium text-[#0F2D52] mt-1 tabular-nums">
                      {receipt.phoneMasked}
                    </dd>
                  </div>
                  <div className="p-3.5 bg-[#F8FAFC] border border-slate-200 rounded-lg">
                    <dt className="text-xs text-slate-500">
                      {lang === 'vi' ? 'Khối lớp & Khung giờ' : 'Grade & Slot'}
                    </dt>
                    <dd className="font-medium text-[#0F2D52] mt-1">
                      {receipt.grade} · {receipt.scheduleSlot}
                    </dd>
                  </div>
                </dl>

                <div className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-lg text-sm">
                  <p className="text-xs text-slate-500">
                    {lang === 'vi' ? 'Chương trình quan tâm' : 'Selected Program'}
                  </p>
                  <p className="font-semibold text-[#0F2D52] mt-1">{receipt.packageTitle}</p>
                  {receipt.notePreview && (
                    <p className="text-xs text-slate-600 mt-2">{receipt.notePreview}</p>
                  )}
                </div>

                <div className="flex items-start gap-2.5 text-xs text-slate-600 border-t border-slate-200 pt-4">
                  <FileSpreadsheet
                    className="w-4 h-4 text-[#0F2D52] shrink-0 mt-0.5"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>
                    {receipt.sheetsSyncStatus === 'synced'
                      ? lang === 'vi'
                        ? 'Hồ sơ đã tự động đồng bộ vào bảng Google Sheets quản trị của trung tâm — giáo vụ sẽ liên hệ qua Zalo trong 15 phút làm việc.'
                        : 'Automatically synced to the center’s Google Sheets register — our coordinator will confirm via Zalo within 15 working minutes.'
                      : lang === 'vi'
                        ? 'Hồ sơ đã được ghi nhận an toàn trên hệ thống đặt lịch. Phụ huynh có thể sao chép mã hồ sơ gửi Zalo OA để ưu tiên xếp lịch nhanh.'
                        : 'Your request is safely recorded in our booking ledger. Copy the reference code to Zalo OA for priority scheduling.'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleCopyZaloSummary}
                    className="min-h-[44px] px-5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-sm font-medium transition-colors inline-flex items-center gap-2 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>{lang === 'vi' ? 'Đã sao chép gửi Zalo OA' : 'Copied for Zalo OA'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {lang === 'vi'
                            ? 'Sao chép mã gửi Zalo OA @toanhockhaisang'
                            : 'Copy Ticket for Zalo OA'}
                        </span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReceipt(null);
                      setFullName('');
                      setPhone('');
                    }}
                    className="min-h-[44px] px-4 rounded-lg border border-slate-300 text-sm font-medium text-[#0F2D52] hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    {lang === 'vi' ? 'Đăng ký thêm cho học sinh khác' : 'Submit another student'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <div className="flex items-center justify-between pb-4 border-b border-slate-200">
                  <div>
                    <h3 className="text-lg font-bold text-[#0F2D52]">
                      {lang === 'vi' ? 'Thông tin đặt lịch đánh giá' : 'Diagnostic Booking Details'}
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {lang === 'vi'
                        ? 'Điền trong 30 giây · Bảo mật thông tin tuyệt đối'
                        : 'Takes 30 seconds · Strictly confidential'}
                    </p>
                  </div>
                  <Calendar className="w-5 h-5 text-slate-400 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5"
                  >
                    <AlertCircle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bk-name" className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                      {lang === 'vi' ? 'Họ tên Phụ huynh / Học sinh *' : 'Parent or Student Name *'}
                    </label>
                    <input
                      id="bk-name"
                      type="text"
                      required
                      maxLength={80}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder={lang === 'vi' ? 'Ví dụ: Chị Nguyễn Lan Anh' : 'e.g., Nguyen Lan Anh'}
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0F2D52] placeholder:text-slate-400 focus:border-[#0F2D52] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="bk-phone" className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                      {lang === 'vi' ? 'Số điện thoại / Zalo *' : 'Phone / Zalo Number *'}
                    </label>
                    <input
                      id="bk-phone"
                      type="tel"
                      required
                      maxLength={20}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0912 345 678"
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0F2D52] placeholder:text-slate-400 focus:border-[#0F2D52] focus:outline-none"
                    />
                  </div>
                </div>

                {/* Guided Gmail Account for Online Classroom Login & 10-Min Reminders */}
                <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-7">
                      <label htmlFor="bk-gmail" className="flex items-center gap-1.5 text-xs font-semibold text-[#0F2D52] mb-1">
                        <Mail className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                        <span>
                          {lang === 'vi'
                            ? 'Gmail cấp tài khoản vào lớp & nhắc lịch trước 10p'
                            : 'Gmail for Classroom Login & 10-Min Reminders'}
                        </span>
                      </label>
                      <input
                        id="bk-gmail"
                        type="email"
                        maxLength={120}
                        value={studentEmail}
                        onChange={(e) => setStudentEmail(e.target.value)}
                        placeholder="hocsinh@gmail.com (hoặc Gmail Ba/Mẹ)"
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white font-mono text-xs text-[#0F2D52] placeholder:text-slate-400 focus:border-[#0F2D52] focus:outline-none"
                      />
                    </div>
                    <div className="sm:col-span-5">
                      <label htmlFor="bk-gmail-owner" className="block text-xs font-semibold text-[#0F2D52] mb-1">
                        {lang === 'vi' ? 'Chủ sở hữu Gmail' : 'Gmail Owner'}
                      </label>
                      <select
                        id="bk-gmail-owner"
                        value={emailOwnerType}
                        onChange={(e) => setEmailOwnerType(e.target.value as 'student' | 'parent_guardian')}
                        className="w-full h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                      >
                        <option value="student">Gmail riêng của Học sinh</option>
                        <option value="parent_guardian">Gmail Phụ huynh bảo trợ (Lớp 4–6)</option>
                      </select>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                    <span>
                      {lang === 'vi'
                        ? 'Học sinh cần có Gmail để đăng nhập phòng học trực tuyến ZPD.'
                        : 'A Gmail account is required to sign into the ZPD online classroom.'}
                    </span>
                    <a
                      href="https://accounts.google.com/signup"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-semibold text-[#C8102E] hover:underline inline-flex items-center gap-1"
                    >
                      <span>{lang === 'vi' ? 'Chưa có? Tạo Gmail miễn phí' : 'Create free Gmail'}</span>
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="bk-grade" className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                      {lang === 'vi' ? 'Khối lớp hiện tại *' : 'Student Grade *'}
                    </label>
                    <select
                      id="bk-grade"
                      value={grade}
                      onChange={(e) => setGrade(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0F2D52] focus:border-[#0F2D52] focus:outline-none"
                    >
                      {GRADES.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="bk-package" className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                      {lang === 'vi' ? 'Chương trình quan tâm' : 'Preferred Program'}
                    </label>
                    <select
                      id="bk-package"
                      value={selectedPackageId}
                      onChange={(e) => onSelectPackage(e.target.value)}
                      className="w-full h-11 px-3.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0F2D52] focus:border-[#0F2D52] focus:outline-none"
                    >
                      {courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.index}. {lang === 'vi' ? c.titleVi : c.titleEn} ({c.tuitionVnd})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-[#0F2D52] mb-2">
                    {lang === 'vi' ? 'Khung giờ thuận tiện để đánh giá 1-1' : 'Preferred 1-on-1 Time Slot'}
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {slots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => setScheduleSlot(slot)}
                        className={`px-3 py-2.5 text-left text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                          scheduleSlot === slot
                            ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                            : 'bg-white text-slate-700 border-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {slot}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="bk-note" className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                    {lang === 'vi'
                      ? 'Mục tiêu hoặc điểm con cần cải thiện (không bắt buộc)'
                      : 'Goals or current math challenges (optional)'}
                  </label>
                  <textarea
                    id="bk-note"
                    rows={3}
                    maxLength={400}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={
                      lang === 'vi'
                        ? 'Ví dụ: Con hay mất điểm phần Hình học chứng minh và muốn luyện thi vào lớp 10...'
                        : 'e.g., Needs help with geometry proofs and building exam confidence...'
                    }
                    className="w-full p-3.5 rounded-lg border border-slate-300 bg-white text-sm text-[#0F2D52] placeholder:text-slate-400 focus:border-[#0F2D52] focus:outline-none resize-none"
                  />
                </div>

                <div className="pt-1 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    {lang === 'vi'
                      ? 'Miễn phí 100% buổi đánh giá · Không ràng buộc đăng ký'
                      : '100% complimentary diagnostic · Zero obligation'}
                  </p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="min-h-[46px] px-6 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>{lang === 'vi' ? 'Đang gửi đăng ký...' : 'Submitting...'}</span>
                      </>
                    ) : (
                      <span>{lang === 'vi' ? 'Xác nhận đặt lịch đánh giá' : 'Confirm Diagnostic Booking'}</span>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
