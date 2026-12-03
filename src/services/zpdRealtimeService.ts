import { doc, getDoc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { getCurrentFirebaseIdToken } from './authFetch';
import {
  INITIAL_ZPD_BOARDS,
  INITIAL_ZPD_STUDENTS,
  type StudentZpdState,
  type ZpdClassroomStudent,
} from '../data/zpdClassroomData';
import {
  DEFAULT_LIVE_BROADCAST,
  DEFAULT_MIC_GOVERNANCE,
  DEFAULT_ZPD_DISTRIBUTION,
  INITIAL_CLASS_REQUESTS,
  INITIAL_MEDIA_QUESTIONS,
  createEmptyWhiteboards,
  createInitialParentReports,
  type BoardMetaOverride,
  type BoardWhiteboardData,
  type CalcMirrorKeystroke,
  type ClassEnrollmentRequest,
  type ClassroomPeer,
  type ClassroomRole,
  type ClientWsEvent,
  type PrincipalWhisperMessage,
  type SavedClusterPreset,
  type ServerWsEvent,
  type SharedClassroomState,
  type WsPeerRole,
  type ZpdDistributionMap,
} from '../types/zpdWhiteboard';
import { DEFAULT_CLEAN_STAGE_CONFIG, type CleanStageConfig } from '../core/domain/stageSanitizer';
import type { AudioMode, TeacherCursorPayload } from '../core/contracts/wsProtocol';
import {
  DEFAULT_SAVED_CLUSTER_PRESETS,
  createDefaultFourClusters,
  sanitizeBoardClusters,
} from '../utils/boardClusterUtils';
import {
  DEFAULT_ZPD_THRESHOLDS,
  type SkillMasteryState,
  type StudentRadarSnapshotItem,
  type ZpdThresholds,
} from '../core/domain/zpdTransitionEngine';
import type { TwinProblemInstance } from '../core/domain/twinProblemGenerator';

export type RealtimeConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export function createDefaultSharedClassroomState(roomId = 'tks-zpd-room-1'): SharedClassroomState {
  const initialStudents = INITIAL_ZPD_STUDENTS.map((s) => ({ ...s }));
  return {
    roomId,
    version: 1,
    teacherName: 'ThS. Nguyễn Minh Khôi',
    focusedBoardId: null,
    bridgeActive: false,
    bridgeScaffoldStep: 1,
    slopeParam: 2,
    interceptParam: -1,
    tangentX: 1,
    boardTiers: {
      'board-1': 'zpd',
      'board-2': 'zpd',
      'board-3': 'zpd',
      'board-4': 'zpd',
    },
    boardClusters: createDefaultFourClusters(INITIAL_ZPD_BOARDS),
    savedClusterPresets: DEFAULT_SAVED_CLUSTER_PRESETS.map((p) => ({
      ...p,
      groups: p.groups.map((g) => [...g]),
    })),
    boardMetaOverrides: {},
    zpdDistribution: {
      independent: { ...DEFAULT_ZPD_DISTRIBUTION.independent },
      in_zpd: { ...DEFAULT_ZPD_DISTRIBUTION.in_zpd },
      stuck: { ...DEFAULT_ZPD_DISTRIBUTION.stuck },
    },
    boardWhiteboards: createEmptyWhiteboards(),
    students: initialStudents,
    liveBroadcast: { ...DEFAULT_LIVE_BROADCAST },
    micGovernance: {
      ...DEFAULT_MIC_GOVERNANCE,
      allowedStudentIds: [],
      handRaiseQueue: [],
      emergencyCooldownUntilByStudent: {},
    },
    spotlight: null,
    mediaQuestions: INITIAL_MEDIA_QUESTIONS.map((q) => ({ ...q })),
    classRequests: INITIAL_CLASS_REQUESTS.map((r) => ({ ...r })),
    parentReports: createInitialParentReports(initialStudents),
    calculatorGateMode: 'FREE',
    classroomPhase: 'practice',
    radarThresholds: { ...DEFAULT_ZPD_THRESHOLDS },
    activeTwinByStudent: {},
    skillMasteryByStudent: {},
    audioMode: 'google_meet_only',
    stageConfig: { ...DEFAULT_CLEAN_STAGE_CONFIG },
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Pure, idempotent state reducer applying authoritative server events.
 */
export function applyServerWsEvent(
  prev: SharedClassroomState,
  event: ServerWsEvent
): SharedClassroomState {
  switch (event.type) {
    case 'session:init':
    case 'session:hydrated': {
      const defaults = createDefaultSharedClassroomState(event.payload.state.roomId);
      const incoming = event.payload.state;
      return {
        ...defaults,
        ...incoming,
        boardClusters: sanitizeBoardClusters(incoming.boardClusters, INITIAL_ZPD_BOARDS),
        savedClusterPresets:
          Array.isArray(incoming.savedClusterPresets) && incoming.savedClusterPresets.length > 0
            ? incoming.savedClusterPresets
            : defaults.savedClusterPresets,
        boardMetaOverrides:
          incoming.boardMetaOverrides && typeof incoming.boardMetaOverrides === 'object'
            ? incoming.boardMetaOverrides
            : {},
        boardWhiteboards: {
          ...defaults.boardWhiteboards,
          ...(incoming.boardWhiteboards || {}),
        },
      };
    }

    case 'distribution:updated':
      return {
        ...prev,
        version: event.payload.version,
        zpdDistribution: event.payload.zpdDistribution,
        bridgeActive: event.payload.bridgeActive,
        updatedAt: event.payload.updatedAt,
      };

    case 'classroom:patched':
      return {
        ...prev,
        ...event.payload.patch,
        version: event.payload.version,
        updatedAt: event.payload.updatedAt,
      };

    case 'broadcast:updated':
      return {
        ...prev,
        version: event.payload.version,
        liveBroadcast: event.payload.liveBroadcast,
        updatedAt: event.payload.updatedAt,
      };

    case 'mic:governance_updated':
      return {
        ...prev,
        version: event.payload.version,
        micGovernance: event.payload.micGovernance,
        updatedAt: event.payload.updatedAt,
      };

    case 'workspace:spotlight_updated':
      return {
        ...prev,
        version: event.payload.version,
        spotlight: event.payload.spotlight,
        updatedAt: event.payload.updatedAt,
      };

    case 'questions:updated':
      return {
        ...prev,
        version: event.payload.version,
        mediaQuestions: event.payload.mediaQuestions,
        liveBroadcast: event.payload.liveBroadcast ?? prev.liveBroadcast,
        students: event.payload.students ?? prev.students,
        parentReports: event.payload.parentReports ?? prev.parentReports,
        bridgeActive:
          typeof event.payload.bridgeActive === 'boolean'
            ? event.payload.bridgeActive
            : prev.bridgeActive,
        updatedAt: event.payload.updatedAt,
      };

    case 'enrollments:updated':
      return {
        ...prev,
        version: event.payload.version,
        classRequests: event.payload.classRequests,
        students: event.payload.students ?? prev.students,
        parentReports: event.payload.parentReports ?? prev.parentReports,
        updatedAt: event.payload.updatedAt,
      };

    case 'reports:updated':
      return {
        ...prev,
        version: event.payload.version,
        parentReports: event.payload.parentReports,
        updatedAt: event.payload.updatedAt,
      };

    case 'whiteboard:stroke_added': {
      const { boardId, stroke, version, updatedAt } = event.payload;
      const existingBoard: BoardWhiteboardData = prev.boardWhiteboards[boardId] || {
        strokes: [],
        notes: [],
      };
      if (existingBoard.strokes.some((s) => s.id === stroke.id)) {
        return { ...prev, version, updatedAt };
      }
      const nextPages =
        Array.isArray(existingBoard.pages) && existingBoard.pages.length > 0
          ? existingBoard.pages.map((pg, idx) =>
              idx === Math.max(0, Math.min(existingBoard.pages!.length - 1, existingBoard.activePageIndex ?? 0))
                ? { ...pg, strokes: [...pg.strokes.slice(-149), stroke] }
                : pg
            )
          : existingBoard.pages;
      return {
        ...prev,
        version,
        updatedAt,
        boardWhiteboards: {
          ...prev.boardWhiteboards,
          [boardId]: {
            ...existingBoard,
            strokes: [...existingBoard.strokes.slice(-149), stroke],
            pages: nextPages,
          },
        },
      };
    }

    case 'whiteboard:note_added': {
      const { boardId, note, version, updatedAt } = event.payload;
      const existingBoard: BoardWhiteboardData = prev.boardWhiteboards[boardId] || {
        strokes: [],
        notes: [],
      };
      if (existingBoard.notes.some((n) => n.id === note.id)) {
        return { ...prev, version, updatedAt };
      }
      const nextPages =
        Array.isArray(existingBoard.pages) && existingBoard.pages.length > 0
          ? existingBoard.pages.map((pg, idx) =>
              idx === Math.max(0, Math.min(existingBoard.pages!.length - 1, existingBoard.activePageIndex ?? 0))
                ? { ...pg, notes: [...pg.notes.slice(-29), note] }
                : pg
            )
          : existingBoard.pages;
      return {
        ...prev,
        version,
        updatedAt,
        boardWhiteboards: {
          ...prev.boardWhiteboards,
          [boardId]: {
            ...existingBoard,
            notes: [...existingBoard.notes.slice(-29), note],
            pages: nextPages,
          },
        },
      };
    }

    case 'whiteboard:board_replaced': {
      const { boardId, board, version, updatedAt } = event.payload;
      return {
        ...prev,
        version,
        updatedAt,
        boardWhiteboards: {
          ...prev.boardWhiteboards,
          [boardId]: board,
        },
      };
    }

    case 'whiteboard:strokes_batched': {
      const { boardId, strokes, version, updatedAt } = event.payload;
      if (!Array.isArray(strokes) || strokes.length === 0) {
        return { ...prev, version, updatedAt };
      }
      const existingBoard: BoardWhiteboardData = prev.boardWhiteboards[boardId] || {
        strokes: [],
        notes: [],
      };
      const existingIds = new Set(existingBoard.strokes.map((s) => s.id));
      const newOnes = strokes.filter((s) => s?.id && !existingIds.has(s.id));
      if (newOnes.length === 0) {
        return { ...prev, version, updatedAt };
      }
      const nextPages =
        Array.isArray(existingBoard.pages) && existingBoard.pages.length > 0
          ? existingBoard.pages.map((pg, idx) =>
              idx === Math.max(0, Math.min(existingBoard.pages!.length - 1, existingBoard.activePageIndex ?? 0))
                ? { ...pg, strokes: [...pg.strokes, ...newOnes].slice(-150) }
                : pg
            )
          : existingBoard.pages;
      return {
        ...prev,
        version,
        updatedAt,
        boardWhiteboards: {
          ...prev.boardWhiteboards,
          [boardId]: {
            ...existingBoard,
            strokes: [...existingBoard.strokes, ...newOnes].slice(-150),
            pages: nextPages,
          },
        },
      };
    }

    case 'twin:assigned': {
      const { studentId, problem, masteryState, updatedAt } = event.payload;
      return {
        ...prev,
        activeTwinByStudent: {
          ...(prev.activeTwinByStudent || {}),
          [studentId]: problem,
        },
        skillMasteryByStudent: {
          ...(prev.skillMasteryByStudent || {}),
          [studentId]: masteryState,
        },
        updatedAt,
      };
    }

    case 'twin:result': {
      const { studentId, passed, masteryState, updatedAt } = event.payload;
      return {
        ...prev,
        activeTwinByStudent: {
          ...(prev.activeTwinByStudent || {}),
          [studentId]: passed ? null : (prev.activeTwinByStudent?.[studentId] ?? null),
        },
        skillMasteryByStudent: {
          ...(prev.skillMasteryByStudent || {}),
          [studentId]: masteryState,
        },
        updatedAt,
      };
    }

    case 'audio:mode_switched':
      return {
        ...prev,
        version: event.payload.version,
        audioMode: event.payload.audioMode,
        updatedAt: event.payload.updatedAt,
      };

    case 'stage:config_updated':
      return {
        ...prev,
        version: event.payload.version,
        stageConfig: event.payload.stageConfig,
        updatedAt: event.payload.updatedAt,
      };

    default:
      return prev;
  }
}

export type IncomingWebRtcSignal = Extract<ServerWsEvent, { type: 'webrtc:signal' }>['payload'];
export type IncomingGeometry3dSync = Extract<ServerWsEvent, { type: 'geometry3d:synced' }>['payload'];
export type IncomingRadarSnapshot = Extract<ServerWsEvent, { type: 'zpd:radar_snapshot' }>['payload'];
export type IncomingTwinAssigned = Extract<ServerWsEvent, { type: 'twin:assigned' }>['payload'];
export type IncomingTwinResult = Extract<ServerWsEvent, { type: 'twin:result' }>['payload'];

export interface ZpdRealtimeCallbacks {
  onStatus: (status: RealtimeConnectionStatus) => void;
  onEvent: (event: ServerWsEvent) => void;
  onPeers: (peers: ClassroomPeer[], selfPeerId: string | null) => void;
  onSignal?: (signal: IncomingWebRtcSignal) => void;
  onCalcMirror?: (event: CalcMirrorKeystroke) => void;
  onPrincipalWhisper?: (msg: PrincipalWhisperMessage) => void;
  onGeometry3dSync?: (event: IncomingGeometry3dSync) => void;
  onAudioRoute?: (route: import('../types/zpdWhiteboard').ZpdAudioRouteState) => void;
  onSfuTracks?: (tracks: import('../types/zpdWhiteboard').SfuPublishedTrackEntry[]) => void;
  onRaisedHands?: (hands: import('../types/zpdWhiteboard').RaisedHandEntry[]) => void;
  onRadarSnapshot?: (snapshot: IncomingRadarSnapshot) => void;
  onTwinAssigned?: (payload: IncomingTwinAssigned) => void;
  onTwinResult?: (payload: IncomingTwinResult) => void;
  onTeacherCursor?: (cursor: TeacherCursorPayload) => void;
  onAudioModeSwitched?: (payload: { audioMode: AudioMode; switchedBy: string; updatedAt: string }) => void;
  onStageConfigUpdated?: (config: CleanStageConfig) => void;
  onLatency?: (rttMs: number) => void;
  onError: (msg: string) => void;
}

export type { StudentRadarSnapshotItem, ZpdThresholds, SkillMasteryState, TwinProblemInstance };

export interface ZpdPeerIdentity {
  role: WsPeerRole;
  displayName: string;
  studentId?: string;
  zpdLevel?: StudentZpdState;
  mediaActive?: boolean;
  silentObserver?: boolean;
}

export class ZpdRealtimeClient {
  private ws: WebSocket | null = null;
  private roomId: string;
  private identity: ZpdPeerIdentity;
  private callbacks: ZpdRealtimeCallbacks;
  private queue: ClientWsEvent[] = [];
  private reconnectTimer: number | null = null;
  private heartbeatTimer: number | null = null;
  private lastPongAtMs = 0;
  private reconnectAttempt = 0;
  private closedManually = false;
  private selfPeerId: string | null = null;
  private onlineHandler: (() => void) | null = null;

  constructor(roomId: string, identity: ZpdPeerIdentity, callbacks: ZpdRealtimeCallbacks) {
    this.roomId = roomId;
    this.identity = identity;
    this.callbacks = callbacks;
  }

  getSelfPeerId(): string | null {
    return this.selfPeerId;
  }

  connect() {
    this.closedManually = false;
    if (typeof window !== 'undefined' && !this.onlineHandler) {
      this.onlineHandler = () => {
        if (!this.closedManually && (!this.ws || this.ws.readyState !== WebSocket.OPEN)) {
          this.forceReconnect();
        }
      };
      window.addEventListener('online', this.onlineHandler);
    }
    this.openSocket();
  }

  forceReconnect() {
    if (this.closedManually) return;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.stopHeartbeat();
    this.reconnectAttempt = 0;
    if (this.ws) {
      try {
        this.ws.onclose = null;
        this.ws.close();
      } catch {
        // Ignore close error
      }
      this.ws = null;
    }
    this.openSocket();
  }

  private startHeartbeat(ws: WebSocket) {
    this.stopHeartbeat();
    this.lastPongAtMs = Date.now();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.ws !== ws || ws.readyState !== WebSocket.OPEN) {
        this.stopHeartbeat();
        return;
      }
      const now = Date.now();
      if (now - this.lastPongAtMs > 24_000) {
        // Stale silent drop detected -> force immediate reconnect
        this.forceReconnect();
        return;
      }
      try {
        ws.send(JSON.stringify({ type: 'ws:ping', payload: { sentAtMs: now } } satisfies ClientWsEvent));
      } catch {
        // onclose handles reconnect
      }
    }, 10_000);
  }

  private stopHeartbeat() {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private openSocket() {
    if (typeof window === 'undefined') return;
    if (
      this.ws &&
      (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)
    ) {
      return;
    }

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const params = new URLSearchParams({
      roomId: this.roomId,
      role: this.identity.role,
      name: this.identity.displayName,
    });
    if (this.identity.studentId) {
      params.set('studentId', this.identity.studentId);
    }

    const url = `${protocol}//${window.location.host}/ws/zpd-whiteboard?${params.toString()}`;
    this.callbacks.onStatus(this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting');

    try {
      const ws = new WebSocket(url);
      this.ws = ws;

      ws.onopen = () => {
        this.reconnectAttempt = 0;
        this.callbacks.onStatus('connected');
        this.startHeartbeat(ws);
        try {
          ws.send(
            JSON.stringify({
              type: 'ws:ping',
              payload: { sentAtMs: Date.now() },
            } satisfies ClientWsEvent)
          );
        } catch {
          // Ignore
        }
        // Read-only clean_stage / sandbox_viewer sockets never send presence:identify or mutating commands
        const isReadOnlyStage =
          this.identity.role === 'clean_stage' || this.identity.role === 'sandbox_viewer';
        if (!isReadOnlyStage) {
          // Authenticate WebSocket peer identity with verified Firebase ID Token when signed in
          void getCurrentFirebaseIdToken().then((idToken) => {
            if (this.ws === ws && ws.readyState === WebSocket.OPEN) {
              try {
                ws.send(
                  JSON.stringify({
                    type: 'presence:identify',
                    payload: {
                      ...this.identity,
                      role: this.identity.role as ClassroomRole,
                      ...(idToken ? { idToken } : {}),
                    },
                  } satisfies ClientWsEvent)
                );
              } catch {
                // Ignore
              }
            }
          });
          while (this.queue.length > 0 && ws.readyState === WebSocket.OPEN) {
            const next = this.queue.shift();
            if (next) ws.send(JSON.stringify(next));
          }
        }
      };

      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data)) as ServerWsEvent;
          this.lastPongAtMs = Date.now();
          if (parsed.type === 'ws:pong') {
            const rtt = Math.max(1, Date.now() - parsed.payload.sentAtMs);
            this.callbacks.onLatency?.(rtt);
            return;
          }
          if (parsed.type === 'session:init') {
            this.selfPeerId = parsed.payload.peerId;
            this.callbacks.onPeers(parsed.payload.peers, this.selfPeerId);
            if (parsed.payload.audioRoute) {
              this.callbacks.onAudioRoute?.(parsed.payload.audioRoute);
            }
            if (Array.isArray(parsed.payload.sfuTracks)) {
              this.callbacks.onSfuTracks?.(parsed.payload.sfuTracks);
            }
            if (Array.isArray(parsed.payload.raisedHands)) {
              this.callbacks.onRaisedHands?.(parsed.payload.raisedHands);
            }
          } else if (parsed.type === 'presence:update') {
            this.callbacks.onPeers(parsed.payload.peers, this.selfPeerId);
          } else if (parsed.type === 'webrtc:signal') {
            this.callbacks.onSignal?.(parsed.payload);
          } else if (parsed.type === 'calc:keystroke') {
            this.callbacks.onCalcMirror?.(parsed.payload);
          } else if (parsed.type === 'principal:whisper_received') {
            this.callbacks.onPrincipalWhisper?.(parsed.payload);
          } else if (parsed.type === 'geometry3d:synced') {
            this.callbacks.onGeometry3dSync?.(parsed.payload);
          } else if (parsed.type === 'audio:routed') {
            this.callbacks.onAudioRoute?.(parsed.payload.audioRoute);
          } else if (parsed.type === 'sfu:tracks_updated') {
            this.callbacks.onSfuTracks?.(parsed.payload.tracks);
          } else if (parsed.type === 'hand:updated') {
            this.callbacks.onRaisedHands?.(parsed.payload.raisedHands);
          } else if (parsed.type === 'zpd:radar_snapshot') {
            this.callbacks.onRadarSnapshot?.(parsed.payload);
          } else if (parsed.type === 'twin:assigned') {
            this.callbacks.onTwinAssigned?.(parsed.payload);
          } else if (parsed.type === 'twin:result') {
            this.callbacks.onTwinResult?.(parsed.payload);
          } else if (parsed.type === 'teacher:cursor') {
            this.callbacks.onTeacherCursor?.(parsed.payload);
          } else if (parsed.type === 'audio:mode_switched') {
            this.callbacks.onAudioModeSwitched?.(parsed.payload);
          } else if (parsed.type === 'stage:config_updated') {
            this.callbacks.onStageConfigUpdated?.(parsed.payload.stageConfig);
          } else if (parsed.type === 'ws:error') {
            this.callbacks.onError(`[${parsed.payload.code}] ${parsed.payload.message}`);
          } else if (parsed.type === 'error') {
            this.callbacks.onError(parsed.payload.message);
          }
          this.callbacks.onEvent(parsed);
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = () => {
        this.ws = null;
        this.stopHeartbeat();
        if (this.closedManually) {
          this.callbacks.onStatus('offline');
          return;
        }
        this.callbacks.onStatus('reconnecting');
        const delayMs = Math.min(8000, 600 * Math.pow(1.6, this.reconnectAttempt));
        this.reconnectAttempt += 1;
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), delayMs);
      };

      ws.onerror = () => {
        // onclose handles reconnect
      };
    } catch {
      this.callbacks.onStatus('offline');
    }
  }

  send(event: ClientWsEvent) {
    if (event.type === 'presence:identify') {
      const { idToken: _ignoredToken, ...cleanIdentity } = event.payload;
      void _ignoredToken;
      this.identity = { ...this.identity, ...cleanIdentity };
      void getCurrentFirebaseIdToken().then((idToken) => {
        const enriched: ClientWsEvent = {
          type: 'presence:identify',
          payload: {
            ...event.payload,
            ...(idToken ? { idToken } : {}),
          },
        };
        if (this.ws && this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify(enriched));
        } else {
          this.queue = [...this.queue.slice(-79), enriched];
        }
      });
      return;
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(event));
    } else {
      this.queue = [...this.queue.slice(-79), event];
    }
  }

  disconnect() {
    this.closedManually = true;
    this.stopHeartbeat();
    if (typeof window !== 'undefined' && this.onlineHandler) {
      window.removeEventListener('online', this.onlineHandler);
      this.onlineHandler = null;
    }
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

// ============================================================================
// CLOUD FIRESTORE DURABLE SNAPSHOT PERSISTENCE (zpd_sessions & zpd_class_requests)
// ============================================================================

function sanitizeSessionId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned.length >= 2 ? cleaned : 'tks-zpd-room-1';
}

export async function saveZpdSessionToFirestore(params: {
  state: SharedClassroomState;
  summary: string;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error(
      'Cần đăng nhập tài khoản Giáo viên / Quản trị (Google đã xác thực) để lưu snapshot lên Cloud Firestore.'
    );
  }
  const sessionId = sanitizeSessionId(params.state.roomId);
  const teacherName = (user.displayName || params.state.teacherName || 'Giáo viên TKS').slice(0, 80);

  const compactWhiteboards: Record<string, BoardWhiteboardData> = {};
  for (const [bId, wb] of Object.entries(params.state.boardWhiteboards)) {
    compactWhiteboards[bId] = {
      strokes: (wb.strokes || []).slice(-60),
      notes: (wb.notes || []).slice(-20),
    };
  }

  const sessionDocPayload = {
    roomId: sessionId,
    teacherUid: user.uid,
    teacherName,
    bridgeActive: Boolean(params.state.bridgeActive),
    bridgeScaffoldStep: Math.max(0, Math.min(3, Math.round(params.state.bridgeScaffoldStep))),
    slopeParam: Number(params.state.slopeParam) || 2,
    interceptParam: Number(params.state.interceptParam) || -1,
    tangentX: Number(params.state.tangentX) || 1,
    boardTiers: params.state.boardTiers,
    boardClusters: (params.state.boardClusters || []).slice(0, 6),
    savedClusterPresets: (params.state.savedClusterPresets || []).slice(0, 16),
    boardMetaOverrides: params.state.boardMetaOverrides || {},
    zpdDistribution: params.state.zpdDistribution,
    boardWhiteboards: compactWhiteboards,
    studentsState: (params.state.students || []).slice(0, 60),
    updatedAt: serverTimestamp(),
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'zpd_sessions', sessionId), sessionDocPayload);

  const logId = `log-zpd-${Date.now()}`;
  batch.set(doc(db, 'audit_logs', logId), {
    actorUid: user.uid,
    actorName: teacherName,
    actorRole: 'teacher',
    actionType: 'ZPD_WHITEBOARD_SYNCED',
    targetCollection: 'zpd_sessions',
    targetId: sessionId,
    summary: params.summary.slice(0, 260) || `Lưu trạng thái bảng trắng ZPD phòng ${sessionId}`,
    previousState: 'live_ws',
    nextState: 'persisted_firestore',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    await setDoc(doc(db, 'zpd_sessions', sessionId), sessionDocPayload);
    void err;
  }
}

export async function loadZpdSessionFromFirestore(
  roomId: string
): Promise<SharedClassroomState | null> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) {
    throw new Error(
      'Cần đăng nhập tài khoản Google đã xác thực để tải bản lưu bảng trắng từ Cloud Firestore.'
    );
  }
  const sessionId = sanitizeSessionId(roomId);
  const snap = await getDoc(doc(db, 'zpd_sessions', sessionId));
  if (!snap.exists()) return null;

  const d = snap.data() as Record<string, unknown>;
  const base = createDefaultSharedClassroomState(sessionId);
  const loadedStudents = Array.isArray(d.studentsState)
    ? (d.studentsState as ZpdClassroomStudent[])
    : base.students;
  return {
    ...base,
    roomId: sessionId,
    teacherName: typeof d.teacherName === 'string' ? d.teacherName : base.teacherName,
    bridgeActive: Boolean(d.bridgeActive),
    bridgeScaffoldStep:
      d.bridgeScaffoldStep === 0 ||
      d.bridgeScaffoldStep === 1 ||
      d.bridgeScaffoldStep === 2 ||
      d.bridgeScaffoldStep === 3
        ? d.bridgeScaffoldStep
        : base.bridgeScaffoldStep,
    slopeParam: typeof d.slopeParam === 'number' ? d.slopeParam : base.slopeParam,
    interceptParam: typeof d.interceptParam === 'number' ? d.interceptParam : base.interceptParam,
    tangentX: typeof d.tangentX === 'number' ? d.tangentX : base.tangentX,
    boardTiers: (d.boardTiers as SharedClassroomState['boardTiers']) || base.boardTiers,
    boardClusters: sanitizeBoardClusters(d.boardClusters, INITIAL_ZPD_BOARDS),
    savedClusterPresets:
      Array.isArray(d.savedClusterPresets) && d.savedClusterPresets.length > 0
        ? (d.savedClusterPresets as SavedClusterPreset[])
        : base.savedClusterPresets,
    boardMetaOverrides:
      d.boardMetaOverrides && typeof d.boardMetaOverrides === 'object'
        ? (d.boardMetaOverrides as Record<string, BoardMetaOverride>)
        : {},
    zpdDistribution: (d.zpdDistribution as ZpdDistributionMap) || base.zpdDistribution,
    boardWhiteboards: {
      ...base.boardWhiteboards,
      ...((d.boardWhiteboards as Record<string, BoardWhiteboardData>) || {}),
    },
    students: loadedStudents,
    parentReports: createInitialParentReports(loadedStudents),
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Optional durable mirror of student class registration requests to Cloud Firestore
 * (/zpd_class_requests/{requestId}) when signed in with a verified Google account.
 */
export async function submitZpdClassRequestToFirestore(
  req: Omit<ClassEnrollmentRequest, 'id' | 'status' | 'principalNote' | 'createdAt'>
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  const requestId = `req-${Date.now()}`;
  await setDoc(doc(db, 'zpd_class_requests', requestId), {
    studentName: req.studentName.trim().slice(0, 80),
    grade: req.grade.trim().slice(0, 30),
    preferredTeacher: req.preferredTeacher.trim().slice(0, 80),
    topicStuck: req.topicStuck.trim().slice(0, 300),
    requestedSlot: req.requestedSlot.trim().slice(0, 80),
    assignedBoardId: req.assignedBoardId,
    status: 'pending',
    principalNote: '',
    requesterUid: user.uid,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return true;
}
