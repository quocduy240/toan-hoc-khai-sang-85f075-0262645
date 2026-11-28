import React, { useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Radio,
  RotateCcw,
  X,
} from 'lucide-react';

export interface ZoomableClassroomBlockProps {
  title: string;
  subtitle?: string;
  zoomPercent: number;
  onZoomChange: (nextZoom: number) => void;
  isSpotlighted?: boolean;
  canSpotlight?: boolean;
  onToggleSpotlight?: () => void;
  /** Allow collapsing block to 1 compact bar so users can focus on other panels */
  collapsible?: boolean;
  defaultCollapsed?: boolean;
  className?: string;
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

const ZOOM_STEPS = [85, 100, 115, 130, 150];

export const ZoomableClassroomBlock: React.FC<ZoomableClassroomBlockProps> = ({
  title,
  subtitle,
  zoomPercent,
  onZoomChange,
  isSpotlighted = false,
  canSpotlight = false,
  onToggleSpotlight,
  collapsible = true,
  defaultCollapsed = false,
  className = '',
  headerActions,
  children,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [collapsed, setCollapsed] = useState(defaultCollapsed);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isFullscreen]);

  const handleStepZoom = (direction: -1 | 1) => {
    const currentIdx = ZOOM_STEPS.findIndex((z) => z >= zoomPercent);
    const baseIdx = currentIdx === -1 ? ZOOM_STEPS.length - 1 : currentIdx;
    const nextIdx = Math.max(0, Math.min(ZOOM_STEPS.length - 1, baseIdx + direction));
    onZoomChange(ZOOM_STEPS[nextIdx]);
  };

  const scaleStyle: React.CSSProperties | undefined =
    zoomPercent !== 100
      ? ({
          zoom: zoomPercent / 100,
        } as React.CSSProperties)
      : undefined;

  const toolbar = (
    <div className="px-3 py-2 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 min-w-0">
      <div className="min-w-0 flex items-center gap-1.5 flex-1">
        {collapsible && !isFullscreen && (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-expanded={!collapsed}
            title={collapsed ? 'Mở rộng khối này' : 'Thu gọn khối này'}
            className="w-8 h-8 sm:w-6 sm:h-6 rounded border border-slate-200 bg-white hover:border-[#0F2D52] text-[#0F2D52] inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            {collapsed ? (
              <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
            )}
          </button>
        )}
        <span className="text-xs font-bold text-[#0F2D52] truncate">{title}</span>
        {subtitle && (
          <span className="text-[11px] text-slate-500 hidden sm:inline truncate">· {subtitle}</span>
        )}
        {isSpotlighted && (
          <span className="text-[10px] font-bold text-[#C8102E] whitespace-nowrap shrink-0">
            · Đang chiếu lớp
          </span>
        )}
      </div>

      <div className="flex items-center gap-1 shrink-0 flex-wrap justify-end">
        {!collapsed && headerActions}

        {!collapsed && (
          <div className="inline-flex items-center rounded border border-slate-300 bg-white overflow-hidden">
            <button
              type="button"
              onClick={() => handleStepZoom(-1)}
              disabled={zoomPercent <= ZOOM_STEPS[0]}
              title="Thu nhỏ khối này"
              className="h-8 w-8 sm:h-6 sm:w-6 inline-flex items-center justify-center text-[#0F2D52] hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <Minus className="w-3 h-3" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => onZoomChange(100)}
              title="Đưa về 100%"
              className="h-8 sm:h-6 px-1.5 text-[10px] font-mono font-bold tabular-nums text-[#0F2D52] hover:bg-slate-100 border-x border-slate-200 cursor-pointer"
            >
              {zoomPercent}%
            </button>
            <button
              type="button"
              onClick={() => handleStepZoom(1)}
              disabled={zoomPercent >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
              title="Phóng to dễ đọc & nhập liệu"
              className="h-8 w-8 sm:h-6 sm:w-6 inline-flex items-center justify-center text-[#0F2D52] hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
            </button>
          </div>
        )}

        {!collapsed && zoomPercent !== 100 && (
          <button
            type="button"
            onClick={() => onZoomChange(100)}
            title="Khôi phục 100%"
            className="h-8 w-8 sm:h-6 sm:w-6 rounded border border-slate-300 bg-white hover:border-[#0F2D52] text-slate-600 inline-flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
          </button>
        )}

        {canSpotlight && onToggleSpotlight && !collapsed && (
          <button
            type="button"
            onClick={onToggleSpotlight}
            title="Đồng bộ chiếu tâm điểm khối này tới học sinh"
            className={`h-8 sm:h-6 px-2 rounded text-[11px] sm:text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
              isSpotlighted
                ? 'bg-[#C8102E] text-white'
                : 'border border-slate-300 bg-white text-[#0F2D52] hover:border-[#0F2D52]'
            }`}
          >
            <Radio className="w-3 h-3" aria-hidden="true" />
            <span>{isSpotlighted ? 'Tắt chiếu' : 'Chiếu lớp'}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (collapsed) setCollapsed(false);
            setIsFullscreen((prev) => !prev);
          }}
          title={isFullscreen ? 'Thu gọn lại (Esc)' : 'Mở toàn màn hình dễ xem & nhập liệu'}
          className={`h-8 sm:h-6 px-2 rounded text-[11px] sm:text-[10px] font-bold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
            isFullscreen
              ? 'bg-[#C8102E] hover:bg-[#A30D25] text-white'
              : 'border border-slate-300 bg-white text-[#0F2D52] hover:border-[#0F2D52]'
          }`}
        >
          {isFullscreen ? (
            <>
              <Minimize2 className="w-3 h-3" aria-hidden="true" />
              <span>Thu gọn</span>
            </>
          ) : (
            <>
              <Maximize2 className="w-3 h-3" aria-hidden="true" />
              <span className="hidden xs:inline sm:inline">Phóng to</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  if (isFullscreen) {
    return (
      <div
        className="fixed inset-0 z-[95] bg-slate-950/70 backdrop-blur-[2px] flex items-center justify-center p-1.5 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label={`Chế độ phóng to: ${title}`}
      >
        <div className="w-full h-full max-w-6xl max-h-[96dvh] bg-white rounded-xl border border-slate-300 shadow-2xl flex flex-col overflow-hidden">
          <div className="px-3 sm:px-4 py-2.5 bg-[#0F2D52] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <p className="text-sm font-bold truncate">{title}</p>
              {subtitle && <p className="text-[11px] text-slate-300 truncate">{subtitle}</p>}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div className="inline-flex items-center rounded bg-white/10 border border-white/20 overflow-hidden">
                <button
                  type="button"
                  onClick={() => handleStepZoom(-1)}
                  disabled={zoomPercent <= ZOOM_STEPS[0]}
                  className="h-9 w-9 sm:h-7 sm:w-7 inline-flex items-center justify-center text-white hover:bg-white/15 disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <span className="px-2 text-xs font-mono font-bold tabular-nums">{zoomPercent}%</span>
                <button
                  type="button"
                  onClick={() => handleStepZoom(1)}
                  disabled={zoomPercent >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
                  className="h-9 w-9 sm:h-7 sm:w-7 inline-flex items-center justify-center text-white hover:bg-white/15 disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                aria-label="Đóng cửa sổ phóng to"
                className="inline-flex items-center gap-1.5 h-9 sm:h-8 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold shadow-md whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="hidden sm:inline">Đóng (Esc)</span>
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-3 sm:p-4 bg-[#F8FAFC] min-w-0">
            <div style={scaleStyle}>{children}</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`rounded-lg border overflow-hidden transition-colors min-w-0 max-w-full ${
        isSpotlighted ? 'border-[#C8102E] ring-2 ring-red-200 bg-white' : 'border-slate-200 bg-white'
      } ${className}`}
    >
      {toolbar}
      {!collapsed && (
        <div className="overflow-x-auto min-w-0">
          <div style={scaleStyle}>{children}</div>
        </div>
      )}
    </div>
  );
};
