import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Compass,
  Database,
  GraduationCap,
  Layers,
  MapPin,
  MousePointerClick,
  Radio,
  Scissors,
  ShieldCheck,
  ShoppingCart,
  Video,
} from 'lucide-react';
import type {
  HandbookSurface,
  HandbookVisualWorkflow,
} from '../types/handbookAndUpgrades';

interface VisualWorkflowStepperProps {
  chapterId: string;
  workflow: HandbookVisualWorkflow;
}

const TONE_META = {
  navy: {
    activeRing: 'border-[#0F2D52] bg-[#0F2D52] text-white',
    idleRing: 'border-slate-200 bg-white text-[#0F2D52] hover:border-[#0F2D52]',
    badgeText: 'text-[#0F2D52]',
    panelBorder: 'border-slate-200 bg-[#F8FAFC]',
  },
  crimson: {
    activeRing: 'border-[#C8102E] bg-[#C8102E] text-white',
    idleRing: 'border-slate-200 bg-white text-[#0F2D52] hover:border-[#C8102E]',
    badgeText: 'text-[#C8102E]',
    panelBorder: 'border-rose-200 bg-rose-50/40',
  },
  emerald: {
    activeRing: 'border-emerald-700 bg-emerald-700 text-white',
    idleRing: 'border-slate-200 bg-white text-[#0F2D52] hover:border-emerald-600',
    badgeText: 'text-emerald-800',
    panelBorder: 'border-emerald-200 bg-emerald-50/40',
  },
  amber: {
    activeRing: 'border-amber-600 bg-amber-600 text-white',
    idleRing: 'border-slate-200 bg-white text-[#0F2D52] hover:border-amber-600',
    badgeText: 'text-amber-800',
    panelBorder: 'border-amber-200 bg-amber-50/40',
  },
} as const;

export const VisualWorkflowStepper: React.FC<VisualWorkflowStepperProps> = ({
  chapterId,
  workflow,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [chapterId]);

  const nodes = workflow.nodes;
  if (!nodes.length) return null;
  const current = nodes[Math.min(activeIndex, nodes.length - 1)];
  const tone = TONE_META[current.accentTone || 'navy'];

  return (
    <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
      {/* Header row with exact UI location path */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#0F2D52]">
            <Compass className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
            <span>{workflow.diagramTitle}</span>
          </div>
          <p className="text-xs text-slate-600 flex items-start gap-1.5 leading-relaxed">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong className="text-slate-800">Vị trí mở:</strong> {workflow.whereToFind}
              {workflow.shortcutHint && (
                <>
                  {' '}
                  <span aria-hidden="true">·</span>{' '}
                  <span className="font-mono text-[#0F2D52] font-semibold">
                    {workflow.shortcutHint}
                  </span>
                </>
              )}
            </span>
          </p>
        </div>

        {/* Step playback controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <span className="text-xs font-mono tabular-nums text-slate-500 mr-1">
            Bước {activeIndex + 1}/{nodes.length}
          </span>
          <button
            type="button"
            disabled={activeIndex === 0}
            onClick={() => setActiveIndex((i) => Math.max(0, i - 1))}
            aria-label="Bước trước"
            className="h-8 w-8 rounded-lg border border-slate-200 hover:border-[#0F2D52] disabled:opacity-40 flex items-center justify-center text-[#0F2D52] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={activeIndex === nodes.length - 1}
            onClick={() => setActiveIndex((i) => Math.min(nodes.length - 1, i + 1))}
            aria-label="Bước tiếp theo"
            className="h-8 w-8 rounded-lg border border-slate-200 hover:border-[#0F2D52] disabled:opacity-40 flex items-center justify-center text-[#0F2D52] cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Interactive Connected Flow Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        {nodes.map((node, idx) => {
          const isSelected = idx === activeIndex;
          const isPassed = idx < activeIndex;
          const nodeTone = TONE_META[node.accentTone || 'navy'];
          return (
            <button
              key={`${chapterId}-step-${node.stepNumber}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              className={`text-left rounded-lg border p-3 transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                isSelected ? nodeTone.activeRing : nodeTone.idleRing
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                <span className="font-bold">Bước {node.stepNumber}</span>
                {isPassed ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                ) : (
                  <ArrowRight
                    className={`w-3.5 h-3.5 shrink-0 ${
                      isSelected ? 'text-white/80' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                )}
              </div>
              <div className="text-xs font-bold leading-snug">{node.label}</div>
              <div
                className={`text-[11px] truncate ${
                  isSelected ? 'text-white/85' : 'text-slate-500'
                }`}
              >
                {node.buttonName}
              </div>
            </button>
          );
        })}
      </div>

      {/* Active Step Visual Inspection Stage */}
      <div className={`rounded-lg border p-4 space-y-3 ${tone.panelBorder}`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-bold text-[#0F2D52]">
            <MousePointerClick className={`w-4 h-4 shrink-0 ${tone.badgeText}`} aria-hidden="true" />
            <span>
              Thao tác Bước {current.stepNumber}: {current.label}
            </span>
          </div>
          <span className="text-xs font-mono font-semibold text-[#0F2D52]">
            Nút bấm: “{current.buttonName}”
          </span>
        </div>

        <p className="text-sm text-slate-800 leading-relaxed">{current.detail}</p>

        <div className="pt-2 border-t border-slate-200/80 flex items-start gap-2 text-xs text-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            <strong className="text-[#0F2D52]">Kết quả trực quan ngay lập tức:</strong>{' '}
            {current.outcome}
          </span>
        </div>
      </div>
    </section>
  );
};

interface EcosystemVisualMapProps {
  activeSurface: HandbookSurface;
  activeChapterId: string;
  showBackendMap?: boolean;
  onSelectNode: (surface: HandbookSurface, chapterId: string) => void;
}

const FRONTEND_MAP_NODES: Array<{
  chapterId: string;
  code: string;
  title: string;
  routeHint: string;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    chapterId: 'fe-zpd-classroom',
    code: '01 · 07',
    title: 'Lớp Học 4 Bảng ZPD & Bảng Toán AI',
    routeHint: '#zpd · Zoom · Spotlight · Drive · Mic',
    summary: '4 bảng đa trình độ, bảng vẽ nâng cao, máy tính kéo thả và quyền mic tối cao.',
    icon: Layers,
  },
  {
    chapterId: 'fe-teacher-meet-cloudflare-live',
    code: '08',
    title: 'Google Meet 4 Bảng (0đ) & Cloudflare',
    routeHint: '?embed=google-meet · 20 HS không lag',
    summary: 'Nhúng 4 bảng trực tiếp vào phòng Google Meet, đo mạng Pre-Flight trước giờ dạy.',
    icon: Video,
  },
  {
    chapterId: 'fe-whip-live-public-watch',
    code: '10',
    title: 'Studio Live 1-Chạm WHIP & Trang #live',
    routeHint: 'WHIP không OBS · #live · Affiliate ?ref=',
    summary: 'Ghép bảng + camera Thầy, tự che HS, phát đa kênh và thu học viên từ trang #live.',
    icon: Radio,
  },
  {
    chapterId: 'fe-google-meet-exam-stage',
    code: '12',
    title: 'Phòng Thi & Chấm AI trên Google Meet',
    routeHint: 'view=exam · Khóa máy tính · Đếm chuyển tab',
    summary: 'Giám thị 20 camera trên Meet, AI soi lỗi bấm máy DEG/RAD vs lỗi tư duy, Thầy duyệt điểm.',
    icon: GraduationCap,
  },
  {
    chapterId: 'fe-ai-clips-r2-zalo-digest',
    code: '11',
    title: 'Xưởng Clip 9:16 AI & Báo Cáo Zalo R2',
    routeHint: '#recordings · Shorts/TikTok · R2 0đ',
    summary: 'Cắt 3 clip dọc kèm .SRT + PNG 1080×1920 và tự hẹn 10 phút gửi Zalo 3 tầng cho phụ huynh.',
    icon: Scissors,
  },
  {
    chapterId: 'fe-parent-companion-live-share',
    code: '04 · 09',
    title: 'Góc Phụ Huynh 10 Giây & 2 Suất Cha–Mẹ',
    routeHint: 'Bottom Sheet Mobile · Ẩn mặt con khi Share',
    summary: 'Dự giờ im lặng từ 2 nơi, đọc tóm tắt 10 giây, nhận học bạ 3 định dạng và chia sẻ an toàn.',
    icon: ShieldCheck,
  },
];

const BACKEND_MAP_NODES: Array<{
  chapterId: string;
  code: string;
  title: string;
  routeHint: string;
  summary: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    chapterId: 'be-erp-4pillars-pos-tax',
    code: 'B6',
    title: 'Trụ cột 1 · ERP, POS Máy Tính & Kế Toán Thuế',
    routeHint: 'Ctrl+K · VAT/CIT/HKD · Hóa đơn · GV Pro',
    summary: 'Điều hành doanh thu hợp nhất, xuất đơn POS học phí & máy tính, báo cáo thuế tự động.',
    icon: ShoppingCart,
  },
  {
    chapterId: 'be-admin-tier',
    code: 'B2',
    title: 'Trụ cột 2 · CRM 5 Phân Hệ, Lịch Học & Dự Giờ',
    routeHint: 'HS · Cha/Mẹ · GV · Radar Hiệu trưởng',
    summary: 'Đồng bộ 2 suất Cha–Mẹ, lịch nhắc trước 10 phút, radar dự giờ trực tiếp và xuất CSV.',
    icon: Database,
  },
  {
    chapterId: 'be-live-clips-r2-zalo-ops',
    code: 'B7',
    title: 'Trụ cột 3 · Chuỗi Live → Lead #live → Clip AI',
    routeHint: 'Affiliate Phụ huynh · Zalo 3 tầng · YouTube',
    summary: 'Quản trị phễu tuyển sinh từ buổi Live, xuất bản clip 9:16 và lịch gửi báo cáo R2.',
    icon: Radio,
  },
  {
    chapterId: 'be-cloudflare-google-meet-infra',
    code: 'B5',
    title: 'Trụ cột 4 · Hạ Tầng Cloudflare Free & Google Meet',
    routeHint: 'SFU 1TB · R2 10GB · D1 SQL · Manifest Meet',
    summary: 'Định tuyến video 0đ, kiểm tra TURN/SFU/R2 trực tiếp và xuất gói chuyển dữ liệu 1 chạm.',
    icon: Cloud,
  },
  {
    chapterId: 'be-superadmin-tier',
    code: 'B1',
    title: 'Quản Trị Tối Cao, Phân Quyền & Hộp Thư .md',
    routeHint: 'RBAC · Audit Log · AI Studio Batch .md',
    summary: 'Kiểm soát bảo mật lõi, khóa phòng thi máy tính và duyệt đề xuất cải tiến không xung đột.',
    icon: ShieldCheck,
  },
  {
    chapterId: 'be-teacher-tier',
    code: 'B3 · B4',
    title: 'Quy Trình Giáo Viên & Đồng Hành Gia Đình',
    routeHint: 'Trước–Trong–Sau buổi dạy · Đề xuất ngữ cảnh',
    summary: 'Chuẩn hóa quy trình đứng lớp 3 bước và cầu nối góp ý 2 chiều giữa gia đình và Ban điều hành.',
    icon: Layers,
  },
];

export const EcosystemVisualMap: React.FC<EcosystemVisualMapProps> = ({
  activeSurface,
  activeChapterId,
  showBackendMap = false,
  onSelectNode,
}) => {
  return (
    <section className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-sm font-bold text-[#0F2D52]">
            {showBackendMap
              ? 'Bản Đồ Trực Quan Toàn Hệ Sinh Thái (Frontend ↔ Backend)'
              : 'Bản Đồ Trực Quan Hành Trình Dạy & Học'}
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Chạm vào bất kỳ khối chức năng nào bên dưới để mở thẳng hướng dẫn từng bước tương ứng.
          </p>
        </div>
        <span className="text-xs font-mono text-slate-500 shrink-0">
          {showBackendMap ? '6 Luồng Frontend · 4 Trụ cột Backend' : '6 Không gian Học tập'}
        </span>
      </div>

      <div className={`grid grid-cols-1 ${showBackendMap ? 'xl:grid-cols-2' : ''} gap-4`}>
        {/* Frontend Visual Column */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-[#0F2D52] px-1">
            <span>{showBackendMap ? 'A. Giao Diện Dạy & Học (Frontend)' : 'Các Không Gian Dạy & Học'}</span>
            <span className="font-normal text-slate-500">Thầy · Trò · Phụ huynh</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {FRONTEND_MAP_NODES.map((item) => {
              const Icon = item.icon;
              const isCurrent =
                activeSurface === 'frontend' && activeChapterId === item.chapterId;
              return (
                <button
                  key={item.chapterId}
                  type="button"
                  onClick={() => onSelectNode('frontend', item.chapterId)}
                  className={`text-left rounded-lg border p-3 transition-colors cursor-pointer space-y-1.5 ${
                    isCurrent
                      ? 'border-[#0F2D52] bg-[#0F2D52] text-white'
                      : 'border-slate-200 bg-[#F8FAFC] hover:border-[#0F2D52] hover:bg-white text-slate-800'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold">
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isCurrent ? 'text-amber-300' : 'text-[#C8102E]'
                        }`}
                      />
                      <span>Chương {item.code}</span>
                    </span>
                    <ArrowRight
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isCurrent ? 'text-white/80' : 'text-slate-400'
                      }`}
                    />
                  </div>
                  <div className="text-xs font-bold leading-snug">{item.title}</div>
                  <div
                    className={`text-[11px] leading-snug ${
                      isCurrent ? 'text-blue-100' : 'text-slate-600'
                    }`}
                  >
                    {item.summary}
                  </div>
                  <div
                    className={`text-[10px] font-mono truncate pt-0.5 ${
                      isCurrent ? 'text-amber-200' : 'text-slate-500'
                    }`}
                  >
                    {item.routeHint}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Backend Visual Column (Only shown inside Backend Handbook) */}
        {showBackendMap && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-bold text-[#0F2D52] px-1">
              <span>B. Trung Tâm Quản Trị 4 Trụ Cột (Backend)</span>
              <span className="font-normal text-slate-500">SuperAdmin · Admin · GV</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {BACKEND_MAP_NODES.map((item) => {
                const Icon = item.icon;
                const isCurrent =
                  activeSurface === 'backend' && activeChapterId === item.chapterId;
                return (
                  <button
                    key={item.chapterId}
                    type="button"
                    onClick={() => onSelectNode('backend', item.chapterId)}
                    className={`text-left rounded-lg border p-3 transition-colors cursor-pointer space-y-1.5 ${
                      isCurrent
                        ? 'border-[#C8102E] bg-[#C8102E] text-white'
                        : 'border-slate-200 bg-[#F8FAFC] hover:border-[#C8102E] hover:bg-white text-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold">
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isCurrent ? 'text-white' : 'text-[#0F2D52]'
                          }`}
                        />
                        <span>Mục {item.code}</span>
                      </span>
                      <ArrowRight
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isCurrent ? 'text-white/80' : 'text-slate-400'
                        }`}
                      />
                    </div>
                    <div className="text-xs font-bold leading-snug">{item.title}</div>
                    <div
                      className={`text-[11px] leading-snug ${
                        isCurrent ? 'text-rose-100' : 'text-slate-600'
                      }`}
                    >
                      {item.summary}
                    </div>
                    <div
                      className={`text-[10px] font-mono truncate pt-0.5 ${
                        isCurrent ? 'text-white/90' : 'text-slate-500'
                      }`}
                    >
                      {item.routeHint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
