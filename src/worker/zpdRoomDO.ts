/**
 * Cloudflare Durable Object: ZpdRoomDO (WebSocket Hibernation API)
 * Authoritative edge room state for the 4-Board ZPD Classroom:
 *  - Real-time 4-grade whiteboard strokes & notes
 *  - Synchronized 3D Spatial Geometry Lab
 *  - ZPD 4-Grade Audio Routing (all 4 grades / individual board / bridge rescue group)
 *  - Cloudflare Realtime SFU Track Directory & Hand-Raise Queue
 *
 * 100% Web Standard / Cloudflare Workers runtime compatible (zero Node.js imports).
 */

interface DurableObjectStorageLike {
  get<T = unknown>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
}

interface DurableObjectStateLike {
  storage: DurableObjectStorageLike;
  acceptWebSocket(ws: WebSocket, tags?: string[]): void;
  getWebSockets(tag?: string): WebSocket[];
}

interface PeerAttachment {
  peerId: string;
  role: string;
  displayName: string;
  studentId?: string;
  clusterId?: string;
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
  bridge: 'Hướng dẫn riêng Nhóm Cứu trợ ZPD',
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

export class ZpdRoomDO {
  private readonly ctx: DurableObjectStateLike;
  private roomState: RoomSnapshotState | null = null;

  constructor(ctx: DurableObjectStateLike) {
    this.ctx = ctx;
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
      updatedAt: nowIso,
    };
    return this.roomState;
  }

  private async persistState(): Promise<void> {
    if (!this.roomState) return;
    await this.ctx.storage.put('room_state', this.roomState);
  }

  private getConnectedPeers(): Array<Record<string, unknown>> {
    const sockets = this.ctx.getWebSockets();
    const peers: Array<Record<string, unknown>> = [];
    for (const ws of sockets) {
      const att = (ws as unknown as { deserializeAttachment?: () => PeerAttachment | null }).deserializeAttachment?.();
      if (att) {
        peers.push({
          peerId: att.peerId,
          role: att.role,
          displayName: att.displayName,
          studentId: att.studentId,
          clusterId: att.clusterId,
          joinedAt: att.joinedAt,
        });
      }
    }
    return peers;
  }

  private broadcast(message: Record<string, unknown>, exclude?: WebSocket): void {
    const payload = JSON.stringify(message);
    for (const ws of this.ctx.getWebSockets()) {
      if (exclude && ws === exclude) continue;
      try {
        ws.send(payload);
      } catch {
        // Closed socket will be cleaned up on close/error
      }
    }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const roomId = (url.searchParams.get('roomId') || 'tks-zpd-room-1').replace(/[^\w-]/g, '').slice(0, 64);

    // Internal HTTP snapshot read for D1/R2 persistence or live viewer count
    if (url.pathname.endsWith('/snapshot')) {
      const state = await this.loadState(roomId);
      const peers = this.getConnectedPeers();
      return new Response(
        JSON.stringify({
          ok: true,
          roomId: state.roomId,
          version: state.version,
          peerCount: peers.length,
          peers,
          audioRoute: state.audioRoute,
          sfuTracks: Object.values(state.sfuTracks),
          raisedHands: state.raisedHands,
          state,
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

    this.ctx.acceptWebSocket(server);
    const attachment: PeerAttachment = {
      peerId,
      role,
      displayName,
      studentId,
      clusterId,
      joinedAt: new Date().toISOString(),
    };
    (server as unknown as { serializeAttachment?: (a: PeerAttachment) => void }).serializeAttachment?.(attachment);

    const state = await this.loadState(roomId);
    const peers = this.getConnectedPeers();

    // Prune orphaned SFU tracks whose peerId is no longer connected
    const activePeerIds = new Set(peers.map((p) => String(p.peerId)));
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

    try {
      server.send(
        JSON.stringify({
          type: 'session:init',
          payload: {
            peerId,
            peers,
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
              updatedAt: state.updatedAt,
            },
          },
        })
      );
    } catch {
      // Ignore send failure on immediate disconnect
    }

    this.broadcast({ type: 'presence:update', payload: { peers } }, server);

    return new Response(null, { status: 101, webSocket: client } as ResponseInit & { webSocket: WebSocket });
  }

  async webSocketMessage(ws: WebSocket, rawMessage: string | ArrayBuffer): Promise<void> {
    const text = typeof rawMessage === 'string' ? rawMessage : new TextDecoder().decode(rawMessage);
    let event: { type?: string; payload?: Record<string, unknown> };
    try {
      event = JSON.parse(text) as { type?: string; payload?: Record<string, unknown> };
    } catch {
      return;
    }

    const type = event.type || '';
    const payload = event.payload || {};

    if (type === 'ws:ping') {
      ws.send(JSON.stringify({ type: 'ws:pong', payload: { sentAtMs: Number(payload.sentAtMs || Date.now()) } }));
      return;
    }

    const att = (ws as unknown as { deserializeAttachment?: () => PeerAttachment | null }).deserializeAttachment?.();

    if (type === 'presence:identify' && att) {
      const updated: PeerAttachment = {
        ...att,
        displayName: typeof payload.displayName === 'string' ? payload.displayName.slice(0, 80) : att.displayName,
        role: typeof payload.role === 'string' ? payload.role.slice(0, 24) : att.role,
        studentId: typeof payload.studentId === 'string' ? payload.studentId.slice(0, 64) : att.studentId,
        clusterId: typeof payload.clusterId === 'string' ? payload.clusterId.slice(0, 32) : att.clusterId,
      };
      (ws as unknown as { serializeAttachment?: (a: PeerAttachment) => void }).serializeAttachment?.(updated);
      this.broadcast({ type: 'presence:update', payload: { peers: this.getConnectedPeers() } });
      return;
    }

    const state = await this.loadState(this.roomState?.roomId || 'tks-zpd-room-1');
    const nowIso = new Date().toISOString();

    if (type === 'whiteboard:stroke_add') {
      const boardId = String(payload.boardId || 'board-1');
      const stroke = payload.stroke as { id?: string } | undefined;
      if (!stroke?.id) return;
      const wb = state.whiteboards[boardId] || { strokes: [], notes: [] };
      if (!wb.strokes.some((s) => (s as { id?: string }).id === stroke.id)) {
        wb.strokes = [...wb.strokes.slice(-149), stroke];
      }
      state.whiteboards[boardId] = wb;
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'whiteboard:stroke_added',
        payload: { boardId, stroke, version: state.version, updatedAt: nowIso },
      });
      return;
    }

    if (type === 'whiteboard:note_add') {
      const boardId = String(payload.boardId || 'board-1');
      const note = payload.note as { id?: string } | undefined;
      if (!note?.id) return;
      const wb = state.whiteboards[boardId] || { strokes: [], notes: [] };
      if (!wb.notes.some((n) => (n as { id?: string }).id === note.id)) {
        wb.notes = [...wb.notes.slice(-29), note];
      }
      state.whiteboards[boardId] = wb;
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'whiteboard:note_added',
        payload: { boardId, note, version: state.version, updatedAt: nowIso },
      });
      return;
    }

    if (type === 'whiteboard:board_replace') {
      const boardId = String(payload.boardId || 'board-1');
      const board = payload.board as { strokes?: unknown[]; notes?: unknown[] } | undefined;
      if (!board) return;
      state.whiteboards[boardId] = {
        strokes: Array.isArray(board.strokes) ? board.strokes.slice(-150) : [],
        notes: Array.isArray(board.notes) ? board.notes.slice(-30) : [],
        board,
      };
      state.version += 1;
      state.updatedAt = nowIso;
      await this.persistState();
      this.broadcast({
        type: 'whiteboard:board_replaced',
        payload: { boardId, board, version: state.version, updatedAt: nowIso },
      });
      return;
    }

    if (type === 'classroom:patch') {
      state.patch = { ...state.patch, ...payload };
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
        updatedBy: att?.displayName || 'Giáo viên',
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

    // ZPD 4-Grade Audio Routing (Teacher broadcasts to all 4 grades OR isolates 1 grade / bridge group)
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
        updatedBy: att?.displayName || 'Giáo viên',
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

    // Cloudflare Realtime SFU Track Directory (Idempotent announce & remove)
    if (type === 'sfu:track_announce' && att) {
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

    if (type === 'sfu:track_remove' && att) {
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

    // Student 1-tap Raise Hand for ZPD Voice Question
    if (type === 'hand:toggle' && att) {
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

    if (type === 'webrtc:signal' || type === 'calc:keystroke' || type === 'principal:whisper_send') {
      this.broadcast({ type, payload }, ws);
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    const att = (ws as unknown as { deserializeAttachment?: () => PeerAttachment | null }).deserializeAttachment?.();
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
      }
    }
    this.broadcast({ type: 'presence:update', payload: { peers: this.getConnectedPeers() } });
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }
}
