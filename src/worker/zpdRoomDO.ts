/**
 * Cloudflare Durable Object: ZpdRoomDO (WebSocket Hibernation API)
 * Authoritative edge room state for the 4-Board ZPD Classroom + synchronized 3D Spatial Lab.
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
  joinedAt: string;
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
  updatedAt: string;
}

interface WebSocketPairConstructor {
  new (): { 0: WebSocket; 1: WebSocket };
}

declare const WebSocketPair: WebSocketPairConstructor;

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
      this.roomState = stored;
      return stored;
    }
    this.roomState = {
      roomId,
      version: 1,
      patch: {},
      whiteboards: {},
      geometry3d: null,
      updatedAt: new Date().toISOString(),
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

    this.ctx.acceptWebSocket(server);
    const attachment: PeerAttachment = {
      peerId,
      role,
      displayName,
      studentId,
      joinedAt: new Date().toISOString(),
    };
    (server as unknown as { serializeAttachment?: (a: PeerAttachment) => void }).serializeAttachment?.(attachment);

    const state = await this.loadState(roomId);
    const peers = this.getConnectedPeers();

    try {
      server.send(
        JSON.stringify({
          type: 'session:init',
          payload: {
            peerId,
            peers,
            state: {
              roomId: state.roomId,
              version: state.version,
              ...state.patch,
              boardWhiteboards: state.whiteboards,
              geometry3d: state.geometry3d,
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
          payload: { ...state.geometry3d, version: state.version },
        },
        ws
      );
      return;
    }

    if (type === 'webrtc:signal' || type === 'calc:keystroke' || type === 'principal:whisper_send') {
      this.broadcast({ type, payload }, ws);
    }
  }

  async webSocketClose(ws: WebSocket): Promise<void> {
    try {
      ws.close();
    } catch {
      // Ignore already closed socket
    }
    this.broadcast({ type: 'presence:update', payload: { peers: this.getConnectedPeers() } });
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    await this.webSocketClose(ws);
  }
}
