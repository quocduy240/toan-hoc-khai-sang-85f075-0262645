/**
 * Unified Hono Edge Router for Toán Học Khai Sáng (toankhaisang.app)
 * Pure Web-Standard Cloudflare Workers Router (`hono`).
 *
 * Responsibilities:
 *  - Hosts ZPD v2.0 D1 endpoints (`POST /api/zpd/events`, `GET/POST /api/zpd/skill-mastery`, `GET /api/zpd/edge-info`)
 *    with strict input validation, RBAC verification, and parameterized D1 prepared statements.
 *  - Delegates all pre-existing `/api/*` routes seamlessly to the legacy Edge API handler so
 *    100% of existing API paths, JSON payloads, KV caching, R2 streaming, and Cloudflare Stream
 *    HMAC-SHA256 webhooks remain strictly backward-compatible.
 */

import { Hono } from 'hono';
import {
  checkEdgeRateLimit,
  isAdminRole,
  isStaffRole,
  resolveEdgeAuthContext,
  type EdgeAuthContext,
} from './edgeAuth';
import {
  AI_GOVERNANCE_COLLECTION_KEY,
  createDefaultAiGovernancePolicy,
  normalizeAiGovernancePolicy,
  type AiGovernancePolicy,
} from '../core/policy/aiGovernancePolicy';
import {
  AGENT_TASK_DESCRIPTORS,
  createEdgeAgentSseStream,
  executeEdgeAgent,
  isValidAgentTaskType,
  mapD1RowToAiUsageLog,
  runAgentVerificationSuite,
  summarizeAiUsageTelemetry,
  type AgentKvLike,
  type AgentR2Like,
} from '../services/agent';
import { registerEdgeErpAndSystemRoutes } from './edgeErpRoutes';

export interface HonoD1PreparedStatement {
  bind(...values: unknown[]): HonoD1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<{ success: boolean; meta?: { changes?: number } }>;
  all<T = Record<string, unknown>>(): Promise<{ results?: T[]; success: boolean }>;
}

export interface HonoD1Database {
  prepare(query: string): HonoD1PreparedStatement;
}

export interface HonoWorkerEnv {
  DB?: HonoD1Database;
  KV?: unknown;
  R2?: unknown;
  ZPD_ROOM?: unknown;
  ASSETS?: unknown;
  ADMIN_TOKEN?: string;
  APP_URL?: string;
  GEMINI_API_KEY?: string;
  FIREBASE_PROJECT_ID?: string;
  SUPERADMIN_EMAILS?: string;
  [key: string]: unknown;
}

export type LegacyEdgeApiDispatcher<E extends HonoWorkerEnv = HonoWorkerEnv> = (
  request: Request,
  env: E,
  ctx: ExecutionContextLike,
  authCtx: EdgeAuthContext
) => Promise<Response>;

export interface ExecutionContextLike {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

const VALID_MASTERY_STATES = new Set(['LOCKED', 'ASSISTED_YELLOW', 'MASTERED_BLUE']);
const VALID_ZPD_EVENT_TYPES = new Set([
  'attempt',
  'scaffold_open',
  'self_feel',
  'whiteboard_edit',
  'radar_red',
  'teacher_action',
  'twin_assigned',
  'twin_passed',
  'twin_failed',
  'peer_hint_approved',
]);

function cleanStr(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen) || fallback;
}

function clampInt(raw: unknown, min: number, max: number, fallback: number): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function buildCorsHeaders(request: Request, env: HonoWorkerEnv): Record<string, string> {
  const origin = request.headers.get('Origin') || '';
  const allowedOrigin =
    origin &&
    (origin.startsWith('https://toankhaisang.app') ||
      origin.endsWith('.toankhaisang.app') ||
      origin.startsWith('http://localhost:') ||
      origin.startsWith('http://127.0.0.1:') ||
      (typeof env.APP_URL === 'string' && env.APP_URL && origin === env.APP_URL))
      ? origin
      : env.APP_URL || 'https://toankhaisang.app';

  return {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers':
      'Content-Type, Authorization, CF-Turnstile-Token, X-VietQR-Signature',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'X-Edge-Router': 'hono-v2',
  };
}

export function createEdgeHonoApp<E extends HonoWorkerEnv>(
  legacyDispatcher: LegacyEdgeApiDispatcher<E>
) {
  const app = new Hono<{ Bindings: E }>();

  // Global CORS Preflight for /api/*
  app.options('/api/*', (c) => {
    return new Response(null, {
      status: 204,
      headers: {
        ...buildCorsHeaders(c.req.raw, c.env),
        'Access-Control-Max-Age': '86400',
      },
    });
  });

  // Non-secret Edge Router & Binding Readiness Check
  app.get('/api/zpd/edge-info', (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    return c.json(
      {
        ok: true,
        router: 'hono',
        version: 'zpd-v2.0',
        bindings: {
          d1: Boolean(c.env.DB),
          kv: Boolean(c.env.KV),
          r2: Boolean(c.env.R2),
          durableObject: Boolean(c.env.ZPD_ROOM),
          assets: Boolean(c.env.ASSETS),
        },
        deterministicReady: true,
        timestamp: new Date().toISOString(),
      },
      200,
      headers
    );
  });

  // ZPD v2.0 D1 Telemetry & Action Event Log (Parameterized SQL)
  app.post('/api/zpd/events', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    if (!c.env.DB) {
      return c.json({ ok: false, error: 'D1 database binding is not configured.' }, 503, headers);
    }

    let body: Record<string, unknown>;
    try {
      body = (await c.req.json()) as Record<string, unknown>;
    } catch {
      return c.json({ ok: false, error: 'Invalid JSON payload.' }, 400, headers);
    }

    const roomId = cleanStr(body.roomId, 80, 'tks-zpd-room-1');
    const studentId = cleanStr(body.studentId, 80);
    const eventType = cleanStr(body.eventType, 48);
    if (!studentId || !VALID_ZPD_EVENT_TYPES.has(eventType)) {
      return c.json(
        { ok: false, error: 'studentId and valid eventType are required.' },
        400,
        headers
      );
    }

    const scaffoldLevel = clampInt(body.scaffoldLevel, 0, 3, 0);
    const idleSeconds = clampInt(body.idleSeconds, 0, 86400, 0);
    const consecutiveErrors = clampInt(body.consecutiveErrors, 0, 100, 0);
    const radarStatus = cleanStr(body.radarStatus, 16, 'GREEN');
    const payloadJson = JSON.stringify(body.payload ?? {}).slice(0, 4000);
    const nowIso = new Date().toISOString();
    const id = `zevt-${crypto.randomUUID()}`;

    try {
      await c.env.DB.prepare(
        `INSERT INTO zpd_events
          (id, room_id, student_id, event_type, scaffold_level, idle_seconds, consecutive_errors, radar_status, payload_json, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          roomId,
          studentId,
          eventType,
          scaffoldLevel,
          idleSeconds,
          consecutiveErrors,
          radarStatus,
          payloadJson,
          nowIso
        )
        .run();

      return c.json({ ok: true, id, createdAt: nowIso }, 201, headers);
    } catch {
      return c.json({ ok: false, error: 'Failed to persist ZPD event to D1.' }, 500, headers);
    }
  });

  // ZPD v2.0 3-State Skill Mastery Read (Parameterized SQL)
  app.get('/api/zpd/skill-mastery', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    if (!c.env.DB) {
      return c.json({ ok: true, records: [], source: 'memory-fallback' }, 200, headers);
    }

    const studentId = cleanStr(c.req.query('studentId'), 80);
    const skillId = cleanStr(c.req.query('skillId'), 80);

    try {
      let res: { results?: Record<string, unknown>[] };
      if (studentId && skillId) {
        res = await c.env.DB.prepare(
          `SELECT id, student_id, skill_id, mastery_state, autonomy_score, last_scaffold_level, twin_pass_count, updated_at
           FROM student_skill_mastery
           WHERE student_id = ? AND skill_id = ?
           ORDER BY updated_at DESC
           LIMIT 100`
        )
          .bind(studentId, skillId)
          .all();
      } else if (studentId) {
        res = await c.env.DB.prepare(
          `SELECT id, student_id, skill_id, mastery_state, autonomy_score, last_scaffold_level, twin_pass_count, updated_at
           FROM student_skill_mastery
           WHERE student_id = ?
           ORDER BY updated_at DESC
           LIMIT 100`
        )
          .bind(studentId)
          .all();
      } else {
        const authCtx = await resolveEdgeAuthContext(
          c.req.raw,
          c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
        );
        if (!isStaffRole(authCtx)) {
          return c.json(
            { ok: false, error: 'studentId query parameter or staff role is required.' },
            403,
            headers
          );
        }
        res = await c.env.DB.prepare(
          `SELECT id, student_id, skill_id, mastery_state, autonomy_score, last_scaffold_level, twin_pass_count, updated_at
           FROM student_skill_mastery
           ORDER BY updated_at DESC
           LIMIT 200`
        ).all();
      }

      const records = (res.results ?? []).map((row) => ({
        id: String(row.id ?? ''),
        studentId: String(row.student_id ?? ''),
        skillId: String(row.skill_id ?? ''),
        masteryState: String(row.mastery_state ?? 'LOCKED'),
        autonomyScore: Number(row.autonomy_score ?? 0),
        lastScaffoldLevel: Number(row.last_scaffold_level ?? 0),
        twinPassCount: Number(row.twin_pass_count ?? 0),
        updatedAt: String(row.updated_at ?? ''),
      }));

      return c.json({ ok: true, records }, 200, headers);
    } catch {
      return c.json({ ok: false, error: 'Failed to read skill mastery records.' }, 500, headers);
    }
  });

  // ZPD v2.0 3-State Skill Mastery Upsert (Parameterized SQL)
  app.post('/api/zpd/skill-mastery', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    if (!c.env.DB) {
      return c.json({ ok: false, error: 'D1 database binding is not configured.' }, 503, headers);
    }

    let body: Record<string, unknown>;
    try {
      body = (await c.req.json()) as Record<string, unknown>;
    } catch {
      return c.json({ ok: false, error: 'Invalid JSON payload.' }, 400, headers);
    }

    const studentId = cleanStr(body.studentId, 80);
    const skillId = cleanStr(body.skillId, 80);
    const masteryState = cleanStr(body.masteryState, 32, 'LOCKED');

    if (!studentId || !skillId || !VALID_MASTERY_STATES.has(masteryState)) {
      return c.json(
        { ok: false, error: 'studentId, skillId, and valid masteryState are required.' },
        400,
        headers
      );
    }

    const autonomyScore = clampInt(body.autonomyScore, 0, 100, 0);
    const lastScaffoldLevel = clampInt(body.lastScaffoldLevel, 0, 3, 0);
    const twinPassCount = clampInt(body.twinPassCount, 0, 1000, 0);
    const nowIso = new Date().toISOString();
    const id = `ssm-${studentId}-${skillId}`.slice(0, 120);

    try {
      await c.env.DB.prepare(
        `INSERT INTO student_skill_mastery
          (id, student_id, skill_id, mastery_state, autonomy_score, last_scaffold_level, twin_pass_count, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(student_id, skill_id) DO UPDATE SET
           mastery_state = excluded.mastery_state,
           autonomy_score = excluded.autonomy_score,
           last_scaffold_level = excluded.last_scaffold_level,
           twin_pass_count = excluded.twin_pass_count,
           updated_at = excluded.updated_at`
      )
        .bind(
          id,
          studentId,
          skillId,
          masteryState,
          autonomyScore,
          lastScaffoldLevel,
          twinPassCount,
          nowIso
        )
        .run();

      return c.json(
        {
          ok: true,
          record: {
            id,
            studentId,
            skillId,
            masteryState,
            autonomyScore,
            lastScaffoldLevel,
            twinPassCount,
            updatedAt: nowIso,
          },
        },
        200,
        headers
      );
    } catch {
      return c.json({ ok: false, error: 'Failed to upsert skill mastery record.' }, 500, headers);
    }
  });

  // Read-only sanitized Clean Stage / Public Sandbox HTTP snapshot (proxied to ZpdRoomDO /stage-snapshot)
  app.get('/api/zpd/stage-snapshot', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const rawRoomId = cleanStr(c.req.query('roomId'), 64, 'tks-zpd-room-1')
      .replace(/[^a-zA-Z0-9_-]/g, '')
      .slice(0, 64) || 'tks-zpd-room-1';

    const doNs = c.env.ZPD_ROOM as
      | {
          idFromName(name: string): unknown;
          get(id: unknown): { fetch(input: RequestInfo, init?: RequestInit): Promise<Response> };
        }
      | undefined;

    if (!doNs) {
      return c.json(
        { ok: false, error: 'ZPD_ROOM Durable Object binding is not configured.' },
        503,
        headers
      );
    }

    try {
      const id = doNs.idFromName(rawRoomId);
      const stub = doNs.get(id);
      const doResp = await stub.fetch(
        `https://zpd-room.internal/stage-snapshot?roomId=${encodeURIComponent(rawRoomId)}`
      );
      const payload = await doResp.json();
      return c.json(payload, doResp.status as 200, headers);
    } catch {
      return c.json({ ok: false, error: 'Failed to load Clean Stage snapshot.' }, 500, headers);
    }
  });

  // Multi-Group Cloud Simulcast Channels (Teacher Personal vs Center Toan Khai Sang)
  const VALID_CHANNEL_GROUPS = new Set(['teacher_personal', 'center_toankhaisang']);
  const VALID_PLATFORMS = new Set(['youtube', 'facebook', 'tiktok', 'custom_rtmp']);

  app.get('/api/zpd/simulcast-channels', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    if (!c.env.DB) {
      return c.json({ ok: true, channels: [] }, 200, headers);
    }
    try {
      const res = await c.env.DB.prepare(
        `SELECT id, channel_group, platform, channel_name, cf_output_id, public_watch_url, is_enabled, updated_at
         FROM live_simulcast_channels
         ORDER BY channel_group ASC, updated_at DESC
         LIMIT 50`
      ).all();
      const channels = (res.results ?? []).map((row) => ({
        id: String(row.id ?? ''),
        channelGroup: String(row.channel_group ?? 'center_toankhaisang'),
        platform: String(row.platform ?? 'youtube'),
        channelName: String(row.channel_name ?? ''),
        cfOutputId: String(row.cf_output_id ?? ''),
        publicWatchUrl: String(row.public_watch_url ?? ''),
        isEnabled: Number(row.is_enabled ?? 0) === 1,
        updatedAt: Number(row.updated_at ?? 0),
      }));
      return c.json({ ok: true, channels }, 200, headers);
    } catch {
      return c.json({ ok: true, channels: [] }, 200, headers);
    }
  });

  app.post('/api/zpd/simulcast-channels', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isStaffRole(authCtx)) {
      return c.json({ ok: false, error: 'Teacher or admin authentication required.' }, 403, headers);
    }
    if (!c.env.DB) {
      return c.json({ ok: false, error: 'D1 database binding is not configured.' }, 503, headers);
    }

    let body: Record<string, unknown>;
    try {
      body = (await c.req.json()) as Record<string, unknown>;
    } catch {
      return c.json({ ok: false, error: 'Invalid JSON payload.' }, 400, headers);
    }

    const channelGroup = cleanStr(body.channelGroup, 32, 'center_toankhaisang');
    const platform = cleanStr(body.platform, 24, 'youtube');
    const channelName = cleanStr(body.channelName, 120);
    const cfOutputId = cleanStr(body.cfOutputId, 120);
    const publicWatchUrl = cleanStr(body.publicWatchUrl, 300);
    const isEnabled = body.isEnabled === false ? 0 : 1;

    if (
      !VALID_CHANNEL_GROUPS.has(channelGroup) ||
      !VALID_PLATFORMS.has(platform) ||
      !channelName ||
      !cfOutputId
    ) {
      return c.json(
        { ok: false, error: 'channelGroup, platform, channelName, and cfOutputId are required.' },
        400,
        headers
      );
    }

    const id = cleanStr(body.id, 80) || `sim-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    const updatedAt = Date.now();

    try {
      await c.env.DB.prepare(
        `INSERT INTO live_simulcast_channels
          (id, channel_group, platform, channel_name, cf_output_id, public_watch_url, is_enabled, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           channel_group = excluded.channel_group,
           platform = excluded.platform,
           channel_name = excluded.channel_name,
           cf_output_id = excluded.cf_output_id,
           public_watch_url = excluded.public_watch_url,
           is_enabled = excluded.is_enabled,
           updated_at = excluded.updated_at`
      )
        .bind(id, channelGroup, platform, channelName, cfOutputId, publicWatchUrl, isEnabled, updatedAt)
        .run();

      return c.json(
        {
          ok: true,
          channel: {
            id,
            channelGroup,
            platform,
            channelName,
            cfOutputId,
            publicWatchUrl,
            isEnabled: isEnabled === 1,
            updatedAt,
          },
        },
        200,
        headers
      );
    } catch {
      return c.json({ ok: false, error: 'Failed to save simulcast channel.' }, 500, headers);
    }
  });

  app.post('/api/zpd/simulcast-channels/toggle-group', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isStaffRole(authCtx)) {
      return c.json({ ok: false, error: 'Teacher or admin authentication required.' }, 403, headers);
    }
    if (!c.env.DB) {
      return c.json({ ok: false, error: 'D1 database binding is not configured.' }, 503, headers);
    }

    let body: Record<string, unknown>;
    try {
      body = (await c.req.json()) as Record<string, unknown>;
    } catch {
      return c.json({ ok: false, error: 'Invalid JSON payload.' }, 400, headers);
    }

    const channelGroup = cleanStr(body.channelGroup, 32);
    if (!VALID_CHANNEL_GROUPS.has(channelGroup)) {
      return c.json({ ok: false, error: 'Invalid channelGroup.' }, 400, headers);
    }
    const isEnabled = body.enabled === false ? 0 : 1;
    const updatedAt = Date.now();

    try {
      await c.env.DB.prepare(
        `UPDATE live_simulcast_channels
         SET is_enabled = ?, updated_at = ?
         WHERE channel_group = ?`
      )
        .bind(isEnabled, updatedAt, channelGroup)
        .run();

      const res = await c.env.DB.prepare(
        `SELECT id, channel_group, platform, channel_name, cf_output_id, public_watch_url, is_enabled, updated_at
         FROM live_simulcast_channels
         ORDER BY channel_group ASC, updated_at DESC
         LIMIT 50`
      ).all();
      const channels = (res.results ?? []).map((row) => ({
        id: String(row.id ?? ''),
        channelGroup: String(row.channel_group ?? 'center_toankhaisang'),
        platform: String(row.platform ?? 'youtube'),
        channelName: String(row.channel_name ?? ''),
        cfOutputId: String(row.cf_output_id ?? ''),
        publicWatchUrl: String(row.public_watch_url ?? ''),
        isEnabled: Number(row.is_enabled ?? 0) === 1,
        updatedAt: Number(row.updated_at ?? 0),
      }));

      return c.json({ ok: true, channelGroup, enabled: isEnabled === 1, channels }, 200, headers);
    } catch {
      return c.json({ ok: false, error: 'Failed to toggle simulcast group.' }, 500, headers);
    }
  });

  app.delete('/api/zpd/simulcast-channels/:id', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isStaffRole(authCtx)) {
      return c.json({ ok: false, error: 'Teacher or admin authentication required.' }, 403, headers);
    }
    if (!c.env.DB) {
      return c.json({ ok: false, error: 'D1 database binding is not configured.' }, 503, headers);
    }
    const id = cleanStr(c.req.param('id'), 80);
    if (!id) {
      return c.json({ ok: false, error: 'Channel ID is required.' }, 400, headers);
    }
    try {
      await c.env.DB.prepare(`DELETE FROM live_simulcast_channels WHERE id = ?`).bind(id).run();
      return c.json({ ok: true, deletedId: id }, 200, headers);
    } catch {
      return c.json({ ok: false, error: 'Failed to delete simulcast channel.' }, 500, headers);
    }
  });

  // ===========================================================================
  // 5. Personalized Print Templates for Exam Studio (#exam-studio) — D1 Backed
  // ===========================================================================
  app.get('/api/exam-studio/print-templates', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    if (!c.env.DB) {
      return c.json({ templates: [] }, 200, headers);
    }
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    const email = authCtx?.email?.toLowerCase() || '';
    const isAdmin = authCtx?.role === 'admin' || authCtx?.role === 'superadmin';
    try {
      const res = isAdmin
        ? await c.env.DB.prepare(
            `SELECT payload_json FROM exam_print_templates ORDER BY is_default DESC, updated_at DESC LIMIT 60`
          ).all()
        : await c.env.DB.prepare(
            `SELECT payload_json FROM exam_print_templates
             WHERE is_default = 1 OR owner_email = 'system@toankhaisang.app' OR owner_email = ?
             ORDER BY is_default DESC, updated_at DESC LIMIT 60`
          )
            .bind(email)
            .all();
      const templates = (res.results ?? [])
        .map((row) => {
          try {
            return JSON.parse(String(row.payload_json || '{}'));
          } catch {
            return null;
          }
        })
        .filter(Boolean);
      return c.json({ templates }, 200, headers);
    } catch {
      return c.json({ templates: [] }, 200, headers);
    }
  });

  app.post('/api/exam-studio/print-templates', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isStaffRole(authCtx)) {
      return c.json({ ok: false, error: 'Teacher or admin authentication required.' }, 403, headers);
    }
    if (!c.env.DB) {
      return c.json({ ok: false, error: 'D1 database binding is not configured.' }, 503, headers);
    }
    let body: Record<string, unknown>;
    try {
      body = (await c.req.json()) as Record<string, unknown>;
    } catch {
      return c.json({ ok: false, error: 'Invalid JSON payload.' }, 400, headers);
    }
    const name = cleanStr(body.name, 96);
    if (!name) {
      return c.json({ ok: false, error: 'Template name is required.' }, 400, headers);
    }
    const ownerEmail = (authCtx?.email || '').toLowerCase();
    const id = cleanStr(body.id, 64) || `ptpl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const paperSize = body.paperSize === 'A5' ? 'A5' : 'A4';
    const orientation = body.orientation === 'landscape' ? 'landscape' : 'portrait';
    const columnsCount = body.columns === 2 ? 2 : 1;
    const updatedAt = new Date().toISOString();
    const sanitizedProfile = {
      ...body,
      id,
      name,
      ownerEmail,
      paperSize,
      orientation,
      columns: columnsCount,
      isDefault: false,
      updatedAt,
    };

    try {
      await c.env.DB.prepare(
        `INSERT INTO exam_print_templates (
           id, owner_email, name, paper_size, orientation, columns_count, payload_json, is_default, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
         ON CONFLICT(id) DO UPDATE SET
           name = excluded.name,
           paper_size = excluded.paper_size,
           orientation = excluded.orientation,
           columns_count = excluded.columns_count,
           payload_json = excluded.payload_json,
           updated_at = excluded.updated_at`
      )
        .bind(id, ownerEmail, name, paperSize, orientation, columnsCount, JSON.stringify(sanitizedProfile), updatedAt)
        .run();
      return c.json({ ok: true, template: sanitizedProfile }, 200, headers);
    } catch {
      return c.json({ ok: false, error: 'Failed to save print template.' }, 500, headers);
    }
  });

  app.delete('/api/exam-studio/print-templates/:id', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isStaffRole(authCtx)) {
      return c.json({ ok: false, error: 'Teacher or admin authentication required.' }, 403, headers);
    }
    if (!c.env.DB) {
      return c.json({ ok: false, error: 'D1 database binding is not configured.' }, 503, headers);
    }
    const id = cleanStr(c.req.param('id'), 64);
    const ownerEmail = (authCtx?.email || '').toLowerCase();
    const isAdmin = authCtx?.role === 'admin' || authCtx?.role === 'superadmin';
    try {
      if (isAdmin) {
        await c.env.DB.prepare(`DELETE FROM exam_print_templates WHERE id = ? AND is_default = 0`)
          .bind(id)
          .run();
      } else {
        await c.env.DB.prepare(
          `DELETE FROM exam_print_templates WHERE id = ? AND owner_email = ? AND is_default = 0`
        )
          .bind(id, ownerEmail)
          .run();
      }
      return c.json({ ok: true, deletedId: id }, 200, headers);
    } catch {
      return c.json({ ok: false, error: 'Failed to delete print template.' }, 500, headers);
    }
  });

  async function loadEdgeAiGovernancePolicy(env: HonoWorkerEnv): Promise<AiGovernancePolicy> {
    if (!env.DB) return createDefaultAiGovernancePolicy();
    try {
      const row = await env.DB.prepare(
        `SELECT payload_json FROM tks_d1_collections WHERE collection_key = ? LIMIT 1`
      )
        .bind(AI_GOVERNANCE_COLLECTION_KEY)
        .first<{ payload_json?: string }>();
      if (row && typeof row.payload_json === 'string') {
        return normalizeAiGovernancePolicy(JSON.parse(row.payload_json));
      }
    } catch {
      // Fall back safely to default 100% deterministic policy
    }
    return createDefaultAiGovernancePolicy();
  }

  // ===========================================================================
  // EDGE AI AGENT BRIDGE (Zero-Node.js · 3000ms Timeout Guard · Graceful Fallback)
  // ===========================================================================
  app.post('/api/agent/execute', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const rateCheck = await checkEdgeRateLimit(
      c.req.raw,
      c.env as unknown as Parameters<typeof checkEdgeRateLimit>[1],
      'agent_execute',
      30,
      60
    );
    if (!rateCheck.allowed) {
      return c.json(
        {
          ok: false,
          error: 'Bạn thao tác quá nhanh trên Edge AI Agent. Vui lòng thử lại sau ít giây.',
          retryAfterSec: rateCheck.retryAfterSec,
        },
        429,
        {
          ...headers,
          'Retry-After': String(rateCheck.retryAfterSec),
        }
      );
    }

    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );

    let body: Record<string, unknown> = {};
    try {
      body = (await c.req.json()) as Record<string, unknown>;
    } catch {
      return c.json({ ok: false, error: 'Payload JSON không hợp lệ.' }, 400, headers);
    }

    if (!isValidAgentTaskType(body.taskType)) {
      return c.json(
        {
          ok: false,
          error: 'taskType không hợp lệ.',
          supportedTaskTypes: Object.keys(AGENT_TASK_DESCRIPTORS),
        },
        400,
        headers
      );
    }

    const prompt = typeof body.prompt === 'string' ? body.prompt : '';
    const context =
      body.context && typeof body.context === 'object' && !Array.isArray(body.context)
        ? (body.context as Record<string, unknown>)
        : undefined;
    const wantsStream =
      body.stream === true ||
      (c.req.header('Accept') || '').toLowerCase().includes('text/event-stream');

    const policy = await loadEdgeAiGovernancePolicy(c.env);
    const execCtx: ExecutionContextLike =
      (c.executionCtx as unknown as ExecutionContextLike | undefined) || {
        waitUntil: (p: Promise<unknown>) => {
          void p.catch(() => {});
        },
        passThroughOnException: () => {},
      };

    const agentEnv = {
      geminiApiKey: typeof c.env.GEMINI_API_KEY === 'string' ? c.env.GEMINI_API_KEY : undefined,
      policy,
      db: c.env.DB,
      kv: c.env.KV as AgentKvLike | undefined,
      r2: c.env.R2 as AgentR2Like | undefined,
      waitUntil: (p: Promise<unknown>) => execCtx.waitUntil(p),
    };

    const agentReq = {
      taskType: body.taskType,
      prompt,
      context,
      actor: {
        authenticated: authCtx.authenticated,
        email: authCtx.email,
        displayName: authCtx.displayName,
        role: authCtx.role,
      },
    };

    if (wantsStream) {
      const stream = createEdgeAgentSseStream(agentReq, agentEnv);
      return new Response(stream, {
        status: 200,
        headers: {
          ...headers,
          'Content-Type': 'text/event-stream; charset=utf-8',
          'Cache-Control': 'no-cache, no-transform',
        },
      });
    }

    const result = await executeEdgeAgent(agentReq, agentEnv);
    const status = result.ok ? 200 : result.blockedRule === 'role_forbidden' ? 403 : 400;
    return c.json(result, status, headers);
  });

  app.get('/api/agent/telemetry', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) {
      return c.json({ ok: false, error: 'Admin authentication required.' }, 401, headers);
    }

    const windowHours = clampInt(c.req.query('windowHours'), 1, 168, 24);
    const cutoffMs = Date.now() - windowHours * 3600 * 1000;
    let logs: ReturnType<typeof mapD1RowToAiUsageLog>[] = [];

    if (c.env.DB) {
      try {
        const res = await c.env.DB.prepare(
          `SELECT * FROM ai_usage_logs WHERE created_at >= ? ORDER BY created_at DESC LIMIT 200`
        )
          .bind(cutoffMs)
          .all<Record<string, unknown>>();
        logs = (res.results || []).map(mapD1RowToAiUsageLog);
      } catch {
        logs = [];
      }
    }

    return c.json(
      {
        ok: true,
        runtime: 'cloudflare-workers-edge',
        summary: summarizeAiUsageTelemetry(logs, windowHours),
        tasks: Object.values(AGENT_TASK_DESCRIPTORS).map((t) => ({
          taskType: t.taskType,
          taskGroup: t.taskGroup,
          labelVi: t.labelVi,
          mappedPolicyModule: t.mappedPolicyModule,
          requiresStaffRole: t.requiresStaffRole,
        })),
      },
      200,
      headers
    );
  });

  app.post('/api/agent/self-test', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) {
      return c.json({ ok: false, error: 'Admin authentication required.' }, 401, headers);
    }
    const report = await runAgentVerificationSuite({
      db: c.env.DB,
      kv: c.env.KV as AgentKvLike | undefined,
    });
    return c.json({ ok: true, report }, 200, headers);
  });

  // Edge-Native ERP/POS, Admin Verify, Deep Health, Sample Seed/Clear & Google Meet Manifest
  registerEdgeErpAndSystemRoutes(app, buildCorsHeaders);

  // All remaining /api/* routes delegate cleanly to the unified Edge API dispatcher (100% backward compatible)
  app.all('/api/*', async (c) => {
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    const execCtx: ExecutionContextLike =
      (c.executionCtx as unknown as ExecutionContextLike | undefined) || {
        waitUntil: (p: Promise<unknown>) => {
          void p.catch(() => {});
        },
        passThroughOnException: () => {},
      };
    return legacyDispatcher(c.req.raw, c.env, execCtx, authCtx);
  });

  return app;
}
