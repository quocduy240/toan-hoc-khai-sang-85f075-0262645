import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckSquare,
  Circle,
  Compass,
  Eye,
  Highlighter,
  Layers,
  Lightbulb,
  Loader2,
  Maximize2,
  Minimize2,
  Move,
  PanelLeft,
  PanelRight,
  Search,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  BACKEND_HANDBOOK_CHAPTERS,
  FRONTEND_HANDBOOK_CHAPTERS,
} from '../data/handbookCatalog';
import type {
  HandbookAnnotationKind,
  HandbookAnnotationRecord,
  HandbookChapter,
  HandbookQuickAction,
  HandbookRoleTier,
  HandbookSurface,
  HandbookZpdExplainerResponse,
} from '../types/handbookAndUpgrades';
import {
  explainHandbookPhraseZpd,
  loadLocalHandbookAnnotations,
  loadLocalMasteryChecklist,
  removeHandbookAnnotation,
  saveLocalMasteryChecklist,
  syncHandbookAnnotationsFromFirestore,
  upsertHandbookAnnotation,
} from '../services/handbookAndUpgradesService';
import {
  EcosystemVisualMap,
  VisualWorkflowStepper,
} from './HandbookVisualGuideWidgets';

export interface InteractiveZpdHandbookProps {
  surface: HandbookSurface;
  mode?: 'page' | 'drawer';
  isOpen?: boolean;
  initialContextKey?: string;
  userRoleLabel?: string;
  userUid?: string;
  onClose?: () => void;
  onBackToHome?: () => void;
  onQuickAction?: (actionId: HandbookQuickAction['actionId']) => void;
  onOpenUpgradeProposal?: (contextModule: string) => void;
}

type ExpandLevel = 0 | 1 | 2; // 0 = compact strip, 1 = standard 50-65% reading view, 2 = fullscreen study mode

const HIGHLIGHT_STYLES: Record<
  HandbookAnnotationKind,
  { label: string; markClass: string; swatchClass: string }
> = {
  highlight_yellow: {
    label: 'Ghi nhớ',
    markClass: 'bg-amber-200/80 text-slate-950 rounded-xs px-0.5',
    swatchClass: 'bg-amber-300',
  },
  highlight_green: {
    label: 'Đã nắm',
    markClass: 'bg-emerald-200/80 text-emerald-950 rounded-xs px-0.5',
    swatchClass: 'bg-emerald-300',
  },
  highlight_pink: {
    label: 'Cần hỏi',
    markClass: 'bg-rose-200/80 text-rose-950 rounded-xs px-0.5',
    swatchClass: 'bg-rose-300',
  },
  highlight_blue: {
    label: 'Áp dụng ngay',
    markClass: 'bg-sky-200/80 text-sky-950 rounded-xs px-0.5',
    swatchClass: 'bg-sky-300',
  },
  circle: {
    label: 'Khoanh tròn',
    markClass: 'ring-2 ring-[#C8102E] bg-red-50/70 text-slate-950 rounded-full px-1.5 py-0.5 font-semibold',
    swatchClass: 'bg-white border-2 border-[#C8102E]',
  },
  qa_zpd: {
    label: 'Đã hỏi AI 3 nấc',
    markClass: 'underline decoration-wavy decoration-amber-600 bg-amber-50 px-0.5 font-medium',
    swatchClass: 'bg-amber-500',
  },
};

/**
 * Safely renders text with inline React highlights/circles (zero dangerouslySetInnerHTML).
 */
function renderAnnotatedText(
  text: string,
  annotations: HandbookAnnotationRecord[],
  onClickQuote?: (ann: HandbookAnnotationRecord) => void
): React.ReactNode {
  if (!annotations.length) return text;
  const activeAnns = annotations.filter((a) => a.quotedText.trim().length >= 2);
  if (!activeAnns.length) return text;

  type Segment = { text: string; ann?: HandbookAnnotationRecord };
  let segments: Segment[] = [{ text }];

  for (const ann of activeAnns.slice(0, 20)) {
    const target = ann.quotedText.trim();
    const nextSegments: Segment[] = [];
    for (const seg of segments) {
      if (seg.ann) {
        nextSegments.push(seg);
        continue;
      }
      const idx = seg.text.toLowerCase().indexOf(target.toLowerCase());
      if (idx === -1) {
        nextSegments.push(seg);
        continue;
      }
      if (idx > 0) nextSegments.push({ text: seg.text.slice(0, idx) });
      nextSegments.push({ text: seg.text.slice(idx, idx + target.length), ann });
      if (idx + target.length < seg.text.length) {
        nextSegments.push({ text: seg.text.slice(idx + target.length) });
      }
    }
    segments = nextSegments;
  }

  return segments.map((seg, i) => {
    if (!seg.ann) return <React.Fragment key={i}>{seg.text}</React.Fragment>;
    const style = HIGHLIGHT_STYLES[seg.ann.kind] || HIGHLIGHT_STYLES.highlight_yellow;
    return (
      <mark
        key={`${seg.ann.id}-${i}`}
        onClick={() => onClickQuote?.(seg.ann!)}
        title={`${style.label}${seg.ann.note ? `: ${seg.ann.note}` : ''}`}
        className={`${style.markClass} cursor-pointer transition-opacity hover:opacity-85`}
      >
        {seg.text}
      </mark>
    );
  });
}

export const InteractiveZpdHandbook: React.FC<InteractiveZpdHandbookProps> = ({
  surface: initialSurface,
  mode = 'page',
  isOpen = true,
  initialContextKey,
  userRoleLabel = 'Thành viên Khai Sáng',
  userUid = 'local-reader',
  onClose,
  onBackToHome,
  onQuickAction,
  onOpenUpgradeProposal,
}) => {
  const [activeSurface, setActiveSurface] = useState<HandbookSurface>(initialSurface);
  const [roleFilter, setRoleFilter] = useState<HandbookRoleTier>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandLevel, setExpandLevel] = useState<ExpandLevel>(mode === 'drawer' ? 1 : 2);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const [focusLens, setFocusLens] = useState<boolean>(false);
  const [showEcosystemMap, setShowEcosystemMap] = useState<boolean>(mode === 'page');
  const [activeZpdTier, setActiveZpdTier] = useState<'all' | 1 | 2 | 3>('all');
  const [speaking, setSpeaking] = useState(false);
  const [drawerSide, setDrawerSide] = useState<'right' | 'left'>('right');
  const [drawerDragOffset, setDrawerDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const drawerDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  function handleDrawerDragStart(e: React.PointerEvent<HTMLDivElement>) {
    if (mode !== 'drawer' || expandLevel !== 1) return;
    if (typeof window !== 'undefined' && window.innerWidth < 768) return;
    if ((e.target as HTMLElement).closest('button, input, select, a')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawerDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: drawerDragOffset.x,
      origY: drawerDragOffset.y,
    };
  }

  function handleDrawerDragMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drawerDragRef.current;
    if (!d || d.pointerId !== e.pointerId) return;
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
    const maxShiftX = Math.max(120, Math.round(vw * 0.45));
    const maxShiftY = Math.max(80, Math.round(vh * 0.25));
    const nextX = Math.max(-maxShiftX, Math.min(maxShiftX, d.origX + (e.clientX - d.startX)));
    const nextY = Math.max(-maxShiftY, Math.min(maxShiftY, d.origY + (e.clientY - d.startY)));
    setDrawerDragOffset({ x: Math.round(nextX), y: Math.round(nextY) });
  }

  function handleDrawerDragEnd(e: React.PointerEvent<HTMLDivElement>) {
    if (!drawerDragRef.current || drawerDragRef.current.pointerId !== e.pointerId) return;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    drawerDragRef.current = null;
  }

  const chapters = useMemo<HandbookChapter[]>(() => {
    const base =
      activeSurface === 'backend' ? BACKEND_HANDBOOK_CHAPTERS : FRONTEND_HANDBOOK_CHAPTERS;
    const q = searchQuery.trim().toLowerCase();
    return base.filter((ch) => {
      if (roleFilter !== 'all') {
        if (activeSurface === 'backend') {
          if (ch.roleTier !== roleFilter) return false;
        } else {
          const lbl = ch.roleLabel.toLowerCase();
          const roleMatch =
            ch.roleTier === roleFilter ||
            (roleFilter === 'teacher' && lbl.includes('giáo viên')) ||
            (roleFilter === 'student' && (lbl.includes('học sinh') || lbl.includes('phòng thi'))) ||
            (roleFilter === 'parent' && lbl.includes('phụ huynh'));
          if (!roleMatch) return false;
        }
      }
      if (!q) return true;
      return (
        ch.title.toLowerCase().includes(q) ||
        ch.subtitle.toLowerCase().includes(q) ||
        ch.zpdContent.level1Independent.steps.some((s) => s.toLowerCase().includes(q)) ||
        ch.zpdContent.level2ZpdDeep.whyItWorks.toLowerCase().includes(q) ||
        Boolean(
          ch.visualWorkflow?.nodes.some(
            (n) =>
              n.label.toLowerCase().includes(q) ||
              n.buttonName.toLowerCase().includes(q) ||
              n.detail.toLowerCase().includes(q)
          )
        )
      );
    });
  }, [activeSurface, roleFilter, searchQuery]);

  const [activeChapterId, setActiveChapterId] = useState<string>(() => {
    const base =
      initialSurface === 'backend' ? BACKEND_HANDBOOK_CHAPTERS : FRONTEND_HANDBOOK_CHAPTERS;
    if (initialContextKey) {
      const matched = base.find((c) => c.contextKey === initialContextKey);
      if (matched) return matched.id;
    }
    return base[0]?.id || '';
  });

  // Personal annotations & mastery checklist
  const [annotations, setAnnotations] = useState<HandbookAnnotationRecord[]>(() =>
    loadLocalHandbookAnnotations()
  );
  const [masteryMap, setMasteryMap] = useState<Record<string, boolean>>(() =>
    loadLocalMasteryChecklist()
  );

  // Active text selection & AI 3-level phrase explainer state
  const [selectedPhrase, setSelectedPhrase] = useState('');
  const [marginNoteDraft, setMarginNoteDraft] = useState('');
  const [extraQuestionDraft, setExtraQuestionDraft] = useState('');
  const [aiExplaining, setAiExplaining] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<HandbookZpdExplainerResponse | null>(null);
  const [aiError, setAiError] = useState('');
  const [toast, setToast] = useState('');
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActiveSurface(initialSurface);
  }, [initialSurface]);

  useEffect(() => {
    if (!initialContextKey) return;
    const base =
      initialSurface === 'backend' ? BACKEND_HANDBOOK_CHAPTERS : FRONTEND_HANDBOOK_CHAPTERS;
    const matched = base.find((c) => c.contextKey === initialContextKey);
    if (matched) setActiveChapterId(matched.id);
  }, [initialContextKey, initialSurface]);

  useEffect(() => {
    let mounted = true;
    void syncHandbookAnnotationsFromFirestore().then((merged) => {
      if (mounted) setAnnotations(merged);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Keyboard shortcuts: Esc to close drawer, Ctrl + +/- to smart zoom
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mode === 'drawer' && onClose) {
        onClose();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setZoomPercent((z) => Math.min(150, z + 10));
      } else if ((e.ctrlKey || e.metaKey) && e.key === '-') {
        e.preventDefault();
        setZoomPercent((z) => Math.max(80, z - 10));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, mode, onClose]);

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const activeChapter = useMemo<HandbookChapter | null>(() => {
    return chapters.find((c) => c.id === activeChapterId) || chapters[0] || null;
  }, [chapters, activeChapterId]);

  const chapterAnnotations = useMemo(() => {
    if (!activeChapter) return [];
    return annotations.filter((a) => a.chapterId === activeChapter.id);
  }, [annotations, activeChapter]);

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(''), 2600);
  };

  if (!isOpen) return null;

  const handleCaptureSelection = () => {
    if (typeof window === 'undefined') return;
    const sel = window.getSelection()?.toString().trim() || '';
    if (sel.length >= 2 && sel.length <= 240) {
      setSelectedPhrase(sel);
      setAiError('');
    }
  };

  const handleSaveMark = async (kind: HandbookAnnotationKind, customPhrase?: string) => {
    if (!activeChapter) return;
    const phrase = (customPhrase || selectedPhrase).trim();
    if (phrase.length < 2) {
      showToast('Hãy bôi đen 1 cụm từ hoặc bấm chọn từ khóa gợi ý trước khi đánh dấu.');
      return;
    }
    const now = new Date().toISOString();
    const record: HandbookAnnotationRecord = {
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      ownerUid: userUid,
      surface: activeChapter.surface,
      chapterId: activeChapter.id,
      kind,
      quotedText: phrase.slice(0, 400),
      note: marginNoteDraft.trim().slice(0, 1200),
      aiAnswerSummary: '',
      createdAt: now,
      updatedAt: now,
    };
    const saved = await upsertHandbookAnnotation(record);
    setAnnotations((prev) => [saved, ...prev]);
    setMarginNoteDraft('');
    showToast(`Đã lưu "${HIGHLIGHT_STYLES[kind].label}" cho cụm từ vừa chọn.`);
  };

  const handleAskAi3Levels = async (phraseInput?: string) => {
    if (!activeChapter) return;
    const phrase = (phraseInput || selectedPhrase).trim();
    if (phrase.length < 2) {
      showToast('Vui lòng bôi đen hoặc nhập cụm từ muốn AI giải thích 3 nấc ZPD.');
      return;
    }
    setSelectedPhrase(phrase);
    setAiExplaining(true);
    setAiError('');
    try {
      const resp = await explainHandbookPhraseZpd({
        phrase,
        chapterTitle: activeChapter.title,
        surface: activeChapter.surface,
        userRole: userRoleLabel,
        extraQuestion: extraQuestionDraft.trim() || undefined,
      });
      setAiExplanation(resp);

      // Save as personalized Q&A annotation so reader keeps it across sessions
      const now = new Date().toISOString();
      const qaAnn: HandbookAnnotationRecord = {
        id: `ann-qa-${Date.now()}`,
        ownerUid: userUid,
        surface: activeChapter.surface,
        chapterId: activeChapter.id,
        kind: 'qa_zpd',
        quotedText: phrase.slice(0, 400),
        note: extraQuestionDraft.trim(),
        aiAnswerSummary: `[Nấc 1] ${resp.level1Simple} | [Nấc 2 ZPD] ${resp.level2ZpdDeep} | [Nấc 3] ${resp.level3MasteryTips}`.slice(
          0,
          2400
        ),
        createdAt: now,
        updatedAt: now,
      };
      await upsertHandbookAnnotation(qaAnn);
      setAnnotations((prev) => [qaAnn, ...prev]);
      setExtraQuestionDraft('');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Không thể gọi AI giải thích 3 nấc lúc này.');
    } finally {
      setAiExplaining(false);
    }
  };

  const handleDeleteAnnotation = async (id: string) => {
    await removeHandbookAnnotation(id);
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
  };

  const handleToggleMastery = (key: string) => {
    setMasteryMap((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      saveLocalMasteryChecklist(next);
      return next;
    });
  };

  const handleToggleSpeech = () => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || !activeChapter) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = [
      activeChapter.title,
      activeChapter.subtitle,
      activeChapter.zpdContent.level1Independent.headline,
      ...activeChapter.zpdContent.level1Independent.steps,
      activeChapter.zpdContent.level2ZpdDeep.whyItWorks,
    ].join('. ');
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'vi-VN';
    utt.rate = 1.0;
    utt.onend = () => setSpeaking(false);
    utt.onerror = () => setSpeaking(false);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utt);
    setSpeaking(true);
  };

  const handleJumpCrossLink = (targetSurface: HandbookSurface, targetChapterId: string) => {
    setActiveSurface(targetSurface);
    setRoleFilter('all');
    setActiveChapterId(targetChapterId);
    setAiExplanation(null);
    contentRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cycleExpand = () => {
    setExpandLevel((prev) => (prev === 0 ? 1 : prev === 1 ? 2 : 1));
  };

  const fontSizePx = Math.round((15 * zoomPercent) / 100);

  // Compact collapsed bar (Nấc 0) for drawer mode
  if (mode === 'drawer' && expandLevel === 0) {
    return (
      <div className="fixed bottom-4 left-3 z-[115] max-w-[calc(100vw-5.5rem)] bg-[#0F2D52] text-white rounded-xl shadow-2xl border border-blue-400/30 px-3 py-2 flex items-center gap-2 overflow-hidden">
        <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
        <span className="text-xs font-bold truncate">
          Cẩm nang ZPD: {activeChapter?.numberLabel} · {activeChapter?.title}
        </span>
        <button
          type="button"
          onClick={() => setExpandLevel(1)}
          className="h-8 px-2.5 rounded-md bg-white/15 hover:bg-white/25 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          Mở đọc
        </button>
        <button
          type="button"
          onClick={() => setExpandLevel(2)}
          className="hidden sm:inline-flex items-center h-8 px-2.5 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
        >
          Toàn màn hình
        </button>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cẩm nang"
            className="h-8 px-2 rounded-md bg-[#C8102E] hover:bg-[#a60d26] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }

  const wrapperClass =
    mode === 'drawer'
      ? expandLevel === 2
        ? 'fixed inset-2 sm:inset-4 z-[115] bg-[#FAF9F6] rounded-2xl border border-slate-300 shadow-2xl flex flex-col overflow-hidden'
        : `fixed inset-x-2 top-2 bottom-2 md:inset-x-auto ${
            drawerSide === 'left' ? 'md:left-3' : 'md:right-3'
          } md:top-3 md:bottom-3 z-[115] w-auto md:w-[680px] lg:w-[780px] max-w-[calc(100vw-16px)] bg-[#FAF9F6] rounded-2xl border border-slate-300 shadow-2xl flex flex-col overflow-hidden`
      : 'min-h-screen bg-[#FAF9F6] text-slate-900 flex flex-col max-w-full overflow-x-clip';

  const masteredCount = activeChapter
    ? activeChapter.masteryChecklist.filter((_, idx) => masteryMap[`${activeChapter.id}-${idx}`])
        .length
    : 0;
  const totalChecklist = activeChapter?.masteryChecklist.length || 1;
  const masteryPct = Math.round((masteredCount / totalChecklist) * 100);
  const recommendedZpdTier: 1 | 2 | 3 = masteryPct < 35 ? 1 : masteryPct < 80 ? 2 : 3;

  return (
    <div
      className={wrapperClass}
      style={
        mode === 'drawer' && expandLevel === 1 && (drawerDragOffset.x !== 0 || drawerDragOffset.y !== 0)
          ? { transform: `translate3d(${drawerDragOffset.x}px, ${drawerDragOffset.y}px, 0)` }
          : undefined
      }
    >
      {/* Top Smart Toolbar: Draggable Handle + Left/Right Dock + 2-Step Expand + Smart Zoom + Focus Lens + Red Close */}
      <div
        onPointerDown={handleDrawerDragStart}
        onPointerMove={handleDrawerDragMove}
        onPointerUp={handleDrawerDragEnd}
        onPointerCancel={handleDrawerDragEnd}
        title={
          mode === 'drawer' && expandLevel === 1
            ? 'Giữ và kéo thanh này để dịch chuyển Cẩm nang, không che màn hình bên dưới'
            : undefined
        }
        className={`bg-[#0F2D52] text-white px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0 border-b border-blue-900 ${
          mode === 'drawer' && expandLevel === 1 ? 'md:cursor-grab md:active:cursor-grabbing select-none' : ''
        }`}
      >
        <div className="flex items-center gap-2 min-w-0">
          {mode === 'page' && onBackToHome && (
            <button
              type="button"
              onClick={onBackToHome}
              className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Trang chủ</span>
            </button>
          )}
          <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-bold truncate">
              Cẩm Nang Trực Quan 3 Nấc ZPD —{' '}
              {activeSurface === 'backend' ? 'Backend Phân Cấp' : 'Frontend Hệ Sinh Thái'}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Switch Frontend <-> Backend Handbook */}
          <div className="flex items-center bg-white/10 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => {
                setActiveSurface('frontend');
                setRoleFilter('all');
                setActiveChapterId(FRONTEND_HANDBOOK_CHAPTERS[0].id);
              }}
              className={`h-7 px-2.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                activeSurface === 'frontend'
                  ? 'bg-white text-[#0F2D52]'
                  : 'text-blue-100 hover:text-white'
              }`}
            >
              Frontend
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveSurface('backend');
                setRoleFilter('all');
                setActiveChapterId(BACKEND_HANDBOOK_CHAPTERS[0].id);
              }}
              className={`h-7 px-2.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                activeSurface === 'backend'
                  ? 'bg-white text-[#0F2D52]'
                  : 'text-blue-100 hover:text-white'
              }`}
            >
              Backend phân cấp
            </button>
          </div>

          {/* Smart Zoom Controls */}
          <div className="flex items-center bg-white/10 rounded-lg px-1.5 h-8 gap-1">
            <button
              type="button"
              onClick={() => setZoomPercent((z) => Math.max(80, z - 10))}
              className="p-1 hover:bg-white/15 rounded cursor-pointer"
              title="Thu nhỏ chữ & sơ đồ (Ctrl -)"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="text-[11px] font-mono tabular-nums min-w-[38px] text-center">
              {zoomPercent}%
            </span>
            <button
              type="button"
              onClick={() => setZoomPercent((z) => Math.min(150, z + 10))}
              className="p-1 hover:bg-white/15 rounded cursor-pointer"
              title="Phóng to chữ & sơ đồ (Ctrl +)"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Toggle Interactive Ecosystem Visual Map */}
          <button
            type="button"
            onClick={() => setShowEcosystemMap((v) => !v)}
            className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              showEcosystemMap
                ? 'bg-emerald-500 text-white'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
            title="Ẩn/hiện Bản đồ Trực quan Toàn Hệ Sinh Thái (Frontend ↔ Backend)"
          >
            <Compass className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Bản đồ trực quan</span>
          </button>

          {/* Focus Lens */}
          <button
            type="button"
            onClick={() => setFocusLens((f) => !f)}
            className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              focusLens
                ? 'bg-amber-400 text-slate-950'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
            title="Chế độ Đọc tập trung (ẩn bớt cột bên)"
          >
            <Eye className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tập trung</span>
          </button>

          {/* Read Aloud */}
          <button
            type="button"
            onClick={handleToggleSpeech}
            className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
              speaking
                ? 'bg-emerald-500 text-white'
                : 'bg-white/10 hover:bg-white/20 text-white'
            }`}
            title="Đọc hướng dẫn bằng giọng Tiếng Việt"
          >
            {speaking ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span className="hidden md:inline">{speaking ? 'Dừng đọc' : 'Nghe đọc'}</span>
          </button>

          {/* 2-Step Expand / Collapse & Left/Right Dock Controls */}
          {mode === 'drawer' && (
            <>
              {expandLevel === 1 && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerSide((s) => (s === 'right' ? 'left' : 'right'));
                    setDrawerDragOffset({ x: 0, y: 0 });
                  }}
                  className="hidden md:inline-flex h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold items-center gap-1 cursor-pointer whitespace-nowrap"
                  title="Đẩy nhanh Cẩm nang sang mép Trái hoặc Phải để dễ nhìn thông tin bên dưới"
                >
                  {drawerSide === 'right' ? (
                    <PanelLeft className="w-3.5 h-3.5" />
                  ) : (
                    <PanelRight className="w-3.5 h-3.5" />
                  )}
                  <span>{drawerSide === 'right' ? 'Đặt bên Trái' : 'Đặt bên Phải'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setExpandLevel(0)}
                className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Thu gọn thành thanh nổi nhỏ"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Thu gọn</span>
              </button>
              <button
                type="button"
                onClick={cycleExpand}
                className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="Chuyển đổi 2 nấc: Mở ngữ cảnh ↔ Toàn màn hình"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{expandLevel === 2 ? 'Nấc 1 (Cửa sổ)' : 'Toàn màn hình'}</span>
              </button>
            </>
          )}

          {/* Contextual Upgrade Proposal Trigger */}
          {onOpenUpgradeProposal && activeChapter && (
            <button
              type="button"
              onClick={() => onOpenUpgradeProposal(`${activeChapter.numberLabel}. ${activeChapter.title}`)}
              className="h-8 px-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Đề xuất nâng cấp</span>
            </button>
          )}

          {/* Prominent Crimson Red Close Button */}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="h-8 px-3 rounded-lg bg-[#C8102E] hover:bg-[#a60d26] text-white text-xs font-bold inline-flex items-center gap-1 shadow-md cursor-pointer whitespace-nowrap"
            >
              <X className="w-4 h-4" />
              <span>Đóng</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="flex-1 overflow-hidden flex flex-col lg:flex-row">
        {/* Left Navigation Sidebar (Hidden in Focus Lens mode) */}
        {!focusLens && (
          <aside className="w-full lg:w-72 xl:w-80 bg-white border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col shrink-0 max-h-56 lg:max-h-none overflow-y-auto">
            <div className="p-3.5 space-y-2.5 border-b border-slate-100">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm nhanh chủ đề, thao tác..."
                  className="w-full h-8 pl-8 pr-2.5 rounded-lg border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]"
                />
              </div>

              {activeSurface === 'backend' ? (
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ['all', 'Tất cả phân cấp'],
                      ['superadmin', 'SuperAdmin'],
                      ['admin', 'Admin / Giáo vụ'],
                      ['teacher', 'Giáo viên'],
                      ['parent', 'PH & HS'],
                    ] as Array<[HandbookRoleTier, string]>
                  ).map(([rk, rl]) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => setRoleFilter(rk)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        roleFilter === rk
                          ? 'bg-[#0F2D52] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {rl}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ['all', 'Tất cả vai trò'],
                      ['teacher', 'Giáo viên'],
                      ['student', 'Học sinh'],
                      ['parent', 'Phụ huynh'],
                    ] as Array<[HandbookRoleTier, string]>
                  ).map(([rk, rl]) => (
                    <button
                      key={rk}
                      type="button"
                      onClick={() => setRoleFilter(rk)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        roleFilter === rk
                          ? 'bg-[#0F2D52] text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {rl}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <nav className="p-2.5 space-y-1 flex-1">
              {chapters.map((ch) => {
                const selected = activeChapter?.id === ch.id;
                const chDone = ch.masteryChecklist.filter(
                  (_, i) => masteryMap[`${ch.id}-${i}`]
                ).length;
                return (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => {
                      setActiveChapterId(ch.id);
                      setAiExplanation(null);
                    }}
                    className={`w-full text-left rounded-xl p-3 transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#0F2D52] text-white'
                        : 'hover:bg-slate-100 text-slate-800'
                    }`}
                  >
                    <div
                      className={`text-[11px] flex items-center justify-between gap-2 ${
                        selected ? 'text-blue-200' : 'text-slate-500'
                      }`}
                    >
                      <span className="font-mono font-bold">{ch.numberLabel}</span>
                      <span>
                        {chDone}/{ch.masteryChecklist.length} thành thạo
                      </span>
                    </div>
                    <div className="text-xs font-bold mt-0.5 leading-snug">{ch.title}</div>
                    <div
                      className={`text-[11px] mt-1 truncate ${
                        selected ? 'text-amber-200' : 'text-slate-500'
                      }`}
                    >
                      {ch.roleLabel}
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>
        )}

        {/* Center Active Reading Stage */}
        <div
          ref={contentRef}
          onMouseUp={handleCaptureSelection}
          className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8"
        >
          {!activeChapter ? (
            <div className="text-center py-12 text-sm text-slate-500">
              Không tìm thấy chương cẩm nang phù hợp với từ khóa.
            </div>
          ) : (
            <div
              className="max-w-4xl mx-auto space-y-6"
              style={{ fontSize: `${fontSizePx}px`, lineHeight: 1.68 }}
            >
              {/* Chapter Hero */}
              <div className="space-y-2 border-b border-slate-200 pb-5">
                <div className="text-xs text-slate-500 flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-[#0F2D52]">
                    Chương {activeChapter.numberLabel}
                  </span>
                  <span>·</span>
                  <span>{activeChapter.roleLabel}</span>
                  <span>·</span>
                  <span>{activeChapter.readTimeLabel}</span>
                  <span>·</span>
                  <span className="text-emerald-700 font-semibold">
                    Tiến độ thành thạo: {masteredCount}/{activeChapter.masteryChecklist.length}
                  </span>
                </div>
                <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
                  {activeChapter.title}
                </h1>
                <p className="text-slate-600">{activeChapter.subtitle}</p>

                {/* Personalized ZPD Adaptive Mastery Coach Strip */}
                <div className="mt-3 p-3.5 rounded-xl bg-white border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-bold text-[#0F2D52]">
                        Lộ trình ZPD cá nhân hóa cho {userRoleLabel}
                      </span>
                      <span className="text-slate-300">·</span>
                      <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                        {masteryPct}% thành thạo ({masteredCount}/{totalChecklist})
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full bg-[#0F2D52] transition-all"
                        style={{ width: `${masteryPct}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-600">
                      Gợi ý đúng vùng phát triển gần lúc này:{' '}
                      <strong className="text-[#0F2D52]">
                        {recommendedZpdTier === 1
                          ? 'Nấc 1 — Thực hành 3 bước cốt lõi trong 30 giây'
                          : recommendedZpdTier === 2
                          ? 'Nấc 2 — Dùng Trợ lực — Hạ trợ lực tối ưu (kéo thả, phóng to, lọc nhanh)'
                          : 'Nấc 3 — Tự chủ hệ thống & liên thông dữ liệu đa vai trò'}
                      </strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setActiveZpdTier(recommendedZpdTier)}
                      className="h-9 px-3 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F2D52] text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <Move className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Mở đúng Nấc {recommendedZpdTier} của tôi</span>
                    </button>
                  </div>
                </div>

                {/* ZPD Tier Filter Tabs & Quick Action */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg max-w-full overflow-x-auto">
                    {(
                      [
                        ['all', 'Xem trọn 3 nấc ZPD'],
                        [1, 'Nấc 1 · 30 giây'],
                        [2, 'Nấc 2 · Trợ lực ZPD'],
                        [3, 'Nấc 3 · Làm chủ'],
                      ] as Array<['all' | 1 | 2 | 3, string]>
                    ).map(([k, lbl]) => (
                      <button
                        key={String(k)}
                        type="button"
                        onClick={() => setActiveZpdTier(k)}
                        className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                          activeZpdTier === k
                            ? 'bg-white text-[#0F2D52] shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>

                  {activeChapter.quickAction && onQuickAction && (
                    <button
                      type="button"
                      onClick={() => onQuickAction(activeChapter.quickAction!.actionId)}
                      className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#173e70] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <span>{activeChapter.quickAction.label}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Interactive Full-Ecosystem Visual Map (Frontend <-> Backend) */}
              {showEcosystemMap && (
                <EcosystemVisualMap
                  activeSurface={activeSurface}
                  activeChapterId={activeChapter.id}
                  showBackendMap={activeSurface === 'backend'}
                  onSelectNode={(targetSurface, targetChapterId) => {
                    handleJumpCrossLink(targetSurface, targetChapterId);
                  }}
                />
              )}

              {/* Interactive Step-by-Step Visual Workflow Blueprint for Active Chapter */}
              {activeChapter.visualWorkflow && (
                <VisualWorkflowStepper
                  chapterId={activeChapter.id}
                  workflow={activeChapter.visualWorkflow}
                />
              )}

              {/* Active Reading Personalization Dock (Highlight / Circle / Margin Note / Ask AI 3-Level ZPD) */}
              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Highlighter className="w-4 h-4 text-amber-600" />
                    <span>
                      Cá nhân hóa học chủ động — Bôi đen cụm từ bất kỳ bên dưới để tô màu, khoanh
                      tròn hoặc hỏi AI 3 nấc ZPD
                    </span>
                  </div>
                  {toast && <span className="text-xs font-semibold text-emerald-700">{toast}</span>}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={selectedPhrase}
                    onChange={(e) => setSelectedPhrase(e.target.value)}
                    placeholder="Bôi đen cụm từ trong bài hoặc gõ cụm từ cần đánh dấu / hỏi rõ hơn..."
                    className="h-9 rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]"
                  />
                  <input
                    type="text"
                    value={marginNoteDraft}
                    onChange={(e) => setMarginNoteDraft(e.target.value)}
                    placeholder="Ghi chú lề cá nhân (hoặc câu hỏi kèm theo cho AI)..."
                    className="h-9 rounded-lg border border-slate-300 px-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0F2D52]"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      'highlight_yellow',
                      'highlight_green',
                      'highlight_pink',
                      'highlight_blue',
                      'circle',
                    ] as HandbookAnnotationKind[]
                  ).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleSaveMark(k)}
                      className="h-8 px-2.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-800 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <span className={`w-3 h-3 rounded-full ${HIGHLIGHT_STYLES[k].swatchClass}`} />
                      <span>{HIGHLIGHT_STYLES[k].label}</span>
                    </button>
                  ))}

                  <button
                    type="button"
                    onClick={() => handleAskAi3Levels()}
                    disabled={aiExplaining}
                    className="h-8 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#173e70] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ml-auto"
                  >
                    {aiExplaining ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                    )}
                    <span>Tô hỏi rõ hơn (AI 3 nấc ZPD)</span>
                  </button>
                </div>

                {/* Quick Clickable Key Terms for 1-click ZPD Inquiry */}
                <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-1.5 pt-1">
                  <span>Hỏi nhanh cụm từ trọng tâm:</span>
                  {[
                    ...activeChapter.zpdContent.level1Independent.keyTerms,
                    ...activeChapter.zpdContent.level2ZpdDeep.keyTerms,
                  ]
                    .slice(0, 6)
                    .map((term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => handleAskAi3Levels(term)}
                        className="px-2 py-0.5 rounded bg-slate-100 hover:bg-amber-100 text-slate-700 hover:text-slate-950 font-medium cursor-pointer transition-colors"
                      >
                        {term}
                      </button>
                    ))}
                </div>

                {aiError && (
                  <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                    {aiError}
                  </div>
                )}

                {/* AI 3-Level ZPD Phrase Explanation Panel */}
                {aiExplanation && (
                  <div className="rounded-xl bg-amber-50/70 border border-amber-200 p-4 space-y-3 text-xs text-slate-800">
                    <div className="flex items-center justify-between gap-2">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5">
                        <Lightbulb className="w-4 h-4 text-amber-600" />
                        <span>Giải thích 3 nấc ZPD cho cụm từ: “{aiExplanation.phrase}”</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAiExplanation(null)}
                        className="h-6 px-2 rounded bg-[#C8102E] text-white text-[11px] font-bold cursor-pointer"
                      >
                        Đóng ✕
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div className="bg-white rounded-lg border border-slate-200 p-3">
                        <div className="font-bold text-emerald-800 mb-1">Nấc 1 · Nắm nhanh</div>
                        <p className="leading-relaxed">{aiExplanation.level1Simple}</p>
                      </div>
                      <div className="bg-white rounded-lg border border-slate-200 p-3">
                        <div className="font-bold text-amber-800 mb-1">Nấc 2 · Bản chất ZPD</div>
                        <p className="leading-relaxed">{aiExplanation.level2ZpdDeep}</p>
                      </div>
                      <div className="bg-white rounded-lg border border-slate-200 p-3">
                        <div className="font-bold text-[#0F2D52] mb-1">Nấc 3 · Làm chủ</div>
                        <p className="leading-relaxed">{aiExplanation.level3MasteryTips}</p>
                      </div>
                    </div>
                    {aiExplanation.practicalExample && (
                      <div className="bg-white/90 rounded-lg border border-amber-200 p-2.5">
                        <strong className="text-slate-900">Ví dụ thực tế:</strong>{' '}
                        {aiExplanation.practicalExample}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* ZPD LEVEL 1 — INDEPENDENT ZONE */}
              {(activeZpdTier === 'all' || activeZpdTier === 1) && (
                <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <h2 className="text-base font-bold text-emerald-900">
                      {activeChapter.zpdContent.level1Independent.headline}
                    </h2>
                    <span className="text-xs font-mono text-emerald-700 font-semibold">
                      {activeChapter.zpdContent.level1Independent.durationLabel}
                    </span>
                  </div>
                  <ol className="space-y-2.5 list-decimal pl-5 text-slate-800">
                    {activeChapter.zpdContent.level1Independent.steps.map((step, i) => (
                      <li key={i} className="pl-1">
                        {renderAnnotatedText(step, chapterAnnotations)}
                      </li>
                    ))}
                  </ol>
                </section>
              )}

              {/* ZPD LEVEL 2 — ZONE OF PROXIMAL DEVELOPMENT (DEEP & MULTIDIMENSIONAL) */}
              {(activeZpdTier === 'all' || activeZpdTier === 2) && (
                <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3.5">
                  <div className="border-b border-slate-100 pb-2.5">
                    <h2 className="text-base font-bold text-amber-900">
                      {activeChapter.zpdContent.level2ZpdDeep.headline}
                    </h2>
                  </div>
                  <p className="text-slate-800 bg-amber-50/50 rounded-lg border border-amber-200/70 p-3.5">
                    {renderAnnotatedText(
                      activeChapter.zpdContent.level2ZpdDeep.whyItWorks,
                      chapterAnnotations
                    )}
                  </p>
                  <div className="space-y-2.5">
                    <div className="text-xs font-bold text-slate-500 uppercase tracking-wide">
                      Tư duy đa chiều & Liên kết hệ sinh thái
                    </div>
                    <ul className="space-y-2.5 list-disc pl-5 text-slate-800">
                      {activeChapter.zpdContent.level2ZpdDeep.multidimensionalInsights.map(
                        (insight, i) => (
                          <li key={i}>{renderAnnotatedText(insight, chapterAnnotations)}</li>
                        )
                      )}
                    </ul>
                  </div>
                </section>
              )}

              {/* ZPD LEVEL 3 — MASTERY & PRO SCENARIOS */}
              {(activeZpdTier === 'all' || activeZpdTier === 3) && (
                <section className="bg-white rounded-xl border border-slate-200 p-5 space-y-3.5">
                  <div className="border-b border-slate-100 pb-2.5">
                    <h2 className="text-base font-bold text-[#0F2D52]">
                      {activeChapter.zpdContent.level3Mastery.headline}
                    </h2>
                  </div>
                  <ul className="space-y-2.5 list-disc pl-5 text-slate-800">
                    {activeChapter.zpdContent.level3Mastery.advancedScenarios.map((sc, i) => (
                      <li key={i}>{renderAnnotatedText(sc, chapterAnnotations)}</li>
                    ))}
                  </ul>
                  <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 space-y-1.5 text-sm">
                    <div className="text-xs font-bold text-slate-700">Mẹo thực chiến nhanh:</div>
                    {activeChapter.zpdContent.level3Mastery.proTips.map((tip, i) => (
                      <p key={i} className="text-slate-700">
                        • {renderAnnotatedText(tip, chapterAnnotations)}
                      </p>
                    ))}
                  </div>
                </section>
              )}

              {/* Multidimensional Cross-Link Concept Map + Mastery Checklist */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                    <Compass className="w-4 h-4 text-[#0F2D52]" />
                    <span>Bản đồ Liên kết Đa chiều</span>
                  </h3>
                  <div className="space-y-2">
                    {activeChapter.crossLinks.map((link) => (
                      <button
                        key={`${link.targetSurface}-${link.targetChapterId}`}
                        type="button"
                        onClick={() =>
                          handleJumpCrossLink(link.targetSurface, link.targetChapterId)
                        }
                        className="w-full text-left rounded-lg border border-slate-200 hover:border-[#0F2D52] hover:bg-slate-50 p-3 transition-colors cursor-pointer"
                      >
                        <div className="text-xs font-bold text-[#0F2D52] flex items-center justify-between gap-2">
                          <span>{link.label}</span>
                          <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                        </div>
                        <p className="text-[11px] text-slate-600 mt-1">{link.connectionReason}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                  <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                    <Layers className="w-4 h-4 text-emerald-700" />
                    <span>Checklist Thành Thạo ({masteredCount}/{activeChapter.masteryChecklist.length})</span>
                  </h3>
                  <div className="space-y-2">
                    {activeChapter.masteryChecklist.map((task, idx) => {
                      const key = `${activeChapter.id}-${idx}`;
                      const done = Boolean(masteryMap[key]);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => handleToggleMastery(key)}
                          className={`w-full text-left rounded-lg border p-2.5 text-xs flex items-start gap-2 cursor-pointer transition-colors ${
                            done
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          {done ? (
                            <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                          )}
                          <span className={done ? 'line-through' : ''}>{task}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Personal Margin Notes & Saved Highlights Drawer */}
              {chapterAnnotations.length > 0 && (
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5">
                  <h3 className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                    <Circle className="w-3.5 h-3.5 text-[#C8102E]" />
                    <span>Ghi chú, Tô màu & Khoanh tròn cá nhân của bạn ({chapterAnnotations.length})</span>
                  </h3>
                  <div className="space-y-2">
                    {chapterAnnotations.map((ann) => (
                      <div
                        key={ann.id}
                        className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs flex items-start justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${HIGHLIGHT_STYLES[ann.kind].swatchClass}`}
                            />
                            <span className="font-bold text-slate-900">
                              “{ann.quotedText}”
                            </span>
                            <span className="text-slate-400">· {HIGHLIGHT_STYLES[ann.kind].label}</span>
                          </div>
                          {ann.note && <p className="text-slate-700">Ghi chú: {ann.note}</p>}
                          {ann.aiAnswerSummary && (
                            <p className="text-slate-600 leading-relaxed">{ann.aiAnswerSummary}</p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteAnnotation(ann.id)}
                          className="p-1 text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                          title="Xóa đánh dấu này"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Contextual Bottom Upgrade Prompt */}
              {onOpenUpgradeProposal && (
                <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold">
                      Bạn có ý tưởng giúp phần “{activeChapter.title}” hay hơn nữa?
                    </div>
                    <p className="text-xs text-slate-300">
                      Gửi góp ý theo đúng ngữ cảnh này — AI miễn phí sẽ tự dịch sang đặc tả .md cho
                      AI Studio và SuperAdmin sẽ cập nhật tiến trình minh bạch.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenUpgradeProposal(`${activeChapter.numberLabel}. ${activeChapter.title}`)
                    }
                    className="h-9 px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Đề xuất nâng cấp mục này</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
