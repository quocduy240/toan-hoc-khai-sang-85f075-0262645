import { useRef, useState } from 'react';
import {
  CalendarCheck,
  GripVertical,
  Layers,
  MessageSquare,
  Phone,
  X,
  CheckCircle2,
  ShieldCheck,
  AlertCircle,
  Loader2,
  Globe,
} from 'lucide-react';
import { STUDIO_COMPANION_DATA } from '../data/content';
import type { Lang } from '../types/app';
import { SupportChatWidget, type SupportChannel } from './SupportChatWidget';
import { DraggableFloatingSurface } from './DraggableFloatingSurface';

interface StudioCompanionDockProps {
  lang: Lang;
  isAdmin?: boolean;
  onOpenCms: () => void;
  onOpenAutopilot: () => void;
  onJumpToBooking: () => void;
}

type CompanionTab = 'rationales' | 'roadmap' | 'ownership' | 'request';

export function StudioCompanionDock({
  lang,
  isAdmin = false,
  onOpenCms,
  onOpenAutopilot,
  onJumpToBooking,
}: StudioCompanionDockProps) {
  const [openPanel, setOpenPanel] = useState<'none' | 'companion' | 'messenger'>('none');
  const [menuOpen, setMenuOpen] = useState(false);
  const [supportChannel, setSupportChannel] = useState<SupportChannel>('zalo');
  const [activeTab, setActiveTab] = useState<CompanionTab>('rationales');

  // Draggable vertical offset (px from bottom, clamped within viewport so launcher never blocks buttons underneath)
  const [launcherBottomPx, setLauncherBottomPx] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('tks-launcher-bottom-px'));
      if (Number.isFinite(saved) && saved >= 16 && saved <= 520) return saved;
    } catch {
      // Ignore storage error
    }
    return 18;
  });
  const [launcherSide, setLauncherSide] = useState<'right' | 'left'>(() => {
    try {
      return localStorage.getItem('tks-launcher-side') === 'left' ? 'left' : 'right';
    } catch {
      return 'right';
    }
  });
  const dragStateRef = useRef<{
    pointerId: number;
    startY: number;
    startX: number;
    origBottom: number;
    moved: boolean;
  } | null>(null);

  function handleLauncherPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragStateRef.current = {
      pointerId: e.pointerId,
      startY: e.clientY,
      startX: e.clientX,
      origBottom: launcherBottomPx,
      moved: false,
    };
  }

  function handleLauncherPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragStateRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const dy = d.startY - e.clientY;
    const dx = Math.abs(e.clientX - d.startX);
    if (Math.abs(dy) > 5 || dx > 5) {
      d.moved = true;
    }
    if (!d.moved) return;
    const maxBottom = typeof window !== 'undefined' ? Math.max(120, window.innerHeight - 130) : 480;
    const nextBottom = Math.round(Math.max(14, Math.min(maxBottom, d.origBottom + dy)));
    setLauncherBottomPx(nextBottom);
    if (typeof window !== 'undefined') {
      const nextSide = e.clientX < window.innerWidth * 0.35 ? 'left' : e.clientX > window.innerWidth * 0.65 ? 'right' : launcherSide;
      if (nextSide !== launcherSide) setLauncherSide(nextSide);
    }
  }

  function handleLauncherPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    const d = dragStateRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    const wasDragged = d.moved;
    dragStateRef.current = null;
    if (wasDragged) {
      try {
        localStorage.setItem('tks-launcher-bottom-px', String(launcherBottomPx));
        localStorage.setItem('tks-launcher-side', launcherSide);
      } catch {
        // Ignore
      }
    }
  }

  // Calm Proposal / Revision Request form
  const [requestType, setRequestType] = useState<'proposal' | 'revision'>('proposal');
  const [contactName, setContactName] = useState('');
  const [contactChannel, setContactChannel] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketCode, setTicketCode] = useState<string | null>(null);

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

  // Viewport-aware menu flip: open downward if launcher was dragged into top half of screen
  const openMenuDownward =
    typeof window !== 'undefined' && launcherBottomPx > window.innerHeight * 0.52;

  return (
    <>
      {/* Unified Draggable Edge Utility Launcher — compact 1-button dock that never blocks content underneath */}
      <div
        style={{ bottom: `${launcherBottomPx}px` }}
        className={`fixed ${launcherSide === 'left' ? 'left-3' : 'right-3'} z-40 flex flex-col ${
          launcherSide === 'left' ? 'items-start' : 'items-end'
        } gap-2`}
      >
        {/* Viewport-Safe Contextual Quick Menu (auto-flips above/below and stays 100% inside viewport) */}
        {menuOpen && (
          <div
            role="menu"
            aria-label={lang === 'vi' ? 'Menu tiện ích nhanh' : 'Quick Utility Menu'}
            className={`${
              openMenuDownward ? 'order-2 mt-1' : 'order-1 mb-1'
            } w-[250px] max-w-[calc(100vw-24px)] bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden`}
          >
            <div className="px-3.5 py-2.5 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold text-[#0F2D52]">
                {lang === 'vi' ? 'Tiện ích & Hỗ trợ nhanh' : 'Quick Support & Studio'}
              </span>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Đóng menu"
                className="w-7 h-7 rounded-md hover:bg-slate-200 text-slate-600 inline-flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="p-1.5 space-y-1">
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSupportChannel('zalo');
                  setOpenPanel('messenger');
                  setMenuOpen(false);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-slate-50 text-left flex items-center gap-2.5 text-xs font-semibold text-[#0F2D52] cursor-pointer"
              >
                <MessageSquare className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate">{lang === 'vi' ? 'Hỗ trợ Zalo / Messenger' : 'Live Support Chat'}</p>
                  <p className="text-[10px] font-normal text-slate-500 truncate">
                    {lang === 'vi' ? 'Phản hồi nhanh 08:00 – 22:00' : 'On-duty 08:00 – 22:00 GMT+7'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setSupportChannel('whatsapp');
                  setOpenPanel('messenger');
                  setMenuOpen(false);
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-emerald-50/60 text-left flex items-center gap-2.5 text-xs font-semibold text-[#15803D] cursor-pointer"
              >
                <Phone className="w-4 h-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate">WhatsApp Quốc tế</p>
                  <p className="text-[10px] font-normal text-slate-500 truncate">
                    {lang === 'vi' ? 'Phụ huynh & HS ở nước ngoài' : 'International advisors'}
                  </p>
                </div>
              </button>

              {isAdmin && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpenPanel('companion');
                    setMenuOpen(false);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-slate-50 text-left flex items-center gap-2.5 text-xs font-semibold text-[#0F2D52] cursor-pointer"
                >
                  <Layers className="w-4 h-4 text-[#0F2D52] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="truncate">{lang === 'vi' ? 'Hồ sơ Thiết kế & Lộ trình' : 'Studio Companion'}</p>
                    <p className="text-[10px] font-normal text-slate-500 truncate">
                      {lang === 'vi' ? 'Minh bạch vận hành & góp ý' : 'Design & roadmap'}
                    </p>
                  </div>
                </button>
              )}

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setMenuOpen(false);
                  onJumpToBooking();
                }}
                className="w-full min-h-[44px] px-3 py-2 rounded-lg hover:bg-slate-50 text-left flex items-center gap-2.5 text-xs font-semibold text-[#0F2D52] cursor-pointer"
              >
                <CalendarCheck className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate">{lang === 'vi' ? 'Đặt lịch kiểm tra ZPD 1-1' : 'Book 1-on-1 Assessment'}</p>
                  <p className="text-[10px] font-normal text-slate-500 truncate">
                    {lang === 'vi' ? 'Miễn phí đánh giá đầu vào' : 'Free diagnostic session'}
                  </p>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Compact Single Draggable Launcher Pill (Drag up/down or left/right edge so it never occludes content) */}
        <div
          onPointerDown={handleLauncherPointerDown}
          onPointerMove={handleLauncherPointerMove}
          onPointerUp={handleLauncherPointerUp}
          onPointerCancel={handleLauncherPointerUp}
          className={`${openMenuDownward ? 'order-1' : 'order-2'} inline-flex items-center rounded-xl bg-[#0F2D52] text-white shadow-lg border border-white/15 overflow-hidden select-none touch-none`}
        >
          <span
            title="Giữ và kéo để dịch chuyển nút hỗ trợ sang vị trí khác"
            className="h-11 px-1.5 bg-white/10 hover:bg-white/20 inline-flex items-center justify-center cursor-grab active:cursor-grabbing text-slate-300"
          >
            <GripVertical className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
          <button
            type="button"
            onClick={() => {
              if (openPanel !== 'none') {
                setOpenPanel('none');
              } else {
                setMenuOpen((v) => !v);
              }
            }}
            aria-expanded={menuOpen || openPanel !== 'none'}
            aria-label={lang === 'vi' ? 'Mở menu hỗ trợ & tiện ích' : 'Open support and utility menu'}
            className="h-11 px-3 sm:px-3.5 bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            {menuOpen || openPanel !== 'none' ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <MessageSquare className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">
              {menuOpen || openPanel !== 'none'
                ? lang === 'vi'
                  ? 'Đóng'
                  : 'Close'
                : lang === 'vi'
                ? 'Hỗ trợ'
                : 'Support'}
            </span>
          </button>
        </div>
      </div>

      {/* Interactive Live Support Chat Window (Draggable on Desktop, Native Bottom Sheet on Smartphone) */}
      <SupportChatWidget
        open={openPanel === 'messenger'}
        lang={lang}
        initialChannel={supportChannel}
        onChannelChange={setSupportChannel}
        onClose={() => setOpenPanel('none')}
        onJumpToBooking={onJumpToBooking}
      />

      {/* Collapsible Draggable Studio Companion Panel (Admin Only) */}
      {isAdmin && (
      <DraggableFloatingSurface
        storageKey="tks-studio-companion"
        isOpen={openPanel === 'companion'}
        onClose={() => setOpenPanel('none')}
        title={
          lang === 'vi'
            ? 'Studio Companion · Minh bạch Thiết kế & Vận hành'
            : 'Studio Companion · Design, Domain & Ownership'
        }
        subtitle="toankhaisang.app · Trao Trí Thức - Gửi Yêu Thương"
        defaultWidth={470}
        expandedWidth={640}
        initialCorner="bottom-right"
        zIndexClass="z-50"
      >
        <div className="flex flex-col max-h-[68dvh]">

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
                      ? 'bg-white text-[#0F2D52] shadow-sm'
                      : 'text-slate-600 hover:text-[#0F2D52]'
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
                    <p className="text-xs font-semibold text-[#0F2D52]">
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
                    className="min-h-[40px] px-3 rounded-lg border border-slate-300 hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] transition-colors cursor-pointer"
                  >
                    {lang === 'vi' ? 'Mở Quản trị CMS' : 'Open CMS'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setOpenPanel('none');
                      onOpenAutopilot();
                    }}
                    className="min-h-[40px] px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-xs font-semibold text-white transition-colors cursor-pointer"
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
                        <p className="text-xs font-semibold text-[#0F2D52]">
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
                  <div className="flex items-center gap-2 text-xs font-bold text-[#0F2D52]">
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
                        <span className="font-mono font-semibold text-[#0F2D52]">{d.domain}</span>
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
                    <ShieldCheck className="w-4 h-4 text-[#0F2D52] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="text-xs font-semibold text-[#0F2D52]">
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
                    <div className="flex items-center gap-2 text-[#0F2D52]">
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
                      className="text-xs font-semibold text-[#0F2D52] underline underline-offset-4 cursor-pointer"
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
                            ? 'bg-white text-[#0F2D52] shadow-sm'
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
                            ? 'bg-white text-[#0F2D52] shadow-sm'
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
                      <label htmlFor="st-name" className="block text-xs font-semibold text-[#0F2D52] mb-1">
                        {lang === 'vi' ? 'Tên người phụ trách *' : 'Your Name *'}
                      </label>
                      <input
                        id="st-name"
                        type="text"
                        maxLength={80}
                        value={contactName}
                        onChange={(e) => setContactName(e.target.value)}
                        placeholder={lang === 'vi' ? 'Ví dụ: Thầy Minh Quân' : 'e.g., Minh Quan'}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                      />
                    </div>

                    <div>
                      <label htmlFor="st-channel" className="block text-xs font-semibold text-[#0F2D52] mb-1">
                        {lang === 'vi'
                          ? 'Zalo, WhatsApp hoặc Email nhận phản hồi *'
                          : 'Zalo, WhatsApp or Email *'}
                      </label>
                      <input
                        id="st-channel"
                        type="text"
                        maxLength={80}
                        value={contactChannel}
                        onChange={(e) => setContactChannel(e.target.value)}
                        placeholder={
                          lang === 'vi'
                            ? 'Số Zalo / WhatsApp (+84...) hoặc email'
                            : 'WhatsApp (+...), Zalo or email'
                        }
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                      />
                    </div>

                    <div>
                      <label htmlFor="st-details" className="block text-xs font-semibold text-[#0F2D52] mb-1">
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
                        className="w-full p-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52] resize-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[42px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-60 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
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
      </DraggableFloatingSurface>
      )}
    </>
  );
}
