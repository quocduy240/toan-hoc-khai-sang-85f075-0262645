import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Send,
  X,
} from 'lucide-react';
import type { Lang } from '../types/app';

export type SupportChannel = 'zalo' | 'messenger' | 'whatsapp';

interface SupportChatWidgetProps {
  open: boolean;
  lang: Lang;
  initialChannel?: SupportChannel;
  onChannelChange?: (channel: SupportChannel) => void;
  onClose: () => void;
  onJumpToBooking: () => void;
}

interface AdvisorProfile {
  id: SupportChannel;
  initials: string;
  nameVi: string;
  nameEn: string;
  roleVi: string;
  roleEn: string;
  channelLabel: string;
  handle: string;
  waPhoneDigits?: string;
  shiftVi: string;
  shiftEn: string;
  responseVi: string;
  responseEn: string;
  greetingVi: string;
  greetingEn: string;
}

interface ChatEntry {
  id: string;
  sender: 'advisor' | 'user';
  advisorId?: SupportChannel;
  text: string;
  time: string;
}

const ON_DUTY_ADVISORS: AdvisorProfile[] = [
  {
    id: 'zalo',
    initials: 'MT',
    nameVi: 'Cô Minh Thư',
    nameEn: 'Ms. Minh Thu',
    roleVi: 'Tư vấn Học vụ · Đánh giá 1-1',
    roleEn: 'Academic Advisor · 1-on-1 Placement',
    channelLabel: 'Zalo OA',
    handle: '@toanhockhaisang',
    shiftVi: 'Đang trực Zalo (08:00 – 21:30)',
    shiftEn: 'On duty via Zalo (08:00 – 21:30)',
    responseVi: '~3 phút',
    responseEn: '~3 min',
    greetingVi:
      'Xin chào quý phụ huynh và học sinh! Cô Minh Thư đang trực kênh Zalo OA (@toanhockhaisang). Anh/chị cần tư vấn lịch đánh giá năng lực 1-1, học phí hay lộ trình lớp nào ạ?',
    greetingEn:
      'Hello! Ms. Minh Thu is on duty on Zalo OA (@toanhockhaisang). How can I help with 1-on-1 diagnostic scheduling, tuition, or course placement?',
  },
  {
    id: 'messenger',
    initials: 'HN',
    nameVi: 'Thầy Hoàng Nam',
    nameEn: 'Mr. Hoang Nam',
    roleVi: 'Hỗ trợ Học tập & Gia sư AI 24/7',
    roleEn: 'Learning Support & 24/7 AI Tutor',
    channelLabel: 'Messenger',
    handle: 'm.me/toanhockhaisang',
    shiftVi: 'Đang trực Messenger (08:00 – 21:30)',
    shiftEn: 'On duty via Messenger (08:00 – 21:30)',
    responseVi: '~5 phút',
    responseEn: '~5 min',
    greetingVi:
      'Chào bạn! Thầy Hoàng Nam đang trực Messenger Fanpage (m.me/toanhockhaisang). Bạn cần hỗ trợ cách chụp đề gửi Gia sư AI 24/7 hoặc chọn lộ trình ôn thi không?',
    greetingEn:
      'Hi there! Mr. Hoang Nam is on duty on Messenger (m.me/toanhockhaisang). Need help with the 24/7 AI Math Tutor or choosing an exam preparation track?',
  },
  {
    id: 'whatsapp',
    initials: 'LA',
    nameVi: 'Cô Lan Anh',
    nameEn: 'Ms. Lan Anh',
    roleVi: 'Hỗ trợ Quốc tế & Song ngữ (GMT+7)',
    roleEn: 'International Desk · Bilingual VI/EN',
    channelLabel: 'WhatsApp',
    handle: '+84 912 345 678',
    waPhoneDigits: '84912345678',
    shiftVi: 'Đang trực WhatsApp Quốc tế (08:00 – 22:00 GMT+7)',
    shiftEn: 'On duty on WhatsApp (08:00 – 22:00 GMT+7)',
    responseVi: '~3 phút',
    responseEn: '~3 min',
    greetingVi:
      'Xin chào gia đình ở trong và ngoài nước! Cô Lan Anh đang trực WhatsApp (+84 912 345 678) hỗ trợ song ngữ Việt–Anh cho học sinh trường quốc tế, du học sinh (Cambridge, IGCSE, IB, SAT) và lịch học theo múi giờ linh hoạt.',
    greetingEn:
      'Welcome! Ms. Lan Anh is on duty on WhatsApp (+84 912 345 678) for international families and bilingual students (Cambridge, IGCSE, IB, SAT & Vietnamese tracks) across flexible time zones.',
  },
];

function nowTimeLabel(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

function buildAdvisorReply(query: string, advisor: AdvisorProfile, lang: Lang): string {
  const q = query.toLowerCase();

  if (
    q.includes('quốc tế') ||
    q.includes('múi giờ') ||
    q.includes('international') ||
    q.includes('time zone') ||
    q.includes('bilingual') ||
    q.includes('ib') ||
    q.includes('igcse') ||
    q.includes('sat') ||
    q.includes('whatsapp')
  ) {
    return lang === 'vi'
      ? `Trung tâm có lịch học trực tuyến linh hoạt theo múi giờ châu Âu, Bắc Mỹ, Úc và châu Á với giáo trình song ngữ Anh–Việt (Cambridge, IGCSE, IB, SAT và Toán Việt Nam). Gia đình có thể nhấn "Mở WhatsApp" bên dưới để kết nối trực tiếp với ${advisor.nameVi} (${advisor.handle}) và chọn khung giờ phù hợp.`
      : `We schedule live online sessions across Americas, Europe, Australia, and Asia time zones with bilingual VI/EN instruction (Cambridge, IGCSE, IB, SAT, and Vietnamese curricula). Click "Open WhatsApp" below to message ${advisor.nameEn} (${advisor.handle}) directly with your local time zone.`;
  }

  if (q.includes('học phí') || q.includes('tuition') || q.includes('giá') || q.includes('ưu đãi')) {
    return lang === 'vi'
      ? `Học phí các lớp 1:6 hiện từ 2.400.000₫ – 3.800.000₫/tháng (8 buổi), kèm ưu đãi 5% cho kỳ 3 tháng và 10% cho kỳ 6 tháng, bảo đảm hoàn 100% học phí còn lại trong 2 tuần đầu. Anh/chị có thể sao chép nội dung này gửi thẳng sang ${advisor.channelLabel} (${advisor.handle}) để nhận bảng lịch khai giảng chi tiết.`
      : `Small-cohort tuition ranges from 2.4M–3.8M VND/month (8 sessions), with 5% off 3-month and 10% off 6-month cycles plus a 2-week refund guarantee. Continue directly on ${advisor.channelLabel} (${advisor.handle}) for exact cohort times and international payment options.`;
  }

  if (q.includes('đánh giá') || q.includes('lịch') || q.includes('test') || q.includes('diagnostic')) {
    return lang === 'vi'
      ? `Buổi đánh giá năng lực 1-1 kéo dài 45 phút hoàn toàn miễn phí, giúp xác định rõ lỗ hổng kiến thức và xuất lộ trình 4 tuần. Anh/chị bấm "Đặt lịch 1-1" bên dưới hoặc nhắn mã lớp sang ${advisor.channelLabel} (${advisor.handle}) để ${advisor.nameVi} giữ khung giờ gần nhất.`
      : `Our 45-minute 1-on-1 diagnostic assessment is complimentary and includes a 4-week study plan. Click "Book 1-on-1" below or message ${advisor.channelLabel} (${advisor.handle}) so ${advisor.nameEn} can reserve your preferred slot.`;
  }

  if (q.includes('ai') || q.includes('24/7') || q.includes('bài tập') || q.includes('ảnh')) {
    return lang === 'vi'
      ? `Học sinh có thể chụp ảnh đề bài và gửi trực tiếp tại mục "Phòng học AI 24/7" trên trang. Gia sư AI sẽ gợi mở theo 3 nấc Socratic để con tự hiểu bản chất thay vì chép lời giải. Nếu cần cấp tài khoản dùng thử 14 ngày, nhắn ngay cho ${advisor.nameVi} qua ${advisor.channelLabel} (${advisor.handle}).`
      : `Students can upload problem photos directly in the 24/7 AI Studio on this page for 3-tier Socratic hints. For a complimentary 14-day trial pass, reach ${advisor.nameEn} via ${advisor.channelLabel} (${advisor.handle}).`;
  }

  return lang === 'vi'
    ? `Cảm ơn anh/chị đã nhắn tin! ${advisor.nameVi} đã ghi nhận câu hỏi này. Để được trao đổi tức thời và gửi tài liệu lộ trình cho con, anh/chị có thể liên hệ trực tiếp qua ${advisor.channelLabel} (${advisor.handle}) bên dưới hoặc đặt lịch gọi lại trong 15 phút.`
    : `Thank you for reaching out! ${advisor.nameEn} has noted your question. For immediate back-and-forth and syllabus sharing, continue directly on ${advisor.channelLabel} (${advisor.handle}) below or book a 1-on-1 callback.`;
}

export function SupportChatWidget({
  open,
  lang,
  initialChannel = 'zalo',
  onChannelChange,
  onClose,
  onJumpToBooking,
}: SupportChatWidgetProps) {
  const [selectedChannel, setSelectedChannel] = useState<SupportChannel>(initialChannel);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [messages, setMessages] = useState<ChatEntry[]>(() => {
    const initialAdvisor =
      ON_DUTY_ADVISORS.find((a) => a.id === initialChannel) ?? ON_DUTY_ADVISORS[0];
    return [
      {
        id: `welcome-${initialAdvisor.id}`,
        sender: 'advisor',
        advisorId: initialAdvisor.id,
        text: lang === 'vi' ? initialAdvisor.greetingVi : initialAdvisor.greetingEn,
        time: nowTimeLabel(),
      },
    ];
  });

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const activeAdvisor =
    ON_DUTY_ADVISORS.find((a) => a.id === selectedChannel) ?? ON_DUTY_ADVISORS[0];

  // Sync channel when opened from a specific StudioCompanionDock trigger (e.g., WhatsApp button)
  useEffect(() => {
    if (!open) return;
    setSelectedChannel(initialChannel);
    const targetAdvisor =
      ON_DUTY_ADVISORS.find((a) => a.id === initialChannel) ?? ON_DUTY_ADVISORS[0];
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].sender === 'advisor') {
        return [
          {
            ...prev[0],
            advisorId: targetAdvisor.id,
            text: lang === 'vi' ? targetAdvisor.greetingVi : targetAdvisor.greetingEn,
          },
        ];
      }
      const last = prev[prev.length - 1];
      if (last && last.sender === 'advisor' && last.advisorId === targetAdvisor.id) {
        return prev;
      }
      return [
        ...prev,
        {
          id: `open-${targetAdvisor.id}-${Date.now()}`,
          sender: 'advisor',
          advisorId: targetAdvisor.id,
          text: lang === 'vi' ? targetAdvisor.greetingVi : targetAdvisor.greetingEn,
          time: nowTimeLabel(),
        },
      ];
    });
  }, [open, initialChannel, lang]);

  // Update initial greeting when switching language if user hasn't sent messages yet
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].sender === 'advisor') {
        const advisor =
          ON_DUTY_ADVISORS.find((a) => a.id === selectedChannel) ?? ON_DUTY_ADVISORS[0];
        return [
          {
            ...prev[0],
            advisorId: advisor.id,
            text: lang === 'vi' ? advisor.greetingVi : advisor.greetingEn,
          },
        ];
      }
      return prev;
    });
  }, [lang, selectedChannel]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  if (!open) return null;

  const quickPrompts =
    selectedChannel === 'whatsapp'
      ? lang === 'vi'
        ? [
            'Lịch học theo múi giờ quốc tế (IB / IGCSE / SAT)',
            'Đánh giá năng lực 1-1 song ngữ',
            'Học phí & ưu đãi kỳ mới',
          ]
        : [
            'International time zones & IB / IGCSE / SAT',
            'Bilingual 1-on-1 diagnostic slot',
            'Tuition & international enrollment',
          ]
      : lang === 'vi'
      ? [
          'Lịch đánh giá 1-1 miễn phí',
          'Học phí & ưu đãi kỳ mới',
          'Cách dùng Gia sư AI 24/7',
        ]
      : [
          'Free 1-on-1 diagnostic slot',
          'Tuition & term discounts',
          'How 24/7 AI Tutor works',
        ];

  function handleSwitchAdvisor(channel: SupportChannel) {
    setSelectedChannel(channel);
    onChannelChange?.(channel);
    const advisor = ON_DUTY_ADVISORS.find((a) => a.id === channel) ?? ON_DUTY_ADVISORS[0];
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.sender === 'advisor' && last.advisorId === channel) {
        return prev;
      }
      return [
        ...prev,
        {
          id: `switch-${channel}-${Date.now()}`,
          sender: 'advisor',
          advisorId: channel,
          text: lang === 'vi' ? advisor.greetingVi : advisor.greetingEn,
          time: nowTimeLabel(),
        },
      ];
    });
  }

  function sendUserMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;

    const timestamp = nowTimeLabel();
    const userMsg: ChatEntry = {
      id: `u-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      time: timestamp,
    };
    const advisorMsg: ChatEntry = {
      id: `a-${Date.now() + 1}`,
      sender: 'advisor',
      advisorId: activeAdvisor.id,
      text: buildAdvisorReply(trimmed, activeAdvisor, lang),
      time: timestamp,
    };

    setMessages((prev) => [...prev, userMsg, advisorMsg]);
    setDraft('');
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    sendUserMessage(draft);
  }

  function buildOutgoingSummary(): string {
    const lastUserMessage = [...messages].reverse().find((m) => m.sender === 'user')?.text;
    if (lastUserMessage) {
      return lang === 'vi'
        ? `[Toán Học Khai Sáng] ${lastUserMessage}`
        : `[Toán Học Khai Sáng] ${lastUserMessage}`;
    }
    return lang === 'vi'
      ? `Xin chào ${activeAdvisor.nameVi} (${activeAdvisor.handle}), phụ huynh muốn nhận tư vấn lộ trình Toán tư duy và lịch đánh giá 1-1 miễn phí cho con.`
      : `Hello ${activeAdvisor.nameEn} (${activeAdvisor.handle}), I would like guidance on a mathematical thinking track and a complimentary 1-on-1 diagnostic.`;
  }

  async function handleCopyConversationForChannel() {
    const payload = buildOutgoingSummary();
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(false);
    }
  }

  const whatsappDirectHref = activeAdvisor.waPhoneDigits
    ? `https://wa.me/${activeAdvisor.waPhoneDigits}?text=${encodeURIComponent(
        buildOutgoingSummary().slice(0, 320)
      )}`
    : null;

  return (
    <div
      role="dialog"
      aria-label={lang === 'vi' ? 'Cửa sổ chat hỗ trợ trực tuyến' : 'Live Support Chat Window'}
      className="fixed bottom-18 right-4 left-4 sm:left-auto sm:w-[420px] max-h-[82vh] z-40 bg-white border border-slate-300 rounded-xl shadow-lg flex flex-col overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 bg-[#0F2D52] text-white flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-mono text-[11px] text-slate-300 flex items-center gap-1.5 tabular-nums">
            <Clock className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {lang === 'vi'
                ? 'Tư vấn viên đang trực · 08:00 – 22:00 (GMT+7)'
                : 'Advisors on duty · 08:00 – 22:00 (GMT+7)'}
            </span>
          </p>
          <h3 className="text-sm font-bold text-white mt-0.5 truncate">
            {lang === 'vi'
              ? 'Hỗ trợ · Zalo, Messenger & WhatsApp'
              : 'Live Support · Zalo, Messenger & WhatsApp'}
          </h3>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label={lang === 'vi' ? 'Đóng cửa sổ chat hỗ trợ' : 'Close support chat'}
          className="w-8 h-8 rounded-md hover:bg-white/10 flex items-center justify-center text-white shrink-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* On-Duty Advisors Switcher (Zalo / Messenger / WhatsApp) */}
      <div className="p-3.5 bg-[#F8FAFC] border-b border-slate-200 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <p className="font-semibold text-slate-600">
            {lang === 'vi'
              ? 'Chọn kênh tư vấn đang trực:'
              : 'Select an on-duty support channel:'}
          </p>
          <span className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 whitespace-nowrap shrink-0">
            <Globe className="w-3 h-3 text-[#0F2D52]" aria-hidden="true" />
            <span>{lang === 'vi' ? 'Việt Nam & Quốc tế' : 'VN & Worldwide'}</span>
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2">
          {ON_DUTY_ADVISORS.map((advisor) => {
            const active = advisor.id === selectedChannel;
            return (
              <button
                key={advisor.id}
                type="button"
                onClick={() => handleSwitchAdvisor(advisor.id)}
                aria-pressed={active}
                className={`p-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-white border-[#0F2D52] ring-1 ring-[#0F2D52]/15'
                    : 'bg-white/75 border-slate-200 hover:border-slate-400'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <div
                    className={`w-6 h-6 rounded font-mono text-[10px] font-semibold flex items-center justify-center shrink-0 ${
                      active
                        ? advisor.id === 'whatsapp'
                          ? 'bg-[#15803D] text-white'
                          : 'bg-[#0F2D52] text-white'
                        : 'bg-slate-200 text-[#0F2D52]'
                    }`}
                  >
                    {advisor.initials}
                  </div>
                  <p
                    className={`font-mono text-[10px] font-semibold truncate ${
                      advisor.id === 'whatsapp' ? 'text-[#15803D]' : 'text-[#C8102E]'
                    }`}
                  >
                    {advisor.channelLabel}
                  </p>
                </div>
                <p className="mt-1.5 text-[11px] font-bold text-[#0F2D52] truncate">
                  {lang === 'vi' ? advisor.nameVi : advisor.nameEn}
                </p>
                <p className="mt-0.5 text-[10px] font-mono text-slate-500 tabular-nums truncate">
                  {lang === 'vi' ? advisor.responseVi : advisor.responseEn}
                </p>
              </button>
            );
          })}
        </div>

        {/* Active Advisor Direct Channel Strip */}
        <div className="px-3 py-2 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2 text-[11px]">
          <div className="min-w-0">
            <p className="font-semibold text-[#0F2D52] truncate">
              {lang === 'vi' ? activeAdvisor.roleVi : activeAdvisor.roleEn}
            </p>
            <p className="font-mono text-slate-500 truncate">
              {activeAdvisor.channelLabel}: {activeAdvisor.handle}
            </p>
          </div>
          <span className="font-mono text-[10px] font-semibold text-[#0F2D52] whitespace-nowrap shrink-0">
            {lang === 'vi' ? 'Đang trực' : 'On duty'}
          </span>
        </div>
      </div>

      {/* Chat Messages Thread */}
      <div
        ref={scrollRef}
        className="flex-1 min-h-[175px] max-h-[250px] overflow-y-auto p-4 space-y-3 bg-white"
      >
        {messages.map((msg) => {
          const isUser = msg.sender === 'user';
          const senderAdvisor = ON_DUTY_ADVISORS.find((a) => a.id === msg.advisorId) ?? activeAdvisor;
          return (
            <div
              key={msg.id}
              className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center gap-1.5 text-[10px] text-slate-500 mb-1">
                <span className="font-semibold text-[#0F2D52]">
                  {isUser
                    ? lang === 'vi'
                      ? 'Bạn'
                      : 'You'
                    : lang === 'vi'
                    ? senderAdvisor.nameVi
                    : senderAdvisor.nameEn}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{msg.time}</span>
              </div>
              <div
                className={`max-w-[88%] px-3.5 py-2.5 rounded-lg text-xs leading-relaxed ${
                  isUser
                    ? 'bg-[#0F2D52] text-white'
                    : 'bg-[#F8FAFC] border border-slate-200 text-[#0F2D52]'
                }`}
              >
                {msg.text}
              </div>
            </div>
          );
        })}
      </div>

      {/* Quick Prompts + Input Composer */}
      <div className="p-3.5 bg-[#F8FAFC] border-t border-slate-200 space-y-3">
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => sendUserMessage(prompt)}
              className="px-2.5 py-1.5 rounded-md bg-white border border-slate-300 hover:border-[#0F2D52] text-[11px] font-medium text-[#0F2D52] transition-colors cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <label htmlFor="live-support-input" className="sr-only">
            {lang === 'vi' ? 'Nhập câu hỏi gửi tư vấn viên' : 'Type a message to advisor'}
          </label>
          <input
            id="live-support-input"
            type="text"
            maxLength={240}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              lang === 'vi'
                ? `Nhắn cho ${activeAdvisor.nameVi}...`
                : `Message ${activeAdvisor.nameEn}...`
            }
            className="flex-1 min-h-[40px] px-3.5 rounded-lg bg-white border border-slate-300 text-xs text-[#0F2D52] focus:outline-none focus:border-[#0F2D52]"
          />
          <button
            type="submit"
            disabled={!draft.trim()}
            aria-label={lang === 'vi' ? 'Gửi tin nhắn' : 'Send message'}
            className="w-10 h-10 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>

        <div className="pt-2 border-t border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {whatsappDirectHref ? (
              <a
                href={whatsappDirectHref}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[36px] px-3 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'vi' ? 'Mở WhatsApp' : 'Open WhatsApp'}</span>
              </a>
            ) : null}

            <button
              type="button"
              onClick={handleCopyConversationForChannel}
              className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Đã sao chép' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {whatsappDirectHref
                      ? lang === 'vi'
                        ? 'Sao chép'
                        : 'Copy'
                      : lang === 'vi'
                      ? `Sao chép sang ${activeAdvisor.channelLabel}`
                      : `Copy for ${activeAdvisor.channelLabel}`}
                  </span>
                </>
              )}
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onJumpToBooking();
            }}
            className="min-h-[36px] px-2.5 rounded-lg text-[11px] font-semibold text-[#C8102E] hover:text-[#A30D25] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <span>{lang === 'vi' ? 'Đặt lịch 1-1' : 'Book 1-on-1'}</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
