import { useState } from 'react';
import {
  Layers,
  MessageSquare,
  X,
  CheckCircle2,
  Copy,
  Check,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Globe,
} from 'lucide-react';
import { STUDIO_COMPANION_DATA } from '../data/content';
import type { Lang } from '../types/app';

interface StudioCompanionDockProps {
  lang: Lang;
  onOpenCms: () => void;
  onOpenAutopilot: () => void;
}

type CompanionTab = 'rationales' | 'roadmap' | 'ownership' | 'request';

export function StudioCompanionDock({
  lang,
  onOpenCms,
  onOpenAutopilot,
}: StudioCompanionDockProps) {
  const [openPanel, setOpenPanel] = useState<'none' | 'companion' | 'messenger'>('none');
  const [activeTab, setActiveTab] = useState<CompanionTab>('rationales');

  // Calm Proposal / Revision Request form
  const [requestType, setRequestType] = useState<'proposal' | 'revision'>('proposal');
  const [contactName, setContactName] = useState('');
  const [contactChannel, setContactChannel] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketCode, setTicketCode] = useState<string | null>(null);

  // Zalo / Messenger quick message template
  const [zaloCopied, setZaloCopied] = useState(false);
  const [selectedChannel, setSelectedChannel] = useState<'zalo' | 'messenger'>('zalo');

  const quickTemplate =
    lang === 'vi'
      ? 'Xin chào Toán Học Khai Sáng, phụ huynh muốn đăng ký buổi đánh giá năng lực Toán tư duy 1-1 miễn phí và tìm hiểu Gia sư AI 24/7 cho con.'
      : 'Hello Toán Học Khai Sáng, I would like to schedule a complimentary 1-on-1 math diagnostic assessment and learn about the 24/7 AI Tutor.';

  async function handleCopyQuickMessage() {
    try {
      await navigator.clipboard.writeText(quickTemplate);
      setZaloCopied(true);
      setTimeout(() => setZaloCopied(false), 2500);
    } catch {
      setZaloCopied(false);
    }
  }

  async function handleSubmitStudioRequest(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (contactName.trim().length < 2 || contactChannel.trim().length < 5) {
      setError(
        lang === 'vi'
          ? 'Vui lòng nhập họ tên và số Zalo hoặc Email nhận phản hồi.'
          : 'Please enter your name and Zalo or Email contact.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/studio-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          requestType,
          contactName: contactName.trim(),
          contactChannel: contactChannel.trim(),
          details: details.trim(),
        }),
      });
      const data = (await res.json()) as { ticketCode?: string; error?: string };
      if (!res.ok || !data.ticketCode) {
        throw new Error(data.error || 'Không thể gửi yêu cầu.');
      }
      setTicketCode(data.ticketCode);
      setDetails('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi kết nối.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      {/* Compact Bottom-Right Dock Triggers — strictly compact so mobile sticky total stays well under 15% */}
      <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setOpenPanel(openPanel === 'messenger' ? 'none' : 'messenger')}
          aria-expanded={openPanel === 'messenger'}
          className="h-11 px-3.5 rounded-lg bg-white text-[#0B192C] border border-slate-300 shadow-sm hover:border-[#0B192C] text-xs font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <MessageSquare className="w-4 h-4 text-[#0B192C]" aria-hidden="true" />
          <span>Zalo · Messenger</span>
        </button>

        <button
          type="button"
          onClick={() => setOpenPanel(openPanel === 'companion' ? 'none' : 'companion')}
          aria-expanded={openPanel === 'companion'}
          className="h-11 px-4 rounded-lg bg-[#0B192C] hover:bg-[#132844] text-white border border-white/15 shadow-sm text-xs font-semibold transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Layers className="w-4 h-4" aria-hidden="true" />
          <span>{lang === 'vi' ? 'Hồ sơ Thiết kế' : 'Studio Companion'}</span>
        </button>
      </div>

      {/* Zalo / Messenger In-App Quick Connect Sheet */}
      {openPanel === 'messenger' && (
        <div
          role="dialog"
          aria-label="Zalo & Messenger Quick Connect"
          className="fixed bottom-18 right-4 left-4 sm:left-auto sm:w-[390px] z-40 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <p className="text-xs text-slate-500">
                {lang === 'vi' ? 'Kết nối nhanh với bộ phận học vụ' : 'Direct Admissions Channels'}
              </p>
              <h3 className="text-sm font-bold text-[#0B192C]">Zalo OA &amp; Facebook Messenger</h3>
            </div>
            <button
              type="button"
              onClick={() => setOpenPanel('none')}
              aria-label="Close"
              className="w-8 h-8 rounded-md hover:bg-slate-100 flex items-center justify-center text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setSelectedChannel('zalo')}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  selectedChannel === 'zalo'
                    ? 'bg-white text-[#0B192C] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                Zalo Official Account
              </button>
              <button
                type="button"
                onClick={() => setSelectedChannel('messenger')}
                className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  selectedChannel === 'messenger'
                    ? 'bg-white text-[#0B192C] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B192C]'
                }`}
              >
                Messenger Fanpage
              </button>
            </div>

            <div className="p-3.5 bg-[#F8FAFC] border border-slate-200 rounded-lg space-y-1.5 text-xs">
              <p className="font-semibold text-[#0B192C]">
                {selectedChannel === 'zalo'
                  ? 'Zalo OA: @toanhockhaisang'
                  : 'Messenger: m.me/toanhockhaisang'}
              </p>
              <p className="text-slate-600">
                {lang === 'vi'
                  ? 'Khung giờ tư vấn trực tiếp: 08:00 – 21:30 hàng ngày · Gia sư AI hỗ trợ tự động 24/7.'
                  : 'Live advisors: 08:00 – 21:30 daily · AI Math Tutor available 24/7.'}
              </p>
            </div>

            <div>
              <p className="text-xs font-semibold text-[#0B192C] mb-1.5">
                {lang === 'vi' ? 'Tin nhắn mẫu gửi nhanh:' : 'Ready-to-send inquiry message:'}
              </p>
              <div className="p-3 bg-white border border-slate-200 rounded-lg text-xs text-slate-700 leading-relaxed">
                {quickTemplate}
              </div>
            </div>

            <button
              type="button"
              onClick={handleCopyQuickMessage}
              className="w-full min-h-[42px] px-4 rounded-lg bg-[#0B192C] hover:bg-[#132844] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              {zaloCopied ? (
                <>
                  <Check className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Đã sao chép tin nhắn mẫu' : 'Message template copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {lang === 'vi'
                      ? `Sao chép mẫu gửi qua ${selectedChannel === 'zalo' ? 'Zalo OA' : 'Messenger'}`
                      : `Copy message for ${selectedChannel === 'zalo' ? 'Zalo OA' : 'Messenger'}`}
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Studio Companion Dock Panel (Zero FOMO red clocks) */}
      {openPanel === 'companion' && (
        <div
          role="dialog"
          aria-label="Studio Companion Dock"
          className="fixed bottom-18 right-4 left-4 sm:left-auto sm:w-[470px] max-h-[80vh] z-40 bg-white border border-slate-200 rounded-xl shadow-lg flex flex-col overflow-hidden"
        >
          {/* Header */}
          <div className="px-5 py-4 bg-[#0B192C] text-white flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="font-mono text-[11px] text-slate-300 truncate">
                demoweb-0262645.duyvo.win · YTK-2026-2645
              </p>
              <h3 className="text-sm font-bold text-white mt-0.5 truncate">
                {lang === 'vi'
                  ? 'Studio Companion · Minh bạch Thiết kế & Vận hành'
                  : 'Studio Companion · Design, Domain & Ownership'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setOpenPanel('none')}
              aria-label="Close Studio Companion"
              className="w-8 h-8 rounded-md hover:bg-white/10 flex items-center justify-center text-white shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 4-Tab Segmented Switcher */}
          <div className="px-4 py-2.5 border-b border-slate-200 bg-[#F8FAFC] overflow-x-auto">
            <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
              {(
                [
                  { id: 'rationales', vi: '3 Lý do', en: '3 Rationales' },
                  { id: 'roadmap', vi: 'Lộ trình 3–4 tuần', en: '3–4 Wk Plan' },
                  { id: 'ownership', vi: 'Tên miền & Cam kết', en: 'Domain & Terms' },
                  { id: 'request', vi: 'Đề xuất / Sửa', en: 'Proposal / Edit' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-white text-[#0B192C] shadow-sm'
                      : 'text-slate-600 hover:text-[#0B192C]'
                  }`}
                >
                  {lang === 'vi' ? tab.vi : tab.en}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Body */}
          <div className="flex-1 overflow-y-auto p-5">
            {activeTab === 'rationales' && (
              <div className="space-y-4">
                {STUDIO_COMPANION_DATA.rationales.map((r) => (
                  <div key={r.index} className="pb-4 border-b border-slate-200 last:border-b-0 last:pb-0">
                    <p className="text-xs font-semibold text-[#0B192C]">
                      <span className="font-mono text-[#C8102E] mr-2">{r.index}.</span>
                      {lang === 'vi' ? r.titleVi : r.titleEn}
                    </p>
                    <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                      {lang === 'vi' ? r.bodyVi : r.bodyEn}
                    </p>
                  </div>
                ))}
                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPanel('none');
                      onOpenCms();
                    }}
                    className="min-h-[40px] px-3 rounded-lg border border-slate-300 hover:border-[#0B192C] text-xs font-semibold text-[#0B192C] transition-colors cursor-pointer"
                  >
                    {lang === 'vi' ? 'Mở Quản trị CMS' : 'Open CMS'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPanel('none');
                      onOpenAutopilot();
                    }}
                    className="min-h-[40px] px-3 rounded-lg bg-[#0B192C] hover:bg-[#132844] text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    {lang === 'vi' ? 'Mở AI Auto-Pilot' : 'Open AI Auto-Pilot'}
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'roadmap' && (
              <div className="divide-y divide-slate-200">
                {STUDIO_COMPANION_DATA.roadmap.map((item) => (
                  <div key={item.step} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                    <span className="font-mono text-xs font-semibold text-[#C8102E] tabular-nums shrink-0 mt-0.5">
                      {item.step}.
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-[#0B192C]">
                          {lang === 'vi' ? item.phaseVi : item.phaseEn}
                        </p>
                        <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                          {lang === 'vi' ? item.durationVi : item.durationEn}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {lang === 'vi' ? item.detailVi : item.detailEn}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'ownership' && (
              <div className="space-y-4">
                {/* Domain & 5-10M VND Budget Advisory */}
                <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0B192C]">
                    <Globe className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                    <span>
                      {lang === 'vi'
                        ? STUDIO_COMPANION_DATA.budgetAndDomain.budgetTierVi
                        : STUDIO_COMPANION_DATA.budgetAndDomain.budgetTierEn}
                    </span>
                  </div>
                  <div className="divide-y divide-slate-200 text-xs">
                    {STUDIO_COMPANION_DATA.budgetAndDomain.suggestedDomains.map((d) => (
                      <div key={d.domain} className="py-1.5 flex items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-[#0B192C]">{d.domain}</span>
                        <span className="text-[11px] text-slate-600 text-right">
                          {lang === 'vi' ? d.noteVi : d.noteEn}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed pt-1">
                    {lang === 'vi'
                      ? STUDIO_COMPANION_DATA.budgetAndDomain.annualOpsVi
                      : STUDIO_COMPANION_DATA.budgetAndDomain.annualOpsEn}
                  </p>
                </div>

                {STUDIO_COMPANION_DATA.guarantees.map((g, idx) => (
                  <div
                    key={idx}
                    className="flex items-start gap-3 pb-3 border-b border-slate-200 last:border-b-0 last:pb-0"
                  >
                    <ShieldCheck className="w-4 h-4 text-[#0B192C] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-[#0B192C]">
                        {lang === 'vi' ? g.titleVi : g.titleEn}
                      </p>
                      <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                        {lang === 'vi' ? g.detailVi : g.detailEn}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {activeTab === 'request' && (
              <div>
                {ticketCode ? (
                  <div className="p-4 bg-[#F8FAFC] border border-slate-200 rounded-lg space-y-3">
                    <div className="flex items-center gap-2 text-[#0B192C]">
                      <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                      <p className="text-sm font-bold">
                        {lang === 'vi' ? 'Đã ghi nhận yêu cầu của bạn' : 'Request Recorded'}
                      </p>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {lang === 'vi' ? 'Mã theo dõi hồ sơ:' : 'Tracking reference:'}{' '}
                      <span className="font-mono font-semibold text-[#C8102E]">{ticketCode}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => setTicketCode(null)}
                      className="text-xs font-semibold text-[#0B192C] underline underline-offset-4 cursor-pointer"
                    >
                      {lang === 'vi' ? 'Gửi yêu cầu khác' : 'Submit another note'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitStudioRequest} className="space-y-3.5">
                    <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() => setRequestType('proposal')}
                        className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          requestType === 'proposal'
                            ? 'bg-white text-[#0B192C] shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        {lang === 'vi' ? 'Nhận Đề xuất Triển khai' : 'Request Proposal'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setRequestType('revision')}
                        className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                          requestType === 'revision'
                            ? 'bg-white text-[#0B192C] shadow-sm'
                            : 'text-slate-600'
                        }`}
                      >
                        {lang === 'vi' ? 'Gửi Ghi chú Chỉnh sửa' : 'Request Revision'}
                      </button>
                    </div>

                    {error && (
                      <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                        <AlertCircle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{error}</span>
                      </div>
                    )}

                    <div>
                      <label htmlFor="st-name" className="block text-xs font-semibold text-[#0B192C] mb-1">
                        {lang === 'vi' ? 'Tên người phụ trách *' : 'Your Name *'}
                      </label>
                      <input
                        id="st-name"
                        type="text"
                        maxLength={80}
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder={lang === 'vi' ? 'Ví dụ: Thầy Minh Quân' : 'e.g., Minh Quan'}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0B192C]"
                      />
                    </div>

                    <div>
                      <label htmlFor="st-channel" className="block text-xs font-semibold text-[#0B192C] mb-1">
                        {lang === 'vi' ? 'Zalo hoặc Email nhận phản hồi *' : 'Zalo or Email *'}
                      </label>
                      <input
                        id="st-channel"
                        type="text"
                        maxLength={80}
                        value={contactChannel}
                        onChange={(e) => setContactChannel(e.target.value)}
                        placeholder={lang === 'vi' ? 'Số Zalo hoặc địa chỉ email' : 'Zalo number or email'}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0B192C]"
                      />
                    </div>

                    <div>
                      <label htmlFor="st-details" className="block text-xs font-semibold text-[#0B192C] mb-1">
                        {requestType === 'proposal'
                          ? lang === 'vi'
                            ? 'Mục tiêu ưu tiên & nhu cầu tên miền khi triển khai'
                            : 'Primary launch priorities & domain preference'
                          : lang === 'vi'
                          ? 'Hạng mục muốn điều chỉnh về nội dung hoặc bố cục'
                          : 'Requested content or layout adjustments'}
                      </label>
                      <textarea
                        id="st-details"
                        rows={3}
                        maxLength={500}
                        value={details}
                        onChange={(e) => setDetails(e.target.value)}
                        className="w-full p-2.5 rounded-lg border border-slate-300 text-xs text-[#0B192C] resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[42px] px-4 rounded-lg bg-[#0B192C] hover:bg-[#132844] disabled:opacity-60 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      {submitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                      <span>
                        {requestType === 'proposal'
                          ? lang === 'vi'
                            ? 'Gửi yêu cầu Đề xuất (Không ràng buộc)'
                            : 'Send Calm Proposal Request'
                          : lang === 'vi'
                          ? 'Gửi danh sách Chỉnh sửa'
                          : 'Submit Revision Notes'}
                      </span>
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
