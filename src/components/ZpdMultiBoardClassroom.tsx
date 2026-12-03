import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Users,
  GitMerge,
  Split,
  AlertTriangle,
  CheckCircle2,
  Compass,
  Maximize2,
  Minimize2,
  Send,
  Sparkles,
  Loader2,
  BookOpen,
  Lightbulb,
  Calculator,
  UserCheck,
  GraduationCap,
  Radio,
  CloudUpload,
  CloudDownload,
  PenTool,
  SlidersHorizontal,
  Wifi,
  WifiOff,
  Eye,
  ShieldCheck,
  BellRing,
  Calendar,
  X,
  Mic,
  Image as ImageIcon,
  ExternalLink,
  Heart,
  Monitor,
  Award,
  BookMarked,
  LayoutGrid,
  Save,
  RotateCcw,
  Lock,
  Focus,
  Video,
  Share2,
  Layers,
  Ungroup,
  Check,
  Box,
  Volume2,
  Copy,
  Crosshair,
  MicOff,
  MonitorPlay,
} from 'lucide-react';
import { Mafs, Coordinates, Plot, Point, Line, useMovablePoint } from 'mafs';
import { ComputeEngine } from '@cortex-js/compute-engine';
import type { Lang } from '../types/app';
import { auth } from '../firebase';
import {
  CROSS_GRADE_BRIDGES,
  INITIAL_ZPD_BOARDS,
  type StudentZpdState,
  type ZpdBoardConfig,
  type ZpdZone,
} from '../data/zpdClassroomData';
import {
  DEFAULT_TEACHER_WORKSPACE_LAYOUT,
  type AiClusterSuggestion,
  type BaseBoardId,
  type BoardCluster,
  type BoardClusterId,
  type BoardMetaOverride,
  type BoardWhiteboardData,
  type CalcMirrorKeystroke,
  type ClassEnrollmentRequest,
  type ClassroomPeer,
  type ClassroomRole,
  type ClientWsEvent,
  type DistributionTargetBoardId,
  type MediaQuestionItem,
  type PrincipalClassRadarItem,
  type PrincipalWhisperMessage,
  type RaisedHandEntry,
  type SavedClusterPreset,
  type SfuPublishedTrackEntry,
  type SharedClassroomState,
  type SpotlightSectionKey,
  type TeacherLayoutPresetId,
  type TeacherLiveBroadcastState,
  type TeacherWorkspaceLayout,
  type WebRtcSignalPayload,
  type WhiteboardNote,
  type WhiteboardStroke,
  type ZpdAudioRouteState,
  type ZpdAudioRouteTarget,
  type ZpdDistributionMap,
  type ZpdDistributionRule,
} from '../types/zpdWhiteboard';
import {
  BOARD_SHORT_CODES,
  CLUSTER_TONE_STYLES,
  applyGroupsToClusters,
  clustersToGroups,
  computeLocalZpdClusterSuggestion,
  createDefaultFourClusters,
  getClusterWhiteboardId,
  getEffectiveBoards,
  mergeSelectedBoardsInClusters,
  sanitizeBoardClusters,
  splitEntireCluster,
  splitSingleBoardFromCluster,
} from '../utils/boardClusterUtils';
import {
  createInitialPlatformGovernanceConfig,
  type PlatformGovernanceConfig,
} from '../types/platformGovernance';
import { fetchPlatformGovernanceConfig } from '../services/platformGovernanceService';
import {
  ZpdRealtimeClient,
  applyServerWsEvent,
  createDefaultSharedClassroomState,
  loadZpdSessionFromFirestore,
  saveZpdSessionToFirestore,
  submitZpdClassRequestToFirestore,
  type IncomingWebRtcSignal,
  type RealtimeConnectionStatus,
} from '../services/zpdRealtimeService';
import { playGentleReminderChime } from '../services/academyService';
import { MathFormula } from './MathFormula';
import { SharedWhiteboardCanvas } from './SharedWhiteboardCanvas';
import { ZpdDistributionMatrix } from './ZpdDistributionMatrix';
import { LiveMeetStage } from './LiveMeetStage';
import { BoardClusterControlBar } from './BoardClusterControlBar';
import { MultimodalQuestionHub } from './MultimodalQuestionHub';
import { ParentObserverAndPrincipalPanel } from './ParentObserverAndPrincipalPanel';
import { ClassroomSmartCultureDock } from './ClassroomSmartCultureDock';
import { ClassroomEngagementAndAnalyticsBar } from './ClassroomEngagementAndAnalyticsBar';
import { ClassroomSecurityBar } from './ClassroomSecurityBar';
import { MoetCalculatorWidget } from './MoetCalculatorWidget';
import { SocialShareKitModal, type SocialSharePayload } from './SocialShareKitModal';
import { InteractiveZpdHandbook } from './InteractiveZpdHandbook';
import { ContextualUpgradeProposalModal } from './ContextualUpgradeProposalModal';
import { ZoomableClassroomBlock } from './ZoomableClassroomBlock';
import { PrincipalLiveObservationBar } from './PrincipalLiveObservationBar';
import { DraggableFloatingSurface } from './DraggableFloatingSurface';
import { WhipLiveStudioModal } from './WhipLiveStudioModal';
import { SpatialGeometry3DStudio } from './SpatialGeometry3DStudio';
import { ZpdLiveRadarDrawer } from './ZpdLiveRadarDrawer';
import { ZpdPhaseCockpitBar } from './ZpdPhaseCockpitBar';
import { ZpdStudentAutonomyBar } from './ZpdStudentAutonomyBar';
import {
  DEFAULT_ZPD_THRESHOLDS,
  computeScaffoldUnlockCountdownSec,
  evaluateStudentRadarStatus,
  getAntiStigmaStationInfo,
  type SelfFeel,
  type StudentRadarSnapshotItem,
  type ZpdThresholds,
} from '../core/domain/zpdTransitionEngine';
import {
  generateTwinProblem,
  pickTwinTemplateForBoard,
  type TwinProblemInstance,
} from '../core/domain/twinProblemGenerator';
import type {
  AudioMode,
  CalculatorGateMode,
  ClassroomPhase,
  TeacherCursorBlockId,
  TeacherCursorPayload,
  ZpdTeacherActionPayload,
} from '../core/contracts/wsProtocol';
import { zpdClassroomStore } from '../stores/zpdClassroomSlices';
import {
  DEFAULT_SPATIAL_GEOMETRY_STATE,
  type SpatialGeometrySyncState,
} from '../types/spatialGeometry';
import type { ClassroomActivityLogEntry } from '../types/recordings';

interface ZpdMultiBoardClassroomProps {
  lang?: Lang;
  initialRoomId?: string;
  initialRole?: ClassroomRole;
  embeddedInGoogleMeet?: boolean;
  meetZenMode?: boolean;
  initialMeetRoomCode?: string;
  quickJoinBanner?: string | null;
  onDismissQuickJoinBanner?: () => void;
  onBackToHome?: () => void;
  onOpenScheduleHub?: () => void;
  onOpenLibrary?: () => void;
  onOpenRecordingsArchive?: () => void;
  onOpenGoogleMeetPreview?: (view: 'sidepanel' | 'mainstage' | 'zpd_learning' | 'exam') => void;
  onOpenPublicLiveWatch?: () => void;
}

interface ZpdAiMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
}

let sharedComputeEngine: ComputeEngine | null = null;
function getComputeEngine(): ComputeEngine {
  if (!sharedComputeEngine) {
    sharedComputeEngine = new ComputeEngine();
  }
  return sharedComputeEngine;
}

function normalizeUserMathInput(raw: string): string {
  return raw
    .trim()
    .replace(/^[yY]\s*=\s*/, '')
    .replace(/×/g, '*')
    .replace(/·/g, '*')
    .replace(/−/g, '-')
    .replace(/²/g, '^2');
}

function verifyAlgebraicAnswer(
  userRaw: string,
  expectedCanonical: string
): { valid: boolean; simplified: string; messageVi: string; messageEn: string } {
  const cleaned = normalizeUserMathInput(userRaw);
  if (!cleaned) {
    return {
      valid: false,
      simplified: '',
      messageVi: 'Vui lòng nhập biểu thức toán học để kiểm chứng.',
      messageEn: 'Please enter a mathematical expression to verify.',
    };
  }
  try {
    const ce = getComputeEngine();
    const userExpr = ce.parse(cleaned);
    const expectedExpr = ce.parse(expectedCanonical);
    const diffSimplified = ce.box(['Subtract', userExpr, expectedExpr]).simplify();
    const isZero =
      diffSimplified.isSame(ce.box(0)) ||
      (typeof diffSimplified.N().valueOf() === 'number' &&
        Math.abs(Number(diffSimplified.N().valueOf())) < 1e-6);
    const exactMatch = Boolean(userExpr.isEqual(expectedExpr)) || isZero;
    const simpLatex = userExpr.simplify().latex || cleaned;

    return exactMatch
      ? {
          valid: true,
          simplified: simpLatex,
          messageVi:
            'Chính xác! ComputeEngine xác nhận biểu thức tương đương đại số với đáp án chuẩn.',
          messageEn:
            'Correct! ComputeEngine verified algebraic equivalence with the target expression.',
        }
      : {
          valid: false,
          simplified: simpLatex,
          messageVi: `Chưa khớp về đại số (biểu thức rút gọn: ${simpLatex}). Hãy mở thêm 1 nấc Trợ lực ZPD hoặc thử nháp lại nhé!`,
          messageEn: `Not algebraically equivalent yet (simplified: ${simpLatex}). Try unlocking the next ZPD scaffold!`,
        };
  } catch {
    return {
      valid: false,
      simplified: cleaned,
      messageVi:
        'Không thể phân tích cú pháp biểu thức. Hãy thử viết dạng chuẩn như 2x - 1 hoặc -1.',
      messageEn: 'Could not parse expression. Try standard notation such as 2x - 1 or -1.',
    };
  }
}

function InteractiveBoardMafs({
  kind,
  height = 190,
  interactive = true,
  slopeParam,
  interceptParam,
  tangentX,
  onTangentXChange,
}: {
  kind: ZpdBoardConfig['graphKind'] | 'bridge';
  height?: number;
  interactive?: boolean;
  slopeParam: number;
  interceptParam: number;
  tangentX: number;
  onTangentXChange?: (nextX: number) => void;
}) {
  const dragPoint = useMovablePoint([tangentX, tangentX * tangentX], {
    constrain: ([x]) => {
      const clampedX = Math.max(-2.5, Math.min(2.5, Math.round(x * 2) / 2));
      return [clampedX, clampedX * clampedX];
    },
  });

  // Sync external remote tangentX updates into dragPoint without triggering loop
  const lastRemoteXRef = useRef<number>(tangentX);
  useEffect(() => {
    if (tangentX !== lastRemoteXRef.current) {
      lastRemoteXRef.current = tangentX;
      if (dragPoint.x !== tangentX) {
        dragPoint.setPoint([tangentX, tangentX * tangentX]);
      }
    }
  }, [tangentX, dragPoint]);

  // Emit local drag changes upward only when user moves dragPoint
  useEffect(() => {
    if (
      interactive &&
      (kind === 'tangent' || kind === 'bridge') &&
      onTangentXChange &&
      dragPoint.x !== lastRemoteXRef.current
    ) {
      lastRemoteXRef.current = dragPoint.x;
      onTangentXChange(dragPoint.x);
    }
  }, [dragPoint.x, interactive, kind, onTangentXChange]);

  const activeX = interactive && (kind === 'tangent' || kind === 'bridge') ? dragPoint.x : tangentX;
  const activeY = activeX * activeX;
  const derivAtX = 2 * activeX;

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
      <Mafs
        height={height}
        viewBox={{ x: [-4, 4], y: [-3, 6] }}
        pan={interactive}
        zoom={false}
      >
        <Coordinates.Cartesian subdivisions={2} />

        {kind === 'proportional' && (
          <>
            <Plot.OfX y={(x) => slopeParam * x} color="#0F2D52" weight={2.5} />
            <Point x={0} y={0} color="#0F2D52" />
            <Point x={2} y={slopeParam * 2} color="#C8102E" />
            <Line.Segment point1={[0, 0]} point2={[2, 0]} style="dashed" color="#64748B" />
            <Line.Segment
              point1={[2, 0]}
              point2={[2, slopeParam * 2]}
              style="dashed"
              color="#C8102E"
            />
          </>
        )}

        {kind === 'linear' && (
          <>
            <Plot.OfX y={(x) => slopeParam * x + interceptParam} color="#0F2D52" weight={2.5} />
            <Point x={1} y={slopeParam * 1 + interceptParam} color="#059669" />
            <Point x={3} y={slopeParam * 3 + interceptParam} color="#C8102E" />
            <Line.Segment
              point1={[1, slopeParam * 1 + interceptParam]}
              point2={[3, slopeParam * 1 + interceptParam]}
              style="dashed"
              color="#64748B"
            />
            <Line.Segment
              point1={[3, slopeParam * 1 + interceptParam]}
              point2={[3, slopeParam * 3 + interceptParam]}
              style="dashed"
              color="#C8102E"
            />
          </>
        )}

        {kind === 'parabola' && (
          <>
            <Plot.OfX y={(x) => x * x} color="#0F2D52" weight={2.5} />
            <Plot.OfX y={(x) => 2 * x + interceptParam} color="#C8102E" weight={2} />
            <Point x={1} y={1} color="#059669" />
          </>
        )}

        {(kind === 'tangent' || kind === 'bridge') && (
          <>
            <Plot.OfX y={(x) => x * x} color="#0F2D52" weight={2.5} />
            <Plot.OfX
              y={(x) => derivAtX * (x - activeX) + activeY}
              color="#C8102E"
              weight={2.2}
            />
            {kind === 'bridge' && (
              <Plot.OfX y={(x) => derivAtX * x} color="#059669" style="dashed" weight={1.6} />
            )}
            {interactive ? dragPoint.element : <Point x={activeX} y={activeY} color="#C8102E" />}
          </>
        )}
      </Mafs>
    </div>
  );
}

const ZPD_STATE_META: Record<StudentZpdState, { vi: string; en: string; cls: string }> = {
  independent: {
    vi: 'Trạm Thử thách (Tự chủ)',
    en: 'Challenge Station (Independent)',
    cls: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  in_zpd: {
    vi: 'Trạm Chinh phục (Vùng ZPD)',
    en: 'Conquest Station (In ZPD)',
    cls: 'text-amber-900 bg-amber-50 border-amber-200',
  },
  stuck: {
    vi: 'Trạm Khởi động (Đường băng)',
    en: 'Warm-up Runway (Support)',
    cls: 'text-[#C8102E] bg-red-50 border-red-200',
  },
};

const EMPTY_WHITEBOARD: BoardWhiteboardData = { strokes: [], notes: [] };

export function ZpdMultiBoardClassroom({
  lang = 'vi',
  initialRoomId,
  initialRole,
  embeddedInGoogleMeet = false,
  meetZenMode = false,
  initialMeetRoomCode,
  quickJoinBanner,
  onDismissQuickJoinBanner,
  onBackToHome = () => {},
  onOpenScheduleHub,
  onOpenLibrary,
  onOpenRecordingsArchive,
  onOpenGoogleMeetPreview,
  onOpenPublicLiveWatch,
}: ZpdMultiBoardClassroomProps) {
  // Ergonomic Universal Zoom, Per-Board Individual Zoom, Full-Stage Expand & Teacher Calm Focus Mode
  const [stageZoom, setStageZoom] = useState<number>(100);
  const [boardZooms, setBoardZooms] = useState<Record<string, number>>({});
  const [expandedStage, setExpandedStage] = useState<boolean>(false);
  const [teacherFocusMode, setTeacherFocusMode] = useState<boolean>(false);
  const [showMoetCalculator, setShowMoetCalculator] = useState<boolean>(false);
  const [calcTargetBoardId, setCalcTargetBoardId] = useState<string | null>(null);
  const [calcRestoreSignal, setCalcRestoreSignal] = useState<number>(0);
  const [showWhipStudio, setShowWhipStudio] = useState<boolean>(false);
  const [governanceConfig, setGovernanceConfig] = useState<PlatformGovernanceConfig>(
    createInitialPlatformGovernanceConfig
  );
  const [socialSharePayload, setSocialSharePayload] = useState<SocialSharePayload | null>(null);

  useEffect(() => {
    void fetchPlatformGovernanceConfig()
      .then((cfg) => setGovernanceConfig(cfg))
      .catch(() => {});
  }, []);

  const handleOpenCalculatorFromBoard = useCallback((boardId: string) => {
    setCalcTargetBoardId(boardId);
    setShowMoetCalculator(true);
    setCalcRestoreSignal((n) => n + 1);
  }, []);
  const [activityLog, setActivityLog] = useState<ClassroomActivityLogEntry[]>([]);
  const appendActivityLog = useCallback(
    (entry: Omit<ClassroomActivityLogEntry, 'id' | 'timestampIso' | 'timeLabel'>) => {
      const now = new Date();
      const next: ClassroomActivityLogEntry = {
        ...entry,
        id: `log-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
        timestampIso: now.toISOString(),
        timeLabel: now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' }),
      };
      setActivityLog((prev) => [next, ...prev].slice(0, 80));
    },
    []
  );
  const [roleView, setRoleView] = useState<ClassroomRole>(initialRole || 'teacher');

  // Real-time room & shared authoritative state
  const resolvedInitRoom = initialRoomId?.trim() || 'tks-zpd-room-1';
  const [roomId, setRoomId] = useState<string>(resolvedInitRoom);
  const [roomInput, setRoomInput] = useState<string>(resolvedInitRoom);
  const [sharedState, setSharedState] = useState<SharedClassroomState>(() =>
    createDefaultSharedClassroomState(resolvedInitRoom)
  );
  const boards = useMemo<ZpdBoardConfig[]>(
    () => getEffectiveBoards(INITIAL_ZPD_BOARDS, sharedState.boardMetaOverrides),
    [sharedState.boardMetaOverrides]
  );

  // Dynamic Custom Board Clustering local UX state (selection, undo stack, AI suggestion)
  const [selectedClusterBoards, setSelectedClusterBoards] = useState<BaseBoardId[]>([]);
  const [clusterUndoStack, setClusterUndoStack] = useState<BoardCluster[][]>([]);
  const [aiClusterSuggestion, setAiClusterSuggestion] = useState<AiClusterSuggestion | null>(null);
  const [aiClusterLoading, setAiClusterLoading] = useState<boolean>(false);
  const [studentClusterProblemBoardId, setStudentClusterProblemBoardId] =
    useState<BaseBoardId | null>(null);

  const [wsStatus, setWsStatus] = useState<RealtimeConnectionStatus>('connecting');
  const [wsLatencyMs, setWsLatencyMs] = useState<number | null>(null);
  const [peers, setPeers] = useState<ClassroomPeer[]>([]);
  const [selfPeerId, setSelfPeerId] = useState<string | null>(null);
  const [incomingSignal, setIncomingSignal] = useState<IncomingWebRtcSignal | null>(null);
  const [mediaActive, setMediaActive] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [cloudBusy, setCloudBusy] = useState<'idle' | 'saving' | 'loading'>('idle');
  const clientRef = useRef<ZpdRealtimeClient | null>(null);
  const [calcMirrorState, setCalcMirrorState] = useState<CalcMirrorKeystroke | null>(null);
  const [showZpdHandbook, setShowZpdHandbook] = useState<boolean>(false);
  const [upgradeProposalCtx, setUpgradeProposalCtx] = useState<string | null>(null);

  // Teacher Incoming Student Notification + Board Popup Modal state
  const [popupQuestionId, setPopupQuestionId] = useState<string | null>(null);
  const [popupFeedbackDraft, setPopupFeedbackDraft] = useState<string>('');
  const [toastQuestion, setToastQuestion] = useState<MediaQuestionItem | null>(null);
  const seenQuestionIdsRef = useRef<Set<string>>(new Set());

  // =========================================================================
  // 4-ROLE PERSONALIZATION STATE: Teacher Layout, Student Focus/Zoom,
  // Private Principal Whispers & Principal Live Drop-In Observation
  // =========================================================================
  const teacherLayoutKey = useMemo(
    () => (auth.currentUser?.email || 'default-teacher').trim().toLowerCase(),
    []
  );
  const [teacherLayout, setTeacherLayout] = useState<TeacherWorkspaceLayout>(() => {
    try {
      const raw = localStorage.getItem('tks_teacher_layout_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<TeacherWorkspaceLayout>;
        return {
          ...DEFAULT_TEACHER_WORKSPACE_LAYOUT,
          ...parsed,
          componentZooms: {
            ...DEFAULT_TEACHER_WORKSPACE_LAYOUT.componentZooms,
            ...(parsed.componentZooms || {}),
          },
        };
      }
    } catch {
      // Ignore storage failure
    }
    return { ...DEFAULT_TEACHER_WORKSPACE_LAYOUT };
  });
  const [showLayoutManager, setShowLayoutManager] = useState<boolean>(false);
  const [layoutSaving, setLayoutSaving] = useState<boolean>(false);
  const [layoutNotice, setLayoutNotice] = useState<string | null>(null);

  const [studentFocusMode, setStudentFocusMode] = useState<boolean>(Boolean(meetZenMode));
  // 3-Tier ZPD Progressive Disclosure: keep Tier-3 governance/analytics collapsed by default so Tier-1 boards sit above the fold
  const [showTier3Security, setShowTier3Security] = useState<boolean>(false);
  const [showTier3Engagement, setShowTier3Engagement] = useState<boolean>(false);
  const [videoDisplayMode, setVideoDisplayMode] = useState<'inline' | 'pip' | 'hidden'>('hidden');
  const [studentComponentZooms, setStudentComponentZooms] = useState<Record<string, number>>({
    problem: 100,
    graph: 100,
    whiteboard: 100,
    scaffold: 100,
    bridge: 100,
  });

  // Clean Stage, Laser Pointer & Hybrid Audio Protocol (Single Active Audio Rule)
  const [laserEnabled, setLaserEnabled] = useState<boolean>(false);
  const [incomingLaserCursor, setIncomingLaserCursor] = useState<TeacherCursorPayload | null>(null);
  const lastLaserEmitRef = useRef<number>(0);
  const [copiedOneTapMeetLink, setCopiedOneTapMeetLink] = useState<boolean>(false);
  const [localAudioModeOverride, setLocalAudioModeOverride] = useState<AudioMode>(
    embeddedInGoogleMeet ? 'google_meet_only' : 'google_meet_only'
  );

  // Private whispers from Principal -> Teacher ONLY
  const [incomingWhispers, setIncomingWhispers] = useState<PrincipalWhisperMessage[]>([]);

  // ZPD v2.0 Live Radar Drawer, Push-to-Talk & Student Autonomy / Anti-Hint-Gaming state
  const [showRadarDrawer, setShowRadarDrawer] = useState<boolean>(false);
  const [serverRadarStudents, setServerRadarStudents] = useState<StudentRadarSnapshotItem[]>([]);
  const [pushToTalkActive, setPushToTalkActive] = useState<boolean>(false);
  const [studentFeel, setStudentFeel] = useState<SelfFeel>(null);
  const [studentProblemStartedAt, setStudentProblemStartedAt] = useState<number>(() => Date.now());
  const [studentNowMs, setStudentNowMs] = useState<number>(() => Date.now());
  const [studentScratchpadEdited, setStudentScratchpadEdited] = useState<boolean>(false);
  const [studentConsecutiveErrors, setStudentConsecutiveErrors] = useState<number>(0);
  const [studentAlgebraVerified, setStudentAlgebraVerified] = useState<boolean>(false);
  const [activeTwinProblem, setActiveTwinProblem] = useState<TwinProblemInstance | null>(null);
  const [twinFeedbackVi, setTwinFeedbackVi] = useState<string | null>(null);
  const [twinFallbackUnlocked, setTwinFallbackUnlocked] = useState<boolean>(false);

  // Sync Meet Zen Mode & force google_meet_only audio when embedded in Meet
  useEffect(() => {
    if (meetZenMode) {
      setStudentFocusMode(true);
    }
    if (embeddedInGoogleMeet) {
      setLocalAudioModeOverride('google_meet_only');
      setVideoDisplayMode('hidden');
    }
  }, [meetZenMode, embeddedInGoogleMeet]);

  // 1-second ticker for Anti-Hint-Gaming 20s initial think-time countdown (only active in student view)
  useEffect(() => {
    if (roleView !== 'student') return;
    const timer = window.setInterval(() => setStudentNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [roleView]);

  const effectiveAudioMode: AudioMode = embeddedInGoogleMeet
    ? 'google_meet_only'
    : sharedState.audioMode || localAudioModeOverride;

  const cleanStageHref = `/#zpd-stage?roomId=${encodeURIComponent(roomId)}`;

  const handleSwitchAudioMode = useCallback(
    (nextMode: AudioMode) => {
      if (embeddedInGoogleMeet && nextMode === 'zpd_cluster_sfu') return;
      setLocalAudioModeOverride(nextMode);
      if (nextMode === 'google_meet_only') {
        setVideoDisplayMode('hidden');
      } else if (videoDisplayMode === 'hidden') {
        setVideoDisplayMode('pip');
      }
      setSharedState((prev) => ({
        ...prev,
        audioMode: nextMode,
        updatedAt: new Date().toISOString(),
      }));
      clientRef.current?.send({
        type: 'audio:mode_switch',
        payload: { audioMode: nextMode, timestampMs: Date.now() },
      });
    },
    [embeddedInGoogleMeet, videoDisplayMode]
  );

  const handleCopyOneTapMeetLink = useCallback(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://toankhaisang.app';
    const joinUrl = `${origin}/#zpd?roomId=${encodeURIComponent(roomId)}`;
    const text = [
      `📐 Vào Lớp Học Toán ZPD (1 chạm): ${joinUrl}`,
      `💡 Hướng dẫn HS dùng iPad/Điện thoại: Giữ Google Meet chạy nền (hoặc PiP) để nghe tiếng Thầy, rồi bấm link này để mở Bảng ZPD tương tác mượt 60fps.`,
    ].join('\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedOneTapMeetLink(true);
      window.setTimeout(() => setCopiedOneTapMeetLink(false), 2200);
    }
  }, [roomId]);

  const emitTeacherCursor = useCallback(
    (blockId: TeacherCursorBlockId, x: number, y: number, isActive: boolean) => {
      if (roleView !== 'teacher') return;
      const now = Date.now();
      if (isActive && now - lastLaserEmitRef.current < 35) return;
      lastLaserEmitRef.current = now;
      const clampedX = Math.max(0, Math.min(1, Math.round(x * 1000) / 1000));
      const clampedY = Math.max(0, Math.min(1, Math.round(y * 1000) / 1000));
      clientRef.current?.send({
        type: 'teacher:cursor',
        payload: {
          blockId,
          x: clampedX,
          y: clampedY,
          isActive,
          timestampMs: now,
        },
      });
    },
    [roleView]
  );

  // Principal Live Drop-In Observation Mode
  const [principalObservingClass, setPrincipalObservingClass] =
    useState<PrincipalClassRadarItem | null>(null);
  const [principalDropInMode, setPrincipalDropInMode] = useState<'silent' | 'active'>('silent');

  // Hydrate Teacher personalized workspace layout from server on mount
  useEffect(() => {
    let active = true;
    void fetch(`/api/workspace/teacher-layout?teacherKey=${encodeURIComponent(teacherLayoutKey)}`)
      .then((r) => r.json())
      .then((data: { layout?: TeacherWorkspaceLayout; isSaved?: boolean }) => {
        if (!active || !data.layout || !data.isSaved) return;
        setTeacherLayout(data.layout);
        setShowDistributionPanel(Boolean(data.layout.showDistributionMatrix));
        setAiOpen(Boolean(data.layout.showAiSidebar));
        try {
          localStorage.setItem('tks_teacher_layout_v1', JSON.stringify(data.layout));
        } catch {
          // Ignore
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [teacherLayoutKey]);

  // Sync external launch roomId/role when jumping from ClassScheduleHub or Admin
  useEffect(() => {
    if (initialRoomId && initialRoomId !== roomId) {
      setRoomId(initialRoomId);
      setRoomInput(initialRoomId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRoomId]);

  useEffect(() => {
    if (initialRole) {
      setRoleView(initialRole);
    }
  }, [initialRole]);

  // Local UI preferences (not forced globally)
  const [showDistributionPanel, setShowDistributionPanel] = useState<boolean>(false);
  const [boardSurfaceModes, setBoardSurfaceModes] = useState<
    Record<string, 'mafs' | 'whiteboard' | 'split' | '3d'>
  >({
    'board-1': 'whiteboard',
    'board-2': 'whiteboard',
    'board-3': 'mafs',
    'board-4': 'mafs',
  });
  const [studentView3DMode, setStudentView3DMode] = useState<'auto' | '3d' | '2d'>('auto');
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([
    'stu-1',
    'stu-3',
    'stu-5',
  ]);

  // Student Desk local input state
  const [activeStudentId, setActiveStudentId] = useState<string>('stu-3');
  const [studentInput, setStudentInput] = useState<string>('');
  const [verificationResult, setVerificationResult] = useState<{
    valid: boolean;
    simplified: string;
    messageVi: string;
    messageEn: string;
  } | null>(null);

  // Connected 24/7 Socratic AI Tutor state (JSON-State-synced)
  const [aiOpen, setAiOpen] = useState(false);
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessages, setAiMessages] = useState<ZpdAiMessage[]>([
    {
      id: 'welcome-zpd',
      role: 'model',
      text:
        lang === 'vi'
          ? 'Xin chào! Gia sư AI ZPD 24/7 đã đồng bộ JSON State với hệ thống Bảng Trắng CAD Thời Gian Thực, Phòng Video Live và Ma trận Phân phối ZPD 3 nhóm. Hãy hỏi cách gỡ bế tắc hoặc kịch bản giảng liên thông xuyên cấp bất cứ lúc nào.'
          : 'Hello! The 24/7 ZPD AI Tutor is live-synced with the real-time CAD whiteboard, live classroom, and 3-tier ZPD distribution matrix via JSON State.',
    },
  ]);

  const {
    students,
    boardTiers,
    boardClusters,
    savedClusterPresets,
    boardMetaOverrides,
    focusedBoardId,
    bridgeActive,
    bridgeScaffoldStep,
    slopeParam,
    interceptParam,
    tangentX,
    zpdDistribution,
    boardWhiteboards,
    liveBroadcast,
    mediaQuestions,
    classRequests,
    parentReports,
  } = sharedState;

  const activeClusters = useMemo(
    () => sanitizeBoardClusters(boardClusters, boards),
    [boardClusters, boards]
  );

  const activeBridge = CROSS_GRADE_BRIDGES[0];
  const activeStudent = useMemo(
    () => students.find((s) => s.id === activeStudentId) || students[0],
    [students, activeStudentId]
  );
  const activeStudentOwnBoard = useMemo(
    () => boards.find((b) => b.id === activeStudent.boardId) || boards[0],
    [boards, activeStudent]
  );

  // Resolve active student's view from Teacher's ZPD-level distribution rules!
  const activeStudentRule: ZpdDistributionRule = zpdDistribution[activeStudent.zpdState];
  const studentShowingBridge =
    activeStudentRule.targetBoardId === 'bridge' ||
    (activeStudent.inBridgeGroup && bridgeActive);

  const studentResolvedBoard: ZpdBoardConfig = useMemo(() => {
    if (
      activeStudentRule.targetBoardId === 'board-1' ||
      activeStudentRule.targetBoardId === 'board-2' ||
      activeStudentRule.targetBoardId === 'board-3' ||
      activeStudentRule.targetBoardId === 'board-4'
    ) {
      return boards.find((b) => b.id === activeStudentRule.targetBoardId) || activeStudentOwnBoard;
    }
    return activeStudentOwnBoard;
  }, [activeStudentRule.targetBoardId, boards, activeStudentOwnBoard]);

  // Check if student's resolved board is currently merged inside a Teacher custom cluster (>=2 boards)
  const studentActiveCluster = useMemo(
    () =>
      activeClusters.find((c) => c.boardIds.includes(studentResolvedBoard.id as BaseBoardId)) ||
      null,
    [activeClusters, studentResolvedBoard.id]
  );
  const studentInMergedCluster = Boolean(
    !studentShowingBridge && studentActiveCluster && studentActiveCluster.boardIds.length >= 2
  );

  useEffect(() => {
    setStudentClusterProblemBoardId(null);
  }, [activeStudent.id, studentActiveCluster?.id, studentActiveCluster?.boardIds.length]);

  const studentDisplayedProblemBoard: ZpdBoardConfig = useMemo(() => {
    if (
      studentInMergedCluster &&
      studentActiveCluster &&
      studentClusterProblemBoardId &&
      studentActiveCluster.boardIds.includes(studentClusterProblemBoardId)
    ) {
      return (
        boards.find((b) => b.id === studentClusterProblemBoardId) || studentResolvedBoard
      );
    }
    return studentResolvedBoard;
  }, [
    studentInMergedCluster,
    studentActiveCluster,
    studentClusterProblemBoardId,
    boards,
    studentResolvedBoard,
  ]);

  const studentResolvedTier: ZpdZone =
    activeStudentRule.forcedTier === 'auto'
      ? boardTiers[studentDisplayedProblemBoard.id] || 'zpd'
      : activeStudentRule.forcedTier;

  const studentEffectiveScaffold = Math.max(
    activeStudent.scaffoldLevel,
    activeStudentRule.minScaffoldLevel
  ) as 0 | 1 | 2 | 3;

  const studentWhiteboardId = studentShowingBridge
    ? 'bridge'
    : studentInMergedCluster && studentActiveCluster
      ? getClusterWhiteboardId(studentActiveCluster)
      : studentResolvedBoard.id;

  const stuckStudents = useMemo(
    () => students.filter((s) => s.zpdState === 'stuck'),
    [students]
  );
  const bridgeMembers = useMemo(
    () => students.filter((s) => s.inBridgeGroup),
    [students]
  );

  const currentDisplayName = useMemo(() => {
    const authName = auth.currentUser?.displayName;
    if (roleView === 'teacher') return authName || 'ThS. Nguyễn Minh Khôi';
    if (roleView === 'student') return activeStudent.name;
    if (roleView === 'parent') return `Phụ huynh của ${activeStudent.name}`;
    return authName || 'Hiệu trưởng / Điều hành TKS';
  }, [roleView, activeStudent.name]);

  // Detect brand-new incoming student questions & alert Teacher with chime + banner
  useEffect(() => {
    if (seenQuestionIdsRef.current.size === 0) {
      mediaQuestions.forEach((q) => seenQuestionIdsRef.current.add(q.id));
      return;
    }
    const newlyArrived = mediaQuestions.find(
      (q) => !seenQuestionIdsRef.current.has(q.id) && q.status !== 'resolved'
    );
    mediaQuestions.forEach((q) => seenQuestionIdsRef.current.add(q.id));
    if (newlyArrived && roleView === 'teacher') {
      playGentleReminderChime('question');
      setToastQuestion(newlyArrived);
    }
  }, [mediaQuestions, roleView]);

  const unreadQuestions = useMemo(
    () => mediaQuestions.filter((q) => q.status !== 'resolved' && !q.readByTeacher),
    [mediaQuestions]
  );

  const pinnedQuestion = useMemo(
    () =>
      liveBroadcast.pinnedQuestionId
        ? mediaQuestions.find((q) => q.id === liveBroadcast.pinnedQuestionId) || null
        : null,
    [liveBroadcast.pinnedQuestionId, mediaQuestions]
  );

  const popupQuestion = useMemo(
    () =>
      popupQuestionId ? mediaQuestions.find((q) => q.id === popupQuestionId) || null : null,
    [popupQuestionId, mediaQuestions]
  );

  const [followTeacher3d, setFollowTeacher3d] = useState<boolean>(true);
  const [audioRoute, setAudioRoute] = useState<ZpdAudioRouteState>({
    target: 'all',
    label: 'Phát cả 4 khối (Tất cả)',
    allowedSpeakerPeerIds: [],
    updatedBy: 'Hệ thống',
    updatedAt: '',
  });
  const [sfuTracks, setSfuTracks] = useState<SfuPublishedTrackEntry[]>([]);
  const [raisedHands, setRaisedHands] = useState<RaisedHandEntry[]>([]);
  const followTeacher3dRef = useRef<boolean>(true);
  const roleViewRef = useRef<ClassroomRole>(roleView);
  useEffect(() => {
    followTeacher3dRef.current = followTeacher3d;
  }, [followTeacher3d]);
  useEffect(() => {
    roleViewRef.current = roleView;
  }, [roleView]);

  // Establish Real-Time WebSocket Connection to Server-Authoritative Room
  useEffect(() => {
    const client = new ZpdRealtimeClient(
      roomId,
      {
        role: roleView,
        displayName: currentDisplayName,
        studentId: roleView === 'student' || roleView === 'parent' ? activeStudent.id : undefined,
        zpdLevel: roleView === 'student' ? activeStudent.zpdState : undefined,
        mediaActive,
        silentObserver:
          roleView === 'parent' ||
          (roleView === 'principal' && principalDropInMode === 'silent'),
      },
      {
        onStatus: setWsStatus,
        onLatency: setWsLatencyMs,
        onEvent: (evt) => {
          setSharedState((prev) => applyServerWsEvent(prev, evt));
        },
        onPeers: (nextPeers, myId) => {
          setPeers(nextPeers);
          if (myId) setSelfPeerId(myId);
        },
        onSignal: (sig) => {
          setIncomingSignal(sig);
        },
        onCalcMirror: (mirrorEvt) => {
          setCalcMirrorState(mirrorEvt);
        },
        onPrincipalWhisper: (whisper) => {
          setIncomingWhispers((prev) => [whisper, ...prev.slice(0, 9)]);
          if (roleView === 'teacher') {
            playGentleReminderChime('question');
          }
        },
        onAudioRoute: (route) => {
          setAudioRoute(route);
          zpdClassroomStore.clusterAudio.set((prev) => ({ ...prev, audioRoute: route }));
        },
        onSfuTracks: (tracks) => {
          setSfuTracks(tracks);
          zpdClassroomStore.liveMedia.set((prev) => ({ ...prev, sfuTracks: tracks }));
        },
        onRaisedHands: (hands) => {
          setRaisedHands(hands);
          zpdClassroomStore.liveMedia.set((prev) => ({ ...prev, raisedHands: hands }));
        },
        onRadarSnapshot: (payload) => {
          setServerRadarStudents(payload.students);
          zpdClassroomStore.radar.set({
            students: payload.students,
            thresholds: payload.thresholds,
            counts: payload.counts,
            updatedAt: payload.updatedAt,
          });
        },
        onTwinAssigned: (payload) => {
          if (payload.studentId === activeStudent.id || roleViewRef.current === 'student') {
            setActiveTwinProblem(payload.problem);
            setTwinFallbackUnlocked(false);
            setTwinFeedbackVi(null);
          }
        },
        onTwinResult: (payload) => {
          if (payload.studentId === activeStudent.id || roleViewRef.current === 'student') {
            setTwinFeedbackVi(payload.feedbackVi);
            if (payload.unlockFallbackTL1) {
              setTwinFallbackUnlocked(true);
            }
          }
        },
        onGeometry3dSync: (geoEvt) => {
          if (roleViewRef.current !== 'teacher' && !followTeacher3dRef.current) {
            return;
          }
          const g = geoEvt.geometry3d;
          if (!g) return;
          setSharedState((prev) => {
            const currentSg = prev.spatialGeometry || DEFAULT_SPATIAL_GEOMETRY_STATE;
            const nextSg: SpatialGeometrySyncState = {
              ...currentSg,
              ...(g.presetId ? { solidKind: g.presetId as SpatialGeometrySyncState['solidKind'] } : {}),
              ...(typeof g.sliceRatio === 'number'
                ? { sectionHeightRatio: Math.max(0.1, Math.min(0.9, g.sliceRatio)) }
                : {}),
              ...(typeof g.showLabels === 'boolean' ? { showVertexLabels: g.showLabels } : {}),
            };
            return {
              ...prev,
              spatialGeometry: nextSg,
              updatedAt: geoEvt.updatedAt || prev.updatedAt,
            };
          });
        },
        onTeacherCursor: (cursor) => {
          setIncomingLaserCursor(cursor.isActive ? cursor : null);
        },
        onAudioModeSwitched: (evt) => {
          setLocalAudioModeOverride(evt.audioMode);
          if (evt.audioMode === 'google_meet_only') {
            setVideoDisplayMode('hidden');
          }
          setSharedState((prev) => ({
            ...prev,
            audioMode: evt.audioMode,
            updatedAt: evt.updatedAt || prev.updatedAt,
          }));
        },
        onStageConfigUpdated: (stageConfig) => {
          setSharedState((prev) => ({
            ...prev,
            stageConfig,
            updatedAt: new Date().toISOString(),
          }));
        },
        onError: (msg) => {
          setSyncNotice({ type: 'err', text: msg });
        },
      }
    );
    clientRef.current = client;
    client.connect();

    return () => {
      client.disconnect();
      clientRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  // Update peer presence identity whenever role or active simulated student changes
  useEffect(() => {
    clientRef.current?.send({
      type: 'presence:identify',
      payload: {
        role: roleView,
        displayName: currentDisplayName,
        studentId: roleView === 'student' || roleView === 'parent' ? activeStudent.id : undefined,
        zpdLevel: roleView === 'student' ? activeStudent.zpdState : undefined,
        mediaActive:
          roleView === 'parent' ||
          (roleView === 'principal' && principalDropInMode === 'silent')
            ? false
            : mediaActive,
        silentObserver:
          roleView === 'parent' ||
          (roleView === 'principal' && principalDropInMode === 'silent'),
      },
    });
  }, [
    roleView,
    currentDisplayName,
    activeStudent.id,
    activeStudent.zpdState,
    mediaActive,
    principalDropInMode,
  ]);

  // Helper: Optimistic + Server-Authoritative Classroom Patch
  const dispatchClassroomPatch = useCallback(
    (
      patch: Partial<
        Pick<
          SharedClassroomState,
          | 'focusedBoardId'
          | 'bridgeActive'
          | 'bridgeScaffoldStep'
          | 'slopeParam'
          | 'interceptParam'
          | 'tangentX'
          | 'boardTiers'
          | 'boardClusters'
          | 'savedClusterPresets'
          | 'boardMetaOverrides'
          | 'students'
          | 'spatialGeometry'
          | 'calculatorGateMode'
          | 'classroomPhase'
          | 'radarThresholds'
          | 'activeTwinByStudent'
          | 'skillMasteryByStudent'
        >
      >
    ) => {
      setSharedState((prev) => ({
        ...prev,
        ...patch,
        updatedAt: new Date().toISOString(),
      }));
      if (patch.calculatorGateMode) {
        zpdClassroomStore.tools.set((prev) => ({
          ...prev,
          calculatorGateMode: patch.calculatorGateMode!,
        }));
      }
      if (patch.classroomPhase) {
        zpdClassroomStore.clusterAudio.set((prev) => ({
          ...prev,
          classroomPhase: patch.classroomPhase!,
        }));
      }
      clientRef.current?.send({
        type: 'classroom:patch',
        payload: patch,
      });
    },
    []
  );

  // =========================================================================
  // DYNAMIC 2 / 3 / 4-BOARD CLUSTER MERGE / SPLIT / PRESET / AI HANDLERS
  // =========================================================================
  const commitClusterChange = useCallback(
    (nextClusters: BoardCluster[], summary: string, recordUndo = true) => {
      if (recordUndo) {
        setClusterUndoStack((prev) => [...prev.slice(-9), activeClusters]);
      }
      const nextFocused =
        focusedBoardId &&
        nextClusters.some(
          (c) => c.id === focusedBoardId || (c.boardIds.length === 1 && c.boardIds[0] === focusedBoardId)
        )
          ? focusedBoardId
          : null;
      dispatchClassroomPatch({
        boardClusters: nextClusters,
        focusedBoardId: nextFocused,
      });
      setSyncNotice({ type: 'ok', text: summary });
      appendActivityLog({
        category: 'teacher_action',
        actorName: currentDisplayName,
        actorRole: 'teacher',
        boardLabel: `${nextClusters.length} CỤM`,
        summary,
      });
    },
    [activeClusters, focusedBoardId, dispatchClassroomPatch, appendActivityLog, currentDisplayName]
  );

  const handleToggleSelectClusterBoard = useCallback((boardId: BaseBoardId) => {
    setSelectedClusterBoards((prev) =>
      prev.includes(boardId) ? prev.filter((id) => id !== boardId) : [...prev, boardId]
    );
  }, []);

  const handleMergeSelectedClusterBoards = useCallback(() => {
    if (selectedClusterBoards.length < 2) return;
    const nextClusters = mergeSelectedBoardsInClusters(activeClusters, selectedClusterBoards, boards);
    const labelCodes = selectedClusterBoards.map((id) => BOARD_SHORT_CODES[id]).join(' + ');
    commitClusterChange(
      nextClusters,
      `Đã gom ${selectedClusterBoards.length} bảng (${labelCodes}) thành 1 cụm chung bảng vẽ CAD & giữ tab đề từng lớp.`
    );
    setSelectedClusterBoards([]);
  }, [selectedClusterBoards, activeClusters, boards, commitClusterChange]);

  const handleApplyClusterGroups = useCallback(
    (groups: BaseBoardId[][], label?: string) => {
      const nextClusters = applyGroupsToClusters(groups, boards);
      commitClusterChange(
        nextClusters,
        `Đã chuyển sơ đồ lớp sang "${label || `${nextClusters.length} cụm bảng`}" (đồng bộ tức thì tới học sinh).`
      );
      setSelectedClusterBoards([]);
    },
    [boards, commitClusterChange]
  );

  const handleResetFourClusters = useCallback(() => {
    const nextClusters = createDefaultFourClusters(boards);
    commitClusterChange(
      nextClusters,
      'Đã tách toàn bộ về 4 bảng độc lập (giữ nguyên toàn bộ nét vẽ cũ trên từng bảng).'
    );
    setSelectedClusterBoards([]);
  }, [boards, commitClusterChange]);

  const handleUndoClusterChange = useCallback(() => {
    if (clusterUndoStack.length === 0) return;
    const prevSnapshot = clusterUndoStack[clusterUndoStack.length - 1];
    setClusterUndoStack((prev) => prev.slice(0, -1));
    commitClusterChange(
      sanitizeBoardClusters(prevSnapshot, boards),
      'Đã hoàn tác về sơ đồ gom/tách bảng trước đó.',
      false
    );
  }, [clusterUndoStack, boards, commitClusterChange]);

  const handleSplitSingleBoard = useCallback(
    (boardId: BaseBoardId) => {
      const nextClusters = splitSingleBoardFromCluster(activeClusters, boardId, boards);
      commitClusterChange(
        nextClusters,
        `Đã tách riêng ${BOARD_SHORT_CODES[boardId]} ra bảng độc lập (khôi phục nguyên vẹn nét vẽ gốc của ${BOARD_SHORT_CODES[boardId]}).`
      );
    },
    [activeClusters, boards, commitClusterChange]
  );

  const handleSplitEntireCluster = useCallback(
    (clusterId: BoardClusterId) => {
      const target = activeClusters.find((c) => c.id === clusterId);
      const nextClusters = splitEntireCluster(activeClusters, clusterId, boards);
      commitClusterChange(
        nextClusters,
        `Đã tách toàn bộ "${target?.name || clusterId}" về các bảng độc lập.`
      );
    },
    [activeClusters, boards, commitClusterChange]
  );

  const handleSwitchClusterProblemTab = useCallback(
    (clusterId: BoardClusterId, problemBoardId: BaseBoardId) => {
      const nextClusters = activeClusters.map((c) =>
        c.id === clusterId ? { ...c, activeProblemBoardId: problemBoardId } : c
      );
      dispatchClassroomPatch({ boardClusters: nextClusters });
    },
    [activeClusters, dispatchClassroomPatch]
  );

  const handleSaveClusterPreset = useCallback(
    (name: string, description?: string) => {
      const newPreset: SavedClusterPreset = {
        id: `custom-${Date.now()}`,
        name: name.trim().slice(0, 60),
        description: description?.trim().slice(0, 120) || undefined,
        groups: clustersToGroups(activeClusters),
        createdAt: new Date().toISOString(),
      };
      const nextPresets = [...savedClusterPresets.slice(0, 15), newPreset];
      dispatchClassroomPatch({ savedClusterPresets: nextPresets });
      setSyncNotice({
        type: 'ok',
        text: `Đã lưu sơ đồ mẫu "${newPreset.name}" vào thư viện phòng học.`,
      });
    },
    [activeClusters, savedClusterPresets, dispatchClassroomPatch]
  );

  const handleDeleteClusterPreset = useCallback(
    (presetId: string) => {
      const nextPresets = savedClusterPresets.filter((p) => p.id !== presetId);
      if (nextPresets.length === 0) return;
      dispatchClassroomPatch({ savedClusterPresets: nextPresets });
    },
    [savedClusterPresets, dispatchClassroomPatch]
  );

  const handleSaveBoardMetaOverrides = useCallback(
    (overrides: Record<string, BoardMetaOverride>) => {
      const nextEffectiveBoards = getEffectiveBoards(INITIAL_ZPD_BOARDS, overrides);
      const refreshedClusters = activeClusters.map((c) =>
        c.boardIds.length === 1
          ? {
              ...c,
              name: `${nextEffectiveBoards.find((b) => b.id === c.boardIds[0])?.boardNumber || c.boardIds[0]} · ${nextEffectiveBoards.find((b) => b.id === c.boardIds[0])?.gradeLabel || ''}`,
            }
          : c
      );
      dispatchClassroomPatch({
        boardMetaOverrides: overrides,
        boardClusters: refreshedClusters,
      });
      setSyncNotice({
        type: 'ok',
        text: 'Đã cập nhật khối lớp & chủ đề cho 4 bảng và đồng bộ tới toàn bộ phòng học.',
      });
    },
    [activeClusters, dispatchClassroomPatch]
  );

  const handleRequestAiClusterSuggestion = useCallback(async () => {
    setAiClusterLoading(true);
    try {
      const resp = await fetch('/api/zpd/suggest-clusters', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomId,
          boards: boards.map((b) => ({
            id: b.id,
            boardNumber: b.boardNumber,
            gradeLabel: b.gradeLabel,
            topicVi: b.topicVi,
          })),
          students: students.map((s) => ({
            id: s.id,
            name: s.name,
            grade: s.grade,
            boardId: s.boardId,
            zpdState: s.zpdState,
            stuckReasonVi: s.stuckReasonVi,
          })),
          pendingQuestions: mediaQuestions
            .filter((q) => q.status !== 'resolved')
            .map((q) => ({
              id: q.id,
              studentName: q.studentName,
              grade: q.grade,
              boardId: q.boardId,
              text: q.text,
            })),
        }),
      });
      if (!resp.ok) throw new Error('API error');
      const data = (await resp.json()) as { suggestion?: AiClusterSuggestion };
      if (data.suggestion) {
        setAiClusterSuggestion(data.suggestion);
      } else {
        setAiClusterSuggestion(computeLocalZpdClusterSuggestion(boards, students, mediaQuestions));
      }
    } catch {
      setAiClusterSuggestion(computeLocalZpdClusterSuggestion(boards, students, mediaQuestions));
    } finally {
      setAiClusterLoading(false);
    }
  }, [roomId, boards, students, mediaQuestions]);

  // Teacher Distribution Handlers
  const handleUpdateDistributionRule = useCallback(
    (zpdLevel: StudentZpdState, patch: Partial<ZpdDistributionRule>) => {
      setSharedState((prev) => {
        const nextRule = { ...prev.zpdDistribution[zpdLevel], ...patch };
        return {
          ...prev,
          bridgeActive: nextRule.targetBoardId === 'bridge' ? true : prev.bridgeActive,
          zpdDistribution: {
            ...prev.zpdDistribution,
            [zpdLevel]: nextRule,
          },
          updatedAt: new Date().toISOString(),
        };
      });
      clientRef.current?.send({
        type: 'distribution:update',
        payload: { zpdLevel, patch },
      });
    },
    []
  );

  const handleReplaceAllDistribution = useCallback(
    (nextMap: ZpdDistributionMap, nextBridgeActive?: boolean) => {
      setSharedState((prev) => ({
        ...prev,
        zpdDistribution: nextMap,
        bridgeActive:
          typeof nextBridgeActive === 'boolean' ? nextBridgeActive : prev.bridgeActive,
        updatedAt: new Date().toISOString(),
      }));
      clientRef.current?.send({
        type: 'distribution:replace_all',
        payload: { zpdDistribution: nextMap, bridgeActive: nextBridgeActive },
      });
    },
    []
  );

  const handleQuickDistributeBoardToZpd = useCallback(
    (boardId: DistributionTargetBoardId, boardLabel: string, zpdLevel: StudentZpdState) => {
      handleUpdateDistributionRule(zpdLevel, {
        targetBoardId: boardId,
        syncMode: 'follow-teacher',
        broadcastNote: `Giáo viên vừa đồng bộ góc nhìn ${boardLabel} tới toàn bộ nhóm ${ZPD_STATE_META[zpdLevel].vi}.`,
      });
      setSyncNotice({
        type: 'ok',
        text: `Đã phân phối góc nhìn ${boardLabel} theo thời gian thực tới nhóm ${ZPD_STATE_META[zpdLevel].vi}.`,
      });
    },
    [handleUpdateDistributionRule]
  );

  // Real-time Whiteboard Stroke, Note & Multi-page CAD Board Handlers
  const handleAddWhiteboardStroke = useCallback(
    (boardId: string, stroke: WhiteboardStroke) => {
      setSharedState((prev) => {
        const cur = prev.boardWhiteboards[boardId] || EMPTY_WHITEBOARD;
        if (cur.strokes.some((s) => s.id === stroke.id)) return prev;
        const nextPages =
          Array.isArray(cur.pages) && cur.pages.length > 0
            ? cur.pages.map((pg, idx) =>
                idx === Math.max(0, Math.min(cur.pages!.length - 1, cur.activePageIndex ?? 0))
                  ? { ...pg, strokes: [...pg.strokes.slice(-149), stroke] }
                  : pg
              )
            : cur.pages;
        return {
          ...prev,
          boardWhiteboards: {
            ...prev.boardWhiteboards,
            [boardId]: {
              ...cur,
              strokes: [...cur.strokes.slice(-149), stroke],
              pages: nextPages,
            },
          },
        };
      });
      clientRef.current?.send({
        type: 'whiteboard:add_stroke',
        payload: { boardId, stroke },
      });
    },
    []
  );

  // 40ms Batched Stroke Handler (ZPD v2.0 — reduces WS packets & isolates board slice)
  const handleAddWhiteboardStrokeBatch = useCallback(
    (boardId: string, strokes: WhiteboardStroke[]) => {
      if (!strokes.length) return;
      setSharedState((prev) => {
        const cur = prev.boardWhiteboards[boardId] || EMPTY_WHITEBOARD;
        const existingIds = new Set(cur.strokes.map((s) => s.id));
        const fresh = strokes.filter((s) => !existingIds.has(s.id));
        if (fresh.length === 0) return prev;
        const mergedStrokes = [...cur.strokes, ...fresh].slice(-150);
        const nextPages =
          Array.isArray(cur.pages) && cur.pages.length > 0
            ? cur.pages.map((pg, idx) =>
                idx === Math.max(0, Math.min(cur.pages!.length - 1, cur.activePageIndex ?? 0))
                  ? { ...pg, strokes: [...pg.strokes, ...fresh].slice(-150) }
                  : pg
              )
            : cur.pages;
        const nextBoard: BoardWhiteboardData = {
          ...cur,
          strokes: mergedStrokes,
          pages: nextPages,
        };
        zpdClassroomStore.syncWhiteboardBoard(boardId, nextBoard);
        return {
          ...prev,
          boardWhiteboards: {
            ...prev.boardWhiteboards,
            [boardId]: nextBoard,
          },
        };
      });
      clientRef.current?.send({
        type: 'whiteboard:add_stroke_batch',
        payload: { boardId, strokes },
      });
    },
    []
  );

  const handleAddWhiteboardNote = useCallback((boardId: string, note: WhiteboardNote) => {
    setSharedState((prev) => {
      const cur = prev.boardWhiteboards[boardId] || EMPTY_WHITEBOARD;
      if (cur.notes.some((n) => n.id === note.id)) return prev;
      const nextPages =
        Array.isArray(cur.pages) && cur.pages.length > 0
          ? cur.pages.map((pg, idx) =>
              idx === Math.max(0, Math.min(cur.pages!.length - 1, cur.activePageIndex ?? 0))
                ? { ...pg, notes: [...pg.notes.slice(-29), note] }
                : pg
            )
          : cur.pages;
      return {
        ...prev,
        boardWhiteboards: {
          ...prev.boardWhiteboards,
          [boardId]: {
            ...cur,
            notes: [...cur.notes.slice(-29), note],
            pages: nextPages,
          },
        },
      };
    });
    clientRef.current?.send({
      type: 'whiteboard:add_note',
      payload: { boardId, note },
    });
  }, []);

  const handleReplaceWhiteboard = useCallback((boardId: string, nextBoard: BoardWhiteboardData) => {
    setSharedState((prev) => ({
      ...prev,
      boardWhiteboards: {
        ...prev.boardWhiteboards,
        [boardId]: nextBoard,
      },
      updatedAt: new Date().toISOString(),
    }));
    clientRef.current?.send({
      type: 'whiteboard:replace_board',
      payload: { boardId, board: nextBoard },
    });
  }, []);

  const handleExport3DToWhiteboard = useCallback(
    (
      boardId: string,
      payload: { strokes: WhiteboardStroke[]; notes: WhiteboardNote[]; summary: string }
    ) => {
      const currentWb = sharedState.boardWhiteboards[boardId] || EMPTY_WHITEBOARD;
      const pages =
        Array.isArray(currentWb.pages) && currentWb.pages.length > 0
          ? [...currentWb.pages]
          : [
              {
                id: 'pg-1',
                title: 'Trang 1 · Bảng chính',
                gridStyle: currentWb.gridStyle || 'dots',
                strokes: currentWb.strokes || [],
                notes: currentWb.notes || [],
                mindmapNodes: currentWb.mindmapNodes || [],
              },
            ];
      const activeIdx = Math.max(0, Math.min(pages.length - 1, currentWb.activePageIndex ?? 0));
      const curPage = pages[activeIdx];
      const updatedPage = {
        ...curPage,
        strokes: [...curPage.strokes, ...payload.strokes],
        notes: [...curPage.notes, ...payload.notes],
      };
      pages[activeIdx] = updatedPage;

      const nextBoard: BoardWhiteboardData = {
        ...currentWb,
        strokes: updatedPage.strokes,
        notes: updatedPage.notes,
        activePageIndex: activeIdx,
        pages,
      };
      handleReplaceWhiteboard(boardId, nextBoard);
      setBoardSurfaceModes((prev) => ({ ...prev, [boardId]: 'whiteboard' }));
      appendActivityLog({
        category: 'teacher_action',
        actorName: currentDisplayName,
        actorRole: 'teacher',
        boardLabel: boardId.toUpperCase(),
        summary: `Chiếu hình 3D nét liền/nét đứt lên Bảng trắng 2D: ${payload.summary}`,
      });
    },
    [appendActivityLog, currentDisplayName, handleReplaceWhiteboard, sharedState.boardWhiteboards]
  );

  const handleUndoWhiteboard = useCallback((boardId: string) => {
    clientRef.current?.send({
      type: 'whiteboard:undo',
      payload: { boardId },
    });
  }, []);

  const handleClearWhiteboard = useCallback((boardId: string) => {
    clientRef.current?.send({
      type: 'whiteboard:clear',
      payload: { boardId },
    });
  }, []);

  // Live Meet Broadcast, WebRTC Signaling, Multimodal Questions, Enrollment & Parent Report Handlers
  const handleUpdateBroadcast = useCallback((patch: Partial<TeacherLiveBroadcastState>) => {
    setSharedState((prev) => ({
      ...prev,
      liveBroadcast: { ...prev.liveBroadcast, ...patch },
      updatedAt: new Date().toISOString(),
    }));
    clientRef.current?.send({ type: 'broadcast:update', payload: patch });
  }, []);

  const handleSendWebRtcSignal = useCallback((payload: WebRtcSignalPayload) => {
    clientRef.current?.send({ type: 'webrtc:signal', payload });
  }, []);

  const handleSubmitMediaQuestion = useCallback(
    (q: Omit<MediaQuestionItem, 'status' | 'createdAt'>) => {
      const fullItem: MediaQuestionItem = {
        ...q,
        status: 'pending',
        readByTeacher: false,
        createdAt: new Date().toISOString(),
      };
      setSharedState((prev) => ({
        ...prev,
        mediaQuestions: [fullItem, ...prev.mediaQuestions.slice(0, 39)],
      }));
      clientRef.current?.send({ type: 'question:submit', payload: { question: q } });
    },
    []
  );

  const handleRouteMediaQuestion = useCallback(
    (questionId: string, mode: 'private' | 'class' | 'bridge') => {
      clientRef.current?.send({ type: 'question:route', payload: { questionId, mode } });
      if (mode === 'bridge') {
        setSyncNotice({
          type: 'ok',
          text: 'Đã đưa câu hỏi của học sinh lên Bảng Liên Thông Xuyên Cấp để giảng chung!',
        });
      }
    },
    []
  );

  const handleResolveMediaQuestion = useCallback((questionId: string, teacherFeedback: string) => {
    clientRef.current?.send({
      type: 'question:resolve',
      payload: { questionId, teacherFeedback },
    });
    setSyncNotice({
      type: 'ok',
      text: 'Đã gửi lời động viên & đánh dấu tháo gỡ thành công — tự động cập nhật Báo cáo Phụ huynh!',
    });
  }, []);

  const handleOpenQuestionPopup = useCallback((question: MediaQuestionItem) => {
    setPopupQuestionId(question.id);
    setPopupFeedbackDraft(
      question.teacherFeedback ||
        `Thầy đã xem câu hỏi của con ${question.studentName} và vẽ hướng dẫn trực tiếp trên bảng lớp. Con làm tốt lắm — tiếp tục phát huy nhé!`
    );
    setToastQuestion((prev) => (prev?.id === question.id ? null : prev));
    // Mark as read on server & locally
    setSharedState((prev) => ({
      ...prev,
      mediaQuestions: prev.mediaQuestions.map((item) =>
        item.id === question.id ? { ...item, readByTeacher: true } : item
      ),
    }));
    clientRef.current?.send({
      type: 'question:mark_read',
      payload: { questionId: question.id },
    });
  }, []);

  const handleUpvoteQuestion = useCallback((questionId: string, studentId: string) => {
    setSharedState((prev) => ({
      ...prev,
      mediaQuestions: prev.mediaQuestions.map((q) => {
        if (q.id !== questionId) return q;
        const cur = Array.isArray(q.upvoterIds) ? q.upvoterIds : [];
        const exists = cur.includes(studentId);
        return {
          ...q,
          upvoterIds: exists ? cur.filter((id) => id !== studentId) : [...cur, studentId],
        };
      }),
    }));
    clientRef.current?.send({
      type: 'question:upvote',
      payload: { questionId, studentId },
    });
  }, []);

  const handleAddPeerHint = useCallback(
    (payload: {
      questionId: string;
      authorId: string;
      authorName: string;
      grade: string;
      text: string;
      anonymous?: boolean;
    }) => {
      clientRef.current?.send({
        type: 'question:peer_hint',
        payload,
      });
    },
    []
  );

  const handleApprovePeerHint = useCallback(
    (questionId: string, hintId: string, approved: boolean) => {
      setSharedState((prev) => ({
        ...prev,
        mediaQuestions: prev.mediaQuestions.map((q) => {
          if (q.id !== questionId) return q;
          return {
            ...q,
            peerHints: (q.peerHints || []).map((h) =>
              h.id === hintId ? { ...h, approved, approvedBy: currentDisplayName } : h
            ),
          };
        }),
      }));
      clientRef.current?.send({
        type: 'question:peer_hint_approve',
        payload: { questionId, hintId, approved },
      });
    },
    [currentDisplayName]
  );

  // Teacher Workspace Layout Presets, Save & Spotlight Sync Handlers
  const setTeacherComponentZoom = useCallback((key: string, nextZoom: number) => {
    setTeacherLayout((prev) => ({
      ...prev,
      componentZooms: { ...prev.componentZooms, [key]: nextZoom },
    }));
  }, []);

  const applyTeacherLayoutPreset = useCallback(
    (preset: TeacherLayoutPresetId) => {
      if (preset === 'focus_single') {
        setTeacherLayout((prev) => ({
          ...prev,
          preset,
          showVideoStage: true,
          showQuestionQueue: true,
          showDistributionMatrix: false,
          showWarmReport: false,
          orderMode: 'boardFirst',
        }));
        setShowDistributionPanel(false);
        if (!focusedBoardId) {
          dispatchClassroomPatch({ focusedBoardId: 'board-2' });
        }
      } else if (preset === 'grid_4_zpd') {
        setTeacherLayout((prev) => ({
          ...prev,
          preset,
          showVideoStage: true,
          showQuestionQueue: true,
          showDistributionMatrix: true,
          showWarmReport: true,
        }));
        setShowDistributionPanel(true);
        dispatchClassroomPatch({ focusedBoardId: null });
      } else {
        setTeacherLayout((prev) => ({
          ...prev,
          preset: 'qa_grading',
          showVideoStage: false,
          showQuestionQueue: true,
          showDistributionMatrix: false,
          showWarmReport: true,
        }));
        setShowDistributionPanel(false);
      }
      setLayoutNotice(
        `Đã chuyển bố cục "${
          preset === 'focus_single'
            ? 'Giảng 1 bảng lớn'
            : preset === 'grid_4_zpd'
              ? 'Song song 4 nhóm ZPD'
              : 'Chấm bài & Hỏi đáp'
        }". Bấm "Lưu cấu hình của tôi" để ghi nhớ cho lần vào lớp sau.`
      );
    },
    [focusedBoardId, dispatchClassroomPatch]
  );

  const handleSaveTeacherLayout = useCallback(async () => {
    setLayoutSaving(true);
    setLayoutNotice(null);
    const payload: TeacherWorkspaceLayout = {
      ...teacherLayout,
      teacherKey: teacherLayoutKey,
      showDistributionMatrix: showDistributionPanel,
      showAiSidebar: aiOpen,
      updatedAt: new Date().toISOString(),
    };
    try {
      localStorage.setItem('tks_teacher_layout_v1', JSON.stringify(payload));
    } catch {
      // Ignore storage failure
    }
    try {
      const resp = await fetch('/api/workspace/teacher-layout', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!resp.ok) throw new Error('Không thể đồng bộ cấu hình lên máy chủ.');
      setTeacherLayout(payload);
      setLayoutNotice('Đã lưu cấu hình giao diện cá nhân — lần sau thầy vào lớp sẽ tự giữ nguyên bố trí này!');
    } catch (err) {
      setLayoutNotice(
        err instanceof Error
          ? `${err.message} (Đã lưu tạm trên trình duyệt).`
          : 'Đã lưu tạm bố cục trên trình duyệt.'
      );
    } finally {
      setLayoutSaving(false);
    }
  }, [teacherLayout, teacherLayoutKey, showDistributionPanel, aiOpen]);

  const handleResetTeacherLayout = useCallback(() => {
    const resetVal: TeacherWorkspaceLayout = {
      ...DEFAULT_TEACHER_WORKSPACE_LAYOUT,
      teacherKey: teacherLayoutKey,
      updatedAt: new Date().toISOString(),
    };
    setTeacherLayout(resetVal);
    setShowDistributionPanel(false);
    dispatchClassroomPatch({ focusedBoardId: null });
    try {
      localStorage.setItem('tks_teacher_layout_v1', JSON.stringify(resetVal));
    } catch {
      // Ignore
    }
    setLayoutNotice('Đã khôi phục bố cục chuẩn mặc định của phòng học.');
  }, [teacherLayoutKey, dispatchClassroomPatch]);

  const handleToggleSpotlight = useCallback(
    (boardId: string, section: SpotlightSectionKey, label: string) => {
      const isSame =
        sharedState.spotlight?.boardId === boardId && sharedState.spotlight?.section === section;
      clientRef.current?.send({
        type: 'workspace:spotlight',
        payload: {
          spotlight: isSame ? null : { boardId, section, label },
        },
      });
      setSyncNotice({
        type: 'ok',
        text: isSame
          ? 'Đã tắt chế độ chiếu tâm điểm cho học sinh.'
          : `Đang chiếu tâm điểm "${label}" tới màn hình học sinh!`,
      });
    },
    [sharedState.spotlight]
  );

  // Principal Drop-In & Private Whisper Handlers
  const handleEnterClassroomAsPrincipal = useCallback(
    (targetRoomId: string, mode: 'silent' | 'active', classItem: PrincipalClassRadarItem) => {
      setPrincipalObservingClass(classItem);
      setPrincipalDropInMode(mode);
      setRoomId(targetRoomId);
      setRoomInput(targetRoomId);
      setSyncNotice({
        type: 'ok',
        text:
          mode === 'silent'
            ? `Đang dự giờ im lặng phòng "${classItem.className}" (${targetRoomId}) — không ảnh hưởng nhịp dạy của thầy và trò.`
            : `Đã tham gia phòng "${classItem.className}" (${targetRoomId}) ở chế độ Hỗ trợ trực tiếp.`,
      });
    },
    []
  );

  const handleSendPrincipalWhisper = useCallback(
    (text: string, targetBoardId?: string) => {
      clientRef.current?.send({
        type: 'principal:whisper',
        payload: {
          fromTitle: 'Hiệu trưởng / Cán bộ Quản lý Dự giờ',
          text,
          targetBoardId,
        },
      });
    },
    []
  );

  const handleSubmitEnrollment = useCallback(
    (request: Omit<ClassEnrollmentRequest, 'id' | 'status' | 'principalNote' | 'createdAt'>) => {
      clientRef.current?.send({ type: 'enrollment:submit', payload: { request } });
      void submitZpdClassRequestToFirestore(request).catch(() => {});
    },
    []
  );

  const handleApproveEnrollment = useCallback(
    (params: {
      requestId: string;
      assignedBoardId: 'board-1' | 'board-2' | 'board-3' | 'board-4';
      principalNote: string;
      addToLiveRoom: boolean;
    }) => {
      clientRef.current?.send({ type: 'enrollment:approve', payload: params });
      setSyncNotice({
        type: 'ok',
        text: params.addToLiveRoom
          ? `Hiệu trưởng đã duyệt và ghép học sinh ngay vào phòng live (${params.assignedBoardId})!`
          : 'Hiệu trưởng đã duyệt hồ sơ đăng ký lớp học.',
      });
    },
    []
  );

  const handleUpdateParentReport = useCallback(
    (params: {
      studentId: string;
      teacherWarmNote: string;
      nextPracticeSuggestion: string;
      boardSnapshotUrl?: string;
      boardSnapshotTitle?: string;
    }) => {
      setSharedState((prev) => {
        const cur = prev.parentReports[params.studentId];
        if (!cur) return prev;
        return {
          ...prev,
          parentReports: {
            ...prev.parentReports,
            [params.studentId]: {
              ...cur,
              teacherWarmNote: params.teacherWarmNote,
              nextPracticeSuggestion: params.nextPracticeSuggestion,
              boardSnapshotUrl: params.boardSnapshotUrl ?? cur.boardSnapshotUrl,
              boardSnapshotTitle: params.boardSnapshotTitle ?? cur.boardSnapshotTitle,
              updatedAt: new Date().toISOString(),
            },
          },
        };
      });
      clientRef.current?.send({ type: 'report:update', payload: params });
    },
    []
  );

  const handleExportBoardSnapshotToReport = useCallback(
    (boardId: string, dataUrl: string, title: string, explicitStudentId?: string) => {
      const targetStudents = explicitStudentId
        ? students.filter((s) => s.id === explicitStudentId)
        : boardId === 'bridge'
          ? students.filter((s) => s.inBridgeGroup || zpdDistribution[s.zpdState]?.targetBoardId === 'bridge')
          : students.filter((s) => s.boardId === boardId);

      const targets = targetStudents.length > 0 ? targetStudents : [activeStudent];
      for (const stu of targets) {
        const existing = parentReports[stu.id];
        handleUpdateParentReport({
          studentId: stu.id,
          teacherWarmNote:
            existing?.teacherWarmNote ||
            `Thầy vừa gửi kèm ảnh chụp bảng giảng "${title}" giúp con ${stu.name} xem lại thật rõ ràng.`,
          nextPracticeSuggestion:
            existing?.nextPracticeSuggestion ||
            'Xem lại ảnh chụp bảng giảng và thử tự vẽ lại hình trên vở.',
          boardSnapshotUrl: dataUrl,
          boardSnapshotTitle: title,
        });
      }
      setSyncNotice({
        type: 'ok',
        text: `Đã đính kèm ảnh chụp "${title}" vào Báo cáo Phụ huynh của ${targets.map((t) => t.name).join(', ')}!`,
      });
    },
    [students, zpdDistribution, activeStudent, parentReports, handleUpdateParentReport]
  );

  // Cloud Firestore Persistence Handlers
  async function handleSaveCloudSnapshot() {
    setCloudBusy('saving');
    setSyncNotice(null);
    try {
      await saveZpdSessionToFirestore({
        state: sharedState,
        summary: `Lưu snapshot phòng ${roomId} (v${sharedState.version}) gồm ma trận phân phối ZPD & nét vẽ 5 bảng`,
      });
      setSyncNotice({
        type: 'ok',
        text: `Đã lưu bản ghi bảng trắng & ma trận phân phối ZPD phòng "${roomId}" lên Cloud Firestore.`,
      });
    } catch (err) {
      setSyncNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể lưu lên Cloud Firestore.',
      });
    } finally {
      setCloudBusy('idle');
    }
  }

  async function handleLoadCloudSnapshot() {
    setCloudBusy('loading');
    setSyncNotice(null);
    try {
      const loaded = await loadZpdSessionFromFirestore(roomId);
      if (!loaded) {
        setSyncNotice({
          type: 'err',
          text: `Chưa có bản lưu Firestore nào cho phòng "${roomId}".`,
        });
        return;
      }
      setSharedState(loaded);
      clientRef.current?.send({
        type: 'session:hydrate',
        payload: { state: loaded },
      });
      setSyncNotice({
        type: 'ok',
        text: `Đã tải bản lưu Firestore của phòng "${roomId}" và đồng bộ tới tất cả thiết bị đang kết nối.`,
      });
    } catch (err) {
      setSyncNotice({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể tải từ Cloud Firestore.',
      });
    } finally {
      setCloudBusy('idle');
    }
  }

  // Build live JSON State connecting the real-time whiteboard, ZPD distribution & Mafs models to 24/7 AI Tutor
  const classroomJsonState = useMemo(() => {
    const targetBoard =
      roleView === 'student'
        ? studentResolvedBoard
        : boards.find((b) => b.id === focusedBoardId) || boards[0];
    const currentTier =
      roleView === 'student' ? studentResolvedTier : boardTiers[targetBoard.id] || 'zpd';
    const currentProblem = targetBoard.tiers[currentTier];

    const whiteboardStrokeCounts: Record<string, number> = {};
    for (const [bId, wb] of Object.entries(boardWhiteboards)) {
      whiteboardStrokeCounts[bId] = wb.strokes.length + wb.notes.length;
    }

    return {
      roomId,
      syncVersion: sharedState.version,
      connectedPeersCount: peers.length,
      mode: roleView,
      bridgeActive,
      bridgeMembersCount: bridgeMembers.length,
      bridgeGrades: Array.from(new Set(bridgeMembers.map((m) => m.grade))),
      zpdDistributionSummary: {
        independent: {
          board: zpdDistribution.independent.targetBoardId,
          tier: zpdDistribution.independent.forcedTier,
          syncMode: zpdDistribution.independent.syncMode,
        },
        in_zpd: {
          board: zpdDistribution.in_zpd.targetBoardId,
          tier: zpdDistribution.in_zpd.forcedTier,
          syncMode: zpdDistribution.in_zpd.syncMode,
        },
        stuck: {
          board: zpdDistribution.stuck.targetBoardId,
          tier: zpdDistribution.stuck.forcedTier,
          syncMode: zpdDistribution.stuck.syncMode,
        },
      },
      whiteboardStrokeCounts,
      activeBoard: {
        id: studentShowingBridge && roleView === 'student' ? 'bridge' : targetBoard.id,
        grade: targetBoard.gradeLabel,
        topic: targetBoard.topicVi,
        zpdTier: currentTier,
        formulaLatex: currentProblem.formulaLatex,
      },
      mafsParams: { slopeParam, interceptParam, tangentX },
      studentContext:
        roleView === 'student'
          ? {
              name: activeStudent.name,
              grade: activeStudent.grade,
              zpdState: activeStudent.zpdState,
              distributedBoard: activeStudentRule.targetBoardId,
              syncMode: activeStudentRule.syncMode,
              scaffoldLevel: studentEffectiveScaffold,
              lastAttempt: studentInput || activeStudent.lastAttempt,
              computeEngineVerified: verificationResult?.valid ?? null,
            }
          : {
              totalStudents: students.length,
              stuckCount: stuckStudents.length,
              stuckSummary: stuckStudents.map((s) => `${s.name} (${s.grade}): ${s.stuckReasonVi}`),
            },
    };
  }, [
    roomId,
    sharedState.version,
    peers.length,
    roleView,
    bridgeActive,
    bridgeMembers,
    zpdDistribution,
    boardWhiteboards,
    boards,
    focusedBoardId,
    studentResolvedBoard,
    studentResolvedTier,
    studentShowingBridge,
    boardTiers,
    slopeParam,
    interceptParam,
    tangentX,
    activeStudent,
    activeStudentRule,
    studentEffectiveScaffold,
    studentInput,
    verificationResult,
    students.length,
    stuckStudents,
  ]);

  function toggleStudentSelect(id: string) {
    setSelectedStudentIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

  function handleSelectAllStuck() {
    setSelectedStudentIds(stuckStudents.map((s) => s.id));
  }

  function handleMergeToBridge() {
    if (selectedStudentIds.length === 0) return;
    const nextStudents = students.map((s) =>
      selectedStudentIds.includes(s.id) ? { ...s, inBridgeGroup: true } : s
    );
    dispatchClassroomPatch({
      students: nextStudents,
      bridgeActive: true,
      bridgeScaffoldStep: 1,
    });
  }

  function handleSplitFromBridge() {
    const nextStudents = students.map((s) =>
      s.inBridgeGroup
        ? {
            ...s,
            inBridgeGroup: false,
            zpdState: (s.zpdState === 'stuck' ? 'in_zpd' : s.zpdState) as StudentZpdState,
            scaffoldLevel: Math.min(3, Math.max(s.scaffoldLevel, bridgeScaffoldStep)) as
              | 0
              | 1
              | 2
              | 3,
          }
        : s
    );
    dispatchClassroomPatch({
      students: nextStudents,
      bridgeActive: false,
    });
    setSelectedStudentIds([]);
  }

  function handleChangeStudentZpdLevel(studentId: string, nextLevel: StudentZpdState) {
    const nextStudents = students.map((s) =>
      s.id === studentId ? { ...s, zpdState: nextLevel } : s
    );
    dispatchClassroomPatch({ students: nextStudents });
  }

  function handlePushScaffoldToStudent(studentId: string) {
    const nextStudents = students.map((s) => {
      if (s.id !== studentId) return s;
      const nextLevel = Math.min(3, s.scaffoldLevel + 1) as 0 | 1 | 2 | 3;
      return {
        ...s,
        scaffoldLevel: nextLevel,
        zpdState: (s.zpdState === 'stuck' && nextLevel >= 2 ? 'in_zpd' : s.zpdState) as StudentZpdState,
      };
    });
    dispatchClassroomPatch({ students: nextStudents });
  }

  function handlePushBridgeScaffold() {
    const nextStep = Math.min(3, bridgeScaffoldStep + 1) as 0 | 1 | 2 | 3;
    const nextStudents = students.map((s) =>
      s.inBridgeGroup
        ? {
            ...s,
            scaffoldLevel: Math.max(s.scaffoldLevel, nextStep) as 0 | 1 | 2 | 3,
            zpdState: (nextStep >= 2 && s.zpdState === 'stuck' ? 'in_zpd' : s.zpdState) as StudentZpdState,
          }
        : s
    );
    dispatchClassroomPatch({
      bridgeScaffoldStep: nextStep,
      students: nextStudents,
    });
  }

  function handleStudentVerify(e: React.FormEvent) {
    e.preventDefault();
    const prob = studentResolvedBoard.tiers[studentResolvedTier];
    const res = verifyAlgebraicAnswer(studentInput, prob.expectedCanonical);
    setVerificationResult(res);
    setStudentScratchpadEdited(true);

    const nextConsecErrors = res.valid ? 0 : studentConsecutiveErrors + 1;
    setStudentConsecutiveErrors(nextConsecErrors);

    if (res.valid) {
      setStudentAlgebraVerified(true);
      zpdClassroomStore.tools.set((prev) => ({ ...prev, algebraStepVerified: true }));
    }

    const nowMs = Date.now();
    clientRef.current?.send({
      type: 'zpd:telemetry',
      payload: {
        studentId: activeStudent.id,
        displayName: activeStudent.name,
        groupId: activeStudent.inBridgeGroup ? 'bridge' : activeStudent.boardId,
        consecutiveErrors: nextConsecErrors,
        scaffoldLevel: studentEffectiveScaffold,
        lastActiveAt: nowMs,
        lastScratchpadEditAt: studentScratchpadEdited ? nowMs : null,
        lastStepPassedAt: res.valid ? nowMs : null,
      },
    });

    // If student solved WITH scaffold (TL >= 1), trigger TL0 Twin Problem verification!
    const needsTwinCheck = res.valid && studentEffectiveScaffold >= 1;
    if (needsTwinCheck) {
      const templateId = pickTwinTemplateForBoard(studentResolvedBoard.id, activeStudent.grade);
      const twinProb = generateTwinProblem(templateId, nowMs);
      setActiveTwinProblem(twinProb);
      setTwinFallbackUnlocked(false);
      setTwinFeedbackVi(null);
      clientRef.current?.send({
        type: 'twin:assign',
        payload: {
          studentId: activeStudent.id,
          sourceTemplateId: templateId,
          boardId: studentResolvedBoard.id,
          seed: nowMs,
        },
      });
    }

    const nextMasteryMap = {
      ...(sharedState.skillMasteryByStudent || {}),
      [activeStudent.id]: res.valid
        ? needsTwinCheck
          ? ('ASSISTED_YELLOW' as const)
          : ('MASTERED_BLUE' as const)
        : (sharedState.skillMasteryByStudent?.[activeStudent.id] || ('LOCKED' as const)),
    };

    const nextStudents = students.map((s) =>
      s.id === activeStudent.id
        ? {
            ...s,
            lastAttempt: studentInput.trim() || s.lastAttempt,
            zpdState: (res.valid
              ? needsTwinCheck
                ? 'in_zpd'
                : 'independent'
              : nextConsecErrors >= 3
                ? 'stuck'
                : 'in_zpd') as StudentZpdState,
            stuckReasonVi: res.valid
              ? needsTwinCheck
                ? 'Đã hiểu với trợ lực — đang xác thực tự chủ bằng bài tương tự (TL0).'
                : 'Đã tự kiểm chứng chính xác ở mức Tự chủ TL0!'
              : res.messageVi,
          }
        : s
    );
    dispatchClassroomPatch({
      students: nextStudents,
      skillMasteryByStudent: nextMasteryMap,
    });
  }

  function handleStudentSubmitTwin(answerLatex: string) {
    if (!activeTwinProblem) return;
    const check = verifyAlgebraicAnswer(answerLatex, activeTwinProblem.expectedCanonical);
    if (check.valid) {
      setTwinFeedbackVi(
        'Xuất sắc! Em đã tự giải bài tương tự không cần trợ lực — Mở khóa Tự chủ Xanh (TL0)!'
      );
      setTwinFallbackUnlocked(false);
      const nextStudents = students.map((s) =>
        s.id === activeStudent.id
          ? {
              ...s,
              scaffoldLevel: 0 as const,
              zpdState: 'independent' as StudentZpdState,
              stuckReasonVi: 'Đã vượt qua bài tương tự TL0 — Đạt mức Tự chủ Xanh!',
            }
          : s
      );
      dispatchClassroomPatch({
        students: nextStudents,
        skillMasteryByStudent: {
          ...(sharedState.skillMasteryByStudent || {}),
          [activeStudent.id]: 'MASTERED_BLUE',
        },
      });
    } else {
      setTwinFeedbackVi(
        'Chưa khớp kết quả ở bài tương tự — hệ thống đã mở Trợ lực 1 để em xem lại bước then chốt nhé.'
      );
      setTwinFallbackUnlocked(true);
    }
    clientRef.current?.send({
      type: 'twin:submit',
      payload: {
        studentId: activeStudent.id,
        problemId: activeTwinProblem.id,
        answerLatex,
        verifiedByComputeEngine: check.valid,
        usedScaffoldLevel: 0,
      },
    });
  }

  function handleStudentSelectFeel(feel: NonNullable<SelfFeel>) {
    setStudentFeel(feel);
    clientRef.current?.send({
      type: 'zpd:telemetry',
      payload: {
        studentId: activeStudent.id,
        displayName: activeStudent.name,
        groupId: activeStudent.inBridgeGroup ? 'bridge' : activeStudent.boardId,
        selfFeel: feel,
        helpRequested: feel === 'OVERLOADED',
        scaffoldLevel: studentEffectiveScaffold,
        lastActiveAt: Date.now(),
      },
    });
    if (feel === 'OVERLOADED') {
      const nextStudents = students.map((s) =>
        s.id === activeStudent.id
          ? {
              ...s,
              zpdState: 'stuck' as StudentZpdState,
              stuckReasonVi: 'Học sinh tự báo "Hơi rối" — ưu tiên Thầy gợi mở ngay.',
            }
          : s
      );
      dispatchClassroomPatch({ students: nextStudents });
    }
  }

  function handleStudentSignalStuck() {
    setStudentFeel('OVERLOADED');
    clientRef.current?.send({
      type: 'zpd:telemetry',
      payload: {
        studentId: activeStudent.id,
        displayName: activeStudent.name,
        groupId: activeStudent.inBridgeGroup ? 'bridge' : activeStudent.boardId,
        selfFeel: 'OVERLOADED',
        helpRequested: true,
        scaffoldLevel: studentEffectiveScaffold,
        lastActiveAt: Date.now(),
      },
    });
    const nextStudents = students.map((s) =>
      s.id === activeStudent.id
        ? {
            ...s,
            zpdState: 'stuck' as StudentZpdState,
            stuckReasonVi:
              'Học sinh vừa bấm Cần Thầy gợi mở — chuyển sang Trạm Khởi động (Đường băng).',
          }
        : s
    );
    dispatchClassroomPatch({ students: nextStudents });
  }

  // ZPD v2.0 Teacher Radar Thresholds, Local Fallback Evaluation & 1-Click Teacher Actions
  const effectiveRadarThresholds: ZpdThresholds =
    sharedState.radarThresholds || DEFAULT_ZPD_THRESHOLDS;

  const effectiveRadarStudents: StudentRadarSnapshotItem[] = useMemo(() => {
    if (serverRadarStudents.length > 0) return serverRadarStudents;
    const now = Date.now();
    return students.map((stu) => {
      const idleSec = stu.zpdState === 'stuck' ? 145 : 18;
      const twinStatus =
        sharedState.skillMasteryByStudent?.[stu.id] === 'MASTERED_BLUE'
          ? ('PASSED' as const)
          : sharedState.skillMasteryByStudent?.[stu.id] === 'ASSISTED_YELLOW'
            ? ('PENDING' as const)
            : ('NONE' as const);
      const selfFeel: SelfFeel =
        stu.zpdState === 'stuck'
          ? 'OVERLOADED'
          : stu.zpdState === 'independent'
            ? 'EASY'
            : 'JUST_RIGHT';
      const evalRes = evaluateStudentRadarStatus(
        {
          studentId: stu.id,
          displayName: stu.name,
          groupId: stu.inBridgeGroup ? 'bridge' : stu.boardId,
          online: true,
          disconnectedSec: 0,
          tabBlurredSec: 0,
          currentProblemId: stu.boardId,
          stepIndex: stu.zpdState === 'independent' ? 3 : stu.zpdState === 'in_zpd' ? 2 : 1,
          totalSteps: 3,
          targetStepDurationSec: 180,
          scaffoldLevel: stu.scaffoldLevel,
          hintsUsedInStep: stu.scaffoldLevel,
          lastHintAt: stu.scaffoldLevel > 0 ? now - 45_000 : null,
          previousHintAt: null,
          lastScratchpadEditAt: now - 30_000,
          lastActiveAt: now - idleSec * 1000,
          stepStartedAt: now - 180_000,
          consecutiveErrors: stu.zpdState === 'stuck' ? 3 : 0,
          selfFeel,
          helpRequested: stu.zpdState === 'stuck',
          twinStatus,
          completionRatioToTarget: stu.zpdState === 'independent' ? 0.65 : null,
          graceUntil: null,
          pairedPeerId: null,
          previousStatus: null,
          lastStepPassedAt: stu.zpdState === 'independent' ? now - 20_000 : null,
        },
        now,
        effectiveRadarThresholds
      );
      return {
        studentId: stu.id,
        displayName: stu.name,
        groupId: stu.inBridgeGroup ? 'bridge' : stu.boardId,
        stepIndex: stu.zpdState === 'independent' ? 3 : stu.zpdState === 'in_zpd' ? 2 : 1,
        totalSteps: 3,
        scaffoldLevel: stu.scaffoldLevel,
        twinStatus,
        consecutiveErrors: stu.zpdState === 'stuck' ? 3 : 0,
        idleSec,
        graceUntil: null,
        pairedPeerId: null,
        selfFeel,
        helpRequested: stu.zpdState === 'stuck',
        evaluation: evalRes,
      };
    });
  }, [serverRadarStudents, students, sharedState.skillMasteryByStudent, effectiveRadarThresholds]);

  const radarRedCount = useMemo(
    () => effectiveRadarStudents.filter((s) => s.evaluation.status === 'RED').length,
    [effectiveRadarStudents]
  );

  const handleRadarTeacherAction = useCallback(
    (action: ZpdTeacherActionPayload) => {
      clientRef.current?.send({
        type: 'zpd:teacher_action',
        payload: action,
      });

      if (action.action === 'UPDATE_THRESHOLDS' && action.thresholds) {
        dispatchClassroomPatch({
          radarThresholds: { ...effectiveRadarThresholds, ...action.thresholds },
        });
        setSyncNotice({ type: 'ok', text: 'Đã cập nhật ngưỡng Radar ZPD realtime.' });
        return;
      }

      if (!action.studentId) return;
      const stu = students.find((s) => s.id === action.studentId);
      const stuName = stu?.name || action.studentId;

      if (action.action === 'PUSH_REMEDIAL') {
        handlePushScaffoldToStudent(action.studentId);
        setSyncNotice({
          type: 'ok',
          text: `Đã mở thêm 1 nấc Trợ lực đường băng cho ${stuName} (ân hạn Radar 60 giây).`,
        });
      } else if (action.action === 'MOVE_GROUP' && action.targetGroupId) {
        const isBridge = action.targetGroupId === 'bridge';
        const nextStudents = students.map((s) =>
          s.id === action.studentId
            ? {
                ...s,
                inBridgeGroup: isBridge,
                boardId: isBridge ? s.boardId : action.targetGroupId!,
              }
            : s
        );
        dispatchClassroomPatch({
          students: nextStudents,
          ...(isBridge ? { bridgeActive: true } : {}),
        });
        setSyncNotice({
          type: 'ok',
          text: `Đã chuyển ${stuName} sang ${isBridge ? 'Trạm Khởi động (Cầu nối)' : action.targetGroupId.toUpperCase()}.`,
        });
      } else if (action.action === 'PAIR_PEER') {
        const templateId = pickTwinTemplateForBoard(stu?.boardId || 'board-2', stu?.grade || 'Lớp 8');
        clientRef.current?.send({
          type: 'twin:assign',
          payload: {
            studentId: action.studentId,
            sourceTemplateId: templateId,
            boardId: stu?.boardId || 'board-2',
            seed: Date.now(),
          },
        });
        setSyncNotice({
          type: 'ok',
          text: `Đã ghép Bạn đồng hành (Micro-MKO) & gửi bài tự kiểm chứng cho ${stuName}.`,
        });
      } else if (action.action === 'MARK_HELPED') {
        const nextStudents = students.map((s) =>
          s.id === action.studentId
            ? {
                ...s,
                zpdState: 'in_zpd' as StudentZpdState,
                stuckReasonVi: 'Thầy đã trực tiếp hỗ trợ gỡ nút thắt.',
              }
            : s
        );
        dispatchClassroomPatch({ students: nextStudents });
        setSyncNotice({ type: 'ok', text: `Đã đánh dấu gỡ xong cho ${stuName} (ân hạn 60s).` });
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [students, effectiveRadarThresholds, dispatchClassroomPatch]
  );

  // Teacher 1-Hand Global Keyboard Shortcuts (Alt+0/1..4/B, Alt+S Spotlight, Hold Space Push-to-Talk)
  useEffect(() => {
    if (roleView !== 'teacher') return;

    function isEditableTarget(target: EventTarget | null): boolean {
      const el = target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable;
    }

    function onKeyDown(e: KeyboardEvent) {
      if (isEditableTarget(e.target)) return;

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        const k = e.key.toLowerCase();
        const routeMap: Record<string, { target: ZpdAudioRouteTarget; label: string }> = {
          '0': { target: 'all', label: 'Phát cả 4 khối (Tất cả)' },
          '1': { target: 'cluster-1', label: 'Kênh âm thanh Cụm 1 (Lớp 5)' },
          '2': { target: 'cluster-2', label: 'Kênh âm thanh Cụm 2 (Lớp 8)' },
          '3': { target: 'cluster-3', label: 'Kênh âm thanh Cụm 3 (Lớp 9)' },
          '4': { target: 'cluster-4', label: 'Kênh âm thanh Cụm 4 (Lớp 11)' },
          b: { target: 'bridge', label: 'Kênh âm thanh Trạm Khởi động (Cầu nối)' },
        };
        if (routeMap[k]) {
          e.preventDefault();
          const chosen = routeMap[k];
          clientRef.current?.send({
            type: 'audio:route',
            payload: { target: chosen.target },
          });
          setAudioRoute((prev) => ({
            ...prev,
            target: chosen.target,
            label: chosen.label,
            updatedAt: new Date().toISOString(),
          }));
          setSyncNotice({ type: 'ok', text: `Phím tắt 1 tay: ${chosen.label}` });
          return;
        }
        if (k === 's') {
          e.preventDefault();
          const targetBoard = focusedBoardId || 'board-1';
          handleToggleSpotlight(targetBoard, 'whiteboard', `Bảng tâm điểm ${targetBoard.toUpperCase()}`);
          return;
        }
      }

      if (e.code === 'Space' && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setPushToTalkActive(true);
        zpdClassroomStore.clusterAudio.set((prev) => ({ ...prev, pushToTalkActive: true }));
      }
    }

    function onKeyUp(e: KeyboardEvent) {
      if (e.code === 'Space') {
        setPushToTalkActive(false);
        zpdClassroomStore.clusterAudio.set((prev) => ({ ...prev, pushToTalkActive: false }));
      }
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [roleView, focusedBoardId, handleToggleSpotlight]);

  async function handleSendAiQuestion(e?: React.FormEvent, presetPrompt?: string) {
    if (e) e.preventDefault();
    const rawQ = (presetPrompt ?? aiInput).trim();
    if (!rawQ || aiLoading) return;

    const userMsg: ZpdAiMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: rawQ,
    };
    setAiMessages((prev) => [...prev, userMsg]);
    if (!presetPrompt) setAiInput('');
    setAiLoading(true);

    try {
      const contextualMessage = `${rawQ}\n\n[TKS_ZPD_CLASSROOM_JSON_STATE]: ${JSON.stringify(
        classroomJsonState
      )}`;
      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [
            ...aiMessages.slice(-4).map((m) => ({ role: m.role, text: m.text })),
            { role: 'user', text: contextualMessage },
          ],
          grade:
            roleView === 'student'
              ? activeStudent.grade
              : classroomJsonState.activeBoard.grade,
          mode: 'socratic',
          hintStep: roleView === 'student' ? Math.max(1, studentEffectiveScaffold) : 2,
          lang,
        }),
      });
      const data = (await res.json()) as { reply?: string; error?: string };
      setAiMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text:
            data.reply ||
            data.error ||
            'Gia sư AI ZPD đang bận, bạn vui lòng thử lại sau vài giây.',
        },
      ]);
    } catch {
      setAiMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          text: 'Không thể kết nối máy chủ Gia sư AI lúc này.',
        },
      ]);
    } finally {
      setAiLoading(false);
    }
  }

  const visibleClusters = useMemo(() => {
    if (!focusedBoardId) return activeClusters;
    const matched = activeClusters.filter(
      (c) => c.id === focusedBoardId || c.boardIds.includes(focusedBoardId as BaseBoardId)
    );
    return matched.length > 0 ? matched : activeClusters;
  }, [activeClusters, focusedBoardId]);

  const teacherPeersCount = peers.filter((p) => p.role === 'teacher').length;
  const studentPeersCount = peers.filter((p) => p.role === 'student').length;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2D52] flex flex-col">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 bg-[#0F2D52] text-white border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Trang chủ TKS</span>
            </button>
            <span aria-hidden="true" className="text-white/25">
              /
            </span>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold text-white truncate">
                Phòng học Online Đa Bảng ZPD · Bảng Trắng Đồng Bộ Thời Gian Thực
              </p>
              <p className="text-[11px] text-slate-300 truncate">
                WebSocket Realtime · Phân phối góc nhìn theo 3 nhóm ZPD · Gom/Tách Cầu nối Tri thức
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
            {/* 4-Role Segmented Switcher */}
            <div className="inline-flex items-center p-1 rounded-lg bg-white/10">
              <button
                type="button"
                onClick={() => setRoleView('teacher')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  roleView === 'teacher'
                    ? 'bg-white text-[#0F2D52]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Giáo viên</span>
                {unreadQuestions.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-[#C8102E] text-white font-mono text-[10px] tabular-nums">
                    {unreadQuestions.length}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setRoleView('student')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  roleView === 'student'
                    ? 'bg-white text-[#0F2D52]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Học sinh</span>
              </button>
              <button
                type="button"
                onClick={() => setRoleView('parent')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  roleView === 'parent'
                    ? 'bg-white text-[#0F2D52]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Phụ huynh</span>
              </button>
              <button
                type="button"
                onClick={() => setRoleView('principal')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  roleView === 'principal'
                    ? 'bg-white text-[#0F2D52]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Hiệu trưởng</span>
              </button>
            </div>

            {onOpenLibrary && (
              <button
                type="button"
                onClick={onOpenLibrary}
                className="h-9 px-3 rounded-lg border border-white/25 text-white hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                <span>Thư viện</span>
              </button>
            )}

            {onOpenScheduleHub && (
              <button
                type="button"
                onClick={onOpenScheduleHub}
                className="h-9 px-3 rounded-lg border border-white/25 text-white hover:bg-white/10 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                <span>Lịch học (10p)</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowZpdHandbook(true)}
              className="h-9 px-3 rounded-lg border border-sky-300/40 bg-sky-400/15 hover:bg-sky-400/25 text-sky-100 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title="Mở Cẩm nang Trực quan 3 nấc ZPD ngay trong lớp học"
            >
              <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Cẩm nang #zpd</span>
            </button>

            <button
              type="button"
              onClick={() =>
                setSocialSharePayload({
                  kind: 'weekend_honor',
                  title: `Vinh Danh Cuối Tuần · ${activeStudent.name} (${activeStudent.grade})`,
                  subtitle: `Bứt phá tư duy bản chất trong Phòng học Đa bảng ZPD (${roomId}) cùng ${sharedState.teacherName}.`,
                  highlightStat: `Tiến bộ ZPD: Hoàn thành chủ động bài tập & tương tác tích cực`,
                  studentOrAuthorName: activeStudent.name,
                  gradeLabel: `THẺ VINH DANH CUỐI TUẦN · ${activeStudent.grade}`,
                  praiseBadges: ['Khai sáng Tư duy', 'Chủ động hỏi bản chất', 'Đồng hành cùng Thầy'],
                  refCode: `tks-${activeStudent.id}`,
                })
              }
              className="h-9 px-3 rounded-lg border border-amber-300/40 bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              title="Tạo Thẻ Vinh Danh Cuối Tuần PNG kèm mã giới thiệu Phụ huynh"
            >
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden xl:inline">Thẻ Vinh Danh</span>
            </button>

            <button
              type="button"
              onClick={() => setAiOpen((v) => !v)}
              className={`h-9 px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                aiOpen
                  ? 'bg-[#C8102E] border-[#C8102E] text-white'
                  : 'border-white/25 text-white hover:bg-white/10'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>AI ZPD</span>
            </button>
          </div>
        </div>
      </header>

      {/* Real-Time Room Sync & Cloud Persistence Bar */}
      <div className="bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleaned = roomInput.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
                if (cleaned.length >= 2) {
                  setRoomId(cleaned);
                  setSyncNotice({
                    type: 'ok',
                    text: `Đã kết nối phòng bảng trắng thời gian thực "${cleaned}".`,
                  });
                }
              }}
              className="inline-flex items-center gap-1.5"
            >
              <span className="font-semibold text-slate-600">Mã phòng:</span>
              <input
                type="text"
                value={roomInput}
                onChange={(e) => setRoomInput(e.target.value)}
                aria-label="Mã phòng học ZPD"
                className="h-8 w-36 px-2.5 rounded-lg border border-slate-300 bg-[#F8FAFC] font-mono text-xs font-semibold text-[#0F2D52]"
              />
              <button
                type="submit"
                className="h-8 px-2.5 rounded-lg border border-slate-300 hover:border-[#0F2D52] bg-white text-[11px] font-semibold text-[#0F2D52] cursor-pointer"
              >
                Vào phòng
              </button>
            </form>

            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>

            <div className="inline-flex items-center gap-1.5 font-mono text-[11px]">
              {wsStatus === 'connected' ? (
                <Wifi className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
              )}
              <span
                className={
                  wsStatus === 'connected'
                    ? 'font-semibold text-emerald-800'
                    : 'font-semibold text-amber-800'
                }
              >
                {wsStatus === 'connected'
                  ? `Đồng bộ Realtime (v${sharedState.version})`
                  : wsStatus === 'reconnecting'
                    ? 'Đang kết nối lại...'
                    : 'Đang kết nối...'}
              </span>
            </div>

            <span aria-hidden="true" className="text-slate-300">
              ·
            </span>

            <span className="text-[11px] text-slate-600 font-mono tabular-nums">
              Đang trực tuyến: <strong className="text-[#0F2D52]">{peers.length}</strong> (
              {teacherPeersCount} GV · {studentPeersCount} HS)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {roleView === 'teacher' && (
              <>
                <button
                  type="button"
                  onClick={() => setShowDistributionPanel((v) => !v)}
                  className={`h-8 px-3 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    showDistributionPanel
                      ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                      : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
                  }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {showDistributionPanel ? 'Ẩn Ma trận Phân phối ZPD' : 'Mở Ma trận Phân phối ZPD'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={cloudBusy !== 'idle'}
                  onClick={() => void handleSaveCloudSnapshot()}
                  className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] disabled:opacity-50 text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CloudUpload className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                  <span>{cloudBusy === 'saving' ? 'Đang lưu...' : 'Lưu Firestore'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowLayoutManager((v) => !v)}
                  className={`h-8 px-3 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                    showLayoutManager
                      ? 'bg-[#C8102E] text-white border-[#C8102E]'
                      : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tùy chỉnh & Lưu bố cục</span>
                </button>

                <button
                  type="button"
                  disabled={cloudBusy !== 'idle'}
                  onClick={() => void handleLoadCloudSnapshot()}
                  className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] disabled:opacity-50 text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <CloudDownload className="w-3.5 h-3.5 text-[#0F2D52]" aria-hidden="true" />
                  <span>{cloudBusy === 'loading' ? 'Đang tải...' : 'Tải bản lưu'}</span>
                </button>
              </>
            )}

            {roleView === 'student' && (
              <button
                type="button"
                onClick={() => setStudentFocusMode((v) => !v)}
                className={`h-8 px-3 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  studentFocusMode
                    ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                    : 'bg-white text-[#0F2D52] border-slate-300 hover:border-[#0F2D52]'
                }`}
              >
                <Focus className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{studentFocusMode ? 'Tắt Chế độ Tập trung' : 'Chế độ Học Tập trung'}</span>
              </button>
            )}
          </div>
        </div>

        {/* TEACHER PERSONALIZED WORKSPACE LAYOUT MANAGER BAR */}
        {roleView === 'teacher' && showLayoutManager && (
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pb-3">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-300 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-[#0F2D52]">Mẫu bố trí nhanh cho Thầy:</span>
                  {(
                    [
                      ['focus_single', '1. Giảng 1 bảng lớn'],
                      ['grid_4_zpd', '2. Song song 4 nhóm ZPD'],
                      ['qa_grading', '3. Chấm bài & Hỏi đáp'],
                    ] as const
                  ).map(([presetId, label]) => (
                    <button
                      key={presetId}
                      type="button"
                      onClick={() => applyTeacherLayoutPreset(presetId)}
                      className={`h-7 px-2.5 rounded-lg font-semibold cursor-pointer ${
                        teacherLayout.preset === presetId
                          ? 'bg-[#0F2D52] text-white'
                          : 'bg-white border border-slate-300 text-[#0F2D52] hover:border-[#0F2D52]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleResetTeacherLayout}
                    className="h-7 px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-slate-700 font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    <span>Khôi phục mặc định</span>
                  </button>
                  <button
                    type="button"
                    disabled={layoutSaving}
                    onClick={() => void handleSaveTeacherLayout()}
                    className="h-7 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{layoutSaving ? 'Đang lưu...' : 'Lưu cấu hình của tôi'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-1 border-t border-slate-200">
                <span className="font-semibold text-slate-600">Ẩn/Hiện khu vực làm việc:</span>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={teacherLayout.showVideoStage}
                    onChange={(e) =>
                      setTeacherLayout((p) => ({ ...p, showVideoStage: e.target.checked }))
                    }
                  />
                  <span>Khung Video & Mic</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={teacherLayout.showQuestionQueue}
                    onChange={(e) =>
                      setTeacherLayout((p) => ({ ...p, showQuestionQueue: e.target.checked }))
                    }
                  />
                  <span>Hàng đợi Câu hỏi HS</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showDistributionPanel}
                    onChange={(e) => {
                      setShowDistributionPanel(e.target.checked);
                      setTeacherLayout((p) => ({ ...p, showDistributionMatrix: e.target.checked }));
                    }}
                  />
                  <span>Ma trận Phân phối ZPD</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={teacherLayout.showWarmReport}
                    onChange={(e) =>
                      setTeacherLayout((p) => ({ ...p, showWarmReport: e.target.checked }))
                    }
                  />
                  <span>Khung Báo cáo Phụ huynh</span>
                </label>

                <span className="text-slate-300">|</span>

                <label className="inline-flex items-center gap-1.5">
                  <span className="font-semibold text-slate-600">Thứ tự chia đôi:</span>
                  <select
                    value={teacherLayout.orderMode}
                    onChange={(e) =>
                      setTeacherLayout((p) => ({
                        ...p,
                        orderMode: e.target.value as 'boardFirst' | 'graphFirst',
                      }))
                    }
                    className="h-7 px-2 rounded border border-slate-300 bg-white text-[11px] font-semibold text-[#0F2D52]"
                  >
                    <option value="boardFirst">Bảng vẽ bên trái · Đồ thị bên phải</option>
                    <option value="graphFirst">Đồ thị bên trái · Bảng vẽ bên phải</option>
                  </select>
                </label>
              </div>

              {layoutNotice && (
                <p className="text-emerald-800 font-semibold">{layoutNotice}</p>
              )}
            </div>
          </div>
        )}

        {syncNotice && (
          <div
            className={`max-w-[1440px] mx-auto px-4 sm:px-6 pb-2.5 text-xs flex items-center justify-between gap-2 ${
              syncNotice.type === 'ok' ? 'text-emerald-800' : 'text-[#C8102E]'
            }`}
          >
            <span className="font-medium">{syncNotice.text}</span>
            <button
              type="button"
              onClick={() => setSyncNotice(null)}
              className="text-[11px] underline cursor-pointer"
            >
              Đóng
            </button>
          </div>
        )}
      </div>

      {/* QUICK-JOIN WELCOME BANNER (WHEN ROUTED AUTOMATICALLY VIA GMAIL) */}
      {quickJoinBanner && (
        <div className="bg-emerald-700 text-white border-b border-emerald-900/30">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2 flex items-center justify-between gap-3 text-xs">
            <span className="font-semibold">{quickJoinBanner}</span>
            {onDismissQuickJoinBanner && (
              <button
                type="button"
                onClick={onDismissQuickJoinBanner}
                className="text-emerald-100 hover:text-white underline text-[11px] shrink-0 cursor-pointer"
              >
                Đã rõ
              </button>
            )}
          </div>
        </div>
      )}

      {/* ERGONOMIC SMART ZOOM, PRE-STAGED LIBRARY MATERIALS, TEACHER FOCUS SHIELD & RESPECT CULTURE DOCK */}
      <ClassroomSmartCultureDock
        roleView={roleView}
        students={students}
        activeStudent={activeStudent}
        activeBoard={
          roleView === 'student'
            ? studentResolvedBoard
            : boards.find((b) => b.id === focusedBoardId) || boards[0]
        }
        activeTier={
          roleView === 'student'
            ? studentResolvedTier
            : boardTiers[(boards.find((b) => b.id === focusedBoardId) || boards[0]).id] || 'zpd'
        }
        stageZoom={stageZoom}
        onChangeStageZoom={setStageZoom}
        expandedStage={expandedStage}
        onToggleExpandedStage={() => {
          setExpandedStage((v) => {
            const next = !v;
            if (next) setAiOpen(false);
            return next;
          });
        }}
        teacherFocusMode={teacherFocusMode}
        onToggleTeacherFocusMode={() => setTeacherFocusMode((v) => !v)}
        unreadQuestions={unreadQuestions}
        onOpenQuestionPopup={handleOpenQuestionPopup}
        onOpenLibrary={() => onOpenLibrary?.()}
        onOpenCalculator={() => setShowMoetCalculator(true)}
        onOpenSocialShare={() =>
          setSocialSharePayload({
            kind: 'achievement',
            title: `${activeStudent.name} (${activeStudent.grade}) hoàn thành buổi học tư duy ZPD`,
            subtitle: `Chủ đề: ${
              (roleView === 'student'
                ? studentResolvedBoard
                : boards.find((b) => b.id === focusedBoardId) || boards[0]
              ).topicVi
            } · Cùng ThS. Nguyễn Minh Khôi tại Toán Học Khai Sáng`,
            highlightStat: `Tiến bộ ZPD: Đã tự tin làm chủ bài toán bản chất · #ToanHocKhaiSang`,
            studentOrAuthorName: activeStudent.name,
            gradeLabel: `${activeStudent.grade} · Lớp Trực tuyến ZPD`,
            shareUrl:
              typeof window !== 'undefined'
                ? `${window.location.origin}/#zpd`
                : 'https://toankhaisang.app/#zpd',
          })
        }
      />

      {/* 3-TIER ZPD PRIORITY CONTROL STRIP — Keeps Tier-1 Math Boards & Graphs immediately above the fold */}
      {!(roleView === 'student' && studentFocusMode) && (
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 pt-2.5">
          <div className="bg-white border border-slate-200 rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-bold text-slate-500 mr-1 hidden sm:inline">
                Tầng công cụ phụ:
              </span>

              {/* Hybrid Audio Protocol Switcher (Single Active Audio Rule) */}
              {roleView === 'teacher' && !embeddedInGoogleMeet && (
                <div
                  className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200"
                  title="Single Active Audio Rule: Chỉ chạy 1 hệ thống âm thanh duy nhất để chống echo"
                >
                  <button
                    type="button"
                    onClick={() => handleSwitchAudioMode('google_meet_only')}
                    className={`h-7 px-2.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                      effectiveAudioMode === 'google_meet_only'
                        ? 'bg-emerald-700 text-white'
                        : 'text-slate-600 hover:text-[#0F2D52]'
                    }`}
                  >
                    <Video className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Google Meet Audio</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchAudioMode('zpd_cluster_sfu')}
                    className={`h-7 px-2.5 rounded-md text-[11px] font-bold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                      effectiveAudioMode === 'zpd_cluster_sfu'
                        ? 'bg-amber-600 text-white'
                        : 'text-slate-600 hover:text-[#0F2D52]'
                    }`}
                  >
                    <Volume2 className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>Tách cụm SFU</span>
                  </button>
                </div>
              )}

              {/* Tier 2 Video Mode Switcher (only active when Cloudflare SFU cluster audio is selected) */}
              {!embeddedInGoogleMeet &&
                effectiveAudioMode === 'zpd_cluster_sfu' &&
                !(roleView === 'principal' && !principalObservingClass) && (
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-slate-100 border border-slate-200">
                    {(
                      [
                        { id: 'pip', label: 'Video PiP kéo thả' },
                        { id: 'inline', label: 'Video đầu bảng' },
                        { id: 'hidden', label: 'Ẩn Video' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setVideoDisplayMode(opt.id)}
                        className={`h-7 px-2.5 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          videoDisplayMode === opt.id
                            ? 'bg-[#0F2D52] text-white'
                            : 'text-slate-600 hover:text-[#0F2D52]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}

              {roleView === 'teacher' && (
                <>
                  <a
                    href={cleanStageHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-8 px-2.5 rounded-lg bg-[#0F2D52] hover:bg-[#173D6E] text-white text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <MonitorPlay className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                    <span>Mở Sân khấu Sạch (Share Meet/Live)</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => {
                      const next = !laserEnabled;
                      setLaserEnabled(next);
                      if (!next) {
                        emitTeacherCursor('whiteboard', 0.5, 0.5, false);
                      }
                    }}
                    className={`h-8 px-2.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                      laserEnabled
                        ? 'bg-rose-600 text-white border-rose-700 shadow-sm'
                        : 'bg-white text-rose-700 border-rose-200 hover:bg-rose-50'
                    }`}
                  >
                    <Crosshair className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{laserEnabled ? 'Đang bật Laser (Chỉ bảng)' : 'Con trỏ Laser'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyOneTapMeetLink}
                    className="h-8 px-2.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {copiedOneTapMeetLink
                        ? 'Đã chép Link 1 chạm + Mẹo iPad!'
                        : 'Copy Link Vào lớp 1 Chạm'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowWhipStudio(true)}
                    className="h-8 px-2.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Studio Live 1-Chạm (WHIP)</span>
                  </button>
                </>
              )}

              {onOpenPublicLiveWatch && (
                <button
                  type="button"
                  onClick={onOpenPublicLiveWatch}
                  className="h-8 px-2.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-[#C8102E] text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Trang Xem Live (#live)</span>
                </button>
              )}

              {!embeddedInGoogleMeet && onOpenGoogleMeetPreview && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenGoogleMeetPreview(roleView === 'teacher' ? 'sidepanel' : 'zpd_learning')
                    }
                    className="h-8 px-2.5 rounded-lg border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                    <span>Nhúng Google Meet (0đ)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenGoogleMeetPreview('exam')}
                    className="h-8 px-2.5 rounded-lg border border-[#0F2D52]/30 bg-white hover:border-[#0F2D52] text-[#0F2D52] text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <GraduationCap className="w-3.5 h-3.5 shrink-0 text-[#0F2D52]" aria-hidden="true" />
                    <span>Phòng Thi Meet</span>
                  </button>
                </>
              )}

              {embeddedInGoogleMeet && (
                <span className="h-8 px-2.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-900 text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap">
                  <Video className="w-3.5 h-3.5 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>
                    Google Meet Audio Only (Tắt SFU chống echo) · Phòng {initialMeetRoomCode || roomId}
                  </span>
                </span>
              )}

              {(roleView === 'student' || roleView === 'parent') &&
                (liveBroadcast.publicSharePolicy === 'public_watch' ||
                  liveBroadcast.publicSharePolicy === 'public_affiliate') && (
                  <button
                    type="button"
                    onClick={() =>
                      setSocialSharePayload({
                        kind: 'achievement',
                        title: `Đang phát trực tiếp Lớp Học 4 Bảng ZPD · ${studentResolvedBoard.topicVi}`,
                        subtitle:
                          liveBroadcast.publicSharePolicy === 'public_affiliate'
                            ? 'Buổi giảng trực tuyến Toán Học Khai Sáng (Ẩn thông tin học sinh · Kèm ưu đãi giới thiệu)'
                            : 'Buổi giảng trực tuyến công khai Toán Học Khai Sáng (Ẩn camera & tên học sinh)',
                        highlightStat: 'Xem trực tiếp YouTube / Facebook / Zalo không cần cài app',
                        studentOrAuthorName: currentDisplayName,
                        gradeLabel: `${studentResolvedBoard.gradeLabel} · Livestream Công Khai`,
                        shareUrl:
                          liveBroadcast.youtubeLiveUrl ||
                          liveBroadcast.publicWatchUrl ||
                          (typeof window !== 'undefined'
                            ? `${window.location.origin}/#zpd`
                            : 'https://toankhaisang.app/#zpd'),
                      })
                    }
                    className="h-8 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      {liveBroadcast.publicSharePolicy === 'public_affiliate'
                        ? 'Chia sẻ Live của Thầy (+Mã giới thiệu)'
                        : 'Chia sẻ buổi Live của Thầy'}
                    </span>
                  </button>
                )}

              <button
                type="button"
                onClick={() => setShowTier3Security((v) => !v)}
                aria-expanded={showTier3Security}
                className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  showTier3Security
                    ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                    : 'bg-white text-[#0F2D52] border-slate-200 hover:border-[#0F2D52]'
                }`}
              >
                <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>An ninh phiên · IP</span>
              </button>

              <button
                type="button"
                onClick={() => setShowTier3Engagement((v) => !v)}
                aria-expanded={showTier3Engagement}
                className={`h-8 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                  showTier3Engagement
                    ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                    : 'bg-white text-[#0F2D52] border-slate-200 hover:border-[#0F2D52]'
                }`}
              >
                <Users className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Tương tác & Nhật ký ({activityLog.length})</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {roleView === 'student' && (
                <button
                  type="button"
                  onClick={() => setStudentFocusMode(true)}
                  className="h-8 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
                >
                  Bật Chế độ Zen ZPD
                </button>
              )}
              {roleView === 'teacher' && (
                <button
                  type="button"
                  onClick={() => {
                    setTeacherFocusMode((v) => !v);
                    setShowTier3Security(false);
                    setShowTier3Engagement(false);
                  }}
                  className={`h-8 px-3 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                    teacherFocusMode
                      ? 'bg-[#C8102E] text-white'
                      : 'border border-slate-300 bg-white text-[#0F2D52] hover:border-[#0F2D52]'
                  }`}
                >
                  {teacherFocusMode ? 'Đang Tập trung Giảng (Tắt)' : 'Tập trung Giảng 1 chạm'}
                </button>
              )}
            </div>
          </div>

          {/* Expandable Tier-3 Panel A: Anti-Account-Sharing Security & 2-Parent Concurrency */}
          {showTier3Security && (
            <div className="pt-2.5">
              <ClassroomSecurityBar
                roomId={roomId}
                role={
                  roleView === 'parent'
                    ? 'parent'
                    : roleView === 'student'
                    ? 'student'
                    : 'teacher'
                }
                accountEmail={
                  roleView === 'student'
                    ? `${activeStudent.id}@toankhaisang.app`
                    : roleView === 'parent'
                    ? `phuhuynh.${activeStudent.id}@toankhaisang.app`
                    : 'toankhaisang@gmail.com'
                }
                displayName={
                  roleView === 'student'
                    ? activeStudent.name
                    : roleView === 'parent'
                    ? `Phụ huynh em ${activeStudent.name}`
                    : currentDisplayName
                }
                targetStudentEmail={`${activeStudent.id}@toankhaisang.app`}
                targetStudentName={activeStudent.name}
                isTeacherOrAdmin={roleView === 'teacher' || roleView === 'principal'}
              />
            </div>
          )}

          {/* Expandable Tier-3 Panel B: Warm Reactions, Session Log & AI Analytics */}
          {showTier3Engagement && (
            <div className="pt-2.5">
              <ClassroomEngagementAndAnalyticsBar
                roomId={roomId}
                role={roleView}
                teacherName="ThS. Nguyễn Minh Khôi"
                activeTopic={
                  (boards.find((b) => b.id === focusedBoardId) || boards[0]).topicVi
                }
                students={students}
                activeStudentName={activeStudent.name}
                activityLog={activityLog}
                onAppendLog={appendActivityLog}
                onOpenRecordingsArchive={onOpenRecordingsArchive}
              />
            </div>
          )}
        </div>
      )}

      {/* PRIVATE PRINCIPAL WHISPER BANNER (STRICTLY VISIBLE TO TEACHER ONLY — NEVER STUDENTS/PARENTS) */}
      {roleView === 'teacher' && incomingWhispers.length > 0 && (
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 pt-3">
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5 min-w-0">
              <Lock className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="min-w-0">
                <p className="font-bold text-[#0F2D52]">
                  Góp ý kín từ {incomingWhispers[0].fromTitle} ({incomingWhispers[0].fromName}) — Chỉ riêng Thầy nhìn thấy:
                </p>
                <p className="text-amber-950 mt-0.5 leading-relaxed">{incomingWhispers[0].text}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIncomingWhispers((prev) => prev.slice(1))}
              className="h-7 px-2.5 rounded-lg border border-amber-400 bg-white hover:bg-amber-100 text-[#0F2D52] text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              Đã nhận góp ý
            </button>
          </div>
        </div>
      )}

      {/* TEACHER REAL-TIME INCOMING STUDENT QUESTION ALERT BANNER (QUEUED CALMLY WHEN FOCUS MODE IS ON) */}
      {roleView === 'teacher' && !teacherFocusMode && (toastQuestion || unreadQuestions.length > 0) && (
        <div className="bg-[#C8102E] text-white border-b border-red-900/40">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
            {(() => {
              const spotlight = toastQuestion || unreadQuestions[0];
              return (
                <>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <BellRing className="w-4 h-4 text-amber-200 shrink-0" aria-hidden="true" />
                    <div className="min-w-0">
                      <span className="font-bold">
                        Thông tin mới từ {spotlight.studentName} ({spotlight.grade} ·{' '}
                        {spotlight.boardId.toUpperCase()}):
                      </span>{' '}
                      <span className="text-red-50 truncate inline-block max-w-xl align-bottom">
                        {spotlight.text}
                      </span>
                      {spotlight.audioDataUrl && (
                        <span className="ml-2 px-1.5 py-0.5 rounded bg-white/15 font-mono text-[10px]">
                          Ghi âm giọng nói
                        </span>
                      )}
                      {spotlight.imageDataUrl && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-white/15 font-mono text-[10px]">
                          Ảnh đề bài
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenQuestionPopup(spotlight)}
                      className="h-8 px-3.5 rounded-lg bg-white text-[#C8102E] hover:bg-red-50 text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        Mở Popup Bảng Học sinh & Trả lời
                        {unreadQuestions.length > 1 ? ` (+${unreadQuestions.length - 1})` : ''}
                      </span>
                    </button>
                    {toastQuestion && (
                      <button
                        type="button"
                        onClick={() => setToastQuestion(null)}
                        className="text-red-100 hover:text-white underline text-[11px] cursor-pointer"
                      >
                        Ẩn tạm
                      </button>
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Main Split: Zoomable Classroom Stage + Connected Socratic AI Sidebar */}
      <div
        className={`${
          expandedStage ? 'max-w-full px-3 sm:px-5' : 'max-w-[1440px] px-4 sm:px-6'
        } w-full mx-auto py-5 grid grid-cols-1 xl:grid-cols-12 gap-5 flex-1 transition-all`}
        style={{ zoom: stageZoom / 100 }}
      >
        <div className={aiOpen && !expandedStage ? 'xl:col-span-8 space-y-5' : 'xl:col-span-12 space-y-5'}>
          {/* PRINCIPAL LIVE SILENT DROP-IN OBSERVATION BAR (WHEN OBSERVING A LIVE CLASSROOM) */}
          {roleView === 'principal' && principalObservingClass && (
            <PrincipalLiveObservationBar
              roomId={roomId}
              classItem={principalObservingClass}
              teacherName={principalObservingClass.teacherName || sharedState.teacherName}
              students={students}
              dropInMode={principalDropInMode}
              onChangeDropInMode={setPrincipalDropInMode}
              onSendWhisper={handleSendPrincipalWhisper}
              onExitObservation={() => setPrincipalObservingClass(null)}
            />
          )}

          {/* HYBRID AUDIO PROTOCOL BANNER (Single Active Audio Rule — Anti-Echo Guard) */}
          {effectiveAudioMode === 'zpd_cluster_sfu' && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 shadow-sm">
              <div className="flex items-center gap-2 min-w-0">
                <MicOff className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
                <span className="font-bold">
                  Đang dùng âm thanh tách cụm ZPD (Cloudflare SFU) — Vui lòng tắt micro bên Google Meet để tránh vọng tiếng (echo)!
                </span>
              </div>
              {roleView === 'teacher' && (
                <button
                  type="button"
                  onClick={() => handleSwitchAudioMode('google_meet_only')}
                  className="h-7 px-2.5 rounded-md bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer shrink-0"
                >
                  Chuyển về Google Meet Audio
                </button>
              )}
            </div>
          )}

          {/* LIVE ZOOM / MEET WEBRTC VIDEO STAGE — Disabled in google_meet_only to guarantee zero echo */}
          {effectiveAudioMode === 'zpd_cluster_sfu' &&
            !(roleView === 'teacher' && !teacherLayout.showVideoStage) &&
            !(roleView === 'student' && studentFocusMode) &&
            !(roleView === 'principal' && !principalObservingClass) &&
            videoDisplayMode === 'inline' && (
              <LiveMeetStage
                roomId={roomId}
                roleView={roleView}
                displayName={currentDisplayName}
                peers={peers}
                selfPeerId={selfPeerId}
                students={students}
                liveBroadcast={liveBroadcast}
                micGovernance={sharedState.micGovernance}
                activeStudentId={activeStudent.id}
                activeStudentGrade={activeStudent.grade}
                activeStudentBoardId={studentResolvedBoard.id}
                incomingSignal={incomingSignal}
                wsStatus={wsStatus}
                wsLatencyMs={wsLatencyMs}
                onForceReconnectWs={() => clientRef.current?.forceReconnect()}
                onUpdateBroadcast={handleUpdateBroadcast}
                onMicCommand={(ev: ClientWsEvent) => {
                  clientRef.current?.send(ev);
                }}
                onSendSignal={handleSendWebRtcSignal}
                onMediaStatusChange={setMediaActive}
                audioRoute={audioRoute}
                sfuTracks={sfuTracks}
                raisedHands={raisedHands}
                onRouteAudio={(target: ZpdAudioRouteTarget) => {
                  clientRef.current?.send({ type: 'audio:route', payload: { target } });
                }}
                onAnnounceSfuTrack={(track) => {
                  clientRef.current?.send({
                    type: 'sfu:track_announce',
                    payload: {
                      ...track,
                      role: roleView,
                      displayName: currentDisplayName,
                    },
                  });
                }}
                onRemoveSfuTrack={() => {
                  clientRef.current?.send({ type: 'sfu:track_remove', payload: {} });
                }}
                onToggleRaisedHand={(raised, targetPeerId) => {
                  clientRef.current?.send({
                    type: 'hand:toggle',
                    payload: {
                      raised,
                      targetPeerId,
                      displayName: currentDisplayName,
                      studentId: activeStudent.id,
                      clusterId: studentResolvedBoard.id.replace('board-', 'cluster-'),
                    },
                  });
                }}
                onOpenGoogleMeetAddon={
                  onOpenGoogleMeetPreview
                    ? () =>
                        onOpenGoogleMeetPreview(
                          roleView === 'teacher' ? 'sidepanel' : 'mainstage'
                        )
                    : undefined
                }
                onOpenLiveShare={() =>
                  setSocialSharePayload({
                    kind: 'achievement',
                    title: `Đang phát trực tiếp Lớp Học 4 Bảng ZPD · ${studentResolvedBoard.topicVi}`,
                    subtitle: 'Buổi giảng trực tuyến công khai Toán Học Khai Sáng (Ẩn mặt & tên học sinh)',
                    highlightStat: 'Phát song song YouTube · Facebook · Zalo',
                    studentOrAuthorName: currentDisplayName,
                    gradeLabel: `${studentResolvedBoard.gradeLabel} · Livestream Công Khai`,
                    shareUrl:
                      liveBroadcast.youtubeLiveUrl ||
                      liveBroadcast.publicWatchUrl ||
                      'https://toankhaisang.app/#zpd',
                  })
                }
              />
            )}

          {!embeddedInGoogleMeet &&
            effectiveAudioMode === 'zpd_cluster_sfu' &&
            !(roleView === 'teacher' && !teacherLayout.showVideoStage) &&
            !(roleView === 'student' && studentFocusMode) &&
            !(roleView === 'principal' && !principalObservingClass) &&
            videoDisplayMode === 'pip' && (
              <DraggableFloatingSurface
                storageKey="tks-live-video-pip"
                isOpen={true}
                onClose={() => setVideoDisplayMode('hidden')}
                title="Video & Mic Lớp Trực Tuyến (PiP)"
                subtitle="Kéo sang góc trống hoặc thu gọn để không che bảng toán"
                defaultWidth={440}
                expandedWidth={680}
                initialCorner="top-right"
                allowZoom={false}
                zIndexClass="z-40"
              >
                <div className="p-2">
                  <LiveMeetStage
                    roomId={roomId}
                    roleView={roleView}
                    displayName={currentDisplayName}
                    peers={peers}
                    selfPeerId={selfPeerId}
                    students={students}
                    liveBroadcast={liveBroadcast}
                    micGovernance={sharedState.micGovernance}
                    activeStudentId={activeStudent.id}
                    activeStudentGrade={activeStudent.grade}
                    activeStudentBoardId={studentResolvedBoard.id}
                    incomingSignal={incomingSignal}
                    wsStatus={wsStatus}
                    wsLatencyMs={wsLatencyMs}
                    onForceReconnectWs={() => clientRef.current?.forceReconnect()}
                    onUpdateBroadcast={handleUpdateBroadcast}
                    onMicCommand={(ev: ClientWsEvent) => {
                      clientRef.current?.send(ev);
                    }}
                    onSendSignal={handleSendWebRtcSignal}
                    onMediaStatusChange={setMediaActive}
                    audioRoute={audioRoute}
                    sfuTracks={sfuTracks}
                    raisedHands={raisedHands}
                    onRouteAudio={(target: ZpdAudioRouteTarget) => {
                      clientRef.current?.send({ type: 'audio:route', payload: { target } });
                    }}
                    onAnnounceSfuTrack={(track) => {
                      clientRef.current?.send({
                        type: 'sfu:track_announce',
                        payload: {
                          ...track,
                          role: roleView,
                          displayName: currentDisplayName,
                        },
                      });
                    }}
                    onRemoveSfuTrack={() => {
                      clientRef.current?.send({ type: 'sfu:track_remove', payload: {} });
                    }}
                    onToggleRaisedHand={(raised, targetPeerId) => {
                      clientRef.current?.send({
                        type: 'hand:toggle',
                        payload: {
                          raised,
                          targetPeerId,
                          displayName: currentDisplayName,
                          studentId: activeStudent.id,
                          clusterId: studentResolvedBoard.id.replace('board-', 'cluster-'),
                        },
                      });
                    }}
                    onOpenGoogleMeetAddon={
                      onOpenGoogleMeetPreview
                        ? () =>
                            onOpenGoogleMeetPreview(
                              roleView === 'teacher' ? 'sidepanel' : 'mainstage'
                            )
                        : undefined
                    }
                    onOpenLiveShare={() =>
                      setSocialSharePayload({
                        kind: 'achievement',
                        title: `Đang phát trực tiếp Lớp Học 4 Bảng ZPD · ${studentResolvedBoard.topicVi}`,
                        subtitle: 'Buổi giảng trực tuyến công khai Toán Học Khai Sáng (Ẩn mặt & tên học sinh)',
                        highlightStat: 'Phát song song YouTube · Facebook · Zalo',
                        studentOrAuthorName: currentDisplayName,
                        gradeLabel: `${studentResolvedBoard.gradeLabel} · Livestream Công Khai`,
                        shareUrl:
                          liveBroadcast.youtubeLiveUrl ||
                          liveBroadcast.publicWatchUrl ||
                          'https://toankhaisang.app/#zpd',
                      })
                    }
                  />
                </div>
              </DraggableFloatingSurface>
            )}

          {/* PINNED STUDENT QUESTION SPOTLIGHT (WHEN TEACHER ROUTES A QUESTION TO CLASS / BRIDGE / 1-1) */}
          {pinnedQuestion && (
            <div className="bg-amber-50/90 border border-amber-300 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
              <div className="space-y-1">
                <p className="font-mono text-[11px] font-bold text-[#C8102E]">
                  ĐANG TRÌNH CHIẾU CÂU HỎI CỦA {pinnedQuestion.studentName.toUpperCase()} (
                  {pinnedQuestion.grade}) ·{' '}
                  {liveBroadcast.pinnedBoardScope === 'bridge'
                    ? 'TRÊN BẢNG LIÊN THÔNG CHUNG'
                    : liveBroadcast.pinnedBoardScope === 'private'
                      ? 'GIẢI ĐÁP RIÊNG 1-1'
                      : `TRÊN ${pinnedQuestion.boardId.toUpperCase()}`}
                </p>
                <p className="text-sm font-semibold text-[#0F2D52]">{pinnedQuestion.text}</p>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  {pinnedQuestion.imageDataUrl && (
                    <img
                      src={pinnedQuestion.imageDataUrl}
                      alt="Ảnh câu hỏi đang trình chiếu"
                      className="max-h-28 rounded border border-amber-200 bg-white"
                    />
                  )}
                  {pinnedQuestion.audioDataUrl && (
                    <audio controls src={pinnedQuestion.audioDataUrl} className="h-8 max-w-xs" />
                  )}
                </div>
              </div>
              {roleView === 'teacher' && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleOpenQuestionPopup(pinnedQuestion)}
                    className="h-8 px-3 rounded-lg bg-[#0F2D52] text-white font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Mở Popup Bảng HS
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleUpdateBroadcast({ pinnedQuestionId: null, pinnedBoardScope: null })
                    }
                    className="h-8 px-3 rounded-lg border border-amber-400 text-amber-950 font-semibold cursor-pointer"
                  >
                    Bỏ ghim
                  </button>
                </div>
              )}
            </div>
          )}

          {/* ================================================================= */}
          {/* MODE 1: TEACHER MULTI-BOARD COMMAND CENTER (4 PARALLEL BOARDS)    */}
          {/* ================================================================= */}
          {roleView === 'teacher' && (
            <>
              {/* ZPD v2.0 3-Phase Teacher Cockpit Bar (Warmup 3p / Practice / Wrapup + Live Radar + Casio Gate + Audio-Visual Lock) */}
              <ZpdPhaseCockpitBar
                phase={sharedState.classroomPhase || 'practice'}
                onChangePhase={(nextPhase: ClassroomPhase) =>
                  dispatchClassroomPatch({ classroomPhase: nextPhase })
                }
                showRadarDrawer={showRadarDrawer}
                onToggleRadarDrawer={() => setShowRadarDrawer((v) => !v)}
                redAlertCount={radarRedCount}
                activeAudioLabel={audioRoute.label}
                pushToTalkActive={pushToTalkActive}
                calculatorGateMode={sharedState.calculatorGateMode || 'FREE'}
                onChangeCalculatorGateMode={(nextMode: CalculatorGateMode) => {
                  dispatchClassroomPatch({ calculatorGateMode: nextMode });
                  setSyncNotice({
                    type: 'ok',
                    text:
                      nextMode === 'FREE'
                        ? 'Cổng Casio: Đã mở tự do cho học sinh.'
                        : nextMode === 'AFTER_ALGEBRA_STEP'
                          ? 'Cổng Casio: Khóa trước khi học sinh hoàn thành bước biến đổi đại số.'
                          : 'Cổng Casio: Đã khóa máy tính cầm tay trong bài này.',
                  });
                }}
                onApplyWarmupAutoGrouping={(groups, summaryVi) => {
                  handleApplyClusterGroups(groups, summaryVi);
                  dispatchClassroomPatch({ classroomPhase: 'practice' });
                }}
                onOpenWrapupDigest={() => setShowTier3Engagement(true)}
              />

              {/* ZPD v2.0 Live Multi-Grade Radar Drawer (3-Zone Sorted RED -> GREEN -> BLUE) */}
              {showRadarDrawer && (
                <ZpdLiveRadarDrawer
                  students={effectiveRadarStudents}
                  thresholds={effectiveRadarThresholds}
                  activeAudioTarget={audioRoute.target}
                  onTeacherAction={handleRadarTeacherAction}
                  onFocusStudentBoard={(_studentId, groupId) => {
                    if (groupId === 'bridge') {
                      dispatchClassroomPatch({ bridgeActive: true, focusedBoardId: null });
                    } else {
                      dispatchClassroomPatch({ focusedBoardId: groupId });
                    }
                  }}
                  onClose={() => setShowRadarDrawer(false)}
                />
              )}

              {/* Multimodal Question Triage Queue (with 1-Click Popup Board Trigger + Peer Discussion Approval) */}
              {teacherLayout.showQuestionQueue && (
                <MultimodalQuestionHub
                  roleView="teacher"
                  activeStudent={activeStudent}
                  questions={mediaQuestions}
                  onSubmitQuestion={handleSubmitMediaQuestion}
                  onRouteQuestion={handleRouteMediaQuestion}
                  onResolveQuestion={handleResolveMediaQuestion}
                  onOpenPopupForQuestion={handleOpenQuestionPopup}
                  onUpvoteQuestion={handleUpvoteQuestion}
                  onAddPeerHint={handleAddPeerHint}
                  onApprovePeerHint={handleApprovePeerHint}
                />
              )}

              {/* ZPD-Level Shared Whiteboard Distribution Matrix */}
              {showDistributionPanel && (
                <ZpdDistributionMatrix
                  distribution={zpdDistribution}
                  students={students}
                  connectedPeersCount={peers.length}
                  onUpdateRule={handleUpdateDistributionRule}
                  onReplaceAll={handleReplaceAllDistribution}
                />
              )}

              {/* Dynamic Grouping & Stuck Radar Control Strip */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#0F2D52]" aria-hidden="true" />
                    <span>
                      Tổng sĩ số đa lớp:{' '}
                      <strong className="font-mono tabular-nums">{students.length} HS</strong>
                    </span>
                  </div>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <div className="flex items-center gap-1.5 text-[#C8102E] font-semibold">
                    <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                    <span className="font-mono tabular-nums">
                      {stuckStudents.length} HS đang bế tắc (ZPD Alert)
                    </span>
                  </div>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-slate-600">
                    Đang chọn gom:{' '}
                    <strong className="font-mono text-[#0F2D52] tabular-nums">
                      {selectedStudentIds.length} HS
                    </strong>
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectAllStuck}
                    className="h-9 px-3 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[#C8102E] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    Chọn nhanh HS Bế tắc ({stuckStudents.length})
                  </button>

                  {!bridgeActive ? (
                    <button
                      type="button"
                      disabled={selectedStudentIds.length === 0}
                      onClick={handleMergeToBridge}
                      className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Gom nhóm vào Bảng Liên Thông ({selectedStudentIds.length})</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={handleSplitFromBridge}
                      className="h-9 px-3.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Split className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tách nhóm — Trả HS về Bảng lớp ({bridgeMembers.length})</span>
                    </button>
                  )}
                </div>
              </div>

              {/* ACTIVE CROSS-GRADE KNOWLEDGE BRIDGE BOARD (with Real-Time Shared Whiteboard) */}
              {bridgeActive && (
                <section className="bg-white border-2 border-[#0F2D52] rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 bg-[#0F2D52] text-white flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-mono text-[11px] text-amber-300 font-semibold">
                        BẢNG LIÊN THÔNG XUYÊN CẤP ĐANG ĐỒNG BỘ · {bridgeMembers.length} HS GOM CHUNG
                      </p>
                      <h2 className="font-display text-base font-bold text-white mt-0.5">
                        {activeBridge.titleVi}
                      </h2>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handlePushBridgeScaffold}
                        className="h-8 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Phát Trợ lực chung ({bridgeScaffoldStep}/3)</span>
                      </button>
                      <button
                        type="button"
                        onClick={handleSplitFromBridge}
                        className="h-8 px-3 rounded-lg border border-white/30 hover:bg-white/10 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Split className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Tách về bảng lớp</span>
                      </button>
                    </div>
                  </div>

                  <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Left: Unified Mafs Canvas + Shared Real-Time Whiteboard */}
                    <div className="lg:col-span-6 space-y-3">
                      <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
                        <p className="text-[11px] font-semibold text-slate-500 mb-1">
                          Bất biến Toán học xuyên suốt 4 lớp (kéo điểm đỏ x₀ — tự đồng bộ cho nhóm theo dõi):
                        </p>
                        <MathFormula latex={activeBridge.coreInvariantLatex} block />
                      </div>

                      <InteractiveBoardMafs
                        kind="bridge"
                        height={210}
                        interactive={true}
                        slopeParam={slopeParam}
                        interceptParam={interceptParam}
                        tangentX={tangentX}
                        onTangentXChange={(nextX) => dispatchClassroomPatch({ tangentX: nextX })}
                      />

                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#0F2D52] bg-[#F8FAFC] px-3 py-2 rounded-lg border border-slate-200 tabular-nums">
                        <span>
                          Điểm kéo M({tangentX}; {(tangentX * tangentX).toFixed(2)})
                        </span>
                        <span>Hệ số góc k = f&apos;(x₀) = {(2 * tangentX).toFixed(1)}</span>
                      </div>

                      <div
                        className={`relative ${laserEnabled ? 'cursor-crosshair ring-2 ring-rose-400/70 rounded-lg' : ''}`}
                        onPointerMove={(e) => {
                          if (!laserEnabled || roleView !== 'teacher') return;
                          const rect = e.currentTarget.getBoundingClientRect();
                          if (rect.width <= 0 || rect.height <= 0) return;
                          emitTeacherCursor(
                            'bridge',
                            (e.clientX - rect.left) / rect.width,
                            (e.clientY - rect.top) / rect.height,
                            true
                          );
                        }}
                        onPointerLeave={() => {
                          if (laserEnabled && roleView === 'teacher') {
                            emitTeacherCursor('bridge', 0.5, 0.5, false);
                          }
                        }}
                      >
                        <SharedWhiteboardCanvas
                          boardId="bridge"
                          boardLabel="Bảng Liên Thông Xuyên Cấp"
                          data={boardWhiteboards.bridge || EMPTY_WHITEBOARD}
                          canDraw={true}
                          canClear={true}
                          authorRole="teacher"
                          authorName={currentDisplayName}
                          height={240}
                          defaultToolMode={
                            governanceConfig.classroomControlPolicy.defaultWhiteboardMode
                          }
                          allowPersonalGoogleDrive={
                            governanceConfig.classroomControlPolicy.allowPersonalGoogleDrive
                          }
                          allowAiHandwritingToLatex={
                            governanceConfig.classroomControlPolicy.allowAiHandwritingToLatex
                          }
                          onOpenCalculator={handleOpenCalculatorFromBoard}
                          onAddStroke={handleAddWhiteboardStroke}
                          onAddStrokeBatch={handleAddWhiteboardStrokeBatch}
                          onAddNote={handleAddWhiteboardNote}
                          onUndo={handleUndoWhiteboard}
                          onClear={handleClearWhiteboard}
                          onReplaceBoard={handleReplaceWhiteboard}
                          onExportSnapshotToReport={handleExportBoardSnapshotToReport}
                        />
                      </div>
                    </div>

                    {/* Right: 4-Layer Knowledge Ladder + Merged Students + Shared Scaffolds */}
                    <div className="lg:col-span-6 space-y-4">
                      <div>
                        <p className="text-xs font-bold text-[#0F2D52] mb-2">
                          Học sinh đang xem Bảng Liên Thông (Gom tay + Phân phối ZPD):
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {students
                            .filter(
                              (m) =>
                                m.inBridgeGroup ||
                                zpdDistribution[m.zpdState]?.targetBoardId === 'bridge'
                            )
                            .map((m) => (
                              <span
                                key={m.id}
                                className="px-2.5 py-1 rounded-md bg-slate-100 border border-slate-200 text-xs font-medium text-[#0F2D52]"
                              >
                                {m.name} ({m.grade})
                              </span>
                            ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <p className="text-xs font-bold text-[#0F2D52]">
                          Mạch Liên kết Tri thức (Knowledge Graph 4 Cấp):
                        </p>
                        {activeBridge.layers.map((layer) => {
                          const hasStudentFromGrade = students.some(
                            (m) =>
                              (m.inBridgeGroup ||
                                zpdDistribution[m.zpdState]?.targetBoardId === 'bridge') &&
                              layer.grade.includes(m.grade.replace('Lớp ', ''))
                          );
                          return (
                            <div
                              key={layer.grade}
                              className={`p-2.5 rounded-lg border text-xs ${
                                hasStudentFromGrade
                                  ? 'bg-red-50/40 border-[#C8102E]/40'
                                  : 'bg-[#F8FAFC] border-slate-200'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#0F2D52]">
                                  {layer.grade} · {layer.conceptVi}
                                </span>
                                <MathFormula latex={layer.formulaLatex} className="text-xs" />
                              </div>
                              <p className="text-[11px] text-slate-600 mt-1">{layer.bridgeNoteVi}</p>
                            </div>
                          );
                        })}
                      </div>

                      <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200 space-y-1.5 text-xs">
                        <p className="font-bold text-amber-900">
                          Trợ lực — Hạ trợ lực ZPD đang phát cho nhóm ({bridgeScaffoldStep}/3):
                        </p>
                        {activeBridge.sharedScaffoldsVi
                          .slice(0, Math.max(1, bridgeScaffoldStep))
                          .map((hint, idx) => (
                            <p key={idx} className="text-amber-950 leading-relaxed">
                              • {hint}
                            </p>
                          ))}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* TEACHER DYNAMIC 2/3/4-BOARD CLUSTER CONTROL BAR */}
              <BoardClusterControlBar
                boards={boards}
                clusters={activeClusters}
                students={students}
                selectedBoardIds={selectedClusterBoards}
                savedPresets={savedClusterPresets}
                boardMetaOverrides={boardMetaOverrides}
                undoCount={clusterUndoStack.length}
                aiSuggestion={aiClusterSuggestion}
                aiLoading={aiClusterLoading}
                activeAudioTarget={audioRoute.target}
                onToggleSelectBoard={handleToggleSelectClusterBoard}
                onClearSelection={() => setSelectedClusterBoards([])}
                onMergeSelected={handleMergeSelectedClusterBoards}
                onApplyGroups={handleApplyClusterGroups}
                onResetFourBoards={handleResetFourClusters}
                onUndo={handleUndoClusterChange}
                onSavePreset={handleSaveClusterPreset}
                onDeletePreset={handleDeleteClusterPreset}
                onSaveBoardMetaOverrides={handleSaveBoardMetaOverrides}
                onRequestAiSuggestion={handleRequestAiClusterSuggestion}
                onDismissAiSuggestion={() => setAiClusterSuggestion(null)}
              />

              {/* DYNAMIC CLUSTERED BOARD WALL (1, 2, 3, OR 4 CLUSTERS — OR FOCUSED SINGLE CLUSTER) */}
              <div
                className={
                  focusedBoardId || visibleClusters.length === 1
                    ? 'grid grid-cols-1 gap-5'
                    : 'grid grid-cols-1 md:grid-cols-2 gap-5'
                }
              >
                {visibleClusters.map((cluster) => {
                  const isMerged = cluster.boardIds.length >= 2;
                  const clusterBoards = cluster.boardIds
                    .map((bid) => boards.find((b) => b.id === bid))
                    .filter((b): b is ZpdBoardConfig => Boolean(b));
                  const board =
                    boards.find((b) => b.id === cluster.activeProblemBoardId) ||
                    clusterBoards[0] ||
                    boards[0];
                  const canvasKey = getClusterWhiteboardId(cluster);
                  const zoomKey = isMerged ? cluster.id : board.id;
                  const activeTier = boardTiers[board.id] || 'zpd';
                  const problem = board.tiers[activeTier];
                  const boardStudents = students.filter((s) =>
                    cluster.boardIds.includes(s.boardId as BaseBoardId)
                  );
                  const boardStuckCount = boardStudents.filter((s) => s.zpdState === 'stuck').length;
                  const isFocused =
                    focusedBoardId === cluster.id ||
                    (!isMerged && focusedBoardId === board.id);
                  const explicitSurface =
                    boardSurfaceModes[canvasKey] || boardSurfaceModes[board.id];
                  const surfaceMode =
                    explicitSurface === '3d'
                      ? '3d'
                      : isFocused || visibleClusters.length === 1
                        ? 'split'
                        : explicitSurface || 'whiteboard';
                  const wbData = boardWhiteboards[canvasKey] || EMPTY_WHITEBOARD;
                  const wbCount = wbData.strokes.length + wbData.notes.length;
                  const boardPendingQuestions = mediaQuestions.filter(
                    (q) =>
                      cluster.boardIds.includes(q.boardId as BaseBoardId) &&
                      q.status !== 'resolved'
                  );
                  const tone = CLUSTER_TONE_STYLES[cluster.colorTone];
                  const isSingleSelected =
                    !isMerged && selectedClusterBoards.includes(board.id as BaseBoardId);
                  const isAudioTargeted =
                    audioRoute.target !== 'all' &&
                    audioRoute.target !== 'bridge' &&
                    cluster.boardIds.some(
                      (bid) => bid.replace('board-', 'cluster-') === audioRoute.target
                    );
                  const isAudioDimmed =
                    audioRoute.target !== 'all' &&
                    audioRoute.target !== 'bridge' &&
                    !isAudioTargeted;

                  return (
                    <article
                      key={cluster.id}
                      className={`bg-white rounded-xl overflow-hidden flex flex-col transition-all ${
                        isAudioTargeted
                          ? 'border-2 border-[#0F2D52] ring-2 ring-amber-400/60'
                          : boardPendingQuestions.length > 0
                            ? 'border-2 border-[#C8102E]'
                            : isMerged
                              ? `border-2 ${tone.border}`
                              : isSingleSelected
                                ? 'border-2 border-[#C8102E]'
                                : 'border border-slate-200'
                      } ${isAudioDimmed ? 'opacity-85' : ''}`}
                    >
                      {/* Cluster / Board Header */}
                      <div
                        className={`px-4 py-3 border-b flex flex-wrap items-center justify-between gap-2 ${
                          isMerged
                            ? `${tone.headerBg} border-white/15`
                            : 'bg-[#F8FAFC] border-slate-200'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          {isMerged ? (
                            <>
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className="font-mono font-bold inline-flex items-center gap-1 text-amber-200">
                                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>CỤM GOM {cluster.boardIds.length} BẢNG</span>
                                </span>
                                {boardStuckCount > 0 && (
                                  <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-white/15 text-white tabular-nums">
                                    {boardStuckCount} Bế tắc
                                  </span>
                                )}
                                {boardPendingQuestions.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleOpenQuestionPopup(boardPendingQuestions[0])
                                    }
                                    className="px-2 py-0.5 rounded bg-white text-[#C8102E] hover:bg-red-50 font-sans text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <BellRing className="w-3 h-3" aria-hidden="true" />
                                    <span>{boardPendingQuestions.length} tin mới · Mở</span>
                                  </button>
                                )}
                              </div>
                              <h3 className="font-display text-sm font-bold text-white truncate mt-0.5">
                                {cluster.name}
                              </h3>
                              {/* Individual Board Member Badges with 1-Click × Tách */}
                              <div className="flex flex-wrap items-center gap-1.5 mt-2">
                                {clusterBoards.map((member) => (
                                  <span
                                    key={member.id}
                                    className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded bg-white/15 text-white text-[11px] font-medium"
                                  >
                                    <span className="font-mono font-bold">
                                      {BOARD_SHORT_CODES[member.id as BaseBoardId]}
                                    </span>
                                    <span>{member.gradeLabel}</span>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleSplitSingleBoard(member.id as BaseBoardId)
                                      }
                                      title={`Tách riêng ${member.boardNumber} (${member.gradeLabel}) ra khỏi cụm`}
                                      className="ml-0.5 px-1 py-0.5 rounded bg-black/25 hover:bg-[#C8102E] text-white text-[10px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                                    >
                                      <X className="w-2.5 h-2.5" aria-hidden="true" />
                                      <span>Tách</span>
                                    </button>
                                  </span>
                                ))}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleToggleSelectClusterBoard(board.id as BaseBoardId)
                                  }
                                  title="Tích chọn bảng này để gom với bảng khác"
                                  aria-pressed={isSingleSelected}
                                  className={`w-4 h-4 rounded border inline-flex items-center justify-center cursor-pointer transition-colors ${
                                    isSingleSelected
                                      ? 'border-[#C8102E] bg-[#C8102E] text-white'
                                      : 'border-slate-300 bg-white hover:border-[#0F2D52]'
                                  }`}
                                >
                                  {isSingleSelected && (
                                    <Check className="w-3 h-3" aria-hidden="true" />
                                  )}
                                </button>
                                <span className="font-bold text-[#C8102E]">
                                  {board.boardNumber}
                                </span>
                                <span aria-hidden="true" className="text-slate-400">
                                  ·
                                </span>
                                <span className="font-bold text-[#0F2D52]">
                                  {board.gradeLabel}
                                </span>
                                {boardStuckCount > 0 && (
                                  <>
                                    <span aria-hidden="true" className="text-slate-400">
                                      ·
                                    </span>
                                    <span className="font-semibold text-[#C8102E]">
                                      {boardStuckCount} Bế tắc
                                    </span>
                                  </>
                                )}
                                {boardPendingQuestions.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleOpenQuestionPopup(boardPendingQuestions[0])
                                    }
                                    className="px-2 py-0.5 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white font-sans text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <BellRing className="w-3 h-3" aria-hidden="true" />
                                    <span>
                                      {boardPendingQuestions.length} tin mới · Mở Popup
                                    </span>
                                  </button>
                                )}
                                {isAudioTargeted && (
                                  <span
                                    title="Đang khóa luồng nói tới bảng này"
                                    className="px-1.5 py-0.5 rounded bg-amber-100 text-[#0F2D52] font-sans text-[10px] font-bold inline-flex items-center gap-1"
                                  >
                                    <Volume2 className="w-3 h-3 text-[#C8102E]" aria-hidden="true" />
                                    <span>Đang nói nhóm này</span>
                                  </span>
                                )}
                              </div>
                              <h3 className="font-display text-sm font-bold text-[#0F2D52] truncate mt-0.5">
                                {board.topicVi}
                              </h3>
                            </>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          {isMerged && (
                            <button
                              type="button"
                              onClick={() => handleSplitEntireCluster(cluster.id)}
                              title="Tách toàn bộ cụm này về các bảng độc lập"
                              className="h-8 px-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Ungroup className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Tách cả cụm</span>
                            </button>
                          )}

                          {/* Per-Cluster / Per-Board Individual Zoom (80% - 150%) */}
                          <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white overflow-hidden h-8">
                            <button
                              type="button"
                              onClick={() =>
                                setBoardZooms((prev) => ({
                                  ...prev,
                                  [zoomKey]: Math.max(80, (prev[zoomKey] || 100) - 10),
                                }))
                              }
                              title="Thu nhỏ riêng khung này"
                              className="px-1.5 h-full text-xs font-bold text-[#0F2D52] hover:bg-slate-100 cursor-pointer"
                            >
                              −
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setBoardZooms((prev) => ({ ...prev, [zoomKey]: 100 }))
                              }
                              title="Đưa tỷ lệ về 100%"
                              className="px-1.5 h-full text-[10px] font-mono font-bold text-[#0F2D52] border-x border-slate-200 hover:bg-slate-100 tabular-nums cursor-pointer"
                            >
                              {boardZooms[zoomKey] || 100}%
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setBoardZooms((prev) => ({
                                  ...prev,
                                  [zoomKey]: Math.min(150, (prev[zoomKey] || 100) + 10),
                                }))
                              }
                              title="Phóng to riêng khung này"
                              className="px-1.5 h-full text-xs font-bold text-[#0F2D52] hover:bg-slate-100 cursor-pointer"
                            >
                              +
                            </button>
                          </div>

                          {!isMerged && (
                            <button
                              type="button"
                              onClick={() => {
                                handleQuickDistributeBoardToZpd(
                                  board.id as DistributionTargetBoardId,
                                  `${board.boardNumber} (${board.gradeLabel})`,
                                  'stuck'
                                );
                                appendActivityLog({
                                  category: 'teacher_action',
                                  actorName: currentDisplayName,
                                  actorRole: 'teacher',
                                  boardLabel: board.boardNumber,
                                  summary: `Đồng bộ nhanh ${board.boardNumber} (${board.gradeLabel}) tới nhóm học sinh đang bế tắc.`,
                                });
                              }}
                              title="Đồng bộ nhanh góc nhìn bảng này tới nhóm HS Đang bế tắc"
                              className="h-8 px-2 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-[10px] font-semibold text-[#C8102E] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                            >
                              <Radio className="w-3 h-3" aria-hidden="true" />
                              <span>Phát → Bế tắc</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              dispatchClassroomPatch({
                                focusedBoardId: isFocused ? null : isMerged ? cluster.id : board.id,
                              })
                            }
                            className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            {isFocused ? (
                              <>
                                <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Về lưới cụm</span>
                              </>
                            ) : (
                              <>
                                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Phóng to</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* PER-GRADE PROBLEM TABS (Displayed when >=2 boards are merged into 1 cluster) */}
                      {isMerged && (
                        <div className="px-4 py-2 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 overflow-x-auto">
                            <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap mr-1">
                              Tab đề từng lớp:
                            </span>
                            {clusterBoards.map((member) => {
                              const isTabActive = member.id === board.id;
                              return (
                                <button
                                  key={member.id}
                                  type="button"
                                  onClick={() =>
                                    handleSwitchClusterProblemTab(
                                      cluster.id,
                                      member.id as BaseBoardId
                                    )
                                  }
                                  className={`min-h-[32px] px-2.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                                    isTabActive
                                      ? 'bg-[#0F2D52] text-white'
                                      : 'bg-white border border-slate-200 text-[#0F2D52] hover:border-[#0F2D52]'
                                  }`}
                                >
                                  <span className="font-mono font-bold mr-1">
                                    {BOARD_SHORT_CODES[member.id as BaseBoardId]}
                                  </span>
                                  <span>{member.gradeLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                          <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap">
                            1 Bảng vẽ CAD + 1 Đồ thị chung · Đồng bộ {boardStudents.length} HS
                          </span>
                        </div>
                      )}

                      {/* Vygotsky 3-Zone Tier Switcher + Canvas Mode Toggle */}
                      <div className="px-4 py-2 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-white">
                        <div className="flex items-center gap-1 overflow-x-auto">
                          {(['current', 'zpd', 'stretch'] as ZpdZone[]).map((z) => {
                            const active = activeTier === z;
                            return (
                              <button
                                key={z}
                                type="button"
                                onClick={() =>
                                  dispatchClassroomPatch({
                                    boardTiers: { ...boardTiers, [board.id]: z },
                                  })
                                }
                                className={`px-2 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                                  active
                                    ? z === 'zpd'
                                      ? 'bg-[#0F2D52] text-white'
                                      : z === 'stretch'
                                        ? 'bg-[#C8102E] text-white'
                                        : 'bg-emerald-700 text-white'
                                    : 'text-slate-600 hover:bg-slate-100'
                                }`}
                              >
                                {z === 'current'
                                  ? '1. Hiện tại'
                                  : z === 'zpd'
                                    ? '2. Vùng ZPD'
                                    : '3. Bước đệm'}
                              </button>
                            );
                          })}
                        </div>

                        <div className="inline-flex rounded-md border border-slate-200 p-0.5 bg-[#F8FAFC] text-[10px]">
                          {!isFocused && visibleClusters.length > 1 && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setBoardSurfaceModes((p) => ({ ...p, [canvasKey]: 'mafs' }))
                                }
                                className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                                  surfaceMode === 'mafs'
                                    ? 'bg-[#0F2D52] text-white'
                                    : 'text-slate-600'
                                }`}
                              >
                                Đồ thị
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setBoardSurfaceModes((p) => ({
                                    ...p,
                                    [canvasKey]: 'whiteboard',
                                  }))
                                }
                                className={`px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1 cursor-pointer ${
                                  surfaceMode === 'whiteboard'
                                    ? 'bg-[#0F2D52] text-white'
                                    : 'text-slate-600'
                                }`}
                              >
                                <PenTool className="w-2.5 h-2.5" aria-hidden="true" />
                                <span>Bảng ({wbCount})</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setBoardSurfaceModes((p) => ({ ...p, [canvasKey]: 'split' }))
                                }
                                className={`px-2 py-0.5 rounded font-semibold cursor-pointer ${
                                  surfaceMode === 'split'
                                    ? 'bg-[#0F2D52] text-white'
                                    : 'text-slate-600'
                                }`}
                              >
                                Song song
                              </button>
                            </>
                          )}
                          {(isFocused || visibleClusters.length === 1) && surfaceMode === '3d' && (
                            <button
                              type="button"
                              onClick={() =>
                                setBoardSurfaceModes((p) => ({ ...p, [canvasKey]: 'split' }))
                              }
                              className="px-2 py-0.5 rounded font-semibold text-slate-600 hover:text-[#0F2D52] cursor-pointer"
                            >
                              Quay lại Bảng 2D
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setBoardSurfaceModes((p) => ({
                                ...p,
                                [canvasKey]: surfaceMode === '3d' ? 'whiteboard' : '3d',
                              }))
                            }
                            className={`px-2 py-0.5 rounded font-semibold inline-flex items-center gap-1 cursor-pointer ${
                              surfaceMode === '3d'
                                ? 'bg-[#C8102E] text-white'
                                : 'text-[#0F2D52] hover:bg-slate-200/70'
                            }`}
                            title="Mở phòng Hình học Không gian 3D đồng bộ cả lớp"
                          >
                            <Box className="w-2.5 h-2.5" aria-hidden="true" />
                            <span>3D Không gian</span>
                          </button>
                        </div>
                      </div>

                      {/* Board Problem + Interactive Mafs / Shared Whiteboard (Independently Zoomable Per Sub-Component!) */}
                      <div
                        className="p-4 space-y-3 flex-1 overflow-auto"
                        style={{ zoom: (boardZooms[zoomKey] || 100) / 100 }}
                      >
                        <ZoomableClassroomBlock
                          title={`Đề bài & Công thức (${board.boardNumber} · ${board.gradeLabel})`}
                          subtitle={problem.labelVi}
                          zoomPercent={teacherLayout.componentZooms[`${board.id}-problem`] || 100}
                          onZoomChange={(z) => setTeacherComponentZoom(`${board.id}-problem`, z)}
                          canSpotlight={true}
                          isSpotlighted={
                            sharedState.spotlight?.boardId === board.id &&
                            sharedState.spotlight?.section === 'problem'
                          }
                          onToggleSpotlight={() =>
                            handleToggleSpotlight(
                              board.id,
                              'problem',
                              `Đề bài ${board.boardNumber} (${board.gradeLabel})`
                            )
                          }
                        >
                          <div className="p-3 bg-[#F8FAFC] space-y-1.5">
                            <p className="text-xs text-[#0F2D52] leading-relaxed font-medium">
                              {problem.promptVi}
                            </p>
                            <MathFormula latex={problem.formulaLatex} block />
                            {problem.intermediateStepsVi && (
                              <div className="pt-2 border-t border-slate-200 space-y-1">
                                <p className="text-[11px] font-semibold text-[#C8102E]">
                                  Phân rã bước trung gian (ZPD Decomposer):
                                </p>
                                {problem.intermediateStepsVi.map((step, i) => (
                                  <p key={i} className="text-[11px] text-slate-600">
                                    {i + 1}. {step}
                                  </p>
                                ))}
                              </div>
                            )}
                          </div>
                        </ZoomableClassroomBlock>

                        <div
                          className={
                            surfaceMode === 'split'
                              ? 'grid grid-cols-1 lg:grid-cols-2 gap-3'
                              : 'space-y-3'
                          }
                        >
                          {(() => {
                            const graphBlock =
                              surfaceMode === 'mafs' || surfaceMode === 'split' ? (
                                <ZoomableClassroomBlock
                                  key="graph"
                                  title={`Biểu đồ Mafs (${board.boardNumber})`}
                                  zoomPercent={teacherLayout.componentZooms[`${board.id}-graph`] || 100}
                                  onZoomChange={(z) => setTeacherComponentZoom(`${board.id}-graph`, z)}
                                  canSpotlight={true}
                                  isSpotlighted={
                                    sharedState.spotlight?.boardId === board.id &&
                                    sharedState.spotlight?.section === 'graph'
                                  }
                                  onToggleSpotlight={() =>
                                    handleToggleSpotlight(
                                      board.id,
                                      'graph',
                                      `Biểu đồ trực quan ${board.boardNumber}`
                                    )
                                  }
                                >
                                  <div className="p-2">
                                    <InteractiveBoardMafs
                                      kind={board.graphKind}
                                      height={isFocused ? 230 : 165}
                                      interactive={isFocused}
                                      slopeParam={slopeParam}
                                      interceptParam={interceptParam}
                                      tangentX={tangentX}
                                      onTangentXChange={(nextX) =>
                                        dispatchClassroomPatch({ tangentX: nextX })
                                      }
                                    />
                                  </div>
                                </ZoomableClassroomBlock>
                              ) : null;

                            const wbBlock =
                              surfaceMode === 'whiteboard' || surfaceMode === 'split' ? (
                                <ZoomableClassroomBlock
                                  key="whiteboard"
                                  title={
                                    isMerged
                                      ? `Bảng vẽ CAD Chung (${cluster.name})`
                                      : `Bảng vẽ CAD (${board.boardNumber})`
                                  }
                                  zoomPercent={
                                    teacherLayout.componentZooms[`${canvasKey}-whiteboard`] || 100
                                  }
                                  onZoomChange={(z) =>
                                    setTeacherComponentZoom(`${canvasKey}-whiteboard`, z)
                                  }
                                  canSpotlight={true}
                                  isSpotlighted={
                                    sharedState.spotlight?.boardId === canvasKey &&
                                    sharedState.spotlight?.section === 'whiteboard'
                                  }
                                  onToggleSpotlight={() =>
                                    handleToggleSpotlight(
                                      canvasKey,
                                      'whiteboard',
                                      isMerged
                                        ? `Bảng giảng chung ${cluster.name}`
                                        : `Bảng giảng CAD ${board.boardNumber}`
                                    )
                                  }
                                >
                                  <div
                                    className={`relative p-1.5 ${laserEnabled ? 'cursor-crosshair ring-2 ring-rose-400/70 rounded-lg' : ''}`}
                                    onPointerMove={(e) => {
                                      if (!laserEnabled || roleView !== 'teacher') return;
                                      const rect = e.currentTarget.getBoundingClientRect();
                                      if (rect.width <= 0 || rect.height <= 0) return;
                                      emitTeacherCursor(
                                        'whiteboard',
                                        (e.clientX - rect.left) / rect.width,
                                        (e.clientY - rect.top) / rect.height,
                                        true
                                      );
                                    }}
                                    onPointerLeave={() => {
                                      if (laserEnabled && roleView === 'teacher') {
                                        emitTeacherCursor('whiteboard', 0.5, 0.5, false);
                                      }
                                    }}
                                  >
                                    <SharedWhiteboardCanvas
                                      boardId={canvasKey}
                                      boardLabel={
                                        isMerged
                                          ? `${cluster.name} · Bảng vẽ chung`
                                          : `${board.boardNumber} · ${board.gradeLabel}`
                                      }
                                      data={wbData}
                                      canDraw={true}
                                      canClear={true}
                                      authorRole="teacher"
                                      authorName={currentDisplayName}
                                      height={isFocused || visibleClusters.length === 1 ? 300 : 215}
                                      compact={!isFocused && visibleClusters.length > 1}
                                      defaultToolMode={
                                        governanceConfig.classroomControlPolicy.defaultWhiteboardMode
                                      }
                                      allowPersonalGoogleDrive={
                                        governanceConfig.classroomControlPolicy.allowPersonalGoogleDrive
                                      }
                                      allowAiHandwritingToLatex={
                                        governanceConfig.classroomControlPolicy.allowAiHandwritingToLatex
                                      }
                                      onOpenCalculator={handleOpenCalculatorFromBoard}
                                      onAddStroke={handleAddWhiteboardStroke}
                                      onAddStrokeBatch={handleAddWhiteboardStrokeBatch}
                                      onAddNote={handleAddWhiteboardNote}
                                      onUndo={handleUndoWhiteboard}
                                      onClear={handleClearWhiteboard}
                                      onReplaceBoard={handleReplaceWhiteboard}
                                      onExportSnapshotToReport={handleExportBoardSnapshotToReport}
                                    />
                                  </div>
                                </ZoomableClassroomBlock>
                              ) : null;

                            const spatial3dBlock =
                              surfaceMode === '3d' ? (
                                <ZoomableClassroomBlock
                                  key="spatial-3d"
                                  title={`Phòng Hình Học Không Gian 3D (${board.boardNumber})`}
                                  subtitle="Đồng bộ góc xoay, thiết diện & tọa độ Oxyz qua WebSocket"
                                  zoomPercent={100}
                                  onZoomChange={() => {}}
                                >
                                  <div className="p-2">
                                    <SpatialGeometry3DStudio
                                      lang={lang}
                                      syncedState={
                                        sharedState.spatialGeometry ||
                                        DEFAULT_SPATIAL_GEOMETRY_STATE
                                      }
                                      onSyncedStateChange={(nextSg: SpatialGeometrySyncState) => {
                                        dispatchClassroomPatch({ spatialGeometry: nextSg });
                                        clientRef.current?.send({
                                          type: 'geometry3d:sync',
                                          payload: {
                                            presetId: nextSg.solidKind,
                                            sliceRatio: nextSg.sectionHeightRatio,
                                            showLabels: nextSg.showVertexLabels,
                                            updatedBy: currentDisplayName,
                                          },
                                        });
                                      }}
                                      isLiveSynced={true}
                                      compact={!isFocused && visibleClusters.length > 1}
                                      canvasHeight={
                                        isFocused || visibleClusters.length === 1 ? 390 : 300
                                      }
                                      authorName={currentDisplayName}
                                      onExportToWhiteboard={(payload) =>
                                        handleExport3DToWhiteboard(canvasKey, payload)
                                      }
                                    />
                                  </div>
                                </ZoomableClassroomBlock>
                              ) : null;

                            if (surfaceMode === '3d') {
                              return [spatial3dBlock];
                            }

                            return teacherLayout.orderMode === 'graphFirst'
                              ? [graphBlock, wbBlock]
                              : [wbBlock, graphBlock];
                          })()}
                        </div>

                        {(isFocused || visibleClusters.length === 1) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs">
                            <label className="space-y-1">
                              <span className="font-mono font-semibold text-[#0F2D52]">
                                Hệ số góc / Tỉ số a = {slopeParam} (đồng bộ realtime)
                              </span>
                              <input
                                type="range"
                                min={-3}
                                max={4}
                                step={0.5}
                                value={slopeParam}
                                onChange={(e) =>
                                  dispatchClassroomPatch({ slopeParam: Number(e.target.value) })
                                }
                                className="w-full accent-[#0F2D52]"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="font-mono font-semibold text-[#0F2D52]">
                                Tung độ gốc / Tham số m = {interceptParam} (đồng bộ realtime)
                              </span>
                              <input
                                type="range"
                                min={-3}
                                max={3}
                                step={0.5}
                                value={interceptParam}
                                onChange={(e) =>
                                  dispatchClassroomPatch({
                                    interceptParam: Number(e.target.value),
                                  })
                                }
                                className="w-full accent-[#C8102E]"
                              />
                            </label>
                          </div>
                        )}

                        {/* Students seated at this Cluster / Board */}
                        <div className="space-y-2 pt-1">
                          <p className="text-[11px] font-semibold text-slate-500">
                            {isMerged
                              ? `Học sinh trong ${cluster.name} (${boardStudents.length} HS) — Đồng bộ bảng vẽ chung:`
                              : `Học sinh trên ${board.boardNumber} (${boardStudents.length} HS) — Tick gom nhóm hoặc đổi cấp ZPD:`}
                          </p>
                          {boardStudents.map((stu) => {
                            const meta = ZPD_STATE_META[stu.zpdState];
                            const checked = selectedStudentIds.includes(stu.id);
                            const stuRule = zpdDistribution[stu.zpdState];
                            const stuCode =
                              BOARD_SHORT_CODES[stu.boardId as BaseBoardId] || stu.boardId;
                            return (
                              <div
                                key={stu.id}
                                className={`p-2.5 rounded-lg border text-xs space-y-1.5 ${
                                  stu.inBridgeGroup || stuRule.targetBoardId === 'bridge'
                                    ? 'border-[#0F2D52] bg-blue-50/40'
                                    : 'border-slate-200 bg-white'
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-[#0F2D52]">
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => toggleStudentSelect(stu.id)}
                                      className="accent-[#0F2D52]"
                                    />
                                    <span>{stu.name}</span>
                                    {isMerged && (
                                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#0F2D52]/10 text-[#0F2D52]">
                                        {stuCode} · {stu.grade}
                                      </span>
                                    )}
                                    <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-[#0F2D52]">
                                      →{' '}
                                      {stuRule.targetBoardId === 'own'
                                        ? isMerged
                                          ? cluster.id.toUpperCase()
                                          : board.boardNumber
                                        : stuRule.targetBoardId === 'bridge'
                                          ? 'Bảng Liên Thông'
                                          : stuRule.targetBoardId.toUpperCase()}
                                    </span>
                                  </label>

                                  <select
                                    aria-label={`Đổi trạng thái ZPD cho ${stu.name}`}
                                    value={stu.zpdState}
                                    onChange={(e) =>
                                      handleChangeStudentZpdLevel(
                                        stu.id,
                                        e.target.value as StudentZpdState
                                      )
                                    }
                                    className={`px-2 py-0.5 rounded border text-[10px] font-semibold cursor-pointer ${meta.cls}`}
                                  >
                                    <option value="independent">Độc lập (Hiện tại)</option>
                                    <option value="in_zpd">Đang trong ZPD</option>
                                    <option value="stuck">Đang bế tắc</option>
                                  </select>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                                  <span>
                                    Bài làm:{' '}
                                    <code className="font-mono font-semibold text-[#0F2D52]">
                                      {stu.lastAttempt}
                                    </code>{' '}
                                    · {stu.stuckReasonVi}
                                  </span>
                                </div>

                                <div className="flex items-center justify-between gap-2 pt-1">
                                  <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                                    Trợ lực:{' '}
                                    {Math.max(stu.scaffoldLevel, stuRule.minScaffoldLevel)}/3
                                  </span>
                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={stu.scaffoldLevel >= 3}
                                      onClick={() => handlePushScaffoldToStudent(stu.id)}
                                      className="h-7 px-2.5 rounded border border-slate-300 hover:border-[#0F2D52] disabled:opacity-40 text-[11px] font-semibold text-[#0F2D52] cursor-pointer"
                                    >
                                      +1 Trợ lực
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveStudentId(stu.id);
                                        setRoleView('student');
                                      }}
                                      className="h-7 px-2.5 rounded bg-slate-100 hover:bg-slate-200 text-[11px] font-semibold text-[#0F2D52] cursor-pointer"
                                    >
                                      Xem góc HS
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Teacher Warm Parent Report Composer */}
              {teacherLayout.showWarmReport && (
                <ParentObserverAndPrincipalPanel
                  roleView="teacher"
                  boards={boards}
                  students={students}
                  activeStudent={activeStudent}
                  questions={mediaQuestions}
                  classRequests={classRequests}
                  parentReports={parentReports}
                  onSelectStudentId={setActiveStudentId}
                  onSubmitEnrollment={handleSubmitEnrollment}
                  onApproveEnrollment={handleApproveEnrollment}
                  onUpdateParentReport={handleUpdateParentReport}
                />
              )}
            </>
          )}

          {/* ================================================================= */}
          {/* MODE 2: STUDENT ZPD FOCUS DESK (SYNCHRONIZED BY ZPD DISTRIBUTION) */}
          {/* ================================================================= */}
          {roleView === 'student' && (
            <section className="space-y-5">
              {/* Student Identity Selector */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <BookOpen className="w-5 h-5 text-[#C8102E]" aria-hidden="true" />
                  <div>
                    <p className="text-xs font-semibold text-slate-500">
                      Bàn học cá nhân ZPD · Góc nhìn bảng tự động đồng bộ theo cấp độ ZPD từ Giáo viên
                    </p>
                    <p className="font-display text-base font-bold text-[#0F2D52]">
                      {activeStudent.name} ({activeStudent.grade}) ·{' '}
                      <span className="text-[#C8102E]">
                        {ZPD_STATE_META[activeStudent.zpdState].vi}
                      </span>
                    </p>
                  </div>
                </div>
                <select
                  aria-label="Chọn học sinh mô phỏng"
                  value={activeStudent.id}
                  onChange={(e) => {
                    setActiveStudentId(e.target.value);
                    setStudentInput('');
                    setVerificationResult(null);
                    setStudentProblemStartedAt(Date.now());
                    setStudentScratchpadEdited(false);
                    setStudentAlgebraVerified(false);
                    setActiveTwinProblem(null);
                  }}
                  className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0F2D52]"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} — {s.grade} ({ZPD_STATE_META[s.zpdState].vi})
                    </option>
                  ))}
                </select>
              </div>

              {/* Teacher ZPD-Level Distribution Banner */}
              <div className="p-4 rounded-xl bg-[#0F2D52] text-white space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[11px] text-amber-300 font-semibold inline-flex items-center gap-1.5">
                    <Radio className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      PHÂN PHỐI ZPD ĐANG ÁP DỤNG:{' '}
                      {studentShowingBridge
                        ? 'BẢNG CẦU NỐI TRI THỨC XUYÊN CẤP'
                        : studentInMergedCluster && studentActiveCluster
                          ? `${studentActiveCluster.name.toUpperCase()} (HỌC CHUNG BẢNG VẼ)`
                          : `${studentResolvedBoard.boardNumber.toUpperCase()} (${studentResolvedBoard.gradeLabel})`}
                    </span>
                  </p>
                  <span className="font-mono text-[11px] text-slate-200">
                    {activeStudentRule.syncMode === 'follow-teacher'
                      ? 'Chế độ: Đồng bộ trực tiếp góc nhìn GV'
                      : 'Chế độ: Tự thao tác độc lập'}
                  </span>
                </div>
                <p className="text-sm font-medium text-white leading-relaxed">
                  {studentInMergedCluster && studentActiveCluster
                    ? `Thầy đang gom ${studentActiveCluster.boardIds.length} lớp vào chung 1 bảng vẽ trực tiếp (${studentActiveCluster.name}). Em theo dõi nét giảng chung ở cột phải và xem đúng đề lớp mình ở tab bên trái nhé!`
                    : activeStudentRule.broadcastNote}
                </p>
              </div>

              {/* ZPD v2.0 Student Dual Autonomy Progress, 1-Click Feel & TL0 Twin Verification */}
              <ZpdStudentAutonomyBar
                stepProgressPercent={
                  verificationResult?.valid
                    ? 100
                    : studentScratchpadEdited || studentInput.trim().length > 0
                      ? 55
                      : 20
                }
                autonomyPercent={
                  sharedState.skillMasteryByStudent?.[activeStudent.id] === 'MASTERED_BLUE'
                    ? 100
                    : Math.max(25, 100 - studentEffectiveScaffold * 25)
                }
                masteryState={
                  sharedState.skillMasteryByStudent?.[activeStudent.id] ||
                  (activeStudent.zpdState === 'independent'
                    ? 'MASTERED_BLUE'
                    : studentEffectiveScaffold > 0
                      ? 'ASSISTED_YELLOW'
                      : 'LOCKED')
                }
                currentFeel={studentFeel}
                onSelectFeel={handleStudentSelectFeel}
                activeTwinProblem={activeTwinProblem}
                twinFallbackUnlocked={twinFallbackUnlocked}
                twinFeedbackVi={twinFeedbackVi}
                onSubmitTwinAnswer={handleStudentSubmitTwin}
              />

              {/* Student Active Board Card (Bridge, Merged Cluster, or Assigned Grade Board) */}
              {(() => {
                const prob = studentDisplayedProblemBoard.tiers[studentResolvedTier];
                const wbData = boardWhiteboards[studentWhiteboardId] || EMPTY_WHITEBOARD;
                const stationMeta = getAntiStigmaStationInfo(
                  studentShowingBridge ? 'bridge' : activeStudent.zpdState
                );
                const tl1CountdownSec = computeScaffoldUnlockCountdownSec(
                  {
                    studentId: activeStudent.id,
                    displayName: activeStudent.name,
                    groupId: activeStudent.inBridgeGroup ? 'bridge' : activeStudent.boardId,
                    online: true,
                    disconnectedSec: 0,
                    tabBlurredSec: 0,
                    currentProblemId: studentDisplayedProblemBoard.id,
                    stepIndex: 1,
                    totalSteps: 3,
                    targetStepDurationSec: 180,
                    scaffoldLevel: studentEffectiveScaffold,
                    hintsUsedInStep: studentEffectiveScaffold,
                    lastHintAt: null,
                    lastScratchpadEditAt: studentScratchpadEdited ? studentNowMs : null,
                    lastActiveAt: studentNowMs,
                    stepStartedAt: studentProblemStartedAt,
                    consecutiveErrors: studentConsecutiveErrors,
                    selfFeel: studentFeel,
                    helpRequested: false,
                    twinStatus: activeTwinProblem ? 'PENDING' : 'NONE',
                    completionRatioToTarget: null,
                    graceUntil: null,
                    pairedPeerId: null,
                  },
                  studentNowMs,
                  effectiveRadarThresholds
                );
                const needsBoardEditBeforeTl2 =
                  studentEffectiveScaffold >= 1 && !studentScratchpadEdited && !studentInput.trim();
                const studentNeeds3D =
                  Boolean(sharedState.spatialGeometry) ||
                  /3d|không gian|chóp|lăng trụ|oxyz/i.test(studentDisplayedProblemBoard.topicVi);
                const calcLockedForStudent = sharedState.calculatorGateMode === 'LOCKED';

                return (
                  <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
                      <div>
                        <p className="font-mono text-xs font-bold text-[#C8102E]">
                          {stationMeta.stationNameVi.toUpperCase()} ·{' '}
                          {studentShowingBridge
                            ? `BẢNG LIÊN THÔNG XUYÊN CẤP · Kết nối từ ${activeStudent.grade}`
                            : studentInMergedCluster && studentActiveCluster
                              ? `${studentActiveCluster.name} · Đề đang xem: ${studentDisplayedProblemBoard.gradeLabel} · ${prob.labelVi}`
                              : `${studentResolvedBoard.boardNumber} · ${studentResolvedBoard.gradeLabel} · ${prob.labelVi}`}
                        </p>
                        <h2 className="font-display text-xl font-bold text-[#0F2D52] mt-1">
                          {studentShowingBridge
                            ? activeBridge.titleVi
                            : studentDisplayedProblemBoard.topicVi}
                        </h2>
                      </div>
                      <button
                        type="button"
                        onClick={handleStudentSignalStuck}
                        className="h-9 px-3.5 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                        <span>Em cần Thầy gợi mở (Xin hỗ trợ)</span>
                      </button>
                    </div>

                    {/* Switchable Grade Problem Tabs when Student's board is inside a Teacher Merged Cluster */}
                    {studentInMergedCluster && studentActiveCluster && (
                      <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-semibold text-slate-600 mr-1">
                            Tab đề trong cụm chung:
                          </span>
                          {studentActiveCluster.boardIds.map((bid) => {
                            const memberBoard = boards.find((b) => b.id === bid);
                            if (!memberBoard) return null;
                            const isOwn = bid === studentResolvedBoard.id;
                            const isActiveTab = bid === studentDisplayedProblemBoard.id;
                            return (
                              <button
                                key={bid}
                                type="button"
                                onClick={() => setStudentClusterProblemBoardId(bid)}
                                className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                                  isActiveTab
                                    ? 'bg-[#0F2D52] text-white'
                                    : 'bg-white border border-slate-200 text-[#0F2D52] hover:border-[#0F2D52]'
                                }`}
                              >
                                <span className="font-mono font-bold mr-1">
                                  {BOARD_SHORT_CODES[bid]}
                                </span>
                                <span>{memberBoard.gradeLabel}</span>
                                {isOwn && (
                                  <span className="ml-1 text-[10px] opacity-80">(Lớp em)</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                        <span className="text-[11px] font-mono text-slate-500">
                          Bảng vẽ CAD đồng bộ chung cụm
                        </span>
                      </div>
                    )}

                    {/* Teacher Spotlight Notification Banner for Student */}
                    {sharedState.spotlight && (
                      <div className="p-3 rounded-lg bg-red-50 border border-[#C8102E] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-[#C8102E] inline-flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            Thầy {sharedState.spotlight.teacherName} đang chiếu tâm điểm:{' '}
                            {sharedState.spotlight.label} — Em hãy bấm Phóng to khối đang viền đỏ để xem rõ nhất nhé!
                          </span>
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <div className="lg:col-span-6 space-y-4">
                        <ZoomableClassroomBlock
                          title={
                            studentShowingBridge
                              ? 'Bảng Liên Thông Xuyên Cấp'
                              : `Đề bài & Công thức (${studentDisplayedProblemBoard.boardNumber} · ${studentDisplayedProblemBoard.gradeLabel})`
                          }
                          zoomPercent={studentComponentZooms.problem || 100}
                          onZoomChange={(z) =>
                            setStudentComponentZooms((p) => ({ ...p, problem: z }))
                          }
                          isSpotlighted={
                            sharedState.spotlight?.section === 'problem' ||
                            sharedState.spotlight?.section === 'bridge'
                          }
                        >
                          {studentShowingBridge ? (
                            <div className="p-4 bg-[#F8FAFC] space-y-2">
                              <p className="text-xs font-semibold text-slate-600">
                                {activeBridge.summaryVi}
                              </p>
                              <MathFormula latex={activeBridge.coreInvariantLatex} block />
                              <div className="space-y-1.5 pt-2 border-t border-slate-200">
                                {activeBridge.layers.map((layer) => (
                                  <div
                                    key={layer.grade}
                                    className="flex items-center justify-between text-xs gap-2"
                                  >
                                    <span className="font-semibold text-[#0F2D52]">
                                      {layer.grade}: {layer.conceptVi}
                                    </span>
                                    <MathFormula latex={layer.formulaLatex} className="text-xs" />
                                  </div>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div className="p-4 bg-[#F8FAFC] space-y-2">
                              <p className="text-sm text-[#0F2D52] font-medium leading-relaxed">
                                {prob.promptVi}
                              </p>
                              <MathFormula latex={prob.formulaLatex} block />
                            </div>
                          )}
                        </ZoomableClassroomBlock>

                        {/* Algebraic Verification Form powered by @cortex-js/compute-engine */}
                        <form onSubmit={handleStudentVerify} className="space-y-3">
                          <label className="block space-y-1.5 text-xs">
                            <span className="font-semibold text-[#0F2D52] inline-flex items-center gap-1.5">
                              <Calculator
                                className="w-3.5 h-3.5 text-[#C8102E]"
                                aria-hidden="true"
                              />
                              <span>
                                Nhập biểu thức kết quả (kiểm chứng đại số bằng ComputeEngine):
                              </span>
                            </span>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={studentInput}
                                onChange={(e) => setStudentInput(e.target.value)}
                                placeholder={`Ví dụ: ${prob.expectedLatex}`}
                                className="flex-1 h-10 px-3 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0F2D52]"
                              />
                              <button
                                type="submit"
                                className="h-10 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
                              >
                                Kiểm chứng
                              </button>
                            </div>
                          </label>

                          {verificationResult && (
                            <div
                              className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                                verificationResult.valid
                                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                                  : 'bg-amber-50 border-amber-200 text-amber-950'
                              }`}
                            >
                              {verificationResult.valid ? (
                                <CheckCircle2
                                  className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Compass
                                  className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                              )}
                              <span>{verificationResult.messageVi}</span>
                            </div>
                          )}
                        </form>

                        {/* 3-Tier ZPD Trợ lực — Hạ trợ lực Ladder with Anti-Hint-Gaming Lock */}
                        <ZoomableClassroomBlock
                          title={`Trợ lực — Hạ trợ lực ZPD (${studentEffectiveScaffold}/3)`}
                          zoomPercent={studentComponentZooms.scaffold || 100}
                          onZoomChange={(z) =>
                            setStudentComponentZooms((p) => ({ ...p, scaffold: z }))
                          }
                          headerActions={
                            <button
                              type="button"
                              disabled={
                                studentEffectiveScaffold >= 3 ||
                                (studentEffectiveScaffold === 0 && tl1CountdownSec > 0) ||
                                needsBoardEditBeforeTl2
                              }
                              onClick={() => {
                                handlePushScaffoldToStudent(activeStudent.id);
                                clientRef.current?.send({
                                  type: 'zpd:telemetry',
                                  payload: {
                                    studentId: activeStudent.id,
                                    displayName: activeStudent.name,
                                    groupId: activeStudent.inBridgeGroup ? 'bridge' : activeStudent.boardId,
                                    scaffoldLevel: Math.min(3, studentEffectiveScaffold + 1) as 0 | 1 | 2 | 3,
                                    hintsUsedInStep: Math.min(3, studentEffectiveScaffold + 1),
                                    lastHintAt: Date.now(),
                                    lastScratchpadEditAt: studentScratchpadEdited ? Date.now() : null,
                                    lastActiveAt: Date.now(),
                                  },
                                });
                              }}
                              title={
                                studentEffectiveScaffold === 0 && tl1CountdownSec > 0
                                  ? `Hãy tự suy nghĩ trước ${tl1CountdownSec} giây rồi mới mở Trợ lực 1`
                                  : needsBoardEditBeforeTl2
                                    ? 'Em hãy thử viết 1 bước nháp lên bảng hoặc gõ hướng biến đổi trước khi mở Trợ lực 2'
                                    : 'Mở thêm 1 nấc Trợ lực gợi mở'
                              }
                              className="h-6 px-2 rounded bg-amber-700 hover:bg-amber-800 disabled:opacity-45 text-white text-[10px] font-bold cursor-pointer whitespace-nowrap tabular-nums"
                            >
                              {studentEffectiveScaffold === 0 && tl1CountdownSec > 0
                                ? `Tự nghĩ (${tl1CountdownSec}s)`
                                : needsBoardEditBeforeTl2
                                  ? 'Thử nháp trước để mở TL2'
                                  : `+1 Nấc Trợ lực (TL${Math.min(3, studentEffectiveScaffold + 1)})`}
                            </button>
                          }
                        >
                          <div className="p-4 bg-amber-50/60 space-y-2 text-xs">
                            {studentEffectiveScaffold === 0 ? (
                              <p className="text-amber-900 leading-relaxed">
                                {tl1CountdownSec > 0
                                  ? `Dành ${tl1CountdownSec} giây tự suy nghĩ ở mức Tự chủ TL0 trước nhé — sau đó nút Mở Trợ lực 1 sẽ tự động mở.`
                                  : 'Em đã sẵn sàng! Nếu cần điểm tựa khơi gợi hướng đi, hãy bấm "+1 Nấc Trợ lực (TL1)".'}
                              </p>
                            ) : (
                              <>
                                {(studentShowingBridge
                                  ? activeBridge.sharedScaffoldsVi
                                  : prob.scaffoldsVi
                                )
                                  .slice(0, studentEffectiveScaffold)
                                  .map((sc, idx) => (
                                    <p key={idx} className="text-amber-950 leading-relaxed">
                                      • <strong className="font-mono">TL{idx + 1}:</strong> {sc}
                                    </p>
                                  ))}
                                {needsBoardEditBeforeTl2 && (
                                  <p className="text-[11px] text-amber-800 pt-1 border-t border-amber-200/80">
                                    Gợi ý rèn tự chủ: Hãy vẽ ít nhất 1 nét nháp lên bảng hoặc thử nhập hướng làm để mở khóa Trợ lực 2 nhé.
                                  </p>
                                )}
                              </>
                            )}
                          </div>
                        </ZoomableClassroomBlock>
                      </div>

                      {/* Right: Independently Zoomable Mafs Graph + Real-Time Shared Whiteboard */}
                      <div className="lg:col-span-6 space-y-4">
                        <ZoomableClassroomBlock
                          title="Biểu đồ trực quan 2D (Mafs)"
                          subtitle={
                            activeStudentRule.syncMode === 'follow-teacher'
                              ? 'Đồng bộ theo Giáo viên'
                              : 'Tự kéo khám phá'
                          }
                          zoomPercent={studentComponentZooms.graph || 100}
                          onZoomChange={(z) =>
                            setStudentComponentZooms((p) => ({ ...p, graph: z }))
                          }
                          isSpotlighted={sharedState.spotlight?.section === 'graph'}
                        >
                          <div className="p-2 space-y-2">
                            {(() => {
                              const showingStudent3D =
                                studentView3DMode === '3d' ||
                                (studentView3DMode === 'auto' &&
                                  Boolean(sharedState.spatialGeometry));
                              return (
                                <>
                                  {(studentNeeds3D || showingStudent3D) && (
                                    <div className="flex items-center justify-end">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setStudentView3DMode(showingStudent3D ? '2d' : '3d')
                                        }
                                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1.5 border cursor-pointer ${
                                          showingStudent3D
                                            ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                                            : 'bg-white text-[#0F2D52] border-slate-300 hover:bg-slate-50'
                                        }`}
                                      >
                                        <Box className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>
                                          {showingStudent3D
                                            ? 'Chuyển về Đồ thị 2D Mafs'
                                            : 'Mở Không gian 3D (Đồng bộ Thầy)'}
                                        </span>
                                      </button>
                                    </div>
                                  )}
                                  {showingStudent3D ? (
                                    <div className="space-y-2">
                                      <div className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                                        <span className="font-medium text-slate-600">
                                          {followTeacher3d
                                            ? 'Đang đồng bộ trực tiếp góc nhìn & thiết diện của Thầy.'
                                            : 'Chế độ tự xoay khám phá độc lập (không bị ghi đè góc nhìn).'}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={() => setFollowTeacher3d((prev) => !prev)}
                                          className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                                            followTeacher3d
                                              ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                                              : 'bg-white text-[#0F2D52] border-slate-300 hover:bg-slate-100'
                                          }`}
                                        >
                                          {followTeacher3d
                                            ? 'Đang theo góc nhìn Thầy'
                                            : 'Tự xoay khám phá (Bấm để đồng bộ lại)'}
                                        </button>
                                      </div>
                                      <SpatialGeometry3DStudio
                                        lang={lang}
                                        syncedState={
                                          followTeacher3d
                                            ? sharedState.spatialGeometry ||
                                              DEFAULT_SPATIAL_GEOMETRY_STATE
                                            : undefined
                                        }
                                        readOnly={followTeacher3d}
                                        isLiveSynced={followTeacher3d}
                                        compact
                                        canvasHeight={300}
                                        authorName={activeStudent.name}
                                      />
                                    </div>
                                  ) : (
                                    <InteractiveBoardMafs
                                      kind={
                                        studentShowingBridge
                                          ? 'bridge'
                                          : studentDisplayedProblemBoard.graphKind
                                      }
                                      height={220}
                                      interactive={activeStudentRule.syncMode === 'independent'}
                                      slopeParam={slopeParam}
                                      interceptParam={interceptParam}
                                      tangentX={tangentX}
                                      onTangentXChange={
                                        activeStudentRule.syncMode === 'independent'
                                          ? (nextX) => dispatchClassroomPatch({ tangentX: nextX })
                                          : undefined
                                      }
                                    />
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        </ZoomableClassroomBlock>

                        <ZoomableClassroomBlock
                          title={
                            studentShowingBridge
                              ? 'Bảng viết Liên Thông Xuyên Cấp'
                              : studentInMergedCluster && studentActiveCluster
                                ? `Bảng viết CAD Chung (${studentActiveCluster.name})`
                                : `Bảng viết & Vẽ CAD (${studentResolvedBoard.boardNumber})`
                          }
                          zoomPercent={studentComponentZooms.whiteboard || 100}
                          onZoomChange={(z) =>
                            setStudentComponentZooms((p) => ({ ...p, whiteboard: z }))
                          }
                          isSpotlighted={sharedState.spotlight?.section === 'whiteboard'}
                        >
                          <div className="relative p-1.5">
                            <SharedWhiteboardCanvas
                              boardId={studentWhiteboardId}
                              boardLabel={
                                studentShowingBridge
                                  ? 'Bảng Liên Thông Xuyên Cấp'
                                  : studentInMergedCluster && studentActiveCluster
                                    ? `${studentActiveCluster.name} · Bảng chung`
                                    : `${studentResolvedBoard.boardNumber} · ${studentResolvedBoard.gradeLabel}`
                              }
                              data={wbData}
                              canDraw={activeStudentRule.allowStudentDraw}
                              canClear={false}
                              authorRole="student"
                              authorName={activeStudent.name}
                              height={250}
                              defaultToolMode={
                                governanceConfig.classroomControlPolicy.defaultWhiteboardMode
                              }
                              allowPersonalGoogleDrive={
                                governanceConfig.classroomControlPolicy.allowPersonalGoogleDrive
                              }
                              allowAiHandwritingToLatex={
                                governanceConfig.classroomControlPolicy.allowAiHandwritingToLatex
                              }
                              onOpenCalculator={
                                calcLockedForStudent ? undefined : handleOpenCalculatorFromBoard
                              }
                              onAddStroke={handleAddWhiteboardStroke}
                              onAddStrokeBatch={handleAddWhiteboardStrokeBatch}
                              onStudentBoardActivity={() => {
                                setStudentScratchpadEdited(true);
                                clientRef.current?.send({
                                  type: 'zpd:telemetry',
                                  payload: {
                                    studentId: activeStudent.id,
                                    displayName: activeStudent.name,
                                    groupId: activeStudent.inBridgeGroup ? 'bridge' : activeStudent.boardId,
                                    lastScratchpadEditAt: Date.now(),
                                    lastActiveAt: Date.now(),
                                  },
                                });
                              }}
                              onAddNote={handleAddWhiteboardNote}
                              onUndo={handleUndoWhiteboard}
                              onClear={handleClearWhiteboard}
                              onReplaceBoard={handleReplaceWhiteboard}
                            />
                            {incomingLaserCursor?.isActive &&
                              (incomingLaserCursor.blockId === 'whiteboard' ||
                                incomingLaserCursor.blockId === 'bridge') && (
                                <div
                                  className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-75"
                                  style={{
                                    left: `${incomingLaserCursor.x * 100}%`,
                                    top: `${incomingLaserCursor.y * 100}%`,
                                  }}
                                >
                                  <span className="block w-4 h-4 rounded-full bg-rose-500/35 animate-ping absolute -inset-0.5" />
                                  <span className="relative block w-3 h-3 rounded-full bg-rose-600 ring-2 ring-white shadow-md" />
                                </div>
                              )}
                          </div>
                        </ZoomableClassroomBlock>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Student 2-Tab Question Hub (Private Math Scratchpad + Shared Class Discussion Board) */}
              <MultimodalQuestionHub
                roleView="student"
                activeStudent={activeStudent}
                questions={mediaQuestions}
                onSubmitQuestion={handleSubmitMediaQuestion}
                onRouteQuestion={handleRouteMediaQuestion}
                onResolveQuestion={handleResolveMediaQuestion}
                onUpvoteQuestion={handleUpvoteQuestion}
                onAddPeerHint={handleAddPeerHint}
              />
            </section>
          )}

          {/* ================================================================= */}
          {/* MODE 3: PARENT SILENT OBSERVER & LIVE REPORT                      */}
          {/* ================================================================= */}
          {roleView === 'parent' && (
            <div className="space-y-5">
              {/* PARENT 10-SECOND REASSURANCE SUMMARY CARD (AN TÂM - KẾT QUẢ - CHIA SẺ) */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
                  <div>
                    <h2 className="font-display text-base font-bold text-[#0F2D52]">
                      Tóm Tắt An Tâm 10 Giây — Em {activeStudent.name} ({activeStudent.grade})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Quan sát thầm lặng không làm phiền con · Tự động cập nhật theo thời gian thực
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSocialSharePayload({
                        kind: 'achievement',
                        title: `${activeStudent.name} (${activeStudent.grade}) đang hoàn thành buổi học tư duy ZPD`,
                        subtitle: `Chủ đề: ${studentResolvedBoard.topicVi} · Toán Học Khai Sáng`,
                        highlightStat: `Tiến bộ rõ rệt qua phương pháp Vùng Phát Triển Gần (ZPD)`,
                        studentOrAuthorName: activeStudent.name,
                        gradeLabel: `${activeStudent.grade} · Lớp Trực tuyến ZPD`,
                        shareUrl:
                          typeof window !== 'undefined'
                            ? `${window.location.origin}/#zpd`
                            : 'https://toankhaisang.app/#zpd',
                      })
                    }
                    className="min-h-[40px] px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>Chia sẻ buổi học 1 chạm</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3.5 text-xs">
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-slate-500">1. Con đang học gì lúc này</p>
                    <p className="font-bold text-[#0F2D52]">{studentResolvedBoard.topicVi}</p>
                    <p className="text-slate-600">
                      Mục tiêu ZPD: {studentResolvedBoard.gradeLabel} ·{' '}
                      <span className="font-semibold text-emerald-700">
                        {activeStudent.zpdState === 'stuck'
                          ? 'Đang được Thầy hỗ trợ trực tiếp'
                          : 'Tập trung tốt trong vùng ZPD'}
                      </span>
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-slate-500">2. Học bạ & Kênh Zalo / Email</p>
                    <p className="font-bold text-[#0F2D52]">Báo cáo 3 tầng tự động sau buổi học</p>
                    <p className="text-slate-600">
                      Đăng ký hoặc chỉnh sửa số Zalo / Email ngay bảng bên dưới để nhận điểm & lộ trình bổ túc.
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[11px] font-semibold text-slate-500">3. Video & Hỗ trợ 2 chiều</p>
                    <p className="font-bold text-[#0F2D52]">Tối đa 2 phụ huynh cùng dự giờ</p>
                    <p className="text-slate-600">
                      Bố và Mẹ có thể theo dõi song song; video bài giảng sẽ tự gắn vào thẻ chia sẻ khi duyệt lên YouTube.
                    </p>
                  </div>
                </div>
              </div>

              <ParentObserverAndPrincipalPanel
                roleView="parent"
                boards={boards}
                students={students}
                activeStudent={activeStudent}
                questions={mediaQuestions}
                classRequests={classRequests}
                parentReports={parentReports}
                onSelectStudentId={setActiveStudentId}
                onSubmitEnrollment={handleSubmitEnrollment}
                onApproveEnrollment={handleApproveEnrollment}
                onUpdateParentReport={handleUpdateParentReport}
                onOpenShareKit={(payload) => setSocialSharePayload(payload)}
              />

              <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                <p className="text-xs font-bold text-[#0F2D52]">
                  Quan sát trực tiếp Bảng học hiện tại của con {activeStudent.name} ({activeStudent.grade}) — Chế độ chỉ xem:
                </p>
                <SharedWhiteboardCanvas
                  boardId={studentWhiteboardId}
                  boardLabel={
                    studentShowingBridge
                      ? 'Bảng Liên Thông Xuyên Cấp (Dự thính)'
                      : studentInMergedCluster && studentActiveCluster
                        ? `${studentActiveCluster.name} · Bảng chung (Dự thính)`
                        : `${studentResolvedBoard.boardNumber} · ${studentResolvedBoard.gradeLabel} (Dự thính)`
                  }
                  data={boardWhiteboards[studentWhiteboardId] || EMPTY_WHITEBOARD}
                  canDraw={false}
                  canClear={false}
                  authorRole="student"
                  authorName={currentDisplayName}
                  height={240}
                  onAddStroke={handleAddWhiteboardStroke}
                  onAddNote={handleAddWhiteboardNote}
                  onUndo={handleUndoWhiteboard}
                  onClear={handleClearWhiteboard}
                />
              </div>
            </div>
          )}

          {/* ================================================================= */}
          {/* MODE 4: PRINCIPAL OPERATIONS RADAR OR LIVE DROP-IN OBSERVATION    */}
          {/* ================================================================= */}
          {roleView === 'principal' && !principalObservingClass && (
            <ParentObserverAndPrincipalPanel
              roleView="principal"
              boards={boards}
              students={students}
              activeStudent={activeStudent}
              questions={mediaQuestions}
              classRequests={classRequests}
              parentReports={parentReports}
              onSelectStudentId={setActiveStudentId}
              onSubmitEnrollment={handleSubmitEnrollment}
              onApproveEnrollment={handleApproveEnrollment}
              onUpdateParentReport={handleUpdateParentReport}
              onEnterClassroomAsPrincipal={handleEnterClassroomAsPrincipal}
            />
          )}

          {roleView === 'principal' && principalObservingClass && (
            <div className="space-y-5">
              {/* Live 4-Board Read-Only Observation Wall for Principal Drop-In */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {boards.map((board) => {
                  const activeTier = boardTiers[board.id] || 'zpd';
                  const problem = board.tiers[activeTier];
                  const wbData = boardWhiteboards[board.id] || EMPTY_WHITEBOARD;
                  const boardStudents = students.filter((s) => s.boardId === board.id);
                  return (
                    <div
                      key={board.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                    >
                      <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#0F2D52] truncate">
                            {board.boardNumber} · {board.gradeLabel} — {board.topicVi}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {boardStudents.length} HS · {boardStudents.filter((s) => s.zpdState === 'stuck').length} HS bế tắc
                          </p>
                        </div>
                        <span className="font-mono text-[10px] font-bold text-[#C8102E] shrink-0">
                          {principalDropInMode === 'silent' ? 'DỰ GIỜ IM LẶNG' : 'HỖ TRỢ TRỰC TIẾP'}
                        </span>
                      </div>
                      <div className="p-3 space-y-2.5">
                        <div className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-xs text-[#0F2D52]">
                          <p className="font-medium">{problem.promptVi}</p>
                          <MathFormula latex={problem.formulaLatex} block />
                        </div>
                        <SharedWhiteboardCanvas
                          boardId={board.id}
                          boardLabel={`${board.boardNumber} · Dự giờ`}
                          data={wbData}
                          canDraw={false}
                          canClear={false}
                          authorRole="teacher"
                          authorName={currentDisplayName}
                          height={200}
                          compact={true}
                          onAddStroke={handleAddWhiteboardStroke}
                          onAddNote={handleAddWhiteboardNote}
                          onUndo={handleUndoWhiteboard}
                          onClear={handleClearWhiteboard}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Principal also observes live student Q&A stream */}
              <MultimodalQuestionHub
                roleView="principal"
                activeStudent={activeStudent}
                questions={mediaQuestions}
                onSubmitQuestion={handleSubmitMediaQuestion}
                onRouteQuestion={handleRouteMediaQuestion}
                onResolveQuestion={handleResolveMediaQuestion}
              />
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* RIGHT DOCK: 24/7 SOCRATIC AI TUTOR SYNCED WITH CLASSROOM JSON     */}
        {/* ================================================================= */}
        {aiOpen && (
          <aside className="xl:col-span-4 bg-white border border-slate-200 rounded-xl flex flex-col max-h-[82vh] sticky top-20 overflow-hidden">
            <div className="px-4 py-3 bg-[#F8FAFC] border-b border-slate-200">
              <div className="flex items-center justify-between gap-2">
                <p className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                  <span>Gia sư AI ZPD 24/7</span>
                </p>
                <span className="font-mono text-[10px] text-emerald-700 font-semibold">
                  JSON State v{sharedState.version}
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5">
                Tự động đọc phân phối bảng theo ZPD, nét bảng trắng, trạng thái bế tắc &amp; ComputeEngine.
              </p>
            </div>

            {/* Quick Contextual ZPD Prompts */}
            <div className="px-3.5 py-2.5 border-b border-slate-100 flex flex-wrap gap-1.5 bg-white">
              <button
                type="button"
                onClick={() =>
                  void handleSendAiQuestion(
                    undefined,
                    'Đề xuất kịch bản phân phối 3 nhóm ZPD (Độc lập, ZPD, Bế tắc) và câu hỏi giảng chung 3 phút trên Bảng Liên Thông.'
                  )
                }
                className="px-2 py-1 rounded border border-slate-200 hover:border-[#0F2D52] text-[11px] font-medium text-[#0F2D52] cursor-pointer"
              >
                Kịch bản phân phối 3 nhóm ZPD
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleSendAiQuestion(
                    undefined,
                    'Đặt 1 câu hỏi Socratic Nấc 1 trong vùng ZPD mà không lộ đáp án.'
                  )
                }
                className="px-2 py-1 rounded border border-slate-200 hover:border-[#0F2D52] text-[11px] font-medium text-[#0F2D52] cursor-pointer"
              >
                Gợi ý Socratic Nấc 1
              </button>
            </div>

            {/* Chat Stream */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 text-xs">
              {aiMessages.map((msg) => (
                <div
                  key={msg.id}
                  className={`p-3 rounded-lg leading-relaxed whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-[#0F2D52] text-white ml-6'
                      : 'bg-[#F8FAFC] border border-slate-200 text-[#0F2D52] mr-4'
                  }`}
                >
                  {msg.text}
                </div>
              ))}
              {aiLoading && (
                <div className="flex items-center gap-2 text-slate-500 text-xs">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  <span>Gia sư AI đang phân tích ZPD JSON State...</span>
                </div>
              )}
            </div>

            {/* Input Form */}
            <form
              onSubmit={(e) => void handleSendAiQuestion(e)}
              className="p-3 border-t border-slate-200 bg-[#F8FAFC] flex gap-2"
            >
              <input
                type="text"
                value={aiInput}
                onChange={(e) => setAiInput(e.target.value)}
                placeholder="Hỏi Gia sư AI về bài trên bảng..."
                className="flex-1 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
              />
              <button
                type="submit"
                disabled={aiLoading || !aiInput.trim()}
                className="h-9 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </form>
          </aside>
        )}
      </div>

      {/* ================================================================= */}
      {/* TEACHER POPUP MODAL: STUDENT BOARD + QUESTION/AUDIO + INSTANT REPLY */}
      {/* ================================================================= */}
      {roleView === 'teacher' && popupQuestion && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Popup bảng học sinh ${popupQuestion.studentName}`}
          className="fixed inset-0 z-50 bg-[#0F2D52]/70 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
        >
          <div className="w-full max-w-6xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden my-auto">
            {/* Popup Header */}
            <div className="px-5 py-3.5 bg-[#0F2D52] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-mono text-[11px] text-amber-300 font-semibold">
                  POPUP BẢNG HỌC SINH &amp; GIẢI ĐÁP TRỰC TIẾP · {popupQuestion.boardId.toUpperCase()}
                </p>
                <h2 className="font-display text-base font-bold text-white truncate">
                  {popupQuestion.studentName} ({popupQuestion.grade}) — Đọc câu hỏi, nghe ghi âm &amp; vẽ hướng dẫn trực tiếp
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPopupQuestionId(null)}
                className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 inline-flex items-center justify-center text-white cursor-pointer shrink-0"
                aria-label="Đóng popup"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 max-h-[82vh] overflow-y-auto">
              {/* Left 5 cols: Student Question + Photo + Audio + Route + Instant Reply */}
              <div className="lg:col-span-5 space-y-4 text-xs">
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#0F2D52] text-sm">
                      Câu hỏi của {popupQuestion.studentName}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {new Date(popupQuestion.createdAt).toLocaleTimeString('vi-VN')}
                    </span>
                  </div>

                  <p className="text-sm text-[#0F2D52] leading-relaxed whitespace-pre-wrap">
                    {popupQuestion.text}
                  </p>

                  {popupQuestion.imageDataUrl && (
                    <div className="space-y-1">
                      <p className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1">
                        <ImageIcon className="w-3.5 h-3.5 text-[#0F2D52]" aria-hidden="true" />
                        <span>Ảnh đề bài / vở nháp đính kèm:</span>
                      </p>
                      <img
                        src={popupQuestion.imageDataUrl}
                        alt="Ảnh đề bài của học sinh"
                        className="w-full max-h-56 object-contain rounded-lg border border-slate-200 bg-white"
                      />
                    </div>
                  )}

                  {popupQuestion.audioDataUrl && (
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 space-y-1">
                      <p className="text-[11px] font-semibold text-[#C8102E] inline-flex items-center gap-1">
                        <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Bản ghi âm giọng hỏi của học sinh:</span>
                      </p>
                      <audio controls src={popupQuestion.audioDataUrl} className="w-full h-9" />
                    </div>
                  )}
                </div>

                {/* Quick Routing Controls */}
                <div className="space-y-1.5">
                  <p className="font-semibold text-[#0F2D52]">Điều phối phạm vi giảng bài:</p>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleRouteMediaQuestion(popupQuestion.id, 'private')}
                      className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[#0F2D52] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Giảng riêng 1-1</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRouteMediaQuestion(popupQuestion.id, 'class')}
                      className="h-8 px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[#0F2D52] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Chiếu lên Bảng lớp</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRouteMediaQuestion(popupQuestion.id, 'bridge')}
                      className="h-8 px-2.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Gom lên Bảng Liên Thông</span>
                    </button>
                  </div>
                </div>

                {/* Teacher Warm Reply & Resolve Box */}
                <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2.5">
                  <label className="block space-y-1">
                    <span className="font-bold text-emerald-950 inline-flex items-center gap-1.5">
                      <Heart className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                      <span>Lời trả lời &amp; động viên gửi ngay cho {popupQuestion.studentName}:</span>
                    </span>
                    <textarea
                      rows={3}
                      value={popupFeedbackDraft}
                      onChange={(e) => setPopupFeedbackDraft(e.target.value)}
                      className="w-full p-2.5 rounded-lg border border-emerald-300 bg-white text-xs text-[#0F2D52] resize-none"
                    />
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        handleResolveMediaQuestion(
                          popupQuestion.id,
                          popupFeedbackDraft.trim() ||
                            'Thầy đã tháo gỡ nút thắt trực tiếp trên bảng cùng con!'
                        );
                        setPopupQuestionId(null);
                      }}
                      className="h-9 px-4 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Gửi trả lời &amp; Đánh dấu Đã hiểu</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right 7 cols: Student's Live AutoCAD Whiteboard */}
              <div className="lg:col-span-7 space-y-2">
                <p className="text-xs font-bold text-[#0F2D52]">
                  Bảng vẽ CAD trực tiếp của {popupQuestion.studentName} ({popupQuestion.boardId.toUpperCase()}) — Mọi nét Thầy vẽ sẽ đồng bộ tức thì lên màn hình học sinh:
                </p>
                <SharedWhiteboardCanvas
                  boardId={popupQuestion.boardId}
                  boardLabel={`Popup · ${popupQuestion.studentName} (${popupQuestion.grade})`}
                  data={boardWhiteboards[popupQuestion.boardId] || EMPTY_WHITEBOARD}
                  canDraw={true}
                  canClear={true}
                  authorRole="teacher"
                  authorName={currentDisplayName}
                  height={380}
                  defaultToolMode={
                    governanceConfig.classroomControlPolicy.defaultWhiteboardMode
                  }
                  allowPersonalGoogleDrive={
                    governanceConfig.classroomControlPolicy.allowPersonalGoogleDrive
                  }
                  allowAiHandwritingToLatex={
                    governanceConfig.classroomControlPolicy.allowAiHandwritingToLatex
                  }
                  onOpenCalculator={handleOpenCalculatorFromBoard}
                  onAddStroke={handleAddWhiteboardStroke}
                  onAddNote={handleAddWhiteboardNote}
                  onUndo={handleUndoWhiteboard}
                  onClear={handleClearWhiteboard}
                  onReplaceBoard={handleReplaceWhiteboard}
                  onExportSnapshotToReport={(bId, dataUrl, title) =>
                    handleExportBoardSnapshotToReport(
                      bId,
                      dataUrl,
                      title,
                      popupQuestion.studentId
                    )
                  }
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* VIETNAMESE MOET-APPROVED SCIENTIFIC CALCULATORS (DRAGGABLE & CORNER-DOCKABLE) */}
      <MoetCalculatorWidget
        isOpen={showMoetCalculator}
        onClose={() => setShowMoetCalculator(false)}
        restoreSignal={calcRestoreSignal}
        governanceConfig={governanceConfig}
        role={roleView}
        calculatorGateMode={sharedState.calculatorGateMode || 'FREE'}
        algebraStepVerified={studentAlgebraVerified}
        onAlgebraStepUnlocked={() => {
          setStudentAlgebraVerified(true);
          zpdClassroomStore.tools.set((prev) => ({ ...prev, algebraStepVerified: true }));
        }}
        incomingMirror={calcMirrorState}
        onBroadcastKeystroke={(payload) => {
          clientRef.current?.send({
            type: 'calc:keystroke',
            payload,
          });
        }}
        contextLabel={
          calcTargetBoardId
            ? `Bảng ${calcTargetBoardId.toUpperCase()} · ${roleView === 'student' ? activeStudent.name : currentDisplayName}`
            : roleView === 'student'
              ? `Nháp Toán của ${activeStudent.name} (${activeStudent.grade})`
              : `Bảng Giảng dạy Thầy (${(focusedBoardId || 'board-1').toUpperCase()})`
        }
        onInsertResult={(resultText) => {
          const targetBoardId =
            calcTargetBoardId ||
            (roleView === 'student' ? studentResolvedBoard.id : focusedBoardId || 'board-1');
          handleAddWhiteboardNote(targetBoardId, {
            id: `calc-note-${Date.now()}`,
            text: `Máy tính GD&ĐT: ${resultText}`,
            isFormula: true,
            x: Math.round((0.14 + Math.random() * 0.34) * 1000) / 1000,
            y: Math.round((0.18 + Math.random() * 0.36) * 1000) / 1000,
            color: '#0F2D52',
            authorName: currentDisplayName,
            authorRole: roleView === 'teacher' ? 'teacher' : 'student',
            createdAt: Date.now(),
          });
          appendActivityLog({
            category: roleView === 'student' ? 'student_activity' : 'teacher_action',
            actorName: roleView === 'student' ? activeStudent.name : currentDisplayName,
            actorRole: roleView === 'student' ? 'student' : 'teacher',
            boardLabel: targetBoardId.toUpperCase(),
            summary: `Dùng Máy tính chuẩn Bộ GD&ĐT chèn kết quả lên bảng: ${resultText}`,
          });
        }}
        onSendOxyzTo3D={(vecU, vecV) => {
          const targetBoardId =
            calcTargetBoardId ||
            (roleView === 'student' ? studentResolvedBoard.id : focusedBoardId || 'board-1');
          const baseSg = sharedState.spatialGeometry || DEFAULT_SPATIAL_GEOMETRY_STATE;
          const nextSg: SpatialGeometrySyncState = {
            ...baseSg,
            activeTab: 'oxyz',
            cameraPreset: 'oxyz_iso',
            oxyz: {
              ...baseSg.oxyz,
              vecU,
              vecV,
              showCrossProduct: true,
              showParallelogram: true,
            },
            updatedAt: new Date().toISOString(),
          };
          if (roleView === 'teacher') {
            dispatchClassroomPatch({ spatialGeometry: nextSg });
            setBoardSurfaceModes((prev) => ({ ...prev, [targetBoardId]: '3d' }));
          } else {
            setStudentView3DMode('3d');
          }
          setShowMoetCalculator(false);
        }}
      />

      {/* VIRAL ACHIEVEMENT & WEEKEND HONOR PNG SHARING MODAL */}
      <SocialShareKitModal
        isOpen={Boolean(socialSharePayload)}
        onClose={() => setSocialSharePayload(null)}
        payload={socialSharePayload}
      />

      {/* CONTEXTUAL 3-LEVEL ZPD HANDBOOK DRAWER */}
      <InteractiveZpdHandbook
        surface="frontend"
        mode="drawer"
        isOpen={showZpdHandbook}
        onClose={() => setShowZpdHandbook(false)}
        initialContextKey="zpd"
        userUid={auth.currentUser?.uid || `zpd-${roleView}`}
        userRoleLabel={roleView}
        onOpenUpgradeProposal={(contextModule) => setUpgradeProposalCtx(contextModule)}
      />

      {/* 1-CLICK WHIP BROWSER LIVE COMPOSITOR STUDIO (NO OBS) */}
      <WhipLiveStudioModal
        isOpen={showWhipStudio}
        onClose={() => setShowWhipStudio(false)}
        roomId={roomId}
        teacherName={currentDisplayName}
        initialTitle={`Lớp Học 4 Bảng ZPD · ${studentResolvedBoard.topicVi}`}
        initialGradeLabel="Đa khối Lớp 5 · 8 · 9 · 11"
        initialSharePolicy={liveBroadcast.publicSharePolicy || 'public_affiliate'}
        onSyncClassroomBroadcast={(patch) => handleUpdateBroadcast(patch)}
        onOpenPublicWatchPage={onOpenPublicLiveWatch}
      />

      {/* CONTEXTUAL UPGRADE PROPOSAL MODAL */}
      <ContextualUpgradeProposalModal
        isOpen={Boolean(upgradeProposalCtx)}
        onClose={() => setUpgradeProposalCtx(null)}
        contextSurface="frontend"
        contextModule={upgradeProposalCtx || 'Phòng học Đa bảng ZPD (#zpd)'}
        submitterName={currentDisplayName}
        submitterEmail={auth.currentUser?.email || ''}
        submitterUid={auth.currentUser?.uid || `zpd-${roleView}`}
        submitterRole={roleView === 'principal' ? 'admin' : roleView}
      />
    </div>
  );
}
