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
  isStaffRole,
  resolveEdgeAuthContext,
  type EdgeAuthContext,
} from './edgeAuth';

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
