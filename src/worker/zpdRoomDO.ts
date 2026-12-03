/**
 * Cloudflare Durable Object: ZpdRoomDO (WebSocket Hibernation API · v2.0)
 * Authoritative edge room state for the 4-Board ZPD Classroom:
 *  - Real-time 4-grade whiteboard strokes (40ms batching + single stroke backward compatibility)
 *  - Live ZPD Radar Transition Engine (RED / GREEN / BLUE / OFFLINE + Grace Period 60s + Hysteresis)
 *  - Deterministic Twin Problem Generator (Yellow -> Blue TL0 autonomy proof)
 *  - Strictly isolated `principal:whisper` (ONLY delivered to verified `teacher` sockets, never hydrated)
 *  - Strictly silent `parent` observer (never exposed in `peers` sent to `student` sockets)
 *  - Synchronized 3D Spatial Geometry Lab, ZPD 4-Grade Audio Routing, Cloudflare SFU Track Directory
 *  - Periodic whiteboard checkpointing every 50 operations (storage + optional R2 archival)
 *
 * 100% Web Standard / Cloudflare Workers runtime compatible (zero Node.js imports).
 */

import {
  DEFAULT_ZPD_THRESHOLDS,
  evaluateStudentRadarStatus,
  sortRadarSnapshotItems,
  type RadarStatus,
  type ScaffoldLevel,
  type SelfFeel,
  type SkillMasteryState,
  type StudentRadarSnapshotItem,
  type StudentTelemetry,
  type TwinStatus,
  type ZpdThresholds,
} from '../core/domain/zpdTransitionEngine';
import {
  evaluateTwinTransition,
  generateTwinProblem,
  pickTwinTemplateForBoard,
  verifyTwinAnswerDeterministic,
  type TwinProblemInstance,
  type TwinTemplateId,
} from '../core/domain/twinProblemGenerator';
import {
  validateClientWsMessage,
  type AudioMode,
  type TeacherCursorBlockId,
  type ZpdTeacherActionType,
} from '../core/contracts/wsProtocol';
import {
  DEFAULT_CLEAN_STAGE_CONFIG,
  clampNormalizedCoord,
  isEventAllowedForCleanStage,
  sanitizeAudioMode,
  sanitizeClassroomPatchForCleanStage,
  sanitizeClassroomStateForCleanStage,
  sanitizeCleanStageConfig,
  type CleanStageConfig,
} from '../core/domain/stageSanitizer';

interface DurableObjectStorageLike {
  get<T = unknown>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
}

interface DurableObjectStateLike {
  storage: DurableObjectStorageLike;
  acceptWebSocket(ws: WebSocket, tags?: string[]): void;
  getWebSockets(tag?: string): WebSocket[];
}

interface R2BucketLike {
  put(key: string, value: string, options?: Record<string, unknown>): Promise<unknown>;
}

interface ZpdRoomEnvLike {
  R2?: R2BucketLike;
  FIREBASE_PROJECT_ID?: string;
}

interface PeerAttachment {
  peerId: string;
  role: string;
  displayName: string;
  studentId?: string;
  clusterId?: string;
  verifiedEdgeAuth?: boolean;
  joinedAt: string;
}

export type ZpdAudioRouteTarget = 'all' | 'cluster-1' | 'cluster-2' | 'cluster-3' | 'cluster-4' | 'bridge';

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

export interface ZpdAudioRouteState {
  target: ZpdAudioRouteTarget;
  label: string;
  allowedSpeakerPeerIds: string[];
  updatedBy: string;
  updatedAt: string;
}

export interface RaisedHandEntry {
  peerId: string;
  displayName: string;
  studentId?: string;
  clusterId?: string;
  raisedAt: string;
}

interface RoomSnapshotState {
  roomId: string;
  version: number;
  patch: Record<string, unknown>;
  whiteboards: Record<string, { strokes: unknown[]; notes: unknown[]; board?: unknown }>;
  geometry3d: {
    presetId?: string;
    azimuth?: number;
    elevation?: number;
    sliceRatio?: number;
    showLabels?: boolean;
    updatedBy?: string;
    updatedAt?: string;
  } | null;
  audioRoute: ZpdAudioRouteState;
  sfuTracks: Record<string, SfuPublishedTrackEntry>;
  raisedHands: RaisedHandEntry[];
  radarThresholds: ZpdThresholds;
  studentTelemetry: Record<string, StudentTelemetry>;
  activeTwins: Record<string, TwinProblemInstance | null>;
  twinFailCounts: Record<string, number>;
  skillMastery: Record<string, SkillMasteryState>;
  audioMode: AudioMode;
  stageConfig: CleanStageConfig;
  whiteboardOpsSinceCheckpoint: number;
  updatedAt: string;
}

interface WebSocketPairConstructor {
  new (): { 0: WebSocket; 1: WebSocket };
}

declare const WebSocketPair: WebSocketPairConstructor;

const DEFAULT_AUDIO_ROUTE: ZpdAudioRouteState = {
  target: 'all',
  label: 'Phát chung cả 4 khối',
  allowedSpeakerPeerIds: [],
  updatedBy: 'Hệ thống',
  updatedAt: new Date(0).toISOString(),
};

const AUDIO_ROUTE_LABELS: Record<ZpdAudioRouteTarget, string> = {
  all: 'Phát chung cả 4 khối',
  'cluster-1': 'Tách riêng Bảng 1 (Khối 1)',
  'cluster-2': 'Tách riêng Bảng 2 (Khối 2)',
  'cluster-3': 'Tách riêng Bảng 3 (Khối 3)',
  'cluster-4': 'Tách riêng Bảng 4 (Khối 4)',
  bridge: 'Hướng dẫn riêng Trạm Khởi động (Đường băng)',
};

function sanitizeAudioTarget(raw: unknown): ZpdAudioRouteTarget {
  if (
    raw === 'all' ||
    raw === 'cluster-1' ||
    raw === 'cluster-2' ||
    raw === 'cluster-3' ||
    raw === 'cluster-4' ||
    raw === 'bridge'
  ) {
    return raw;
  }
  return 'all';
}

function clampScaffold(raw: unknown, fallback: ScaffoldLevel = 0): ScaffoldLevel {
  if (raw === 0 || raw === 1 || raw === 2 || raw === 3) return raw;
  return fallback;
}

function sanitizeSelfFeel(raw: unknown, fallback: SelfFeel = null): SelfFeel {
  if (raw === 'EASY' || raw === 'JUST_RIGHT' || raw === 'OVERLOADED' || raw === null) return raw;
  return fallback;
}

function sanitizeTwinStatus(raw: unknown, fallback: TwinStatus = 'NONE'): TwinStatus {
  if (raw === 'NONE' || raw === 'PENDING' || raw === 'PASSED') return raw;
  return fallback;
}

export class ZpdRoomDO {
  private readonly ctx: DurableObjectStateLike;
  private readonly env?: ZpdRoomEnvLike;
  private roomState: RoomSnapshotState | null = null;
  private lastRadarBroadcastMs = 0;
  private lastCursorBroadcastMs = 0;

  constructor(ctx: DurableObjectStateLike, env?: ZpdRoomEnvLike) {
    this.ctx = ctx;
    this.env = env;
  }

  private async loadState(roomId: string): Promise<RoomSnapshotState> {
    if (this.roomState) return this.roomState;
    const stored = await this.ctx.storage.get<RoomSnapshotState>('room_state');
    if (stored) {
      this.roomState = {
        ...stored,
        audioRoute: stored.audioRoute || { ...DEFAULT_AUDIO_ROUTE, updatedAt: stored.updatedAt },
        sfuTracks: stored.sfuTracks || {},
        raisedHands: Array.isArray(stored.raisedHands) ? stored.raisedHands : [],
        radarThresholds: { ...DEFAULT_ZPD_THRESHOLDS, ...(stored.radarThresholds || {}) },
        studentTelemetry: stored.studentTelemetry || {},
        activeTwins: stored.activeTwins || {},
        twinFailCounts: stored.twinFailCounts || {},
        skillMastery: stored.skillMastery || {},
        audioMode: sanitizeAudioMode(stored.audioMode, 'google_meet_only'),
        stageConfig: sanitizeCleanStageConfig(stored.stageConfig),
        whiteboardOpsSinceCheckpoint: stored.whiteboardOpsSinceCheckpoint || 0,
      };
      return this.roomState;
    }
    const nowIso = new Date().toISOString();
    this.roomState = {
      roomId,
      version: 1,
      patch: {},
      whiteboards: {},
      geometry3d: null,
      audioRoute: { ...DEFAULT_AUDIO_ROUTE, updatedAt: nowIso },
      sfuTracks: {},
      raisedHands: [],
      radarThresholds: { ...DEFAULT_ZPD_THRESHOLDS },
      studentTelemetry: {},
      activeTwins: {},
      twinFailCounts: {},
      skillMastery: {},
      audioMode: 'google_meet_only',
      stageConfig: { ...DEFAULT_CLEAN_STAGE_CONFIG },
      whiteboardOpsSinceCheckpoint: 0,
      updatedAt: nowIso,
    };
    return this.roomState;
  }

  private async persistState(forceCheckpoint = false): Promise<void> {
    if (!this.roomState) return;
    await this.ctx.storage.put('room_state', this.roomState);

    if (forceCheckpoint || this.roomState.whiteboardOpsSinceCheckpoint >= 50) {
      this.roomState.whiteboardOpsSinceCheckpoint = 0;
      if (this.env?.R2) {
        const key = `zpd-checkpoints/${this.roomState.roomId}/v${this.roomState.version}.json`;
        const snapshotPayload = JSON.stringify({
          roomId: this.roomState.roomId,
          version: this.roomState.version,
          whiteboards: this.roomState.whiteboards,
          skillMastery: this.roomState.skillMastery,
          updatedAt: this.roomState.updatedAt,
        });
        void this.env.R2.put(key, snapshotPayload, {
          httpMetadata: { contentType: 'application/json' },
        }).catch(() => {});
      }
    }
  }

  private getAttachment(ws: WebSocket): PeerAttachment | null {
    return (
      (ws as unknown as { deserializeAttachment?: () => PeerAttachment | null }).deserializeAttachment?.() ??
      null
    );
  }

  private setAttachment(ws: WebSocket, att: PeerAttachment): void {
    (ws as unknown as { serializeAttachment?: (a: PeerAttachment) => void }).serializeAttachment?.(att);
  }

  /**
   * Parent Silent Observer & Clean Stage / Sandbox Privacy Rule:
   * - Students NEVER receive parent, clean_stage, or sandbox_viewer peers.
   * - clean_stage and sandbox_viewer sockets NEVER receive peer lists (0 PII).
   */
  private getConnectedPeers(forRole?: string): Array<Record<string, unknown>> {
    if (forRole === 'clean_stage' || forRole === 'sandbox_viewer') {
      return [];
    }
    const sockets = this.ctx.getWebSockets();
    const peers: Array<Record<string, unknown>> = [];
    for (const ws of sockets) {
      const att = this.getAttachment(ws);
      if (!att) continue;
      if (att.role === 'clean_stage' || att.role === 'sandbox_viewer') {
        continue;
      }
      if (forRole === 'student' && att.role === 'parent') {
        continue;
      }
      peers.push({
        peerId: att.peerId,
        role: att.role,
        displayName: att.displayName,
        studentId: att.studentId,
        clusterId: att.clusterId,
        silentObserver: att.role === 'parent',
        joinedAt: att.joinedAt,
      });
    }
    return peers;
  }

  private broadcastPresence(exclude?: WebSocket): void {
    const fullPeers = this.getConnectedPeers('teacher');
    const studentSafePeers = this.getConnectedPeers('student');
    const fullPayload = JSON.stringify({ type: 'presence:update', payload: { peers: fullPeers } });
    const studentPayload = JSON.stringify({
      type: 'presence:update',
      payload: { peers: studentSafePeers },
    });

    for (const ws of this.ctx.getWebSockets()) {
      if (exclude && ws === exclude) continue;
      const att = this.getAttachment(ws);
      if (att?.role === 'clean_stage' || att?.role === 'sandbox_viewer') continue;
      try {
        ws.send(att?.role === 'student' ? studentPayload : fullPayload);
      } catch {
        // Closed socket will be cleaned up on close/error
      }
    }
  }

  private broadcast(message: Record<string, unknown>, exclude?: WebSocket): void {
    const msgType = typeof message.type === 'string' ? message.type : '';
    const fullPayload = JSON.stringify(message);
    let sanitizedStagePayload: string | null = null;
    const allowedForStage = isEventAllowedForCleanStage(msgType);

    if (allowedForStage) {
      if (msgType === 'classroom:patched' && message.payload && typeof message.payload === 'object') {
        const pObj = message.payload as Record<string, unknown>;
        const cleanPatch = sanitizeClassroomPatchForCleanStage(pObj.patch);
        if (cleanPatch) {
          sanitizedStagePayload = JSON.stringify({
            type: 'classroom:patched',
            payload: {
              ...pObj,
              patch: cleanPatch,
            },
          });
        }
      } else {
        sanitizedStagePayload = fullPayload;
      }
    }

    for (const ws of this.ctx.getWebSockets()) {
      if (exclude && ws === exclude) continue;
      const att = this.getAttachment(ws);
      const isStageViewer = att?.role === 'clean_stage' || att?.role === 'sandbox_viewer';
      if (isStageViewer) {
        if (!sanitizedStagePayload) continue;
        try {
          ws.send(sanitizedStagePayload);
        } catch {
          // Closed socket will be cleaned up on close/error
        }
        continue;
      }
      try {
        ws.send(fullPayload);
      } catch {
        // Closed socket will be cleaned up on close/error
      }
    }
  }

  private broadcastToRoles(
    allowedRoles: readonly string[],
    message: Record<string, unknown>,
    exclude?: WebSocket
  ): void {
    const payload = JSON.stringify(message);
    const roleSet = new Set(allowedRoles);
    for (const ws of this.ctx.getWebSockets()) {
      if (exclude && ws === exclude) continue;
      const att = this.getAttachment(ws);
      if (!att || !roleSet.has(att.role)) continue;
      try {
        ws.send(payload);
      } catch {
        // Ignore closed socket
      }
    }
  }

  private sendToStudentAndTeachers(studentId: string, message: Record<string, unknown>): void {
    const payload = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      const att = this.getAttachment(ws);
      if (!att) continue;
      if (att.role === 'teacher' || att.role === 'principal' || att.studentId === studentId) {
        try {
          ws.send(payload);
        } catch {
          // Ignore closed socket
        }
      }
    }
  }

  private buildRadarSnapshot(state: RoomSnapshotState, nowMs: number): {
    roomId: string;
    thresholds: ZpdThresholds;
    students: StudentRadarSnapshotItem[];
    counts: { RED: number; GREEN: number; BLUE: number; OFFLINE: number };
    updatedAt: string;
  } {
    const items: StudentRadarSnapshotItem[] = [];
    const counts = { RED: 0, GREEN: 0, BLUE: 0, OFFLINE: 0 };

    for (const telemetry of Object.values(state.studentTelemetry)) {
      const evaluation = evaluateStudentRadarStatus(
        telemetry,
        nowMs,
        state.radarThresholds,
        telemetry.previousStatus
      );
      telemetry.previousStatus = evaluation.status;
      counts[evaluation.status] += 1;
      items.push({
        studentId: telemetry.studentId,
        displayName: telemetry.displayName,
        groupId: telemetry.groupId,
        stepIndex: telemetry.stepIndex,
        totalSteps: telemetry.totalSteps,
        scaffoldLevel: telemetry.scaffoldLevel,
        twinStatus: telemetry.twinStatus,
        consecutiveErrors: telemetry.consecutiveErrors,
        idleSec: Math.max(0, Math.floor((nowMs - telemetry.lastActiveAt) / 1000)),
        graceUntil: telemetry.graceUntil,
        pairedPeerId: telemetry.pairedPeerId,
        selfFeel: telemetry.selfFeel,
        helpRequested: telemetry.helpRequested,
        evaluation,
      });
    }

    return {
      roomId: state.roomId,
      thresholds: state.radarThresholds,
      students: sortRadarSnapshotItems(items),
      counts,
      updatedAt: new Date(nowMs).toISOString(),
    };
  }

  private broadcastRadarSnapshot(state: RoomSnapshotState, forceImmediate = false): void {
    const nowMs = Date.now();
    if (!forceImmediate && nowMs - this.lastRadarBroadcastMs < 3000) {
      return;
    }
    this.lastRadarBroadcastMs = nowMs;
    const snapshot = this.buildRadarSnapshot(state, nowMs);
    this.broadcastToRoles(['teacher', 'principal'], {
      type: 'zpd:radar_snapshot',
      payload: snapshot,
    });
  }

  private sendWsError(ws: WebSocket, code: string, message: string): void {
    try {
      ws.send(JSON.stringify({ type: 'ws:error', payload: { code, message } }));
    } catch {
      // Ignore send error
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const roomId = (url.searchParams.get('roomId') || 'tks-zpd-room-1').replace(/[^\w-]/g, '').slice(0, 64);

    // Sanitized Clean Stage / Public Sandbox HTTP snapshot (100% stripped of PII/Radar/Whispers)
    if (url.pathname.endsWith('/stage-snapshot')) {
      const state = await this.loadState(roomId);
      const sanitized = sanitizeClassroomStateForCleanStage(
        {
          roomId: state.roomId,
          version: state.version,
          ...state.patch,
          boardWhiteboards: state.whiteboards,
          spatialGeometry: state.geometry3d,
          audioMode: state.audioMode,
          stageConfig: state.stageConfig,
          updatedAt: state.updatedAt,
        },
        roomId
      );
      return new Response(
        JSON.stringify({
          ok: true,
          roomId: sanitized.roomId,
          stage: sanitized,
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    // Public/internal HTTP snapshot read — NEVER includes principal whispers or silent parent details
    if (url.pathname.endsWith('/snapshot')) {
      const state = await this.loadState(roomId);
      const peers = this.getConnectedPeers('student');
      return new Response(
        JSON.stringify({
          ok: true,
          roomId: state.roomId,
          version: state.version,
          peerCount: peers.length,
          peers,
          audioRoute: state.audioRoute,
          audioMode: state.audioMode,
          stageConfig: state.stageConfig,
          sfuTracks: Object.values(state.sfuTracks),
          raisedHands: state.raisedHands,
          state: {
            roomId: state.roomId,
            version: state.version,
            patch: state.patch,
            whiteboards: state.whiteboards,
            geometry3d: state.geometry3d,
            audioRoute: state.audioRoute,
            audioMode: state.audioMode,
            stageConfig: state.stageConfig,
            skillMastery: state.skillMastery,
            updatedAt: state.updatedAt,
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const upgrade = request.headers.get('Upgrade');
    if (!upgrade || upgrade.toLowerCase() !== 'websocket') {
      return new Response('Expected WebSocket upgrade', { status: 426 });
    }

    const pair = new WebSocketPair();
    const client = pair[0];
    const server = pair[1];

    const peerId = `peer-${crypto.randomUUID().slice(0, 8)}`;
    const role = (url.searchParams.get('role') || 'student').slice(0, 24);
    const displayName = (url.searchParams.get('name') || 'Thành viên TKS').slice(0, 80);
    const studentId = url.searchParams.get('studentId')?.slice(0, 64) || undefined;
    const clusterId = url.searchParams.get('clusterId')?.slice(0, 32) || undefined;
    const verifiedEdgeAuth = request.headers.get('X-TKS-Verified-Role') === role;

    this.ctx.acceptWebSocket(server, [`role:${role}`]);
    const attachment: PeerAttachment = {
      peerId,
      role,
      displayName,
      studentId,
      clusterId,
      verifiedEdgeAuth,
      joinedAt: new Date().toISOString(),
    };
    this.setAttachment(server, attachment);

    const state = await this.loadState(roomId);
    const allPeers = this.getConnectedPeers('teacher');

    // Prune orphaned SFU tracks whose peerId is no longer connected
    const activePeerIds = new Set(allPeers.map((p) => String(p.peerId)));
    let pruned = false;
    for (const trackPeerId of Object.keys(state.sfuTracks)) {
      if (!activePeerIds.has(trackPeerId)) {
        delete state.sfuTracks[trackPeerId];
        pruned = true;
      }
    }
    const nextHands = state.raisedHands.filter((h) => activePeerIds.has(h.peerId));
    if (nextHands.length !== state.raisedHands.length) {
      state.raisedHands = nextHands;
      pruned = true;
    }
    if (pruned) {
      await this.persistState();
    }

    const visiblePeers = this.getConnectedPeers(role);
    const isStageViewer = role === 'clean_stage' || role === 'sandbox_viewer';

    try {
      if (isStageViewer) {
        const sanitizedStage = sanitizeClassroomStateForCleanStage(
          {
            roomId: state.roomId,
            version: state.version,
            ...state.patch,
            boardWhiteboards: state.whiteboards,
            spatialGeometry: state.geometry3d,
            audioMode: state.audioMode,
            stageConfig: state.stageConfig,
            updatedAt: state.updatedAt,
          },
          state.roomId
        );
        server.send(
          JSON.stringify({
            type: 'session:init',
            payload: {
              peerId,
              peers: [],
              state: {
                ...sanitizedStage,
                students: [],
                mediaQuestions: [],
                classRequests: [],
                parentReports: {},
              },
            },
          })
        );
      } else {
        server.send(
          JSON.stringify({
            type: 'session:init',
            payload: {
              peerId,
              peers: visiblePeers,
              audioRoute: state.audioRoute,
              sfuTracks: Object.values(state.sfuTracks),
              raisedHands: state.raisedHands,
              state: {
                roomId: state.roomId,
                version: state.version,
                ...state.patch,
                boardWhiteboards: state.whiteboards,
                geometry3d: state.geometry3d,
                audioRoute: state.audioRoute,
                audioMode: state.audioMode,
                stageConfig: state.stageConfig,
                radarThresholds: state.radarThresholds,
                activeTwinByStudent: state.activeTwins,
                skillMasteryByStudent: state.skillMastery,
                updatedAt: state.updatedAt,
              },
            },
          })
        );
      }

      // Immediately push current Radar snapshot to connecting teacher/principal
      if (role === 'teacher' || role === 'principal') {
        server.send(
          JSON.stringify({
            type: 'zpd:radar_snapshot',
            payload: this.buildRadarSnapshot(state, Date.now()),
          })
        );
      }
    } catch {
      // Ignore send failure on immediate disconnect
    }

    // Silent observers (parent, clean_stage, sandbox_viewer) never trigger presence updates to students
    if (role !== 'parent' && role !== 'clean_stage' && role !== 'sandbox_viewer') {
      this.broadcastPresence(server);
    } else if (role === 'parent') {
      this.broadcastToRoles(
        ['teacher', 'principal'],
        { type: 'presence:update', payload: { peers: allPeers } },
        server
      );
    }

    return new Response(null, { status: 101, webSocket: client } as ResponseInit & { webSocket: WebSocket });
  }

  async webSocketMessage(ws: WebSocket, rawMessage: string | ArrayBuffer): Promise<void> {
    const text = typeof rawMessage === 'string' ? rawMessage : new TextDecoder().decode(rawMessage);
    const validated = validateClientWsMessage(text);
    if (!validated.ok) {
      this.sendWsError(ws, validated.code, validated.message);
      return;
    }

    const { type, payload } = validated;

    if (type === 'ws:ping' || type === 'ping') {
      ws.send(
        JSON.stringify({
          type: 'ws:pong',
          payload: {
            sentAtMs: Number(payload.sentAtMs || Date.now()),
            serverTimeMs: Date.now(),
            connectedPeers: this.getConnectedPeers('student').length,
          },
        })
      );
      return;
    }

    const att = this.getAttachment(ws);
    if (!att) return;

    // Strictly read-only isolation for clean_stage and sandbox_viewer sockets (no mutations or role escalation)
    if (att.role === 'clean_stage' || att.role === 'sandbox_viewer') {
      this.sendWsError(
        ws,
        'READ_ONLY_STAGE',
        'Sân khấu Sạch và chế độ Sandbox chỉ có quyền xem dữ liệu đã lọc, không thể chỉnh sửa phòng học.'
      );
      return;
    }

    if (type === 'presence:identify') {
      const requestedRole = typeof payload.role === 'string' ? payload.role.slice(0, 24) : att.role;
      const updated: PeerAttachment = {
        ...att,
        displayName:
          typeof payload.displayName === 'string' ? payload.displayName.slice(0, 80) : att.displayName,
        role: requestedRole,
        studentId: typeof payload.studentId === 'string' ? payload.studentId.slice(0, 64) : att.studentId,
        clusterId: typeof payload.clusterId === 'string' ? payload.clusterId.slice(0, 32) : att.clusterId,
      };
      this.setAttachment(ws, updated);
      this.broadcastPresence();
      return;
    }

    const state = await this.loadState(this.roomState?.roomId || 'tks-zpd-room-1');
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();

    // ------------------------------------------------------------------------
    // STRICT ISOLATION: `principal:whisper` (ONLY Principal -> verified Teacher)
    // NEVER stored in room_state, NEVER broadcast to students/parents.
    // ------------------------------------------------------------------------
    if (type === 'principal:whisper' || type === 'principal:whisper_send') {
      if (att.role !== 'principal') {
        this.sendWsError(
          ws,
          'FORBIDDEN_WHISPER',
          'Chỉ Ban Giám Hiệu / Hiệu trưởng dự giờ mới được gửi kênh góp ý riêng tới Giáo viên.'
        );
        return;
      }
      const whisperText = String(payload.text || '').trim().slice(0, 500);
      if (!whisperText) return;
      const whisperMessage = {
        id: `wh-${nowMs}-${crypto.randomUUID().slice(0, 6)}`,
        fromName: att.displayName,
        fromTitle:
          typeof payload.fromTitle === 'string' && payload.fromTitle.trim()
            ? payload.fromTitle.trim().slice(0, 80)
            : 'Ban Giám Hiệu Dự giờ',
        text: whisperText,
        targetBoardId:
          typeof payload.targetBoardId === 'string' ? payload.targetBoardId.slice(0, 32) : undefined,
        createdAt: nowIso,
      };
      this.broadcastToRoles(['teacher'], {
        type: 'principal:whisper_received',
        payload: whisperMessage,
      });
      return;
    }

    // ------------------------------------------------------------------------
    // WHITEBOARD: Single stroke (backward compatible) + 40ms Batching
    // ------------------------------------------------------------------------
    if (type === 'whiteboard:add_stroke' || type === 'whiteboard:stroke_add') {
      if (att.role === 'parent' || att.role === 'principal') return;
      const boardId = String(payload.boardId || 'board-1').slice(0, 32);
      const stroke = payload.stroke as { id?: string } | undefined;
      if (!stroke?.id) return;
      const wb = state.whiteboards[boardId] || { strokes: [], notes: [] };
      if (!wb.strokes.some((s) => (s as { id?: string }).id === stroke.id)) {
        wb.strokes = [...wb.strokes.slice(-149), stroke];
      }
      state.whiteboards[boardId] = wb;
      state.whiteboardOpsSinceCheckpoint += 1;
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'whiteboard:stroke_added',
        payload: { boardId, stroke, version: state.version, updatedAt: nowIso },
      });
      return;
    }

    if (type === 'whiteboard:add_stroke_batch') {
      if (att.role === 'parent' || att.role === 'principal') return;
      const boardId = String(payload.boardId || 'board-1').slice(0, 32);
      const strokes = Array.isArray(payload.strokes) ? (payload.strokes as Array<{ id?: string }>) : [];
      if (strokes.length === 0) return;

      const wb = state.whiteboards[boardId] || { strokes: [], notes: [] };
      const existingIds = new Set(wb.strokes.map((s) => (s as { id?: string }).id));
      const added: Array<{ id?: string }> = [];
      for (const stroke of strokes) {
        if (stroke?.id && !existingIds.has(stroke.id)) {
          existingIds.add(stroke.id);
          added.push(stroke);
        }
      }
      if (added.length === 0) return;

      wb.strokes = [...wb.strokes, ...added].slice(-150);
      state.whiteboards[boardId] = wb;
      state.whiteboardOpsSinceCheckpoint += added.length;
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'whiteboard:strokes_batched',
        payload: { boardId, strokes: added, version: state.version, updatedAt: nowIso },
      });
      return;
    }

    if (type === 'whiteboard:add_note' || type === 'whiteboard:note_add') {
      if (att.role === 'parent' || att.role === 'principal') return;
      const boardId = String(payload.boardId || 'board-1').slice(0, 32);
      const note = payload.note as { id?: string } | undefined;
      if (!note?.id) return;
      const wb = state.whiteboards[boardId] || { strokes: [], notes: [] };
      if (!wb.notes.some((n) => (n as { id?: string }).id === note.id)) {
        wb.notes = [...wb.notes.slice(-29), note];
      }
      state.whiteboards[boardId] = wb;
      state.whiteboardOpsSinceCheckpoint += 1;
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'whiteboard:note_added',
        payload: { boardId, note, version: state.version, updatedAt: nowIso },
      });
      return;
    }

    if (type === 'whiteboard:replace_board' || type === 'whiteboard:board_replace') {
      if (att.role === 'parent' || att.role === 'principal') return;
      const boardId = String(payload.boardId || 'board-1').slice(0, 32);
      const board = payload.board as { strokes?: unknown[]; notes?: unknown[] } | undefined;
      if (!board) return;
      state.whiteboards[boardId] = {
        strokes: Array.isArray(board.strokes) ? board.strokes.slice(-150) : [],
        notes: Array.isArray(board.notes) ? board.notes.slice(-30) : [],
        board,
      };
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState(true); // Checkpoint on page switch / replace
      this.broadcast({
        type: 'whiteboard:board_replaced',
        payload: { boardId, board, version: state.version, updatedAt: nowIso },
      });
      return;
    }

    // ------------------------------------------------------------------------
    // ZPD LIVE RADAR ENGINE (Telemetry + Teacher 1-Click Interventions)
    // ------------------------------------------------------------------------
    if (type === 'zpd:telemetry') {
      const studentId = String(payload.studentId || att.studentId || att.peerId).slice(0, 64);
      const prev = state.studentTelemetry[studentId];
      const prevStatus: RadarStatus | null = prev?.previousStatus ?? null;
      const nextScaffold = clampScaffold(payload.scaffoldLevel, prev?.scaffoldLevel ?? 0);
      const prevHintAt = prev?.lastHintAt ?? null;
      const incomingHintAt =
        typeof payload.lastHintAt === 'number'
          ? payload.lastHintAt
          : nextScaffold > (prev?.scaffoldLevel ?? 0)
            ? nowMs
            : prevHintAt;

      const updatedTelemetry: StudentTelemetry = {
        studentId,
        displayName:
          typeof payload.displayName === 'string' && payload.displayName.trim()
            ? payload.displayName.trim().slice(0, 80)
            : prev?.displayName || att.displayName,
        groupId:
          typeof payload.groupId === 'string' && payload.groupId.trim()
            ? payload.groupId.trim().slice(0, 32)
            : prev?.groupId || att.clusterId || 'board-1',
        online: typeof payload.online === 'boolean' ? payload.online : true,
        disconnectedSec:
          typeof payload.disconnectedSec === 'number' ? Math.max(0, payload.disconnectedSec) : 0,
        tabBlurredSec:
          typeof payload.tabBlurredSec === 'number' ? Math.max(0, payload.tabBlurredSec) : 0,
        currentProblemId:
          typeof payload.currentProblemId === 'string'
            ? payload.currentProblemId.slice(0, 64)
            : prev?.currentProblemId || 'prob-1',
        stepIndex:
          typeof payload.stepIndex === 'number' ? Math.max(0, payload.stepIndex) : prev?.stepIndex ?? 1,
        totalSteps:
          typeof payload.totalSteps === 'number' ? Math.max(1, payload.totalSteps) : prev?.totalSteps ?? 4,
        targetStepDurationSec:
          typeof payload.targetStepDurationSec === 'number'
            ? Math.max(30, payload.targetStepDurationSec)
            : prev?.targetStepDurationSec ?? 180,
        scaffoldLevel: nextScaffold,
        hintsUsedInStep:
          typeof payload.hintsUsedInStep === 'number'
            ? Math.max(0, payload.hintsUsedInStep)
            : nextScaffold > (prev?.scaffoldLevel ?? 0)
              ? (prev?.hintsUsedInStep ?? 0) + 1
              : prev?.hintsUsedInStep ?? 0,
        previousHintAt:
          incomingHintAt !== prevHintAt ? prevHintAt : prev?.previousHintAt ?? null,
        lastHintAt: incomingHintAt,
        lastScratchpadEditAt:
          typeof payload.lastScratchpadEditAt === 'number'
            ? payload.lastScratchpadEditAt
            : prev?.lastScratchpadEditAt ?? null,
        lastActiveAt:
          typeof payload.lastActiveAt === 'number' ? payload.lastActiveAt : nowMs,
        stepStartedAt:
          typeof payload.stepStartedAt === 'number'
            ? payload.stepStartedAt
            : prev?.stepStartedAt ?? nowMs,
        consecutiveErrors:
          typeof payload.consecutiveErrors === 'number'
            ? Math.max(0, payload.consecutiveErrors)
            : prev?.consecutiveErrors ?? 0,
        selfFeel:
          payload.selfFeel !== undefined
            ? sanitizeSelfFeel(payload.selfFeel, prev?.selfFeel ?? null)
            : prev?.selfFeel ?? null,
        helpRequested:
          typeof payload.helpRequested === 'boolean'
            ? payload.helpRequested
            : prev?.helpRequested ?? false,
        twinStatus:
          payload.twinStatus !== undefined
            ? sanitizeTwinStatus(payload.twinStatus, prev?.twinStatus ?? 'NONE')
            : prev?.twinStatus ?? 'NONE',
        completionRatioToTarget:
          typeof payload.completionRatioToTarget === 'number'
            ? payload.completionRatioToTarget
            : prev?.completionRatioToTarget ?? null,
        graceUntil: prev?.graceUntil ?? null,
        pairedPeerId: prev?.pairedPeerId ?? null,
        previousStatus: prevStatus,
        lastStepPassedAt:
          typeof payload.lastStepPassedAt === 'number'
            ? payload.lastStepPassedAt
            : prev?.lastStepPassedAt ?? null,
      };

      const evaluated = evaluateStudentRadarStatus(
        updatedTelemetry,
        nowMs,
        state.radarThresholds,
        prevStatus
      );
      const escalatedToRed = prevStatus !== 'RED' && evaluated.status === 'RED';
      updatedTelemetry.previousStatus = evaluated.status;
      state.studentTelemetry[studentId] = updatedTelemetry;
      await this.persistState();
      this.broadcastRadarSnapshot(state, escalatedToRed);
      return;
    }

    if (type === 'zpd:teacher_action') {
      if (att.role !== 'teacher' && att.role !== 'principal') {
        this.sendWsError(ws, 'FORBIDDEN_ACTION', 'Chỉ Giáo viên mới được điều phối Radar ZPD.');
        return;
      }
      const action = payload.action as ZpdTeacherActionType;
      const targetStudentId = typeof payload.studentId === 'string' ? payload.studentId.slice(0, 64) : '';

      if (action === 'UPDATE_THRESHOLDS' && payload.thresholds && typeof payload.thresholds === 'object') {
        const incoming = payload.thresholds as Partial<ZpdThresholds>;
        state.radarThresholds = {
          ...state.radarThresholds,
          ...(typeof incoming.idleWarningSec === 'number'
            ? { idleWarningSec: Math.max(60, Math.min(180, Math.round(incoming.idleWarningSec))) }
            : {}),
          ...(typeof incoming.maxConsecutiveErrors === 'number'
            ? { maxConsecutiveErrors: Math.max(2, Math.min(4, Math.round(incoming.maxConsecutiveErrors))) }
            : {}),
        };
      } else if (targetStudentId) {
        const existing = state.studentTelemetry[targetStudentId] || {
          studentId: targetStudentId,
          displayName: targetStudentId,
          groupId: 'board-1',
          online: true,
          disconnectedSec: 0,
          tabBlurredSec: 0,
          currentProblemId: 'prob-1',
          stepIndex: 1,
          totalSteps: 4,
          targetStepDurationSec: 180,
          scaffoldLevel: 1 as ScaffoldLevel,
          hintsUsedInStep: 0,
          lastHintAt: null,
          lastScratchpadEditAt: null,
          lastActiveAt: nowMs,
          stepStartedAt: nowMs,
          consecutiveErrors: 0,
          selfFeel: null,
          helpRequested: false,
          twinStatus: 'NONE' as TwinStatus,
          completionRatioToTarget: null,
          graceUntil: null,
          pairedPeerId: null,
        };

        if (action === 'MARK_HELPED') {
          const graceSec =
            typeof payload.graceDurationSec === 'number'
              ? Math.max(15, Math.min(180, payload.graceDurationSec))
              : state.radarThresholds.gracePeriodSec;
          existing.graceUntil = nowMs + graceSec * 1000;
          existing.helpRequested = false;
          existing.selfFeel = existing.selfFeel === 'OVERLOADED' ? 'JUST_RIGHT' : existing.selfFeel;
          existing.lastActiveAt = nowMs;
          existing.previousStatus = 'GREEN';
        } else if (action === 'PUSH_REMEDIAL') {
          existing.groupId = 'bridge';
          existing.scaffoldLevel = Math.max(existing.scaffoldLevel, 1) as ScaffoldLevel;
          existing.graceUntil = nowMs + state.radarThresholds.gracePeriodSec * 1000;
          existing.helpRequested = false;
          existing.lastActiveAt = nowMs;
        } else if (action === 'PAIR_PEER') {
          existing.pairedPeerId =
            typeof payload.peerStudentId === 'string' ? payload.peerStudentId.slice(0, 64) : null;
          existing.graceUntil = nowMs + state.radarThresholds.gracePeriodSec * 1000;
          existing.helpRequested = false;
        } else if (action === 'MOVE_GROUP' && typeof payload.targetGroupId === 'string') {
          existing.groupId = payload.targetGroupId.slice(0, 32);
        }

        state.studentTelemetry[targetStudentId] = existing;
      }

      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcastRadarSnapshot(state, true);
      return;
    }

    // ------------------------------------------------------------------------
    // TWIN PROBLEM LOOP (Scaffold Fading -> TL0 Autonomy Verification)
    // ------------------------------------------------------------------------
    if (type === 'twin:assign') {
      const studentId = String(payload.studentId || att.studentId || '').slice(0, 64);
      if (!studentId) return;
      const templateId =
        typeof payload.sourceTemplateId === 'string'
          ? (payload.sourceTemplateId as TwinTemplateId)
          : pickTwinTemplateForBoard(String(payload.boardId || state.studentTelemetry[studentId]?.groupId || 'board-2'));
      const seed = typeof payload.seed === 'number' ? payload.seed : nowMs;
      const twin = generateTwinProblem(templateId, seed);

      state.activeTwins[studentId] = twin;
      state.twinFailCounts[studentId] = 0;
      state.skillMastery[studentId] = 'ASSISTED_YELLOW';
      if (state.studentTelemetry[studentId]) {
        state.studentTelemetry[studentId].twinStatus = 'PENDING';
        state.studentTelemetry[studentId].scaffoldLevel = 0;
        state.studentTelemetry[studentId].lastActiveAt = nowMs;
      }
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();

      this.sendToStudentAndTeachers(studentId, {
        type: 'twin:assigned',
        payload: {
          studentId,
          problem: twin,
          masteryState: 'ASSISTED_YELLOW',
          updatedAt: nowIso,
        },
      });
      this.broadcastRadarSnapshot(state, true);
      return;
    }

    if (type === 'twin:submit') {
      const studentId = String(payload.studentId || att.studentId || '').slice(0, 64);
      const problemId = String(payload.problemId || '').slice(0, 128);
      const answerLatex = String(payload.answerLatex || '');
      const twin = state.activeTwins[studentId];
      if (!twin || twin.id !== problemId) {
        this.sendWsError(ws, 'TWIN_NOT_FOUND', 'Không tìm thấy bài toán Song sinh đang mở cho học sinh này.');
        return;
      }

      const passed =
        Boolean(payload.verifiedByComputeEngine) ||
        verifyTwinAnswerDeterministic(twin, answerLatex);
      const prevFails = state.twinFailCounts[studentId] || 0;
      const transition = evaluateTwinTransition({
        usedScaffoldLevel: clampScaffold(payload.usedScaffoldLevel, 2),
        twinStatus: 'PENDING',
        submittedCorrect: passed,
        twinConsecutiveFails: prevFails,
      });

      state.skillMastery[studentId] = transition.masteryState;
      if (passed) {
        state.activeTwins[studentId] = null;
        state.twinFailCounts[studentId] = 0;
      } else {
        state.twinFailCounts[studentId] = prevFails + 1;
      }

      const stuTel = state.studentTelemetry[studentId];
      if (stuTel) {
        stuTel.twinStatus = transition.nextTwinStatus;
        stuTel.lastActiveAt = nowMs;
        if (passed) {
          stuTel.consecutiveErrors = 0;
          stuTel.lastStepPassedAt = nowMs;
          stuTel.helpRequested = false;
        } else {
          stuTel.consecutiveErrors += 1;
          if (transition.unlockFallbackTL1) {
            stuTel.scaffoldLevel = 1;
          }
          if (transition.alertTeacherRadar) {
            stuTel.helpRequested = true;
          }
        }
      }

      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();

      this.sendToStudentAndTeachers(studentId, {
        type: 'twin:result',
        payload: {
          studentId,
          problemId,
          passed,
          masteryState: transition.masteryState,
          unlockFallbackTL1: transition.unlockFallbackTL1,
          feedbackVi: transition.studentFeedbackVi,
          updatedAt: nowIso,
        },
      });
      this.broadcastRadarSnapshot(state, transition.alertTeacherRadar || passed);
      return;
    }

    if (type === 'classroom:patch') {
      state.patch = { ...state.patch, ...payload };
      if (payload.radarThresholds && typeof payload.radarThresholds === 'object') {
        state.radarThresholds = {
          ...state.radarThresholds,
          ...(payload.radarThresholds as Partial<ZpdThresholds>),
        };
      }
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'classroom:patched',
        payload: { patch: payload, version: state.version, updatedAt: nowIso },
      });
      return;
    }

    if (type === 'geometry3d:sync') {
      state.geometry3d = {
        presetId: typeof payload.presetId === 'string' ? payload.presetId : state.geometry3d?.presetId,
        azimuth: typeof payload.azimuth === 'number' ? payload.azimuth : state.geometry3d?.azimuth,
        elevation: typeof payload.elevation === 'number' ? payload.elevation : state.geometry3d?.elevation,
        sliceRatio: typeof payload.sliceRatio === 'number' ? payload.sliceRatio : state.geometry3d?.sliceRatio,
        showLabels: typeof payload.showLabels === 'boolean' ? payload.showLabels : state.geometry3d?.showLabels,
        updatedBy: att.displayName || 'Giáo viên',
        updatedAt: nowIso,
      };
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast(
        {
          type: 'geometry3d:synced',
          payload: { geometry3d: state.geometry3d, version: state.version, updatedAt: nowIso },
        },
        ws
      );
      return;
    }

    // ZPD 4-Grade Audio Routing
    if (type === 'audio:route') {
      const target = sanitizeAudioTarget(payload.target);
      const customLabel =
        typeof payload.label === 'string' && payload.label.trim()
          ? payload.label.trim().slice(0, 80)
          : AUDIO_ROUTE_LABELS[target];
      const allowedSpeakerPeerIds = Array.isArray(payload.allowedSpeakerPeerIds)
        ? payload.allowedSpeakerPeerIds
            .filter((id): id is string => typeof id === 'string' && id.length <= 64)
            .slice(0, 20)
        : state.audioRoute.allowedSpeakerPeerIds;

      state.audioRoute = {
        target,
        label: customLabel,
        allowedSpeakerPeerIds,
        updatedBy: att.displayName || 'Giáo viên',
        updatedAt: nowIso,
      };
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'audio:routed',
        payload: { audioRoute: state.audioRoute, version: state.version, updatedAt: nowIso },
      });
      return;
    }

    // Cloudflare Realtime SFU Track Directory
    if (type === 'sfu:track_announce') {
      const sessionId = typeof payload.sessionId === 'string' ? payload.sessionId.trim().slice(0, 128) : '';
      const trackNames = Array.isArray(payload.trackNames)
        ? payload.trackNames.filter((t): t is string => typeof t === 'string' && t.length <= 128).slice(0, 8)
        : [];
      if (!sessionId || trackNames.length === 0) return;

      state.sfuTracks[att.peerId] = {
        peerId: att.peerId,
        sessionId,
        trackNames,
        role: typeof payload.role === 'string' ? payload.role.slice(0, 24) : att.role,
        displayName: typeof payload.displayName === 'string' ? payload.displayName.slice(0, 80) : att.displayName,
        clusterId: typeof payload.clusterId === 'string' ? payload.clusterId.slice(0, 32) : att.clusterId,
        hasAudio: payload.hasAudio !== false,
        hasVideo: Boolean(payload.hasVideo),
        updatedAt: nowIso,
      };
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'sfu:tracks_updated',
        payload: { tracks: Object.values(state.sfuTracks), version: state.version, updatedAt: nowIso },
      });
      return;
    }

    if (type === 'sfu:track_remove') {
      if (state.sfuTracks[att.peerId]) {
        delete state.sfuTracks[att.peerId];
        state.version += 1;
        state.updatedAt = nowIso;
        await this.persistState();
        this.broadcast({
          type: 'sfu:tracks_updated',
          payload: { tracks: Object.values(state.sfuTracks), version: state.version, updatedAt: nowIso },
        });
      }
      return;
    }

    // Student 1-tap Raise Hand
    if (type === 'hand:toggle') {
      const raised = Boolean(payload.raised);
      const existingIdx = state.raisedHands.findIndex((h) => h.peerId === att.peerId);
      if (raised && existingIdx === -1) {
        state.raisedHands = [
          ...state.raisedHands.slice(-39),
          {
            peerId: att.peerId,
            displayName: typeof payload.displayName === 'string' ? payload.displayName.slice(0, 80) : att.displayName,
            studentId: typeof payload.studentId === 'string' ? payload.studentId.slice(0, 64) : att.studentId,
            clusterId: typeof payload.clusterId === 'string' ? payload.clusterId.slice(0, 32) : att.clusterId,
            raisedAt: nowIso,
          },
        ];
      } else if (!raised && existingIdx !== -1) {
        state.raisedHands = state.raisedHands.filter((h) => h.peerId !== att.peerId);
      }
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'hand:updated',
        payload: { raisedHands: state.raisedHands, version: state.version, updatedAt: nowIso },
      });
      return;
    }

    // Teacher Synchronized Laser Pointer (throttled ~30ms, teacher-only, broadcast to Clean Stage + Students)
    if (type === 'teacher:cursor') {
      if (att.role !== 'teacher') {
        return;
      }
      const isActive = Boolean(payload.isActive);
      if (isActive && nowMs - this.lastCursorBroadcastMs < 30) {
        return;
      }
      this.lastCursorBroadcastMs = nowMs;
      this.broadcast(
        {
          type: 'teacher:cursor',
          payload: {
            blockId: String(payload.blockId || 'whiteboard') as TeacherCursorBlockId,
            x: clampNormalizedCoord(payload.x),
            y: clampNormalizedCoord(payload.y),
            isActive,
            timestampMs: nowMs,
          },
        },
        ws
      );
      return;
    }

    // Hybrid Audio Protocol (Single Active Audio Rule: google_meet_only vs zpd_cluster_sfu)
    if (type === 'audio:mode_switch') {
      if (att.role !== 'teacher') {
        this.sendWsError(ws, 'FORBIDDEN_AUDIO_MODE', 'Chỉ Giáo viên mới có quyền chuyển giao thức âm thanh.');
        return;
      }
      const nextAudioMode = sanitizeAudioMode(payload.audioMode, 'google_meet_only');
      state.audioMode = nextAudioMode;
      state.patch = { ...state.patch, audioMode: nextAudioMode };
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'audio:mode_switched',
        payload: {
          version: state.version,
          audioMode: nextAudioMode,
          switchedBy: att.displayName || 'Giáo viên',
          updatedAt: nowIso,
        },
      });
      return;
    }

    // Clean Stage Broadcast Overlay Configuration (PiP cam + QR Sandbox)
    if (type === 'stage:sync_config') {
      if (att.role !== 'teacher') {
        return;
      }
      const nextConfig = sanitizeCleanStageConfig(payload);
      state.stageConfig = nextConfig;
      state.patch = { ...state.patch, stageConfig: nextConfig };
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'stage:config_updated',
        payload: {
          version: state.version,
          stageConfig: nextConfig,
          updatedAt: nowIso,
        },
      });
      return;
    }

    // Safe pass-through for WebRTC signaling, Casio mirror, and spotlight (never principal:whisper)
    if (type === 'webrtc:signal' || type === 'calc:keystroke' || type === 'workspace:spotlight') {
      this.broadcast({ type, payload }, ws);
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const att = this.getAttachment(ws);
    try {
      ws.close();
    } catch {
      // Ignore already closed socket
    }
    if (att && this.roomState) {
      let dirty = false;
      if (this.roomState.sfuTracks[att.peerId]) {
        delete this.roomState.sfuTracks[att.peerId];
        dirty = true;
      }
      const nextHands = this.roomState.raisedHands.filter((h) => h.peerId !== att.peerId);
      if (nextHands.length !== this.roomState.raisedHands.length) {
        this.roomState.raisedHands = nextHands;
        dirty = true;
      }
      if (att.studentId && this.roomState.studentTelemetry[att.studentId]) {
        this.roomState.studentTelemetry[att.studentId].online = false;
        this.roomState.studentTelemetry[att.studentId].disconnectedSec = 25;
        dirty = true;
      }
      if (dirty) {
        this.roomState.version += 1;
        this.roomState.updatedAt = new Date().toISOString();
        await this.persistState();
        this.broadcast({
          type: 'sfu:tracks_updated',
          payload: {
            tracks: Object.values(this.roomState.sfuTracks),
            version: this.roomState.version,
            updatedAt: this.roomState.updatedAt,
          },
        });
        this.broadcast({
          type: 'hand:updated',
          payload: {
            raisedHands: this.roomState.raisedHands,
            version: this.roomState.version,
            updatedAt: this.roomState.updatedAt,
          },
        });
        this.broadcastRadarSnapshot(this.roomState, true);
      }
    }
    if (att?.role !== 'parent') {
      this.broadcastPresence();
    }
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }
}
