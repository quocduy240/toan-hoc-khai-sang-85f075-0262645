import type { StudentZpdState, ZpdClassroomStudent, ZpdZone } from '../data/zpdClassroomData';
import type { SpatialGeometrySyncState } from './spatialGeometry';
import type {
  SkillMasteryState,
  StudentRadarSnapshotItem,
  ZpdThresholds,
} from '../core/domain/zpdTransitionEngine';
import type { TwinProblemInstance } from '../core/domain/twinProblemGenerator';
import type {
  AudioMode,
  AudioModeSwitchPayload,
  CalculatorGateMode,
  ClassroomPhase,
  StageSyncConfigPayload,
  TeacherCursorPayload,
  TwinAssignPayload,
  TwinSubmitPayload,
  ZpdTeacherActionPayload,
  ZpdTelemetryPayload,
} from '../core/contracts/wsProtocol';
import type { CleanStageConfig } from '../core/domain/stageSanitizer';

export type ClassroomRole = 'teacher' | 'student' | 'parent' | 'principal';
export type WsPeerRole = ClassroomRole | 'clean_stage' | 'sandbox_viewer';

export type WhiteboardTool =
  | 'pen'
  | 'smart_pen'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'angle'
  | 'mindmap'
  | 'eraser';

export type WhiteboardGridStyle = 'dots' | 'grid' | 'axes' | 'blank';

export interface WhiteboardPoint {
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
}

export interface WhiteboardStroke {
  id: string;
  tool: WhiteboardTool;
  color: string;
  width: number;
  dashed?: boolean;
  points: WhiteboardPoint[];
  authorRole: 'teacher' | 'student';
  authorName: string;
  createdAt: number;
}

export interface WhiteboardNote {
  id: string;
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
  text: string;
  isFormula?: boolean;
  color: string;
  fontSize?: number;
  authorRole: 'teacher' | 'student';
  authorName: string;
  createdAt: number;
}

export interface WhiteboardMindmapNode {
  id: string;
  parentId: string | null;
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
  label: string;
  color: string;
  authorName: string;
  createdAt: number;
}

export interface WhiteboardPage {
  id: string;
  title: string;
  backgroundImageUrl?: string;
  driveSourceUrl?: string;
  gridStyle: WhiteboardGridStyle;
  strokes: WhiteboardStroke[];
  notes: WhiteboardNote[];
  mindmapNodes?: WhiteboardMindmapNode[];
}

export interface BoardWhiteboardData {
  strokes: WhiteboardStroke[];
  notes: WhiteboardNote[];
  mindmapNodes?: WhiteboardMindmapNode[];
  activePageIndex?: number;
  gridStyle?: WhiteboardGridStyle;
  backgroundImageUrl?: string;
  driveSourceUrl?: string;
  pages?: WhiteboardPage[];
}

export type DistributionTargetBoardId =
  | 'own'
  | 'board-1'
  | 'board-2'
  | 'board-3'
  | 'board-4'
  | 'bridge';

export interface ZpdDistributionRule {
  zpdLevel: StudentZpdState;
  targetBoardId: DistributionTargetBoardId;
  forcedTier: 'auto' | ZpdZone;
  minScaffoldLevel: 0 | 1 | 2 | 3;
  syncMode: 'follow-teacher' | 'independent';
  allowStudentDraw: boolean;
  broadcastNote: string;
}

export type ZpdDistributionMap = Record<StudentZpdState, ZpdDistributionRule>;

export type TeacherAudioTargetScope =
  | 'all'
  | 'board-1'
  | 'board-2'
  | 'board-3'
  | 'board-4'
  | 'bridge'
  | 'private';

export type LiveTransportMode = 'google_meet_addon' | 'cloudflare_sfu' | 'p2p_cloudflare_stun';
export type LivePublicSharePolicy = 'locked' | 'public_watch' | 'public_affiliate';
export type StreamQualityTier = '720p' | '480p' | '360p' | 'audio_only';
export type StreamQualityPreference = 'auto' | StreamQualityTier;
export type StreamDropReasonCode =
  | 'none'
  | 'offline'
  | 'ice_failed_nat'
  | 'bandwidth_congested'
  | 'p2p_overload'
  | 'ws_disconnected'
  | 'device_track_ended';

export interface StreamHealthSnapshot {
  status: 'idle' | 'healthy' | 'degraded' | 'reconnecting' | 'dropped';
  activeTier: StreamQualityTier;
  preference: StreamQualityPreference;
  rttMs: number | null;
  packetLossPct: number;
  jitterMs: number;
  bitrateKbps: number;
  fps: number;
  dropReasonCode: StreamDropReasonCode;
  dropReasonVi: string;
  reconnectAttempt: number;
  maxReconnectAttempts: number;
  nextReconnectSec: number;
  lastUpdatedMs: number;
}

export interface RoomCapacityScenario {
  targetStudents: 25 | 30 | 40;
  recommendedTransport: LiveTransportMode;
  p2pUploadMbps: number;
  sfuUploadMbps: number;
  meetUploadMbps: number;
  canHandleNow: boolean;
  verdictVi: string;
  actionLabelVi: string;
}

export interface RoomCapacitySnapshot {
  roomId: string;
  maxStudentsPerRoom: number;
  connectedPeers: number;
  activeStudents: number;
  activeTeachers: number;
  activeParents: number;
  currentTransportMode: LiveTransportMode;
  recommendedTransportMode: LiveTransportMode;
  loadStatus: 'safe' | 'elevated' | 'scale_recommended';
  largeClassMode: boolean;
  streamQualityPolicy: StreamQualityPreference;
  wsBackpressureDrops: number;
  cloudflareReadiness: {
    stunFree: boolean;
    turnReady: boolean;
    sfuReady: boolean;
    streamLiveReady: boolean;
    googleMeetReady: boolean;
  };
  scaleScenarios: RoomCapacityScenario[];
  advisoryVi: string;
  updatedAt: string;
}

export interface TeacherLiveBroadcastState {
  audioScope: TeacherAudioTargetScope;
  privateStudentId: string | null;
  cameraOn: boolean;
  micOn: boolean;
  screenSharing: boolean;
  pinnedQuestionId: string | null;
  pinnedBoardScope: 'private' | 'class' | 'bridge' | null;
  transportMode?: LiveTransportMode;
  publicSharePolicy?: LivePublicSharePolicy;
  hideStudentsInLivestream?: boolean;
  livestreamActive?: boolean;
  largeClassMode?: boolean;
  streamQualityPolicy?: StreamQualityPreference;
  publicWatchUrl?: string;
  youtubeLiveUrl?: string;
  facebookLiveUrl?: string;
  meetRoomUrl?: string;
}

export interface PeerQuestionHint {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: 'student' | 'teacher';
  grade: string;
  text: string;
  anonymous?: boolean;
  approved?: boolean;
  approvedBy?: string;
  createdAt: string;
}

export interface MediaQuestionItem {
  id: string;
  studentId: string;
  studentName: string;
  grade: string;
  boardId: string;
  text: string;
  imageDataUrl?: string;
  sketchSnapshotUrl?: string;
  audioDataUrl?: string;
  sharedToClassBoard?: boolean;
  upvoterIds?: string[];
  peerHints?: PeerQuestionHint[];
  status: 'pending' | 'presenting_private' | 'presenting_class' | 'presenting_shared' | 'resolved';
  readByTeacher?: boolean;
  teacherFeedback?: string;
  createdAt: string;
  resolvedAt?: string;
}

export type SpotlightSectionKey = 'problem' | 'graph' | 'whiteboard' | 'scaffold' | 'bridge';

export interface WorkspaceSpotlightState {
  boardId: string;
  section: SpotlightSectionKey;
  label: string;
  teacherName: string;
  updatedAt: string;
}

export interface PrincipalWhisperMessage {
  id: string;
  fromName: string;
  fromTitle: string;
  text: string;
  targetBoardId?: string;
  createdAt: string;
}

export type TeacherLayoutPresetId = 'focus_single' | 'grid_4_zpd' | 'qa_grading';

export interface TeacherWorkspaceLayout {
  teacherKey: string;
  preset: TeacherLayoutPresetId;
  showVideoStage: boolean;
  showQuestionQueue: boolean;
  showDistributionMatrix: boolean;
  showAiSidebar: boolean;
  showWarmReport: boolean;
  orderMode: 'boardFirst' | 'graphFirst';
  componentZooms: Record<string, number>;
  updatedAt: string;
}

export const DEFAULT_TEACHER_WORKSPACE_LAYOUT: TeacherWorkspaceLayout = {
  teacherKey: 'default-teacher',
  preset: 'grid_4_zpd',
  showVideoStage: true,
  showQuestionQueue: true,
  showDistributionMatrix: true,
  showAiSidebar: true,
  showWarmReport: true,
  orderMode: 'boardFirst',
  componentZooms: {
    problem: 100,
    graph: 100,
    whiteboard: 100,
    scaffold: 100,
    bridge: 100,
  },
  updatedAt: '2026-11-26T00:00:00.000Z',
};

export interface ParentNotificationPreference {
  studentId: string;
  studentName?: string;
  parentName?: string;
  zaloPhone: string;
  email: string;
  receiveSessionReport: boolean;
  receiveTranscript: boolean;
  receiveUrgentZpdAlert: boolean;
  frequency: 'every_session' | 'weekly_digest';
  isRegistered: boolean;
  updatedAt: string;
}

export interface SessionMindmapNode {
  id: string;
  stage: 'start' | 'bottleneck' | 'breakthrough' | 'practice';
  title: string;
  detail: string;
  formula?: string;
}

export interface SessionMultimediaDigest {
  generatedAt: string;
  studentName: string;
  grade: string;
  topicTitle: string;
  teacherName: string;
  youtubeUrl?: string;
  youtubeTitle?: string;
  multimediaSummary: string;
  parentEncouragementTip: string;
  coreConcepts: Array<{
    title: string;
    formulaLatex: string;
    plainExplanation: string;
    commonMistakeFixed: string;
  }>;
  mindmapNodes: SessionMindmapNode[];
  socialCaptions: {
    facebook: string;
    zalo: string;
    tiktok: string;
    instagram: string;
  };
  aiSource: 'gemini-4-hydrogen' | 'structured-fallback';
}

export interface NewStudentAdaptationCard {
  studentId: string;
  studentName: string;
  grade: string;
  sessionNumber: number; // Buổi 1..4
  adaptationLevel: 'good' | 'watching' | 'needs_care';
  zpdState: StudentZpdState;
  boardInteractions: number;
  parentObserving: boolean;
  note: string;
}

export interface PrincipalClassRadarItem {
  id: string;
  roomId: string;
  classCode: string;
  className: string;
  gradeRange: string;
  subjectTopic: string;
  teacherName: string;
  teacherEmail: string;
  timeframe: 'live' | 'upcoming' | 'scheduled';
  scheduleDateLabel: string;
  timeWindowLabel: string;
  startTimestampMs: number;
  onlineStudents: number;
  totalStudents: number;
  parentObserversCount: number;
  stuckCount: number;
  pendingQuestionsCount: number;
  newStudents: NewStudentAdaptationCard[];
  hasYoutubeRecording: boolean;
  youtubeUrl?: string;
  isLiveRoomActive: boolean;
}

export interface PrincipalObservationRecord {
  id: string;
  roomId: string;
  className: string;
  teacherName: string;
  observerName: string;
  observerTitle: string;
  mode: 'silent' | 'active';
  scores: {
    zpdDifferentiation: number; // 1..5
    studentEngagement: number; // 1..5
    scaffoldClarity: number; // 1..5
    newStudentCare: number; // 1..5
  };
  strengths: string;
  recommendations: string;
  newStudentFollowUp: string;
  createdAt: string;
}

export interface ClassEnrollmentRequest {
  id: string;
  studentName: string;
  studentEmail?: string;
  grade: string;
  preferredTeacher: string;
  topicStuck: string;
  requestedSlot: string;
  assignedBoardId: 'board-1' | 'board-2' | 'board-3' | 'board-4';
  status: 'pending' | 'approved' | 'assigned_room';
  principalNote: string;
  createdAt: string;
}

export interface StudentSessionReport {
  studentId: string;
  studentName: string;
  grade: string;
  initialZpd: StudentZpdState;
  currentZpd: StudentZpdState;
  questionsAsked: number;
  questionsResolved: number;
  scaffoldUsed: number;
  computeEnginePassed: boolean;
  teacherWarmNote: string;
  nextPracticeSuggestion: string;
  boardSnapshotUrl?: string;
  boardSnapshotTitle?: string;
  updatedAt: string;
}

export interface ClassroomPeer {
  peerId: string;
  role: ClassroomRole;
  displayName: string;
  studentId?: string;
  zpdLevel?: StudentZpdState;
  mediaActive?: boolean;
  silentObserver?: boolean;
  joinedAt: string;
}

export interface CalcMirrorKeystroke {
  mirrorActive: boolean;
  teacherName: string;
  modelId: string;
  modelName: string;
  keyLabel: string;
  expression: string;
  resultText: string;
  angleMode: 'DEG' | 'RAD';
  sequence: string[];
  timestampMs: number;
}

export interface HandRaiseEntry {
  studentId: string;
  studentName: string;
  grade: string;
  boardId: string;
  raisedAtMs: number;
  reason?: string;
}

export interface ActiveEmergencySpeaker {
  studentId: string;
  studentName: string;
  grade: string;
  startedAtMs: number;
  expiresAtMs: number;
  reason?: string;
}

export interface MicGovernanceState {
  masterMuteStudents: boolean;
  allowedStudentIds: string[];
  handRaiseQueue: HandRaiseEntry[];
  emergencySpeaker: ActiveEmergencySpeaker | null;
  emergencyCooldownUntilByStudent: Record<string, number>;
  emergencyCooldownMinutes: number; // 0 = chỉ mở lại khi Giáo viên cấp phép
  emergencyMaxDurationSec: number; // Mặc định 20s tự trả mic về Thầy
  emergencyEnabled: boolean;
  lastEventNote: string;
}

export const DEFAULT_MIC_GOVERNANCE: MicGovernanceState = {
  masterMuteStudents: true,
  allowedStudentIds: [],
  handRaiseQueue: [],
  emergencySpeaker: null,
  emergencyCooldownUntilByStudent: {},
  emergencyCooldownMinutes: 5,
  emergencyMaxDurationSec: 20,
  emergencyEnabled: true,
  lastEventNote: 'Chế độ Trật tự: Học sinh giơ tay chờ Thầy cấp Mic (có 1 lượt Mic khẩn cấp).',
};

export type BaseBoardId = 'board-1' | 'board-2' | 'board-3' | 'board-4';
export type BoardClusterId = 'cluster-1' | 'cluster-2' | 'cluster-3' | 'cluster-4';
export type BoardClusterColorTone = 'navy' | 'crimson' | 'emerald' | 'amber';

export interface BoardCluster {
  id: BoardClusterId;
  name: string;
  boardIds: BaseBoardId[];
  activeProblemBoardId: BaseBoardId;
  colorTone: BoardClusterColorTone;
}

export interface SavedClusterPreset {
  id: string;
  name: string;
  description?: string;
  groups: BaseBoardId[][];
  createdAt: string;
}

export interface BoardMetaOverride {
  gradeLabel?: string;
  topicVi?: string;
}

export interface AiClusterSuggestion {
  id: string;
  title: string;
  rationale: string;
  focusTopic: string;
  groups: BaseBoardId[][];
  modelUsed: 'gemini-4-hydrogen' | 'zpd-heuristic-fallback';
  generatedAt: string;
}

export interface SharedClassroomState {
  roomId: string;
  version: number;
  teacherName: string;
  focusedBoardId: string | null;
  bridgeActive: boolean;
  bridgeScaffoldStep: 0 | 1 | 2 | 3;
  slopeParam: number;
  interceptParam: number;
  tangentX: number;
  boardTiers: Record<string, ZpdZone>;
  boardClusters: BoardCluster[];
  savedClusterPresets: SavedClusterPreset[];
  boardMetaOverrides: Record<string, BoardMetaOverride>;
  zpdDistribution: ZpdDistributionMap;
  boardWhiteboards: Record<string, BoardWhiteboardData>;
  students: ZpdClassroomStudent[];
  liveBroadcast: TeacherLiveBroadcastState;
  micGovernance: MicGovernanceState;
  spotlight: WorkspaceSpotlightState | null;
  mediaQuestions: MediaQuestionItem[];
  classRequests: ClassEnrollmentRequest[];
  parentReports: Record<string, StudentSessionReport>;
  spatialGeometry?: SpatialGeometrySyncState;
  calculatorGateMode?: CalculatorGateMode;
  classroomPhase?: ClassroomPhase;
  radarThresholds?: ZpdThresholds;
  activeTwinByStudent?: Record<string, TwinProblemInstance | null>;
  skillMasteryByStudent?: Record<string, SkillMasteryState>;
  audioMode?: AudioMode;
  stageConfig?: CleanStageConfig;
  updatedAt: string;
}

export const DEFAULT_ZPD_DISTRIBUTION: ZpdDistributionMap = {
  independent: {
    zpdLevel: 'independent',
    targetBoardId: 'own',
    forcedTier: 'stretch',
    minScaffoldLevel: 0,
    syncMode: 'independent',
    allowStudentDraw: true,
    broadcastNote:
      'Trạm Thử thách (Tự chủ TL0): Thử sức tầng Bước đệm mở rộng trên bảng lớp riêng và ghi lập luận lên bảng trắng.',
  },
  in_zpd: {
    zpdLevel: 'in_zpd',
    targetBoardId: 'own',
    forcedTier: 'zpd',
    minScaffoldLevel: 1,
    syncMode: 'follow-teacher',
    allowStudentDraw: true,
    broadcastNote:
      'Trạm Chinh phục (Vùng ZPD): Đồng bộ đồ thị & bảng viết cùng Giáo viên, mở sẵn Trợ lực nấc 1/3.',
  },
  stuck: {
    zpdLevel: 'stuck',
    targetBoardId: 'bridge',
    forcedTier: 'zpd',
    minScaffoldLevel: 2,
    syncMode: 'follow-teacher',
    allowStudentDraw: false,
    broadcastNote:
      'Trạm Khởi động (Đường băng): Đã đồng bộ sang Bảng Cầu nối Tri thức Xuyên cấp — theo dõi nét giảng trực tiếp của Thầy/Cô.',
  },
};

export const DEFAULT_LIVE_BROADCAST: TeacherLiveBroadcastState = {
  audioScope: 'all',
  privateStudentId: null,
  cameraOn: false,
  micOn: false,
  screenSharing: false,
  pinnedQuestionId: null,
  pinnedBoardScope: null,
  transportMode: 'google_meet_addon',
  publicSharePolicy: 'locked',
  hideStudentsInLivestream: true,
  livestreamActive: false,
  largeClassMode: false,
  streamQualityPolicy: 'auto',
  publicWatchUrl: 'https://toankhaisang.app/#zpd?watch=live',
  youtubeLiveUrl: 'https://www.youtube.com/@ToanHocKhaiSang/live',
  facebookLiveUrl: 'https://www.facebook.com/toanhockhaisang/live',
  meetRoomUrl: 'https://meet.google.com/new',
};

export const INITIAL_CLASS_REQUESTS: ClassEnrollmentRequest[] = [
  {
    id: 'req-zpd-1',
    studentName: 'Lê Hoàng Bách',
    grade: 'Lớp 8',
    preferredTeacher: 'ThS. Nguyễn Minh Khôi',
    topicStuck: 'Em chưa hiểu cách tìm hệ số góc a của đường thẳng đi qua 2 điểm và ý nghĩa hình học.',
    requestedSlot: 'Tối Thứ 3 & Thứ 5 (19:30 – 21:00)',
    assignedBoardId: 'board-2',
    status: 'pending',
    principalNote: '',
    createdAt: '2026-11-24T08:15:00.000Z',
  },
  {
    id: 'req-zpd-2',
    studentName: 'Phạm Thảo Vy',
    grade: 'Lớp 11',
    preferredTeacher: 'ThS. Nguyễn Minh Khôi',
    topicStuck: 'Em thường nhầm dấu khi lập phương trình tiếp tuyến tại điểm M(x₀; y₀) trên parabol.',
    requestedSlot: 'Tối Thứ 3 & Thứ 5 (19:30 – 21:00)',
    assignedBoardId: 'board-4',
    status: 'approved',
    principalNote: 'Hiệu trưởng duyệt ghép ca liên thông Lớp 5–11 cùng Thầy Khôi.',
    createdAt: '2026-11-24T09:00:00.000Z',
  },
];

export const INITIAL_MEDIA_QUESTIONS: MediaQuestionItem[] = [
  {
    id: 'mq-seed-1',
    studentId: 'stu-3',
    studentName: 'Trần Minh Quân',
    grade: 'Lớp 8',
    boardId: 'board-2',
    text: 'Thầy ơi, em tính độ dốc đường thẳng đi qua A(1;1) và B(3;5) ra 1/2 nhưng máy báo chưa khớp. Em chụp phần nháp bị chia ngược Δx/Δy ạ.',
    sharedToClassBoard: true,
    upvoterIds: ['stu-4', 'stu-6'],
    peerHints: [
      {
        id: 'ph-seed-1',
        authorId: 'stu-4',
        authorName: 'Lê Ngọc Anh',
        authorRole: 'student',
        grade: 'Lớp 8',
        text: 'Quân nhớ câu thần chú của thầy: Tung trên — Hoành dưới (Δy chia Δx), nên (5-1)/(3-1) = 4/2 = 2 nhé!',
        createdAt: '2026-11-24T12:12:00.000Z',
      },
    ],
    status: 'pending',
    createdAt: '2026-11-24T12:10:00.000Z',
  },
  {
    id: 'mq-seed-2',
    studentId: 'stu-7',
    studentName: 'Võ Gia Huy',
    grade: 'Lớp 11',
    boardId: 'board-4',
    text: 'Thầy giảng giúp em vì sao đạo hàm f\'(x₀) lại chính là hệ số góc tiếp tuyến? Em mới học thuộc công thức chứ chưa thấy hình ảnh trực quan.',
    sharedToClassBoard: true,
    upvoterIds: ['stu-8'],
    peerHints: [],
    status: 'pending',
    createdAt: '2026-11-24T12:14:00.000Z',
  },
];

export function createInitialParentReports(
  students: ZpdClassroomStudent[]
): Record<string, StudentSessionReport> {
  const reports: Record<string, StudentSessionReport> = {};
  for (const s of students) {
    reports[s.id] = {
      studentId: s.id,
      studentName: s.name,
      grade: s.grade,
      initialZpd: s.zpdState,
      currentZpd: s.zpdState,
      questionsAsked: s.zpdState === 'stuck' ? 1 : 0,
      questionsResolved: s.zpdState === 'independent' ? 1 : 0,
      scaffoldUsed: s.scaffoldLevel,
      computeEnginePassed: s.zpdState === 'independent',
      teacherWarmNote:
        s.zpdState === 'independent'
          ? `Con ${s.name} tiếp cận bài rất chủ động và tự tin lập luận. Thầy đã mở bài bước đệm nâng cao để khơi mở thêm niềm vui khám phá Toán cho con.`
          : s.zpdState === 'in_zpd'
            ? `Con ${s.name} đang tư duy rất tích cực trong Vùng Phát Triển Gần. Chỉ cần một câu gợi mở đúng lúc là con tự tìm ra hướng biến đổi — ba mẹ hãy động viên con nhé.`
            : `Hôm nay con ${s.name} có một nút thắt nhỏ ở phần "${s.stuckReasonVi}". Thầy đang kiên nhẫn đồng hành riêng và liên kết lại kiến thức gốc để con thấy Toán thật nhẹ nhàng, dễ hiểu.`,
      nextPracticeSuggestion:
        s.zpdState === 'stuck'
          ? 'Ôn lại 10 phút hình ảnh trực quan trên đồ thị cùng Gia sư AI Socratic (Nấc 1).'
          : 'Luyện thêm 2 bài tương tự trên Bàn học ZPD trong tuần để khắc sâu bản chất.',
      updatedAt: new Date().toISOString(),
    };
  }
  return reports;
}

export function createEmptyPage(index = 1, title?: string): WhiteboardPage {
  return {
    id: `pg-${index}-${Math.random().toString(36).slice(2, 6)}`,
    title: title || `Trang ${index}`,
    gridStyle: 'dots',
    strokes: [],
    notes: [],
  };
}

export function createEmptyWhiteboards(): Record<string, BoardWhiteboardData> {
  const mk = (): BoardWhiteboardData => ({
    strokes: [],
    notes: [],
    activePageIndex: 0,
    gridStyle: 'dots',
    pages: [{ id: 'pg-1', title: 'Trang 1 · Bảng chính', gridStyle: 'dots', strokes: [], notes: [] }],
  });
  return {
    'board-1': mk(),
    'board-2': mk(),
    'board-3': mk(),
    'board-4': mk(),
    'cluster-1': mk(),
    'cluster-2': mk(),
    'cluster-3': mk(),
    'cluster-4': mk(),
    bridge: mk(),
  };
}

export type WebRtcSignalPayload = {
  targetPeerId: string;
  signalType: 'offer' | 'answer' | 'ice';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

export type ClientWsEvent =
  | {
      type: 'presence:identify';
      payload: {
        role: ClassroomRole;
        displayName: string;
        studentId?: string;
        zpdLevel?: StudentZpdState;
        mediaActive?: boolean;
        silentObserver?: boolean;
        idToken?: string;
      };
    }
  | {
      type: 'distribution:update';
      payload: {
        zpdLevel: StudentZpdState;
        patch: Partial<ZpdDistributionRule>;
      };
    }
  | {
      type: 'distribution:replace_all';
      payload: {
        zpdDistribution: ZpdDistributionMap;
        bridgeActive?: boolean;
      };
    }
  | {
      type: 'classroom:patch';
      payload: Partial<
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
      >;
    }
  | {
      type: 'broadcast:update';
      payload: Partial<TeacherLiveBroadcastState>;
    }
  | {
      type: 'question:submit';
      payload: {
        question: Omit<MediaQuestionItem, 'status' | 'createdAt'>;
      };
    }
  | {
      type: 'question:route';
      payload: {
        questionId: string;
        mode: 'private' | 'class' | 'bridge';
      };
    }
  | {
      type: 'question:resolve';
      payload: {
        questionId: string;
        teacherFeedback: string;
      };
    }
  | {
      type: 'enrollment:submit';
      payload: {
        request: Omit<ClassEnrollmentRequest, 'id' | 'status' | 'principalNote' | 'createdAt'>;
      };
    }
  | {
      type: 'enrollment:approve';
      payload: {
        requestId: string;
        assignedBoardId: 'board-1' | 'board-2' | 'board-3' | 'board-4';
        principalNote: string;
        addToLiveRoom: boolean;
      };
    }
  | {
      type: 'report:update';
      payload: {
        studentId: string;
        teacherWarmNote: string;
        nextPracticeSuggestion: string;
        boardSnapshotUrl?: string;
        boardSnapshotTitle?: string;
      };
    }
  | {
      type: 'question:mark_read';
      payload: {
        questionId: string;
      };
    }
  | {
      type: 'whiteboard:replace_board';
      payload: {
        boardId: string;
        board: BoardWhiteboardData;
      };
    }
  | {
      type: 'webrtc:signal';
      payload: WebRtcSignalPayload;
    }
  | {
      type: 'whiteboard:add_stroke';
      payload: {
        boardId: string;
        stroke: WhiteboardStroke;
      };
    }
  | {
      type: 'whiteboard:add_stroke_batch';
      payload: {
        boardId: string;
        strokes: WhiteboardStroke[];
      };
    }
  | {
      type: 'whiteboard:add_note';
      payload: {
        boardId: string;
        note: WhiteboardNote;
      };
    }
  | {
      type: 'whiteboard:undo';
      payload: {
        boardId: string;
      };
    }
  | {
      type: 'whiteboard:clear';
      payload: {
        boardId: string;
      };
    }
  | {
      type: 'session:hydrate';
      payload: {
        state: SharedClassroomState;
      };
    }
  | {
      type: 'calc:keystroke';
      payload: Omit<CalcMirrorKeystroke, 'teacherName' | 'timestampMs'>;
    }
  | {
      type: 'mic:teacher_set_policy';
      payload: Partial<
        Pick<
          MicGovernanceState,
          | 'masterMuteStudents'
          | 'emergencyCooldownMinutes'
          | 'emergencyMaxDurationSec'
          | 'emergencyEnabled'
        >
      >;
    }
  | {
      type: 'mic:teacher_mute_all';
      payload?: Record<string, never>;
    }
  | {
      type: 'mic:teacher_grant_student';
      payload: {
        studentId: string;
        studentName?: string;
      };
    }
  | {
      type: 'mic:teacher_revoke_student';
      payload: {
        studentId: string;
      };
    }
  | {
      type: 'mic:teacher_reset_emergency';
      payload: {
        studentId: string;
      };
    }
  | {
      type: 'mic:student_raise_hand';
      payload: {
        studentId: string;
        studentName: string;
        grade: string;
        boardId: string;
        reason?: string;
      };
    }
  | {
      type: 'mic:student_lower_hand';
      payload: {
        studentId: string;
      };
    }
  | {
      type: 'mic:student_trigger_emergency';
      payload: {
        studentId: string;
        studentName: string;
        grade: string;
        reason?: string;
      };
    }
  | {
      type: 'question:upvote';
      payload: {
        questionId: string;
        studentId: string;
      };
    }
  | {
      type: 'question:peer_hint';
      payload: {
        questionId: string;
        authorId: string;
        authorName: string;
        grade: string;
        text: string;
        anonymous?: boolean;
      };
    }
  | {
      type: 'question:peer_hint_approve';
      payload: {
        questionId: string;
        hintId: string;
        approved: boolean;
      };
    }
  | {
      type: 'workspace:spotlight';
      payload: {
        spotlight: Omit<WorkspaceSpotlightState, 'teacherName' | 'updatedAt'> | null;
      };
    }
  | {
      type: 'principal:whisper';
      payload: {
        fromTitle?: string;
        text: string;
        targetBoardId?: string;
      };
    }
  | {
      type: 'geometry3d:sync';
      payload: {
        presetId?: string;
        azimuth?: number;
        elevation?: number;
        sliceRatio?: number;
        showLabels?: boolean;
        updatedBy?: string;
      };
    }
  | {
      type: 'audio:route';
      payload: {
        target: ZpdAudioRouteTarget;
        label?: string;
        allowedSpeakerPeerIds?: string[];
      };
    }
  | {
      type: 'sfu:track_announce';
      payload: {
        sessionId: string;
        trackNames: string[];
        role?: ClassroomRole;
        displayName?: string;
        clusterId?: string;
        hasAudio?: boolean;
        hasVideo?: boolean;
      };
    }
  | {
      type: 'sfu:track_remove';
      payload: Record<string, never>;
    }
  | {
      type: 'hand:toggle';
      payload: {
        raised: boolean;
        targetPeerId?: string;
        displayName?: string;
        studentId?: string;
        clusterId?: string;
      };
    }
  | {
      type: 'zpd:telemetry';
      payload: ZpdTelemetryPayload;
    }
  | {
      type: 'zpd:teacher_action';
      payload: ZpdTeacherActionPayload;
    }
  | {
      type: 'twin:assign';
      payload: TwinAssignPayload;
    }
  | {
      type: 'twin:submit';
      payload: TwinSubmitPayload;
    }
  | {
      type: 'teacher:cursor';
      payload: TeacherCursorPayload;
    }
  | {
      type: 'audio:mode_switch';
      payload: AudioModeSwitchPayload;
    }
  | {
      type: 'stage:sync_config';
      payload: StageSyncConfigPayload;
    }
  | {
      type: 'ws:ping';
      payload: {
        sentAtMs: number;
      };
    };

export type ZpdAudioRouteTarget =
  | 'all'
  | 'cluster-1'
  | 'cluster-2'
  | 'cluster-3'
  | 'cluster-4'
  | 'bridge';

export interface ZpdAudioRouteState {
  target: ZpdAudioRouteTarget;
  label: string;
  allowedSpeakerPeerIds: string[];
  updatedBy: string;
  updatedAt: string;
}

export interface SfuPublishedTrackEntry {
  peerId: string;
  sessionId: string;
  trackNames: string[];
  role: string;
  displayName: string;
  clusterId?: string;
  hasAudio: boolean;
  hasVideo: boolean;
  updatedAt: string;
}

export interface RaisedHandEntry {
  peerId: string;
  displayName: string;
  studentId?: string;
  clusterId?: string;
  raisedAt: string;
}

export type ServerWsEvent =
  | {
      type: 'session:init';
      payload: {
        peerId: string;
        state: SharedClassroomState;
        peers: ClassroomPeer[];
        audioRoute?: ZpdAudioRouteState;
        sfuTracks?: SfuPublishedTrackEntry[];
        raisedHands?: RaisedHandEntry[];
      };
    }
  | {
      type: 'presence:update';
      payload: {
        peers: ClassroomPeer[];
      };
    }
  | {
      type: 'distribution:updated';
      payload: {
        version: number;
        zpdDistribution: ZpdDistributionMap;
        bridgeActive: boolean;
        updatedAt: string;
      };
    }
  | {
      type: 'classroom:patched';
      payload: {
        version: number;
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
            | 'audioMode'
            | 'stageConfig'
          >
        >;
        updatedAt: string;
      };
    }
  | {
      type: 'broadcast:updated';
      payload: {
        version: number;
        liveBroadcast: TeacherLiveBroadcastState;
        updatedAt: string;
      };
    }
  | {
      type: 'questions:updated';
      payload: {
        version: number;
        mediaQuestions: MediaQuestionItem[];
        liveBroadcast?: TeacherLiveBroadcastState;
        students?: ZpdClassroomStudent[];
        parentReports?: Record<string, StudentSessionReport>;
        bridgeActive?: boolean;
        updatedAt: string;
      };
    }
  | {
      type: 'enrollments:updated';
      payload: {
        version: number;
        classRequests: ClassEnrollmentRequest[];
        students?: ZpdClassroomStudent[];
        parentReports?: Record<string, StudentSessionReport>;
        updatedAt: string;
      };
    }
  | {
      type: 'reports:updated';
      payload: {
        version: number;
        parentReports: Record<string, StudentSessionReport>;
        updatedAt: string;
      };
    }
  | {
      type: 'webrtc:signal';
      payload: {
        fromPeerId: string;
        fromRole: ClassroomRole;
        fromName: string;
        signalType: 'offer' | 'answer' | 'ice';
        sdp?: RTCSessionDescriptionInit;
        candidate?: RTCIceCandidateInit;
      };
    }
  | {
      type: 'whiteboard:stroke_added';
      payload: {
        version: number;
        boardId: string;
        stroke: WhiteboardStroke;
        updatedAt: string;
      };
    }
  | {
      type: 'whiteboard:note_added';
      payload: {
        version: number;
        boardId: string;
        note: WhiteboardNote;
        updatedAt: string;
      };
    }
  | {
      type: 'whiteboard:board_replaced';
      payload: {
        version: number;
        boardId: string;
        board: BoardWhiteboardData;
        updatedAt: string;
      };
    }
  | {
      type: 'session:hydrated';
      payload: {
        state: SharedClassroomState;
      };
    }
  | {
      type: 'calc:keystroke';
      payload: CalcMirrorKeystroke;
    }
  | {
      type: 'mic:governance_updated';
      payload: {
        version: number;
        micGovernance: MicGovernanceState;
        updatedAt: string;
      };
    }
  | {
      type: 'workspace:spotlight_updated';
      payload: {
        version: number;
        spotlight: WorkspaceSpotlightState | null;
        updatedAt: string;
      };
    }
  | {
      type: 'principal:whisper_received';
      payload: PrincipalWhisperMessage;
    }
  | {
      type: 'ws:pong';
      payload: {
        sentAtMs: number;
        serverTimeMs: number;
        connectedPeers: number;
      };
    }
  | {
      type: 'geometry3d:synced';
      payload: {
        version: number;
        geometry3d: {
          presetId?: string;
          azimuth?: number;
          elevation?: number;
          sliceRatio?: number;
          showLabels?: boolean;
          updatedBy?: string;
          updatedAt?: string;
        };
        updatedAt: string;
      };
    }
  | {
      type: 'audio:routed';
      payload: {
        version: number;
        audioRoute: ZpdAudioRouteState;
        updatedAt: string;
      };
    }
  | {
      type: 'sfu:tracks_updated';
      payload: {
        version: number;
        tracks: SfuPublishedTrackEntry[];
        updatedAt: string;
      };
    }
  | {
      type: 'hand:updated';
      payload: {
        version: number;
        raisedHands: RaisedHandEntry[];
        updatedAt: string;
      };
    }
  | {
      type: 'whiteboard:strokes_batched';
      payload: {
        version: number;
        boardId: string;
        strokes: WhiteboardStroke[];
        updatedAt: string;
      };
    }
  | {
      type: 'zpd:radar_snapshot';
      payload: {
        roomId: string;
        thresholds: ZpdThresholds;
        students: StudentRadarSnapshotItem[];
        counts: {
          RED: number;
          GREEN: number;
          BLUE: number;
          OFFLINE: number;
        };
        updatedAt: string;
      };
    }
  | {
      type: 'twin:assigned';
      payload: {
        studentId: string;
        problem: TwinProblemInstance;
        masteryState: SkillMasteryState;
        updatedAt: string;
      };
    }
  | {
      type: 'twin:result';
      payload: {
        studentId: string;
        problemId: string;
        passed: boolean;
        masteryState: SkillMasteryState;
        unlockFallbackTL1: boolean;
        feedbackVi: string;
        updatedAt: string;
      };
    }
  | {
      type: 'teacher:cursor';
      payload: TeacherCursorPayload;
    }
  | {
      type: 'audio:mode_switched';
      payload: {
        version: number;
        audioMode: AudioMode;
        switchedBy: string;
        updatedAt: string;
      };
    }
  | {
      type: 'stage:config_updated';
      payload: {
        version: number;
        stageConfig: CleanStageConfig;
        updatedAt: string;
      };
    }
  | {
      type: 'ws:error';
      payload: {
        code: string;
        message: string;
      };
    }
  | {
      type: 'error';
      payload: {
        message: string;
      };
    };
