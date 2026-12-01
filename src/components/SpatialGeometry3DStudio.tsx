import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Scissors,
  Axis3d,
  Sparkles,
  RotateCcw,
  Eye,
  Layers,
  PenTool,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Compass,
  Maximize2,
  Minimize2,
  Trash2,
  Plus,
  Send,
  Trophy,
  Loader2,
  Radio,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
} from 'lucide-react';
import { SPATIAL_LESSON_SCRIPTS } from '../data/interactiveMathScripts';
import type { Lang } from '../types/app';
import {
  DEFAULT_SPATIAL_GEOMETRY_STATE,
  SPATIAL_CHALLENGES,
  type SpatialAiProblemPlan,
  type SpatialAngleVisualMode,
  type SpatialCameraPreset,
  type SpatialChallengeItem,
  type SpatialGeometrySyncState,
  type SpatialSolidKind,
  type SpatialStudioTab,
  type Vec3Tuple,
} from '../types/spatialGeometry';
import type { WhiteboardNote, WhiteboardStroke } from '../types/zpdWhiteboard';
import {
  buildPolyhedronModel,
  computeOxyzMetrics,
  parseVietnameseGeometryHeuristic,
  type CrossSectionResult,
} from '../utils/spatialGeometryMath';
import { MathFormula } from './MathFormula';
import {
  SpatialGeometry3DCanvas,
  type SpatialGeometry3DCanvasHandle,
} from './SpatialGeometry3DCanvas';

interface SpatialGeometry3DStudioProps {
  lang?: Lang;
  /** Controlled state for real-time WebSocket sync in ZPD Multi-Board Classroom */
  syncedState?: SpatialGeometrySyncState;
  onSyncedStateChange?: (next: SpatialGeometrySyncState) => void;
  /** Read-only view for students following teacher */
  readOnly?: boolean;
  isLiveSynced?: boolean;
  compact?: boolean;
  canvasHeight?: number;
  authorName?: string;
  /** Phase 2: 1-click export projected solid/dashed vector drawing onto SharedWhiteboardCanvas */
  onExportToWhiteboard?: (payload: {
    strokes: WhiteboardStroke[];
    notes: WhiteboardNote[];
    summary: string;
  }) => void;
}

const SOLID_OPTIONS: Array<{ id: SpatialSolidKind; labelVi: string; shortVi: string }> = [
  { id: 'pyramid_perp', labelVi: 'Chóp SA ⊥ (ABCD)', shortVi: 'SA ⊥ đáy' },
  { id: 'pyramid_square', labelVi: 'Chóp tứ giác đều', shortVi: 'Chóp đều' },
  { id: 'tetrahedron', labelVi: 'Tứ diện S.ABC', shortVi: 'Tứ diện' },
  { id: 'prism_tri', labelVi: 'Lăng trụ tam giác', shortVi: 'Lăng trụ' },
  { id: 'cube', labelVi: 'Hình hộp / Lập phương', shortVi: 'Hình hộp' },
  { id: 'cone', labelVi: 'Hình nón tròn xoay', shortVi: 'Hình nón' },
  { id: 'cylinder', labelVi: 'Hình trụ tròn xoay', shortVi: 'Hình trụ' },
  { id: 'sphere', labelVi: 'Mặt cầu & Thiết diện', shortVi: 'Mặt cầu' },
];

const CAMERA_PRESETS: Array<{ id: SpatialCameraPreset; labelVi: string }> = [
  { id: 'textbook_34', labelVi: 'Chuẩn SGK 3/4' },
  { id: 'top_plan', labelVi: 'Chiếu bằng' },
  { id: 'front_elev', labelVi: 'Chính diện' },
  { id: 'along_intersection', labelVi: 'Dọc giao tuyến' },
];

const SAMPLE_AI_PROBLEMS = [
  'Cho hình chóp S.ABCD có đáy là hình vuông cạnh 4, SA vuông góc với đáy (ABCD) và SA = 4. Gọi M, N, P lần lượt là trung điểm các cạnh bên. Xác định góc nhị diện [S, BC, A] và thiết diện tạo bởi (MNP).',
  'Cho hình chóp tứ giác đều S.ABCD cạnh đáy 3.6, chiều cao SO = 4.2. Tìm góc giữa cạnh bên SB với mặt phẳng đáy (ABCD) và mặt cắt thiết diện qua (MNP).',
  "Cho lăng trụ đứng tam giác ABC.A'B'C' có đáy là tam giác đều cạnh 3.5, chiều cao AA' = 4.0. Tính thể tích và dựng thiết diện cắt lăng trụ.",
];

const POINT_ALPHABET = ['M', 'N', 'P', 'Q', 'E', 'F', 'I', 'K', 'J'];

export function SpatialGeometry3DStudio({
  lang = 'vi',
  syncedState,
  onSyncedStateChange,
  readOnly = false,
  isLiveSynced = false,
  compact = false,
  canvasHeight = 360,
  authorName = 'Giáo viên TKS',
  onExportToWhiteboard,
}: SpatialGeometry3DStudioProps) {
  const [localState, setLocalState] = useState<SpatialGeometrySyncState>(
    syncedState || DEFAULT_SPATIAL_GEOMETRY_STATE
  );
  const state = syncedState || localState;

  const canvasRef = useRef<SpatialGeometry3DCanvasHandle | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [fullscreenOpen, setFullscreenOpen] = useState<boolean>(false);
  const [crossSection, setCrossSection] = useState<CrossSectionResult | null>(null);

  // Construct tool interactive state
  const [constructTool, setConstructTool] = useState<'none' | 'point_on_edge' | 'segment'>('none');
  const [segmentStart, setSegmentStart] = useState<{ label: string; pos: Vec3Tuple } | null>(null);
  const [exportToast, setExportToast] = useState<string | null>(null);

  // Phase 3: AI Problem Parser + ZPD Practice Challenges
  const [aiPromptText, setAiPromptText] = useState<string>(SAMPLE_AI_PROBLEMS[0]);
  const [aiLoading, setAiLoading] = useState<boolean>(false);
  const [aiPlan, setAiPlan] = useState<SpatialAiProblemPlan | null>(null);
  const [activeChallengeId, setActiveChallengeId] = useState<string>(SPATIAL_CHALLENGES[0].id);
  const [challengeStatus, setChallengeStatus] = useState<
    Record<string, { solved: boolean; feedback: string }>
  >({});

  const activeChallenge: SpatialChallengeItem = useMemo(
    () => SPATIAL_CHALLENGES.find((c) => c.id === activeChallengeId) || SPATIAL_CHALLENGES[0],
    [activeChallengeId]
  );

  // Synchronized Step-by-Step 3D Proof Script state (Noctorium bai.js <-> app.js pattern)
  const [scriptAutoPlay, setScriptAutoPlay] = useState<boolean>(false);
  const activeScript = useMemo(
    () =>
      SPATIAL_LESSON_SCRIPTS.find((sc) => sc.id === state.activeScriptId) ||
      SPATIAL_LESSON_SCRIPTS[0],
    [state.activeScriptId]
  );
  const activeScriptStepIndex = Math.max(
    0,
    Math.min(activeScript.steps.length - 1, state.activeScriptStep ?? 0)
  );
  const activeScriptStep = activeScript.steps[activeScriptStepIndex];

  // Listen for 1-click "Send Vector Oxyz to 3D" events dispatched from MoetCalculatorWidget
  useEffect(() => {
    const handler = (ev: Event) => {
      const detail = (ev as CustomEvent<{ vecU: Vec3Tuple; vecV: Vec3Tuple }>).detail;
      if (!detail || !Array.isArray(detail.vecU) || !Array.isArray(detail.vecV)) return;
      updateState({
        activeTab: 'oxyz',
        cameraPreset: 'oxyz_iso',
        oxyz: {
          ...state.oxyz,
          vecU: detail.vecU,
          vecV: detail.vecV,
          showCrossProduct: true,
          showParallelogram: true,
        },
      });
      setDockCollapsed(false);
      setTimeout(() => canvasRef.current?.flyToPreset('oxyz_iso'), 60);
    };
    window.addEventListener('tks:send-oxyz-to-3d', handler);
    return () => window.removeEventListener('tks:send-oxyz-to-3d', handler);
  });

  const updateState = useCallback(
    (patch: Partial<SpatialGeometrySyncState>) => {
      if (readOnly) return;
      const next: SpatialGeometrySyncState = {
        ...state,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
      if (onSyncedStateChange) {
        onSyncedStateChange(next);
      } else {
        setLocalState(next);
      }
    },
    [onSyncedStateChange, readOnly, state]
  );

  const model = useMemo(
    () => buildPolyhedronModel(state.solidKind, state.baseSize, state.height),
    [state.solidKind, state.baseSize, state.height]
  );

  const oxyzMetrics = useMemo(() => computeOxyzMetrics(state.oxyz), [state.oxyz]);

  // Automatic grading for non-click challenges (section sides & net unfold)
  useEffect(() => {
    if (state.activeTab !== 'ai_practice') return;
    if (
      activeChallenge.taskType === 'build_section_sides' &&
      state.sectionEnabled &&
      crossSection &&
      crossSection.points.length === activeChallenge.targetSectionSides
    ) {
      setChallengeStatus((prev) =>
        prev[activeChallenge.id]?.solved
          ? prev
          : {
              ...prev,
              [activeChallenge.id]: {
                solved: true,
                feedback: `Chính xác! Thiết diện là ${crossSection.polygonNameVi} có diện tích ≈ ${crossSection.area.toFixed(2)}.`,
              },
            }
      );
    } else if (activeChallenge.taskType === 'set_unfold' && state.unfoldProgress >= 0.85) {
      setChallengeStatus((prev) =>
        prev[activeChallenge.id]?.solved
          ? prev
          : {
              ...prev,
              [activeChallenge.id]: {
                solved: true,
                feedback:
                  'Tuyệt vời! Con đã khai triển phẳng toàn bộ mặt bên để thấy rõ công thức diện tích toàn phần.',
              },
            }
      );
    }
  }, [
    activeChallenge,
    crossSection,
    state.activeTab,
    state.sectionEnabled,
    state.unfoldProgress,
  ]);

  const handleVertexClick = (label: string, pos: Vec3Tuple) => {
    // Challenge grading mode
    if (state.activeTab === 'ai_practice' && activeChallenge.taskType === 'pick_vertex') {
      if (label === activeChallenge.targetVertexLabel) {
        setChallengeStatus((prev) => ({
          ...prev,
          [activeChallenge.id]: {
            solved: true,
            feedback: `Chính xác tuyệt đối! Điểm ${label} chính là chân đường cao vuông góc với mặt phẳng đáy.`,
          },
        }));
      } else {
        setChallengeStatus((prev) => ({
          ...prev,
          [activeChallenge.id]: {
            solved: false,
            feedback: `Điểm ${label} chưa phải chân đường cao. Gợi ý: ${activeChallenge.hintVi}`,
          },
        }));
      }
      return;
    }

    // Construct Segment tool
    if (constructTool === 'segment' && !readOnly) {
      if (!segmentStart) {
        setSegmentStart({ label, pos });
      } else if (segmentStart.label !== label) {
        const nextSeg = {
          id: `seg-${Date.now()}`,
          fromLabel: segmentStart.label,
          toLabel: label,
          from: segmentStart.pos,
          to: pos,
          color: '#7C3AED',
          dashed: false,
        };
        updateState({
          customSegments: [...state.customSegments.slice(-14), nextSeg],
        });
        setSegmentStart(null);
      }
    }
  };

  const handleEdgeClick = (
    edgeIndex: number,
    ratio: number,
    pos: Vec3Tuple,
    edgeName: string
  ) => {
    if (readOnly || constructTool !== 'point_on_edge') return;
    const usedLabels = new Set(state.customPoints.map((p) => p.label));
    const nextLabel =
      POINT_ALPHABET.find((l) => !usedLabels.has(l)) || `P${state.customPoints.length + 1}`;
    const nextPoint = {
      id: `pt-${Date.now()}`,
      label: nextLabel,
      coords: pos,
      source: Math.abs(ratio - 0.5) < 0.02 ? ('midpoint' as const) : ('edge_ratio' as const),
      edgeKey: `${edgeName} (${Math.round(ratio * 100)}%)`,
      ratio,
      color: '#7C3AED',
    };
    updateState({
      customPoints: [...state.customPoints.slice(-9), nextPoint],
    });
  };

  const handleCameraPreset = (preset: SpatialCameraPreset) => {
    canvasRef.current?.flyToPreset(preset);
    updateState({ cameraPreset: preset });
  };

  const handleCameraUserEnd = (pos: Vec3Tuple, target: Vec3Tuple) => {
    if (!readOnly && onSyncedStateChange) {
      onSyncedStateChange({
        ...state,
        cameraPosition: pos,
        cameraTarget: target,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  const handleExportTo2DWhiteboard = () => {
    if (!onExportToWhiteboard) return;
    const projected = canvasRef.current?.exportToWhiteboard(authorName);
    if (!projected) return;
    onExportToWhiteboard({
      strokes: projected.strokes,
      notes: projected.notes,
      summary: `${model.nameVi}${crossSection ? ` · Thiết diện ${crossSection.polygonNameVi}` : ''}`,
    });
    setExportToast('Đã chiếu hình nét liền / nét đứt lên Bảng trắng 2D!');
    setTimeout(() => setExportToast(null), 3200);
  };

  const handleParseAiProblem = async () => {
    const trimmed = aiPromptText.trim();
    if (!trimmed) return;
    setAiLoading(true);
    try {
      const resp = await fetch('/api/spatial-geometry/parse-problem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ problemText: trimmed }),
      });
      if (resp.ok) {
        const data = (await resp.json()) as SpatialAiProblemPlan;
        setAiPlan(data);
        updateState({
          solidKind: data.solidKind,
          baseSize: data.baseSize,
          height: data.height,
          angleVisual: data.angleVisual,
          sectionEnabled: data.sectionEnabled,
          sectionAnchors: data.sectionAnchors || state.sectionAnchors,
          unfoldProgress: 0,
          showAltitude: true,
          zpdScaffoldLevel: 1,
          activeProblemTitle: data.title,
        });
        canvasRef.current?.flyToPreset('textbook_34');
        setAiLoading(false);
        return;
      }
    } catch {
      // Fallback to local analytical parser
    }
    const localParsed = parseVietnameseGeometryHeuristic(trimmed);
    const plan: SpatialAiProblemPlan = {
      ...localParsed,
      source: 'analytical-parser',
    };
    setAiPlan(plan);
    updateState({
      solidKind: plan.solidKind,
      baseSize: plan.baseSize,
      height: plan.height,
      angleVisual: plan.angleVisual,
      sectionEnabled: plan.sectionEnabled,
      unfoldProgress: 0,
      showAltitude: true,
      zpdScaffoldLevel: 1,
      activeProblemTitle: plan.title,
    });
    canvasRef.current?.flyToPreset('textbook_34');
    setAiLoading(false);
  };

  const applyZpdScaffoldLevel = (lvl: 1 | 2 | 3) => {
    updateState({
      zpdScaffoldLevel: lvl,
      showAltitude: lvl >= 2,
      angleVisual: lvl >= 3 ? aiPlan?.angleVisual || 'dihedral' : 'none',
      sectionEnabled: lvl >= 3 ? Boolean(aiPlan?.sectionEnabled ?? true) : false,
    });
  };

  const loadChallenge = (ch: SpatialChallengeItem) => {
    setActiveChallengeId(ch.id);
    updateState({
      solidKind: ch.solidKind,
      baseSize: ch.baseSize,
      height: ch.height,
      unfoldProgress: 0,
      xrayMode: true,
      showAltitude: ch.taskType !== 'pick_vertex',
      sectionEnabled: ch.taskType === 'build_section_sides',
      sectionMode: 'three_points',
      angleVisual: 'none',
      activeTab: 'ai_practice',
    });
    canvasRef.current?.flyToPreset('textbook_34');
  };

  const applyLessonScriptStep = useCallback(
    (scriptId: string, stepIdx: number) => {
      const sc =
        SPATIAL_LESSON_SCRIPTS.find((item) => item.id === scriptId) ||
        SPATIAL_LESSON_SCRIPTS[0];
      const safeIdx = Math.max(0, Math.min(sc.steps.length - 1, stepIdx));
      const step = sc.steps[safeIdx];
      const cue = step.cue;
      updateState({
        activeTab: 'lesson_script',
        activeScriptId: sc.id,
        activeScriptStep: safeIdx,
        solidKind: sc.solidKind,
        baseSize: sc.baseSize,
        height: sc.height,
        showAltitude: cue.showAltitude ?? true,
        xrayMode: cue.xrayMode ?? true,
        autoDashedHidden: cue.autoDashedHidden ?? true,
        angleVisual: cue.angleVisual ?? 'none',
        sectionEnabled: cue.sectionEnabled ?? false,
        sectionMode: cue.sectionMode ?? 'three_points',
        sectionHeightRatio: cue.sectionHeightRatio ?? 0.48,
        sectionAnchors: cue.sectionAnchors ?? state.sectionAnchors,
        unfoldProgress: cue.unfoldProgress ?? 0,
        cameraPreset: cue.cameraPreset ?? 'textbook_34',
        activeProblemTitle: sc.titleVi,
      });
      if (cue.cameraPreset) {
        setTimeout(() => canvasRef.current?.flyToPreset(cue.cameraPreset!), 30);
      }
    },
    [state.sectionAnchors, updateState]
  );

  // Auto-advance lesson script every 4.2s when teacher enables Auto-Play
  useEffect(() => {
    if (!scriptAutoPlay || readOnly || state.activeTab !== 'lesson_script') return;
    const timer = window.setInterval(() => {
      const nextIdx = (activeScriptStepIndex + 1) % activeScript.steps.length;
      applyLessonScriptStep(activeScript.id, nextIdx);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [
    scriptAutoPlay,
    readOnly,
    state.activeTab,
    activeScript.id,
    activeScript.steps.length,
    activeScriptStepIndex,
    applyLessonScriptStep,
  ]);

  const pickMode: 'none' | 'vertex' | 'point_on_edge' | 'segment' =
    state.activeTab === 'ai_practice' && activeChallenge.taskType === 'pick_vertex'
      ? 'vertex'
      : state.activeTab === 'construct'
        ? constructTool
        : 'none';

  const effectiveHeight = fullscreenOpen
    ? Math.max(460, typeof window !== 'undefined' ? window.innerHeight - 250 : 540)
    : compact
      ? Math.max(290, canvasHeight)
      : canvasHeight;

  const studioContent = (
    <div className="flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden text-slate-900">
      {/* Top Mode & Camera Preset Strip */}
      <div className="px-3 py-2 bg-[#0F2D52] text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1">
          {(
            [
              { id: 'solids', labelVi: 'Khối 3D & Trải phẳng', icon: Box },
              { id: 'lesson_script', labelVi: 'Kịch bản giảng 3D', icon: BookOpen },
              { id: 'construct', labelVi: 'Dựng hình & Thiết diện', icon: Scissors },
              { id: 'oxyz', labelVi: 'Không gian Oxyz', icon: Axis3d },
              { id: 'ai_practice', labelVi: 'AI Dựng đề & ZPD', icon: Sparkles },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = state.activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                disabled={readOnly}
                onClick={() => {
                  setScriptAutoPlay(false);
                  if (tab.id === 'lesson_script') {
                    applyLessonScriptStep(activeScript.id, activeScriptStepIndex);
                    return;
                  }
                  updateState({
                    activeTab: tab.id as SpatialStudioTab,
                    sectionEnabled: tab.id === 'construct' ? true : state.sectionEnabled,
                  });
                  if (tab.id === 'oxyz') {
                    canvasRef.current?.flyToPreset('oxyz_iso');
                  }
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-65 ${
                  active
                    ? 'bg-[#C8102E] text-white'
                    : 'bg-white/10 text-slate-200 hover:bg-white/20'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tab.labelVi}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {isLiveSynced && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-emerald-600/25 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold">
              <Radio className="w-3 h-3" aria-hidden="true" />
              <span>{readOnly ? 'Đang theo dõi 3D của Thầy' : 'Đồng bộ 3D cả lớp'}</span>
            </span>
          )}

          {onExportToWhiteboard && state.activeTab !== 'oxyz' && !model.isCurved && (
            <button
              type="button"
              onClick={handleExportTo2DWhiteboard}
              className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title="Chiếu hình 3D kèm nét liền & nét đứt hiện tại lên Bảng trắng 2D để giải bài"
            >
              <PenTool className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Chiếu nét đứt → Bảng 2D</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setFullscreenOpen((v) => !v)}
            className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
            title={fullscreenOpen ? 'Thu gọn' : 'Mở rộng phòng Lab 3D'}
            aria-label={fullscreenOpen ? 'Thu gọn' : 'Mở rộng phòng Lab 3D'}
          >
            {fullscreenOpen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Main Unobstructed 3D Viewport */}
      <div className="relative w-full bg-[#F4F7FB]">
        <SpatialGeometry3DCanvas
          ref={canvasRef}
          state={state}
          height={effectiveHeight}
          interactivePickMode={pickMode}
          selectedSegmentStart={segmentStart}
          highlightVertexLabel={
            state.activeTab === 'lesson_script'
              ? activeScriptStep?.cue.highlightVertexLabel || null
              : state.activeTab === 'ai_practice' && challengeStatus[activeChallenge.id]?.solved
                ? activeChallenge.targetVertexLabel || null
                : null
          }
          onVertexClick={handleVertexClick}
          onEdgeClick={handleEdgeClick}
          onCameraUserEnd={handleCameraUserEnd}
          onCrossSectionComputed={setCrossSection}
        />

        {/* Minimal Top-Left Spec Badge (Zero Center Occlusion) */}
        <div className="absolute top-2.5 left-2.5 pointer-events-none max-w-[70%]">
          <div className="bg-white/95 border border-slate-200 rounded-lg px-2.5 py-1.5 shadow-sm">
            <p className="text-[11px] font-bold text-[#0F2D52] leading-tight">
              {state.activeTab === 'oxyz'
                ? 'Hệ tọa độ không gian Oxyz · Vector, Mặt phẳng & Mặt cầu'
                : model.nameVi}
            </p>
            <p className="text-[10px] text-slate-600 mt-0.5">
              {pickMode === 'point_on_edge'
                ? 'Bấm trực tiếp lên bất kỳ cạnh nào để chấm điểm (tự bắt trung điểm).'
                : pickMode === 'segment'
                  ? segmentStart
                    ? `Đã chọn ${segmentStart.label} — bấm đỉnh thứ 2 để nối đoạn thẳng.`
                    : 'Bấm lần lượt 2 đỉnh / điểm để nối đoạn thẳng 3D.'
                  : pickMode === 'vertex'
                    ? 'Bấm trực tiếp vào đỉnh trên mô hình 3D để trả lời nhiệm vụ.'
                    : 'Kéo chuột xoay 360° · Lăn chuột phóng to/thu nhỏ.'}
            </p>
          </div>
        </div>

        {/* Camera Preset Strip (Top-Right, compact single row) */}
        <div className="absolute top-2.5 right-2.5 flex flex-wrap items-center justify-end gap-1">
          {CAMERA_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => handleCameraPreset(p.id)}
              className={`px-2 py-1 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                state.cameraPreset === p.id
                  ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                  : 'bg-white/95 text-slate-700 border-slate-300 hover:bg-slate-100'
              }`}
            >
              {p.labelVi}
            </button>
          ))}
        </div>

        {exportToast && (
          <div className="absolute bottom-12 left-1/2 -translate-x-1/2 bg-emerald-700 text-white px-3.5 py-1.5 rounded-lg text-xs font-semibold shadow-md flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            <span>{exportToast}</span>
          </div>
        )}

        {/* Collapse / Expand Bottom Dock Toggle Pill */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 z-10">
          <button
            type="button"
            onClick={() => setDockCollapsed((c) => !c)}
            className="px-3 py-1 rounded-md bg-[#0F2D52] hover:bg-[#173d6b] text-white text-[11px] font-semibold shadow-sm inline-flex items-center gap-1 cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Mở bảng điều khiển 3D</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Ẩn điều khiển (Xem toàn cảnh)</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock */}
      {!dockCollapsed && (
        <div className="p-3 sm:p-4 bg-[#F8FAFC] border-t border-slate-200 space-y-3">
          {/* === TAB 1: SOLIDS & NET UNFOLDING === */}
          {state.activeTab === 'solids' && (
            <div className="space-y-3">
              {/* Solid Selector Strip */}
              <div className="flex flex-wrap items-center gap-1.5">
                {SOLID_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={readOnly}
                    onClick={() =>
                      updateState({
                        solidKind: opt.id,
                        unfoldProgress: 0,
                        customPoints: [],
                        customSegments: [],
                      })
                    }
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer disabled:opacity-65 ${
                      state.solidKind === opt.id
                        ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    {opt.labelVi}
                  </button>
                ))}
              </div>

              {/* Parameter Sliders + Display Toggles */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <div className="flex justify-between text-[11px] font-semibold text-slate-700 mb-1">
                    <span>Cạnh đáy / Đường kính (a)</span>
                    <span className="font-mono text-[#0F2D52]">{state.baseSize.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.6}
                    max={5.4}
                    step={0.2}
                    disabled={readOnly}
                    value={state.baseSize}
                    onChange={(e) => updateState({ baseSize: Number(e.target.value) })}
                    className="w-full accent-[#0F2D52]"
                  />
                </div>

                <div className="bg-white p-2.5 rounded-lg border border-slate-200">
                  <div className="flex justify-between text-[11px] font-semibold text-slate-700 mb-1">
                    <span>Chiều cao (h)</span>
                    <span className="font-mono text-[#0F2D52]">{state.height.toFixed(1)}</span>
                  </div>
                  <input
                    type="range"
                    min={1.6}
                    max={5.4}
                    step={0.2}
                    disabled={readOnly}
                    value={state.height}
                    onChange={(e) => updateState({ height: Number(e.target.value) })}
                    className="w-full accent-[#0F2D52]"
                  />
                </div>

                <div className="bg-white p-2.5 rounded-lg border border-amber-200">
                  <div className="flex justify-between text-[11px] font-bold text-amber-800 mb-1">
                    <span>Trải phẳng 3D ↔ 2D (Khai triển)</span>
                    <span className="font-mono">{Math.round(state.unfoldProgress * 100)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.02}
                    disabled={readOnly || state.solidKind === 'sphere'}
                    value={state.unfoldProgress}
                    onChange={(e) => updateState({ unfoldProgress: Number(e.target.value) })}
                    className="w-full accent-amber-600"
                  />
                </div>
              </div>

              {/* Visual Mode Toggles & Angle Selector */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => updateState({ xrayMode: !state.xrayMode })}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer ${
                      state.xrayMode
                        ? 'bg-sky-50 text-sky-900 border-sky-300'
                        : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>X-Quang: {state.xrayMode ? 'Bật' : 'Tắt'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => updateState({ autoDashedHidden: !state.autoDashedHidden })}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border inline-flex items-center gap-1 cursor-pointer ${
                      state.autoDashedHidden
                        ? 'bg-indigo-50 text-indigo-900 border-indigo-300'
                        : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Nét đứt khuất: {state.autoDashedHidden ? 'Tự động' : 'Nét liền'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => updateState({ showAltitude: !state.showAltitude })}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border cursor-pointer ${
                      state.showAltitude
                        ? 'bg-rose-50 text-[#C8102E] border-rose-300'
                        : 'bg-white text-slate-600 border-slate-300'
                    }`}
                  >
                    Đường cao & Góc vuông
                  </button>
                </div>

                <div className="inline-flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5">
                  {(
                    [
                      { id: 'none', label: 'Ẩn góc' },
                      { id: 'line_base', label: 'Góc đường–đáy' },
                      { id: 'dihedral', label: 'Góc nhị diện' },
                    ] as const
                  ).map((ang) => (
                    <button
                      key={ang.id}
                      type="button"
                      disabled={readOnly}
                      onClick={() =>
                        updateState({ angleVisual: ang.id as SpatialAngleVisualMode })
                      }
                      className={`px-2 py-1 rounded text-[10px] font-semibold cursor-pointer ${
                        state.angleVisual === ang.id
                          ? 'bg-[#C8102E] text-white'
                          : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {ang.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Mathematical Formulas (KaTeX) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 bg-white p-3 rounded-lg border border-slate-200">
                <div className="space-y-1">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">
                    Thể tích & Diện tích ({model.gradeTag})
                  </p>
                  <MathFormula latex={model.metrics.volumeLatex} />
                  <div className="pt-0.5">
                    <MathFormula latex={model.metrics.areaLatex} />
                  </div>
                </div>
                <div className="space-y-1 border-t md:border-t-0 md:border-l border-slate-200 pt-2 md:pt-0 md:pl-3">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-[#C8102E]">
                    {state.angleVisual === 'dihedral' && model.dihedralAngle
                      ? model.dihedralAngle.labelVi
                      : state.angleVisual === 'line_base' && model.lineBaseAngle
                        ? model.lineBaseAngle.labelVi
                        : 'Gợi ý trực quan'}
                  </p>
                  {state.angleVisual === 'dihedral' && model.dihedralAngle ? (
                    <MathFormula latex={model.dihedralAngle.formulaLatex} />
                  ) : state.angleVisual === 'line_base' && model.lineBaseAngle ? (
                    <MathFormula latex={model.lineBaseAngle.formulaLatex} />
                  ) : (
                    <p className="text-xs text-slate-600">
                      Bật <strong>Góc đường–đáy</strong> hoặc <strong>Góc nhị diện</strong> để hiện tam giác vuông đặc trưng ngay trong không gian 3D.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* === TAB 2: 3D CONSTRUCTION & REAL-TIME CROSS-SECTION === */}
          {state.activeTab === 'construct' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => {
                      setSegmentStart(null);
                      setConstructTool((t) => (t === 'point_on_edge' ? 'none' : 'point_on_edge'));
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                      constructTool === 'point_on_edge'
                        ? 'bg-violet-700 text-white border-violet-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Chấm điểm trên cạnh (Tự bắt trung điểm)</span>
                  </button>

                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => {
                      setSegmentStart(null);
                      setConstructTool((t) => (t === 'segment' ? 'none' : 'segment'));
                    }}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1.5 cursor-pointer ${
                      constructTool === 'segment'
                        ? 'bg-violet-700 text-white border-violet-700'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5" />
                    <span>Nối đoạn thẳng 3D</span>
                  </button>

                  {(state.customPoints.length > 0 || state.customSegments.length > 0) && (
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() => {
                        setSegmentStart(null);
                        updateState({ customPoints: [], customSegments: [] });
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-rose-200 bg-rose-50 text-[#C8102E] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa nét dựng ({state.customPoints.length} điểm, {state.customSegments.length} đoạn)</span>
                    </button>
                  )}
                </div>

                {/* Cross-Section Slicer Mode Toggle */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => updateState({ sectionEnabled: !state.sectionEnabled })}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                      state.sectionEnabled
                        ? 'bg-amber-500 text-slate-950 border-amber-600'
                        : 'bg-white text-slate-700 border-slate-300'
                    }`}
                  >
                    Thiết diện: {state.sectionEnabled ? 'Đang cắt' : 'Tắt'}
                  </button>
                  {state.sectionEnabled && (
                    <button
                      type="button"
                      disabled={readOnly}
                      onClick={() =>
                        updateState({
                          sectionMode:
                            state.sectionMode === 'three_points'
                              ? 'horizontal_slice'
                              : 'three_points',
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border border-slate-300 bg-white text-slate-700 cursor-pointer"
                    >
                      {state.sectionMode === 'three_points'
                        ? 'Mặt phẳng (MNP)'
                        : 'Mặt cắt song song đáy'}
                    </button>
                  )}
                </div>
              </div>

              {/* Cross-section anchor sliders */}
              {state.sectionEnabled && !model.isCurved && (
                <div className="bg-white p-3 rounded-lg border border-amber-200 space-y-2.5">
                  {state.sectionMode === 'three_points' ? (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {state.sectionAnchors.map((anc, idx) => {
                        const edge = model.edges[Math.abs(anc.edgeIndex) % Math.max(1, model.edges.length)];
                        const edgeLabel = edge ? `${edge.labelA}${edge.labelB}` : `#${anc.edgeIndex}`;
                        return (
                          <div key={anc.label} className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-semibold">
                              <span className="text-[#C8102E]">
                                Điểm {anc.label} ∈ {edgeLabel}
                              </span>
                              <select
                                disabled={readOnly}
                                value={anc.edgeIndex % Math.max(1, model.edges.length)}
                                onChange={(e) => {
                                  const next = [...state.sectionAnchors] as typeof state.sectionAnchors;
                                  next[idx] = { ...anc, edgeIndex: Number(e.target.value) };
                                  updateState({ sectionAnchors: next });
                                }}
                                className="text-[10px] border border-slate-300 rounded px-1 py-0.5 bg-slate-50"
                              >
                                {model.edges.map((ed) => (
                                  <option key={ed.index} value={ed.index}>
                                    Cạnh {ed.labelA}{ed.labelB}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <input
                              type="range"
                              min={0.1}
                              max={0.9}
                              step={0.05}
                              disabled={readOnly}
                              value={anc.ratio}
                              onChange={(e) => {
                                const next = [...state.sectionAnchors] as typeof state.sectionAnchors;
                                next[idx] = { ...anc, ratio: Number(e.target.value) };
                                updateState({ sectionAnchors: next });
                              }}
                              className="w-full accent-amber-600"
                            />
                            <p className="text-[10px] text-slate-500 font-mono">
                              Tỉ số vị trí: k = {anc.ratio.toFixed(2)}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div>
                      <div className="flex justify-between text-[11px] font-semibold text-amber-900 mb-1">
                        <span>Độ cao mặt phẳng cắt song song đáy</span>
                        <span className="font-mono">{Math.round(state.sectionHeightRatio * 100)}%</span>
                      </div>
                      <input
                        type="range"
                        min={0.15}
                        max={0.88}
                        step={0.03}
                        disabled={readOnly}
                        value={state.sectionHeightRatio}
                        onChange={(e) => updateState({ sectionHeightRatio: Number(e.target.value) })}
                        className="w-full accent-amber-600"
                      />
                    </div>
                  )}

                  {crossSection ? (
                    <div className="pt-2 border-t border-amber-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-amber-900">
                        Kết quả thiết diện: {crossSection.polygonNameVi} ({crossSection.points.length} đỉnh)
                      </span>
                      <span className="font-mono text-slate-700">
                        Diện tích S ≈ <strong>{crossSection.area.toFixed(2)}</strong> · Chu vi P ≈{' '}
                        <strong>{crossSection.perimeter.toFixed(2)}</strong>
                      </span>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      3 điểm đang thẳng hàng hoặc cùng nằm trên một mặt — hãy kéo nhẹ tỉ số k hoặc đổi cạnh.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* === TAB 3: OXYZ COORDINATE GEOMETRY LAB (GRADE 12) === */}
          {state.activeTab === 'oxyz' && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Vectors u & v */}
                <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F2D52]">
                      Hai vector u, v & Tích có hướng [u, v]
                    </span>
                    <label className="inline-flex items-center gap-1 text-[10px] font-semibold text-slate-600 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={readOnly}
                        checked={state.oxyz.showCrossProduct}
                        onChange={(e) =>
                          updateState({
                            oxyz: { ...state.oxyz, showCrossProduct: e.target.checked },
                          })
                        }
                      />
                      Hiện [u, v]
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5">
                    {(['u₁', 'u₂', 'u₃'] as const).map((lbl, idx) => (
                      <label key={lbl} className="text-[10px] font-semibold text-[#C8102E]">
                        {lbl}
                        <input
                          type="number"
                          step={0.5}
                          disabled={readOnly}
                          value={state.oxyz.vecU[idx]}
                          onChange={(e) => {
                            const nextU = [...state.oxyz.vecU] as Vec3Tuple;
                            nextU[idx] = Number(e.target.value) || 0;
                            updateState({ oxyz: { ...state.oxyz, vecU: nextU } });
                          }}
                          className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs text-slate-900"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['v₁', 'v₂', 'v₃'] as const).map((lbl, idx) => (
                      <label key={lbl} className="text-[10px] font-semibold text-[#0F2D52]">
                        {lbl}
                        <input
                          type="number"
                          step={0.5}
                          disabled={readOnly}
                          value={state.oxyz.vecV[idx]}
                          onChange={(e) => {
                            const nextV = [...state.oxyz.vecV] as Vec3Tuple;
                            nextV[idx] = Number(e.target.value) || 0;
                            updateState({ oxyz: { ...state.oxyz, vecV: nextV } });
                          }}
                          className="mt-0.5 w-full px-2 py-1 border border-slate-300 rounded font-mono text-xs text-slate-900"
                        />
                      </label>
                    ))}
                  </div>
                  <div className="pt-1 border-t border-slate-100 text-[11px] font-mono text-slate-800 space-y-0.5">
                    <p>
                      u · v = <strong>{oxyzMetrics.dot.toFixed(2)}</strong> · ∠(u,v) ≈{' '}
                      <strong>{oxyzMetrics.angleDeg.toFixed(1)}°</strong>
                    </p>
                    <p className="text-violet-700">
                      [u, v] = ({oxyzMetrics.cross.map((n) => n.toFixed(1)).join('; ')}) · S_hbh ≈{' '}
                      <strong>{oxyzMetrics.magCross.toFixed(2)}</strong>
                    </p>
                  </div>
                </div>

                {/* Plane (P) & Sphere (S) Interaction */}
                <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-1">
                    <span className="text-xs font-bold text-[#0F2D52]">
                      Mặt phẳng (P) & Mặt cầu (S)
                    </span>
                    <div className="flex items-center gap-2 text-[10px] font-semibold">
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={readOnly}
                          checked={state.oxyz.plane.enabled}
                          onChange={(e) =>
                            updateState({
                              oxyz: {
                                ...state.oxyz,
                                plane: { ...state.oxyz.plane, enabled: e.target.checked },
                              },
                            })
                          }
                        />
                        (P)
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={readOnly}
                          checked={state.oxyz.sphere.enabled}
                          onChange={(e) =>
                            updateState({
                              oxyz: {
                                ...state.oxyz,
                                sphere: { ...state.oxyz.sphere, enabled: e.target.checked },
                              },
                            })
                          }
                        />
                        (S)
                      </label>
                      <label className="inline-flex items-center gap-1 cursor-pointer">
                        <input
                          type="checkbox"
                          disabled={readOnly}
                          checked={state.oxyz.line.enabled}
                          onChange={(e) =>
                            updateState({
                              oxyz: {
                                ...state.oxyz,
                                line: { ...state.oxyz.line, enabled: e.target.checked },
                              },
                            })
                          }
                        />
                        Đường thẳng d
                      </label>
                    </div>
                  </div>

                  {/* Plane (P): ax + by + cz + d = 0 */}
                  <div className="grid grid-cols-4 gap-1.5">
                    {(['a', 'b', 'c', 'd'] as const).map((key) => (
                      <label key={key} className="text-[10px] font-semibold text-sky-800">
                        {key}
                        <input
                          type="number"
                          step={0.5}
                          disabled={readOnly}
                          value={state.oxyz.plane[key]}
                          onChange={(e) =>
                            updateState({
                              oxyz: {
                                ...state.oxyz,
                                plane: { ...state.oxyz.plane, [key]: Number(e.target.value) || 0 },
                              },
                            })
                          }
                          className="mt-0.5 w-full px-1.5 py-1 border border-slate-300 rounded font-mono text-xs text-slate-900"
                        />
                      </label>
                    ))}
                  </div>

                  {/* Sphere Radius & d slider for live intersection demo */}
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                        <span>Bán kính mặt cầu R</span>
                        <span className="font-mono">{state.oxyz.sphere.radius.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={1}
                        max={4}
                        step={0.1}
                        disabled={readOnly}
                        value={state.oxyz.sphere.radius}
                        onChange={(e) =>
                          updateState({
                            oxyz: {
                              ...state.oxyz,
                              sphere: { ...state.oxyz.sphere, radius: Number(e.target.value) },
                            },
                          })
                        }
                        className="w-full accent-[#0F2D52]"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[10px] font-semibold text-slate-600">
                        <span>Dịch chuyển d của (P)</span>
                        <span className="font-mono">{state.oxyz.plane.d.toFixed(1)}</span>
                      </div>
                      <input
                        type="range"
                        min={-6}
                        max={6}
                        step={0.2}
                        disabled={readOnly}
                        value={state.oxyz.plane.d}
                        onChange={(e) =>
                          updateState({
                            oxyz: {
                              ...state.oxyz,
                              plane: { ...state.oxyz.plane, d: Number(e.target.value) },
                            },
                          })
                        }
                        className="w-full accent-sky-600"
                      />
                    </div>
                  </div>

                  <div className="pt-1 border-t border-slate-100 text-[11px]">
                    <p className="font-mono text-slate-700">
                      d(I, (P)) ≈ <strong>{oxyzMetrics.distCenterToPlane.toFixed(2)}</strong> ·{' '}
                      <span className="text-amber-800 font-semibold">
                        {oxyzMetrics.spherePlaneStatusVi}
                      </span>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* === TAB 3B: SYNCHRONIZED 3D LESSON SCRIPTS (STEP-BY-STEP PROOF <-> 3D SCENE) === */}
          {state.activeTab === 'lesson_script' && (
            <div className="space-y-3">
              {/* Script Selector Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {SPATIAL_LESSON_SCRIPTS.map((sc) => {
                    const active = sc.id === activeScript.id;
                    return (
                      <button
                        key={sc.id}
                        type="button"
                        disabled={readOnly}
                        onClick={() => {
                          setScriptAutoPlay(false);
                          applyLessonScriptStep(sc.id, 0);
                        }}
                        className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold border transition-colors whitespace-nowrap cursor-pointer disabled:opacity-65 ${
                          active
                            ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {sc.grade} · {sc.titleVi.split(':')[0].slice(0, 28)}
                      </button>
                    );
                  })}
                </div>

                {/* Playback Controls */}
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={readOnly || activeScriptStepIndex === 0}
                    onClick={() => {
                      setScriptAutoPlay(false);
                      applyLessonScriptStep(activeScript.id, activeScriptStepIndex - 1);
                    }}
                    className="px-2 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Lùi</span>
                  </button>
                  <button
                    type="button"
                    disabled={readOnly}
                    onClick={() => setScriptAutoPlay((p) => !p)}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                      scriptAutoPlay
                        ? 'bg-[#C8102E] text-white'
                        : 'bg-[#0F2D52] text-white hover:bg-[#163B6B]'
                    }`}
                  >
                    {scriptAutoPlay ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Dừng chiếu</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Trình chiếu tự động</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={readOnly || activeScriptStepIndex >= activeScript.steps.length - 1}
                    onClick={() => {
                      setScriptAutoPlay(false);
                      applyLessonScriptStep(activeScript.id, activeScriptStepIndex + 1);
                    }}
                    className="px-2 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 inline-flex items-center gap-1 text-[11px] font-semibold cursor-pointer"
                  >
                    <span>Tiếp</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Editorial Problem Statement + Interactive Step Timeline */}
              <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
                <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-slate-100">
                  <div>
                    <p className="text-[11px] text-slate-500 font-medium">
                      {activeScript.grade} · {activeScript.topicTag}
                    </p>
                    <h4 className="text-xs font-bold text-[#0F2D52] mt-0.5">
                      {activeScript.titleVi}
                    </h4>
                  </div>
                  <span className="text-[11px] font-mono text-slate-600 tabular-nums">
                    Bước {activeScriptStepIndex + 1}/{activeScript.steps.length}
                  </span>
                </div>
                <p className="text-xs text-slate-700 leading-relaxed">
                  {activeScript.problemStatementVi}
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                  {activeScript.steps.map((st, idx) => {
                    const isCurrent = idx === activeScriptStepIndex;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        disabled={readOnly}
                        onClick={() => {
                          setScriptAutoPlay(false);
                          applyLessonScriptStep(activeScript.id, idx);
                        }}
                        className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer disabled:cursor-default ${
                          isCurrent
                            ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                            : 'bg-[#F8FAFC] text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <div className="flex items-baseline gap-2">
                          <span
                            className={`font-mono text-[11px] font-bold tabular-nums ${
                              isCurrent ? 'text-amber-300' : 'text-[#C8102E]'
                            }`}
                          >
                            0{st.stepNumber}.
                          </span>
                          <span className="text-xs font-semibold leading-snug">{st.titleVi}</span>
                        </div>
                        <p
                          className={`mt-1.5 text-[11px] leading-relaxed ${
                            isCurrent ? 'text-slate-200' : 'text-slate-600'
                          }`}
                        >
                          {st.explanationVi}
                        </p>
                        <div
                          className={`mt-2 px-2 py-1 rounded overflow-x-auto text-xs ${
                            isCurrent
                              ? 'bg-white/10 text-white'
                              : 'bg-white border border-slate-200 text-slate-900'
                          }`}
                        >
                          <MathFormula latex={st.formulaLatex} />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* === TAB 4: PHASE 3 — AI PROBLEM PARSER & INTERACTIVE ZPD CHALLENGES === */}
          {state.activeTab === 'ai_practice' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
              {/* Left: AI Đọc Đề -> Dựng Mô Hình 3D + 3 Tầng Giàn Giáo ZPD */}
              <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#C8102E]" />
                    <span>AI Đọc Đề → Dựng Khối 3D Tự Động</span>
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const nextIdx =
                        (SAMPLE_AI_PROBLEMS.indexOf(aiPromptText) + 1) % SAMPLE_AI_PROBLEMS.length;
                      setAiPromptText(SAMPLE_AI_PROBLEMS[nextIdx]);
                    }}
                    className="text-[10px] font-semibold text-sky-700 hover:underline cursor-pointer"
                  >
                    Đổi đề mẫu
                  </button>
                </div>

                <textarea
                  rows={2}
                  disabled={readOnly}
                  value={aiPromptText}
                  onChange={(e) => setAiPromptText(e.target.value)}
                  placeholder="Dán đề bài hình học không gian (ví dụ: Cho hình chóp S.ABCD có SA ⊥ (ABCD), đáy vuông cạnh 4...)"
                  className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-[#0F2D52]"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={readOnly || aiLoading}
                    onClick={handleParseAiProblem}
                    className="px-3 py-1.5 rounded-lg bg-[#C8102E] hover:bg-[#a60d26] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    {aiLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                    <span>{aiLoading ? 'Đang dựng mô hình 3D...' : 'Dựng mô hình 3D từ đề'}</span>
                  </button>

                  {/* 3-Tier ZPD Scaffolding Switcher */}
                  <div className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg">
                    {([1, 2, 3] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        disabled={readOnly}
                        onClick={() => applyZpdScaffoldLevel(lvl)}
                        className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                          state.zpdScaffoldLevel === lvl
                            ? 'bg-[#0F2D52] text-white'
                            : 'text-slate-600 hover:bg-white'
                        }`}
                      >
                        ZPD Tầng {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {aiPlan && (
                  <div className="p-2.5 rounded-lg bg-sky-50/80 border border-sky-200 space-y-1.5 text-xs">
                    <p className="font-bold text-[#0F2D52]">{aiPlan.title}</p>
                    <p className="text-[11px] text-slate-700">{aiPlan.summaryVi}</p>
                    <p className="text-[11px] text-sky-900 bg-white px-2 py-1.5 rounded border border-sky-100">
                      {aiPlan.hintsZpd[state.zpdScaffoldLevel - 1]}
                    </p>
                    {state.zpdScaffoldLevel === 3 && (
                      <div className="pt-1">
                        <MathFormula latex={aiPlan.keyFormulaLatex} />
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right: Thử Thách Tự Dựng 3D Có Chấm Điểm Tự Động */}
              <div className="bg-white p-3 rounded-lg border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-600" />
                    <span>Thử Thách Thực Hành 3D (Tự Chấm Giải Tích)</span>
                  </p>
                  <span className="text-[10px] font-bold text-emerald-700">
                    Đạt {Object.values(challengeStatus).filter((c) => c.solved).length}/{SPATIAL_CHALLENGES.length}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1">
                  {SPATIAL_CHALLENGES.map((ch, idx) => {
                    const isDone = challengeStatus[ch.id]?.solved;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        disabled={readOnly}
                        onClick={() => loadChallenge(ch)}
                        className={`px-2 py-1 rounded text-[10px] font-bold border cursor-pointer ${
                          activeChallengeId === ch.id
                            ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                            : isDone
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        Bài {idx + 1} {isDone ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>

                <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#0F2D52]">
                      {activeChallenge.titleVi}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 text-slate-700 font-semibold">
                      {activeChallenge.grade}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    {activeChallenge.promptVi}
                  </p>
                  {challengeStatus[activeChallenge.id] && (
                    <div
                      className={`p-2 rounded text-[11px] font-semibold ${
                        challengeStatus[activeChallenge.id].solved
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-amber-50 text-amber-900 border border-amber-200'
                      }`}
                    >
                      <p>{challengeStatus[activeChallenge.id].feedback}</p>
                      {challengeStatus[activeChallenge.id].solved && (
                        <div className="mt-1">
                          <MathFormula latex={activeChallenge.successExplanationLatex} />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Reset row */}
          <div className="flex items-center justify-between pt-1 border-t border-slate-200 text-[10px] text-slate-500">
            <span>
              {lang === 'vi'
                ? 'Động cơ WebGL 3D tối ưu tự động cho cả máy tính mạnh & học sinh dùng máy cấu hình nhẹ.'
                : 'Adaptive Three.js WebGL 3D engine optimized for desktop and lightweight student devices.'}
            </span>
            {!readOnly && (
              <button
                type="button"
                onClick={() => {
                  updateState({
                    ...DEFAULT_SPATIAL_GEOMETRY_STATE,
                    activeTab: state.activeTab,
                  });
                  canvasRef.current?.flyToPreset('textbook_34');
                }}
                className="inline-flex items-center gap-1 text-slate-600 hover:text-[#0F2D52] font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Đặt lại mặc định</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (fullscreenOpen) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-950/75 p-3 sm:p-5 flex items-center justify-center">
        <div className="w-full max-w-6xl max-h-[94vh] overflow-y-auto shadow-2xl rounded-xl">
          {studioContent}
        </div>
      </div>
    );
  }

  return studioContent;
}
