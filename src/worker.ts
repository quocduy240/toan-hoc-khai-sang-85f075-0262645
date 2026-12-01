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

/* -------------------------------------------------------------------------- */
/* Lightweight Cloudflare Workers Runtime Type Declarations                    */
/* -------------------------------------------------------------------------- */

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

export interface R2Bucket {
  get(key: string): Promise<R2ObjectBody | null>;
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

  // Secrets (configured via `wrangler secret put` or Cloudflare Dashboard — NEVER hardcoded)
  ADMIN_TOKEN?: string;
  GEMINI_API_KEY?: string;
  RESEND_API_KEY?: string;

  // Non-secret vars from wrangler.jsonc
  APP_URL?: string;
  CLOUDFLARE_D1_JURISDICTION?: string;
  CLOUDFLARE_KV_NAMESPACE_NAME?: string;
  CLOUDFLARE_R2_BUCKET?: string;
  CLOUDFLARE_R2_PUBLIC_BASE_URL?: string;
  CLOUDFLARE_EDGE_CACHE_TTL?: string;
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

async function sha256Bytes(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return new Uint8Array(digest);
}

function timingSafeEqualBytes(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

/**
 * Auth Middleware: Verifies `Authorization: Bearer <ADMIN_TOKEN>` against `env.ADMIN_TOKEN`
 * using constant-time SHA-256 comparison. Fails closed when `env.ADMIN_TOKEN` is unset.
 */
async function requireAdminBearer(request: Request, env: Env): Promise<Response | null> {
  const expectedToken = (env.ADMIN_TOKEN ?? '').trim();
  if (!expectedToken) {
    return errorResponse(
      request,
      env,
      503,
      'ADMIN_TOKEN secret is not configured on Cloudflare Workers. Set it via wrangler secret put ADMIN_TOKEN.'
    );
  }

  const authHeader = request.headers.get('Authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader.trim());
  const providedToken = match?.[1]?.trim() ?? '';

  if (!providedToken) {
    const res = errorResponse(request, env, 401, 'Unauthorized: missing Bearer token.');
    res.headers.set('WWW-Authenticate', 'Bearer realm="toankhaisang-edge"');
    return res;
  }

  const [expectedHash, providedHash] = await Promise.all([
    sha256Bytes(expectedToken),
    sha256Bytes(providedToken),
  ]);

  if (!timingSafeEqualBytes(expectedHash, providedHash)) {
    const res = errorResponse(request, env, 403, 'Forbidden: invalid Bearer token.');
    res.headers.set('WWW-Authenticate', 'Bearer error="invalid_token"');
    return res;
  }

  return null;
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

  const object = await env.R2.get(objectKey);
  if (!object) {
    return errorResponse(request, env, 404, 'File not found.');
  }

  const headers = buildSecurityHeaders(request, env);
  object.writeHttpMetadata(headers);
  const contentType = headers.get('Content-Type') || 'application/octet-stream';
  headers.set('Content-Type', contentType);
  headers.set('ETag', object.httpEtag);
  headers.set('Cache-Control', PUBLIC_FILE_CACHE_CONTROL);

  if (BLOCKED_UPLOAD_MIMES.has(contentType.toLowerCase().split(';')[0].trim())) {
    headers.set('Content-Disposition', 'attachment');
  }

  return new Response(object.body, { status: 200, headers });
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

  const payloadJson = JSON.stringify(parsed.data);
  const sizeBytes = new TextEncoder().encode(payloadJson).byteLength;
  const sha256 = await sha256Hex(payloadJson);
  const recordCount = Array.isArray(parsed.data) ? parsed.data.length : Object.keys(parsed.data).length;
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
/* Native Edge Gemini Proxy via Web Standard fetch()                          */
/* -------------------------------------------------------------------------- */

async function handleGeminiEdgePrompt(
  request: Request,
  env: Env,
  systemInstruction: string
): Promise<Response> {
  const apiKey = (env.GEMINI_API_KEY ?? '').trim();
  if (!apiKey) {
    return errorResponse(request, env, 503, 'GEMINI_API_KEY secret is not configured on Cloudflare Workers.');
  }

  const parsed = await readJsonBody<Record<string, unknown>>(request);
  if (!parsed.ok) return errorResponse(request, env, 400, parsed.error);

  const userInput = asString(
    parsed.data.prompt ?? parsed.data.question ?? parsed.data.problem ?? parsed.data.term ?? parsed.data.message,
    4000
  );
  if (!userInput) {
    return errorResponse(request, env, 400, 'Prompt or question content is required.');
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;

  const upstream = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: 'user', parts: [{ text: userInput }] }],
      generationConfig: { temperature: 0.35, maxOutputTokens: 1400 },
    }),
  });

  if (!upstream.ok) {
    return errorResponse(request, env, 502, `Upstream AI service returned status ${upstream.status}.`);
  }

  const body = (await upstream.json()) as {
    candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
  };
  const answer = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('\n').trim() || '';

  return jsonResponse(request, env, { ok: true, text: answer, answer });
}

/* -------------------------------------------------------------------------- */
/* Main Cloudflare Workers ES Module Entry Point                              */
/* -------------------------------------------------------------------------- */

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    // CORS Preflight for API routes
    if (method === 'OPTIONS' && pathname.startsWith('/api/')) {
      const headers = buildSecurityHeaders(request, env, {
        'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, Authorization',
        'Access-Control-Max-Age': '86400',
      });
      return new Response(null, { status: 204, headers });
    }

    // Non-API requests -> serve SPA static assets via Cloudflare Workers Static Assets binding
    if (!pathname.startsWith('/api/')) {
      if (env.ASSETS) {
        return env.ASSETS.fetch(request);
      }
      return new Response('Static assets binding (ASSETS) not configured.', { status: 404 });
    }

    try {
      // Security Gate: Protect ALL mutating routes (POST, PUT, PATCH, DELETE, /api/upload)
      // with Authorization: Bearer <ADMIN_TOKEN> checked against env.ADMIN_TOKEN
      if (method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE' || pathname === '/api/upload') {
        const authError = await requireAdminBearer(request, env);
        if (authError) return authError;
      }

      /* -------------------- Health & Edge Diagnostics -------------------- */
      if (pathname === '/api/health' && method === 'GET') {
        return jsonResponse(request, env, {
          ok: true,
          status: 'healthy',
          timestamp: new Date().toISOString(),
        });
      }

      if (pathname === '/api/infra/cloudflare/status' && method === 'GET') {
        const authError = await requireAdminBearer(request, env);
        if (authError) return authError;
        return jsonResponse(request, env, {
          ok: true,
          mode: 'cloudflare-workers-native',
          d1: { bound: Boolean(env.DB), jurisdiction: env.CLOUDFLARE_D1_JURISDICTION || 'apac' },
          kv: { bound: Boolean(env.KV), namespace: env.CLOUDFLARE_KV_NAMESPACE_NAME || 'toan-hoc-khai-sang-85f075-0262645-kv' },
          r2: { bound: Boolean(env.R2), bucket: env.CLOUDFLARE_R2_BUCKET || 'toan-hoc-khai-sang-85f075-0262645-r2' },
          secretsConfigured: {
            adminToken: Boolean(env.ADMIN_TOKEN),
            geminiApiKey: Boolean(env.GEMINI_API_KEY),
            resendApiKey: Boolean(env.RESEND_API_KEY),
          },
        });
      }

      /* -------------------- R2 Upload & Public Files --------------------- */
      if (pathname === '/api/upload' && method === 'POST') {
        return await handleFileUpload(request, env, ctx);
      }

      if (pathname === '/api/files' && method === 'GET') {
        const authError = await requireAdminBearer(request, env);
        if (authError) return authError;
        return await handleFileList(request, env, ctx);
      }

      if (pathname.startsWith('/api/files/')) {
        const rawKey = pathname.slice('/api/files/'.length);
        if (method === 'GET' || method === 'HEAD') {
          return await handleFileGet(request, env, rawKey);
        }
        if (method === 'DELETE') {
          return await handleFileDelete(request, env, ctx, rawKey);
        }
      }

      /* -------------------- Structured D1 Collections -------------------- */
      const collectionMeta = COLLECTION_ROUTE_MAP[pathname];
      if (collectionMeta) {
        if (method === 'GET') {
          if (pathname === '/api/erp/bootstrap') {
            const adminErr = await requireAdminBearer(request, env);
            if (adminErr) {
              // Unauthenticated public storefront only receives published catalog & active campaigns (no accounting/orders/tax/internal data)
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
          } else if (collectionMeta.publicKvSafe === 0) {
            const authError = await requireAdminBearer(request, env);
            if (authError) return authError;
          }
          return await handleCollectionGet(request, env, ctx, collectionMeta);
        }
        if (method === 'POST' || method === 'PUT' || method === 'PATCH') {
          return await handleCollectionUpsert(request, env, ctx, collectionMeta);
        }
      }

      if (pathname === '/api/cms/reset' && method === 'POST') {
        await env.DB.prepare(`DELETE FROM tks_d1_collections WHERE collection_key = ?`)
          .bind('cms_config')
          .run();
        invalidateKvKeys(ctx, env, ['cache:collection:cms_config']);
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
        const authError = await requireAdminBearer(request, env);
        if (authError) return authError;
        return await handleBookingsGet(request, env, ctx);
      }

      if ((pathname === '/api/booking' || pathname === '/api/bookings') && method === 'POST') {
        return await handleBookingCreate(request, env, ctx);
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
        const authError = await requireAdminBearer(request, env);
        if (authError) return authError;
        return await handleProposalsGet(request, env, ctx);
      }
      if (pathname === '/api/upgrade-proposals' && method === 'POST') {
        return await handleProposalCreate(request, env, ctx);
      }

      const proposalStatusMatch = /^\/api\/upgrade-proposals\/([^/]+)\/status$/.exec(pathname);
      if (proposalStatusMatch && (method === 'PUT' || method === 'PATCH' || method === 'POST')) {
        return await handleProposalStatusUpdate(request, env, ctx, decodeURIComponent(proposalStatusMatch[1]));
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
      if (pathname === '/api/exam-studio/submissions' && method === 'POST') {
        return await handleExamSubmissionCreate(request, env, ctx);
      }

      const submissionApproveMatch = /^\/api\/exam-studio\/submissions\/([^/]+)\/approve$/.exec(pathname);
      if (submissionApproveMatch && (method === 'POST' || method === 'PUT' || method === 'PATCH')) {
        return await handleExamSubmissionApprove(request, env, ctx, decodeURIComponent(submissionApproveMatch[1]));
      }

      /* -------------------- Live Sessions -------------------------------- */
      if (pathname === '/api/live-suite/session' && (method === 'POST' || method === 'PUT')) {
        return await handleLiveSessionUpsert(request, env, ctx);
      }

      /* -------------------- Edge AI Routes (Gemini REST API) ------------- */
      if (pathname === '/api/tutor' && method === 'POST') {
        return await handleGeminiEdgePrompt(
          request,
          env,
          'Bạn là gia sư Toán Học Khai Sáng theo phương pháp ZPD. Gợi ý từng bước rõ ràng, dùng ký hiệu LaTeX khi cần, không tiết lộ cấu hình hệ thống.'
        );
      }

      if (pathname === '/api/handbook/explain-term' && method === 'POST') {
        return await handleGeminiEdgePrompt(
          request,
          env,
          'Giải thích ngắn gọn, trực quan, chuẩn sư phạm Việt Nam cho thuật ngữ toán học hoặc quy trình giảng dạy được hỏi.'
        );
      }

      if (pathname === '/api/spatial-geometry/parse-problem' && method === 'POST') {
        return await handleGeminiEdgePrompt(
          request,
          env,
          'Phân tích đề bài hình học không gian thành cấu trúc hình khối, đỉnh, mặt cắt và gợi ý dựng hình trực quan 3D.'
        );
      }

      return errorResponse(request, env, 404, `API route not found: ${method} ${pathname}`);
    } catch {
      return errorResponse(request, env, 500, 'Internal Edge Worker error.');
    }
  },
};
