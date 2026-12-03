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
  Calculator,
  Sparkles,
  Wand2,
  Network,
  Ruler,
  TableProperties,
  GitCommitHorizontal,
  CloudUpload,
  ExternalLink,
  RotateCw,
  RotateCcw,
  X,
  Sigma,
  Check,
  Move,
} from 'lucide-react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import type {
  BoardWhiteboardData,
  WhiteboardGridStyle,
  WhiteboardMindmapNode,
  WhiteboardNote,
  WhiteboardPage,
  WhiteboardPoint,
  WhiteboardStroke,
  WhiteboardTool,
} from '../types/zpdWhiteboard';
import {
  beautifyFreehandMathStroke,
  createSignNumberLineTemplate,
  createVariationTableTemplate,
} from '../utils/mathShapeBeautifier';
import {
  MATH_FORMULA_SNIPPETS,
  MathFormulaNoteRenderer,
} from './MathFormulaNoteRenderer';
import {
  connectPersonalGoogleDrive,
  downloadPickedDriveFileAsBlob,
  getCachedDriveAccessToken,
  getCachedDriveUserEmail,
  openPersonalGoogleDrivePicker,
  parseGoogleDriveShareLink,
} from '../services/googleDriveBoardService';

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
  defaultToolMode?: 'simple' | 'advanced';
  allowPersonalGoogleDrive?: boolean;
  allowAiHandwritingToLatex?: boolean;
  onOpenCalculator?: (boardId: string) => void;
  onAddStroke: (boardId: string, stroke: WhiteboardStroke) => void;
  onAddStrokeBatch?: (boardId: string, strokes: WhiteboardStroke[]) => void;
  onStudentBoardActivity?: (boardId: string) => void;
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
    return {
      pages: data.pages.map((pg) => ({
        ...pg,
        strokes: Array.isArray(pg.strokes) ? pg.strokes : [],
        notes: Array.isArray(pg.notes) ? pg.notes : [],
        mindmapNodes: Array.isArray(pg.mindmapNodes) ? pg.mindmapNodes : [],
      })),
      activeIdx: idx,
    };
  }
  return {
    pages: [
      {
        id: 'pg-1',
        title: 'Trang 1 · Bảng chính',
        backgroundImageUrl: data.backgroundImageUrl,
        driveSourceUrl: data.driveSourceUrl,
        gridStyle: data.gridStyle || 'dots',
        strokes: data.strokes || [],
        notes: data.notes || [],
        mindmapNodes: data.mindmapNodes || [],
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
    mindmapNodes: cur.mindmapNodes || [],
    activePageIndex: safeIdx,
    gridStyle: cur.gridStyle,
    backgroundImageUrl: cur.backgroundImageUrl,
    driveSourceUrl: cur.driveSourceUrl,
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

/**
 * Scan-to-Canvas (Pure Client-Side Canvas2D — 0 LLM, <40ms):
 * Converts a notebook/scratchpad photo into a transparent PNG ink overlay:
 * grayscale -> adaptive paper threshold -> contrast-stretched dark ink -> transparent paper alpha=0.
 */
async function scanNotebookImageToTransparentPng(file: File, maxDim = 1100): Promise<string> {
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
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          reject(new Error('Canvas unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        const pixelCount = w * h;
        const lum = new Uint8Array(pixelCount);

        let sumLum = 0;
        for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
          const y = Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
          lum[p] = y;
          sumLum += y;
        }

        // Adaptive global-local paper threshold: paper occupies majority of pixels
        const meanLum = sumLum / Math.max(1, pixelCount);
        const paperThreshold = Math.max(118, Math.min(225, meanLum * 0.84));
        const softBand = 24;

        for (let i = 0, p = 0; i < data.length; i += 4, p += 1) {
          const y = lum[p];
          if (y >= paperThreshold) {
            // Pure paper background -> transparent
            data[i + 3] = 0;
          } else {
            // Preserve ink hue slightly while boosting legibility for teacher red-pen overlay
            const darkness = Math.max(0, Math.min(1, (paperThreshold - y) / Math.max(30, paperThreshold * 0.65)));
            const alphaFactor =
              y > paperThreshold - softBand
                ? (paperThreshold - y) / softBand
                : 1;
            const inkR = Math.round(Math.max(12, data[i] * (1 - darkness * 0.55)));
            const inkG = Math.round(Math.max(24, data[i + 1] * (1 - darkness * 0.55)));
            const inkB = Math.round(Math.max(52, data[i + 2] * (1 - darkness * 0.45)));
            data[i] = inkR;
            data[i + 1] = inkG;
            data[i + 2] = inkB;
            data[i + 3] = Math.round(Math.max(40, Math.min(255, alphaFactor * 255)));
          }
        }

        ctx.putImageData(imageData, 0, 0);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Không thể đọc ảnh vở nháp.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('Không thể tải ảnh vở nháp.'));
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
  defaultToolMode = 'simple',
  allowPersonalGoogleDrive = true,
  allowAiHandwritingToLatex = true,
  onOpenCalculator,
  onAddStroke,
  onAddStrokeBatch,
  onStudentBoardActivity,
  onAddNote,
  onUndo,
  onClear,
  onReplaceBoard,
  onExportSnapshotToReport,
}: SharedWhiteboardCanvasProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const scanInputRef = useRef<HTMLInputElement | null>(null);
  const noteInputRef = useRef<HTMLInputElement | null>(null);
  const strokeBatchQueueRef = useRef<WhiteboardStroke[]>([]);
  const strokeBatchTimerRef = useRef<number | null>(null);
  const onAddStrokeBatchRef = useRef(onAddStrokeBatch);
  const onAddStrokeRef = useRef(onAddStroke);
  onAddStrokeBatchRef.current = onAddStrokeBatch;
  onAddStrokeRef.current = onAddStroke;

  // Flush any buffered 40ms stroke batch on unmount
  useEffect(() => {
    return () => {
      if (strokeBatchTimerRef.current !== null) {
        window.clearTimeout(strokeBatchTimerRef.current);
        strokeBatchTimerRef.current = null;
      }
      if (strokeBatchQueueRef.current.length > 0) {
        const queued = strokeBatchQueueRef.current.splice(0);
        if (onAddStrokeBatchRef.current) {
          onAddStrokeBatchRef.current(boardId, queued);
        } else {
          for (const stk of queued) {
            onAddStrokeRef.current(boardId, stk);
          }
        }
      }
    };
  }, [boardId]);

  const { pages, activeIdx } = useMemo(() => normalizePages(data), [data]);
  const activePage = pages[activeIdx];
  const mindmapNodes = activePage.mindmapNodes || [];

  const [toolMode, setToolMode] = useState<'simple' | 'advanced'>(defaultToolMode);
  const [tool, setTool] = useState<WhiteboardTool>('pen');
  const [color, setColor] = useState<string>('#0F2D52');
  const [strokeWidth, setStrokeWidth] = useState<number>(2.5);
  const [dashed, setDashed] = useState<boolean>(false);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(false);
  const [cursorCoord, setCursorCoord] = useState<{ x: number; y: number } | null>(null);
  const [draftPoints, setDraftPoints] = useState<WhiteboardPoint[] | null>(null);

  // Math Formula + Text Typing Mode
  const [noteMode, setNoteMode] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [noteFontSize, setNoteFontSize] = useState<number>(14);
  const [noteIsFormula, setNoteIsFormula] = useState<boolean>(false);
  const [showFormulaPalette, setShowFormulaPalette] = useState<boolean>(true);

  // Media / Google Drive Personal Sharing state
  const [importingMedia, setImportingMedia] = useState(false);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [showDrivePanel, setShowDrivePanel] = useState(false);
  const [driveLinkInput, setDriveLinkInput] = useState('');
  const [driveBusy, setDriveBusy] = useState(false);
  const [driveEmail, setDriveEmail] = useState<string | null>(() => getCachedDriveUserEmail());

  // AI Handwriting-to-LaTeX OCR state
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrDraft, setOcrDraft] = useState<{
    mixedBoardNote: string;
    latex: string;
    confidence: string;
    notesVi: string;
  } | null>(null);

  // Interactive Geometry Instruments (Ruler cm + Protractor 180°)
  const [rulerState, setRulerState] = useState<{
    visible: boolean;
    x: number;
    y: number;
    angle: number;
  }>({ visible: false, x: 18, y: 58, angle: 0 });
  const [protractorState, setProtractorState] = useState<{
    visible: boolean;
    x: number;
    y: number;
    angle: number;
  }>({ visible: false, x: 52, y: 45, angle: 0 });
  const dragInstrumentRef = useRef<{
    kind: 'ruler' | 'protractor';
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
  } | null>(null);

  // Mindmap node editing & dragging
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingNodeText, setEditingNodeText] = useState<string>('');
  const dragMindmapRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  // Sync defaultToolMode if Backend policy changes while mounted
  useEffect(() => {
    setToolMode(defaultToolMode);
  }, [defaultToolMode]);

  // Clear stale notice automatically
  useEffect(() => {
    if (!mediaNotice) return;
    const t = window.setTimeout(() => setMediaNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [mediaNotice]);

  // Global pointer listeners for dragging Ruler / Protractor / Mindmap nodes
  useEffect(() => {
    function handleWindowMove(e: PointerEvent) {
      const stage = stageRef.current;
      if (!stage) return;
      const rect = stage.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      if (dragInstrumentRef.current) {
        const d = dragInstrumentRef.current;
        const dxPct = ((e.clientX - d.startClientX) / rect.width) * 100;
        const dyPct = ((e.clientY - d.startClientY) / rect.height) * 100;
        const nextX = Math.max(2, Math.min(88, d.startX + dxPct));
        const nextY = Math.max(4, Math.min(88, d.startY + dyPct));
        if (d.kind === 'ruler') {
          setRulerState((prev) => ({ ...prev, x: nextX, y: nextY }));
        } else {
          setProtractorState((prev) => ({ ...prev, x: nextX, y: nextY }));
        }
        return;
      }

      if (dragMindmapRef.current && onReplaceBoard) {
        const dm = dragMindmapRef.current;
        const dxNorm = (e.clientX - dm.startClientX) / rect.width;
        const dyNorm = (e.clientY - dm.startClientY) / rect.height;
        const nx = Math.max(0.06, Math.min(0.94, Math.round((dm.origX + dxNorm) * 1000) / 1000));
        const ny = Math.max(0.08, Math.min(0.92, Math.round((dm.origY + dyNorm) * 1000) / 1000));
        const nextPages = pages.map((pg, idx) =>
          idx === activeIdx
            ? {
                ...pg,
                mindmapNodes: (pg.mindmapNodes || []).map((nd) =>
                  nd.id === dm.nodeId ? { ...nd, x: nx, y: ny } : nd
                ),
              }
            : pg
        );
        commitPages(nextPages, activeIdx);
      }
    }

    function handleWindowUp() {
      dragInstrumentRef.current = null;
      dragMindmapRef.current = null;
    }

    window.addEventListener('pointermove', handleWindowMove);
    window.addEventListener('pointerup', handleWindowUp);
    return () => {
      window.removeEventListener('pointermove', handleWindowMove);
      window.removeEventListener('pointerup', handleWindowUp);
    };
  });

  function commitPages(nextPages: WhiteboardPage[], nextIdx: number) {
    const packed = packBoardData(nextPages, nextIdx);
    if (onReplaceBoard) {
      onReplaceBoard(boardId, packed);
    }
  }

  function insertMathSnippet(snippet: string) {
    setNoteText((prev) => {
      const trimmed = prev.trim();
      if (noteIsFormula) {
        return prev ? `${prev} ${snippet}` : snippet;
      }
      // If user is writing mixed Vietnamese + LaTeX, wrap snippet nicely in $...$
      const wrapped = `$${snippet}$`;
      return trimmed ? `${prev} ${wrapped}` : wrapped;
    });
    window.setTimeout(() => noteInputRef.current?.focus(), 0);
  }

  function placeNoteAt(x: number, y: number, overrideText?: string, forceFormulaFlag?: boolean) {
    const trimmed = (overrideText ?? noteText).trim();
    if (!trimmed) return;
    const newNote: WhiteboardNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      x,
      y,
      text: trimmed,
      isFormula: forceFormulaFlag ?? noteIsFormula,
      color,
      fontSize: noteFontSize,
      authorRole,
      authorName,
      createdAt: Date.now(),
    };
    if (onReplaceBoard && (pages.length > 1 || activePage.backgroundImageUrl || mindmapNodes.length > 0)) {
      const nextPages = pages.map((pg, idx) =>
        idx === activeIdx ? { ...pg, notes: [...pg.notes.slice(-29), newNote] } : pg
      );
      commitPages(nextPages, activeIdx);
    } else {
      onAddNote(boardId, newNote);
    }
    if (overrideText === undefined) {
      setNoteText('');
      setNoteMode(false);
    }
  }

  function getNormalizedPoint(e: React.PointerEvent<SVGSVGElement>): WhiteboardPoint | null {
    const el = svgRef.current;
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    let x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    let y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    if (
      snapToGrid &&
      tool !== 'pen' &&
      tool !== 'smart_pen' &&
      tool !== 'highlighter' &&
      tool !== 'eraser' &&
      tool !== 'mindmap'
    ) {
      x = Math.round(x / SNAP_STEP_X) * SNAP_STEP_X;
      y = Math.round(y / SNAP_STEP_Y) * SNAP_STEP_Y;
    }
    return {
      x: Math.round(x * 10000) / 10000,
      y: Math.round(y * 10000) / 10000,
    };
  }

  function handleAddMindmapNode(x: number, y: number, parentId?: string) {
    if (!onReplaceBoard) return;
    const existing = activePage.mindmapNodes || [];
    if (existing.length >= 24) {
      setMediaNotice('Đã đạt giới hạn tối đa 24 nút Sơ đồ tư duy trên trang này.');
      return;
    }
    const newNode: WhiteboardMindmapNode = {
      id: `mm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      parentId: parentId ?? null,
      x: Math.max(0.08, Math.min(0.92, x)),
      y: Math.max(0.1, Math.min(0.9, y)),
      label: parentId ? 'Ý nhánh mới' : 'Chủ đề Toán học',
      color,
      authorName,
      createdAt: Date.now(),
    };
    const nextPages = pages.map((pg, idx) =>
      idx === activeIdx ? { ...pg, mindmapNodes: [...(pg.mindmapNodes || []), newNode] } : pg
    );
    commitPages(nextPages, activeIdx);
    setEditingNodeId(newNode.id);
    setEditingNodeText(newNode.label);
  }

  function handleSaveMindmapNodeText(nodeId: string) {
    if (!onReplaceBoard) {
      setEditingNodeId(null);
      return;
    }
    const nextLabel = editingNodeText.trim() || 'Ý chính';
    const nextPages = pages.map((pg, idx) =>
      idx === activeIdx
        ? {
            ...pg,
            mindmapNodes: (pg.mindmapNodes || []).map((nd) =>
              nd.id === nodeId ? { ...nd, label: nextLabel } : nd
            ),
          }
        : pg
    );
    commitPages(nextPages, activeIdx);
    setEditingNodeId(null);
  }

  function handleDeleteMindmapNode(nodeId: string) {
    if (!onReplaceBoard) return;
    // Remove node and its recursive descendants
    const toRemove = new Set<string>([nodeId]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const nd of mindmapNodes) {
        if (nd.parentId && toRemove.has(nd.parentId) && !toRemove.has(nd.id)) {
          toRemove.add(nd.id);
          changed = true;
        }
      }
    }
    const nextPages = pages.map((pg, idx) =>
      idx === activeIdx
        ? {
            ...pg,
            mindmapNodes: (pg.mindmapNodes || []).filter((nd) => !toRemove.has(nd.id)),
          }
        : pg
    );
    commitPages(nextPages, activeIdx);
  }

  function handlePointerDown(e: React.PointerEvent<SVGSVGElement>) {
    if (!canDraw) return;
    const pt = getNormalizedPoint(e);
    if (!pt) return;

    if (noteMode) {
      placeNoteAt(pt.x, pt.y);
      return;
    }

    if (tool === 'mindmap') {
      handleAddMindmapNode(pt.x, pt.y);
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

    let finalTool: WhiteboardTool = tool;
    let finalPoints = draftPoints;

    if (tool === 'smart_pen') {
      const beautified = beautifyFreehandMathStroke(draftPoints);
      finalTool = beautified.tool;
      finalPoints = beautified.points;
      if (beautified.recognizedLabel) {
        setMediaNotice(beautified.recognizedLabel);
      }
    }

    const stroke: WhiteboardStroke = {
      id: `stk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tool: finalTool,
      color,
      width: finalTool === 'highlighter' ? Math.max(10, strokeWidth * 3.5) : strokeWidth,
      dashed: dashed && finalTool !== 'highlighter',
      points: finalPoints,
      authorRole,
      authorName,
      createdAt: Date.now(),
    };
    setDraftPoints(null);

    if (
      onReplaceBoard &&
      (pages.length > 1 ||
        activePage.backgroundImageUrl ||
        activePage.gridStyle !== 'dots' ||
        mindmapNodes.length > 0)
    ) {
      const nextPages = pages.map((pg, idx) =>
        idx === activeIdx ? { ...pg, strokes: [...pg.strokes.slice(-149), stroke] } : pg
      );
      commitPages(nextPages, activeIdx);
    } else if (onAddStrokeBatch) {
      // 40ms stroke batching window to reduce WS packets under fast handwriting
      strokeBatchQueueRef.current.push(stroke);
      if (strokeBatchTimerRef.current === null) {
        strokeBatchTimerRef.current = window.setTimeout(() => {
          strokeBatchTimerRef.current = null;
          const queued = strokeBatchQueueRef.current.splice(0);
          if (queued.length > 0) {
            onAddStrokeBatchRef.current?.(boardId, queued);
          }
        }, 40);
      }
    } else {
      onAddStroke(boardId, stroke);
    }
    onStudentBoardActivity?.(boardId);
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
      mindmapNodes: [],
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
        if ((pg.mindmapNodes || []).length > 0) {
          return { ...pg, mindmapNodes: (pg.mindmapNodes || []).slice(0, -1) };
        }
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
        idx === activeIdx
          ? {
              ...pg,
              strokes: [],
              notes: [],
              mindmapNodes: [],
              backgroundImageUrl: undefined,
              driveSourceUrl: undefined,
            }
          : pg
      );
      commitPages(nextPages, activeIdx);
    } else {
      onClear(boardId);
    }
  }

  function handleInsertTemplate(kind: 'variation_table' | 'sign_line') {
    if (!onReplaceBoard) return;
    const tpl =
      kind === 'variation_table'
        ? createVariationTableTemplate(authorRole, authorName)
        : createSignNumberLineTemplate(authorRole, authorName);
    const nextPages = pages.map((pg, idx) =>
      idx === activeIdx
        ? {
            ...pg,
            strokes: [...pg.strokes, ...tpl.strokes].slice(-150),
            notes: [...pg.notes, ...tpl.notes].slice(-30),
          }
        : pg
    );
    commitPages(nextPages, activeIdx);
    setMediaNotice(
      kind === 'variation_table'
        ? 'Đã chèn nhanh Bảng biến thiên mẫu (có thể vẽ thêm hoặc sửa giá trị trực tiếp).'
        : 'Đã chèn nhanh Trục số xét dấu f(x) mẫu.'
    );
  }

  async function embedUploadedFileToBoard(file: File, driveSourceUrl?: string) {
    if (!onReplaceBoard) return;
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
        driveSourceUrl,
        gridStyle: 'blank',
        strokes: [],
        notes: [],
        mindmapNodes: [],
      }));
      const nextPages = [...pages, ...newSlides].slice(0, 12);
      commitPages(nextPages, pages.length);
      setMediaNotice(
        `Đã nhúng ${slideUrls.length} trang PDF ${driveSourceUrl ? 'từ Google Drive' : ''} làm slide nền — vẽ trực tiếp lên đề!`
      );
    } else if (file.type.startsWith('image/')) {
      const imgUrl = await compressImageFile(file, 1080);
      const nextPages = pages.map((pg, idx) =>
        idx === activeIdx
          ? {
              ...pg,
              title: file.name.slice(0, 32) || pg.title,
              backgroundImageUrl: imgUrl,
              driveSourceUrl,
              gridStyle: 'blank' as WhiteboardGridStyle,
            }
          : pg
      );
      commitPages(nextPages, activeIdx);
      setMediaNotice(
        driveSourceUrl
          ? 'Đã nhúng ảnh đề bài từ Google Drive cá nhân lên bảng!'
          : 'Đã nhúng ảnh đề bài/slide vào trang bảng hiện tại.'
      );
    } else {
      setMediaNotice('Vui lòng chọn ảnh (PNG/JPG/WebP) hoặc tài liệu PDF (Google Docs/Slides xuất PDF).');
    }
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onReplaceBoard) return;

    setImportingMedia(true);
    setMediaNotice(null);
    try {
      await embedUploadedFileToBoard(file);
    } catch (err) {
      setMediaNotice(err instanceof Error ? err.message : 'Lỗi khi nhúng tài liệu vào bảng.');
    } finally {
      setImportingMedia(false);
    }
  }

  async function handleScanNotebookUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onReplaceBoard) return;

    setImportingMedia(true);
    setMediaNotice(null);
    try {
      const transparentPng = await scanNotebookImageToTransparentPng(file, 1100);
      const nextPages = pages.map((pg, idx) =>
        idx === activeIdx
          ? {
              ...pg,
              title: `Vở nháp · ${file.name.slice(0, 22)}`,
              backgroundImageUrl: transparentPng,
              gridStyle: 'dots' as WhiteboardGridStyle,
            }
          : pg
      );
      commitPages(nextPages, activeIdx);
      onStudentBoardActivity?.(boardId);
      setMediaNotice(
        'Đã tách nền giấy trắng thành nét mực trong suốt — Thầy có thể chấm bút đỏ trực tiếp lên bài làm!'
      );
    } catch (err) {
      setMediaNotice(err instanceof Error ? err.message : 'Không thể tách nền ảnh vở nháp.');
    } finally {
      setImportingMedia(false);
    }
  }

  async function handlePickFromPersonalGoogleDrive() {
    if (!onReplaceBoard) return;
    setDriveBusy(true);
    setMediaNotice(null);
    try {
      let token = getCachedDriveAccessToken();
      if (!token) {
        const connected = await connectPersonalGoogleDrive();
        token = connected.accessToken;
        setDriveEmail(connected.email);
      }

      const picked = await openPersonalGoogleDrivePicker(token);
      if (!picked) {
        setDriveBusy(false);
        return;
      }

      setMediaNotice(`Đang tải "${picked.name}" từ Google Drive cá nhân...`);
      const downloaded = await downloadPickedDriveFileAsBlob(picked, token);
      if (
        downloaded &&
        (downloaded.resolvedMime.startsWith('image/') ||
          downloaded.resolvedMime === 'application/pdf' ||
          downloaded.fileObj.name.toLowerCase().endsWith('.pdf'))
      ) {
        await embedUploadedFileToBoard(downloaded.fileObj, picked.url);
        setShowDrivePanel(false);
      } else {
        // Non-image/PDF Drive file: attach clickable source link on page + note
        const nextPages = pages.map((pg, idx) =>
          idx === activeIdx
            ? {
                ...pg,
                driveSourceUrl: picked.url,
                notes: [
                  ...pg.notes.slice(-29),
                  {
                    id: `drive-note-${Date.now()}`,
                    x: 0.12,
                    y: 0.16,
                    text: `Google Drive: ${picked.name}`,
                    color: '#0F2D52',
                    fontSize: 13,
                    authorRole,
                    authorName,
                    createdAt: Date.now(),
                  },
                ],
              }
            : pg
        );
        commitPages(nextPages, activeIdx);
        setMediaNotice(`Đã gắn liên kết tệp "${picked.name}" từ Google Drive lên bảng.`);
        setShowDrivePanel(false);
      }
    } catch (err) {
      setMediaNotice(
        err instanceof Error
          ? err.message
          : 'Không thể mở Google Drive lúc này. Bạn có thể dán link Google Drive ở ô bên cạnh.'
      );
    } finally {
      setDriveBusy(false);
    }
  }

  function handleEmbedPastedDriveLink() {
    if (!onReplaceBoard) return;
    const parsed = parseGoogleDriveShareLink(driveLinkInput);
    if (!parsed) {
      setMediaNotice(
        'Liên kết Google Drive chưa đúng định dạng (cần dạng drive.google.com/file/d/... hoặc docs.google.com/...).'
      );
      return;
    }
    const nextPages = pages.map((pg, idx) =>
      idx === activeIdx
        ? {
            ...pg,
            title: `Drive · ${parsed.fileId.slice(0, 10)}`,
            backgroundImageUrl: parsed.thumbnailUrl,
            driveSourceUrl: parsed.viewUrl,
            gridStyle: 'blank' as WhiteboardGridStyle,
          }
        : pg
    );
    commitPages(nextPages, activeIdx);
    setDriveLinkInput('');
    setShowDrivePanel(false);
    setMediaNotice('Đã nhúng bản xem trước & liên kết Google Drive lên bảng!');
  }

  async function handleRecognizeHandwritingToLatex() {
    if (activePage.strokes.length === 0) {
      setMediaNotice('Hãy viết công thức hoặc chữ tay lên bảng trước khi bấm chuyển đổi AI.');
      return;
    }
    setOcrLoading(true);
    setMediaNotice(null);
    try {
      const pngDataUrl = await renderCompositePngDataUrl();
      const res = await fetch('/api/zpd/handwriting-to-latex', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageDataUrl: pngDataUrl,
          contextHint: `${boardLabel} — ${activePage.title}`,
        }),
      });
      const dataJson = await res.json();
      if (!res.ok) {
        throw new Error(dataJson?.error || 'AI chưa đọc được nét viết tay lúc này.');
      }
      setOcrDraft({
        mixedBoardNote: String(dataJson.mixedBoardNote || dataJson.latex || ''),
        latex: String(dataJson.latex || ''),
        confidence: String(dataJson.confidence || 'medium'),
        notesVi: String(dataJson.notesVi || ''),
      });
    } catch (err) {
      setMediaNotice(
        err instanceof Error ? err.message : 'Lỗi kết nối dịch vụ AI nhận dạng nét vẽ.'
      );
    } finally {
      setOcrLoading(false);
    }
  }

  function handleCommitOcrDraft(clearRawStrokes: boolean) {
    if (!ocrDraft?.mixedBoardNote.trim()) return;
    const textVal = ocrDraft.mixedBoardNote.trim();
    const newNote: WhiteboardNote = {
      id: `ocr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      x: 0.14,
      y: 0.24,
      text: textVal,
      isFormula: !textVal.includes('$') && Boolean(ocrDraft.latex),
      color: '#0F2D52',
      fontSize: 15,
      authorRole,
      authorName,
      createdAt: Date.now(),
    };
    if (onReplaceBoard) {
      const nextPages = pages.map((pg, idx) =>
        idx === activeIdx
          ? {
              ...pg,
              strokes: clearRawStrokes ? [] : pg.strokes,
              notes: [...pg.notes.slice(-29), newNote],
            }
          : pg
      );
      commitPages(nextPages, activeIdx);
    } else {
      onAddNote(boardId, newNote);
    }
    setOcrDraft(null);
    setMediaNotice(
      clearRawStrokes
        ? 'Đã chuyển nét viết tay thành công thức LaTeX chuẩn và dọn sạch nét nháp!'
        : 'Đã dán công thức LaTeX chuẩn lên bảng!'
    );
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
        img.crossOrigin = 'anonymous';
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

    // 2. Serialize SVG vector layer (grid + CAD shapes + strokes + mindmap lines)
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

    // 3. Draw pinned text/formula notes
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
    ctx.fillText(
      `Toan Hoc Khai Sang (toankhaisang.app) · ${boardLabel} · ${activePage.title}`,
      14,
      CANVAS_H - 12
    );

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

  const totalItems = activePage.strokes.length + activePage.notes.length + mindmapNodes.length;
  const gridLabel =
    activePage.gridStyle === 'grid'
      ? 'Ô ly CAD'
      : activePage.gridStyle === 'axes'
        ? 'Hệ trục Oxy'
        : activePage.gridStyle === 'blank'
          ? 'Nền trắng'
          : 'Chấm bi';

  const simpleTools: Array<{ id: WhiteboardTool; label: string; icon: typeof PenTool }> = [
    { id: 'pen', label: 'Bút viết', icon: PenTool },
    { id: 'highlighter', label: 'Tô sáng', icon: Highlighter },
    { id: 'line', label: 'Đoạn thẳng', icon: Minus },
    { id: 'circle', label: 'Đường tròn', icon: Circle },
    { id: 'eraser', label: 'Tẩy nét', icon: Eraser },
  ];

  const advancedTools: Array<{ id: WhiteboardTool; label: string; icon: typeof PenTool }> = [
    { id: 'pen', label: 'Bút viết', icon: PenTool },
    { id: 'smart_pen', label: 'Nắn hình AI', icon: Wand2 },
    { id: 'highlighter', label: 'Tô sáng', icon: Highlighter },
    { id: 'line', label: 'Đoạn thẳng', icon: Minus },
    { id: 'arrow', label: 'Mũi tên', icon: ArrowUpRight },
    { id: 'rect', label: 'Chữ nhật', icon: Square },
    { id: 'circle', label: 'Đường tròn', icon: Circle },
    { id: 'triangle', label: 'Tam giác', icon: Triangle },
    { id: 'angle', label: 'Đo góc °', icon: Compass },
    { id: 'mindmap', label: 'Sơ đồ tư duy', icon: Network },
    { id: 'eraser', label: 'Tẩy nét', icon: Eraser },
  ];

  const visibleTools = toolMode === 'advanced' ? advancedTools : simpleTools;

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      {/* Row 1: Slide Page Navigation + In-Board MOET Calculator + Media / Google Drive + Snapshot Export */}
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
              className="h-6 px-2 rounded bg-white/15 hover:bg-white/25 disabled:opacity-40 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3 h-3" aria-hidden="true" />
              <span>Trang mới</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* In-Board Draggable / Corner-Dockable MOET Calculator Trigger */}
          {onOpenCalculator && (
            <button
              type="button"
              onClick={() => onOpenCalculator(boardId)}
              title="Mở Máy tính cầm tay chuẩn Bộ GD&ĐT (kéo thả tự do & thu gọn góc)"
              className="h-6 px-2.5 rounded bg-amber-400 hover:bg-amber-300 text-[#0F2D52] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
            >
              <Calculator className="w-3 h-3" aria-hidden="true" />
              <span>Máy tính GD&amp;ĐT</span>
            </button>
          )}

          {canDraw && onReplaceBoard && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,application/pdf"
                onChange={(e) => void handleFileUpload(e)}
                className="hidden"
              />
              <input
                ref={scanInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleScanNotebookUpload(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={importingMedia}
                onClick={() => scanInputRef.current?.click()}
                title="Chụp hoặc tải ảnh vở nháp giấy — tự tách nền trắng thành nét mực trong suốt để Thầy chấm trực tiếp"
                className="h-6 px-2 rounded bg-emerald-500 hover:bg-emerald-400 text-[#0F2D52] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Camera className="w-3 h-3" aria-hidden="true" />
                <span>{compact ? 'Tách nháp' : 'Tách nền nháp'}</span>
              </button>
              <button
                type="button"
                disabled={importingMedia}
                onClick={() => fileInputRef.current?.click()}
                title="Nhúng Ảnh đề bài, Tài liệu PDF nhiều trang hoặc Slide trình chiếu từ máy tính"
                className="h-6 px-2 rounded bg-white text-[#0F2D52] hover:bg-slate-100 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                {importingMedia ? (
                  <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                ) : (
                  <FileUp className="w-3 h-3 text-[#C8102E]" aria-hidden="true" />
                )}
                <span>{importingMedia ? 'Đang tách...' : compact ? 'Ảnh/PDF' : 'Ảnh / PDF'}</span>
              </button>

              {allowPersonalGoogleDrive && (
                <button
                  type="button"
                  onClick={() => setShowDrivePanel((v) => !v)}
                  title="Gửi ảnh, PDF, tài liệu từ Google Drive cá nhân lên bảng"
                  className={`h-6 px-2 rounded text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 border ${
                    showDrivePanel
                      ? 'bg-emerald-500 text-white border-emerald-400'
                      : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                  }`}
                >
                  <CloudUpload className="w-3 h-3" aria-hidden="true" />
                  <span>Google Drive</span>
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => void handleExportPng(false)}
            title="Tải ảnh bảng hiện tại (PNG)"
            className="h-6 px-2 rounded border border-white/25 hover:bg-white/15 text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3 h-3" aria-hidden="true" />
            {!compact && <span>Lưu PNG</span>}
          </button>

          {onExportSnapshotToReport && (
            <button
              type="button"
              onClick={() => void handleExportPng(true)}
              title="Chụp ảnh bảng kèm nét vẽ gửi trực tiếp vào Báo cáo Phụ huynh"
              className="h-6 px-2 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Camera className="w-3 h-3" aria-hidden="true" />
              <span>Gửi PH</span>
            </button>
          )}
        </div>
      </div>

      {/* Personal Google Drive Inline Picker & Link Panel */}
      {canDraw && showDrivePanel && allowPersonalGoogleDrive && (
        <div className="px-3 py-2.5 bg-emerald-50/80 border-b border-emerald-200 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#0F2D52] font-bold">
              <CloudUpload className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>Chia sẻ Ảnh / PDF / Tài liệu từ Google Drive cá nhân lên bảng</span>
              {driveEmail && (
                <span className="font-mono text-[10px] font-normal text-emerald-800">
                  ({driveEmail})
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowDrivePanel(false)}
              className="w-6 h-6 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white inline-flex items-center justify-center cursor-pointer"
              title="Đóng bảng Google Drive"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={driveBusy}
              onClick={() => void handlePickFromPersonalGoogleDrive()}
              className="h-8 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              {driveBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <CloudUpload className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              )}
              <span>{driveBusy ? 'Đang mở Drive...' : 'Chọn tệp từ Google Drive (Chính thức)'}</span>
            </button>

            <div className="flex-1 min-w-[210px] flex items-center gap-1.5">
              <input
                type="url"
                value={driveLinkInput}
                onChange={(e) => setDriveLinkInput(e.target.value)}
                placeholder="Hoặc dán liên kết chia sẻ Google Drive (drive.google.com/file/d/...)"
                className="flex-1 h-8 px-2.5 rounded-lg border border-emerald-300 bg-white text-xs text-[#0F2D52]"
              />
              <button
                type="button"
                onClick={handleEmbedPastedDriveLink}
                className="h-8 px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                Nhúng link
              </button>
            </div>
          </div>
          <p className="text-[11px] text-slate-600">
            Hỗ trợ ảnh chụp bài làm, file PDF, Google Docs/Slides (tự xuất thành slide nền để thầy trò vẽ trực tiếp lên bài). Quyền truy cập chỉ đọc đúng tệp bạn chọn và tự xóa khỏi bộ nhớ khi đăng xuất.
          </p>
        </div>
      )}

      {/* Row 2: Simple / Advanced Switch + Math Drawing Tools + Text/Formula Trigger */}
      <div className="px-2.5 py-1.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-1.5">
        {canDraw ? (
          <>
            <div className="flex flex-wrap items-center gap-1">
              {/* Simple vs Advanced Segmented Switch */}
              <div
                className="inline-flex items-center rounded border border-slate-300 bg-white p-0.5 mr-1"
                role="group"
                aria-label="Chế độ công cụ vẽ Toán"
              >
                <button
                  type="button"
                  onClick={() => setToolMode('simple')}
                  className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                    toolMode === 'simple'
                      ? 'bg-[#0F2D52] text-white'
                      : 'text-slate-600 hover:text-[#0F2D52]'
                  }`}
                >
                  Đơn giản
                </button>
                <button
                  type="button"
                  onClick={() => setToolMode('advanced')}
                  className={`h-6 px-2 rounded text-[10px] font-bold cursor-pointer whitespace-nowrap ${
                    toolMode === 'advanced'
                      ? 'bg-[#C8102E] text-white'
                      : 'text-slate-600 hover:text-[#0F2D52]'
                  }`}
                >
                  Nâng cao
                </button>
              </div>

              {visibleTools.map((t) => {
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
                    className={`h-7 px-2 rounded border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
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

              {/* Upgraded T Gõ chữ + Công thức Toán */}
              <button
                type="button"
                onClick={() => setNoteMode((v) => !v)}
                title="Gõ chữ tiếng Việt kết hợp Công thức Toán (LaTeX / KaTeX) dán lên bảng"
                className={`h-7 px-2 rounded border text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0 ${
                  noteMode
                    ? 'bg-[#C8102E] text-white border-[#C8102E]'
                    : 'bg-amber-50 text-[#0F2D52] border-amber-300 hover:border-[#0F2D52]'
                }`}
              >
                <TypeIcon className="w-3 h-3" aria-hidden="true" />
                <span>Gõ chữ &amp; Công thức</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {toolMode === 'advanced' && (
                <>
                  <button
                    type="button"
                    onClick={() => setDashed((v) => !v)}
                    title="Bật/tắt Nét đứt (vẽ đường phụ hình học)"
                    className={`h-7 px-2 rounded border text-[10px] font-mono font-semibold cursor-pointer whitespace-nowrap ${
                      dashed
                        ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                        : 'bg-white text-[#0F2D52] border-slate-300'
                    }`}
                  >
                    {dashed ? '--- Đứt' : '─── Liền'}
                  </button>

                  <button
                    type="button"
                    onClick={() => setSnapToGrid((v) => !v)}
                    title="Bắt điểm lưới chính xác kiểu AutoCAD"
                    className={`h-7 px-2 rounded border text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                      snapToGrid
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-[#0F2D52] border-slate-300'
                    }`}
                  >
                    <Magnet className="w-3 h-3" aria-hidden="true" />
                    <span>Snap</span>
                  </button>
                </>
              )}

              {onReplaceBoard && (
                <button
                  type="button"
                  onClick={handleCycleGridStyle}
                  title="Đổi nền bảng: Chấm bi / Ô ly CAD / Hệ trục Oxy / Trắng"
                  className="h-7 px-2 rounded border border-slate-300 bg-white hover:border-[#0F2D52] text-[10px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Grid3X3 className="w-3 h-3" aria-hidden="true" />
                  <span>{gridLabel}</span>
                </button>
              )}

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
                title="Hoàn tác thao tác gần nhất"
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
            <span>Chế độ theo dõi trực tiếp nét vẽ &amp; slide giảng của Giáo viên</span>
          </span>
        )}
      </div>

      {/* Row 2B: Dedicated Math Advanced Strip (Ruler, Protractor, Variation Table, Sign Line, AI Handwriting->LaTeX) */}
      {canDraw && toolMode === 'advanced' && (
        <div className="px-2.5 py-1.5 bg-slate-100/90 border-b border-slate-200 flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-mono font-bold text-slate-500 uppercase tracking-wider mr-0.5">
              Toán nâng cao:
            </span>
            <button
              type="button"
              onClick={() => setRulerState((s) => ({ ...s, visible: !s.visible }))}
              className={`h-6 px-2 rounded border font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                rulerState.visible
                  ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                  : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
              }`}
            >
              <Ruler className="w-3 h-3" aria-hidden="true" />
              <span>Thước kẻ cm</span>
            </button>

            <button
              type="button"
              onClick={() => setProtractorState((s) => ({ ...s, visible: !s.visible }))}
              className={`h-6 px-2 rounded border font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                protractorState.visible
                  ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                  : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
              }`}
            >
              <Compass className="w-3 h-3" aria-hidden="true" />
              <span>Thước đo góc 180°</span>
            </button>

            {onReplaceBoard && (
              <>
                <button
                  type="button"
                  onClick={() => handleInsertTemplate('variation_table')}
                  className="h-6 px-2 rounded border border-slate-300 bg-white hover:border-[#0F2D52] text-[#0F2D52] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <TableProperties className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                  <span>Bảng biến thiên</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleInsertTemplate('sign_line')}
                  className="h-6 px-2 rounded border border-slate-300 bg-white hover:border-[#0F2D52] text-[#0F2D52] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <GitCommitHorizontal className="w-3 h-3 text-violet-700" aria-hidden="true" />
                  <span>Trục số xét dấu</span>
                </button>
              </>
            )}
          </div>

          {allowAiHandwritingToLatex && (
            <button
              type="button"
              disabled={ocrLoading || activePage.strokes.length === 0}
              onClick={() => void handleRecognizeHandwritingToLatex()}
              title="Dùng AI chuyển nét viết tay trên bảng thành công thức Toán LaTeX sắc nét"
              className="h-6 px-2.5 rounded bg-violet-700 hover:bg-violet-800 disabled:opacity-40 text-white font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              {ocrLoading ? (
                <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="w-3 h-3 text-amber-300" aria-hidden="true" />
              )}
              <span>{ocrLoading ? 'AI đang đọc nét viết...' : 'Nét vẽ → LaTeX (AI)'}</span>
            </button>
          )}
        </div>
      )}

      {/* AI Handwriting-to-LaTeX Preview Bar */}
      {ocrDraft && (
        <div className="px-3 py-2.5 bg-violet-50 border-b border-violet-200 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-violet-950 inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-violet-700" aria-hidden="true" />
              <span>Kết quả nhận dạng chữ viết tay → Công thức LaTeX</span>
              <span className="font-mono text-[10px] text-violet-700">
                (Độ tin cậy: {ocrDraft.confidence})
              </span>
            </span>
            <button
              type="button"
              onClick={() => setOcrDraft(null)}
              className="w-6 h-6 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white inline-flex items-center justify-center cursor-pointer"
              title="Đóng xem trước"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input
              type="text"
              value={ocrDraft.mixedBoardNote}
              onChange={(e) =>
                setOcrDraft((prev) =>
                  prev ? { ...prev, mixedBoardNote: e.target.value } : null
                )
              }
              className="h-9 px-2.5 rounded-lg border border-violet-300 bg-white font-mono text-xs text-[#0F2D52]"
            />
            <div className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-violet-200 flex items-center text-[#0F2D52]">
              <MathFormulaNoteRenderer
                text={ocrDraft.mixedBoardNote}
                forceFormula={!ocrDraft.mixedBoardNote.includes('$')}
              />
            </div>
          </div>

          {ocrDraft.notesVi && (
            <p className="text-[11px] text-violet-900">{ocrDraft.notesVi}</p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCommitOcrDraft(true)}
              className="h-8 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dán công thức &amp; Dọn nét viết tay</span>
            </button>
            <button
              type="button"
              onClick={() => handleCommitOcrDraft(false)}
              className="h-8 px-3 rounded-lg border border-violet-300 bg-white hover:bg-violet-100 text-violet-950 font-semibold cursor-pointer"
            >
              Dán thêm (Giữ nguyên nét vẽ)
            </button>
          </div>
        </div>
      )}

      {/* Upgraded Text + Visual Math Formula Typing Strip */}
      {canDraw && noteMode && (
        <div className="px-3 py-2.5 bg-amber-50/85 border-b border-amber-200 space-y-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={noteInputRef}
              type="text"
              value={noteText}
              onChange={(e) => setNoteText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && noteText.trim()) {
                  e.preventDefault();
                  placeNoteAt(0.16, 0.28);
                }
              }}
              placeholder="Gõ chữ kèm công thức $...$ (VD: Giải $x^2 - 4x + 3 = 0 \Rightarrow x_1 = 1$) rồi nhấp lên bảng..."
              className="flex-1 min-w-[220px] h-8 px-2.5 rounded border border-amber-300 bg-white text-xs text-[#0F2D52] font-mono"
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
              <option value={22}>22px</option>
            </select>

            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#0F2D52] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={noteIsFormula}
                onChange={(e) => setNoteIsFormula(e.target.checked)}
              />
              <span>Thuần LaTeX</span>
            </label>

            <button
              type="button"
              onClick={() => setShowFormulaPalette((v) => !v)}
              className="h-8 px-2.5 rounded border border-amber-300 bg-white hover:bg-amber-100 text-[#0F2D52] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Sigma className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
              <span>{showFormulaPalette ? 'Ẩn ký hiệu' : 'Ký hiệu Toán'}</span>
            </button>

            <button
              type="button"
              disabled={!noteText.trim()}
              onClick={() => placeNoteAt(0.16, 0.28)}
              className="h-8 px-3 rounded bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-40 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
            >
              Đặt ngay lên bảng
            </button>
          </div>

          {/* Visual LaTeX Snippet Palette */}
          {showFormulaPalette && (
            <div className="flex flex-wrap items-center gap-1">
              {MATH_FORMULA_SNIPPETS.map((sn) => (
                <button
                  key={sn.label}
                  type="button"
                  title={`${sn.title} (${sn.insert})`}
                  onClick={() => insertMathSnippet(sn.insert)}
                  className="h-6 px-2 rounded border border-amber-300/90 bg-white hover:bg-[#0F2D52] hover:text-white text-[#0F2D52] text-[11px] font-semibold cursor-pointer transition-colors"
                >
                  {sn.label}
                </button>
              ))}
            </div>
          )}

          {/* Live KaTeX Preview */}
          {noteText.trim() && (
            <div className="px-2.5 py-1.5 rounded bg-white border border-amber-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[#0F2D52]">
                <span className="text-[10px] font-mono font-bold uppercase text-amber-800">
                  Xem trước:
                </span>
                <MathFormulaNoteRenderer text={noteText} forceFormula={noteIsFormula} />
              </div>
              <span className="text-[10px] font-semibold text-amber-900">
                Nhấp vào vị trí bất kỳ trên bảng hoặc bấm &quot;Đặt ngay lên bảng&quot;
              </span>
            </div>
          )}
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

      {/* Interactive Layered Multimedia CAD + Math Stage */}
      <div ref={stageRef} className="relative bg-white overflow-hidden" style={{ height }}>
        {/* Layer 0: Embedded Image / PDF Page / Presentation Slide */}
        {activePage.backgroundImageUrl && (
          <img
            src={activePage.backgroundImageUrl}
            alt={activePage.title}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none bg-white"
          />
        )}

        {/* Layer 1: Vector CAD Grid + Shapes + Strokes + Mindmap Bézier Branches */}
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
              <text
                x={CANVAS_W - 22}
                y={CANVAS_H / 2 - 8}
                fontSize="14"
                fontFamily="serif"
                fill="#0F2D52"
              >
                x
              </text>
              <text
                x={CANVAS_W / 2 + 10}
                y="18"
                fontSize="14"
                fontFamily="serif"
                fill="#0F2D52"
              >
                y
              </text>
              <text
                x={CANVAS_W / 2 + 6}
                y={CANVAS_H / 2 + 15}
                fontSize="12"
                fontFamily="monospace"
                fill="#0F2D52"
              >
                O
              </text>
            </g>
          )}

          {/* Mindmap Cubic Bézier Connectors */}
          {mindmapNodes.map((nd) => {
            if (!nd.parentId) return null;
            const parent = mindmapNodes.find((p) => p.id === nd.parentId);
            if (!parent) return null;
            const x1 = parent.x * CANVAS_W;
            const y1 = parent.y * CANVAS_H;
            const x2 = nd.x * CANVAS_W;
            const y2 = nd.y * CANVAS_H;
            const cx = (x1 + x2) / 2;
            return (
              <path
                key={`mm-edge-${nd.id}`}
                d={`M ${x1} ${y1} C ${cx} ${y1}, ${cx} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={nd.color || '#0F2D52'}
                strokeWidth="2.4"
                strokeLinecap="round"
                opacity={0.78}
              />
            );
          })}

          {/* Committed strokes & CAD shapes */}
          {activePage.strokes.map((stk) => renderStrokeElement(stk, false))}

          {/* Live in-progress local stroke / shape */}
          {draftPoints &&
            draftPoints.length >= 2 &&
            renderStrokeElement(
              {
                id: 'draft-live',
                tool: tool === 'smart_pen' ? 'pen' : tool,
                color,
                width: tool === 'highlighter' ? Math.max(10, strokeWidth * 3.5) : strokeWidth,
                dashed: dashed && tool !== 'highlighter',
                points: draftPoints,
              },
              true
            )}
        </svg>

        {/* Layer 2: Typed Text & KaTeX Formula Notes */}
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
            className="absolute z-20 -translate-y-1/2 max-w-[340px] px-2 py-0.5 rounded bg-white/95 border font-semibold shadow-xs pointer-events-none"
          >
            <MathFormulaNoteRenderer text={n.text} forceFormula={n.isFormula} />
          </div>
        ))}

        {/* Layer 3: Interactive Quick Math Mindmap Nodes */}
        {mindmapNodes.map((nd) => {
          const isEditing = editingNodeId === nd.id;
          return (
            <div
              key={nd.id}
              style={{
                left: `${(nd.x * 100).toFixed(2)}%`,
                top: `${(nd.y * 100).toFixed(2)}%`,
                borderColor: nd.color || '#0F2D52',
              }}
              className="absolute z-20 -translate-x-1/2 -translate-y-1/2 bg-white border-2 rounded-lg shadow-sm px-2 py-1 text-xs min-w-[96px] max-w-[220px]"
            >
              <div className="flex items-center gap-1">
                {canDraw && onReplaceBoard && (
                  <button
                    type="button"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      dragMindmapRef.current = {
                        nodeId: nd.id,
                        startClientX: e.clientX,
                        startClientY: e.clientY,
                        origX: nd.x,
                        origY: nd.y,
                      };
                    }}
                    title="Kéo để di chuyển nút sơ đồ"
                    className="text-slate-400 hover:text-[#0F2D52] cursor-move shrink-0"
                  >
                    <Move className="w-3 h-3" aria-hidden="true" />
                  </button>
                )}

                {isEditing ? (
                  <input
                    type="text"
                    autoFocus
                    value={editingNodeText}
                    onChange={(e) => setEditingNodeText(e.target.value)}
                    onBlur={() => handleSaveMindmapNodeText(nd.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveMindmapNodeText(nd.id);
                      if (e.key === 'Escape') setEditingNodeId(null);
                    }}
                    className="w-28 px-1 py-0.5 border border-slate-300 rounded text-[11px] font-semibold text-[#0F2D52] bg-white"
                  />
                ) : (
                  <button
                    type="button"
                    onDoubleClick={() => {
                      if (!canDraw) return;
                      setEditingNodeId(nd.id);
                      setEditingNodeText(nd.label);
                    }}
                    onClick={() => {
                      if (!canDraw) return;
                      setEditingNodeId(nd.id);
                      setEditingNodeText(nd.label);
                    }}
                    className="text-left font-bold text-[#0F2D52] text-[11px] leading-snug cursor-text truncate"
                    title="Nhấp để sửa nội dung nút (hỗ trợ $LaTeX$)"
                  >
                    <MathFormulaNoteRenderer text={nd.label} />
                  </button>
                )}

                {canDraw && onReplaceBoard && (
                  <div className="inline-flex items-center gap-0.5 ml-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddMindmapNode(
                          Math.min(0.9, nd.x + 0.16),
                          Math.min(0.88, Math.max(0.12, nd.y + (Math.random() - 0.5) * 0.24)),
                          nd.id
                        );
                      }}
                      title="Thêm nhánh con"
                      className="w-4 h-4 rounded bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-2.5 h-2.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteMindmapNode(nd.id);
                      }}
                      title="Xóa nút này"
                      className="w-4 h-4 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white inline-flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-2.5 h-2.5" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {/* Layer 4: Draggable & Rotatable cm Ruler Overlay */}
        {rulerState.visible && (
          <div
            style={{
              left: `${rulerState.x}%`,
              top: `${rulerState.y}%`,
              transform: `rotate(${rulerState.angle}deg)`,
              transformOrigin: 'left center',
            }}
            className="absolute z-30 select-none pointer-events-none"
          >
            <div className="pointer-events-auto inline-flex items-center gap-1 mb-0.5 px-1.5 py-0.5 rounded bg-[#0F2D52]/90 text-white text-[9px] font-mono shadow-xs">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragInstrumentRef.current = {
                    kind: 'ruler',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    startX: rulerState.x,
                    startY: rulerState.y,
                  };
                }}
                className="cursor-move inline-flex items-center gap-0.5 font-bold"
                title="Kéo di chuyển thước kẻ"
              >
                <Move className="w-2.5 h-2.5" />
                <span>Thước {rulerState.angle}°</span>
              </button>
              <button
                type="button"
                onClick={() => setRulerState((s) => ({ ...s, angle: s.angle - 5 }))}
                className="px-1 hover:bg-white/20 rounded cursor-pointer"
                title="Xoay -5°"
              >
                <RotateCcw className="w-2.5 h-2.5" />
              </button>
              <button
                type="button"
                onClick={() => setRulerState((s) => ({ ...s, angle: s.angle + 5 }))}
                className="px-1 hover:bg-white/20 rounded cursor-pointer"
                title="Xoay +5°"
              >
                <RotateCw className="w-2.5 h-2.5" />
              </button>
              <button
                type="button"
                onClick={() => setRulerState((s) => ({ ...s, angle: 0 }))}
                className="px-1 hover:bg-white/20 rounded cursor-pointer"
              >
                0°
              </button>
              <button
                type="button"
                onClick={() => setRulerState((s) => ({ ...s, visible: false }))}
                className="px-1 bg-[#C8102E] rounded cursor-pointer"
                title="Ẩn thước kẻ"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
            <svg
              width="320"
              height="42"
              viewBox="0 0 320 42"
              className="block rounded border border-amber-500/70 bg-amber-100/60 shadow-xs"
            >
              {Array.from({ length: 61 }).map((_, idx) => {
                const xPos = 10 + idx * 5;
                const isCm = idx % 5 === 0;
                return (
                  <g key={idx}>
                    <line
                      x1={xPos}
                      y1={0}
                      x2={xPos}
                      y2={isCm ? 16 : 9}
                      stroke="#0F2D52"
                      strokeWidth={isCm ? 1.3 : 0.7}
                    />
                    {isCm && (
                      <text
                        x={xPos}
                        y={28}
                        textAnchor="middle"
                        fontSize="8.5"
                        fontFamily="monospace"
                        fontWeight="700"
                        fill="#0F2D52"
                      >
                        {idx / 5}
                      </text>
                    )}
                  </g>
                );
              })}
              <text x="294" y="38" fontSize="8" fontFamily="monospace" fill="#78350F">
                cm
              </text>
            </svg>
          </div>
        )}

        {/* Layer 4B: Draggable & Rotatable 180° Protractor Overlay */}
        {protractorState.visible && (
          <div
            style={{
              left: `${protractorState.x}%`,
              top: `${protractorState.y}%`,
              transform: `rotate(${protractorState.angle}deg)`,
              transformOrigin: 'center bottom',
            }}
            className="absolute z-30 select-none pointer-events-none"
          >
            <svg
              width="210"
              height="112"
              viewBox="0 0 210 112"
              className="block overflow-visible"
            >
              <path
                d="M 10 105 A 95 95 0 0 1 200 105 Z"
                fill="rgba(219, 234, 254, 0.52)"
                stroke="#0F2D52"
                strokeWidth="1.5"
              />
              <circle cx="105" cy="105" r="3" fill="#C8102E" />
              {Array.from({ length: 19 }).map((_, idx) => {
                const deg = idx * 10;
                const rad = (deg * Math.PI) / 180;
                const xOuter = 105 - Math.cos(rad) * 95;
                const yOuter = 105 - Math.sin(rad) * 95;
                const xInner = 105 - Math.cos(rad) * (deg % 30 === 0 ? 80 : 87);
                const yInner = 105 - Math.sin(rad) * (deg % 30 === 0 ? 80 : 87);
                const xTxt = 105 - Math.cos(rad) * 68;
                const yTxt = 105 - Math.sin(rad) * 68;
                return (
                  <g key={deg}>
                    <line
                      x1={xOuter}
                      y1={yOuter}
                      x2={xInner}
                      y2={yInner}
                      stroke="#0F2D52"
                      strokeWidth={deg % 30 === 0 ? 1.3 : 0.7}
                    />
                    {deg % 30 === 0 && (
                      <text
                        x={xTxt}
                        y={yTxt + 3}
                        textAnchor="middle"
                        fontSize="8"
                        fontFamily="monospace"
                        fontWeight="700"
                        fill="#0F2D52"
                      >
                        {deg}°
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
            <div className="pointer-events-auto inline-flex items-center gap-1 mt-0.5 px-1.5 py-0.5 rounded bg-[#0F2D52]/90 text-white text-[9px] font-mono shadow-xs">
              <button
                type="button"
                onPointerDown={(e) => {
                  e.stopPropagation();
                  dragInstrumentRef.current = {
                    kind: 'protractor',
                    startClientX: e.clientX,
                    startClientY: e.clientY,
                    startX: protractorState.x,
                    startY: protractorState.y,
                  };
                }}
                className="cursor-move inline-flex items-center gap-0.5 font-bold"
                title="Kéo di chuyển thước đo góc"
              >
                <Move className="w-2.5 h-2.5" />
                <span>Đo góc {protractorState.angle}°</span>
              </button>
              <button
                type="button"
                onClick={() => setProtractorState((s) => ({ ...s, angle: s.angle - 15 }))}
                className="px-1 hover:bg-white/20 rounded cursor-pointer"
              >
                -15°
              </button>
              <button
                type="button"
                onClick={() => setProtractorState((s) => ({ ...s, angle: s.angle + 15 }))}
                className="px-1 hover:bg-white/20 rounded cursor-pointer"
              >
                +15°
              </button>
              <button
                type="button"
                onClick={() => setProtractorState((s) => ({ ...s, visible: false }))}
                className="px-1 bg-[#C8102E] rounded cursor-pointer"
                title="Ẩn thước đo góc"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          </div>
        )}

        {/* Empty Canvas Hint */}
        {totalItems === 0 && !activePage.backgroundImageUrl && !draftPoints && (
          <div className="absolute inset-0 z-0 flex items-center justify-center pointer-events-none px-4 text-center">
            <p className="text-[11px] text-slate-400 max-w-md">
              {canDraw
                ? 'Bảng Toán Thông Minh: Viết tay, gõ công thức LaTeX, mở Máy tính GD&ĐT ngay trên bảng, hoặc chuyển chế độ "Nâng cao" để dùng Nắn hình AI, Thước kẻ, Sơ đồ tư duy & Google Drive cá nhân.'
                : 'Đang đồng bộ thời gian thực — nét giảng và tài liệu từ Giáo viên sẽ hiển thị tại đây.'}
            </p>
          </div>
        )}

        {/* AutoCAD Live Coordinate & Drive Source Status Bar */}
        <div className="absolute bottom-1.5 left-2 right-2 z-20 flex items-center justify-between gap-2 pointer-events-none text-[10px] font-mono tabular-nums">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="px-1.5 py-0.5 rounded bg-white/90 border border-slate-200 text-slate-600 truncate max-w-[240px]">
              {activePage.title} · {totalItems} đối tượng
            </span>
            {activePage.driveSourceUrl && (
              <a
                href={activePage.driveSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="pointer-events-auto px-1.5 py-0.5 rounded bg-emerald-50 border border-emerald-300 text-emerald-900 font-semibold inline-flex items-center gap-1 hover:bg-emerald-100"
              >
                <ExternalLink className="w-2.5 h-2.5" aria-hidden="true" />
                <span>Mở tệp Drive gốc</span>
              </a>
            )}
          </div>
          {cursorCoord && (
            <span className="px-1.5 py-0.5 rounded bg-[#0F2D52]/90 text-white shrink-0">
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
