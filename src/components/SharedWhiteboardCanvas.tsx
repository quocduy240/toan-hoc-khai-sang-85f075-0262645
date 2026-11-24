import { useRef, useState } from 'react';
import {
  PenTool,
  Highlighter,
  ArrowUpRight,
  Type as TypeIcon,
  Undo2,
  Trash2,
  Lock,
} from 'lucide-react';
import type {
  BoardWhiteboardData,
  WhiteboardNote,
  WhiteboardPoint,
  WhiteboardStroke,
  WhiteboardTool,
} from '../types/zpdWhiteboard';

interface SharedWhiteboardCanvasProps {
  boardId: string;
  boardLabel: string;
  data: BoardWhiteboardData;
  canDraw: boolean;
  canClear: boolean;
  authorRole: 'teacher' | 'student';
  authorName: string;
  height?: number;
  compact?: boolean;
  onAddStroke: (boardId: string, stroke: WhiteboardStroke) => void;
  onAddNote: (boardId: string, note: WhiteboardNote) => void;
  onUndo: (boardId: string) => void;
  onClear: (boardId: string) => void;
}

const STROKE_COLORS = [
  { hex: '#0F2D52', label: 'Xanh đậm TKS' },
  { hex: '#C8102E', label: 'Đỏ nhấn' },
  { hex: '#059669', label: 'Xanh lục' },
  { hex: '#D97706', label: 'Vàng hổ phách' },
];

function buildSvgPath(points: WhiteboardPoint[]): string {
  if (points.length === 0) return '';
  return points
    .map((pt, idx) => `${idx === 0 ? 'M' : 'L'} ${(pt.x * 1000).toFixed(1)} ${(pt.y * 500).toFixed(1)}`)
    .join(' ');
}

export function SharedWhiteboardCanvas({
  boardId,
  boardLabel,
  data,
  canDraw,
  canClear,
  authorRole,
  authorName,
  height = 175,
  compact = false,
  onAddStroke,
  onAddNote,
  onUndo,
  onClear,
}: SharedWhiteboardCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [tool, setTool] = useState<WhiteboardTool>('pen');
  const [color, setColor] = useState<string>('#0F2D52');
  const [draftPoints, setDraftPoints] = useState<WhiteboardPoint[] | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [noteText, setNoteText] = useState('');

  function getNormalizedPoint(e: React.PointerEvent<SVGSVGElement>): WhiteboardPoint | null {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    return {
      x: Math.round(x * 10000) / 10000,
      y: Math.round(y * 10000) / 10000,
    };
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!canDraw) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    if (noteMode) {
      const trimmed = noteText.trim();
      if (trimmed) {
        onAddNote(boardId, {
          id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          x: pt.x,
          y: pt.y,
          text: trimmed,
          color,
          authorRole,
          authorName,
          createdAt: Date.now(),
        });
        setNoteText('');
        setNoteMode(false);
      }
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setDraftPoints([pt]);
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    if (!canDraw || !draftPoints) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    if (tool === 'arrow') {
      setDraftPoints([draftPoints[0], pt]);
      return;
    }

    const last = draftPoints[draftPoints.length - 1];
    const dx = pt.x - last.x;
    const dy = pt.y - last.y;
    if (dx * dx + dy * dy < 0.000025) return;
    if (draftPoints.length >= 200) return;
    setDraftPoints([...draftPoints, pt]);
  }

  function finishStroke() {
    if (!draftPoints || draftPoints.length < 2) {
      setDraftPoints(null);
      return;
    }
    const stroke: WhiteboardStroke = {
      id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tool,
      color,
      width: tool === 'highlighter' ? 11 : tool === 'arrow' ? 3 : 2.5,
      points: draftPoints,
      authorRole,
      authorName,
      createdAt: Date.now(),
    };
    setDraftPoints(null);
    onAddStroke(boardId, stroke);
  }

  const totalItems = data.strokes.length + data.notes.length;

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      {/* Whiteboard Toolbar */}
      <div className="px-3 py-2 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-semibold text-[#0F2D52]">
          <span>Bảng viết thời gian thực · {boardLabel}</span>
          <span className="font-mono text-[10px] text-slate-500 tabular-nums">
            ({totalItems} nét)
          </span>
        </div>

        {canDraw ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTool('pen');
                setNoteMode(false);
              }}
              title="Bút viết bảng"
              className={`h-7 px-2 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                !noteMode && tool === 'pen'
                  ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                  : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
              }`}
            >
              <PenTool className="w-3 h-3" aria-hidden="true" />
              {!compact && <span>Bút</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                setTool('highlighter');
                setNoteMode(false);
              }}
              title="Bút tô nhấn"
              className={`h-7 px-2 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                !noteMode && tool === 'highlighter'
                  ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                  : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
              }`}
            >
              <Highlighter className="w-3 h-3" aria-hidden="true" />
              {!compact && <span>Nhấn</span>}
            </button>

            <button
              type="button"
              onClick={() => {
                setTool('arrow');
                setNoteMode(false);
              }}
              title="Mũi tên suy luận"
              className={`h-7 px-2 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                !noteMode && tool === 'arrow'
                  ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                  : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
              }`}
            >
              <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
              {!compact && <span>Mũi tên</span>}
            </button>

            <button
              type="button"
              onClick={() => setNoteMode((v) => !v)}
              title="Đặt ghi chú chữ lên bảng"
              className={`h-7 px-2 rounded border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                noteMode
                  ? 'bg-[#C8102E] text-white border-[#C8102E]'
                  : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
              }`}
            >
              <TypeIcon className="w-3 h-3" aria-hidden="true" />
              {!compact && <span>Ghi chú</span>}
            </button>

            <span aria-hidden="true" className="text-slate-300 mx-0.5">
              |
            </span>

            <div className="inline-flex items-center gap-1">
              {STROKE_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  aria-label={c.label}
                  onClick={() => setColor(c.hex)}
                  className={`w-4 h-4 rounded-sm border cursor-pointer transition-transform ${
                    color === c.hex ? 'scale-115 ring-2 ring-[#0F2D52]/30 border-white' : 'border-slate-300'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>

            <button
              type="button"
              disabled={totalItems === 0}
              onClick={() => onUndo(boardId)}
              title="Hoàn tác nét gần nhất"
              className="h-7 px-2 rounded border border-slate-300 bg-white hover:border-[#0F2D52] disabled:opacity-40 text-[#0F2D52] cursor-pointer"
            >
              <Undo2 className="w-3 h-3" aria-hidden="true" />
            </button>

            {canClear && (
              <button
                type="button"
                disabled={totalItems === 0}
                onClick={() => onClear(boardId)}
                title="Xóa sạch bảng trắng"
                className="h-7 px-2 rounded border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-40 text-[#C8102E] cursor-pointer"
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
              </button>
            )}
          </div>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
            <Lock className="w-3 h-3 text-[#C8102E]" aria-hidden="true" />
            <span>Chỉ xem nét giảng trực tiếp của Giáo viên</span>
          </span>
        )}
      </div>

      {/* Quick Text Note Input Strip when noteMode is active */}
      {canDraw && noteMode && (
        <div className="px-3 py-2 bg-amber-50/70 border-b border-amber-200 flex items-center gap-2 text-xs">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Nhập công thức/chú thích (VD: Δy/Δx = 2) rồi nhấp vào vị trí trên bảng..."
            className="flex-1 h-7 px-2.5 rounded border border-amber-300 bg-white text-xs text-[#0F2D52]"
          />
          <span className="text-[11px] font-semibold text-amber-900 whitespace-nowrap">
            Nhấp lên bảng để ghim
          </span>
        </div>
      )}

      {/* Interactive Normalized Vector SVG Canvas */}
      <div className="relative bg-white" style={{ height }}>
        <svg
          ref={svgRef}
          viewBox="0 0 1000 500"
          preserveAspectRatio="none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          className={`w-full h-full block select-none ${
            canDraw ? (noteMode ? 'cursor-crosshair' : 'cursor-crosshair') : 'cursor-default'
          }`}
          style={{
            touchAction: 'none',
            backgroundImage:
              'radial-gradient(circle, rgba(15, 45, 82, 0.14) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }}
        >
          <defs>
            {STROKE_COLORS.map((c) => (
              <marker
                key={c.hex}
                id={`arrow-${boardId}-${c.hex.slice(1)}`}
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill={c.hex} />
              </marker>
            ))}
          </defs>

          {/* Committed synced strokes */}
          {data.strokes.map((stk) => {
            const isArrow = stk.tool === 'arrow' && stk.points.length >= 2;
            const start = stk.points[0];
            const end = stk.points[stk.points.length - 1];
            const colorHex = STROKE_COLORS.some((c) => c.hex === stk.color)
              ? stk.color
              : '#0F2D52';

            if (isArrow) {
              return (
                <line
                  key={stk.id}
                  x1={start.x * 1000}
                  y1={start.y * 500}
                  x2={end.x * 1000}
                  y2={end.y * 500}
                  stroke={colorHex}
                  strokeWidth={stk.width * 1.4}
                  strokeLinecap="round"
                  markerEnd={`url(#arrow-${boardId}-${colorHex.slice(1)})`}
                />
              );
            }

            return (
              <path
                key={stk.id}
                d={buildSvgPath(stk.points)}
                fill="none"
                stroke={stk.color}
                strokeWidth={stk.tool === 'highlighter' ? stk.width * 1.8 : stk.width * 1.4}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={stk.tool === 'highlighter' ? 0.28 : 0.95}
              />
            );
          })}

          {/* Live in-progress local stroke */}
          {draftPoints && draftPoints.length >= 2 && (
            tool === 'arrow' ? (
              <line
                x1={draftPoints[0].x * 1000}
                y1={draftPoints[0].y * 500}
                x2={draftPoints[draftPoints.length - 1].x * 1000}
                y2={draftPoints[draftPoints.length - 1].y * 500}
                stroke={color}
                strokeWidth={4}
                strokeLinecap="round"
                markerEnd={`url(#arrow-${boardId}-${color.slice(1)})`}
              />
            ) : (
              <path
                d={buildSvgPath(draftPoints)}
                fill="none"
                stroke={color}
                strokeWidth={tool === 'highlighter' ? 20 : 3.5}
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeOpacity={tool === 'highlighter' ? 0.28 : 0.95}
              />
            )
          )}
        </svg>

        {/* Pinned text annotations */}
        {data.notes.map((n) => (
          <div
            key={n.id}
            style={{
              left: `${(n.x * 100).toFixed(2)}%`,
              top: `${(n.y * 100).toFixed(2)}%`,
              borderColor: n.color,
              color: n.color,
            }}
            className="absolute -translate-y-1/2 max-w-[220px] px-2 py-0.5 rounded bg-white/95 border text-[11px] font-semibold shadow-xs pointer-events-none"
          >
            <span>{n.text}</span>
          </div>
        ))}

        {totalItems === 0 && !draftPoints && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-4 text-center">
            <p className="text-[11px] text-slate-400">
              {canDraw
                ? 'Vẽ trực tiếp bằng chuột/bút cảm ứng — nét viết tự động đồng bộ tức thì tới nhóm học sinh đang kết nối.'
                : 'Chưa có nét giảng trên bảng này. Nét viết từ Giáo viên sẽ xuất hiện tại đây theo thời gian thực.'}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
