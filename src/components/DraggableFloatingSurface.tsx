import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  GripHorizontal,
  Maximize2,
  Minimize2,
  Minus,
  Move,
  Plus,
  RotateCcw,
  X,
} from 'lucide-react';

export interface DraggableFloatingSurfaceProps {
  /** Unique key used to persist user-preferred desktop position and zoom */
  storageKey: string;
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Default desktop width in px */
  defaultWidth?: number;
  /** Expanded desktop width in px */
  expandedWidth?: number;
  /** Initial desktop anchor corner */
  initialCorner?: 'bottom-right' | 'bottom-left' | 'top-right' | 'center-right';
  /** Allow zooming inner content (85% - 130%) */
  allowZoom?: boolean;
  /** Allow minimizing into a compact draggable chip */
  allowMinimize?: boolean;
  /** Optional z-index class */
  zIndexClass?: string;
  /** Optional custom header right actions */
  headerActions?: React.ReactNode;
  children: React.ReactNode;
}

interface Point {
  x: number;
  y: number;
}

const ZOOM_STEPS = [85, 100, 115, 130];

function readIsMobileViewport(): boolean {
  if (typeof window === 'undefined') return false;
  return window.innerWidth < 768;
}

function clampPoint(
  pt: Point,
  width: number,
  estimatedHeight: number,
  margin = 12
): Point {
  if (typeof window === 'undefined') return pt;
  const maxX = Math.max(margin, window.innerWidth - width - margin);
  const maxY = Math.max(margin, window.innerHeight - Math.min(estimatedHeight, window.innerHeight - margin * 2) - margin);
  return {
    x: Math.round(Math.max(margin, Math.min(maxX, pt.x))),
    y: Math.round(Math.max(margin, Math.min(maxY, pt.y))),
  };
}

function computeDefaultPoint(
  corner: NonNullable<DraggableFloatingSurfaceProps['initialCorner']>,
  width: number,
  estimatedHeight: number
): Point {
  if (typeof window === 'undefined') return { x: 24, y: 80 };
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const margin = 16;
  switch (corner) {
    case 'bottom-left':
      return clampPoint({ x: margin, y: vh - estimatedHeight - 72 }, width, estimatedHeight);
    case 'top-right':
      return clampPoint({ x: vw - width - margin, y: 72 }, width, estimatedHeight);
    case 'center-right':
      return clampPoint({ x: vw - width - margin, y: Math.max(68, (vh - estimatedHeight) / 2) }, width, estimatedHeight);
    case 'bottom-right':
    default:
      return clampPoint({ x: vw - width - margin, y: vh - estimatedHeight - 72 }, width, estimatedHeight);
  }
}

export const DraggableFloatingSurface: React.FC<DraggableFloatingSurfaceProps> = ({
  storageKey,
  isOpen,
  onClose,
  title,
  subtitle,
  defaultWidth = 440,
  expandedWidth = 640,
  initialCorner = 'bottom-right',
  allowZoom = true,
  allowMinimize = true,
  zIndexClass = 'z-[65]',
  headerActions,
  children,
}) => {
  const [isMobile, setIsMobile] = useState<boolean>(() => readIsMobileViewport());
  const [expanded, setExpanded] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [zoomPercent, setZoomPercent] = useState<number>(() => {
    try {
      const saved = localStorage.getItem(`tks-float-zoom:${storageKey}`);
      const parsed = saved ? Number(saved) : 100;
      return ZOOM_STEPS.includes(parsed) ? parsed : 100;
    } catch {
      return 100;
    }
  });

  const activeWidth = isMobile
    ? typeof window !== 'undefined'
      ? window.innerWidth
      : 375
    : Math.min(
        expanded ? expandedWidth : defaultWidth,
        typeof window !== 'undefined' ? window.innerWidth - 24 : defaultWidth
      );

  const estimatedHeight = minimized ? 54 : 520;

  const [pos, setPos] = useState<Point>(() => {
    try {
      const raw = localStorage.getItem(`tks-float-pos:${storageKey}`);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<Point>;
        if (typeof parsed.x === 'number' && typeof parsed.y === 'number') {
          return clampPoint({ x: parsed.x, y: parsed.y }, defaultWidth, 520);
        }
      }
    } catch {
      // Ignore storage error
    }
    return computeDefaultPoint(initialCorner, defaultWidth, 520);
  });

  const panelRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const persistPos = useCallback(
    (next: Point) => {
      try {
        localStorage.setItem(`tks-float-pos:${storageKey}`, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
    },
    [storageKey]
  );

  // Sync mobile/desktop breakpoint and re-clamp position on viewport resize
  useEffect(() => {
    const handleResize = () => {
      const mobileNow = readIsMobileViewport();
      setIsMobile(mobileNow);
      if (!mobileNow) {
        const h = panelRef.current?.offsetHeight || estimatedHeight;
        const w = Math.min(
          expanded ? expandedWidth : defaultWidth,
          window.innerWidth - 24
        );
        setPos((prev) => clampPoint(prev, w, h));
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [defaultWidth, expanded, expandedWidth, estimatedHeight]);

  // Re-clamp when opening or toggling expanded/minimized
  useEffect(() => {
    if (!isOpen || isMobile) return;
    const h = panelRef.current?.offsetHeight || estimatedHeight;
    setPos((prev) => clampPoint(prev, activeWidth, h));
  }, [isOpen, isMobile, activeWidth, estimatedHeight]);

  // Escape closes when open
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isMobile) return;
    // Do not start drag if clicking a button inside header
    if ((e.target as HTMLElement).closest('button, a, input, select')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const h = panelRef.current?.offsetHeight || estimatedHeight;
    const next = clampPoint(
      { x: dragRef.current.origX + dx, y: dragRef.current.origY + dy },
      activeWidth,
      h
    );
    setPos(next);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || dragRef.current.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore release errors
    }
    dragRef.current = null;
    persistPos(pos);
  };

  const handleResetPosition = () => {
    setExpanded(false);
    setMinimized(false);
    setZoomPercent(100);
    try {
      localStorage.setItem(`tks-float-zoom:${storageKey}`, '100');
    } catch {
      // Ignore
    }
    const resetPt = computeDefaultPoint(initialCorner, defaultWidth, 500);
    setPos(resetPt);
    persistPos(resetPt);
  };

  const handleStepZoom = (dir: -1 | 1) => {
    const idx = ZOOM_STEPS.findIndex((z) => z >= zoomPercent);
    const base = idx === -1 ? ZOOM_STEPS.length - 1 : idx;
    const next = ZOOM_STEPS[Math.max(0, Math.min(ZOOM_STEPS.length - 1, base + dir))];
    setZoomPercent(next);
    try {
      localStorage.setItem(`tks-float-zoom:${storageKey}`, String(next));
    } catch {
      // Ignore
    }
  };

  if (!isOpen) return null;

  // =========================================================================
  // SMARTPHONE VIEW (< 768px): Centered Native Bottom Sheet (Zero Overflow)
  // =========================================================================
  if (isMobile) {
    if (minimized) {
      return (
        <div className={`fixed bottom-16 inset-x-3 ${zIndexClass} flex justify-center pointer-events-none`}>
          <div className="pointer-events-auto w-full max-w-sm rounded-xl bg-[#0F2D52] text-white shadow-xl border border-white/15 px-3 py-2 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setMinimized(false)}
              className="min-w-0 flex-1 text-left text-xs font-bold truncate py-1 cursor-pointer"
            >
              {title} · Nhấn để mở lại
            </button>
            <button
              type="button"
              onClick={() => setMinimized(false)}
              aria-label="Mở rộng"
              className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng"
              className="w-9 h-9 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      );
    }

    return (
      <div
        className={`fixed inset-0 ${zIndexClass} flex flex-col justify-end bg-[#0F2D52]/45 backdrop-blur-[1px]`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="w-full max-w-full bg-white rounded-t-2xl border-t border-slate-200 shadow-2xl flex flex-col max-h-[86dvh] overflow-hidden tks-safe-bottom">
          {/* Top Grab Indicator */}
          <div className="pt-2 pb-1 flex justify-center bg-[#0F2D52]">
            <span className="w-10 h-1 rounded-full bg-white/30" aria-hidden="true" />
          </div>
          {/* Header */}
          <div className="px-4 py-2.5 bg-[#0F2D52] text-white flex items-center justify-between gap-2 shrink-0">
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-white truncate">{title}</h3>
              {subtitle && <p className="text-[11px] text-slate-300 truncate">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {headerActions}
              {allowZoom && (
                <div className="inline-flex items-center rounded-lg bg-white/10 border border-white/15 overflow-hidden">
                  <button
                    type="button"
                    onClick={() => handleStepZoom(-1)}
                    disabled={zoomPercent <= ZOOM_STEPS[0]}
                    aria-label="Thu nhỏ nội dung"
                    className="w-8 h-9 inline-flex items-center justify-center text-white disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="px-1 text-[10px] font-mono tabular-nums">{zoomPercent}%</span>
                  <button
                    type="button"
                    onClick={() => handleStepZoom(1)}
                    disabled={zoomPercent >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
                    aria-label="Phóng to nội dung"
                    className="w-8 h-9 inline-flex items-center justify-center text-white disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
              {allowMinimize && (
                <button
                  type="button"
                  onClick={() => setMinimized(true)}
                  aria-label="Thu gọn tạm để xem màn hình bên dưới"
                  className="w-9 h-9 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white cursor-pointer"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng cửa sổ"
                className="w-9 h-9 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] inline-flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto overflow-x-hidden min-w-0">
            <div style={zoomPercent !== 100 ? ({ zoom: zoomPercent / 100 } as React.CSSProperties) : undefined}>
              {children}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // DESKTOP / TABLET VIEW (>= 768px): Draggable & Viewport-Clamped Surface
  // =========================================================================
  return (
    <div
      ref={panelRef}
      role="dialog"
      aria-label={title}
      style={{
        transform: `translate3d(${pos.x}px, ${pos.y}px, 0)`,
        width: `${minimized ? Math.min(340, activeWidth) : activeWidth}px`,
      }}
      className={`fixed top-0 left-0 ${zIndexClass} max-w-[calc(100vw-24px)] max-h-[calc(100dvh-24px)] bg-white rounded-xl border border-slate-300 shadow-2xl flex flex-col overflow-hidden`}
    >
      {/* Draggable Handle Header */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        title="Giữ và kéo thanh tiêu đề này để di chuyển sang góc khác, không che thông tin bên dưới"
        className="px-3.5 py-2.5 bg-[#0F2D52] text-white flex items-center justify-between gap-2 shrink-0 select-none cursor-grab active:cursor-grabbing touch-none"
      >
        <div className="min-w-0 flex items-center gap-2">
          <GripHorizontal className="w-4 h-4 text-slate-300 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h3 className="text-xs font-bold text-white truncate">{title}</h3>
              {!minimized && (
                <span className="hidden sm:inline-flex items-center gap-0.5 text-[10px] text-slate-300 font-normal whitespace-nowrap">
                  <Move className="w-2.5 h-2.5" aria-hidden="true" />
                  Kéo di chuyển
                </span>
              )}
            </div>
            {subtitle && !minimized && (
              <p className="text-[10px] text-slate-300 truncate">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {!minimized && headerActions}
          {allowZoom && !minimized && (
            <div className="inline-flex items-center rounded bg-white/10 border border-white/15 overflow-hidden">
              <button
                type="button"
                onClick={() => handleStepZoom(-1)}
                disabled={zoomPercent <= ZOOM_STEPS[0]}
                title="Thu nhỏ cỡ hiển thị"
                className="w-6 h-7 inline-flex items-center justify-center text-white hover:bg-white/15 disabled:opacity-40 cursor-pointer"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="px-1 text-[10px] font-mono tabular-nums">{zoomPercent}%</span>
              <button
                type="button"
                onClick={() => handleStepZoom(1)}
                disabled={zoomPercent >= ZOOM_STEPS[ZOOM_STEPS.length - 1]}
                title="Phóng to dễ đọc & nhập liệu"
                className="w-6 h-7 inline-flex items-center justify-center text-white hover:bg-white/15 disabled:opacity-40 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          )}

          {!minimized && (
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              title={expanded ? 'Thu về kích thước chuẩn' : 'Mở rộng khung làm việc'}
              className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white cursor-pointer"
            >
              {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}

          {allowMinimize && (
            <button
              type="button"
              onClick={() => setMinimized((v) => !v)}
              title={minimized ? 'Mở lại nội dung' : 'Thu gọn thành thanh mỏng để nhìn phía dưới'}
              className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white cursor-pointer"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleResetPosition}
            title="Đưa về vị trí và cỡ chuẩn"
            className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ nổi"
            className="w-7 h-7 rounded bg-[#C8102E] hover:bg-[#A30D25] inline-flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      {!minimized && (
        <div className="flex-1 overflow-y-auto overflow-x-hidden min-w-0 bg-white">
          <div style={zoomPercent !== 100 ? ({ zoom: zoomPercent / 100 } as React.CSSProperties) : undefined}>
            {children}
          </div>
        </div>
      )}
    </div>
  );
};
