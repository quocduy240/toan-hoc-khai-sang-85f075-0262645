/**
 * Pure Domain Engine: Clean Stage & Public Sandbox Data Sanitizer
 * 100% Pure Web-Standard TypeScript (0 LLM SDK imports, 0 Node built-ins, < 1ms).
 *
 * Enforces strict privacy isolation for `ZpdCleanStageView` (#zpd-stage) and
 * `PublicLiveWatchPage` (?mode=sandbox):
 *  - Strips 100% of `principal:whisper`, Live Radar evaluations (RED/GREEN/BLUE),
 *    `stuck` labels, real student names, parent reports, enrollment requests,
 *    and internal classroom governance data.
 *  - Keeps ONLY spotlighted teaching artifacts (board problem, whiteboard strokes,
 *    Mafs graph parameters, 3D geometry state, calculator mirror) and questions
 *    explicitly pinned to class/bridge with anonymized author labels.
 */

export type CleanStageBlockId =
  | 'problem'
  | 'graph'
  | 'whiteboard'
  | 'geometry3d'
  | 'calculator'
  | 'bridge';

export type HybridAudioMode = 'google_meet_only' | 'zpd_cluster_sfu';

export interface CleanStageConfig {
  showTeacherPiP: boolean;
  showSandboxQr: boolean;
  publicWatchUrl: string | null;
}

export interface CleanStageCursorState {
  blockId: CleanStageBlockId;
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
  isActive: boolean;
  timestampMs: number;
}

export interface SanitizedStageQuestion {
  id: string;
  authorLabel: string; // Always anonymized, e.g. "Câu hỏi từ lớp"
  grade: string;
  boardId: string;
  text: string;
  imageDataUrl?: string;
  sketchSnapshotUrl?: string;
  status: 'presenting_class' | 'presenting_shared';
  approvedHints: Array<{
    id: string;
    authorLabel: string;
    text: string;
  }>;
  createdAt: string;
}

export interface SanitizedCleanStageState {
  roomId: string;
  version: number;
  teacherName: string;
  focusedBoardId: string | null;
  bridgeActive: boolean;
  bridgeScaffoldStep: number;
  slopeParam: number;
  interceptParam: number;
  tangentX: number;
  boardTiers: Record<string, string>;
  boardMetaOverrides: Record<string, unknown>;
  boardWhiteboards: Record<string, unknown>;
  spatialGeometry: Record<string, unknown> | null;
  spotlight: {
    boardId: string;
    section: string;
    label: string;
    teacherName: string;
    updatedAt: string;
  } | null;
  pinnedClassQuestions: SanitizedStageQuestion[];
  livestreamActive: boolean;
  hideStudentsEnforced: true;
  audioMode: HybridAudioMode;
  stageConfig: CleanStageConfig;
  updatedAt: string;
}

export const DEFAULT_CLEAN_STAGE_CONFIG: CleanStageConfig = {
  showTeacherPiP: true,
  showSandboxQr: false,
  publicWatchUrl: null,
};

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function safeStr(v: unknown, maxLen: number, fallback = ''): string {
  if (typeof v !== 'string') return fallback;
  return v.trim().slice(0, maxLen) || fallback;
}

function safeNum(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

export function clampNormalizedCoord(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return 0.5;
  return Math.max(0, Math.min(1, v));
}

export function sanitizeAudioMode(raw: unknown, fallback: HybridAudioMode = 'google_meet_only'): HybridAudioMode {
  if (raw === 'google_meet_only' || raw === 'zpd_cluster_sfu') return raw;
  return fallback;
}

export function sanitizeCleanStageConfig(raw: unknown): CleanStageConfig {
  if (!isObj(raw)) return { ...DEFAULT_CLEAN_STAGE_CONFIG };
  const urlRaw = typeof raw.publicWatchUrl === 'string' ? raw.publicWatchUrl.trim() : '';
  const safeUrl =
    urlRaw && (urlRaw.startsWith('https://') || urlRaw.startsWith('http://') || urlRaw.startsWith('/'))
      ? urlRaw.slice(0, 500)
      : null;
  return {
    showTeacherPiP: typeof raw.showTeacherPiP === 'boolean' ? raw.showTeacherPiP : true,
    showSandboxQr: typeof raw.showSandboxQr === 'boolean' ? raw.showSandboxQr : false,
    publicWatchUrl: safeUrl,
  };
}

/**
 * Strips all sensitive/student-identifying/admin-only fields from classroom state
 * so `ZpdCleanStageView` and `PublicLiveWatchPage` NEVER receive:
 *  - principal whispers
 *  - radar statuses / priority scores / stuck reasons
 *  - student real names, emails, attempts, or mastery ratings
 *  - parent reports or enrollment requests
 */
export function sanitizeClassroomStateForCleanStage(
  rawState: unknown,
  roomIdFallback = 'tks-zpd-room-1'
): SanitizedCleanStageState {
  const src = isObj(rawState) ? rawState : {};
  const liveBroadcast = isObj(src.liveBroadcast) ? src.liveBroadcast : {};
  const pinnedQuestionId =
    typeof liveBroadcast.pinnedQuestionId === 'string' ? liveBroadcast.pinnedQuestionId : null;
  const pinnedBoardScope = liveBroadcast.pinnedBoardScope;

  // Only allow questions explicitly shared/pinned for class or bridge, with student identity stripped
  const rawQuestions = Array.isArray(src.mediaQuestions) ? src.mediaQuestions : [];
  const pinnedClassQuestions: SanitizedStageQuestion[] = [];

  for (const item of rawQuestions) {
    if (!isObj(item)) continue;
    const id = safeStr(item.id, 128);
    if (!id) continue;
    const status = item.status;
    const isClassVisible =
      status === 'presenting_class' ||
      status === 'presenting_shared' ||
      Boolean(item.sharedToClassBoard) ||
      (pinnedQuestionId === id && (pinnedBoardScope === 'class' || pinnedBoardScope === 'bridge'));

    if (!isClassVisible) continue;

    const rawHints = Array.isArray(item.peerHints) ? item.peerHints : [];
    const approvedHints = rawHints
      .filter((h) => isObj(h) && (h.approved === true || h.authorRole === 'teacher'))
      .slice(0, 4)
      .map((h) => {
        const rec = h as Record<string, unknown>;
        return {
          id: safeStr(rec.id, 128, 'hint'),
          authorLabel: rec.authorRole === 'teacher' ? 'Gợi mở từ Thầy' : 'Gợi ý đồng hành (Ẩn danh)',
          text: safeStr(rec.text, 500),
        };
      })
      .filter((h) => h.text.length > 0);

    pinnedClassQuestions.push({
      id,
      authorLabel: 'Câu hỏi từ lớp',
      grade: safeStr(item.grade, 40, 'Toán ZPD'),
      boardId: safeStr(item.boardId, 40, 'board-1'),
      text: safeStr(item.text, 1000),
      imageDataUrl: typeof item.imageDataUrl === 'string' ? item.imageDataUrl : undefined,
      sketchSnapshotUrl:
        typeof item.sketchSnapshotUrl === 'string' ? item.sketchSnapshotUrl : undefined,
      status: status === 'presenting_shared' ? 'presenting_shared' : 'presenting_class',
      approvedHints,
      createdAt: safeStr(item.createdAt, 64, new Date().toISOString()),
    });
  }

  // Sanitize whiteboard strokes/notes to strip any student real name metadata (`authorName`)
  const rawWhiteboards = isObj(src.boardWhiteboards) ? src.boardWhiteboards : {};
  const cleanWhiteboards: Record<string, unknown> = {};
  for (const [boardId, wb] of Object.entries(rawWhiteboards)) {
    if (!isObj(wb)) continue;
    const sanitizeStrokes = (list: unknown) =>
      Array.isArray(list)
        ? list.map((s) => {
            if (!isObj(s)) return s;
            return {
              ...s,
              authorName: s.authorRole === 'teacher' ? safeStr(s.authorName, 80, 'Giảng viên') : 'Bảng luyện tập',
            };
          })
        : [];
    const sanitizeNotes = (list: unknown) =>
      Array.isArray(list)
        ? list.map((n) => {
            if (!isObj(n)) return n;
            return {
              ...n,
              authorName: n.authorRole === 'teacher' ? safeStr(n.authorName, 80, 'Giảng viên') : 'Ghi chú lớp',
            };
          })
        : [];
    const pages = Array.isArray(wb.pages)
      ? wb.pages.map((pg) =>
          isObj(pg)
            ? {
                ...pg,
                strokes: sanitizeStrokes(pg.strokes),
                notes: sanitizeNotes(pg.notes),
              }
            : pg
        )
      : undefined;

    cleanWhiteboards[boardId] = {
      ...wb,
      strokes: sanitizeStrokes(wb.strokes),
      notes: sanitizeNotes(wb.notes),
      ...(pages ? { pages } : {}),
    };
  }

  const rawSpotlight = isObj(src.spotlight) ? src.spotlight : null;
  const spotlight = rawSpotlight
    ? {
        boardId: safeStr(rawSpotlight.boardId, 64, 'board-1'),
        section: safeStr(rawSpotlight.section, 32, 'whiteboard'),
        label: safeStr(rawSpotlight.label, 120, 'Bảng giảng chính'),
        teacherName: safeStr(rawSpotlight.teacherName, 100, 'Giảng viên'),
        updatedAt: safeStr(rawSpotlight.updatedAt, 64, new Date().toISOString()),
      }
    : null;

  const livestreamActive = Boolean(liveBroadcast.livestreamActive);
  const rawStageConfig = sanitizeCleanStageConfig(src.stageConfig);

  return {
    roomId: safeStr(src.roomId, 80, roomIdFallback),
    version: safeNum(src.version, 1),
    teacherName: safeStr(src.teacherName, 100, 'ThS. Nguyễn Minh Khôi'),
    focusedBoardId: typeof src.focusedBoardId === 'string' ? src.focusedBoardId : null,
    bridgeActive: Boolean(src.bridgeActive),
    bridgeScaffoldStep: Math.max(0, Math.min(3, Math.round(safeNum(src.bridgeScaffoldStep, 1)))),
    slopeParam: safeNum(src.slopeParam, 2),
    interceptParam: safeNum(src.interceptParam, -1),
    tangentX: safeNum(src.tangentX, 1),
    boardTiers: isObj(src.boardTiers)
      ? (Object.fromEntries(
          Object.entries(src.boardTiers).map(([k, v]) => [k, safeStr(v, 24, 'zpd')])
        ) as Record<string, string>)
      : { 'board-1': 'zpd', 'board-2': 'zpd', 'board-3': 'zpd', 'board-4': 'zpd' },
    boardMetaOverrides: isObj(src.boardMetaOverrides) ? src.boardMetaOverrides : {},
    boardWhiteboards: cleanWhiteboards,
    spatialGeometry: isObj(src.spatialGeometry) ? src.spatialGeometry : null,
    spotlight,
    pinnedClassQuestions,
    livestreamActive,
    hideStudentsEnforced: true,
    audioMode: sanitizeAudioMode(src.audioMode, 'google_meet_only'),
    stageConfig: {
      ...rawStageConfig,
      showSandboxQr: rawStageConfig.showSandboxQr || livestreamActive,
    },
    updatedAt: safeStr(src.updatedAt, 64, new Date().toISOString()),
  };
}

/**
 * Strips sensitive keys from an incremental `classroom:patched` payload before
 * forwarding it to a `clean_stage` or `sandbox_viewer` WebSocket client.
 */
export function sanitizeClassroomPatchForCleanStage(
  rawPatch: unknown
): Record<string, unknown> | null {
  if (!isObj(rawPatch)) return null;
  const ALLOWED_SAFE_PATCH_KEYS = new Set([
    'focusedBoardId',
    'bridgeActive',
    'bridgeScaffoldStep',
    'slopeParam',
    'interceptParam',
    'tangentX',
    'boardTiers',
    'boardMetaOverrides',
    'spatialGeometry',
    'audioMode',
    'stageConfig',
  ]);
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(rawPatch)) {
    if (ALLOWED_SAFE_PATCH_KEYS.has(k)) {
      clean[k] = v;
    }
  }
  return Object.keys(clean).length > 0 ? clean : null;
}

/**
 * Checks whether a WebSocket event type is safe to forward to a `clean_stage` or `sandbox_viewer` peer.
 * Strictly blocks `principal:whisper`, `zpd:radar_snapshot`, `enrollments:updated`, `reports:updated`,
 * `mic:governance_updated`, `twin:assigned`, `twin:result`, and `webrtc:signal`.
 */
export function isEventAllowedForCleanStage(eventType: string): boolean {
  const ALLOWED = new Set([
    'session:init',
    'session:hydrated',
    'classroom:patched',
    'broadcast:updated',
    'workspace:spotlight_updated',
    'whiteboard:stroke_added',
    'whiteboard:strokes_batched',
    'whiteboard:note_added',
    'whiteboard:board_replaced',
    'whiteboard:updated',
    'geometry3d:synced',
    'calc:mirrored',
    'teacher:cursor',
    'audio:mode_switched',
    'stage:config_updated',
    'ws:pong',
  ]);
  return ALLOWED.has(eventType);
}
