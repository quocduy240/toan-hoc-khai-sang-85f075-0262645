import { doc, getDoc, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { auth, db } from '../firebase';
import { INITIAL_ZPD_STUDENTS, type StudentZpdState, type ZpdClassroomStudent } from '../data/zpdClassroomData';
import {
  DEFAULT_ZPD_DISTRIBUTION,
  createEmptyWhiteboards,
  type BoardWhiteboardData,
  type ClassroomPeer,
  type ClientWsEvent,
  type ServerWsEvent,
  type SharedClassroomState,
  type ZpdDistributionMap,
} from '../types/zpdWhiteboard';

export type RealtimeConnectionStatus = 'connecting' | 'connected' | 'reconnecting' | 'offline';

export function createDefaultSharedClassroomState(roomId = 'tks-zpd-room-1'): SharedClassroomState {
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
    zpdDistribution: {
      independent: { ...DEFAULT_ZPD_DISTRIBUTION.independent },
      in_zpd: { ...DEFAULT_ZPD_DISTRIBUTION.in_zpd },
      stuck: { ...DEFAULT_ZPD_DISTRIBUTION.stuck },
    },
    boardWhiteboards: createEmptyWhiteboards(),
    students: INITIAL_ZPD_STUDENTS.map((s) => ({ ...s })),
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
    case 'session:hydrated':
      return event.payload.state;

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

    case 'whiteboard:stroke_added': {
      const { boardId, stroke, version, updatedAt } = event.payload;
      const existingBoard: BoardWhiteboardData = prev.boardWhiteboards[boardId] || {
        strokes: [],
        notes: [],
      };
      // Idempotency guard against reconnect races or optimistic echoes
      if (existingBoard.strokes.some((s) => s.id === stroke.id)) {
        return { ...prev, version, updatedAt };
      }
      return {
        ...prev,
        version,
        updatedAt,
        boardWhiteboards: {
          ...prev.boardWhiteboards,
          [boardId]: {
            ...existingBoard,
            strokes: [...existingBoard.strokes.slice(-149), stroke],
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
      return {
        ...prev,
        version,
        updatedAt,
        boardWhiteboards: {
          ...prev.boardWhiteboards,
          [boardId]: {
            ...existingBoard,
            notes: [...existingBoard.notes.slice(-29), note],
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

    default:
      return prev;
  }
}

export interface ZpdRealtimeCallbacks {
  onStatus: (status: RealtimeConnectionStatus) => void;
  onEvent: (event: ServerWsEvent) => void;
  onPeers: (peers: ClassroomPeer[], selfPeerId: string | null) => void;
  onError: (msg: string) => void;
}

export class ZpdRealtimeClient {
  private ws: WebSocket | null = null;
  private roomId: string;
  private identity: {
    role: 'teacher' | 'student';
    displayName: string;
    studentId?: string;
    zpdLevel?: StudentZpdState;
  };
  private callbacks: ZpdRealtimeCallbacks;
  private queue: ClientWsEvent[] = [];
  private reconnectTimer: number | null = null;
  private reconnectAttempt = 0;
  private closedManually = false;
  private selfPeerId: string | null = null;

  constructor(
    roomId: string,
    identity: {
      role: 'teacher' | 'student';
      displayName: string;
      studentId?: string;
      zpdLevel?: StudentZpdState;
    },
    callbacks: ZpdRealtimeCallbacks
  ) {
    this.roomId = roomId;
    this.identity = identity;
    this.callbacks = callbacks;
  }

  connect() {
    this.closedManually = false;
    this.openSocket();
  }

  private openSocket() {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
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
        // Flush any queued outbound events
        while (this.queue.length > 0 && ws.readyState === WebSocket.OPEN) {
          const next = this.queue.shift();
          if (next) ws.send(JSON.stringify(next));
        }
      };

      ws.onmessage = (evt) => {
        try {
          const parsed = JSON.parse(String(evt.data)) as ServerWsEvent;
          if (parsed.type === 'session:init') {
            this.selfPeerId = parsed.payload.peerId;
            this.callbacks.onPeers(parsed.payload.peers, this.selfPeerId);
          } else if (parsed.type === 'presence:update') {
            this.callbacks.onPeers(parsed.payload.peers, this.selfPeerId);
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
        // onclose will trigger automatic reconnection
      };
    } catch {
      this.callbacks.onStatus('offline');
    }
  }

  send(event: ClientWsEvent) {
    if (event.type === 'presence:identify') {
      this.identity = { ...this.identity, ...event.payload };
    }
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(event));
    } else {
      // Buffer up to 30 pending actions during brief disconnect
      this.queue = [...this.queue.slice(-29), event];
    }
  }

  disconnect() {
    this.closedManually = true;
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
// CLOUD FIRESTORE DURABLE SNAPSHOT PERSISTENCE (zpd_sessions/{sessionId})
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

  // Compact whiteboards so payload stays well within Firestore 1MB document limit
  const compactWhiteboards: Record<string, BoardWhiteboardData> = {};
  for (const [bId, wb] of Object.entries(params.state.boardWhiteboards)) {
    compactWhiteboards[bId] = {
      strokes: (wb.strokes || []).slice(-60),
      notes: (wb.notes || []).slice(-20),
    };
  }

  const batch = writeBatch(db);
  batch.set(doc(db, 'zpd_sessions', sessionId), {
    roomId: sessionId,
    teacherUid: user.uid,
    teacherName,
    bridgeActive: Boolean(params.state.bridgeActive),
    bridgeScaffoldStep: Math.max(0, Math.min(3, Math.round(params.state.bridgeScaffoldStep))),
    slopeParam: Number(params.state.slopeParam) || 2,
    interceptParam: Number(params.state.interceptParam) || -1,
    tangentX: Number(params.state.tangentX) || 1,
    boardTiers: params.state.boardTiers,
    zpdDistribution: params.state.zpdDistribution,
    boardWhiteboards: compactWhiteboards,
    studentsState: (params.state.students || []).slice(0, 24),
    updatedAt: serverTimestamp(),
  });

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
    // Fallback single write if user is teacher without audit_logs write edge-case
    await setDoc(doc(db, 'zpd_sessions', sessionId), {
      roomId: sessionId,
      teacherUid: user.uid,
      teacherName,
      bridgeActive: Boolean(params.state.bridgeActive),
      bridgeScaffoldStep: Math.max(0, Math.min(3, Math.round(params.state.bridgeScaffoldStep))),
      slopeParam: Number(params.state.slopeParam) || 2,
      interceptParam: Number(params.state.interceptParam) || -1,
      tangentX: Number(params.state.tangentX) || 1,
      boardTiers: params.state.boardTiers,
      zpdDistribution: params.state.zpdDistribution,
      boardWhiteboards: compactWhiteboards,
      studentsState: (params.state.students || []).slice(0, 24),
      updatedAt: serverTimestamp(),
    });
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
    zpdDistribution: (d.zpdDistribution as ZpdDistributionMap) || base.zpdDistribution,
    boardWhiteboards:
      (d.boardWhiteboards as Record<string, BoardWhiteboardData>) || base.boardWhiteboards,
    students: Array.isArray(d.studentsState)
      ? (d.studentsState as ZpdClassroomStudent[])
      : base.students,
    updatedAt: new Date().toISOString(),
  };
}
