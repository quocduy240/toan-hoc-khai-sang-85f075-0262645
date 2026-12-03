import React, { useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Lock,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type {
  SelfFeel,
  SkillMasteryState,
} from '../core/domain/zpdTransitionEngine';
import {
  getMasteryStateMeta,
} from '../core/domain/zpdTransitionEngine';
import type { TwinProblemInstance } from '../core/domain/twinProblemGenerator';
import { MathFormula } from './MathFormula';

interface ZpdStudentAutonomyBarProps {
  stepProgressPercent: number;
  autonomyPercent: number;
  masteryState: SkillMasteryState;
  currentFeel: SelfFeel;
  onSelectFeel: (feel: NonNullable<SelfFeel>) => void;
  activeTwinProblem: TwinProblemInstance | null;
  twinFallbackUnlocked: boolean;
  twinFeedbackVi: string | null;
  onSubmitTwinAnswer: (answerLatex: string) => void;
}

export const ZpdStudentAutonomyBar: React.FC<ZpdStudentAutonomyBarProps> = ({
  stepProgressPercent,
  autonomyPercent,
  masteryState,
  currentFeel,
  onSelectFeel,
  activeTwinProblem,
  twinFallbackUnlocked,
  twinFeedbackVi,
  onSubmitTwinAnswer,
}) => {
  const [twinInput, setTwinInput] = useState('');
  const masteryMeta = getMasteryStateMeta(masteryState);

  const handleTwinFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!twinInput.trim()) return;
    onSubmitTwinAnswer(twinInput.trim());
  };

  return (
    <div className="space-y-3">
      {/* Dual Progress & Autonomy Bar + 1-Click Cognitive Feel Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Metric 1: Tiến độ bài */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-[#0F2D52]">Tiến độ bài hiện tại</span>
              <span className="font-mono font-bold text-[#0F2D52] tabular-nums">
                {Math.round(stepProgressPercent)}%
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                style={{ width: `${Math.max(5, Math.min(100, stepProgressPercent))}%` }}
                className="h-full bg-[#0F2D52] transition-all duration-300"
              />
            </div>
          </div>

          {/* Metric 2: Tỷ lệ Tự chủ (TL0) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-emerald-900 inline-flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                <span>Tỷ lệ Tự chủ (TL0)</span>
              </span>
              <span className="font-mono font-bold text-emerald-800 tabular-nums">
                {Math.round(autonomyPercent)}% · {masteryMeta.shortLabelVi}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 overflow-hidden">
              <div
                style={{ width: `${Math.max(5, Math.min(100, autonomyPercent))}%` }}
                className={`h-full transition-all duration-300 ${
                  masteryState === 'MASTERED_BLUE'
                    ? 'bg-sky-600'
                    : masteryState === 'ASSISTED_YELLOW'
                      ? 'bg-amber-500'
                      : 'bg-emerald-600'
                }`}
              />
            </div>
          </div>
        </div>

        {/* 1-Click Cognitive Feel Bar (1-second click -> updates Teacher Radar) */}
        <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-600">
            Cảm nhận nhịp bài này (1 chạm gửi Thầy điều chỉnh độ khó):
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'EASY' as const, label: 'Dễ quá', activeCls: 'bg-sky-700 text-white border-sky-700' },
              {
                id: 'JUST_RIGHT' as const,
                label: 'Vừa sức phải nghĩ',
                activeCls: 'bg-emerald-700 text-white border-emerald-700',
              },
              {
                id: 'OVERLOADED' as const,
                label: 'Hơi rối',
                activeCls: 'bg-amber-700 text-white border-amber-700',
              },
            ].map((btn) => (
              <button
                key={btn.id}
                type="button"
                onClick={() => onSelectFeel(btn.id)}
                className={`min-h-[34px] px-3 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  currentFeel === btn.id
                    ? btn.activeCls
                    : 'border-slate-300 bg-white text-[#0F2D52] hover:border-[#0F2D52]'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Active Twin Problem Card (Locked to TL0 — Scaffold Fading Proof) */}
      {activeTwinProblem && (
        <div className="bg-white border-2 border-amber-400 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="space-y-0.5">
              <p className="font-mono text-[11px] font-bold text-amber-800 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                <span>HẠ TRỢ LỰC VỀ TL0 · CHỐT XANH TỰ CHỦ</span>
              </p>
              <h3 className="text-sm font-bold text-[#0F2D52]">{activeTwinProblem.titleVi}</h3>
            </div>

            <span className="inline-flex items-center gap-1 text-[11px] font-mono font-bold text-amber-900 bg-amber-100 border border-amber-300 px-2.5 py-1 rounded-lg">
              <Lock className="w-3 h-3" aria-hidden="true" />
              <span>{twinFallbackUnlocked ? 'Đã mở nhẹ TL1' : 'Khóa Trợ lực (TL0)'}</span>
            </span>
          </div>

          <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-2">
            <p className="text-xs sm:text-sm font-medium text-[#0F2D52] leading-relaxed">
              {activeTwinProblem.promptVi}
            </p>
            <MathFormula latex={activeTwinProblem.promptLatex} block />
          </div>

          {twinFallbackUnlocked && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 flex items-start gap-2">
              <Compass className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{activeTwinProblem.fallbackHintTL1Vi}</span>
            </div>
          )}

          <form onSubmit={handleTwinFormSubmit} className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={twinInput}
              onChange={(e) => setTwinInput(e.target.value)}
              placeholder={activeTwinProblem.inputPromptVi}
              className="flex-1 h-10 px-3 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0F2D52]"
            />
            <button
              type="submit"
              className="h-10 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-4 h-4" aria-hidden="true" />
              <span>Kiểm chứng Bài Song sinh</span>
            </button>
          </form>

          {twinFeedbackVi && (
            <div className="p-2.5 rounded-lg bg-sky-50 border border-sky-200 text-xs text-[#0F2D52] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-sky-700 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{twinFeedbackVi}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
