import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Award,
  Check,
  Copy,
  Download,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { CmsCourse, Lang } from '../types/app';

interface CertificateVerificationModalProps {
  open: boolean;
  initialTab: 'preview' | 'verify';
  course: CmsCourse | null;
  courses: CmsCourse[];
  lang: Lang;
  onClose: () => void;
  onSelectCourse: (courseId: string) => void;
}

function escapeXml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function CertificateVerificationModal({
  open,
  initialTab,
  course,
  courses,
  lang,
  onClose,
  onSelectCourse,
}: CertificateVerificationModalProps) {
  const [activeTab, setActiveTab] = useState<'preview' | 'verify'>(initialTab);
  const [sampleRecipient, setSampleRecipient] = useState<string>('Nguyễn Minh Khôi');
  const [copiedId, setCopiedId] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const [lookupInput, setLookupInput] = useState<string>('');
  const [lookupAttempted, setLookupAttempted] = useState(false);
  const [verifiedCourse, setVerifiedCourse] = useState<CmsCourse | null>(null);

  const activeCourse = course ?? courses.find((c) => Boolean(c.certificate)) ?? courses[0] ?? null;

  useEffect(() => {
    if (!open) return;
    setActiveTab(initialTab);
    setCopiedId(false);
    setDownloaded(false);
    if (course?.certificate) {
      setLookupInput(`${course.certificate.code}-2026`);
      setVerifiedCourse(course);
      setLookupAttempted(false);
    } else {
      setLookupInput('');
      setVerifiedCourse(null);
      setLookupAttempted(false);
    }
  }, [open, initialTab, course]);

  if (!open || !activeCourse || !activeCourse.certificate) return null;

  const cert = activeCourse.certificate;
  const fullCredentialId = `${cert.code}-2026`;
  const displayRecipient =
    sampleRecipient.trim() || (lang === 'vi' ? 'Học sinh Toán Học Khai Sáng' : 'Enrolled Student');

  function handleCopyId(code: string) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedId(true);
    window.setTimeout(() => setCopiedId(false), 2200);
  }

  function handleDownloadSvg() {
    const title = lang === 'vi' ? cert.titleVi : cert.titleEn;
    const courseName = `${activeCourse.index}. ${
      lang === 'vi' ? activeCourse.titleVi : activeCourse.titleEn
    } · ${activeCourse.gradeRange}`;
    const criteria = lang === 'vi' ? cert.criteriaVi : cert.criteriaEn;
    const council =
      lang === 'vi'
        ? 'Hội đồng Học thuật & Sư phạm Toán Tư duy'
        : 'Academic Council of Mathematical Thinking';
    const awardedLabel =
      lang === 'vi'
        ? 'CHỨNG NHẬN HOÀN THÀNH XUẤT SẮC CHƯƠNG TRÌNH'
        : 'VERIFIED CERTIFICATE OF COMPLETION';

    const svgMarkup = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="800" viewBox="0 0 1200 800">
  <rect width="1200" height="800" fill="#F8FAFC"/>
  <rect x="44" y="44" width="1112" height="712" rx="16" fill="#FFFFFF" stroke="#0F2D52" stroke-width="2"/>
  <rect x="64" y="64" width="1072" height="672" rx="10" fill="none" stroke="#CBD5E1" stroke-width="1"/>
  <rect x="64" y="64" width="1072" height="10" fill="#0F2D52"/>
  <text x="110" y="148" font-family="sans-serif" font-size="28" font-weight="700" fill="#0F2D52">Toán Học Khai Sáng</text>
  <text x="110" y="180" font-family="sans-serif" font-size="16" fill="#64748B">${escapeXml(council)} · Trao Trí Thức - Gửi Yêu Thương</text>
  <text x="1090" y="148" text-anchor="end" font-family="monospace" font-size="18" font-weight="700" fill="#C8102E">${escapeXml(fullCredentialId)}</text>
  <line x1="110" y1="215" x2="1090" y2="215" stroke="#E2E8F0" stroke-width="1"/>
  <text x="110" y="275" font-family="monospace" font-size="15" font-weight="600" fill="#C8102E">${escapeXml(awardedLabel)}</text>
  <text x="110" y="340" font-family="sans-serif" font-size="44" font-weight="700" fill="#0F2D52">${escapeXml(displayRecipient)}</text>
  <text x="110" y="410" font-family="sans-serif" font-size="30" font-weight="700" fill="#0F2D52">${escapeXml(title)}</text>
  <text x="110" y="454" font-family="sans-serif" font-size="18" fill="#475569">${escapeXml(courseName)}</text>
  <rect x="110" y="505" width="980" height="105" rx="8" fill="#F8FAFC" stroke="#E2E8F0" stroke-width="1"/>
  <text x="136" y="542" font-family="sans-serif" font-size="15" font-weight="700" fill="#0F2D52">${escapeXml(lang === 'vi' ? 'Tiêu chuẩn cấp chứng chỉ:' : 'Issuance Criteria:')}</text>
  <text x="136" y="576" font-family="sans-serif" font-size="16" fill="#334155">${escapeXml(criteria)}</text>
  <line x1="110" y1="658" x2="1090" y2="658" stroke="#E2E8F0" stroke-width="1"/>
  <text x="110" y="698" font-family="monospace" font-size="15" fill="#475569">Credential ID: ${escapeXml(fullCredentialId)}</text>
  <text x="1090" y="698" text-anchor="end" font-family="sans-serif" font-size="15" fill="#64748B">toankhaisang.app</text>
</svg>`;

    const blob = new Blob([svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fullCredentialId.toLowerCase()}-certificate.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloaded(true);
    window.setTimeout(() => setDownloaded(false), 2600);
  }

  function handleVerifyCode(rawCode?: string) {
    const query = (rawCode ?? lookupInput).trim().toUpperCase();
    setLookupInput(query);
    setLookupAttempted(true);
    const match = courses.find((c) => {
      if (!c.certificate) return false;
      const base = c.certificate.code.toUpperCase();
      return query === base || query === `${base}-2026`;
    });
    setVerifiedCourse(match ?? null);
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2D52]/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cert-modal-title"
    >
      <div className="w-full max-w-2xl max-h-[90vh] bg-white rounded-xl border border-slate-200 flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] text-slate-500 tabular-nums">
              {lang === 'vi'
                ? 'Hệ thống Chứng chỉ số (Digital Badge)'
                : 'Digital Credential System'}{' '}
              · {cert.code}
            </p>
            <h2 id="cert-modal-title" className="text-base sm:text-lg font-bold text-[#0F2D52] mt-0.5">
              {activeTab === 'preview'
                ? lang === 'vi'
                  ? cert.titleVi
                  : cert.titleEn
                : lang === 'vi'
                ? 'Tra cứu & Xác thực Chứng chỉ số'
                : 'Verify Digital Credential ID'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'vi' ? 'Đóng cửa sổ chứng chỉ' : 'Close certificate modal'}
            className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-[#0F2D52] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="px-6 py-3 bg-[#F8FAFC] border-b border-slate-200 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'preview'
                ? 'bg-[#0F2D52] text-white'
                : 'text-slate-600 hover:text-[#0F2D52] hover:bg-white'
            }`}
          >
            {lang === 'vi' ? 'Xem mẫu & Tải về' : 'Preview & Download'}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('verify')}
            className={`min-h-[36px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'verify'
                ? 'bg-[#0F2D52] text-white'
                : 'text-slate-600 hover:text-[#0F2D52] hover:bg-white'
            }`}
          >
            {lang === 'vi' ? 'Tra cứu mã xác thực' : 'Verify Credential ID'}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 bg-[#F8FAFC]">
          {activeTab === 'preview' ? (
            <div className="space-y-5">
              {/* Recipient Personalization Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <label
                  htmlFor="sample-recipient-input"
                  className="text-xs font-semibold text-[#0F2D52] whitespace-nowrap shrink-0"
                >
                  {lang === 'vi' ? 'Tên hiển thị mẫu:' : 'Sample student name:'}
                </label>
                <input
                  id="sample-recipient-input"
                  type="text"
                  value={sampleRecipient}
                  onChange={(e) => setSampleRecipient(e.target.value)}
                  maxLength={60}
                  placeholder={lang === 'vi' ? 'Nhập tên học sinh...' : 'Enter student name...'}
                  className="flex-1 min-h-[40px] px-3.5 rounded-lg bg-white border border-slate-300 text-sm text-[#0F2D52] focus:outline-none focus:border-[#0F2D52]"
                />
              </div>

              {/* Crisp Academic Certificate Card Frame */}
              <div className="bg-white border border-slate-300 rounded-lg p-6 sm:p-8 space-y-5">
                <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
                  <div>
                    <p className="font-display text-sm font-bold tracking-tight text-[#0F2D52]">
                      Toán Học Khai Sáng
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {lang === 'vi'
                        ? 'Hội đồng Học thuật & Sư phạm Toán Tư duy'
                        : 'Academic Council of Mathematical Thinking'}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-lg bg-[#0F2D52] text-white flex items-center justify-center shrink-0">
                    <Award className="w-5 h-5 text-[#FF6B81]" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-xs text-slate-500">
                    {lang === 'vi'
                      ? 'Chứng nhận học sinh đã hoàn thành xuất sắc chương trình'
                      : 'Awarded for verified completion of'}
                  </p>
                  <p className="font-display text-2xl font-bold text-[#C8102E] leading-tight">
                    {displayRecipient}
                  </p>
                  <p className="font-display text-lg font-bold text-[#0F2D52] leading-snug pt-1">
                    {lang === 'vi' ? cert.titleVi : cert.titleEn}
                  </p>
                  <p className="text-xs text-slate-600">
                    {activeCourse.index}.{' '}
                    {lang === 'vi' ? activeCourse.titleVi : activeCourse.titleEn} ·{' '}
                    {activeCourse.gradeRange}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-200 space-y-1.5 text-xs">
                  <p className="font-semibold text-[#0F2D52]">
                    {lang === 'vi' ? 'Tiêu chuẩn cấp chứng chỉ:' : 'Issuance Criteria:'}
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    {lang === 'vi' ? cert.criteriaVi : cert.criteriaEn}
                  </p>
                </div>

                <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-500 tabular-nums">
                  <span>ID: {fullCredentialId}</span>
                  <span>
                    {lang === 'vi'
                      ? 'Xác thực trực tuyến & gửi bản PDF qua Zalo phụ huynh'
                      : 'Verifiable ID & PDF copy delivered via Parent Zalo'}
                  </span>
                </div>
              </div>

              {/* Action Utilities: Copy ID + Download SVG */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  {downloaded ? (
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {downloaded
                      ? lang === 'vi'
                        ? 'Đã tải chứng chỉ mẫu (.SVG)'
                        : 'Sample Downloaded (.SVG)'
                      : lang === 'vi'
                      ? 'Tải bản chứng chỉ mẫu (.SVG)'
                      : 'Download Sample (.SVG)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyId(fullCredentialId)}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  {copiedId ? (
                    <Check className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>
                    {copiedId
                      ? lang === 'vi'
                        ? 'Đã sao chép mã'
                        : 'Code Copied'
                      : lang === 'vi'
                      ? `Sao chép mã ${fullCredentialId}`
                      : `Copy ${fullCredentialId}`}
                  </span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleVerifyCode();
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <label htmlFor="credential-lookup-input" className="sr-only">
                  {lang === 'vi' ? 'Nhập mã chứng chỉ' : 'Enter credential ID'}
                </label>
                <input
                  id="credential-lookup-input"
                  type="text"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value)}
                  placeholder="THKS-C02-2026"
                  className="flex-1 min-h-[44px] px-4 rounded-lg bg-white border border-slate-300 font-mono text-sm text-[#0F2D52] focus:outline-none focus:border-[#0F2D52]"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Search className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Kiểm tra mã' : 'Verify ID'}</span>
                </button>
              </form>

              {/* Quick Sample Credential IDs */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500">
                  {lang === 'vi' ? 'Mã thử nhanh:' : 'Quick test codes:'}
                </span>
                {courses
                  .filter((c) => Boolean(c.certificate))
                  .map((c) => {
                    const code = `${c.certificate!.code}-2026`;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => handleVerifyCode(code)}
                        className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:border-[#0F2D52] font-mono text-[11px] text-[#0F2D52] cursor-pointer transition-colors"
                      >
                        {code}
                      </button>
                    );
                  })}
              </div>

              {/* Verification Result */}
              {verifiedCourse && verifiedCourse.certificate ? (
                <div className="bg-white border border-slate-300 rounded-xl p-6 space-y-4">
                  <div className="flex items-start gap-3 pb-4 border-b border-slate-200">
                    <ShieldCheck className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-[#C8102E]">
                        {lang === 'vi'
                          ? 'Hợp lệ · Chứng chỉ được xác thực trong hệ thống'
                          : 'Valid · Verified Official Credential'}
                      </p>
                      <h3 className="text-base font-bold text-[#0F2D52] mt-1">
                        {lang === 'vi'
                          ? verifiedCourse.certificate.titleVi
                          : verifiedCourse.certificate.titleEn}
                      </h3>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div>
                      <p className="text-slate-500">
                        {lang === 'vi' ? 'Mã định danh' : 'Credential ID'}
                      </p>
                      <p className="font-mono font-semibold text-[#0F2D52] mt-0.5 tabular-nums">
                        {verifiedCourse.certificate.code}-2026
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">
                        {lang === 'vi' ? 'Chương trình đào tạo' : 'Associated Program'}
                      </p>
                      <p className="font-semibold text-[#0F2D52] mt-0.5">
                        {lang === 'vi' ? verifiedCourse.titleVi : verifiedCourse.titleEn} (
                        {verifiedCourse.gradeRange})
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 text-xs">
                    <p className="font-semibold text-[#0F2D52]">
                      {lang === 'vi' ? 'Chuẩn năng lực đầu ra:' : 'Verified Competency Criteria:'}
                    </p>
                    <p className="text-slate-600 mt-1 leading-relaxed">
                      {lang === 'vi'
                        ? verifiedCourse.certificate.criteriaVi
                        : verifiedCourse.certificate.criteriaEn}
                    </p>
                  </div>
                </div>
              ) : lookupAttempted ? (
                <div className="bg-white border border-slate-300 rounded-xl p-5 text-xs text-slate-700 space-y-1.5">
                  <p className="font-semibold text-[#C8102E]">
                    {lang === 'vi'
                      ? 'Không tìm thấy mã chứng chỉ này trong danh mục học thuật'
                      : 'Credential code not found in registry'}
                  </p>
                  <p className="text-slate-600 leading-relaxed">
                    {lang === 'vi'
                      ? 'Vui lòng kiểm tra lại định dạng mã (ví dụ: THKS-C01-2026 đến THKS-C04-2026) hoặc chọn một mã thử nhanh ở trên.'
                      : 'Please verify the format (e.g. THKS-C01-2026 through THKS-C04-2026) or pick a sample ID above.'}
                  </p>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl p-5 text-xs text-slate-600 leading-relaxed">
                  {lang === 'vi'
                    ? 'Nhập mã chứng chỉ trên bản PDF gửi qua Zalo phụ huynh (định dạng THKS-C0X-2026) để kiểm tra chuẩn năng lực đầu ra và chương trình đào tạo tương ứng.'
                    : 'Enter the credential code from the Parent Zalo PDF (format THKS-C0X-2026) to verify the curriculum standard and graduation criteria.'}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-200 bg-white flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-lg border border-slate-300 text-xs font-semibold text-[#0F2D52] hover:bg-slate-50 cursor-pointer"
          >
            {lang === 'vi' ? 'Đóng' : 'Close'}
          </button>
          <button
            type="button"
            onClick={() => {
              const target = (activeTab === 'verify' && verifiedCourse) || activeCourse;
              onClose();
              onSelectCourse(target.id);
            }}
            className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <span>
              {lang === 'vi' ? 'Đăng ký lộ trình nhận chứng chỉ này' : 'Enroll for This Credential'}
            </span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
