import React, { useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  ClipboardList,
  Keyboard,
  Layers,
  Mic,
  Radio,
  Sparkles,
  Volume2,
} from 'lucide-react';
import type { CalculatorGateMode, ClassroomPhase } from '../core/contracts/wsProtocol';
import type { BaseBoardId } from '../types/zpdWhiteboard';

interface ZpdPhaseCockpitBarProps {
  phase: ClassroomPhase;
  onChangePhase: (phase: ClassroomPhase) => void;
  showRadarDrawer: boolean;
  onToggleRadarDrawer: () => void;
  redAlertCount: number;
  activeAudioLabel: string;
  pushToTalkActive: boolean;
  calculatorGateMode: CalculatorGateMode;
  onChangeCalculatorGateMode: (mode: CalculatorGateMode) => void;
  onApplyWarmupAutoGrouping: (groups: BaseBoardId[][], summaryVi: string) => void;
  onOpenWrapupDigest?: () => void;
}

const WARMUP_QUESTIONS = [
  {
    id: 'q1',
    promptVi: 'Câu 1 (Nền tảng): Đường thẳng y = 2x - 1 có hệ số góc bằng bao nhiêu?',
    options: ['2', '-1', '1/2'],
    correct: '2',
  },
  {
    id: 'q2',
    promptVi: 'Câu 2 (ZPD): Đường thẳng y = 4x + m tiếp xúc Parabol y = x² khi m = ?',
    options: ['-4', '4', '-2'],
    correct: '-4',
  },
  {
    id: 'q3',
    promptVi: 'Câu 3 (Mở rộng): Hệ số góc tiếp tuyến của y = x² tại x₀ = 3 bằng?',
    options: ['6', '9', '3'],
    correct: '6',
  },
];

export const ZpdPhaseCockpitBar: React.FC<ZpdPhaseCockpitBarProps> = ({
  phase,
  onChangePhase,
  showRadarDrawer,
  onToggleRadarDrawer,
  redAlertCount,
  activeAudioLabel,
  pushToTalkActive,
  calculatorGateMode,
  onChangeCalculatorGateMode,
  onApplyWarmupAutoGrouping,
  onOpenWrapupDigest,
}) => {
  const [warmupAnswers, setWarmupAnswers] = useState<Record<string, string>>({});
  const [warmupApplied, setWarmupApplied] = useState(false);

  const handleRunWarmupGrouping = () => {
    const score = WARMUP_QUESTIONS.filter((q) => warmupAnswers[q.id] === q.correct).length;
    if (score <= 1) {
      onApplyWarmupAutoGrouping(
        [
          ['board-1', 'board-2'],
          ['board-3', 'board-4'],
        ],
        'Khởi động 3 phút: Tự động gom 2+2 (Nhóm nền tảng B1+B2 & Nhóm nâng cao B3+B4) + điền Ma trận ZPD.'
      );
    } else if (score === 2) {
      onApplyWarmupAutoGrouping(
        [['board-1'], ['board-2', 'board-3'], ['board-4']],
        'Khởi động 3 phút: Tự động gom B2+B3 (Trạm Chinh phục chung Hàm số) và tách B1, B4.'
      );
    } else {
      onApplyWarmupAutoGrouping(
        [['board-1'], ['board-2'], ['board-3'], ['board-4']],
        'Khởi động 3 phút: Cả 4 khối đạt nhịp tốt — giữ 4 bảng độc lập tăng tốc Trạm Thử thách.'
      );
    }
    setWarmupApplied(true);
  };

  return (
    <section
      aria-label="Buồng lái 3 Nhịp Buổi học ZPD"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
        {/* 3-Phase Segmented Switcher */}
        <div
          role="tablist"
          aria-label="Chuyển nhịp buổi học"
          className="inline-flex items-center rounded-lg border border-slate-200 bg-white p-0.5"
        >
          {[
            { id: 'warmup' as ClassroomPhase, label: 'Nhịp 1 · Khởi động (3p)' },
            { id: 'practice' as ClassroomPhase, label: 'Nhịp 2 · Thực chiến Đa bảng' },
            { id: 'wrapup' as ClassroomPhase, label: 'Nhịp 3 · Chốt & Hậu kỳ' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={phase === item.id}
              onClick={() => onChangePhase(item.id)}
              className={`min-h-[34px] px-3 rounded-md text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                phase === item.id
                  ? 'bg-[#0F2D52] text-white'
                  : 'text-slate-600 hover:text-[#0F2D52]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Right Controls: Radar Toggle + Casio Step Gate + Audio Route Indicator */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleRadarDrawer}
            className={`min-h-[34px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              showRadarDrawer
                ? 'bg-[#C8102E] text-white'
                : 'border border-slate-300 bg-white text-[#0F2D52] hover:border-[#0F2D52]'
            }`}
          >
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Radar ZPD</span>
            <span className="font-mono tabular-nums">
              ({redAlertCount > 0 ? `${redAlertCount} Đỏ` : 'Ổn'})
            </span>
          </button>

          {/* Casio Step Gate Selector (synced via classroom:patch) */}
          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F2D52] bg-white border border-slate-200 rounded-lg px-2 py-1">
            <Calculator className="w-3.5 h-3.5 text-[#C8102E] shrink-0" aria-hidden="true" />
            <span className="hidden sm:inline">Casio:</span>
            <select
              aria-label="Chế độ khóa máy tính Casio theo bước đại số"
              value={calculatorGateMode}
              onChange={(e) => onChangeCalculatorGateMode(e.target.value as CalculatorGateMode)}
              className="text-[11px] font-bold text-[#0F2D52] bg-transparent outline-none cursor-pointer"
            >
              <option value="FREE">Tự do</option>
              <option value="AFTER_ALGEBRA_STEP">Mở sau bước đại số</option>
              <option value="LOCKED">Khóa tạm thời</option>
            </select>
          </label>

          {/* Audio-Visual Lock Status + Push-to-Talk indicator */}
          <div
            className={`min-h-[34px] px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 ${
              pushToTalkActive
                ? 'border-[#C8102E] bg-red-50 text-[#C8102E]'
                : 'border-sky-200 bg-sky-50/70 text-[#0F2D52]'
            }`}
          >
            {pushToTalkActive ? (
              <Mic className="w-3.5 h-3.5 text-[#C8102E] shrink-0" aria-hidden="true" />
            ) : (
              <Volume2 className="w-3.5 h-3.5 text-[#0F2D52] shrink-0" aria-hidden="true" />
            )}
            <span className="max-w-[180px] truncate">
              {pushToTalkActive ? `PTT ĐANG NÓI → ${activeAudioLabel}` : activeAudioLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Shortcut Strip (Teacher 1-hand hotkeys) */}
      <div className="px-4 py-1.5 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <div className="inline-flex items-center gap-1.5">
          <Keyboard className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
          <span>Phím tắt 1 tay:</span>
          <span className="font-mono text-[#0F2D52] font-semibold">Alt+0</span>
          <span>Toàn lớp ·</span>
          <span className="font-mono text-[#0F2D52] font-semibold">Alt+1..4</span>
          <span>Cụm 1–4 ·</span>
          <span className="font-mono text-[#0F2D52] font-semibold">Alt+B</span>
          <span>Cầu nối ·</span>
          <span className="font-mono text-[#0F2D52] font-semibold">Alt+S</span>
          <span>Ghim Spotlight ·</span>
          <span className="font-mono text-[#0F2D52] font-semibold">Giữ Space</span>
          <span>Push-to-talk</span>
        </div>
      </div>

      {/* Phase 1 Panel: 3-Minute Warmup Diagnostic -> Auto-Grouping */}
      {phase === 'warmup' && (
        <div className="p-4 bg-[#F8FAFC] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Nhịp 1 · Mini-Test Chẩn đoán 3 câu nhanh (3 phút đầu giờ)</span>
              </h4>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Chọn mẫu kết quả chẩn đoán nhanh để hệ thống gợi ý chia cụm bảng &amp; điền tự động Ma trận Trợ lực ZPD.
              </p>
            </div>
            <button
              type="button"
              onClick={handleRunWarmupGrouping}
              className="min-h-[36px] px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tự động chia nhóm &amp; sang Nhịp 2</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
            {WARMUP_QUESTIONS.map((q) => (
              <div key={q.id} className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                <p className="text-xs font-semibold text-[#0F2D52] leading-snug">{q.promptVi}</p>
                <div className="flex flex-wrap gap-1.5">
                  {q.options.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() =>
                        setWarmupAnswers((prev) => ({
                          ...prev,
                          [q.id]: opt,
                        }))
                      }
                      className={`min-h-[30px] px-2.5 rounded border text-xs font-mono font-bold cursor-pointer ${
                        warmupAnswers[q.id] === opt
                          ? 'border-[#0F2D52] bg-[#0F2D52] text-white'
                          : 'border-slate-200 bg-slate-50 text-[#0F2D52] hover:border-[#0F2D52]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {warmupApplied && (
            <div className="text-xs text-emerald-800 font-semibold inline-flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>Đã cập nhật sơ đồ cụm bảng và Ma trận ZPD theo kết quả chẩn đoán đầu giờ.</span>
            </div>
          )}
        </div>
      )}

      {/* Phase 3 Panel: Wrap-up Common Error Summary & Zalo Digest Trigger */}
      {phase === 'wrapup' && (
        <div className="p-4 bg-[#F8FAFC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <h4 className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
              <ClipboardList className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
              <span>Nhịp 3 · Chốt Lỗi Phổ Biến &amp; Gửi Bản tin Zalo Tăng trưởng Tự chủ</span>
            </h4>
            <p className="text-xs text-slate-600">
              Tổng kết 3 điểm vướng thường gặp (dấu hệ số góc, điều kiện Δ = 0, kiểm chứng bước rút gọn trước Casio) và mở nhanh gói Clip 9:16 + Zalo 3 tầng cho phụ huynh.
            </p>
          </div>
          {onOpenWrapupDigest && (
            <button
              type="button"
              onClick={onOpenWrapupDigest}
              className="min-h-[38px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
            >
              Mở Bản tin Zalo &amp; Clip Hậu kỳ
            </button>
          )}
        </div>
      )}
    </section>
  );
};
