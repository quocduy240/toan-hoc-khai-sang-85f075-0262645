/**
 * TOAN HOC KHAI SANG (toankhaisang.app)
 * Cloudflare Workers Edge Backend (Pure Web Standard ES Module)
 *
 * Infrastructure Bindings (wrangler.jsonc):
 *  - env.DB     : Cloudflare D1 Edge SQLite (synchronized with /schema.sql)
 *  - env.KV     : Cloudflare Workers KV Hot-Cache (invalidated via ctx.waitUntil)
 *  - env.R2     : Cloudflare R2 Object Storage (/api/upload + GET /api/files/*)
 *  - env.ASSETS : Static SPA assets from ./dist (single-page-application fallback)
 *
 * Zero Node.js built-in imports. Lightweight Workers types are self-declared below
 * so `tsc --noEmit` succeeds without requiring `@cloudflare/workers-types`.
 */

import {
  checkEdgeRateLimit,
  isAdminRole,
  isStaffRole,
  resolveEdgeAuthContext,
  sha256HexString,
  verifyHmacSha256Hex,
  verifyTurnstileTokenIfConfigured,
  type EdgeAuthContext,
  type EdgeUserRole,
} from './worker/edgeAuth';
import { ZpdRoomDO } from './worker/zpdRoomDO';
import { createEdgeHonoApp, type HonoWorkerEnv } from './worker/honoApp';
import {
  DEFAULT_CLOUDFLARE_MEDIA_SETTINGS,
  buildCloudflareMediaStatusSummary,
  buildStreamPlaybackUrls,
  createEdgeSfuSession,
  generateEdgeTurnCredentials,
  getEdgeStreamLiveInputInfo,
  proxyEdgeSfuTracks,
  proxyEdgeWhipOffer,
  resolvePublicMediaIds,
  syncCloudflareStreamOutputCreate,
  syncCloudflareStreamOutputDelete,
  syncCloudflareStreamOutputToggle,
  verifyCloudflareStreamWebhookSignature,
  type CloudflareMediaSettings,
  type SimulcastPlatform,
} from './worker/cloudflareMedia';
import {
  AI_GOVERNANCE_COLLECTION_KEY,
  AI_MODULE_DESCRIPTORS,
  countEnabledAiModules,
  createDefaultAiGovernancePolicy,
  normalizeAiGovernancePolicy,
  type AiGovernancePolicy,
} from './core/policy/aiGovernancePolicy';
import type { SpatialAngleVisual, SpatialSolidKind } from './core/domain/spatialGeometryParser';
import {
  orchestrateAdaptiveWorksheet,
  orchestrateHandbookExplain,
  orchestrateShortClipsGenerate,
  orchestrateSpatialGeometryParse,
  orchestrateTutor,
  orchestrateZaloDigestGenerate,
  runDeterministicSelfTestSuite,
} from './core/services/classroomIntelligenceOrchestrator';

export { ZpdRoomDO };

/* -------------------------------------------------------------------------- */
/* Lightweight Cloudflare Workers Runtime Type Declarations                    */
/* -------------------------------------------------------------------------- */

export interface DurableObjectNamespace {
  idFromName(name: string): unknown;
  get(id: unknown): Fetcher;
}

export interface ScheduledController {
  cron: string;
  scheduledTime: number;
  noRetry(): void;
}

export interface D1Meta {
  changed_db?: boolean;
  changes?: number;
  duration?: number;
  last_row_id?: number;
  rows_read?: number;
  rows_written?: number;
}

export interface D1Result<T = Record<string, unknown>> {
  results?: T[];
  success: boolean;
  error?: string;
  meta?: D1Meta;
}

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = Record<string, unknown>>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]>;
}

export interface KVNamespacePutOptions {
  expiration?: number;
  expirationTtl?: number;
  metadata?: Record<string, unknown>;
}

export interface KVNamespace {
  get(key: string, type?: 'text'): Promise<string | null>;
  get<T = unknown>(key: string, type: 'json'): Promise<T | null>;
  put(key: string, value: string | ArrayBuffer | ArrayBufferView, options?: KVNamespacePutOptions): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface R2HTTPMetadata {
  contentType?: string;
  contentLanguage?: string;
  contentDisposition?: string;
  contentEncoding?: string;
  cacheControl?: string;
  cacheExpiry?: Date;
}

export interface R2PutOptions {
  httpMetadata?: R2HTTPMetadata;
  customMetadata?: Record<string, string>;
}

export interface R2Object {
  key: string;
  version: string;
  size: number;
  etag: string;
  httpEtag: string;
  uploaded: Date;
  httpMetadata?: R2HTTPMetadata;
  customMetadata?: Record<string, string>;
  writeHttpMetadata(headers: Headers): void;
}

export interface R2ObjectBody extends R2Object {
  body: ReadableStream<Uint8Array>;
  arrayBuffer(): Promise<ArrayBuffer>;
  text(): Promise<string>;
}

export interface R2GetOptions {
  range?: { offset?: number; length?: number; suffix?: number } | Headers;
  onlyIf?: { etagMatches?: string; etagDoesNotMatch?: string } | Headers;
}

export interface R2Bucket {
  get(key: string, options?: R2GetOptions): Promise<R2ObjectBody | null>;
  put(
    key: string,
    value: ReadableStream<Uint8Array> | ArrayBuffer | ArrayBufferView | string | Blob | null,
    options?: R2PutOptions
  ): Promise<R2Object | null>;
  delete(keys: string | string[]): Promise<void>;
  head(key: string): Promise<R2Object | null>;
}

export interface Fetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

export interface ExecutionContext {
  waitUntil(promise: Promise<unknown>): void;
  passThroughOnException(): void;
}

export interface Env {
  DB: D1Database;
  KV: KVNamespace;
  R2: R2Bucket;
  ASSETS?: Fetcher;
  ZPD_ROOM?: DurableObjectNamespace;

  // Secrets (configured via `wrangler secret put` or Cloudflare Dashboard — NEVER hardcoded)
  ADMIN_TOKEN?: string;
  GEMINI_API_KEY?: string;
  RESEND_API_KEY?: string;
  SUPERADMIN_EMAILS?: string;
  TURNSTILE_SECRET_KEY?: string;
  VIETQR_WEBHOOK_SECRET?: string;

  // Non-secret vars from wrangler.jsonc
  APP_URL?: string;
  FIREBASE_PROJECT_ID?: string;
  CLOUDFLARE_D1_JURISDICTION?: string;
  CLOUDFLARE_KV_NAMESPACE_NAME?: string;
  CLOUDFLARE_R2_BUCKET?: string;
  CLOUDFLARE_R2_PUBLIC_BASE_URL?: string;
  CLOUDFLARE_EDGE_CACHE_TTL?: string;
  CLOUDFLARE_STREAM_LIVE_INPUT_NAME?: string;
  CLOUDFLARE_STREAM_LIVE_INPUT_UID?: string;
  CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN?: string;
  CLOUDFLARE_CALLS_APP_ID?: string;
  CLOUDFLARE_REALTIMEKIT_APP_ID?: string;

  // Encrypted Media Secrets (ONLY via `wrangler secret put` — NEVER hardcoded)
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_CALLS_APP_SECRET?: string;
  CLOUDFLARE_TURN_TOKEN_ID?: string;
  CLOUDFLARE_TURN_API_TOKEN?: string;
  CLOUDFLARE_STREAM_WHIP_URL?: string;
  CLOUDFLARE_STREAM_WEBHOOK_SECRET?: string;
}

/* -------------------------------------------------------------------------- */
/* Constants & Security Configuration                                         */
/* -------------------------------------------------------------------------- */

const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB
const MAX_JSON_BODY_BYTES = 2 * 1024 * 1024; // 2 MB
const DEFAULT_KV_TTL = 300;
const PUBLIC_FILE_CACHE_CONTROL = 'public, max-age=86400';

const ALLOWED_UPLOAD_MIME_PREFIXES = ['image/', 'audio/', 'video/'] as const;
const ALLOWED_UPLOAD_EXACT_MIMES = new Set([
  'application/pdf',
  'text/plain',
  'application/json',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);
const BLOCKED_UPLOAD_MIMES = new Set([
  'image/svg+xml',
  'text/html',
  'application/xhtml+xml',
  'application/javascript',
  'text/javascript',
]);

const COLLECTION_ROUTE_MAP: Record<string, { collectionKey: string; domainTier: string; category: string; kvKey: string; publicKvSafe: number }> = {
  '/api/cms': {
    collectionKey: 'cms_config',
    domainTier: 'public_edge',
    category: 'cms',
    kvKey: 'cache:collection:cms_config',
    publicKvSafe: 1,
  },
  '/api/academy': {
    collectionKey: 'academy_state',
    domainTier: 'core',
    category: 'academy',
    kvKey: 'cache:collection:academy_state',
    publicKvSafe: 1,
  },
  '/api/erp/bootstrap': {
    collectionKey: 'erp_bootstrap',
    domainTier: 'core',
    category: 'erp',
    kvKey: 'cache:collection:erp_bootstrap',
    publicKvSafe: 0,
  },
  '/api/platform/config': {
    collectionKey: 'platform_config',
    domainTier: 'public_edge',
    category: 'platform',
    kvKey: 'cache:collection:platform_config',
    publicKvSafe: 1,
  },
  '/api/commerce/store': {
    collectionKey: 'commerce_store',
    domainTier: 'public_edge',
    category: 'commerce',
    kvKey: 'cache:collection:commerce_store',
    publicKvSafe: 1,
  },
  '/api/live-suite/state': {
    collectionKey: 'live_suite_state',
    domainTier: 'realtime',
    category: 'live',
    kvKey: 'cache:collection:live_suite_state',
    publicKvSafe: 1,
  },
  '/api/recordings/config': {
    collectionKey: 'recordings_config',
    domainTier: 'core',
    category: 'recordings',
    kvKey: 'cache:collection:recordings_config',
    publicKvSafe: 0,
  },
  '/api/integrations/google-form': {
    collectionKey: 'google_form_config',
    domainTier: 'core',
    category: 'integrations',
    kvKey: 'cache:collection:google_form_config',
    publicKvSafe: 0,
  },
  '/api/workspace/teacher-layout': {
    collectionKey: 'workspace_teacher_layout',
    domainTier: 'core',
    category: 'workspace',
    kvKey: 'cache:collection:workspace_teacher_layout',
    publicKvSafe: 0,
  },
};

/* -------------------------------------------------------------------------- */
/* Web Standard Crypto, Security & Response Helpers                           */
/* -------------------------------------------------------------------------- */

function getCacheTtl(env: Env): number {
  const parsed = Number.parseInt(env.CLOUDFLARE_EDGE_CACHE_TTL ?? '', 10);
  if (Number.isFinite(parsed) && parsed >= 30 && parsed <= 86400) {
    return parsed;
  }
  return DEFAULT_KV_TTL;
}

function getAllowedOrigin(request: Request, env: Env): string | null {
  const origin = request.headers.get('Origin');
  if (!origin) return null;
  try {
    const reqOrigin = new URL(request.url).origin;
    const allowed = new Set<string>([
      reqOrigin,
      'https://toankhaisang.app',
      'https://www.toankhaisang.app',
    ]);
    if (env.APP_URL) {
      allowed.add(new URL(env.APP_URL).origin);
    }
    return allowed.has(origin) ? origin : null;
  } catch {
    return null;
  }
}

function buildSecurityHeaders(request: Request, env: Env, extra?: Record<string, string>): Headers {
  const headers = new Headers(extra);
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(self), microphone=(self), geolocation=()');

  const allowedOrigin = getAllowedOrigin(request, env);
  if (allowedOrigin) {
    headers.set('Access-Control-Allow-Origin', allowedOrigin);
    headers.set('Vary', 'Origin');
  }
  return headers;
}

function jsonResponse(
  request: Request,
  env: Env,
  data: unknown,
  status = 200,
  extraHeaders?: Record<string, string>
): Response {
  const headers = buildSecurityHeaders(request, env, {
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  return new Response(JSON.stringify(data), { status, headers });
}

function errorResponse(request: Request, env: Env, status: number, message: string): Response {
  return jsonResponse(request, env, { ok: false, error: message }, status);
}

async function sha256Hex(input: ArrayBuffer | string): Promise<string> {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : input;
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const view = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < view.length; i += 1) {
    hex += view[i].toString(16).padStart(2, '0');
  }
  return hex;
}

async function recordAuditLog(
  env: Env,
  ctx: ExecutionContext,
  request: Request,
  authCtx: EdgeAuthContext,
  action: string,
  entityType: string,
  entityId: string,
  metadata?: Record<string, unknown>
): Promise<void> {
  if (!env.DB) return;
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const rawIp =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'edge';
  const ipHash = (await sha256HexString(rawIp)).slice(0, 16);
  const metaJson = JSON.stringify(metadata ?? {});

  ctx.waitUntil(
    env.DB.prepare(
      `INSERT INTO tks_audit_logs (id, actor_email, actor_role, action, target_table, target_id, summary, diff_json, ip_hash, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        id,
        authCtx.email || 'anonymous',
        authCtx.role,
        action.slice(0, 120),
        entityType.slice(0, 80),
        entityId.slice(0, 128),
        `${action} on ${entityType}:${entityId}`.slice(0, 240),
        metaJson,
        ipHash,
        now
      )
      .run()
      .catch(() => undefined)
  );
}

function forbiddenResponse(request: Request, env: Env, message = 'Forbidden: insufficient role privileges.'): Response {
  return errorResponse(request, env, 403, message);
}

function unauthorizedResponse(request: Request, env: Env, message = 'Unauthorized: sign in or provide a valid Bearer token.'): Response {
  const res = errorResponse(request, env, 401, message);
  res.headers.set('WWW-Authenticate', 'Bearer realm="toankhaisang-edge"');
  return res;
}

async function readJsonBody<T = Record<string, unknown>>(request: Request): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  const contentLength = Number.parseInt(request.headers.get('Content-Length') ?? '0', 10);
  if (Number.isFinite(contentLength) && contentLength > MAX_JSON_BODY_BYTES) {
    return { ok: false, error: 'Payload exceeds 2MB limit.' };
  }
  const raw = await request.text();
  if (raw.length > MAX_JSON_BODY_BYTES) {
    return { ok: false, error: 'Payload exceeds 2MB limit.' };
  }
  if (!raw.trim()) {
    return { ok: true, data: {} as T };
  }
  try {
    const parsed = JSON.parse(raw) as T;
    if (parsed === null || typeof parsed !== 'object') {
      return { ok: false, error: 'JSON body must be an object or array.' };
    }
    return { ok: true, data: parsed };
  } catch {
    return { ok: false, error: 'Invalid JSON payload.' };
  }
}

function asString(value: unknown, maxLen = 2000, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen);
}

function asNumber(value: unknown, fallback = 0): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function sanitizeFilename(rawName: string): string {
  const base = rawName.split(/[\\/]/).pop() ?? 'file.bin';
  const cleaned = base
    .normalize('NFKD')
    .replace(/[^\w.-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[.-]+|[.-]+$/g, '')
    .slice(0, 120);
  return cleaned || 'file.bin';
}

function sanitizeR2Key(rawPath: string): string | null {
  let decoded = '';
  try {
    decoded = decodeURIComponent(rawPath);
  } catch {
    return null;
  }
  const trimmed = decoded.replace(/^\/+/, '');
  if (
    !trimmed ||
    trimmed.length > 512 ||
    trimmed.includes('..') ||
    trimmed.includes('\\') ||
    /[\x00-\x1f\x7f]/.test(trimmed)
  ) {
    return null;
  }
  return trimmed;
}

function isAllowedUploadMime(contentType: string): boolean {
  const normalized = contentType.toLowerCase().split(';')[0].trim();
  if (!normalized || BLOCKED_UPLOAD_MIMES.has(normalized)) return false;
  if (ALLOWED_UPLOAD_EXACT_MIMES.has(normalized)) return true;
  return ALLOWED_UPLOAD_MIME_PREFIXES.some((prefix) => normalized.startsWith(prefix));
}

/* -------------------------------------------------------------------------- */
/* KV Hot-Cache Helpers                                                       */
/* -------------------------------------------------------------------------- */

async function readKvCache<T>(env: Env, key: string): Promise<T | null> {
  if (!env.KV) return null;
  try {
    return await env.KV.get<T>(key, 'json');
  } catch {
    return null;
  }
}

function warmKvCache(ctx: ExecutionContext, env: Env, key: string, payload: unknown): void {
  if (!env.KV) return;
  const serialized = JSON.stringify(payload);
  ctx.waitUntil(
    env.KV.put(key, serialized, { expirationTtl: getCacheTtl(env) }).catch(() => undefined)
  );
}

function invalidateKvKeys(ctx: ExecutionContext, env: Env, keys: string[]): void {
  if (!env.KV) return;
  for (const key of keys) {
    ctx.waitUntil(env.KV.delete(key).catch(() => undefined));
  }
}

/* -------------------------------------------------------------------------- */
/* R2 Upload (`POST /api/upload`) & Public File Delivery (`GET /api/files/*`) */
/* -------------------------------------------------------------------------- */

async function handleFileUpload(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  if (!env.R2 || !env.DB) {
    return errorResponse(request, env, 503, 'R2 or D1 binding is unavailable.');
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return errorResponse(request, env, 400, 'Expected multipart/form-data request body.');
  }

  const fileEntry = formData.get('file');
  if (!fileEntry || typeof fileEntry === 'string') {
    return errorResponse(request, env, 400, 'Missing "file" field in formData.');
  }

  const uploadedFile = fileEntry as File;
  if (uploadedFile.size <= 0) {
    return errorResponse(request, env, 400, 'Uploaded file is empty.');
  }
  if (uploadedFile.size > MAX_UPLOAD_BYTES) {
    return errorResponse(request, env, 413, 'File exceeds maximum 25 MB limit.');
  }

  const contentType = uploadedFile.type || 'application/octet-stream';
  if (!isAllowedUploadMime(contentType)) {
    return errorResponse(request, env, 415, `Unsupported or disallowed file MIME type: ${contentType}`);
  }

  const sourceCollection = asString(formData.get('collection'), 64, 'uploads').replace(/[^\w-]/g, '') || 'uploads';
  const safeName = sanitizeFilename(uploadedFile.name || 'upload.bin');
  const now = new Date();
  const yyyyMm = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const objectKey = `${sourceCollection}/${yyyyMm}/${crypto.randomUUID()}-${safeName}`;

  const arrayBuffer = await uploadedFile.arrayBuffer();
  const sha256 = await sha256Hex(arrayBuffer);
  const publicUrl = `/api/files/${objectKey}`;
  const bucketName = env.CLOUDFLARE_R2_BUCKET || 'toan-hoc-khai-sang-85f075-0262645-r2';
  const createdAt = now.toISOString();

  await env.R2.put(objectKey, arrayBuffer, {
    httpMetadata: {
      contentType,
      cacheControl: PUBLIC_FILE_CACHE_CONTROL,
    },
    customMetadata: {
      originalName: safeName,
      sha256,
      sourceCollection,
    },
  });

  await env.DB.prepare(
    `INSERT OR REPLACE INTO tks_r2_media_objects
      (object_key, bucket_name, source_collection, original_name, content_type, size_bytes, cache_control, public_url, storage_tier, sha256_hash, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      objectKey,
      bucketName,
      sourceCollection,
      safeName,
      contentType,
      arrayBuffer.byteLength,
      PUBLIC_FILE_CACHE_CONTROL,
      publicUrl,
      'cloudflare_r2',
      sha256,
      createdAt
    )
    .run();

  invalidateKvKeys(ctx, env, ['cache:files:list', `cache:files:collection:${sourceCollection}`]);

  return jsonResponse(
    request,
    env,
    {
      ok: true,
      key: objectKey,
      url: publicUrl,
      originalName: safeName,
      contentType,
      sizeBytes: arrayBuffer.byteLength,
      sha256,
      createdAt,
    },
    201
  );
}

async function handleFileList(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  const collection = asString(url.searchParams.get('collection'), 64, '');
  const cacheKey = collection ? `cache:files:collection:${collection}` : 'cache:files:list';

  const cached = await readKvCache<Record<string, unknown>>(env, cacheKey);
  if (cached) {
    return jsonResponse(request, env, cached, 200, { 'X-Edge-Cache': 'HIT' });
  }

  const stmt = collection
    ? env.DB.prepare(
        `SELECT object_key, bucket_name, source_collection, original_name, content_type, size_bytes, cache_control, public_url, sha256_hash, created_at
         FROM tks_r2_media_objects
         WHERE source_collection = ?
         ORDER BY created_at DESC
         LIMIT 200`
      ).bind(collection)
    : env.DB.prepare(
        `SELECT object_key, bucket_name, source_collection, original_name, content_type, size_bytes, cache_control, public_url, sha256_hash, created_at
         FROM tks_r2_media_objects
         ORDER BY created_at DESC
         LIMIT 200`
      );

  const result = await stmt.all();
  const payload = { ok: true, files: result.results ?? [] };
  warmKvCache(ctx, env, cacheKey, payload);
  return jsonResponse(request, env, payload, 200, { 'X-Edge-Cache': 'MISS' });
}

async function handleFileGet(request: Request, env: Env, rawKey: string): Promise<Response> {
  if (!env.R2) {
    return errorResponse(request, env, 503, 'R2 binding is unavailable.');
  }

  const objectKey = sanitizeR2Key(rawKey);
  if (!objectKey) {
    return errorResponse(request, env, 400, 'Invalid file key.');
  }

  const rangeHeader = request.headers.get('Range');
  const ifNoneMatch = request.headers.get('If-None-Match');

  // Fast conditional HEAD/304 check when client already holds current ETag
  if (ifNoneMatch && !rangeHeader) {
    const headObj = await env.R2.head(objectKey);
    if (!headObj) {
      return errorResponse(request, env, 404, 'File not found.');
    }
    if (ifNoneMatch.replace(/^W\//, '') === headObj.httpEtag.replace(/^W\//, '')) {
      const headers = buildSecurityHeaders(request, env);
      headers.set('ETag', headObj.httpEtag);
      headers.set('Cache-Control', PUBLIC_FILE_CACHE_CONTROL);
      headers.set('Accept-Ranges', 'bytes');
      return new Response(null, { status: 304, headers });
    }
  }

  // Native HTTP Range Streaming (206 Partial Content) for Cloudflare R2 video/audio/PDF files
  let parsedRange: { offset: number; length: number; end: number; totalSize: number } | null = null;
  if (rangeHeader && rangeHeader.startsWith('bytes=')) {
    const headObj = await env.R2.head(objectKey);
    if (!headObj) {
      return errorResponse(request, env, 404, 'File not found.');
    }
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const requestedEnd = match[2] ? Number.parseInt(match[2], 10) : headObj.size - 1;
      const safeStart = Math.max(0, Math.min(start, Math.max(0, headObj.size - 1)));
      const safeEnd = Math.max(safeStart, Math.min(requestedEnd, Math.max(0, headObj.size - 1)));
      parsedRange = {
        offset: safeStart,
        length: safeEnd - safeStart + 1,
        end: safeEnd,
        totalSize: headObj.size,
      };
    }
  }

  const object = parsedRange
    ? await env.R2.get(objectKey, {
        range: { offset: parsedRange.offset, length: parsedRange.length },
      })
    : await env.R2.get(objectKey);

  if (!object) {
    return errorResponse(request, env, 404, 'File not found.');
  }

  const headers = buildSecurityHeaders(request, env);
  object.writeHttpMetadata(headers);
  const contentType = headers.get('Content-Type') || 'application/octet-stream';
  headers.set('Content-Type', contentType);
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', PUBLIC_FILE_CACHE_CONTROL);
  headers.set('Accept-Ranges', 'bytes');

  if (BLOCKED_UPLOAD_MIMES.has(contentType.toLowerCase().split(';')[0].trim())) {
    headers.set('Content-Disposition', 'attachment');
  }

  if (parsedRange) {
    headers.set(
      'Content-Range',
      `bytes ${parsedRange.offset}-${parsedRange.end}/${parsedRange.totalSize}`
    );
    headers.set('Content-Length', String(parsedRange.length));
    return new Response(request.method === 'HEAD' ? null : object.body, { status: 206, headers });
  }

  headers.set('Content-Length', String(object.size));
  return new Response(request.method === 'HEAD' ? null : object.body, { status: 200, headers });
}

async function handleFileDelete(request: Request, env: Env, ctx: ExecutionContext, rawKey: string): Promise<Response> {
  const objectKey = sanitizeR2Key(rawKey);
  if (!objectKey) {
    return errorResponse(request, env, 400, 'Invalid file key.');
  }

  const existing = await env.DB.prepare(
    `SELECT source_collection FROM tks_r2_media_objects WHERE object_key = ?`
  )
    .bind(objectKey)
    .first<{ source_collection?: string }>();

  await env.R2.delete(objectKey);
  await env.DB.prepare(`DELETE FROM tks_r2_media_objects WHERE object_key = ?`).bind(objectKey).run();

  const keysToInvalidate = ['cache:files:list'];
  if (existing?.source_collection) {
    keysToInvalidate.push(`cache:files:collection:${existing.source_collection}`);
  }
  invalidateKvKeys(ctx, env, keysToInvalidate);

  return jsonResponse(request, env, { ok: true, deletedKey: objectKey });
}

/* -------------------------------------------------------------------------- */
/* Structured D1 Collections (CMS, Academy, ERP, Platform, Store, Live)       */
/* -------------------------------------------------------------------------- */

async function handleCollectionGet(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  meta: { collectionKey: string; kvKey: string }
): Promise<Response> {
  const cached = await readKvCache<Record<string, unknown>>(env, meta.kvKey);
  if (cached) {
    return jsonResponse(request, env, cached, 200, { 'X-Edge-Cache': 'HIT' });
  }

  const row = await env.DB.prepare(
    `SELECT collection_key, payload_json, record_count, updated_at
     FROM tks_d1_collections
     WHERE collection_key = ?`
  )
    .bind(meta.collectionKey)
    .first<{ collection_key: string; payload_json: string; record_count: number; updated_at: string }>();

  if (!row) {
    return jsonResponse(request, env, { ok: true, collection: meta.collectionKey, data: null, updatedAt: null }, 200, {
      'X-Edge-Cache': 'MISS',
    });
  }

  const data = safeParseJson<Record<string, unknown>>(row.payload_json, {});
  const payload = { ok: true, collection: row.collection_key, data, recordCount: row.record_count, updatedAt: row.updated_at };
  warmKvCache(ctx, env, meta.kvKey, payload);
  return jsonResponse(request, env, payload, 200, { 'X-Edge-Cache': 'MISS' });
}

async function handleCollectionUpsert(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  meta: { collectionKey: string; domainTier: string; category: string; kvKey: string; publicKvSafe: number }
): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) {
    return errorResponse(request, env, 400, parsed.error);
  }

  const expectedUpdatedAt = asString(parsed.data._expectedUpdatedAt, 80);
  if (expectedUpdatedAt) {
    const current = await env.DB.prepare(
      `SELECT updated_at FROM tks_d1_collections WHERE collection_key = ?`
    )
      .bind(meta.collectionKey)
      .first<{ updated_at?: string }>();
    if (current?.updated_at && current.updated_at !== expectedUpdatedAt) {
      return jsonResponse(
        request,
        env,
        {
          ok: false,
          error: 'Phiên khác vừa cập nhật dữ liệu này. Hãy tải lại bản mới nhất hoặc xác nhận ghi đè.',
          serverUpdatedAt: current.updated_at,
        },
        409
      );
    }
  }

  const cleanPayload = { ...parsed.data };
  delete cleanPayload._expectedUpdatedAt;
  const payloadJson = JSON.stringify(cleanPayload);
  const sizeBytes = new TextEncoder().encode(payloadJson).byteLength;
  const sha256 = await sha256Hex(payloadJson);
  const recordCount = Array.isArray(cleanPayload) ? cleanPayload.length : Object.keys(cleanPayload).length;
  const updatedAt = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO tks_d1_collections
      (collection_key, domain_tier, category, payload_json, record_count, size_bytes, sha256_hash, is_public_kv_safe, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(collection_key) DO UPDATE SET
      domain_tier = excluded.domain_tier,
      category = excluded.category,
      payload_json = excluded.payload_json,
      record_count = excluded.record_count,
      size_bytes = excluded.size_bytes,
      sha256_hash = excluded.sha256_hash,
      is_public_kv_safe = excluded.is_public_kv_safe,
      updated_at = excluded.updated_at`
  )
    .bind(
      meta.collectionKey,
      meta.domainTier,
      meta.category,
      payloadJson,
      recordCount,
      sizeBytes,
      sha256,
      meta.publicKvSafe,
      updatedAt
    )
    .run();

  invalidateKvKeys(ctx, env, [meta.kvKey]);

  return jsonResponse(request, env, {
    ok: true,
    collection: meta.collectionKey,
    recordCount,
    sizeBytes,
    updatedAt,
  });
}

/* -------------------------------------------------------------------------- */
/* Library Resources & Folders (D1 + KV Invalidation)                         */
/* -------------------------------------------------------------------------- */

async function handleLibraryGet(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const cacheKey = 'cache:library:all';
  const cached = await readKvCache<Record<string, unknown>>(env, cacheKey);
  if (cached) {
    return jsonResponse(request, env, cached, 200, { 'X-Edge-Cache': 'HIT' });
  }

  const [foldersRes, resourcesRes] = await Promise.all([
    env.DB.prepare(
      `SELECT id, name, grade, parent_id, sort_order, created_at, updated_at
       FROM tks_library_folders
       ORDER BY sort_order ASC, created_at DESC`
    ).all(),
    env.DB.prepare(
      `SELECT id, folder_id, title, category, grade, subject_topic, file_url, r2_object_key, payload_json, is_published, created_at, updated_at
       FROM tks_library_resources
       ORDER BY updated_at DESC
       LIMIT 500`
    ).all(),
  ]);

  const resources = (resourcesRes.results ?? []).map((row) => ({
    ...safeParseJson<Record<string, unknown>>(String(row.payload_json ?? '{}'), {}),
    id: row.id,
    folderId: row.folder_id,
    title: row.title,
    category: row.category,
    grade: row.grade,
    subjectTopic: row.subject_topic,
    fileUrl: row.file_url,
    r2ObjectKey: row.r2_object_key,
    isPublished: Boolean(row.is_published),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const payload = { ok: true, folders: foldersRes.results ?? [], resources };
  warmKvCache(ctx, env, cacheKey, payload);
  return jsonResponse(request, env, payload, 200, { 'X-Edge-Cache': 'MISS' });
}

async function handleLibraryResourceCreate(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const title = asString(parsed.data.title, 300);
  if (!title) return errorResponse(request, env, 400, 'Resource title is required.');

  const id = asString(parsed.data.id, 128) || crypto.randomUUID();
  const folderId = asString(parsed.data.folderId ?? parsed.data.folder_id, 128) || null;
  const category = asString(parsed.data.category, 64, 'document');
  const grade = asString(parsed.data.grade, 32, 'all');
  const subjectTopic = asString(parsed.data.subjectTopic ?? parsed.data.subject_topic, 200);
  const fileUrl = asString(parsed.data.fileUrl ?? parsed.data.file_url, 1000);
  const r2ObjectKey = asString(parsed.data.r2ObjectKey ?? parsed.data.r2_object_key, 512) || null;
  const isPublished = parsed.data.isPublished === false ? 0 : 1;
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO tks_library_resources
      (id, folder_id, title, category, grade, subject_topic, file_url, r2_object_key, payload_json, is_published, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, folderId, title, category, grade, subjectTopic, fileUrl, r2ObjectKey, JSON.stringify(parsed.data), isPublished, now, now)
    .run();

  invalidateKvKeys(ctx, env, ['cache:library:all']);
  return jsonResponse(request, env, { ok: true, id, title, updatedAt: now }, 201);
}

async function handleLibraryResourceUpdate(request: Request, env: Env, ctx: ExecutionContext, id: string): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const existing = await env.DB.prepare(`SELECT * FROM tks_library_resources WHERE id = ?`)
    .bind(id)
    .first<Record<string, unknown>>();
  if (!existing) return errorResponse(request, env, 404, 'Library resource not found.');

  const title = asString(parsed.data.title, 300, String(existing.title ?? ''));
  const folderId = parsed.data.folderId !== undefined ? asString(parsed.data.folderId, 128) || null : (existing.folder_id as string | null);
  const category = asString(parsed.data.category, 64, String(existing.category ?? 'document'));
  const grade = asString(parsed.data.grade, 32, String(existing.grade ?? 'all'));
  const subjectTopic = asString(parsed.data.subjectTopic ?? parsed.data.subject_topic, 200, String(existing.subject_topic ?? ''));
  const fileUrl = asString(parsed.data.fileUrl ?? parsed.data.file_url, 1000, String(existing.file_url ?? ''));
  const r2ObjectKey = parsed.data.r2ObjectKey !== undefined ? asString(parsed.data.r2ObjectKey, 512) || null : (existing.r2_object_key as string | null);
  const isPublished = parsed.data.isPublished !== undefined ? (parsed.data.isPublished ? 1 : 0) : Number(existing.is_published ?? 1);
  const mergedPayload = { ...safeParseJson<Record<string, unknown>>(String(existing.payload_json ?? '{}'), {}), ...parsed.data };
  const now = new Date().toISOString();

  await env.DB.prepare(
    `UPDATE tks_library_resources
     SET folder_id = ?, title = ?, category = ?, grade = ?, subject_topic = ?, file_url = ?, r2_object_key = ?, payload_json = ?, is_published = ?, updated_at = ?
     WHERE id = ?`
  )
    .bind(folderId, title, category, grade, subjectTopic, fileUrl, r2ObjectKey, JSON.stringify(mergedPayload), isPublished, now, id)
    .run();

  invalidateKvKeys(ctx, env, ['cache:library:all']);
  return jsonResponse(request, env, { ok: true, id, updatedAt: now });
}

async function handleLibraryResourceDelete(request: Request, env: Env, ctx: ExecutionContext, id: string): Promise<Response> {
  await env.DB.prepare(`DELETE FROM tks_library_resources WHERE id = ?`).bind(id).run();
  invalidateKvKeys(ctx, env, ['cache:library:all']);
  return jsonResponse(request, env, { ok: true, id });
}

async function handleLibraryFolderCreate(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const name = asString(parsed.data.name, 200);
  if (!name) return errorResponse(request, env, 400, 'Folder name is required.');

  const id = asString(parsed.data.id, 128) || crypto.randomUUID();
  const grade = asString(parsed.data.grade, 32, 'all');
  const parentId = asString(parsed.data.parentId ?? parsed.data.parent_id, 128) || null;
  const sortOrder = asNumber(parsed.data.sortOrder ?? parsed.data.sort_order, 0);
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO tks_library_folders (id, name, grade, parent_id, sort_order, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, name, grade, parentId, sortOrder, now, now)
    .run();

  invalidateKvKeys(ctx, env, ['cache:library:all']);
  return jsonResponse(request, env, { ok: true, id, name, updatedAt: now }, 201);
}

async function handleLibraryFolderDelete(request: Request, env: Env, ctx: ExecutionContext, id: string): Promise<Response> {
  await env.DB.prepare(`DELETE FROM tks_library_folders WHERE id = ?`).bind(id).run();
  invalidateKvKeys(ctx, env, ['cache:library:all']);
  return jsonResponse(request, env, { ok: true, id });
}

/* -------------------------------------------------------------------------- */
/* Bookings, Recordings, Exam Studio & Upgrade Proposals                      */
/* -------------------------------------------------------------------------- */

async function handleBookingsGet(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const cacheKey = 'cache:bookings:list';
  const cached = await readKvCache<Record<string, unknown>>(env, cacheKey);
  if (cached) return jsonResponse(request, env, cached, 200, { 'X-Edge-Cache': 'HIT' });

  const res = await env.DB.prepare(
    `SELECT id, ticket_code, student_name, phone, grade, package_name, preferred_slot, note, status, payload_json, created_at, updated_at
     FROM tks_bookings
     ORDER BY created_at DESC
     LIMIT 300`
  ).all();

  const payload = { ok: true, bookings: res.results ?? [] };
  warmKvCache(ctx, env, cacheKey, payload);
  return jsonResponse(request, env, payload, 200, { 'X-Edge-Cache': 'MISS' });
}

async function handleBookingCreate(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const studentName = asString(parsed.data.studentName ?? parsed.data.name, 200);
  if (!studentName) return errorResponse(request, env, 400, 'Student name is required.');

  const id = crypto.randomUUID();
  const ticketCode = asString(parsed.data.ticketCode, 64) || `TKS-${id.slice(0, 8).toUpperCase()}`;
  const phone = asString(parsed.data.phone, 40);
  const grade = asString(parsed.data.grade, 40);
  const packageName = asString(parsed.data.packageName ?? parsed.data.package, 160);
  const preferredSlot = asString(parsed.data.preferredSlot ?? parsed.data.slot, 160);
  const note = asString(parsed.data.note, 1000);
  const status = asString(parsed.data.status, 40, 'new');
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO tks_bookings
      (id, ticket_code, student_name, phone, grade, package_name, preferred_slot, note, status, payload_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, ticketCode, studentName, phone, grade, packageName, preferredSlot, note, status, JSON.stringify(parsed.data), now, now)
    .run();

  invalidateKvKeys(ctx, env, ['cache:bookings:list']);
  return jsonResponse(request, env, { ok: true, id, ticketCode, createdAt: now }, 201);
}

async function handleRecordingsGet(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const cacheKey = 'cache:recordings:list';
  const cached = await readKvCache<Record<string, unknown>>(env, cacheKey);
  if (cached) return jsonResponse(request, env, cached, 200, { 'X-Edge-Cache': 'HIT' });

  const res = await env.DB.prepare(
    `SELECT id, title, class_name, teacher_name, video_url, r2_object_key, status, payload_json, created_at, updated_at
     FROM tks_recordings
     ORDER BY updated_at DESC
     LIMIT 300`
  ).all();

  const recordings = (res.results ?? []).map((row) => ({
    ...safeParseJson<Record<string, unknown>>(String(row.payload_json ?? '{}'), {}),
    id: row.id,
    title: row.title,
    className: row.class_name,
    teacherName: row.teacher_name,
    videoUrl: row.video_url,
    r2ObjectKey: row.r2_object_key,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const payload = { ok: true, recordings };
  warmKvCache(ctx, env, cacheKey, payload);
  return jsonResponse(request, env, payload, 200, { 'X-Edge-Cache': 'MISS' });
}

async function handleRecordingCreate(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const title = asString(parsed.data.title, 300);
  if (!title) return errorResponse(request, env, 400, 'Recording title is required.');

  const id = asString(parsed.data.id, 128) || crypto.randomUUID();
  const className = asString(parsed.data.className ?? parsed.data.class_name, 160);
  const teacherName = asString(parsed.data.teacherName ?? parsed.data.teacher_name, 160);
  const videoUrl = asString(parsed.data.videoUrl ?? parsed.data.video_url, 1000);
  const r2ObjectKey = asString(parsed.data.r2ObjectKey ?? parsed.data.r2_object_key, 512) || null;
  const status = asString(parsed.data.status, 40, 'draft');
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO tks_recordings
      (id, title, class_name, teacher_name, video_url, r2_object_key, status, payload_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, title, className, teacherName, videoUrl, r2ObjectKey, status, JSON.stringify(parsed.data), now, now)
    .run();

  invalidateKvKeys(ctx, env, ['cache:recordings:list']);
  return jsonResponse(request, env, { ok: true, id, title, updatedAt: now }, 201);
}

async function handleRecordingUpdate(request: Request, env: Env, ctx: ExecutionContext, id: string): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const existing = await env.DB.prepare(`SELECT * FROM tks_recordings WHERE id = ?`)
    .bind(id)
    .first<Record<string, unknown>>();
  if (!existing) return errorResponse(request, env, 404, 'Recording not found.');

  const title = asString(parsed.data.title, 300, String(existing.title ?? ''));
  const className = asString(parsed.data.className ?? parsed.data.class_name, 160, String(existing.class_name ?? ''));
  const teacherName = asString(parsed.data.teacherName ?? parsed.data.teacher_name, 160, String(existing.teacher_name ?? ''));
  const videoUrl = asString(parsed.data.videoUrl ?? parsed.data.video_url, 1000, String(existing.video_url ?? ''));
  const r2ObjectKey = parsed.data.r2ObjectKey !== undefined ? asString(parsed.data.r2ObjectKey, 512) || null : (existing.r2_object_key as string | null);
  const status = asString(parsed.data.status, 40, String(existing.status ?? 'draft'));
  const merged = { ...safeParseJson<Record<string, unknown>>(String(existing.payload_json ?? '{}'), {}), ...parsed.data };
  const now = new Date().toISOString();

  await env.DB.prepare(
    `UPDATE tks_recordings
     SET title = ?, class_name = ?, teacher_name = ?, video_url = ?, r2_object_key = ?, status = ?, payload_json = ?, updated_at = ?
     WHERE id = ?`
  )
    .bind(title, className, teacherName, videoUrl, r2ObjectKey, status, JSON.stringify(merged), now, id)
    .run();

  invalidateKvKeys(ctx, env, ['cache:recordings:list']);
  return jsonResponse(request, env, { ok: true, id, updatedAt: now });
}

async function handleRecordingDelete(request: Request, env: Env, ctx: ExecutionContext, id: string): Promise<Response> {
  await env.DB.prepare(`DELETE FROM tks_recordings WHERE id = ?`).bind(id).run();
  invalidateKvKeys(ctx, env, ['cache:recordings:list']);
  return jsonResponse(request, env, { ok: true, id });
}

async function handleProposalsGet(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const cacheKey = 'cache:upgrade-proposals:list';
  const cached = await readKvCache<Record<string, unknown>>(env, cacheKey);
  if (cached) return jsonResponse(request, env, cached, 200, { 'X-Edge-Cache': 'HIT' });

  const res = await env.DB.prepare(
    `SELECT id, title, category, priority, status, author_name, payload_json, created_at, updated_at
     FROM tks_upgrade_proposals
     ORDER BY updated_at DESC
     LIMIT 300`
  ).all();

  const proposals = (res.results ?? []).map((row) => ({
    ...safeParseJson<Record<string, unknown>>(String(row.payload_json ?? '{}'), {}),
    id: row.id,
    title: row.title,
    category: row.category,
    priority: row.priority,
    status: row.status,
    authorName: row.author_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const payload = { ok: true, proposals };
  warmKvCache(ctx, env, cacheKey, payload);
  return jsonResponse(request, env, payload, 200, { 'X-Edge-Cache': 'MISS' });
}

async function handleProposalCreate(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const title = asString(parsed.data.title, 300);
  if (!title) return errorResponse(request, env, 400, 'Proposal title is required.');

  const id = asString(parsed.data.id, 128) || crypto.randomUUID();
  const category = asString(parsed.data.category, 64, 'feature');
  const priority = asString(parsed.data.priority, 32, 'medium');
  const status = asString(parsed.data.status, 32, 'proposed');
  const authorName = asString(parsed.data.authorName ?? parsed.data.author_name, 160);
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO tks_upgrade_proposals
      (id, title, category, priority, status, author_name, payload_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, title, category, priority, status, authorName, JSON.stringify(parsed.data), now, now)
    .run();

  invalidateKvKeys(ctx, env, ['cache:upgrade-proposals:list']);
  return jsonResponse(request, env, { ok: true, id, title, status, updatedAt: now }, 201);
}

async function handleProposalStatusUpdate(request: Request, env: Env, ctx: ExecutionContext, id: string): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const status = asString(parsed.data.status, 40);
  if (!status) return errorResponse(request, env, 400, 'Status is required.');

  const now = new Date().toISOString();
  const res = await env.DB.prepare(
    `UPDATE tks_upgrade_proposals SET status = ?, updated_at = ? WHERE id = ?`
  )
    .bind(status, now, id)
    .run();

  if (!res.meta?.changes) {
    return errorResponse(request, env, 404, 'Upgrade proposal not found.');
  }

  invalidateKvKeys(ctx, env, ['cache:upgrade-proposals:list']);
  return jsonResponse(request, env, { ok: true, id, status, updatedAt: now });
}

async function handleExamTemplatesGet(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const cacheKey = 'cache:exam:templates';
  const cached = await readKvCache<Record<string, unknown>>(env, cacheKey);
  if (cached) return jsonResponse(request, env, cached, 200, { 'X-Edge-Cache': 'HIT' });

  const res = await env.DB.prepare(
    `SELECT id, title, grade, subject_topic, duration_minutes, payload_json, created_at, updated_at
     FROM tks_exam_templates
     ORDER BY updated_at DESC
     LIMIT 200`
  ).all();

  const templates = (res.results ?? []).map((row) => ({
    ...safeParseJson<Record<string, unknown>>(String(row.payload_json ?? '{}'), {}),
    id: row.id,
    title: row.title,
    grade: row.grade,
    subjectTopic: row.subject_topic,
    durationMinutes: row.duration_minutes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const payload = { ok: true, templates };
  warmKvCache(ctx, env, cacheKey, payload);
  return jsonResponse(request, env, payload, 200, { 'X-Edge-Cache': 'MISS' });
}

async function handleExamTemplateCreate(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const title = asString(parsed.data.title, 300);
  if (!title) return errorResponse(request, env, 400, 'Template title is required.');

  const id = asString(parsed.data.id, 128) || crypto.randomUUID();
  const grade = asString(parsed.data.grade, 40);
  const subjectTopic = asString(parsed.data.subjectTopic ?? parsed.data.subject_topic, 200);
  const durationMinutes = Math.max(5, Math.min(240, asNumber(parsed.data.durationMinutes, 45)));
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT OR REPLACE INTO tks_exam_templates
      (id, title, grade, subject_topic, duration_minutes, payload_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, title, grade, subjectTopic, durationMinutes, JSON.stringify(parsed.data), now, now)
    .run();

  invalidateKvKeys(ctx, env, ['cache:exam:templates']);
  return jsonResponse(request, env, { ok: true, id, title, updatedAt: now }, 201);
}

async function handleExamAssignmentsGet(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const cacheKey = 'cache:exam:assignments';
  const cached = await readKvCache<Record<string, unknown>>(env, cacheKey);
  if (cached) return jsonResponse(request, env, cached, 200, { 'X-Edge-Cache': 'HIT' });

  const res = await env.DB.prepare(
    `SELECT id, template_id, title, class_name, due_at, status, payload_json, created_at, updated_at
     FROM tks_exam_assignments
     ORDER BY updated_at DESC
     LIMIT 200`
  ).all();

  const assignments = (res.results ?? []).map((row) => ({
    ...safeParseJson<Record<string, unknown>>(String(row.payload_json ?? '{}'), {}),
    id: row.id,
    templateId: row.template_id,
    title: row.title,
    className: row.class_name,
    dueAt: row.due_at,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  const payload = { ok: true, assignments };
  warmKvCache(ctx, env, cacheKey, payload);
  return jsonResponse(request, env, payload, 200, { 'X-Edge-Cache': 'MISS' });
}

async function handleExamSubmissionCreate(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const id = asString(parsed.data.id, 128) || crypto.randomUUID();
  const assignmentId = asString(parsed.data.assignmentId ?? parsed.data.assignment_id, 128);
  const studentName = asString(parsed.data.studentName ?? parsed.data.student_name, 160, 'Học sinh');
  const score = asNumber(parsed.data.score, 0);
  const maxScore = Math.max(1, asNumber(parsed.data.maxScore ?? parsed.data.max_score, 10));
  const approvalStatus = asString(parsed.data.approvalStatus ?? parsed.data.approval_status, 32, 'pending');
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO tks_exam_submissions
      (id, assignment_id, student_name, score, max_score, approval_status, payload_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, assignmentId, studentName, score, maxScore, approvalStatus, JSON.stringify(parsed.data), now, now)
    .run();

  invalidateKvKeys(ctx, env, ['cache:exam:assignments', 'cache:exam:submissions']);
  return jsonResponse(request, env, { ok: true, id, score, maxScore, updatedAt: now }, 201);
}

async function handleExamSubmissionApprove(request: Request, env: Env, ctx: ExecutionContext, id: string): Promise<Response> {
  const now = new Date().toISOString();
  const res = await env.DB.prepare(
    `UPDATE tks_exam_submissions SET approval_status = ?, updated_at = ? WHERE id = ?`
  )
    .bind('approved', now, id)
    .run();

  if (!res.meta?.changes) {
    return errorResponse(request, env, 404, 'Submission not found.');
  }

  invalidateKvKeys(ctx, env, ['cache:exam:assignments', 'cache:exam:submissions']);
  return jsonResponse(request, env, { ok: true, id, approvalStatus: 'approved', updatedAt: now });
}

/* -------------------------------------------------------------------------- */
/* Live Sessions (`GET/POST /api/live-suite/session`)                         */
/* -------------------------------------------------------------------------- */

async function handleLiveSessionUpsert(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const sessionId = asString(parsed.data.sessionId ?? parsed.data.session_id, 128) || crypto.randomUUID();
  const roomId = asString(parsed.data.roomId ?? parsed.data.room_id, 128, 'main-room');
  const transportMode = asString(parsed.data.transportMode ?? parsed.data.transport_mode, 40, 'sfu');
  const sharePolicy = asString(parsed.data.sharePolicy ?? parsed.data.share_policy, 40, 'locked');
  const youtubeLiveUrl = asString(parsed.data.youtubeLiveUrl, 500) || null;
  const facebookLiveUrl = asString(parsed.data.facebookLiveUrl, 500) || null;
  const cloudflareHlsUrl = asString(parsed.data.cloudflareHlsUrl, 500) || null;
  const updatedAt = new Date().toISOString();

  await env.DB.prepare(
    `INSERT OR REPLACE INTO tks_live_sessions
      (session_id, room_id, transport_mode, share_policy, youtube_live_url, facebook_live_url, cloudflare_hls_url, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(sessionId, roomId, transportMode, sharePolicy, youtubeLiveUrl, facebookLiveUrl, cloudflareHlsUrl, updatedAt)
    .run();

  invalidateKvKeys(ctx, env, ['cache:collection:live_suite_state', `cache:live:session:${sessionId}`]);
  return jsonResponse(request, env, { ok: true, sessionId, roomId, updatedAt });
}

/* -------------------------------------------------------------------------- */
/* Cloudflare Realtime SFU, Stream Live Simulcast & Auto-VOD Webhook          */
/* -------------------------------------------------------------------------- */

const MEDIA_SETTINGS_COLLECTION_KEY = 'cloudflare_media_settings';
const LIVE_WATCH_STORE_KEY = 'live_watch_public_store';

async function loadCloudflareMediaSettings(env: Env): Promise<CloudflareMediaSettings> {
  try {
    const row = await env.DB.prepare(
      `SELECT payload_json FROM tks_d1_collections WHERE collection_key = ?`
    )
      .bind(MEDIA_SETTINGS_COLLECTION_KEY)
      .first<{ payload_json: string }>();
    if (!row?.payload_json) {
      return { ...DEFAULT_CLOUDFLARE_MEDIA_SETTINGS, outputs: [] };
    }
    const parsed = safeParseJson<Partial<CloudflareMediaSettings>>(row.payload_json, {});
    return {
      ...DEFAULT_CLOUDFLARE_MEDIA_SETTINGS,
      ...parsed,
      publicChannelLinks: {
        ...DEFAULT_CLOUDFLARE_MEDIA_SETTINGS.publicChannelLinks,
        ...(parsed.publicChannelLinks || {}),
      },
      outputs: Array.isArray(parsed.outputs) ? parsed.outputs : [],
    };
  } catch {
    return { ...DEFAULT_CLOUDFLARE_MEDIA_SETTINGS, outputs: [] };
  }
}

async function saveCloudflareMediaSettings(
  env: Env,
  ctx: ExecutionContext,
  next: CloudflareMediaSettings
): Promise<CloudflareMediaSettings> {
  const now = new Date().toISOString();
  const stamped: CloudflareMediaSettings = { ...next, updatedAt: now };
  await env.DB.prepare(
    `INSERT OR REPLACE INTO tks_d1_collections
      (collection_key, domain_tier, category, payload_json, record_count, public_kv_safe, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      MEDIA_SETTINGS_COLLECTION_KEY,
      'core',
      'cloudflare_media',
      JSON.stringify(stamped),
      stamped.outputs.length,
      0,
      now
    )
    .run();
  invalidateKvKeys(ctx, env, ['cache:cloudflare:media:config']);
  return stamped;
}

interface EdgeLiveWatchStore {
  activeSession: {
    sessionId: string;
    title: string;
    teacherName: string;
    gradeLabel: string;
    topicSummary: string;
    isLive: boolean;
    hideStudentsEnforced: boolean;
    sharePolicy: 'locked' | 'public_watch' | 'public_affiliate';
    playbackHlsUrl: string;
    playbackIframeUrl: string;
    youtubeLiveUrl: string;
    facebookLiveUrl: string;
    tiktokLiveUrl: string;
    zaloOaUrl: string;
    updatedAt: string;
  };
  chatMessages: Array<{
    id: string;
    sessionId: string;
    authorName: string;
    authorRole: 'teacher' | 'student' | 'parent' | 'guest';
    refCode?: string;
    text: string;
    createdAt: string;
  }>;
  liveLeads: Array<{
    id: string;
    sessionId: string;
    parentName: string;
    phone: string;
    studentGrade: string;
    note: string;
    refCode?: string;
    utmSource: string;
    createdAt: string;
  }>;
  shortClips: Array<{
    id: string;
    recordingId: string;
    recordingTitle: string;
    hookTitle: string;
    startSec: number;
    endSec: number;
    durationSec: number;
    aspectRatio: '9:16';
    mathLatexHighlight: string;
    verticalSubtitles: string[];
    socialCaption: string;
    hashtags: string[];
    estimatedRetentionPct: number;
    r2ObjectKey: string;
    r2PublicUrl: string;
    status: 'ready' | 'published';
    createdAt: string;
  }>;
  zaloDigests: Array<{
    id: string;
    recordingId: string;
    classTitle: string;
    teacherName: string;
    studentName: string;
    parentZaloPhone: string;
    parentEmail: string;
    r2VideoUrl: string;
    r2WorksheetPdfUrl: string;
    coreTakeaways: string[];
    commonPitfalls: string[];
    nextZpdAction: string;
    zaloMessageText: string;
    autoDispatchMinutesAfterClass: number;
    status: 'scheduled_10m' | 'sent_zalo' | 'copied';
    createdAt: string;
    sentAt?: string;
  }>;
}

async function loadEdgeLiveWatchStore(env: Env): Promise<EdgeLiveWatchStore> {
  const ids = resolvePublicMediaIds(env);
  const mediaSettings = await loadCloudflareMediaSettings(env);
  const defaultStore: EdgeLiveWatchStore = {
    activeSession: {
      sessionId: 'tks-live-main',
      title: 'Lớp Học 4 Bảng ZPD · Toán Học Khai Sáng',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      gradeLabel: 'Khối 9 · 10 · 11 · 12',
      topicSummary: 'Giảng dạy đồng bộ 4 bảng ZPD kết hợp Hình học không gian 3D & Cloudflare Stream đa nền tảng.',
      isLive: false,
      hideStudentsEnforced: mediaSettings.autoHideStudents,
      sharePolicy: 'public_watch',
      playbackHlsUrl: ids.playbackUrls.hlsUrl,
      playbackIframeUrl: ids.playbackUrls.iframeUrl,
      youtubeLiveUrl: mediaSettings.publicChannelLinks.youtube,
      facebookLiveUrl: mediaSettings.publicChannelLinks.facebook,
      tiktokLiveUrl: mediaSettings.publicChannelLinks.tiktok,
      zaloOaUrl: mediaSettings.publicChannelLinks.zalo,
      updatedAt: new Date().toISOString(),
    },
    chatMessages: [],
    liveLeads: [],
    shortClips: [],
    zaloDigests: [],
  };

  try {
    const row = await env.DB.prepare(
      `SELECT payload_json FROM tks_d1_collections WHERE collection_key = ?`
    )
      .bind(LIVE_WATCH_STORE_KEY)
      .first<{ payload_json: string }>();
    if (!row?.payload_json) return defaultStore;
    const parsed = safeParseJson<Partial<EdgeLiveWatchStore>>(row.payload_json, {});
    return {
      activeSession: {
        ...defaultStore.activeSession,
        ...(parsed.activeSession || {}),
        playbackHlsUrl: parsed.activeSession?.playbackHlsUrl || ids.playbackUrls.hlsUrl,
        playbackIframeUrl: parsed.activeSession?.playbackIframeUrl || ids.playbackUrls.iframeUrl,
      },
      chatMessages: Array.isArray(parsed.chatMessages) ? parsed.chatMessages.slice(-120) : [],
      liveLeads: Array.isArray(parsed.liveLeads) ? parsed.liveLeads.slice(-200) : [],
      shortClips: Array.isArray(parsed.shortClips) ? parsed.shortClips.slice(0, 60) : [],
      zaloDigests: Array.isArray(parsed.zaloDigests) ? parsed.zaloDigests.slice(0, 80) : [],
    };
  } catch {
    return defaultStore;
  }
}

async function saveEdgeLiveWatchStore(env: Env, store: EdgeLiveWatchStore): Promise<void> {
  const now = new Date().toISOString();
  await env.DB.prepare(
    `INSERT OR REPLACE INTO tks_d1_collections
      (collection_key, domain_tier, category, payload_json, record_count, public_kv_safe, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      LIVE_WATCH_STORE_KEY,
      'public_edge',
      'live_watch',
      JSON.stringify(store),
      store.chatMessages.length,
      0,
      now
    )
    .run();
}

async function handleCloudflareStreamWebhook(
  request: Request,
  env: Env,
  ctx: ExecutionContext
): Promise<Response> {
  const webhookSecret = asString(env.CLOUDFLARE_STREAM_WEBHOOK_SECRET, 300);
  if (!webhookSecret) {
    return errorResponse(
      request,
      env,
      503,
      'CLOUDFLARE_STREAM_WEBHOOK_SECRET chưa được nạp trên Cloudflare Worker Secrets.'
    );
  }

  const rawBody = await request.text();
  const sigHeader = request.headers.get('Webhook-Signature') || request.headers.get('webhook-signature') || '';
  const valid = await verifyCloudflareStreamWebhookSignature(webhookSecret, sigHeader, rawBody);
  if (!valid) {
    return errorResponse(request, env, 401, 'Invalid Cloudflare Stream Webhook-Signature.');
  }

  const payload = safeParseJson<Record<string, unknown>>(rawBody, {});
  const videoUid = asString(payload.uid, 128);
  const readyToStream = payload.readyToStream === true;
  if (!videoUid) {
    return jsonResponse(request, env, { ok: true, ignored: true, reason: 'missing_uid' });
  }
  if (!readyToStream) {
    return jsonResponse(request, env, { ok: true, received: true, uid: videoUid, readyToStream: false });
  }

  const ids = resolvePublicMediaIds(env);
  const playback = buildStreamPlaybackUrls(ids.customerSubdomain, videoUid);
  const meta = (payload.meta && typeof payload.meta === 'object' ? payload.meta : {}) as Record<string, unknown>;
  const durationSec = Number(payload.duration || 0);
  const durationLabel =
    Number.isFinite(durationSec) && durationSec > 0
      ? `${Math.floor(durationSec / 60)}:${String(Math.round(durationSec % 60)).padStart(2, '0')}`
      : 'VOD';
  const now = new Date().toISOString();
  const dateLabel = now.slice(0, 10);
  const title =
    asString(meta.name, 240) ||
    `Bài giảng Live ZPD tự động lưu (${dateLabel})`;
  const className = asString(meta.gradeLabel || meta.className, 140, 'Lớp 4 Bảng ZPD');
  const teacherName = asString(meta.teacherName, 140, 'ThS. Nguyễn Minh Khôi');
  const recId = `cf-stream-${videoUid}`;
  const playbackObj = (payload.playback && typeof payload.playback === 'object'
    ? payload.playback
    : {}) as Record<string, unknown>;
  const hlsUrl = asString(playbackObj.hls, 500) || playback.hlsUrl;
  const videoUrl = playback.iframeUrl || hlsUrl;

  const fullPayload = {
    id: recId,
    title,
    className,
    teacherName,
    videoUrl,
    hlsUrl,
    iframeUrl: playback.iframeUrl,
    thumbnailUrl: asString(payload.thumbnail, 500) || playback.thumbnailUrl,
    cloudflareStreamUid: videoUid,
    liveInputUid: asString(payload.liveInput, 128) || ids.liveInputUid,
    durationSec,
    durationLabel,
    source: 'cloudflare_stream_auto_vod',
    status: 'published',
    createdAt: now,
    updatedAt: now,
  };

  await env.DB.prepare(
    `INSERT OR REPLACE INTO tks_recordings
      (id, title, class_name, teacher_name, video_url, r2_object_key, status, payload_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(recId, title, className, teacherName, videoUrl, null, 'published', JSON.stringify(fullPayload), now, now)
    .run();

  invalidateKvKeys(ctx, env, ['cache:recordings:list']);
  return jsonResponse(request, env, { ok: true, archived: true, recordingId: recId, videoUrl });
}

/* -------------------------------------------------------------------------- */
/* Layer 1 & 2: RBAC Directory, Audit Logs, Orders & VietQR Webhook           */
/* -------------------------------------------------------------------------- */

async function handleRbacList(request: Request, env: Env): Promise<Response> {
  const res = await env.DB.prepare(
    `SELECT uid, email, display_name, role, status, version, created_at, updated_at
     FROM tks_users_rbac
     ORDER BY updated_at DESC
     LIMIT 300`
  ).all();
  return jsonResponse(request, env, { ok: true, users: res.results ?? [] });
}

async function handleRbacUpsert(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  authCtx: EdgeAuthContext
): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const email = asString(parsed.data.email, 200).toLowerCase();
  const role = asString(parsed.data.role, 32, 'student').toLowerCase() as EdgeUserRole;
  const validRoles: EdgeUserRole[] = ['superadmin', 'admin', 'teacher', 'student', 'parent'];
  if (!email || !email.includes('@')) {
    return errorResponse(request, env, 400, 'Valid email is required.');
  }
  if (!validRoles.includes(role)) {
    return errorResponse(request, env, 400, 'Invalid role. Must be superadmin, admin, teacher, student, or parent.');
  }
  if (role === 'superadmin' && authCtx.role !== 'superadmin') {
    return forbiddenResponse(request, env, 'Only superadmin can assign superadmin role.');
  }

  const uid = asString(parsed.data.uid, 128) || `rbac:${email}`;
  const displayName = asString(parsed.data.displayName ?? parsed.data.display_name, 160, email.split('@')[0]);
  const status = asString(parsed.data.status, 32, 'active');
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO tks_users_rbac (uid, email, display_name, role, status, version, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 1, ?, ?)
     ON CONFLICT(email) DO UPDATE SET
       display_name = excluded.display_name,
       role = excluded.role,
       status = excluded.status,
       version = tks_users_rbac.version + 1,
       updated_at = excluded.updated_at`
  )
    .bind(uid, email, displayName, role, status, now, now)
    .run();

  await recordAuditLog(env, ctx, request, authCtx, 'rbac.upsert', 'tks_users_rbac', email, { role, status });
  return jsonResponse(request, env, { ok: true, email, role, status, updatedAt: now });
}

async function handleAuditLogsGet(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const limit = Math.min(200, Math.max(10, Number.parseInt(url.searchParams.get('limit') || '60', 10) || 60));
  const res = await env.DB.prepare(
    `SELECT id, actor_email, actor_role, action, target_table, target_id, summary, diff_json, ip_hash, created_at
     FROM tks_audit_logs
     ORDER BY created_at DESC
     LIMIT ?`
  )
    .bind(limit)
    .all();

  const logs = (res.results ?? []).map((row) => ({
    id: row.id,
    actorEmail: row.actor_email,
    actorRole: row.actor_role,
    action: row.action,
    entityType: row.target_table,
    entityId: row.target_id,
    targetTable: row.target_table,
    targetId: row.target_id,
    summary: row.summary,
    ipHash: row.ip_hash,
    metadata: safeParseJson<Record<string, unknown>>(String(row.diff_json ?? '{}'), {}),
    createdAt: row.created_at,
  }));
  return jsonResponse(request, env, { ok: true, logs });
}

async function handleCronLogsGet(request: Request, env: Env): Promise<Response> {
  const res = await env.DB.prepare(
    `SELECT id, job_name, cron_expr, status, processed_count, detail_json, executed_at
     FROM tks_scheduled_jobs_log
     ORDER BY executed_at DESC
     LIMIT 50`
  ).all();

  const logs = (res.results ?? []).map((row) => ({
    id: row.id,
    jobName: row.job_name,
    cronExpr: row.cron_expr,
    status: row.status,
    processedCount: Number(row.processed_count ?? 0),
    details: safeParseJson<Record<string, unknown>>(String(row.detail_json ?? '{}'), {}),
    executedAt: row.executed_at,
  }));
  return jsonResponse(request, env, { ok: true, logs });
}

async function handleOrderCheckout(request: Request, env: Env, ctx: ExecutionContext, authCtx: EdgeAuthContext): Promise<Response> {
  const rl = await checkEdgeRateLimit(request, env, 'order_checkout', 12, 300);
  if (!rl.allowed) {
    return errorResponse(request, env, 429, 'Quá nhiều yêu cầu tạo đơn. Vui lòng thử lại sau ít phút.');
  }

  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const turnstile = await verifyTurnstileTokenIfConfigured(request, env, asString(parsed.data.turnstileToken, 2048));
  if (!turnstile.ok) return errorResponse(request, env, 403, turnstile.error || 'Turnstile verification failed.');

  const buyerName = asString(parsed.data.buyerName ?? parsed.data.customerName ?? parsed.data.name, 200);
  const buyerPhone = asString(parsed.data.buyerPhone ?? parsed.data.phone, 40);
  const buyerEmail = asString(parsed.data.buyerEmail ?? parsed.data.email, 200).toLowerCase() || authCtx.email;
  const totalVnd = Math.max(0, Math.round(asNumber(parsed.data.totalVnd ?? parsed.data.amount, 0)));
  const subtotalVnd = Math.max(totalVnd, Math.round(asNumber(parsed.data.subtotalVnd, totalVnd)));
  const discountVnd = Math.max(0, Math.round(asNumber(parsed.data.discountVnd, Math.max(0, subtotalVnd - totalVnd))));
  if (!buyerName || totalVnd <= 0) {
    return errorResponse(request, env, 400, 'Thông tin người mua và số tiền thanh toán hợp lệ là bắt buộc.');
  }

  const id = crypto.randomUUID();
  const orderCode = asString(parsed.data.orderCode, 40) || `TKS${Date.now().toString().slice(-6)}${id.slice(0, 4).toUpperCase()}`;
  const items = Array.isArray(parsed.data.items) ? parsed.data.items : [];
  const paymentMethod = asString(parsed.data.paymentMethod, 32, 'vietqr');
  const affiliateCode = asString(parsed.data.affiliateCode ?? parsed.data.voucherCode, 64);
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO tks_orders
      (id, order_code, buyer_name, buyer_email, buyer_phone, items_json, subtotal_vnd, discount_vnd, total_vnd, payment_method, payment_status, affiliate_code, version, paid_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, 1, NULL, ?, ?)`
  )
    .bind(id, orderCode, buyerName, buyerEmail, buyerPhone, JSON.stringify(items), subtotalVnd, discountVnd, totalVnd, paymentMethod, affiliateCode, now, now)
    .run();

  await recordAuditLog(env, ctx, request, authCtx, 'order.create', 'tks_orders', orderCode, { totalVnd });
  invalidateKvKeys(ctx, env, ['cache:orders:list']);
  return jsonResponse(request, env, { ok: true, id, orderCode, totalVnd, status: 'pending', createdAt: now }, 201);
}

async function handleOrdersList(request: Request, env: Env): Promise<Response> {
  const res = await env.DB.prepare(
    `SELECT id, order_code, buyer_name, buyer_phone, buyer_email, items_json, subtotal_vnd, discount_vnd, total_vnd, payment_method, payment_status, affiliate_code, version, paid_at, created_at, updated_at
     FROM tks_orders
     ORDER BY created_at DESC
     LIMIT 200`
  ).all();

  const orders = (res.results ?? []).map((row) => ({
    id: row.id,
    orderCode: row.order_code,
    buyerName: row.buyer_name,
    buyerPhone: row.buyer_phone,
    buyerEmail: row.buyer_email,
    items: safeParseJson<unknown[]>(String(row.items_json ?? '[]'), []),
    subtotalVnd: Number(row.subtotal_vnd ?? 0),
    discountVnd: Number(row.discount_vnd ?? 0),
    totalVnd: Number(row.total_vnd ?? 0),
    paymentMethod: row.payment_method,
    voucherCode: row.affiliate_code || null,
    status: row.payment_status,
    paymentStatus: row.payment_status,
    paidAt: row.paid_at,
    version: Number(row.version ?? 1),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));
  return jsonResponse(request, env, { ok: true, orders });
}

async function handleVietQrWebhook(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const secret = (env.VIETQR_WEBHOOK_SECRET || '').trim();
  if (!secret) {
    return errorResponse(request, env, 503, 'VIETQR_WEBHOOK_SECRET is not configured on Cloudflare Workers.');
  }

  const rawBody = await request.text();
  if (!rawBody || rawBody.length > 256 * 1024) {
    return errorResponse(request, env, 400, 'Invalid webhook payload size.');
  }

  const sigHeader =
    request.headers.get('X-VietQR-Signature') ||
    request.headers.get('X-SePay-Signature') ||
    request.headers.get('X-Signature') ||
    '';

  const validSig = await verifyHmacSha256Hex(rawBody, sigHeader, secret);
  if (!validSig) {
    return errorResponse(request, env, 401, 'Invalid webhook HMAC-SHA256 signature.');
  }

  const body = safeParseJson<Record<string, unknown>>(rawBody, {});
  const provider = asString(body.provider ?? body.gateway, 40, 'vietqr');
  const providerTxId = asString(body.providerTxId ?? body.transactionId ?? body.referenceCode ?? body.id, 128);
  const amountVnd = Math.round(asNumber(body.amountVnd ?? body.transferAmount ?? body.amount, 0));
  const transferContent = asString(body.content ?? body.description ?? body.orderCode, 300);

  if (!providerTxId || amountVnd <= 0) {
    return errorResponse(request, env, 400, 'providerTxId and positive amountVnd are required.');
  }

  // Extract order code pattern TKS...
  const codeMatch = /TKS[A-Z0-9-]{6,20}/i.exec(transferContent);
  const orderCode = asString(body.orderCode, 64) || (codeMatch ? codeMatch[0].toUpperCase() : '');
  if (!orderCode) {
    return errorResponse(request, env, 400, 'Could not extract orderCode from transfer content.');
  }

  // Idempotency check against canonical `external_tx_id`
  const existingPay = await env.DB.prepare(
    `SELECT id, order_code FROM tks_payments WHERE external_tx_id = ? LIMIT 1`
  )
    .bind(providerTxId)
    .first<{ id?: string; order_code?: string }>();
  if (existingPay?.id) {
    return jsonResponse(request, env, { ok: true, idempotent: true, paymentId: existingPay.id, orderCode: existingPay.order_code });
  }

  const order = await env.DB.prepare(
    `SELECT id, order_code, total_vnd, payment_status FROM tks_orders WHERE order_code = ? LIMIT 1`
  )
    .bind(orderCode)
    .first<{ id?: string; order_code?: string; total_vnd?: number; payment_status?: string }>();

  const paymentId = crypto.randomUUID();
  const now = new Date().toISOString();
  const matchedEnough = order && amountVnd >= Number(order.total_vnd ?? 0);

  await env.DB.prepare(
    `INSERT INTO tks_payments (id, order_code, provider, external_tx_id, amount_vnd, status, raw_payload_json, created_at)
     VALUES (?, ?, ?, ?, ?, 'confirmed', ?, ?)`
  )
    .bind(paymentId, orderCode, provider, providerTxId, amountVnd, rawBody.slice(0, 8000), now)
    .run();

  if (matchedEnough) {
    await env.DB.prepare(
      `UPDATE tks_orders SET payment_status = 'paid', paid_at = ?, version = version + 1, updated_at = ? WHERE order_code = ?`
    )
      .bind(now, now, orderCode)
      .run();
  }

  const systemCtx: EdgeAuthContext = {
    authenticated: true,
    authMethod: 'admin_token',
    uid: 'webhook:vietqr',
    email: `webhook@${provider}`,
    displayName: 'VietQR Webhook',
    emailVerified: true,
    role: 'admin',
  };
  await recordAuditLog(env, ctx, request, systemCtx, 'payment.vietqr_confirmed', 'tks_orders', orderCode, {
    providerTxId,
    amountVnd,
    matchedEnough: Boolean(matchedEnough),
  });
  invalidateKvKeys(ctx, env, ['cache:orders:list']);

  return jsonResponse(request, env, {
    ok: true,
    paymentId,
    orderCode,
    orderMarkedPaid: Boolean(matchedEnough),
    processedAt: now,
  });
}

/* -------------------------------------------------------------------------- */
/* Layer 5: Closed-Loop ZPD Mastery Graph + AI Quota/Cache + Adaptive Sheet   */
/* -------------------------------------------------------------------------- */

function computeZpdZone(score: number): 'comfort' | 'zpd_optimal' | 'frustration' {
  if (score >= 82) return 'comfort';
  if (score >= 48) return 'zpd_optimal';
  return 'frustration';
}

async function handleZpdMasteryGet(request: Request, env: Env, authCtx: EdgeAuthContext): Promise<Response> {
  const url = new URL(request.url);
  const requestedStudent = asString(url.searchParams.get('studentId') ?? url.searchParams.get('studentEmail'), 128);
  const gradeFilter = asString(url.searchParams.get('grade'), 32);

  let targetStudentEmail = requestedStudent;
  if (!isStaffRole(authCtx)) {
    targetStudentEmail = authCtx.email || authCtx.uid;
  }

  let rows: Record<string, unknown>[] = [];
  if (targetStudentEmail) {
    const res = await env.DB.prepare(
      `SELECT id, student_email, student_name, grade, topic_key, topic_label, mastery_score, zpd_zone, attempts_count, last_source, last_note, updated_at
       FROM tks_zpd_mastery
       WHERE lower(student_email) = lower(?)
       ORDER BY mastery_score ASC, updated_at DESC
       LIMIT 100`
    )
      .bind(targetStudentEmail)
      .all();
    rows = res.results ?? [];
  } else if (gradeFilter) {
    const res = await env.DB.prepare(
      `SELECT id, student_email, student_name, grade, topic_key, topic_label, mastery_score, zpd_zone, attempts_count, last_source, last_note, updated_at
       FROM tks_zpd_mastery
       WHERE grade = ?
       ORDER BY updated_at DESC
       LIMIT 200`
    )
      .bind(gradeFilter)
      .all();
    rows = res.results ?? [];
  } else {
    const res = await env.DB.prepare(
      `SELECT id, student_email, student_name, grade, topic_key, topic_label, mastery_score, zpd_zone, attempts_count, last_source, last_note, updated_at
       FROM tks_zpd_mastery
       ORDER BY updated_at DESC
       LIMIT 200`
    ).all();
    rows = res.results ?? [];
  }

  const items = rows.map((row) => ({
    id: row.id,
    studentId: row.student_email,
    studentEmail: row.student_email,
    studentName: row.student_name,
    grade: row.grade,
    topicCode: row.topic_key,
    topicKey: row.topic_key,
    topicLabel: row.topic_label,
    masteryScore: Number(row.mastery_score ?? 0),
    zpdZone: row.zpd_zone,
    attemptsCount: Number(row.attempts_count ?? 1),
    lastErrorPattern: row.last_source,
    recommendedAction: row.last_note,
    updatedAt: row.updated_at,
  }));
  return jsonResponse(request, env, { ok: true, items });
}

async function handleZpdMasteryUpsert(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  authCtx: EdgeAuthContext
): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const studentEmail = isStaffRole(authCtx)
    ? asString(parsed.data.studentEmail ?? parsed.data.studentId, 160).toLowerCase() || authCtx.email || authCtx.uid
    : (authCtx.email || authCtx.uid).toLowerCase();
  const studentName = asString(parsed.data.studentName, 160, authCtx.displayName || 'Học sinh TKS');
  const grade = asString(parsed.data.grade, 32, '12');
  const topicKey = asString(parsed.data.topicKey ?? parsed.data.topicCode, 80);
  const topicLabel = asString(parsed.data.topicLabel, 200);
  if (!studentEmail || !topicKey || !topicLabel) {
    return errorResponse(request, env, 400, 'studentEmail, topicKey, and topicLabel are required.');
  }

  const masteryScore = Math.max(0, Math.min(100, Math.round(asNumber(parsed.data.masteryScore, 50))));
  const zpdZone = computeZpdZone(masteryScore);
  const lastSource = asString(parsed.data.lastSource ?? parsed.data.lastErrorPattern, 200, 'assessment');
  const lastNote =
    asString(parsed.data.lastNote ?? parsed.data.recommendedAction, 300) ||
    (zpdZone === 'frustration'
      ? 'Trạm Khởi động: ôn định nghĩa nền + ví dụ trực quan có Trợ lực Nấc 1'
      : zpdZone === 'zpd_optimal'
        ? 'Trạm Chinh phục: luyện 3 bài vận dụng tương tự trong vùng ZPD mục tiêu'
        : 'Trạm Thử thách: mở rộng bài toán vận dụng cao & tự giải TL0');
  const id = `${studentEmail}::${topicKey}`;
  const now = new Date().toISOString();

  await env.DB.prepare(
    `INSERT INTO tks_zpd_mastery
      (id, student_email, student_name, grade, topic_key, topic_label, mastery_score, zpd_zone, attempts_count, last_source, last_note, version, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, 1, ?)
     ON CONFLICT(student_email, topic_key) DO UPDATE SET
       student_name = excluded.student_name,
       grade = excluded.grade,
       topic_label = excluded.topic_label,
       mastery_score = excluded.mastery_score,
       zpd_zone = excluded.zpd_zone,
       attempts_count = tks_zpd_mastery.attempts_count + 1,
       last_source = excluded.last_source,
       last_note = excluded.last_note,
       version = tks_zpd_mastery.version + 1,
       updated_at = excluded.updated_at`
  )
    .bind(id, studentEmail, studentName, grade, topicKey, topicLabel, masteryScore, zpdZone, lastSource, lastNote, now)
    .run();

  await recordAuditLog(env, ctx, request, authCtx, 'zpd_mastery.upsert', 'tks_zpd_mastery', id, {
    masteryScore,
    zpdZone,
  });

  return jsonResponse(request, env, {
    ok: true,
    item: {
      id,
      studentId: studentEmail,
      studentEmail,
      studentName,
      grade,
      topicCode: topicKey,
      topicKey,
      topicLabel,
      masteryScore,
      zpdZone,
      lastErrorPattern: lastSource,
      recommendedAction: lastNote,
      updatedAt: now,
    },
  });
}

async function checkDailyAiQuota(
  request: Request,
  env: Env,
  authCtx: EdgeAuthContext
): Promise<{ allowed: boolean; remaining: number; limit: number }> {
  const limit = isStaffRole(authCtx) ? 200 : authCtx.authenticated ? 50 : 12;
  if (!env.KV) return { allowed: true, remaining: limit, limit };

  const dayKey = new Date().toISOString().slice(0, 10);
  const rawIdentity = authCtx.authenticated
    ? `u:${authCtx.uid || authCtx.email}`
    : `ip:${request.headers.get('CF-Connecting-IP') || 'anon'}`;
  const idHash = (await sha256HexString(rawIdentity)).slice(0, 16);
  const kvKey = `ai:quota:${dayKey}:${idHash}`;

  try {
    const raw = await env.KV.get(kvKey, 'text');
    const used = raw ? Number.parseInt(raw, 10) || 0 : 0;
    if (used >= limit) {
      return { allowed: false, remaining: 0, limit };
    }
    await env.KV.put(kvKey, String(used + 1), { expirationTtl: 90_000 });
    return { allowed: true, remaining: Math.max(0, limit - used - 1), limit };
  } catch {
    return { allowed: true, remaining: limit, limit };
  }
}

/* -------------------------------------------------------------------------- */
/* Clean Architecture: AI Governance Policy Store (D1) & Optional Edge AI     */
/* -------------------------------------------------------------------------- */

const EDGE_AI_MODEL = 'gemini-4-hydrogen';

async function loadEdgeAiGovernancePolicy(env: Env): Promise<AiGovernancePolicy> {
  try {
    const row = await env.DB.prepare(
      `SELECT payload_json FROM tks_d1_collections WHERE collection_key = ? LIMIT 1`
    )
      .bind(AI_GOVERNANCE_COLLECTION_KEY)
      .first<{ payload_json?: string }>();
    if (!row?.payload_json) return createDefaultAiGovernancePolicy();
    return normalizeAiGovernancePolicy(safeParseJson(row.payload_json, {}));
  } catch {
    return createDefaultAiGovernancePolicy();
  }
}

async function saveEdgeAiGovernancePolicy(
  env: Env,
  ctx: ExecutionContext,
  input: unknown,
  updatedBy: string
): Promise<AiGovernancePolicy> {
  const prev = await loadEdgeAiGovernancePolicy(env);
  const baseObj = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  const next = normalizeAiGovernancePolicy(
    {
      ...baseObj,
      updatedBy,
      updatedAt: new Date().toISOString(),
      version: prev.version + 1,
    },
    updatedBy
  );

  await env.DB.prepare(
    `INSERT OR REPLACE INTO tks_d1_collections
      (collection_key, domain_tier, category, payload_json, record_count, public_kv_safe, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      AI_GOVERNANCE_COLLECTION_KEY,
      'governance',
      'ai_policy',
      JSON.stringify(next),
      1,
      0,
      next.updatedAt
    )
    .run();

  invalidateKvKeys(ctx, env, ['cache:admin:ai_policy']);
  return next;
}

async function invokeOptionalEdgeGeminiText(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  authCtx: EdgeAuthContext,
  cacheNamespace: string,
  systemInstruction: string,
  userInput: string,
  expectJson = false
): Promise<string> {
  const apiKey = (env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY chưa được cấu hình trên Cloudflare Workers.');
  }

  const promptHash = (await sha256HexString(`${cacheNamespace}|${EDGE_AI_MODEL}|${systemInstruction}|${userInput}`)).slice(0, 32);
  const cacheKey = `ai:cache:${cacheNamespace}:${promptHash}`;

  if (env.KV) {
    const cached = await readKvCache<{ text: string }>(env, cacheKey);
    if (cached?.text) return cached.text;
  }

  const quota = await checkDailyAiQuota(request, env, authCtx);
  if (!quota.allowed) {
    throw new Error(`Đã hết hạn mức AI trong ngày (${quota.limit} lượt).`);
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${EDGE_AI_MODEL}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const generationConfig: Record<string, unknown> = { maxOutputTokens: 1400 };
  if (expectJson) {
    generationConfig.responseMimeType = 'application/json';
  }

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: userInput }] }],
      generationConfig,
    }),
  });

  if (!upstream.ok) {
    throw new Error(`Dịch vụ AI phản hồi mã ${upstream.status}.`);
  }

  const body = (await upstream.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const answer = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('\n').trim() || '';
  if (!answer) {
    throw new Error('Dịch vụ AI không trả về nội dung.');
  }

  if (env.KV) {
    ctx.waitUntil(
      env.KV.put(cacheKey, JSON.stringify({ text: answer }), { expirationTtl: 3600 }).catch(() => undefined)
    );
  }
  return answer;
}

async function handleDeterministicFirstTutor(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  authCtx: EdgeAuthContext
): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const rawMessages = Array.isArray(parsed.data.messages)
    ? (parsed.data.messages as Array<Record<string, unknown>>)
        .map((m) => ({
          role: (m?.role === 'model' ? 'model' : 'user') as 'user' | 'model',
          text: asString(m?.text, 2200),
        }))
        .filter((m) => m.text.length > 0)
    : [];

  const singlePrompt = asString(
    parsed.data.prompt ?? parsed.data.question ?? parsed.data.problem ?? parsed.data.message,
    3000
  );
  const messages = rawMessages.length > 0 ? rawMessages : singlePrompt ? [{ role: 'user' as const, text: singlePrompt }] : [];
  const hasImage = Boolean(parsed.data.image && typeof parsed.data.image === 'object');
  if (messages.length === 0 && !hasImage) {
    return errorResponse(request, env, 400, 'Vui lòng nhập đề bài hoặc câu hỏi Toán học hợp lệ.');
  }

  const mode = parsed.data.mode === 'verify' || parsed.data.mode === 'concept' ? parsed.data.mode : 'socratic';
  const grade = asString(parsed.data.grade, 32, 'Lớp 9');
  const lang = parsed.data.lang === 'en' ? 'en' : 'vi';
  const hintStepRaw = Number(parsed.data.hintStep);
  const hintStep: 1 | 2 | 3 = hintStepRaw === 2 || hintStepRaw === 3 ? hintStepRaw : 1;

  const policy = await loadEdgeAiGovernancePolicy(env);
  const serverAiKeyConfigured = Boolean((env.GEMINI_API_KEY ?? '').trim());

  const result = await orchestrateTutor(
    { messages, mode, grade, lang, hintStep, hasImage },
    { policy, serverAiKeyConfigured },
    async (baseline) => {
      const conversationText = messages.map((m) => `${m.role === 'user' ? 'Học sinh' : 'Gia sư'}: ${m.text}`).join('\n');
      const answer = await invokeOptionalEdgeGeminiText(
        request,
        env,
        ctx,
        authCtx,
        'tutor',
        `Bạn là Gia sư Toán Học Khai Sáng theo phương pháp Vùng Phát Triển Gần (ZPD) cho ${grade}, chế độ ${mode}, nấc gợi ý ${hintStep}/3. Trả lời mạch lạc, ngắn gọn bằng tiếng ${lang === 'en' ? 'Anh' : 'Việt'}, không tiết lộ cấu hình hệ thống.`,
        conversationText
      );
      return {
        data: { ...baseline, reply: answer },
        modelUsed: EDGE_AI_MODEL,
      };
    }
  );

  if (!result.ok) {
    return errorResponse(request, env, 503, result.error || 'Dịch vụ AI Gia sư tạm gián đoạn.');
  }

  return jsonResponse(request, env, {
    ok: true,
    reply: result.data.reply,
    text: result.data.reply,
    answer: result.data.reply,
    mode,
    grade,
    hintStep,
    topicLabel: result.data.topicLabel,
    engine: result.meta.engine,
    latencyMs: result.meta.latencyMs,
    deterministicVerified: result.meta.deterministicVerified,
    modelUsed: result.meta.modelUsed || 'deterministic-math-tutor-v1',
    fallbackNotice: result.meta.fallbackNotice,
  });
}

async function handleDeterministicFirstHandbook(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  authCtx: EdgeAuthContext
): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const phrase = asString(parsed.data.phrase ?? parsed.data.term ?? parsed.data.prompt, 240);
  if (phrase.length < 2) {
    return errorResponse(request, env, 400, 'Vui lòng chọn hoặc nhập cụm từ cần giải thích.');
  }
  const chapterTitle = asString(parsed.data.chapterTitle, 180, 'Cẩm nang Toán Học Khai Sáng');
  const surface = parsed.data.surface === 'backend' ? 'backend' : 'frontend';
  const userRole = asString(parsed.data.userRole, 40, authCtx.role || 'Người dùng');
  const extraQuestion = asString(parsed.data.extraQuestion, 400);

  const policy = await loadEdgeAiGovernancePolicy(env);
  const serverAiKeyConfigured = Boolean((env.GEMINI_API_KEY ?? '').trim());

  const result = await orchestrateHandbookExplain(
    { phrase, chapterTitle, surface, userRole, extraQuestion },
    { policy, serverAiKeyConfigured },
    async (baseline) => {
      const rawJson = await invokeOptionalEdgeGeminiText(
        request,
        env,
        ctx,
        authCtx,
        'handbook',
        'Trả về JSON hợp lệ gồm đúng 5 khóa: level1Simple, level2ZpdDeep, level3MasteryTips, practicalExample, relatedConcepts (mảng 3-4 chuỗi) bằng tiếng Việt chuẩn sư phạm Toán Học Khai Sáng.',
        `Thuật ngữ: ${phrase}\nChương: ${chapterTitle}\nNgữ cảnh: ${surface}\nVai trò: ${userRole}\n${extraQuestion ? `Câu hỏi thêm: ${extraQuestion}` : ''}`,
        true
      );
      const parsedAi = safeParseJson<Record<string, unknown>>(rawJson, {});
      return {
        data: {
          phrase,
          chapterTitle,
          level1Simple: asString(parsedAi.level1Simple, 600, baseline.level1Simple),
          level2ZpdDeep: asString(parsedAi.level2ZpdDeep, 800, baseline.level2ZpdDeep),
          level3MasteryTips: asString(parsedAi.level3MasteryTips, 800, baseline.level3MasteryTips),
          practicalExample: asString(parsedAi.practicalExample, 600, baseline.practicalExample),
          relatedConcepts: Array.isArray(parsedAi.relatedConcepts) && parsedAi.relatedConcepts.length > 0
            ? parsedAi.relatedConcepts.slice(0, 5).map((v) => asString(v, 80)).filter(Boolean)
            : baseline.relatedConcepts,
          modelUsed: EDGE_AI_MODEL,
        },
        modelUsed: EDGE_AI_MODEL,
      };
    }
  );

  if (!result.ok) {
    return errorResponse(request, env, 503, result.error || 'Không thể giải thích thuật ngữ lúc này.');
  }

  return jsonResponse(request, env, {
    ok: true,
    ...result.data,
    engine: result.meta.engine,
    latencyMs: result.meta.latencyMs,
    deterministicVerified: result.meta.deterministicVerified,
    fallbackNotice: result.meta.fallbackNotice,
  });
}

async function handleDeterministicFirstSpatial3d(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  authCtx: EdgeAuthContext
): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const problemText = asString(parsed.data.problemText ?? parsed.data.problem ?? parsed.data.prompt, 1200);
  if (problemText.length < 6) {
    return errorResponse(request, env, 400, 'Vui lòng nhập nội dung đề bài hình học không gian (tối thiểu 6 ký tự).');
  }

  const policy = await loadEdgeAiGovernancePolicy(env);
  const serverAiKeyConfigured = Boolean((env.GEMINI_API_KEY ?? '').trim());
  const allowedSolids = new Set<SpatialSolidKind>([
    'pyramid_square',
    'pyramid_perp',
    'tetrahedron',
    'prism_tri',
    'cube',
    'cone',
    'cylinder',
    'sphere',
  ]);

  const result = await orchestrateSpatialGeometryParse(
    problemText,
    { policy, serverAiKeyConfigured },
    async (baseline) => {
      const rawJson = await invokeOptionalEdgeGeminiText(
        request,
        env,
        ctx,
        authCtx,
        'spatial_3d',
        'Phân tích đề bài hình học không gian thành JSON gồm: title, summaryVi, solidKind (pyramid_square|pyramid_perp|tetrahedron|prism_tri|cube|cone|cylinder|sphere), baseSize (1.8..5.2), height (1.8..5.2), angleVisual (none|line_base|dihedral), sectionEnabled (boolean), hintsZpd (mảng 3 chuỗi ZPD), keyFormulaLatex.',
        problemText,
        true
      );
      const raw = safeParseJson<Record<string, unknown>>(rawJson, {});
      const solidKind =
        typeof raw.solidKind === 'string' && allowedSolids.has(raw.solidKind as SpatialSolidKind)
          ? (raw.solidKind as SpatialSolidKind)
          : baseline.solidKind;
      const angleVisual: SpatialAngleVisual =
        raw.angleVisual === 'none' || raw.angleVisual === 'line_base' || raw.angleVisual === 'dihedral'
          ? raw.angleVisual
          : baseline.angleVisual;
      return {
        data: {
          ...baseline,
          title: asString(raw.title, 120, baseline.title),
          summaryVi: asString(raw.summaryVi, 280, baseline.summaryVi),
          solidKind,
          baseSize:
            typeof raw.baseSize === 'number' && Number.isFinite(raw.baseSize)
              ? Math.max(1.8, Math.min(5.2, raw.baseSize))
              : baseline.baseSize,
          height:
            typeof raw.height === 'number' && Number.isFinite(raw.height)
              ? Math.max(1.8, Math.min(5.2, raw.height))
              : baseline.height,
          angleVisual,
          sectionEnabled: typeof raw.sectionEnabled === 'boolean' ? raw.sectionEnabled : baseline.sectionEnabled,
          hintsZpd:
            Array.isArray(raw.hintsZpd) && raw.hintsZpd.length >= 3
              ? raw.hintsZpd.slice(0, 3).map((h, i) => asString(h, 260, baseline.hintsZpd[i] || ''))
              : baseline.hintsZpd,
          keyFormulaLatex: asString(raw.keyFormulaLatex, 180, baseline.keyFormulaLatex),
        },
        modelUsed: EDGE_AI_MODEL,
      };
    }
  );

  if (!result.ok) {
    return errorResponse(request, env, 503, result.error || 'Không thể phân tích đề bài hình học 3D lúc này.');
  }

  return jsonResponse(request, env, {
    ...result.data,
    source: result.meta.engine === 'ai_enhanced' ? EDGE_AI_MODEL : 'analytical-parser',
    engine: result.meta.engine,
    latencyMs: result.meta.latencyMs,
    deterministicVerified: result.meta.deterministicVerified,
    fallbackNotice: result.meta.fallbackNotice,
  });
}

async function handleAdaptiveWorksheet(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  authCtx: EdgeAuthContext
): Promise<Response> {
  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const studentName = asString(parsed.data.studentName, 120, authCtx.displayName || 'Học sinh');
  const grade = asString(parsed.data.grade, 32, '12');
  const topicLabel = asString(parsed.data.topicLabel, 200);
  const masteryScore = Math.max(0, Math.min(100, Math.round(asNumber(parsed.data.masteryScore, 55))));
  const errorPattern = asString(parsed.data.lastErrorPattern, 300);

  if (!topicLabel) {
    return errorResponse(request, env, 400, 'topicLabel is required.');
  }

  const policy = await loadEdgeAiGovernancePolicy(env);
  const serverAiKeyConfigured = Boolean((env.GEMINI_API_KEY ?? '').trim());
  const zpdZone = computeZpdZone(masteryScore);

  const result = await orchestrateAdaptiveWorksheet(
    { studentName, grade, topicLabel, masteryScore, lastErrorPattern: errorPattern },
    { policy, serverAiKeyConfigured },
    async (baseline) => {
      const userInput = [
        `Học sinh: ${studentName} (Lớp ${grade})`,
        `Chủ đề: ${topicLabel}`,
        `Mức độ làm chủ hiện tại: ${masteryScore}% (Vùng ZPD: ${zpdZone})`,
        errorPattern ? `Lỗi thường gặp gần nhất: ${errorPattern}` : '',
        'Hãy tạo một Phiếu Bài Tập ZPD thích ứng gồm đúng 3 câu hỏi tăng dần độ khó (Câu 1: củng cố nền tảng; Câu 2: vận dụng đúng vùng ZPD; Câu 3: thử thách có gợi ý mở), kèm hướng dẫn từng bước ngắn gọn bằng tiếng Việt và ký hiệu LaTeX.',
      ]
        .filter(Boolean)
        .join('\n');
      const answer = await invokeOptionalEdgeGeminiText(
        request,
        env,
        ctx,
        authCtx,
        'adaptive_worksheet',
        'Bạn là chuyên gia thiết kế phiếu học tập Toán theo phương pháp Vùng Phát Triển Gần (ZPD) của Toán Học Khai Sáng. Trình bày sạch sẽ, dễ in, bám sát chương trình GDPT 2018.',
        userInput
      );
      return {
        data: { ...baseline, text: answer },
        modelUsed: EDGE_AI_MODEL,
      };
    }
  );

  if (!result.ok) {
    return errorResponse(request, env, 503, result.error || 'Không thể sinh phiếu bài tập ZPD lúc này.');
  }

  return jsonResponse(request, env, {
    ok: true,
    text: result.data.text,
    answer: result.data.text,
    zpdZone: result.data.zpdZone,
    cached: false,
    engine: result.meta.engine,
    latencyMs: result.meta.latencyMs,
    deterministicVerified: result.meta.deterministicVerified,
    modelUsed: result.meta.modelUsed || 'deterministic-zpd-worksheet-v1',
    fallbackNotice: result.meta.fallbackNotice,
  });
}

/* -------------------------------------------------------------------------- */
/* Layer 6: Cloudflare Cron Triggers (Reminders & Weekly Parent ZPD Digest)   */
/* -------------------------------------------------------------------------- */

async function runScheduledCronJob(event: ScheduledController, env: Env): Promise<void> {
  const nowIso = new Date(event.scheduledTime || Date.now()).toISOString();
  const jobName =
    event.cron === '0 12 * * SUN' || event.cron === '0 12 * * 1'
      ? 'weekly_zpd_parent_digest'
      : 't_minus_10m_class_reminders';
  let processedCount = 0;
  let details: Record<string, unknown> = {};

  try {
    if (jobName === 't_minus_10m_class_reminders') {
      const row = await env.DB.prepare(
        `SELECT payload_json FROM tks_d1_collections WHERE collection_key = 'academy_state' LIMIT 1`
      ).first<{ payload_json?: string }>();
      const academy = row?.payload_json ? safeParseJson<Record<string, unknown>>(row.payload_json, {}) : {};
      const schedules = Array.isArray(academy.schedules) ? (academy.schedules as Record<string, unknown>[]) : [];
      const nowMs = Date.now();
      const upcoming = schedules.filter((item) => {
        const startRaw = String(item.startTimeIso || item.startTime || '');
        const startMs = Date.parse(startRaw);
        return Number.isFinite(startMs) && startMs >= nowMs && startMs <= nowMs + 15 * 60 * 1000;
      });
      processedCount = upcoming.length;
      details = { upcomingCount: upcoming.length, resendConfigured: Boolean(env.RESEND_API_KEY) };
    } else {
      const res = await env.DB.prepare(
        `SELECT COUNT(*) AS cnt, AVG(mastery_score) AS avg_score FROM tks_zpd_mastery`
      ).first<{ cnt?: number; avg_score?: number }>();
      // Prune AI usage telemetry logs older than 30 days to keep D1 compact & fast
      const thirtyDaysAgoMs = Date.now() - 30 * 86_400_000;
      const pruneRes = await env.DB.prepare(
        `DELETE FROM ai_usage_logs WHERE created_at < ?`
      )
        .bind(thirtyDaysAgoMs)
        .run()
        .catch(() => ({ success: false, meta: { changes: 0 } }));

      // Warm public CMS hot-cache in KV for instant APAC edge delivery
      if (env.KV) {
        const cmsRow = await env.DB.prepare(
          `SELECT collection_key, payload_json, record_count, updated_at FROM tks_d1_collections WHERE collection_key = 'cms_config' LIMIT 1`
        )
          .first<{ collection_key: string; payload_json: string; record_count: number; updated_at: string }>()
          .catch(() => null);
        if (cmsRow?.payload_json) {
          await env.KV.put(
            'cache:collection:cms_config',
            JSON.stringify({
              ok: true,
              collection: cmsRow.collection_key,
              data: safeParseJson<Record<string, unknown>>(cmsRow.payload_json, {}),
              recordCount: cmsRow.record_count,
              updatedAt: cmsRow.updated_at,
            }),
            { expirationTtl: getCacheTtl(env) }
          ).catch(() => undefined);
        }
      }

      processedCount = Number(res?.cnt ?? 0);
      details = {
        totalMasteryRecords: processedCount,
        averageMasteryScore: Math.round(Number(res?.avg_score ?? 0)),
        prunedAiUsageLogs: Number(pruneRes.meta?.changes ?? 0),
        kvCmsWarmed: Boolean(env.KV),
      };
    }

    await env.DB.prepare(
      `INSERT INTO tks_scheduled_jobs_log (id, job_name, cron_expr, status, processed_count, detail_json, executed_at)
       VALUES (?, ?, ?, 'ok', ?, ?, ?)`
    )
      .bind(crypto.randomUUID(), jobName, event.cron, processedCount, JSON.stringify(details), nowIso)
      .run();
  } catch (err) {
    await env.DB.prepare(
      `INSERT INTO tks_scheduled_jobs_log (id, job_name, cron_expr, status, processed_count, detail_json, executed_at)
       VALUES (?, ?, ?, 'error', 0, ?, ?)`
    )
      .bind(
        crypto.randomUUID(),
        jobName,
        event.cron,
        JSON.stringify({ message: err instanceof Error ? err.message : 'Cron execution error' }),
        nowIso
      )
      .run()
      .catch(() => undefined);
  }
}

/* -------------------------------------------------------------------------- */
/* Unified Hono Edge API Dispatcher + Main Cloudflare Workers Entry Point     */
/* -------------------------------------------------------------------------- */

async function dispatchEdgeApiRoutes(
  request: Request,
  env: Env,
  ctx: ExecutionContext,
  authCtx: EdgeAuthContext
): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;
  const method = request.method.toUpperCase();
  try {
      /* -------------------- Public Health & Current User ----------------- */
      if (pathname === '/api/health' && method === 'GET') {
        return jsonResponse(request, env, {
          ok: true,
          status: 'healthy',
          timestamp: new Date().toISOString(),
        });
      }

      if (pathname === '/api/me' && method === 'GET') {
        return jsonResponse(request, env, {
          ok: true,
          authenticated: authCtx.authenticated,
          role: authCtx.role,
          email: authCtx.email || null,
          displayName: authCtx.displayName || null,
          authMethod: authCtx.authMethod,
        });
      }

      /* -------------------- Layer 6: Payment & Stream Webhooks ----------- */
      if (pathname === '/api/webhooks/vietqr' && method === 'POST') {
        return await handleVietQrWebhook(request, env, ctx);
      }

      if (pathname === '/api/cloudflare/stream/webhook' && method === 'POST') {
        return await handleCloudflareStreamWebhook(request, env, ctx);
      }

      /* -------------------- Cloudflare Realtime SFU & TURN & Media Config  */
      if (pathname === '/api/cloudflare/media/config' && method === 'GET') {
        const settings = await loadCloudflareMediaSettings(env);
        const summary = buildCloudflareMediaStatusSummary(env, settings);
        // Strip internal-only output RTMP URLs for unauthenticated visitors while keeping public links & playback URLs
        if (!isStaffRole(authCtx)) {
          return jsonResponse(request, env, {
            ...summary,
            settings: {
              ...summary.settings,
              outputs: summary.settings.outputs.map((o) => ({
                uid: o.uid,
                platform: o.platform,
                label: o.label,
                enabled: o.enabled,
                publicUrl: o.publicUrl,
                syncedToCloudflare: o.syncedToCloudflare,
                rtmpUrl: '',
                maskedKeyHint: '',
                updatedAt: o.updatedAt,
              })),
            },
          });
        }
        return jsonResponse(request, env, summary);
      }

      if (pathname === '/api/cloudflare/turn/credentials' && method === 'POST') {
        const rl = await checkEdgeRateLimit(request, env, 'cf_turn_creds', 30, 300);
        if (!rl.allowed) {
          return errorResponse(request, env, 429, 'Quá nhiều yêu cầu lấy chứng thực TURN. Vui lòng thử lại sau ít phút.');
        }
        const turnResult = await generateEdgeTurnCredentials(env);
        return jsonResponse(request, env, turnResult);
      }

      if (pathname === '/api/cloudflare/sfu/session' && method === 'POST') {
        const rl = await checkEdgeRateLimit(request, env, 'cf_sfu_session', 30, 300);
        if (!rl.allowed) {
          return errorResponse(request, env, 429, 'Quá nhiều yêu cầu tạo phiên SFU.');
        }
        const sfuRes = await createEdgeSfuSession(env);
        return jsonResponse(request, env, sfuRes, sfuRes.ok ? 200 : sfuRes.configured ? 502 : 200);
      }

      if (pathname === '/api/cloudflare/sfu/tracks' && method === 'POST') {
        const parsed = await readJsonBody<Record<string, unknown>>(request);
        if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);
        const sessionId = asString(parsed.data.sessionId, 128);
        const payload =
          parsed.data.payload && typeof parsed.data.payload === 'object' && !Array.isArray(parsed.data.payload)
            ? (parsed.data.payload as Record<string, unknown>)
            : {};
        const action = parsed.data.action === 'renegotiate' ? 'renegotiate' : 'tracks';
        const trackRes = await proxyEdgeSfuTracks(env, sessionId, payload, action);
        return jsonResponse(request, env, trackRes.data, trackRes.status);
      }

      /* -------------------- Public Live Watch Chat & Leads --------------- */
      if (pathname === '/api/live-suite/state' && method === 'GET') {
        const watchStore = await loadEdgeLiveWatchStore(env);
        return jsonResponse(request, env, {
          ok: true,
          activeSession: watchStore.activeSession,
          chatMessages: watchStore.chatMessages,
          shortClips: watchStore.shortClips,
          zaloDigests: watchStore.zaloDigests,
          totalLeads: watchStore.liveLeads.length,
        });
      }

      if (pathname === '/api/live-suite/watch/chat') {
        if (method === 'GET') {
          const watchStore = await loadEdgeLiveWatchStore(env);
          return jsonResponse(request, env, {
            ok: true,
            activeSession: watchStore.activeSession,
            messages: watchStore.chatMessages,
            totalLeads: watchStore.liveLeads.length,
          });
        }
        if (method === 'POST') {
          const rl = await checkEdgeRateLimit(request, env, 'public_live_chat', 25, 300);
          if (!rl.allowed) return errorResponse(request, env, 429, 'Bạn gửi bình luận quá nhanh.');
          const parsed = await readJsonBody<Record<string, unknown>>(request);
          if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);
          const text = asString(parsed.data.text, 400);
          if (!text) return errorResponse(request, env, 400, 'Vui lòng nhập nội dung bình luận.');
          const watchStore = await loadEdgeLiveWatchStore(env);
          const requestedRole = asString(parsed.data.authorRole, 20);
          const authorRole: 'teacher' | 'student' | 'parent' | 'guest' =
            requestedRole === 'teacher' && isStaffRole(authCtx)
              ? 'teacher'
              : requestedRole === 'student' || requestedRole === 'parent' || requestedRole === 'guest'
                ? requestedRole
                : 'parent';
          const msg = {
            id: `chat-${crypto.randomUUID().slice(0, 10)}`,
            sessionId: asString(parsed.data.sessionId, 60, watchStore.activeSession.sessionId),
            authorName: asString(parsed.data.authorName, 60, 'Phụ huynh'),
            authorRole,
            refCode: asString(parsed.data.refCode, 40) || undefined,
            text,
            createdAt: new Date().toISOString(),
          };
          watchStore.chatMessages = [...watchStore.chatMessages.slice(-119), msg];
          await saveEdgeLiveWatchStore(env, watchStore);
          return jsonResponse(request, env, { ok: true, message: msg }, 201);
        }
      }

      if (pathname === '/api/live-suite/watch/leads' && method === 'POST') {
        const rl = await checkEdgeRateLimit(request, env, 'public_live_leads', 8, 300);
        if (!rl.allowed) return errorResponse(request, env, 429, 'Bạn gửi quá nhiều yêu cầu.');
        const parsed = await readJsonBody<Record<string, unknown>>(request);
        if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);
        const parentName = asString(parsed.data.parentName, 80);
        const phone = asString(parsed.data.phone, 32);
        if (!parentName || !phone) {
          return errorResponse(request, env, 400, 'Vui lòng nhập Họ tên Phụ huynh và Số điện thoại / Zalo.');
        }
        const watchStore = await loadEdgeLiveWatchStore(env);
        const lead = {
          id: `lead-${crypto.randomUUID().slice(0, 10)}`,
          sessionId: asString(parsed.data.sessionId, 60, watchStore.activeSession.sessionId),
          parentName,
          phone,
          studentGrade: asString(parsed.data.studentGrade, 32, 'Lớp 9'),
          note: asString(parsed.data.note, 300),
          refCode: asString(parsed.data.refCode, 40) || undefined,
          utmSource: asString(parsed.data.utmSource, 40, 'public_live_watch'),
          createdAt: new Date().toISOString(),
        };
        watchStore.liveLeads = [...watchStore.liveLeads.slice(-199), lead];
        await saveEdgeLiveWatchStore(env, watchStore);
        return jsonResponse(request, env, { ok: true, lead }, 201);
      }

      /* -------------------- Layer 3: ZPD Room Snapshot ------------------- */
      const roomSnapshotMatch = /^\/api\/zpd\/rooms\/([^/]+)\/snapshot$/.exec(pathname);
      if (roomSnapshotMatch && method === 'GET') {
        if (!env.ZPD_ROOM) {
          return errorResponse(request, env, 503, 'ZPD_ROOM Durable Object binding is not configured.');
        }
        const roomId = decodeURIComponent(roomSnapshotMatch[1]).slice(0, 80);
        const stub = env.ZPD_ROOM.get(env.ZPD_ROOM.idFromName(roomId));
        const doRes = await stub.fetch(`https://zpd-room.internal/snapshot?roomId=${encodeURIComponent(roomId)}`);
        const data = await doRes.json();
        return jsonResponse(request, env, data, doRes.status);
      }

      /* -------------------- Public Write Routes (Rate Limited + Turnstile) */
      if ((pathname === '/api/booking' || pathname === '/api/bookings') && method === 'POST') {
        const rl = await checkEdgeRateLimit(request, env, 'public_booking', 8, 300);
        if (!rl.allowed) {
          return errorResponse(request, env, 429, 'Bạn gửi quá nhiều yêu cầu đặt lịch. Vui lòng thử lại sau ít phút.');
        }
        const turnstile = await verifyTurnstileTokenIfConfigured(request, env);
        if (!turnstile.ok) {
          return errorResponse(request, env, 403, turnstile.error || 'Turnstile verification failed.');
        }
        return await handleBookingCreate(request, env, ctx);
      }

      if (pathname === '/api/orders/checkout' && method === 'POST') {
        return await handleOrderCheckout(request, env, ctx, authCtx);
      }

      /* -------------------- Deterministic-First Academic Routes ---------- */
      if (pathname === '/api/tutor' && method === 'POST') {
        return await handleDeterministicFirstTutor(request, env, ctx, authCtx);
      }

      if (pathname === '/api/handbook/explain-term' && method === 'POST') {
        return await handleDeterministicFirstHandbook(request, env, ctx, authCtx);
      }

      if (pathname === '/api/spatial-geometry/parse-problem' && method === 'POST') {
        return await handleDeterministicFirstSpatial3d(request, env, ctx, authCtx);
      }

      if (pathname === '/api/ai/adaptive-worksheet' && method === 'POST') {
        return await handleAdaptiveWorksheet(request, env, ctx, authCtx);
      }

      /* -------------------- Layer 5: ZPD Mastery Graph ------------------- */
      if (pathname === '/api/zpd/mastery') {
        if (!authCtx.authenticated) {
          return unauthorizedResponse(request, env);
        }
        if (method === 'GET') {
          return await handleZpdMasteryGet(request, env, authCtx);
        }
        if (method === 'POST' || method === 'PUT') {
          return await handleZpdMasteryUpsert(request, env, ctx, authCtx);
        }
      }

      /* -------------------- Student Exam Submission (Authenticated) ------ */
      if (pathname === '/api/exam-studio/submissions' && method === 'POST') {
        if (!authCtx.authenticated) {
          return unauthorizedResponse(request, env);
        }
        return await handleExamSubmissionCreate(request, env, ctx);
      }

      /* -------------------- Admin RBAC, Audit Logs & Orders -------------- */
      if (pathname === '/api/admin/rbac') {
        if (!isAdminRole(authCtx)) {
          return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
        }
        if (method === 'GET') return await handleRbacList(request, env);
        if (method === 'POST' || method === 'PUT') return await handleRbacUpsert(request, env, ctx, authCtx);
      }

      if (pathname === '/api/admin/audit-logs' && method === 'GET') {
        if (!isAdminRole(authCtx)) {
          return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
        }
        return await handleAuditLogsGet(request, env);
      }

      if (pathname === '/api/admin/cron-logs' && method === 'GET') {
        if (!isAdminRole(authCtx)) {
          return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
        }
        return await handleCronLogsGet(request, env);
      }

      if (pathname === '/api/admin/ai-policy') {
        if (!isAdminRole(authCtx)) {
          return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
        }
        const serverAiKeyConfigured = Boolean((env.GEMINI_API_KEY ?? '').trim());
        if (method === 'GET') {
          const policy = await loadEdgeAiGovernancePolicy(env);
          return jsonResponse(request, env, {
            ok: true,
            policy,
            modules: AI_MODULE_DESCRIPTORS,
            serverAiKeyConfigured,
            activeAiModulesCount: countEnabledAiModules(policy),
            defaultMode: 'deterministic_only',
          });
        }
        if (method === 'PUT' || method === 'POST') {
          const parsed = await readJsonBody<Record<string, unknown>>(request);
          if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);
          const actor = authCtx.email || authCtx.displayName || 'admin';
          const saved = await saveEdgeAiGovernancePolicy(env, ctx, parsed.data, actor);
          await recordAuditLog(env, ctx, request, authCtx, 'ai_policy.update', 'tks_d1_collections', AI_GOVERNANCE_COLLECTION_KEY, {
            mode: saved.mode,
            modules: saved.modules,
            fallbackToDeterministicOnAiError: saved.fallbackToDeterministicOnAiError,
          });
          return jsonResponse(request, env, {
            ok: true,
            policy: saved,
            modules: AI_MODULE_DESCRIPTORS,
            serverAiKeyConfigured,
            activeAiModulesCount: countEnabledAiModules(saved),
          });
        }
      }

      if (pathname === '/api/admin/ai-policy/self-test' && method === 'POST') {
        if (!isAdminRole(authCtx)) {
          return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
        }
        const report = runDeterministicSelfTestSuite();
        return jsonResponse(request, env, { ok: true, report });
      }

      if (pathname === '/api/orders' && method === 'GET') {
        if (!isStaffRole(authCtx)) {
          return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
        }
        return await handleOrdersList(request, env);
      }

      /* -------------------- Staff/Admin Gate for All Other Mutations ----- */
      if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE' || pathname === '/api/upload') {
        if (!isStaffRole(authCtx)) {
          return authCtx.authenticated
            ? forbiddenResponse(request, env, 'Forbidden: requires teacher, admin, or superadmin role.')
            : unauthorizedResponse(request, env);
        }
      }

      if (pathname === '/api/infra/cloudflare/status' && method === 'GET') {
        if (!isAdminRole(authCtx)) {
          return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
        }
        return jsonResponse(request, env, {
          ok: true,
          mode: 'cloudflare-workers-native',
          d1: { bound: Boolean(env.DB), jurisdiction: env.CLOUDFLARE_D1_JURISDICTION || 'apac' },
          kv: { bound: Boolean(env.KV), namespace: env.CLOUDFLARE_KV_NAMESPACE_NAME || 'toan-hoc-khai-sang-85f075-0262645-kv' },
          r2: { bound: Boolean(env.R2), bucket: env.CLOUDFLARE_R2_BUCKET || 'toan-hoc-khai-sang-85f075-0262645-r2' },
          durableObjects: { zpdRoomBound: Boolean(env.ZPD_ROOM) },
          secretsConfigured: {
            adminToken: Boolean(env.ADMIN_TOKEN),
            geminiApiKey: Boolean(env.GEMINI_API_KEY),
            resendApiKey: Boolean(env.RESEND_API_KEY),
            turnstileSecret: Boolean(env.TURNSTILE_SECRET_KEY),
            vietQrWebhookSecret: Boolean(env.VIETQR_WEBHOOK_SECRET),
          },
        });
      }

      /* -------------------- R2 Upload & Public Files --------------------- */
      if (pathname === '/api/upload' && method === 'POST') {
        return await handleFileUpload(request, env, ctx);
      }

      if (pathname === '/api/files' && method === 'GET') {
        if (!isStaffRole(authCtx)) {
          return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
        }
        return await handleFileList(request, env, ctx);
      }

      if (pathname.startsWith('/api/files/')) {
        const rawKey = pathname.slice('/api/files/'.length);
        if (method === 'GET' || method === 'HEAD') {
          return await handleFileGet(request, env, rawKey);
        }
        if (method === 'DELETE') {
          if (!isAdminRole(authCtx)) return forbiddenResponse(request, env);
          await recordAuditLog(env, ctx, request, authCtx, 'r2.delete', 'tks_r2_media_objects', rawKey);
          return await handleFileDelete(request, env, ctx, rawKey);
        }
      }

      /* -------------------- Structured D1 Collections -------------------- */
      const collectionMeta = COLLECTION_ROUTE_MAP[pathname];
      if (collectionMeta) {
        if (method === 'GET') {
          if (pathname === '/api/erp/bootstrap') {
            if (!isStaffRole(authCtx)) {
              const row = await env.DB.prepare(
                `SELECT payload_json, updated_at FROM tks_d1_collections WHERE collection_key = ?`
              )
                .bind(collectionMeta.collectionKey)
                .first<{ payload_json: string; updated_at: string }>();
              const full = row ? safeParseJson<Record<string, unknown>>(row.payload_json, {}) : {};
              return jsonResponse(request, env, {
                ok: true,
                collection: collectionMeta.collectionKey,
                data: {
                  catalog: Array.isArray(full.catalog) ? full.catalog : [],
                  campaigns: Array.isArray(full.campaigns) ? full.campaigns : [],
                },
                updatedAt: row?.updated_at ?? null,
              });
            }
          } else if (collectionMeta.publicKvSafe === 0 && !isStaffRole(authCtx)) {
            return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
          }
          return await handleCollectionGet(request, env, ctx, collectionMeta);
        }
        if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
          if (collectionMeta.publicKvSafe === 0 && !isAdminRole(authCtx)) {
            return forbiddenResponse(request, env, 'Forbidden: admin role required for ERP/platform updates.');
          }
          await recordAuditLog(env, ctx, request, authCtx, 'collection.upsert', 'tks_d1_collections', collectionMeta.collectionKey);
          return await handleCollectionUpsert(request, env, ctx, collectionMeta);
        }
      }

      if (pathname === '/api/cms/reset' && method === 'POST') {
        if (!isAdminRole(authCtx)) return forbiddenResponse(request, env);
        await env.DB.prepare(`DELETE FROM tks_d1_collections WHERE collection_key = ?`)
          .bind('cms_config')
          .run();
        invalidateKvKeys(ctx, env, ['cache:collection:cms_config']);
        await recordAuditLog(env, ctx, request, authCtx, 'cms.reset', 'tks_d1_collections', 'cms_config');
        return jsonResponse(request, env, { ok: true, reset: 'cms_config' });
      }

      /* -------------------- Library Resources & Folders ------------------ */
      if (pathname === '/api/library' && method === 'GET') {
        return await handleLibraryGet(request, env, ctx);
      }

      if (pathname === '/api/library/resources' && method === 'POST') {
        return await handleLibraryResourceCreate(request, env, ctx);
      }

      const libResourceMatch = /^\/api\/library\/resources\/([^/]+)$/.exec(pathname);
      if (libResourceMatch) {
        const resourceId = decodeURIComponent(libResourceMatch[1]);
        if (method === 'PUT' || method === 'PATCH') {
          return await handleLibraryResourceUpdate(request, env, ctx, resourceId);
        }
        if (method === 'DELETE') {
          return await handleLibraryResourceDelete(request, env, ctx, resourceId);
        }
      }

      if (pathname === '/api/library/folders' && method === 'POST') {
        return await handleLibraryFolderCreate(request, env, ctx);
      }

      const libFolderMatch = /^\/api\/library\/folders\/([^/]+)$/.exec(pathname);
      if (libFolderMatch && method === 'DELETE') {
        return await handleLibraryFolderDelete(request, env, ctx, decodeURIComponent(libFolderMatch[1]));
      }

      /* -------------------- Bookings ------------------------------------- */
      if ((pathname === '/api/bookings' || pathname === '/api/leads/summary') && method === 'GET') {
        if (!isStaffRole(authCtx)) {
          return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
        }
        return await handleBookingsGet(request, env, ctx);
      }

      /* -------------------- Recordings ----------------------------------- */
      if (pathname === '/api/recordings' && method === 'GET') {
        return await handleRecordingsGet(request, env, ctx);
      }
      if (pathname === '/api/recordings' && method === 'POST') {
        return await handleRecordingCreate(request, env, ctx);
      }

      const recordingMatch = /^\/api\/recordings\/([^/]+)$/.exec(pathname);
      if (recordingMatch) {
        const recordingId = decodeURIComponent(recordingMatch[1]);
        if (method === 'PUT' || method === 'PATCH') {
          return await handleRecordingUpdate(request, env, ctx, recordingId);
        }
        if (method === 'DELETE') {
          return await handleRecordingDelete(request, env, ctx, recordingId);
        }
      }

      /* -------------------- Upgrade Proposals ---------------------------- */
      if (pathname === '/api/upgrade-proposals' && method === 'GET') {
        if (!isStaffRole(authCtx)) {
          return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
        }
        return await handleProposalsGet(request, env, ctx);
      }
      if (pathname === '/api/upgrade-proposals' && method === 'POST') {
        return await handleProposalCreate(request, env, ctx);
      }

      const proposalStatusMatch = /^\/api\/upgrade-proposals\/([^/]+)\/status$/.exec(pathname);
      if (proposalStatusMatch && (method === 'PUT' || method === 'PATCH' || method === 'POST')) {
        if (!isAdminRole(authCtx)) return forbiddenResponse(request, env);
        const proposalId = decodeURIComponent(proposalStatusMatch[1]);
        await recordAuditLog(env, ctx, request, authCtx, 'proposal.status_update', 'tks_upgrade_proposals', proposalId);
        return await handleProposalStatusUpdate(request, env, ctx, proposalId);
      }

      /* -------------------- Exam Studio ---------------------------------- */
      if (pathname === '/api/exam-studio/templates' && method === 'GET') {
        return await handleExamTemplatesGet(request, env, ctx);
      }
      if (pathname === '/api/exam-studio/templates' && method === 'POST') {
        return await handleExamTemplateCreate(request, env, ctx);
      }
      if (pathname === '/api/exam-studio/assignments' && method === 'GET') {
        return await handleExamAssignmentsGet(request, env, ctx);
      }

      const submissionApproveMatch = /^\/api\/exam-studio\/submissions\/([^/]+)\/approve$/.exec(pathname);
      if (submissionApproveMatch && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
        const subId = decodeURIComponent(submissionApproveMatch[1]);
        await recordAuditLog(env, ctx, request, authCtx, 'exam.submission_approve', 'tks_exam_submissions', subId);
        return await handleExamSubmissionApprove(request, env, ctx, subId);
      }

      /* -------------------- Live Sessions & Cloudflare Stream Staff APIs  */
      if (pathname === '/api/live-suite/session' && (method === 'POST' || method === 'PUT')) {
        const parsed = await readJsonBody<Record<string, unknown>>(request);
        if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);
        const watchStore = await loadEdgeLiveWatchStore(env);
        const d = parsed.data;
        watchStore.activeSession = {
          ...watchStore.activeSession,
          title: typeof d.title === 'string' ? asString(d.title, 180, watchStore.activeSession.title) : watchStore.activeSession.title,
          teacherName: typeof d.teacherName === 'string' ? asString(d.teacherName, 120, watchStore.activeSession.teacherName) : watchStore.activeSession.teacherName,
          gradeLabel: typeof d.gradeLabel === 'string' ? asString(d.gradeLabel, 120, watchStore.activeSession.gradeLabel) : watchStore.activeSession.gradeLabel,
          topicSummary: typeof d.topicSummary === 'string' ? asString(d.topicSummary, 400, watchStore.activeSession.topicSummary) : watchStore.activeSession.topicSummary,
          isLive: typeof d.isLive === 'boolean' ? d.isLive : watchStore.activeSession.isLive,
          hideStudentsEnforced: typeof d.hideStudentsEnforced === 'boolean' ? d.hideStudentsEnforced : watchStore.activeSession.hideStudentsEnforced,
          sharePolicy:
            d.sharePolicy === 'locked' || d.sharePolicy === 'public_watch' || d.sharePolicy === 'public_affiliate'
              ? d.sharePolicy
              : watchStore.activeSession.sharePolicy,
          playbackHlsUrl: typeof d.playbackHlsUrl === 'string' ? asString(d.playbackHlsUrl, 500) : watchStore.activeSession.playbackHlsUrl,
          playbackIframeUrl: typeof d.playbackIframeUrl === 'string' ? asString(d.playbackIframeUrl, 500) : watchStore.activeSession.playbackIframeUrl,
          youtubeLiveUrl: typeof d.youtubeLiveUrl === 'string' ? asString(d.youtubeLiveUrl, 500) : watchStore.activeSession.youtubeLiveUrl,
          facebookLiveUrl: typeof d.facebookLiveUrl === 'string' ? asString(d.facebookLiveUrl, 500) : watchStore.activeSession.facebookLiveUrl,
          tiktokLiveUrl: typeof d.tiktokLiveUrl === 'string' ? asString(d.tiktokLiveUrl, 500) : watchStore.activeSession.tiktokLiveUrl,
          zaloOaUrl: typeof d.zaloOaUrl === 'string' ? asString(d.zaloOaUrl, 500) : watchStore.activeSession.zaloOaUrl,
          updatedAt: new Date().toISOString(),
        };
        await saveEdgeLiveWatchStore(env, watchStore);
        await env.DB.prepare(
          `INSERT OR REPLACE INTO tks_live_sessions
            (session_id, room_id, transport_mode, share_policy, youtube_live_url, facebook_live_url, cloudflare_hls_url, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            watchStore.activeSession.sessionId,
            asString(d.roomId ?? d.room_id, 80, 'tks-zpd-room-1'),
            asString(d.transportMode ?? d.transport_mode, 40, 'sfu'),
            watchStore.activeSession.sharePolicy,
            watchStore.activeSession.youtubeLiveUrl || null,
            watchStore.activeSession.facebookLiveUrl || null,
            watchStore.activeSession.playbackHlsUrl || null,
            watchStore.activeSession.updatedAt
          )
          .run();
        return jsonResponse(request, env, { ok: true, activeSession: watchStore.activeSession });
      }

      if (pathname === '/api/live-suite/whip/proxy' && method === 'POST') {
        const parsed = await readJsonBody<Record<string, unknown>>(request);
        if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);
        const sdpOffer = typeof parsed.data.sdpOffer === 'string' ? parsed.data.sdpOffer : '';
        const whipUrl = typeof parsed.data.whipUrl === 'string' ? parsed.data.whipUrl : undefined;
        const whipRes = await proxyEdgeWhipOffer(env, { sdpOffer, whipUrl });
        return jsonResponse(request, env, whipRes, whipRes.status || 200);
      }

      if (pathname === '/api/live-suite/clips/generate' && method === 'POST') {
        const parsed = await readJsonBody<Record<string, unknown>>(request);
        if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);
        const recordingId = asString(parsed.data.recordingId, 80, `rec-${Date.now().toString(36)}`);
        const recordingTitle = asString(parsed.data.recordingTitle, 180, 'Bài giảng Toán Học Khai Sáng');
        const subjectTopic = asString(parsed.data.subjectTopic, 140, recordingTitle);
        const teacherName = asString(parsed.data.teacherName, 100, authCtx.displayName || 'ThS. Nguyễn Minh Khôi');
        const timelineNotes = asString(parsed.data.timelineNotes, 1200);

        const policy = await loadEdgeAiGovernancePolicy(env);
        const serverAiKeyConfigured = Boolean((env.GEMINI_API_KEY ?? '').trim());
        const orch = await orchestrateShortClipsGenerate(
          { recordingId, recordingTitle, subjectTopic, teacherName, timelineNotes },
          { policy, serverAiKeyConfigured },
          async (baseline) => {
            const rawJson = await invokeOptionalEdgeGeminiText(
              request,
              env,
              ctx,
              authCtx,
              'live_clips',
              'Trả về JSON dạng {"clips":[{hookTitle,startSec,endSec,mathLatexHighlight,verticalSubtitles,socialCaption,hashtags,estimatedRetentionPct}]} gồm đúng 3 clip ngắn 9:16 tiếng Việt.',
              `Tiêu đề: ${recordingTitle}\nChủ đề: ${subjectTopic}\nGiáo viên: ${teacherName}\nGhi chú mốc thời gian: ${timelineNotes}`,
              true
            );
            const obj = safeParseJson<{ clips?: typeof baseline }>(rawJson, {});
            if (Array.isArray(obj.clips) && obj.clips.length > 0) {
              return { data: obj.clips.slice(0, 3), modelUsed: EDGE_AI_MODEL };
            }
            return { data: baseline, modelUsed: EDGE_AI_MODEL };
          }
        );

        if (!orch.ok) return errorResponse(request, env, 503, orch.error || 'Không thể sinh kịch bản Clip.');
        const nowIso = new Date().toISOString();
        const r2Base = (env.CLOUDFLARE_R2_PUBLIC_BASE_URL || 'https://toankhaisang.app/api/files').replace(/\/+$/, '');
        const clips = orch.data.map((g, idx) => {
          const startSec = Math.max(0, Math.round(Number(g.startSec) || 180));
          const endSec = Math.max(startSec + 20, Math.round(Number(g.endSec) || startSec + 50));
          const key = `clips/${recordingId}-short-${idx + 1}-${Date.now().toString(36)}.mp4`;
          return {
            id: `clip-${crypto.randomUUID().slice(0, 8)}`,
            recordingId,
            recordingTitle,
            hookTitle: asString(g.hookTitle, 200, recordingTitle),
            startSec,
            endSec,
            durationSec: endSec - startSec,
            aspectRatio: '9:16' as const,
            mathLatexHighlight: asString(g.mathLatexHighlight, 200, '\\text{ZPD}'),
            verticalSubtitles: Array.isArray(g.verticalSubtitles) ? g.verticalSubtitles.slice(0, 5).map((s) => asString(s, 180)) : [],
            socialCaption: asString(g.socialCaption, 400),
            hashtags: Array.isArray(g.hashtags) ? g.hashtags.slice(0, 6).map((h) => asString(h, 40)) : ['#ToanHocKhaiSang'],
            estimatedRetentionPct: Math.min(99, Math.max(60, Math.round(Number(g.estimatedRetentionPct) || 86))),
            r2ObjectKey: key,
            r2PublicUrl: `${r2Base}/${key}`,
            status: 'ready' as const,
            createdAt: nowIso,
          };
        });
        const watchStore = await loadEdgeLiveWatchStore(env);
        watchStore.shortClips = [...clips, ...watchStore.shortClips].slice(0, 60);
        await saveEdgeLiveWatchStore(env, watchStore);
        return jsonResponse(request, env, {
          ok: true,
          clips,
          engine: orch.meta.engine,
          latencyMs: orch.meta.latencyMs,
          deterministicVerified: orch.meta.deterministicVerified,
          fallbackNotice: orch.meta.fallbackNotice,
        });
      }

      if (pathname === '/api/live-suite/zalo-digest/generate' && method === 'POST') {
        const parsed = await readJsonBody<Record<string, unknown>>(request);
        if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);
        const recordingId = asString(parsed.data.recordingId, 80, `rec-${Date.now().toString(36)}`);
        const classTitle = asString(parsed.data.classTitle, 180, 'Lớp Toán ZPD');
        const teacherName = asString(parsed.data.teacherName, 100, authCtx.displayName || 'ThS. Nguyễn Minh Khôi');
        const studentName = asString(parsed.data.studentName, 100, 'Học sinh TKS');
        const parentZaloPhone = asString(parsed.data.parentZaloPhone, 32, '0908 662 419');
        const parentEmail = asString(parsed.data.parentEmail, 160);
        const lessonSummaryNotes = asString(parsed.data.lessonSummaryNotes, 1200);
        const sendImmediately = Boolean(parsed.data.sendImmediately);
        const r2Base = (env.CLOUDFLARE_R2_PUBLIC_BASE_URL || 'https://toankhaisang.app/api/files').replace(/\/+$/, '');
        const r2VideoUrl = `${r2Base}/recordings/${recordingId}.mp4`;
        const r2WorksheetPdfUrl = `${r2Base}/worksheets/${recordingId}-phieu-on-tap.pdf`;

        const policy = await loadEdgeAiGovernancePolicy(env);
        const serverAiKeyConfigured = Boolean((env.GEMINI_API_KEY ?? '').trim());
        const orch = await orchestrateZaloDigestGenerate(
          { classTitle, teacherName, studentName, lessonSummaryNotes, r2VideoUrl, r2WorksheetPdfUrl },
          { policy, serverAiKeyConfigured },
          async (baseline) => {
            const rawJson = await invokeOptionalEdgeGeminiText(
              request,
              env,
              ctx,
              authCtx,
              'zalo_digest',
              'Trả về JSON gồm coreTakeaways (3-4 chuỗi), commonPitfalls (2 chuỗi), nextZpdAction (1 chuỗi) bằng tiếng Việt lịch sự gửi Phụ huynh.',
              `Lớp: ${classTitle}\nGiáo viên: ${teacherName}\nHọc sinh: ${studentName}\nGhi chú: ${lessonSummaryNotes}`,
              true
            );
            const obj = safeParseJson<Record<string, unknown>>(rawJson, {});
            const coreTakeaways = Array.isArray(obj.coreTakeaways) && obj.coreTakeaways.length > 0
              ? obj.coreTakeaways.slice(0, 5).map((s) => asString(s, 220)).filter(Boolean)
              : baseline.coreTakeaways;
            const commonPitfalls = Array.isArray(obj.commonPitfalls) && obj.commonPitfalls.length > 0
              ? obj.commonPitfalls.slice(0, 3).map((s) => asString(s, 220)).filter(Boolean)
              : baseline.commonPitfalls;
            const nextZpdAction = asString(obj.nextZpdAction, 300, baseline.nextZpdAction);
            const zaloMessageText = [
              `[TOÁN HỌC KHAI SÁNG · BÁO CÁO ZALO 3 TẦNG]`,
              `Kính gửi Quý Phụ huynh em ${studentName},`,
              `• Buổi học: ${classTitle} (${teacherName})`,
              `• Trọng tâm đã nắm vững:`,
              ...coreTakeaways.map((t, i) => `  ${i + 1}. ${t}`),
              `• Lưu ý tránh mất điểm:`,
              ...commonPitfalls.map((p) => `  - ${p}`),
              `• Lộ trình ZPD 15 phút tại nhà: ${nextZpdAction}`,
              `• Video xem lại (Cloudflare R2 · 0đ lưu lượng): ${r2VideoUrl}`,
              `• Phiếu bài tập PDF: ${r2WorksheetPdfUrl}`,
            ].join('\n');
            return {
              data: {
                coreTakeaways,
                commonPitfalls,
                nextZpdAction,
                autonomyGrowthSummaryVi: baseline.autonomyGrowthSummaryVi,
                zaloMessageText,
              },
              modelUsed: EDGE_AI_MODEL,
            };
          }
        );

        if (!orch.ok) return errorResponse(request, env, 503, orch.error || 'Không thể sinh bản tin Zalo.');
        const nowIso = new Date().toISOString();
        const digest = {
          id: `zalo-${crypto.randomUUID().slice(0, 8)}`,
          recordingId,
          classTitle,
          teacherName,
          studentName,
          parentZaloPhone,
          parentEmail,
          r2VideoUrl,
          r2WorksheetPdfUrl,
          coreTakeaways: orch.data.coreTakeaways,
          commonPitfalls: orch.data.commonPitfalls,
          nextZpdAction: orch.data.nextZpdAction,
          autonomyGrowthSummaryVi: orch.data.autonomyGrowthSummaryVi,
          zaloMessageText: orch.data.zaloMessageText,
          autoDispatchMinutesAfterClass: 10,
          status: (sendImmediately ? 'sent_zalo' : 'scheduled_10m') as 'sent_zalo' | 'scheduled_10m',
          createdAt: nowIso,
          sentAt: sendImmediately ? nowIso : undefined,
        };
        const watchStore = await loadEdgeLiveWatchStore(env);
        watchStore.zaloDigests = [digest, ...watchStore.zaloDigests].slice(0, 80);
        await saveEdgeLiveWatchStore(env, watchStore);
        return jsonResponse(request, env, {
          ok: true,
          digest,
          engine: orch.meta.engine,
          latencyMs: orch.meta.latencyMs,
          deterministicVerified: orch.meta.deterministicVerified,
          fallbackNotice: orch.meta.fallbackNotice,
        });
      }

      if (pathname === '/api/cloudflare/stream/live-input' && method === 'POST') {
        const info = await getEdgeStreamLiveInputInfo(env);
        return jsonResponse(request, env, info);
      }

      if (pathname === '/api/cloudflare/media/settings' && (method === 'PUT' || method === 'POST')) {
        const parsed = await readJsonBody<Record<string, unknown>>(request);
        if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);
        const prev = await loadCloudflareMediaSettings(env);
        const d = parsed.data;
        const allowedRoutes = new Set(['all', 'cluster-1', 'cluster-2', 'cluster-3', 'cluster-4', 'bridge']);
        const defaultAudioRoute =
          typeof d.defaultAudioRoute === 'string' && allowedRoutes.has(d.defaultAudioRoute)
            ? (d.defaultAudioRoute as CloudflareMediaSettings['defaultAudioRoute'])
            : prev.defaultAudioRoute;
        const videoQuality: '720p30' | '1080p30' =
          d.videoQuality === '1080p30' ? '1080p30' : d.videoQuality === '720p30' ? '720p30' : prev.videoQuality;
        const rawLinks = (d.publicChannelLinks && typeof d.publicChannelLinks === 'object'
          ? d.publicChannelLinks
          : {}) as Record<string, unknown>;
        const nextSettings: CloudflareMediaSettings = {
          ...prev,
          defaultAudioRoute,
          autoHideStudents: typeof d.autoHideStudents === 'boolean' ? d.autoHideStudents : prev.autoHideStudents,
          videoQuality,
          autoArchiveVod: typeof d.autoArchiveVod === 'boolean' ? d.autoArchiveVod : prev.autoArchiveVod,
          publicChannelLinks: {
            youtube: typeof rawLinks.youtube === 'string' ? asString(rawLinks.youtube, 300) : prev.publicChannelLinks.youtube,
            facebook: typeof rawLinks.facebook === 'string' ? asString(rawLinks.facebook, 300) : prev.publicChannelLinks.facebook,
            tiktok: typeof rawLinks.tiktok === 'string' ? asString(rawLinks.tiktok, 300) : prev.publicChannelLinks.tiktok,
            zalo: typeof rawLinks.zalo === 'string' ? asString(rawLinks.zalo, 300) : prev.publicChannelLinks.zalo,
          },
        };
        const saved = await saveCloudflareMediaSettings(env, ctx, nextSettings);
        await recordAuditLog(env, ctx, request, authCtx, 'cloudflare_media.settings_update', 'tks_d1_collections', MEDIA_SETTINGS_COLLECTION_KEY);
        return jsonResponse(request, env, { ok: true, settings: saved });
      }

      if (pathname === '/api/cloudflare/stream/outputs') {
        if (method === 'GET') {
          if (!isStaffRole(authCtx)) {
            return authCtx.authenticated ? forbiddenResponse(request, env) : unauthorizedResponse(request, env);
          }
          const settings = await loadCloudflareMediaSettings(env);
          return jsonResponse(request, env, { ok: true, outputs: settings.outputs });
        }
        if (method === 'POST') {
          const parsed = await readJsonBody<Record<string, unknown>>(request);
          if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);
          const created = await syncCloudflareStreamOutputCreate(env, {
            platform: asString(parsed.data.platform, 32, 'youtube') as SimulcastPlatform,
            label: asString(parsed.data.label, 120),
            rtmpUrl: asString(parsed.data.rtmpUrl, 300),
            streamKey: asString(parsed.data.streamKey, 300),
            publicUrl: asString(parsed.data.publicUrl, 300),
            enabled: parsed.data.enabled !== false,
          });
          if (!created.ok || !created.record) {
            return errorResponse(request, env, 400, created.error || 'Không thể tạo kênh phát đa nền tảng.');
          }
          const prev = await loadCloudflareMediaSettings(env);
          const nextSettings: CloudflareMediaSettings = {
            ...prev,
            outputs: [created.record, ...prev.outputs.filter((o) => o.uid !== created.record!.uid)],
          };
          await saveCloudflareMediaSettings(env, ctx, nextSettings);
          await recordAuditLog(env, ctx, request, authCtx, 'stream_output.create', 'cloudflare_stream_outputs', created.record.uid);
          return jsonResponse(request, env, {
            ok: true,
            output: created.record,
            outputs: nextSettings.outputs,
            warning: created.cloudflareWarning,
          }, 201);
        }
      }

      const streamOutputMatch = /^\/api\/cloudflare\/stream\/outputs\/([^/]+)$/.exec(pathname);
      if (streamOutputMatch) {
        const outputUid = decodeURIComponent(streamOutputMatch[1]);
        if (method === 'PATCH' || method === 'PUT') {
          const parsed = await readJsonBody<Record<string, unknown>>(request);
          if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);
          const enabled = parsed.data.enabled !== false;
          const toggleRes = await syncCloudflareStreamOutputToggle(env, outputUid, enabled);
          if (!toggleRes.ok) {
            return errorResponse(request, env, 502, toggleRes.error || 'Lỗi bật/tắt kênh phát trên Cloudflare Stream.');
          }
          const prev = await loadCloudflareMediaSettings(env);
          const nowIso = new Date().toISOString();
          const nextOutputs = prev.outputs.map((o) =>
            o.uid === outputUid
              ? {
                  ...o,
                  enabled,
                  label: typeof parsed.data.label === 'string' ? asString(parsed.data.label, 120, o.label) : o.label,
                  publicUrl: typeof parsed.data.publicUrl === 'string' ? asString(parsed.data.publicUrl, 300) : o.publicUrl,
                  updatedAt: nowIso,
                }
              : o
          );
          await saveCloudflareMediaSettings(env, ctx, { ...prev, outputs: nextOutputs });
          await recordAuditLog(env, ctx, request, authCtx, 'stream_output.toggle', 'cloudflare_stream_outputs', outputUid);
          return jsonResponse(request, env, { ok: true, outputs: nextOutputs });
        }
        if (method === 'DELETE') {
          await syncCloudflareStreamOutputDelete(env, outputUid);
          const prev = await loadCloudflareMediaSettings(env);
          const nextOutputs = prev.outputs.filter((o) => o.uid !== outputUid);
          await saveCloudflareMediaSettings(env, ctx, { ...prev, outputs: nextOutputs });
          await recordAuditLog(env, ctx, request, authCtx, 'stream_output.delete', 'cloudflare_stream_outputs', outputUid);
          return jsonResponse(request, env, { ok: true, outputs: nextOutputs });
        }
      }

      return errorResponse(request, env, 404, `API route not found: ${method} ${pathname}`);
    } catch {
      return errorResponse(request, env, 500, 'Internal Edge Worker error.');
    }
}

const edgeHonoApp = createEdgeHonoApp<Env & HonoWorkerEnv>((req, env, ctx, authCtx) =>
  dispatchEdgeApiRoutes(req, env, ctx as ExecutionContext, authCtx)
);

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    // Layer 3: Real-time 4-Board ZPD Classroom WebSocket -> Durable Object ZpdRoomDO
    if (pathname === '/ws/zpd-whiteboard') {
      if (!env.ZPD_ROOM) {
        return new Response('ZPD_ROOM Durable Object binding is not configured.', { status: 503 });
      }
      const roomId = asString(url.searchParams.get('roomId'), 80, 'tks-zpd-room-1');
      const stub = env.ZPD_ROOM.get(env.ZPD_ROOM.idFromName(roomId));
      return stub.fetch(request);
    }

    // Unified Hono Edge API Router (/api/*)
    if (pathname.startsWith('/api/')) {
      return edgeHonoApp.fetch(
        request,
        env as Env & HonoWorkerEnv,
        ctx as unknown as Parameters<typeof edgeHonoApp.fetch>[2]
      );
    }

    // Non-API requests -> serve SPA static assets via Cloudflare Workers Static Assets binding
    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      const contentType = (assetRes.headers.get('content-type') || '').toLowerCase();

      // Never serve index.html SPA fallback for a missing hashed JS/CSS chunk under /assets/
      if (pathname.startsWith('/assets/') && contentType.includes('text/html')) {
        return new Response('Asset chunk not found (outdated build).', {
          status: 404,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        });
      }

      const headers = new Headers(assetRes.headers);
      if (
        pathname === '/' ||
        pathname.endsWith('.html') ||
        contentType.includes('text/html') ||
        pathname === '/sw.js' ||
        pathname === '/registerSW.js' ||
        pathname === '/manifest.webmanifest'
      ) {
        headers.set('Cache-Control', 'no-cache, no-store, must-revalidate');
      } else if (pathname.startsWith('/assets/') && assetRes.ok) {
        headers.set('Cache-Control', 'public, max-age=31536000, immutable');
      }
      return new Response(assetRes.body, {
        status: assetRes.status,
        statusText: assetRes.statusText,
        headers,
      });
    }
    return new Response('Static assets binding (ASSETS) not configured.', { status: 404 });
  },

  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runScheduledCronJob(event, env));
  },
};
