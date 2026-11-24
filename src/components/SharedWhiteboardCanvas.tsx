import { useEffect, useMemo, useRef, useState } from 'react';
import {
  PenTool,
  Highlighter,
  ArrowUpRight,
  Minus,
  Square,
  Circle,
  Triangle,
  Compass,
  Eraser,
  Type as TypeIcon,
  Undo2,
  Trash2,
  Lock,
  Grid3X3,
  Magnet,
  ImagePlus,
  FileUp,
  Plus,
  ChevronLeft,
  ChevronRight,
  Download,
  Camera,
  Loader2,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type {
  BoardWhiteboardData,
  WhiteboardGridStyle,
  WhiteboardNote,
  WhiteboardPage,
  WhiteboardPoint,
  WhiteboardStroke,
  WhiteboardTool,
} from '../types/zpdWhiteboard';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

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
  onReplaceBoard?: (boardId: string, nextBoard: BoardWhiteboardData) => void;
  onExportSnapshotToReport?: (boardId: string, dataUrl: string, title: string) => void;
}

const STROKE_COLORS = [
  { hex: '#0F2D52', label: 'Xanh đậm TKS' },
  { hex: '#C8102E', label: 'Đỏ nhấn' },
  { hex: '#059669', label: 'Xanh lục' },
  { hex: '#D97706', label: 'Vàng hổ phách' },
  { hex: '#7C3AED', label: 'Tím hình học' },
];

const CANVAS_W = 1000;
const CANVAS_H = 500;
const SNAP_STEP_X = 0.025; // 25px on 1000px canvas
const SNAP_STEP_Y = 0.05; // 25px on 500px canvas

function normalizePages(data: BoardWhiteboardData): {
  pages: WhiteboardPage[];
  activeIdx: number;
} {
  if (Array.isArray(data.pages) && data.pages.length > 0) {
    const idx = Math.max(0, Math.min(data.pages.length - 1, data.activePageIndex ?? 0));
    return { pages: data.pages, activeIdx: idx };
  }
  return {
    pages: [
      {
        id: 'pg-1',
        title: 'Trang 1 · Bảng chính',
        backgroundImageUrl: data.backgroundImageUrl,
        gridStyle: data.gridStyle || 'dots',
        strokes: data.strokes || [],
        notes: data.notes || [],
      },
    ],
    activeIdx: 0,
  };
}

function packBoardData(pages: WhiteboardPage[], activeIdx: number): BoardWhiteboardData {
  const safeIdx = Math.max(0, Math.min(pages.length - 1, activeIdx));
  const cur = pages[safeIdx];
  return {
    strokes: cur.strokes,
    notes: cur.notes,
    activePageIndex: safeIdx,
    gridStyle: cur.gridStyle,
    backgroundImageUrl: cur.backgroundImageUrl,
    pages,
  };
}

function buildSvgPath(points: WhiteboardPoint[]): string {
  if (points.length === 0) return '';
  return points
    .map(
      (pt, idx) =>
        `${idx === 0 ? 'M' : 'L'} ${(pt.x * CANVAS_W).toFixed(1)} ${(pt.y * CANVAS_H).toFixed(1)}`
    )
    .join(' ');
}

function distancePtToStroke(pt: WhiteboardPoint, stk: WhiteboardStroke): number {
  let minD = Infinity;
  for (const p of stk.points) {
    const dx = (p.x - pt.x) * 2; // adjust for 2:1 aspect ratio
    const dy = p.y - pt.y;
    const d = Math.hypot(dx, dy);
    if (d < minD) minD = d;
  }
  return minD;
}

async function compressImageFile(file: File, maxDim = 1100): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.onerror = () => reject(new Error('Không thể đọc file ảnh.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Không thể tải file.'));
    reader.readAsDataURL(file);
  });
}

async function renderPdfToSlideImages(file: File, maxPages = 6): Promise<string[]> {
  const buf = await file.arrayBuffer();
  const doc = await pdfjsLib.getDocument({ data: buf }).promise;
  const pageCount = Math.min(doc.numPages, maxPages);
  const results: string[] = [];

  for (let i = 1; i <= pageCount; i += 1) {
    const page = await doc.getPage(i);
    const baseVp = page.getViewport({ scale: 1 });
    const scale = Math.min(1.8, 1050 / Math.max(baseVp.width, 1));
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) continue;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    results.push(canvas.toDataURL('image/jpeg', 0.78));
  }
  return results;
}

export function SharedWhiteboardCanvas({
  boardId,
  boardLabel,
  data,
  canDraw,
  canClear,
  authorRole,
  authorName,
  height = 240,
  compact = false,
  onAddStroke,
  onAddNote,
  onUndo,
  onClear,
  onReplaceBoard,
  onExportSnapshotToReport,
}: SharedWhiteboardCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const { pages, activeIdx } = useMemo(() => normalizePages(data), [data]);
  const activePage = pages[activeIdx];

  const [tool, setTool] = useState<WhiteboardTool>('pen');
  const [color, setColor] = useState<string>('#0F2D52');
  const [strokeWidth, setStrokeWidth] = useState<number>(2.5);
  const [dashed, setDashed] = useState<boolean>(false);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(false);
  const [cursorCoord, setCursorCoord] = useState<{ x: number; y: number } | null>(null);
  const [draftPoints, setDraftPoints] = useState<WhiteboardPoint[] | null>(null);

  const [noteMode, setNoteMode] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteFontSize, setNoteFontSize] = useState<number>(13);

  const [importingMedia, setImportingMedia] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  // Clear stale notice automatically
  useEffect(() => {
    if (!mediaNotice) return;
    const t = window.setTimeout(() => setMediaNotice(null), 4500);
    return () => window.clearTimeout(t);
  }, [mediaNotice]);

  function commitPages(nextPages: WhiteboardPage[], nextIdx: number) {
    const packed = packBoardData(nextPages, nextIdx);
    if (onReplaceBoard) {
      onReplaceBoard(boardId, packed);
    }
  }

  function getNormalizedPoint(e: React.PointerEvent<SVGSVGElement>): WhiteboardPoint | null {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    let x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    let y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    if (snapToGrid && tool !== 'pen' && tool !== 'highlighter' && tool !== 'eraser') {
      x = Math.round(x / SNAP_STEP_X) * SNAP_STEP_X;
      y = Math.round(y / SNAP_STEP_Y) * SNAP_STEP_Y;
    }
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
        const newNote: WhiteboardNote = {
          id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          x: pt.x,
          y: pt.y,
          text: trimmed,
          color,
          fontSize: noteFontSize,
          authorRole,
          authorName,
          createdAt: Date.now(),
        };
        if (onReplaceBoard && pages.length > 1) {
          const nextPages = pages.map((pg, idx) =>
            idx === activeIdx ? { ...pg, notes: [...pg.notes.slice(-29), newNote] } : pg
          );
          commitPages(nextPages, activeIdx);
        } else {
          onAddNote(boardId, newNote);
        }
        setNoteText('');
        setNoteMode(false);
      }
      return;
    }

    if (tool === 'eraser') {
      const hitStroke = activePage.strokes.find((stk) => distancePtToStroke(pt, stk) < 0.055);
      if (hitStroke && onReplaceBoard) {
        const nextPages = pages.map((pg, idx) =>
          idx === activeIdx
            ? { ...pg, strokes: pg.strokes.filter((s) => s.id !== hitStroke.id) }
            : pg
        );
        commitPages(nextPages, activeIdx);
      } else {
        const hitNote = activePage.notes.find(
          (n) => Math.hypot((n.x - pt.x) * 2, n.y - pt.y) < 0.08
        );
        if (hitNote && onReplaceBoard) {
          const nextPages = pages.map((pg, idx) =>
            idx === activeIdx ? { ...pg, notes: pg.notes.filter((n) => n.id !== hitNote.id) } : pg
          );
          commitPages(nextPages, activeIdx);
        }
      }
      return;
    }

    e.currentTarget.setPointerCapture(e.pointerId);
    setDraftPoints([pt]);
  }

  function handlePointerMove(e: React.PointerEvent<SVGSVGElement>) {
    const pt = getNormalizedPoint(e);
    if (pt) {
      // Display mathematical Cartesian CAD coordinates centered at (0,0) in [-10..10] x [-5..5]
      setCursorCoord({
        x: Math.round((pt.x - 0.5) * 20 * 10) / 10,
        y: Math.round((0.5 - pt.y) * 10 * 10) / 10,
      });
    }
    if (!canDraw || !draftPoints || !pt) return;

    const isTwoPointShape =
      tool === 'line' ||
      tool === 'arrow' ||
      tool === 'rect' ||
      tool === 'circle' ||
      tool === 'triangle' ||
      tool === 'angle';

    if (isTwoPointShape) {
      setDraftPoints([draftPoints[0], pt]);
      return;
    }

    const last = draftPoints[draftPoints.length - 1];
    const dx = pt.x - last.x;
    const dy = pt.y - last.y;
    if (dx * dx + dy * dy < 0.000025) return;
    if (draftPoints.length >= 220) return;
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
      width: tool === 'highlighter' ? Math.max(10, strokeWidth * 3.5) : strokeWidth,
      dashed: dashed && tool !== 'highlighter',
      points: draftPoints,
      authorRole,
      authorName,
      createdAt: Date.now(),
    };
    setDraftPoints(null);

    if (onReplaceBoard && (pages.length > 1 || activePage.backgroundImageUrl || activePage.gridStyle !== 'dots')) {
      const nextPages = pages.map((pg, idx) =>
        idx === activeIdx ? { ...pg, strokes: [...pg.strokes.slice(-149), stroke] } : pg
      );
      commitPages(nextPages, activeIdx);
    } else {
      onAddStroke(boardId, stroke);
    }
  }

  function handleCycleGridStyle() {
    if (!onReplaceBoard) return;
    const order: WhiteboardGridStyle[] = ['dots', 'grid', 'axes', 'blank'];
    const curIdx = order.indexOf(activePage.gridStyle || 'dots');
    const nextGrid = order[(curIdx + 1) % order.length];
    const nextPages = pages.map((pg, idx) =>
      idx === activeIdx ? { ...pg, gridStyle: nextGrid } : pg
    );
    commitPages(nextPages, activeIdx);
  }

  function handleAddBlankPage() {
    if (!onReplaceBoard || pages.length >= 12) return;
    const newPage: WhiteboardPage = {
      id: `pg-${Date.now().toString(36)}`,
      title: `Trang ${pages.length + 1}`,
      gridStyle: activePage.gridStyle || 'dots',
      strokes: [],
      notes: [],
    };
    commitPages([...pages, newPage], pages.length);
  }

  function handleSwitchPage(nextIdx: number) {
    if (!onReplaceBoard) return;
    commitPages(pages, Math.max(0, Math.min(pages.length - 1, nextIdx)));
  }

  function handleUndoCurrent() {
    if (onReplaceBoard) {
      const nextPages = pages.map((pg, idx) => {
        if (idx !== activeIdx) return pg;
        if (pg.strokes.length > 0) return { ...pg, strokes: pg.strokes.slice(0, -1) };
        if (pg.notes.length > 0) return { ...pg, notes: pg.notes.slice(0, -1) };
        return pg;
      });
      commitPages(nextPages, activeIdx);
    } else {
      onUndo(boardId);
    }
  }

  function handleClearCurrent() {
    if (onReplaceBoard) {
      const nextPages = pages.map((pg, idx) =>
        idx === activeIdx ? { ...pg, strokes: [], notes: [], backgroundImageUrl: undefined } : pg
      );
      commitPages(nextPages, activeIdx);
    } else {
      onClear(boardId);
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onReplaceBoard) return;

    setImportingMedia(true);
    setMediaNotice(null);
    try {
      if (file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')) {
        const slideUrls = await renderPdfToSlideImages(file, Math.max(1, 12 - pages.length));
        if (slideUrls.length === 0) {
          setMediaNotice('Không trích xuất được trang nào từ file PDF.');
          return;
        }
        const baseName = file.name.replace(/\.pdf$/i, '').slice(0, 28);
        const newSlides: WhiteboardPage[] = slideUrls.map((url, idx) => ({
          id: `pdf-${Date.now().toString(36)}-${idx}`,
          title: `${baseName} · Tr.${idx + 1}`,
          backgroundImageUrl: url,
          gridStyle: 'blank',
          strokes: [],
          notes: [],
        }));
        const nextPages = [...pages, ...newSlides].slice(0, 12);
        commitPages(nextPages, pages.length);
        setMediaNotice(`Đã nhúng ${slideUrls.length} trang PDF làm slide nền — vẽ trực tiếp lên đề!`);
      } else if (file.type.startsWith('image/')) {
        const imgUrl = await compressImageFile(file, 1080);
        const nextPages = pages.map((pg, idx) =>
          idx === activeIdx
            ? {
                ...pg,
                title: file.name.slice(0, 32) || pg.title,
                backgroundImageUrl: imgUrl,
                gridStyle: 'blank' as WhiteboardGridStyle,
              }
            : pg
        );
        commitPages(nextPages, activeIdx);
        setMediaNotice('Đã nhúng ảnh đề bài/slide vào trang bảng hiện tại.');
      } else {
        setMediaNotice('Vui lòng chọn ảnh (PNG/JPG/WebP) hoặc tài liệu PDF (PowerPoint/Word xuất PDF).');
      }
    } catch (err) {
      setMediaNotice(err instanceof Error ? err.message : 'Lỗi khi nhúng tài liệu vào bảng.');
    } finally {
      setImportingMedia(false);
    }
  }

  async function renderCompositePngDataUrl(): Promise<string> {
    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_W;
    canvas.height = CANVAS_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas không khả dụng');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. Background image / PDF slide
    if (activePage.backgroundImageUrl) {
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          const scale = Math.min(CANVAS_W / img.width, CANVAS_H / img.height);
          const dw = img.width * scale;
          const dh = img.height * scale;
          ctx.drawImage(img, (CANVAS_W - dw) / 2, (CANVAS_H - dh) / 2, dw, dh);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = activePage.backgroundImageUrl || '';
      });
    }

    // 2. Serialize SVG vector layer (grid + CAD shapes + strokes)
    const svgEl = svgRef.current;
    if (svgEl) {
      const serializer = new XMLSerializer();
      const svgStr = serializer.serializeToString(svgEl);
      const svgBlob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.onload = () => {
          ctx.drawImage(img, 0, 0, CANVAS_W, CANVAS_H);
          URL.revokeObjectURL(url);
          resolve();
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve();
        };
        img.src = url;
      });
    }

    // 3. Draw pinned text notes
    for (const n of activePage.notes) {
      const nx = n.x * CANVAS_W;
      const ny = n.y * CANVAS_H;
      const fs = (n.fontSize || 13) * 1.25;
      ctx.font = `600 ${fs}px sans-serif`;
      const tw = ctx.measureText(n.text).width;
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.strokeStyle = n.color;
      ctx.lineWidth = 1.5;
      ctx.fillRect(nx - 6, ny - fs, tw + 12, fs + 10);
      ctx.strokeRect(nx - 6, ny - fs, tw + 12, fs + 10);
      ctx.fillStyle = n.color;
      ctx.fillText(n.text, nx, ny - 2);
    }

    // 4. Watermark footer for parent clarity
    ctx.fillStyle = '#0F2D52';
    ctx.font = '600 12px monospace';
    ctx.fillText(`Toan Hoc Khai Sang (toankhaisang.app) · ${boardLabel} · ${activePage.title}`, 14, CANVAS_H - 12);

    return canvas.toDataURL('image/png');
  }

  async function handleExportPng(sendToParentReport: boolean) {
    try {
      const pngUrl = await renderCompositePngDataUrl();
      if (sendToParentReport && onExportSnapshotToReport) {
        onExportSnapshotToReport(boardId, pngUrl, `${boardLabel} — ${activePage.title}`);
        setMediaNotice('Đã chụp ảnh bảng và đính kèm vào Báo cáo Học tập Phụ huynh!');
      } else {
        const a = document.createElement('a');
        a.href = pngUrl;
        a.download = `bang-tks-${boardId}-trang-${activeIdx + 1}.png`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        setMediaNotice('Đã tải ảnh bảng PNG về máy.');
      }
    } catch {
      setMediaNotice('Không thể xuất ảnh bảng lúc này.');
    }
  }

  function renderStrokeElement(
    stk: {
      id: string;
      tool: WhiteboardTool;
      color: string;
      width: number;
      dashed?: boolean;
      points: WhiteboardPoint[];
    },
    isDraft = false
  ) {
    if (stk.points.length < 2) return null;
    const p0 = stk.points[0];
    const p1 = stk.points[stk.points.length - 1];
    const x1 = p0.x * CANVAS_W;
    const y1 = p0.y * CANVAS_H;
    const x2 = p1.x * CANVAS_W;
    const y2 = p1.y * CANVAS_H;
    const dashArr = stk.dashed ? '8 6' : undefined;
    const sw = stk.tool === 'highlighter' ? stk.width * 1.7 : stk.width * 1.3;
    const colorHex = STROKE_COLORS.some((c) => c.hex === stk.color) ? stk.color : '#0F2D52';

    if (stk.tool === 'line') {
      const distUnits = Math.hypot((x2 - x1) / 50, (y2 - y1) / 50);
      const angleDeg = Math.round((-Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI);
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      return (
        <g key={stk.id}>
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={colorHex}
            strokeWidth={sw}
            strokeDasharray={dashArr}
            strokeLinecap="round"
          />
          <circle cx={x1} cy={y1} r={3.5} fill={colorHex} />
          <circle cx={x2} cy={y2} r={3.5} fill={colorHex} />
          {distUnits > 0.3 && (
            <text
              x={mx}
              y={my - 8}
              textAnchor="middle"
              fill={colorHex}
              fontSize="12"
              fontFamily="monospace"
              fontWeight="700"
            >
              L={distUnits.toFixed(1)} · {angleDeg}°
            </text>
          )}
        </g>
      );
    }

    if (stk.tool === 'arrow') {
      return (
        <line
          key={stk.id}
          x1={x1}
          y1={y1}
          x2={x2}
          y2={y2}
          stroke={colorHex}
          strokeWidth={sw}
          strokeDasharray={dashArr}
          strokeLinecap="round"
          markerEnd={`url(#arrow-${boardId}-${colorHex.slice(1)})`}
        />
      );
    }

    if (stk.tool === 'rect') {
      const rx = Math.min(x1, x2);
      const ry = Math.min(y1, y2);
      const rw = Math.abs(x2 - x1);
      const rh = Math.abs(y2 - y1);
      return (
        <g key={stk.id}>
          <rect
            x={rx}
            y={ry}
            width={rw}
            height={rh}
            fill="none"
            stroke={colorHex}
            strokeWidth={sw}
            strokeDasharray={dashArr}
          />
          {rw > 24 && rh > 18 && (
            <text
              x={rx + rw / 2}
              y={ry - 6}
              textAnchor="middle"
              fill={colorHex}
              fontSize="12"
              fontFamily="monospace"
              fontWeight="700"
            >
              {(rw / 50).toFixed(1)} × {(rh / 50).toFixed(1)}
            </text>
          )}
        </g>
      );
    }

    if (stk.tool === 'circle') {
      const r = Math.hypot(x2 - x1, y2 - y1);
      return (
        <g key={stk.id}>
          <circle
            cx={x1}
            cy={y1}
            r={r}
            fill="none"
            stroke={colorHex}
            strokeWidth={sw}
            strokeDasharray={dashArr}
          />
          <circle cx={x1} cy={y1} r={3.5} fill={colorHex} />
          <line
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            stroke={colorHex}
            strokeWidth={1.5}
            strokeDasharray="4 4"
            opacity={0.75}
          />
          {r > 16 && (
            <text
              x={(x1 + x2) / 2}
              y={(y1 + y2) / 2 - 6}
              textAnchor="middle"
              fill={colorHex}
              fontSize="12"
              fontFamily="monospace"
              fontWeight="700"
            >
              R={(r / 50).toFixed(1)}
            </text>
          )}
        </g>
      );
    }

    if (stk.tool === 'triangle') {
      // Right/isosceles geometry triangle from apex/base drag
      const topX = (x1 + x2) / 2;
      const topY = Math.min(y1, y2);
      const baseY = Math.max(y1, y2);
      const leftX = Math.min(x1, x2);
      const rightX = Math.max(x1, x2);
      const poly = `${topX},${topY} ${leftX},${baseY} ${rightX},${baseY}`;
      return (
        <g key={stk.id}>
          <polygon
            points={poly}
            fill="none"
            stroke={colorHex}
            strokeWidth={sw}
            strokeDasharray={dashArr}
            strokeLinejoin="round"
          />
          {/* Altitude helper line */}
          <line
            x1={topX}
            y1={topY}
            x2={topX}
            y2={baseY}
            stroke={colorHex}
            strokeWidth={1.3}
            strokeDasharray="4 4"
            opacity={0.65}
          />
        </g>
      );
    }

    if (stk.tool === 'angle') {
      // CAD angle protractor: horizontal reference ray + dragged ray + degree arc
      const r = Math.max(30, Math.hypot(x2 - x1, y2 - y1));
      const arcR = Math.min(52, r * 0.55);
      const rad = Math.atan2(y2 - y1, x2 - x1);
      const deg = Math.round(((-rad * 180) / Math.PI + 360) % 360);
      const displayDeg = deg > 180 ? 360 - deg : deg;
      const arcEndX = x1 + Math.cos(rad) * arcR;
      const arcEndY = y1 + Math.sin(rad) * arcR;
      const sweep = y2 < y1 ? 0 : 1;
      return (
        <g key={stk.id}>
          <line
            x1={x1}
            y1={y1}
            x2={x1 + Math.max(60, r * 0.9)}
            y2={y1}
            stroke={colorHex}
            strokeWidth={sw}
            strokeDasharray="5 4"
          />
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={colorHex} strokeWidth={sw} />
          <path
            d={`M ${x1 + arcR} ${y1} A ${arcR} ${arcR} 0 0 ${sweep} ${arcEndX} ${arcEndY}`}
            fill="none"
            stroke="#C8102E"
            strokeWidth={2}
          />
          <text
            x={x1 + arcR + 12}
            y={y1 + (y2 < y1 ? -10 : 18)}
            fill="#C8102E"
            fontSize="13"
            fontFamily="monospace"
            fontWeight="700"
          >
            {displayDeg}°
          </text>
        </g>
      );
    }

    return (
      <path
        key={stk.id}
        d={buildSvgPath(stk.points)}
        fill="none"
        stroke={stk.color}
        strokeWidth={sw}
        strokeDasharray={dashArr}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeOpacity={stk.tool === 'highlighter' ? 0.28 : isDraft ? 0.85 : 0.96}
      />
    );
  }

  const totalItems = activePage.strokes.length + activePage.notes.length;
  const gridLabel =
    activePage.gridStyle === 'grid'
      ? 'Ô ly CAD'
      : activePage.gridStyle === 'axes'
        ? 'Hệ trục Oxy'
        : activePage.gridStyle === 'blank'
          ? 'Nền trắng'
          : 'Chấm bi';

  const cadTools: Array<{ id: WhiteboardTool; label: string; icon: typeof PenTool }> = [
    { id: 'pen', label: 'Bút viết', icon: PenTool },
    { id: 'highlighter', label: 'Tô sáng', icon: Highlighter },
    { id: 'line', label: 'Đoạn thẳng CAD', icon: Minus },
    { id: 'arrow', label: 'Mũi tên', icon: ArrowUpRight },
    { id: 'rect', label: 'Hình chữ nhật', icon: Square },
    { id: 'circle', label: 'Đường tròn R', icon: Circle },
    { id: 'triangle', label: 'Tam giác', icon: Triangle },
    { id: 'angle', label: 'Đo góc °', icon: Compass },
    { id: 'eraser', label: 'Tẩy nét', icon: Eraser },
  ];

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      {/* Row 1: Slide Page Navigation + Media Embed (Image / PDF) + Snapshot Export */}
      <div className="px-3 py-2 bg-[#0F2D52] text-white flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold truncate">{boardLabel}</span>
          <span aria-hidden="true" className="text-white/30">
            ·
          </span>
          <div className="inline-flex items-center gap-1 bg-white/10 rounded px-1.5 py-0.5 font-mono tabular-nums">
            <button
              type="button"
              disabled={activeIdx <= 0}
              onClick={() => handleSwitchPage(activeIdx - 1)}
              title="Trang trước"
              className="disabled:opacity-35 hover:text-amber-300 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
            <span className="px-1 text-[10px]">
              {activeIdx + 1}/{pages.length}
            </span>
            <button
              type="button"
              disabled={activeIdx >= pages.length - 1}
              onClick={() => handleSwitchPage(activeIdx + 1)}
              title="Trang tiếp"
              className="disabled:opacity-35 hover:text-amber-300 cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          {canDraw && onReplaceBoard && (
            <button
              type="button"
              disabled={pages.length >= 12}
              onClick={handleAddBlankPage}
              title="Thêm trang bảng mới"
              className="h-6 px-2 rounded bg-white/15 hover:bg-white/25 disabled:opacity-40 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>Trang mới</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {canDraw && onReplaceBoard && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={importingMedia}
                onClick={() => fileInputRef.current?.click()}
                title="Nhúng Ảnh đề bài, Tài liệu PDF nhiều trang hoặc Slide trình chiếu lên bảng"
                className="h-6 px-2 rounded bg-white text-[#0F2D52] hover:bg-slate-100 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                {importingMedia ? (
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                ) : (
                  <FileUp className="w-3 h-3 text-[#C8102E]" aria-hidden="true" />
                )}
                <span>{importingMedia ? 'Đang tách trang...' : 'Nhúng Ảnh / PDF / Slide'}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => void handleExportPng(false)}
            title="Tải ảnh bảng hiện tại (PNG)"
            className="h-6 px-2 rounded border border-white/25 hover:bg-white/15 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            {!compact && <span>Lưu PNG</span>}
          </button>

          {onExportSnapshotToReport && (
            <button
              type="button"
              onClick={() => void handleExportPng(true)}
              title="Chụp ảnh bảng kèm nét vẽ gửi trực tiếp vào Báo cáo Phụ huynh"
              className="h-6 px-2 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Camera className="w-3 h-3" aria-hidden="true" />
              <span>Gửi Báo cáo PH</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 2: AutoCAD Precision Toolbar + Text Typing + Grid/Snap Controls */}
      <div className="px-2.5 py-1.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-1.5">
        {canDraw ? (
          <>
            <div className="flex flex-wrap items-center gap-1">
              {cadTools.map((t) => {
                const Icon = t.icon;
                const active = !noteMode && tool === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setTool(t.id);
                      setNoteMode(false);
                    }}
                    title={t.label}
                    className={`h-7 px-2 rounded border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                        : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
                    }`}
                  >
                    <Icon className="w-3 h-3" aria-hidden="true" />
                    {!compact && <span className="hidden sm:inline">{t.label}</span>}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => setNoteMode((v) => !v)}
                title="Gõ chữ / Công thức dán lên bảng"
                className={`h-7 px-2 rounded border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  noteMode
                    ? 'bg-[#C8102E] text-white border-[#C8102E]'
                    : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
                }`}
              >
                <TypeIcon className="w-3 h-3" aria-hidden="true" />
                <span>Gõ chữ</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* CAD Dashed Line Toggle (for auxiliary geometry lines!) */}
              <button
                type="button"
                onClick={() => setDashed((v) => !v)}
                title="Bật/tắt Nét đứt (vẽ đường phụ hình học)"
                className={`h-7 px-2 rounded border text-[10px] font-mono font-semibold cursor-pointer ${
                  dashed
                    ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                    : 'bg-white text-[#0F2D52] border-slate-300'
                }`}
              >
                {dashed ? '--- Đứt' : '─── Liền'}
              </button>

              {/* CAD Snap-to-Grid Toggle */}
              <button
                type="button"
                onClick={() => setSnapToGrid((v) => !v)}
                title="Bắt điểm lưới chính xác kiểu AutoCAD"
                className={`h-7 px-2 rounded border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                  snapToGrid
                    ? 'bg-emerald-700 text-white border-emerald-700'
                    : 'bg-white text-[#0F2D52] border-slate-300'
                }`}
              >
                <Magnet className="w-3 h-3" aria-hidden="true" />
                <span>Snap</span>
              </button>

              {/* Grid / Coordinate Axes switcher */}
              {onReplaceBoard && (
                <button
                  type="button"
                  onClick={handleCycleGridStyle}
                  title="Đổi nền bảng: Chấm bi / Ô ly CAD / Hệ trục Oxy / Trắng"
                  className="h-7 px-2 rounded border border-slate-300 bg-white hover:border-[#0F2D52] text-[10px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Grid3X3 className="w-3 h-3" aria-hidden="true" />
                  <span>{gridLabel}</span>
                </button>
              )}

              {/* Width selector */}
              <select
                aria-label="Độ dày nét vẽ"
                value={strokeWidth}
                onChange={(e) => setStrokeWidth(Number(e.target.value))}
                className="h-7 px-1.5 rounded border border-slate-300 bg-white text-[10px] font-mono text-[#0F2D52]"
              >
                <option value={1.8}>Mảnh</option>
                <option value={2.5}>Vừa</option>
                <option value={4.5}>Đậm</option>
                <option value={7}>Rất đậm</option>
              </select>

              {/* Color swatches */}
              <div className="inline-flex items-center gap-1">
                {STROKE_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    aria-label={c.label}
                    onClick={() => setColor(c.hex)}
                    className={`w-4 h-4 rounded-sm border cursor-pointer transition-transform ${
                      color === c.hex
                        ? 'scale-115 ring-2 ring-[#0F2D52]/30 border-white'
                        : 'border-slate-300'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>

              <button
                type="button"
                disabled={totalItems === 0}
                onClick={handleUndoCurrent}
                title="Hoàn tác nét gần nhất"
                className="h-7 px-2 rounded border border-slate-300 bg-white hover:border-[#0F2D52] disabled:opacity-40 text-[#0F2D52] cursor-pointer"
              >
                <Undo2 className="w-3 h-3" aria-hidden="true" />
              </button>

              {canClear && (
                <button
                  type="button"
                  disabled={totalItems === 0 && !activePage.backgroundImageUrl}
                  onClick={handleClearCurrent}
                  title="Xóa sạch trang hiện tại"
                  className="h-7 px-2 rounded border border-red-200 bg-red-50 hover:bg-red-100 disabled:opacity-40 text-[#C8102E] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                </button>
              )}
            </div>
          </>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600">
            <Lock className="w-3 h-3 text-[#C8102E]" aria-hidden="true" />
            <span>Chế độ theo dõi trực tiếp nét vẽ & slide giảng của Giáo viên</span>
          </span>
        )}
      </div>

      {/* Text / Formula Typing Strip */}
      {canDraw && noteMode && (
        <div className="px-3 py-2 bg-amber-50/70 border-b border-amber-200 flex flex-wrap items-center gap-2 text-xs">
          <input
            type="text"
            value={noteText}
            onChange={(e) => setNoteText(e.target.value)}
            placeholder="Gõ chữ hoặc công thức (VD: ΔABC ∽ ΔDEF, k = Δy/Δx = 2) rồi nhấp lên vị trí cần đặt..."
            className="flex-1 min-w-[200px] h-8 px-2.5 rounded border border-amber-300 bg-white text-xs text-[#0F2D52]"
          />
          <select
            aria-label="Cỡ chữ ghi chú"
            value={noteFontSize}
            onChange={(e) => setNoteFontSize(Number(e.target.value))}
            className="h-8 px-2 rounded border border-amber-300 bg-white text-xs font-mono text-[#0F2D52]"
          >
            <option value={12}>12px</option>
            <option value={14}>14px</option>
            <option value={18}>18px</option>
          </select>
          <span className="text-[11px] font-semibold text-amber-900 whitespace-nowrap">
            Nhấp lên bảng để đặt chữ
          </span>
        </div>
      )}

      {mediaNotice && (
        <div className="px-3 py-1.5 bg-emerald-50 border-b border-emerald-200 text-[11px] font-semibold text-emerald-900 flex items-center justify-between gap-2">
          <span>{mediaNotice}</span>
          <button
            type="button"
            onClick={() => setMediaNotice(null)}
            className="underline cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}

      {/* Interactive Layered Multimedia CAD Stage */}
      <div className="relative bg-white overflow-hidden" style={{ height }}>
        {/* Layer 0: Embedded Image / PDF Page / Presentation Slide */}
        {activePage.backgroundImageUrl && (
          <img
            src={activePage.backgroundImageUrl}
            alt={activePage.title}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none bg-white"
          />
        )}

        {/* Layer 1: Vector CAD Grid + Shapes + Strokes */}
        <svg
          ref={svgRef}
          viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
          preserveAspectRatio="none"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={finishStroke}
          onPointerCancel={finishStroke}
          onPointerLeave={() => setCursorCoord(null)}
          className={`relative z-10 w-full h-full block select-none ${
            canDraw ? 'cursor-crosshair' : 'cursor-default'
          }`}
          style={{ touchAction: 'none' }}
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
            <pattern id={`dots-${boardId}`} width="25" height="25" patternUnits="userSpaceOnUse">
              <circle cx="12.5" cy="12.5" r="1.2" fill="rgba(15,45,82,0.18)" />
            </pattern>
            <pattern id={`grid-${boardId}`} width="25" height="25" patternUnits="userSpaceOnUse">
              <path
                d="M 25 0 L 0 0 0 25"
                fill="none"
                stroke="rgba(15,45,82,0.12)"
                strokeWidth="1"
              />
            </pattern>
          </defs>

          {/* Optional Grid or Cartesian Axes Background */}
          {activePage.gridStyle === 'dots' && (
            <rect width={CANVAS_W} height={CANVAS_H} fill={`url(#dots-${boardId})`} />
          )}
          {(activePage.gridStyle === 'grid' || activePage.gridStyle === 'axes') && (
            <rect width={CANVAS_W} height={CANVAS_H} fill={`url(#grid-${boardId})`} />
          )}
          {activePage.gridStyle === 'axes' && (
            <g stroke="#0F2D52" strokeWidth="1.5" opacity="0.55">
              <line x1="0" y1={CANVAS_H / 2} x2={CANVAS_W} y2={CANVAS_H / 2} />
              <line x1={CANVAS_W / 2} y1="0" x2={CANVAS_W / 2} y2={CANVAS_H} />
              <text x={CANVAS_W - 22} y={CANVAS_H / 2 - 8} fontSize="14" fontFamily="serif" fill="#0F2D52">
                x
              </text>
              <text x={CANVAS_W / 2 + 10} y="18" fontSize="14" fontFamily="serif" fill="#0F2D52">
                y
              </text>
              <text x={CANVAS_W / 2 + 6} y={CANVAS_H / 2 + 15} fontSize="12" fontFamily="monospace" fill="#0F2D52">
                O
              </text>
            </g>
          )}

          {/* Committed strokes & CAD shapes */}
          {activePage.strokes.map((stk) => renderStrokeElement(stk, false))}

          {/* Live in-progress local stroke / shape */}
          {draftPoints &&
            draftPoints.length >= 2 &&
            renderStrokeElement(
              {
                id: 'draft-live',
                tool,
                color,
                width: tool === 'highlighter' ? Math.max(10, strokeWidth * 3.5) : strokeWidth,
                dashed: dashed && tool !== 'highlighter',
                points: draftPoints,
              },
              true
            )}
        </svg>

        {/* Layer 2: Typed Text / Formula Notes */}
        {activePage.notes.map((n) => (
          <div
            key={n.id}
            style={{
              left: `${(n.x * 100).toFixed(2)}%`,
              top: `${(n.y * 100).toFixed(2)}%`,
              borderColor: n.color,
              color: n.color,
              fontSize: `${n.fontSize || 13}px`,
            }}
            className="absolute z-20 -translate-y-1/2 max-w-[280px] px-2 py-0.5 rounded bg-white/95 border font-semibold shadow-xs pointer-events-none"
          >
            <span>{n.text}</span>
          </div>
        ))}

        {/* Empty Canvas Hint */}
        {totalItems === 0 && !activePage.backgroundImageUrl && !draftPoints && (
          <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none px-4 text-center">
            <p className="text-[11px] text-slate-400 max-w-md">
              {canDraw
                ? 'Bảng CAD Đa phương tiện: Vẽ tay, dựng đường thẳng/đường tròn/đo góc chuẩn, gõ chữ hoặc bấm "Nhúng Ảnh / PDF / Slide" để giảng trực tiếp lên đề.'
                : 'Đang đồng bộ thời gian thực — nét giảng và tài liệu từ Giáo viên sẽ hiển thị tại đây.'}
            </p>
          </div>
        )}

        {/* AutoCAD Live Coordinate & Page Title Status Bar */}
        <div className="absolute bottom-1.5 left-2 right-2 z-20 flex items-center justify-between pointer-events-none text-[10px] font-mono tabular-nums">
          <span className="px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 text-slate-600 truncate max-w-[60%]">
            {activePage.title} · {totalItems} đối tượng
          </span>
          {cursorCoord && (
            <span className="px-1.5 py-0.5 rounded bg-[#0F2D52]/90 text-white">
              X: {cursorCoord.x.toFixed(1)} · Y: {cursorCoord.y.toFixed(1)}
              {snapToGrid ? ' · SNAP' : ''}
            </span>
          )}
        </div>
      </div>

      {/* Multi-Page Slide Thumbnails Strip when >1 page */}
      {pages.length > 1 && (
        <div className="px-2.5 py-1.5 bg-[#F8FAFC] border-t border-slate-200 flex items-center gap-1.5 overflow-x-auto">
          {pages.map((pg, idx) => (
            <button
              key={pg.id}
              type="button"
              onClick={() => handleSwitchPage(idx)}
              className={`px-2 py-1 rounded border text-[10px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                idx === activeIdx
                  ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                  : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
              }`}
            >
              {pg.backgroundImageUrl && <ImagePlus className="w-3 h-3" aria-hidden="true" />}
              <span>
                {idx + 1}. {pg.title.slice(0, 18)}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
