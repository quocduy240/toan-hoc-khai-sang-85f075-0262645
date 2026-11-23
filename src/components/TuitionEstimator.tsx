import { useMemo, useState } from 'react';
import { ArrowRight, Award, Calculator, Check } from 'lucide-react';
import type { CmsCourse, Lang } from '../types/app';

interface TuitionEstimatorProps {
  lang: Lang;
  courses: CmsCourse[];
  onApplyEstimate: (courseId: string, grade: string, summaryNote: string) => void;
  onPreviewCertificate: (course: CmsCourse) => void;
}

type GradeTier = 'primary' | 'secondary' | 'highschool';
type StudyFormat = 'group' | 'one-on-one';
type TermMonths = 1 | 3 | 6;

function parseVndAmount(priceStr: string): number {
  const digits = priceStr.replace(/[^\d]/g, '');
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 3200000;
}

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}₫`;
}

export function TuitionEstimator({
  lang,
  courses,
  onApplyEstimate,
  onPreviewCertificate,
}: TuitionEstimatorProps) {
  const [gradeTier, setGradeTier] = useState<GradeTier>('secondary');
  const [studyFormat, setStudyFormat] = useState<StudyFormat>('group');
  const [termMonths, setTermMonths] = useState<TermMonths>(3);

  const matchedCourse = useMemo(() => {
    const targetId =
      studyFormat === 'one-on-one'
        ? 'mentoring-1on1'
        : gradeTier === 'primary'
        ? 'foundation-number'
        : gradeTier === 'secondary'
        ? 'secondary-mastery'
        : 'highschool-calculus';

    return courses.find((c) => c.id === targetId) ?? courses[0];
  }, [courses, gradeTier, studyFormat]);

  const estimate = useMemo(() => {
    const monthlyBase = parseVndAmount(matchedCourse?.tuitionVnd ?? '3.200.000₫');
    const discountRate = termMonths === 6 ? 0.1 : termMonths === 3 ? 0.05 : 0;
    const totalSessions = termMonths * 8;
    const grossTotal = monthlyBase * termMonths;
    const savings = Math.round(grossTotal * discountRate);
    const netTotal = grossTotal - savings;
    const perSession = Math.round(netTotal / totalSessions);

    return {
      monthlyBase,
      discountRate,
      totalSessions,
      grossTotal,
      savings,
      netTotal,
      perSession,
    };
  }, [matchedCourse, termMonths]);

  const defaultGradeLabel =
    gradeTier === 'primary' ? 'Lớp 5' : gradeTier === 'secondary' ? 'Lớp 8' : 'Lớp 11';

  const gradeOptions: Array<{ id: GradeTier; labelVi: string; labelEn: string }> = [
    { id: 'primary', labelVi: 'Tiểu học (Lớp 4–5)', labelEn: 'Primary (Grades 4–5)' },
    { id: 'secondary', labelVi: 'THCS (Lớp 6–9)', labelEn: 'Secondary (Grades 6–9)' },
    { id: 'highschool', labelVi: 'THPT (Lớp 10–12)', labelEn: 'High School (Grades 10–12)' },
  ];

  const formatOptions: Array<{ id: StudyFormat; labelVi: string; labelEn: string }> = [
    { id: 'group', labelVi: 'Lớp tiêu chuẩn (1:6 – 1:8)', labelEn: 'Small Cohort (1:6 – 1:8)' },
    { id: 'one-on-one', labelVi: 'Khai vấn chuyên sâu (1-1)', labelEn: '1-on-1 Coaching' },
  ];

  const termOptions: Array<{
    months: TermMonths;
    labelVi: string;
    labelEn: string;
    noteVi: string;
    noteEn: string;
  }> = [
    { months: 1, labelVi: '1 tháng', labelEn: '1 month', noteVi: '8 buổi', noteEn: '8 sessions' },
    {
      months: 3,
      labelVi: '3 tháng',
      labelEn: '3 months',
      noteVi: 'Giảm 5%',
      noteEn: '5% off',
    },
    {
      months: 6,
      labelVi: '6 tháng',
      labelEn: '6 months',
      noteVi: 'Giảm 10%',
      noteEn: '10% off',
    },
  ];

  if (!matchedCourse) return null;

  function handleApply() {
    const courseTitle = lang === 'vi' ? matchedCourse.titleVi : matchedCourse.titleEn;
    const formatText =
      studyFormat === 'one-on-one'
        ? lang === 'vi'
          ? 'Khai vấn 1-1'
          : '1-on-1 Coaching'
        : lang === 'vi'
        ? 'Lớp nhỏ 1:6–1:8'
        : 'Small Cohort';

    const note =
      lang === 'vi'
        ? `Dự toán học phí: ${courseTitle} (${formatText}, kỳ ${termMonths} tháng / ${estimate.totalSessions} buổi — Tổng ${formatVnd(estimate.netTotal)}).`
        : `Tuition estimate: ${courseTitle} (${formatText}, ${termMonths}-month term / ${estimate.totalSessions} sessions — Total ${formatVnd(estimate.netTotal)}).`;

    onApplyEstimate(matchedCourse.id, defaultGradeLabel, note);
  }

  return (
    <div className="mt-12 rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {lang === 'vi'
              ? 'Công cụ dự toán học phí & lộ trình minh bạch'
              : 'Transparent Tuition & Track Estimator'}
          </p>
          <h3 className="text-xl sm:text-2xl font-bold text-[#0B192C] mt-1 inline-flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-[#C8102E] shrink-0" aria-hidden="true" />
            <span>
              {lang === 'vi'
                ? 'Tính dự toán học phí theo khối lớp & mục tiêu'
                : 'Estimate Tuition by Grade Level & Study Format'}
            </span>
          </h3>
        </div>
        <p className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
          {lang === 'vi'
            ? 'Đồng bộ trực tiếp với bảng học phí CMS'
            : 'Synced live with CMS tuition rates'}
        </p>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Interactive Controls (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#0B192C] mb-2.5">
              {lang === 'vi' ? '1. Chọn cấp học của học sinh' : '1. Select student grade tier'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {gradeOptions.map((opt) => {
                const active = gradeTier === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGradeTier(opt.id)}
                    aria-pressed={active}
                    className={`min-h-[44px] px-3.5 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0B192C] border-[#0B192C] text-white'
                        : 'bg-white border-slate-300 text-[#0B192C] hover:border-[#0B192C]'
                    }`}
                  >
                    {lang === 'vi' ? opt.labelVi : opt.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#0B192C] mb-2.5">
              {lang === 'vi' ? '2. Chọn hình thức học' : '2. Select learning format'}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {formatOptions.map((opt) => {
                const active = studyFormat === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setStudyFormat(opt.id)}
                    aria-pressed={active}
                    className={`min-h-[44px] px-4 py-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0B192C] border-[#0B192C] text-white'
                        : 'bg-white border-slate-300 text-[#0B192C] hover:border-[#0B192C]'
                    }`}
                  >
                    {lang === 'vi' ? opt.labelVi : opt.labelEn}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#0B192C] mb-2.5">
              {lang === 'vi' ? '3. Chọn chu kỳ đóng học phí' : '3. Select tuition cycle'}
            </p>
            <div className="grid grid-cols-3 gap-2">
              {termOptions.map((opt) => {
                const active = termMonths === opt.months;
                return (
                  <button
                    key={opt.months}
                    type="button"
                    onClick={() => setTermMonths(opt.months)}
                    aria-pressed={active}
                    className={`min-h-[52px] px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#0B192C] border-[#0B192C] text-white'
                        : 'bg-white border-slate-300 text-[#0B192C] hover:border-[#0B192C]'
                    }`}
                  >
                    <p className="text-xs font-bold whitespace-nowrap">
                      {lang === 'vi' ? opt.labelVi : opt.labelEn}
                    </p>
                    <p
                      className={`font-mono text-[11px] mt-0.5 tabular-nums ${
                        active ? 'text-[#FF6B81]' : 'text-slate-500'
                      }`}
                    >
                      {lang === 'vi' ? opt.noteVi : opt.noteEn}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Live Calculation Summary (5 cols) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="pb-4 border-b border-slate-200">
            <p className="font-mono text-xs text-slate-500 tabular-nums">
              {matchedCourse.index}. {matchedCourse.gradeRange} · {matchedCourse.classSize}
            </p>
            <h4 className="text-base font-bold text-[#0B192C] mt-1 leading-snug">
              {lang === 'vi' ? matchedCourse.titleVi : matchedCourse.titleEn}
            </h4>
          </div>

          <div className="space-y-3">
            <div className="flex items-baseline justify-between gap-3">
              <span className="text-xs text-slate-600">
                {lang === 'vi'
                  ? `Tổng dự toán (${estimate.totalSessions} buổi)`
                  : `Total estimate (${estimate.totalSessions} sessions)`}
              </span>
              <span className="font-mono text-2xl font-bold text-[#0B192C] tabular-nums">
                {formatVnd(estimate.netTotal)}
              </span>
            </div>

            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="text-slate-500">
                {lang === 'vi' ? 'Bình quân mỗi buổi học' : 'Effective rate per session'}
              </span>
              <span className="font-mono font-semibold text-[#0B192C] tabular-nums">
                {formatVnd(estimate.perSession)} / {lang === 'vi' ? 'buổi' : 'session'}
              </span>
            </div>

            {estimate.savings > 0 && (
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-slate-500">
                  {lang === 'vi'
                    ? `Tiết kiệm ưu đãi kỳ ${termMonths} tháng`
                    : `${termMonths}-month cycle savings`}
                </span>
                <span className="font-mono font-semibold text-[#C8102E] tabular-nums">
                  −{formatVnd(estimate.savings)}
                </span>
              </div>
            )}
          </div>

          <ul className="pt-4 border-t border-slate-200 space-y-2 text-xs text-slate-600">
            <li className="flex items-start gap-2">
              <Check className="w-3.5 h-3.5 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {lang === 'vi'
                  ? 'Bao gồm tài khoản Gia sư AI Socratic 24/7 & báo cáo tuần Zalo'
                  : 'Includes 24/7 Socratic AI Tutor & weekly parent Zalo reports'}
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Check className="w-3.5 h-3.5 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {lang === 'vi'
                  ? 'Cam kết hoàn 100% học phí còn lại trong 2 tuần đầu tiên'
                  : '100% refund guarantee on remaining tuition during first 2 weeks'}
              </span>
            </li>
            {matchedCourse.certificate && (
              <li className="flex items-start gap-2">
                <Award className="w-3.5 h-3.5 text-[#0B192C] shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {lang === 'vi' ? 'Cấp Chứng chỉ số: ' : 'Awards Digital Badge: '}
                  <button
                    type="button"
                    onClick={() => onPreviewCertificate(matchedCourse)}
                    className="font-mono font-semibold text-[#0B192C] underline underline-offset-4 hover:text-[#C8102E] cursor-pointer"
                  >
                    {matchedCourse.certificate.code}
                  </button>
                </span>
              </li>
            )}
          </ul>

          <button
            type="button"
            onClick={handleApply}
            className="w-full min-h-[44px] px-5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <span>
              {lang === 'vi'
                ? 'Áp dụng dự toán vào Đặt lịch 1-1'
                : 'Apply Estimate to 1-on-1 Booking'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
