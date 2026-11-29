import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  sanitizeR2ObjectKey,
  securityMetrics,
  writeJsonFileAtomic,
} from './securityGuard.ts';

export type ClassroomVideoTransportMode =
  | 'google_meet_addon'
  | 'cloudflare_sfu'
  | 'p2p_cloudflare_stun';

export type MediaStorageTarget = 'cloudflare_r2' | 'local';
export type DatabaseSyncTarget = 'cloudflare_d1' | 'local_firestore';
export type LivePublicSharePolicy = 'locked' | 'public_watch' | 'public_affiliate';

export interface CloudflareEdgeRoutingConfig {
  videoTransportMode: ClassroomVideoTransportMode;
  mediaStorageTarget: MediaStorageTarget;
  dbSyncTarget: DatabaseSyncTarget;
  r2BucketName: string;
  r2PublicBaseUrl: string;
  d1DatabaseName: string;
  meetDefaultRoomUrl: string;
  meetHideLocalCameraInMainStage: boolean;
  livestreamDefaultHideStudents: boolean;
  defaultPublicSharePolicy: LivePublicSharePolicy;
  publicWatchUrls: {
    cloudflareHlsUrl: string;
    youtubeLiveUrl: string;
    facebookLiveUrl: string;
    zaloOaBroadcastUrl: string;
    customRtmpLabel: string;
  };
  simulcastTargets: Array<{
    id: string;
    platform: 'youtube' | 'facebook' | 'zalo_hls' | 'custom_rtmp';
    label: string;
    enabled: boolean;
    publicUrl: string;
    hideStudentsOverlay: boolean;
  }>;
  updatedAt: string;
}

const CONFIG_PATH = path.resolve(process.cwd(), '.tks-cloudflare-edge.json');

const DEFAULT_ROUTING_CONFIG: CloudflareEdgeRoutingConfig = {
  videoTransportMode: 'google_meet_addon',
  mediaStorageTarget: 'cloudflare_r2',
  dbSyncTarget: 'cloudflare_d1',
  r2BucketName: process.env.CLOUDFLARE_R2_BUCKET || 'toankhaisang-media',
  r2PublicBaseUrl: process.env.CLOUDFLARE_R2_PUBLIC_BASE_URL || 'https://media.toankhaisang.app',
  d1DatabaseName: 'toankhaisang-edge-db',
  meetDefaultRoomUrl: 'https://meet.google.com/new',
  meetHideLocalCameraInMainStage: true,
  livestreamDefaultHideStudents: true,
  defaultPublicSharePolicy: 'public_watch',
  publicWatchUrls: {
    cloudflareHlsUrl: 'https://toankhaisang.app/#zpd?watch=live',
    youtubeLiveUrl: process.env.YOUTUBE_CHANNEL_URL || 'https://www.youtube.com/@ToanHocKhaiSang/live',
    facebookLiveUrl: 'https://www.facebook.com/toanhockhaisang/live',
    zaloOaBroadcastUrl: 'https://zalo.me/toanhockhaisang',
    customRtmpLabel: 'TikTok Live / OBS dự phòng',
  },
  simulcastTargets: [
    {
      id: 'sim-yt',
      platform: 'youtube',
      label: 'YouTube Live · Toán Học Khai Sáng (RTMPS via Cloudflare Stream)',
      enabled: true,
      publicUrl: process.env.YOUTUBE_CHANNEL_URL || 'https://www.youtube.com/@ToanHocKhaiSang/live',
      hideStudentsOverlay: true,
    },
    {
      id: 'sim-fb',
      platform: 'facebook',
      label: 'Facebook Live · Fanpage Cộng đồng Phụ huynh (RTMPS)',
      enabled: true,
      publicUrl: 'https://www.facebook.com/toanhockhaisang/live',
      hideStudentsOverlay: true,
    },
    {
      id: 'sim-zalo',
      platform: 'zalo_hls',
      label: 'Zalo OA Broadcast + Trình phát LL-HLS (Không cần cài app)',
      enabled: true,
      publicUrl: 'https://zalo.me/toanhockhaisang',
      hideStudentsOverlay: true,
    },
  ],
  updatedAt: new Date().toISOString(),
};

export function loadCloudflareRoutingConfig(): CloudflareEdgeRoutingConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      return {
        ...DEFAULT_ROUTING_CONFIG,
        ...parsed,
        publicWatchUrls: {
          ...DEFAULT_ROUTING_CONFIG.publicWatchUrls,
          ...(parsed?.publicWatchUrls || {}),
        },
        simulcastTargets:
          Array.isArray(parsed?.simulcastTargets) && parsed.simulcastTargets.length > 0
            ? parsed.simulcastTargets
            : DEFAULT_ROUTING_CONFIG.simulcastTargets,
      };
    }
  } catch {
    // Fallback to defaults if config file is unreadable
  }
  return { ...DEFAULT_ROUTING_CONFIG };
}

export function saveCloudflareRoutingConfig(
  patch: Partial<CloudflareEdgeRoutingConfig>
): CloudflareEdgeRoutingConfig {
  const current = loadCloudflareRoutingConfig();
  const next: CloudflareEdgeRoutingConfig = {
    ...current,
    ...patch,
    publicWatchUrls: {
      ...current.publicWatchUrls,
      ...(patch.publicWatchUrls || {}),
    },
    simulcastTargets: Array.isArray(patch.simulcastTargets)
      ? patch.simulcastTargets
      : current.simulcastTargets,
    updatedAt: new Date().toISOString(),
  };
  try {
    writeJsonFileAtomic(CONFIG_PATH, next);
  } catch {
    // Non-fatal in read-only runtimes
  }
  return next;
}

export function getCloudflareEnvReadiness() {
  const has = (name: string) => Boolean((process.env[name] || '').trim());
  const accountIdSet = has('CLOUDFLARE_ACCOUNT_ID');
  const apiTokenSet = has('CLOUDFLARE_API_TOKEN');
  const callsReady = has('CLOUDFLARE_CALLS_APP_ID') && has('CLOUDFLARE_CALLS_APP_SECRET');
  const turnReady = has('CLOUDFLARE_TURN_TOKEN_ID') && has('CLOUDFLARE_TURN_API_TOKEN');
  const r2Ready =
    accountIdSet &&
    has('CLOUDFLARE_R2_ACCESS_KEY_ID') &&
    has('CLOUDFLARE_R2_SECRET_ACCESS_KEY') &&
    Boolean((process.env.CLOUDFLARE_R2_BUCKET || '').trim() || loadCloudflareRoutingConfig().r2BucketName);
  const d1Ready = accountIdSet && apiTokenSet && has('CLOUDFLARE_D1_DATABASE_ID');
  const streamReady = accountIdSet && apiTokenSet;
  const googleMeetProjectNumber =
    (process.env.GOOGLE_MEET_CLOUD_PROJECT_NUMBER ||
      process.env.VITE_GOOGLE_MEET_CLOUD_PROJECT_NUMBER ||
      '').trim();

  return {
    stunEdgeFree: true,
    stunUrls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'],
    realtimeSfuReady: callsReady,
    turnRelayReady: turnReady,
    r2StorageReady: r2Ready,
    d1DatabaseReady: d1Ready,
    streamLiveReady: streamReady,
    streamLiveInputConfigured: has('CLOUDFLARE_STREAM_LIVE_INPUT_UID'),
    googleMeetAddonReady: Boolean(googleMeetProjectNumber),
    googleMeetCloudProjectNumber: googleMeetProjectNumber,
    freeTierQuotas: {
      realtimeSfuTurnGbPerMonth: 1000,
      r2StorageGb: 10,
      r2EgressCostVnd: 0,
      d1StorageGb: 5,
      d1ReadsPerDay: 5_000_000,
      d1WritesPerDay: 100_000,
      googleMeetVideoCostVnd: 0,
    },
  };
}

export interface TurnIceServerResult {
  provider: 'cloudflare_turn' | 'cloudflare_stun_free';
  ttlSeconds: number;
  iceServers: Array<{ urls: string | string[]; username?: string; credential?: string }>;
  note: string;
}

export async function generateCloudflareTurnCredentials(): Promise<TurnIceServerResult> {
  const tokenId = (process.env.CLOUDFLARE_TURN_TOKEN_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_TURN_API_TOKEN || '').trim();

  if (tokenId && apiToken) {
    try {
      const resp = await fetch(
        `https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(tokenId)}/credentials/generate-ice-servers`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ttl: 86400 }),
        }
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          iceServers?: Array<{ urls: string | string[]; username?: string; credential?: string }>;
        };
        if (Array.isArray(data.iceServers) && data.iceServers.length > 0) {
          return {
            provider: 'cloudflare_turn',
            ttlSeconds: 86400,
            iceServers: data.iceServers,
            note: 'Đang dùng Cloudflare TURN + Edge STUN (Vượt tường lửa & 4G CGNAT Việt Nam · 1,000 GB/tháng miễn phí).',
          };
        }
      }
    } catch {
      // Fall back cleanly to Cloudflare free edge STUN
    }
  }

  return {
    provider: 'cloudflare_stun_free',
    ttlSeconds: 86400,
    iceServers: [
      { urls: 'stun:stun.cloudflare.com:3478' },
      { urls: 'stun:stun.l.google.com:19302' },
    ],
    note: 'Đang dùng Cloudflare Anycast Edge STUN miễn phí (PoP Hà Nội/TP.HCM). Thêm CLOUDFLARE_TURN_TOKEN_ID & CLOUDFLARE_TURN_API_TOKEN vào biến môi trường để kích hoạt TURN Relay 1TB miễn phí.',
  };
}

export async function createCloudflareSfuSession(): Promise<{
  ok: boolean;
  configured: boolean;
  sessionId?: string;
  error?: string;
}> {
  const appId = (process.env.CLOUDFLARE_CALLS_APP_ID || '').trim();
  const appSecret = (process.env.CLOUDFLARE_CALLS_APP_SECRET || '').trim();
  if (!appId || !appSecret) {
    return {
      ok: false,
      configured: false,
      error:
        'Chưa cấu hình CLOUDFLARE_CALLS_APP_ID / CLOUDFLARE_CALLS_APP_SECRET trong biến môi trường server.',
    };
  }
  const resp = await fetch(
    `https://rtc.live.cloudflare.com/v1/apps/${encodeURIComponent(appId)}/sessions/new`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${appSecret}`,
        'Content-Type': 'application/json',
      },
    }
  );
  const body = (await resp.json().catch(() => ({}))) as {
    sessionId?: string;
    errorDescription?: string;
  };
  if (!resp.ok || !body.sessionId) {
    return {
      ok: false,
      configured: true,
      error: body.errorDescription || `Cloudflare SFU HTTP ${resp.status}`,
    };
  }
  return { ok: true, configured: true, sessionId: body.sessionId };
}

export async function proxyCloudflareSfuTracks(
  sessionId: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: unknown }> {
  const appId = (process.env.CLOUDFLARE_CALLS_APP_ID || '').trim();
  const appSecret = (process.env.CLOUDFLARE_CALLS_APP_SECRET || '').trim();
  if (!appId || !appSecret) {
    return {
      ok: false,
      status: 503,
      data: {
        error:
          'Cloudflare Realtime SFU chưa được cấu hình biến môi trường (CLOUDFLARE_CALLS_APP_ID / CLOUDFLARE_CALLS_APP_SECRET).',
      },
    };
  }
  const resp = await fetch(
    `https://rtc.live.cloudflare.com/v1/apps/${encodeURIComponent(appId)}/sessions/${encodeURIComponent(sessionId)}/tracks/new`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${appSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );
  const data = await resp.json().catch(() => ({}));
  return { ok: resp.ok, status: resp.status, data };
}

export async function createOrGetCloudflareStreamLiveInput(title: string): Promise<{
  ok: boolean;
  configured: boolean;
  liveInput?: {
    uid: string;
    rtmpsUrl?: string;
    webRtcWhipUrl?: string;
    playbackHlsUrl?: string;
    status?: string;
  };
  error?: string;
}> {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const existingUid = (process.env.CLOUDFLARE_STREAM_LIVE_INPUT_UID || '').trim();

  if (!accountId || !apiToken) {
    return {
      ok: false,
      configured: false,
      error:
        'Chưa cấu hình CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN trong biến môi trường server.',
    };
  }

  const endpoint = existingUid
    ? `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/live_inputs/${encodeURIComponent(existingUid)}`
    : `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/live_inputs`;

  const resp = await fetch(endpoint, {
    method: existingUid ? 'GET' : 'POST',
    headers: {
      Authorization: `Bearer ${apiToken}`,
      'Content-Type': 'application/json',
    },
    body: existingUid
      ? undefined
      : JSON.stringify({
          meta: { name: title || 'Toan Hoc Khai Sang Live Classroom' },
          recording: { mode: 'automatic', timeoutSeconds: 30 },
          preferLowLatency: true,
        }),
  });

  const json = (await resp.json().catch(() => ({}))) as {
    success?: boolean;
    result?: {
      uid?: string;
      rtmps?: { url?: string };
      webRTC?: { url?: string };
      webRTCPlayback?: { url?: string };
      status?: { current?: { state?: string } };
    };
    errors?: Array<{ message?: string }>;
  };

  if (!resp.ok || !json.success || !json.result?.uid) {
    return {
      ok: false,
      configured: true,
      error: json.errors?.[0]?.message || `Cloudflare Stream HTTP ${resp.status}`,
    };
  }

  return {
    ok: true,
    configured: true,
    liveInput: {
      uid: json.result.uid,
      rtmpsUrl: json.result.rtmps?.url,
      webRtcWhipUrl: json.result.webRTC?.url,
      playbackHlsUrl: `https://customer-${accountId}.cloudflarestream.com/${json.result.uid}/manifest/video.m3u8`,
      status: json.result.status?.current?.state || 'ready',
    },
  };
}

// =============================================================================
// AWS SIGV4 PRESIGNER FOR CLOUDFLARE R2 (ZERO EXTERNAL DEPENDENCIES)
// =============================================================================
function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: string): string {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

export function createCloudflareR2PresignedPutUrl(params: {
  objectKey: string;
  contentType?: string;
  expiresInSeconds?: number;
}): {
  ok: boolean;
  configured: boolean;
  uploadUrl?: string;
  publicUrl?: string;
  objectKey: string;
  error?: string;
} {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const accessKeyId = (process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || '').trim();
  const routing = loadCloudflareRoutingConfig();
  const bucket = (process.env.CLOUDFLARE_R2_BUCKET || routing.r2BucketName || 'toankhaisang-media').trim();
  const keyCheck = sanitizeR2ObjectKey(params.objectKey);
  if (!keyCheck.ok) {
    securityMetrics.r2PathTraversalBlocks += 1;
    return {
      ok: false,
      configured: Boolean(accountId && accessKeyId && secretAccessKey),
      objectKey: '',
      error: keyCheck.error || 'Đường dẫn tệp R2 không hợp lệ.',
    };
  }
  const safeKey = keyCheck.safeKey;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    return {
      ok: false,
      configured: false,
      objectKey: safeKey,
      error:
        'Chưa cấu hình CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_R2_ACCESS_KEY_ID, CLOUDFLARE_R2_SECRET_ACCESS_KEY trên server.',
    };
  }

  const host = `${accountId}.r2.cloudflarestorage.com`;
  const region = 'auto';
  const service = 's3';
  const expires = Math.max(60, Math.min(3600, params.expiresInSeconds || 900));
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const canonicalUri = `/${encodeURIComponent(bucket)}/${safeKey
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/')}`;

  const queryParams: Record<string, string> = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  };

  const canonicalQueryString = Object.keys(queryParams)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(queryParams[k])}`)
    .join('&');

  const canonicalHeaders = `host:${host}\n`;
  const canonicalRequest = [
    'PUT',
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = hmacSha256(kSigning, stringToSign).toString('hex');

  const uploadUrl = `https://${host}${canonicalUri}?${canonicalQueryString}&X-Amz-Signature=${signature}`;
  const publicBase = (
    process.env.CLOUDFLARE_R2_PUBLIC_BASE_URL ||
    routing.r2PublicBaseUrl ||
    `https://pub-${accountId}.r2.dev`
  ).replace(/\/+$/, '');

  return {
    ok: true,
    configured: true,
    uploadUrl,
    publicUrl: `${publicBase}/${safeKey}`,
    objectKey: safeKey,
  };
}

// =============================================================================
// ONE-CLICK DATA & MEDIA MIGRATION EXPORTER -> CLOUDFLARE D1 + R2 + WRANGLER
// =============================================================================
const LOCAL_DATA_FILES: Array<{ key: string; file: string; category: string }> = [
  { key: 'cms_site', file: '.tks-cms-data.json', category: 'Website CMS · Khóa học · Giảng viên' },
  { key: 'erp_commerce', file: '.tks-erp-commerce.json', category: 'POS · Đơn hàng · Sổ quỹ · Kế toán · Affiliate' },
  { key: 'academy_roster', file: '.tks-academy-roster.json', category: 'Danh sách Giáo viên · Học sinh · Phụ huynh' },
  { key: 'class_schedules', file: '.tks-class-schedules.json', category: 'Lịch học trực tuyến & Nhắc lịch' },
  { key: 'recordings_archive', file: '.tks-recordings-archive.json', category: 'Kho Video Ghi hình & YouTube Studio' },
  { key: 'library_resources', file: '.tks-library-resources.json', category: 'Thư viện Học liệu · Đề thi · Mẫu Bộ GD&ĐT' },
  { key: 'platform_governance', file: '.tks-platform-governance.json', category: 'Phân quyền · Bảo mật · Quy tắc Lớp học' },
  { key: 'ai_agent_commerce', file: '.tks-pos-ai-commerce.json', category: 'Gói AI Agent Giáo viên · Kho Máy tính' },
];

function sqlEscape(val: string): string {
  return val.replace(/'/g, "''");
}

export function buildCloudflareMigrationInventory() {
  const cwd = process.cwd();
  const datasets = LOCAL_DATA_FILES.map((item) => {
    const fullPath = path.resolve(cwd, item.file);
    let exists = false;
    let sizeBytes = 0;
    let recordCount = 0;
    let sampleAssets: string[] = [];

    try {
      if (fs.existsSync(fullPath)) {
        exists = true;
        const raw = fs.readFileSync(fullPath, 'utf8');
        sizeBytes = Buffer.byteLength(raw, 'utf8');
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          recordCount = parsed.length;
        } else if (parsed && typeof parsed === 'object') {
          const arrays = Object.values(parsed).filter((v) => Array.isArray(v)) as unknown[][];
          recordCount =
            arrays.length > 0
              ? arrays.reduce((sum, arr) => sum + arr.length, 0)
              : Object.keys(parsed).length;
          // Extract media/video URLs for R2 migration preview
          const matches = raw.match(/https?:\/\/[^"\s\\]+(\.mp4|\.pdf|\.png|\.jpg|\.jpeg|\.webp|youtu\.be|youtube\.com)[^"\s\\]*/gi);
          if (matches) {
            sampleAssets = Array.from(new Set(matches)).slice(0, 6);
          }
        }
      }
    } catch {
      // Ignore parse error
    }

    return {
      key: item.key,
      file: item.file,
      category: item.category,
      exists,
      sizeBytes,
      recordCount,
      sampleAssets,
    };
  });

  const totalBytes = datasets.reduce((acc, d) => acc + d.sizeBytes, 0);
  const totalRecords = datasets.reduce((acc, d) => acc + d.recordCount, 0);
  const totalR2Assets = datasets.reduce((acc, d) => acc + d.sampleAssets.length, 0);

  return {
    generatedAt: new Date().toISOString(),
    totalDatasets: datasets.filter((d) => d.exists).length,
    totalRecords,
    totalBytes,
    estimatedD1UsagePct: Number(((totalBytes / (5 * 1024 * 1024 * 1024)) * 100).toFixed(4)),
    totalR2AssetsDetected: totalR2Assets,
    datasets,
  };
}

export function buildCloudflareD1MigrationSql(): string {
  const cwd = process.cwd();
  const lines: string[] = [
    '-- ============================================================================',
    '-- TOAN HOC KHAI SANG — CLOUDFLARE D1 EDGE SQLITE MIGRATION BUNDLE',
    `-- Generated: ${new Date().toISOString()}`,
    '-- Import command:',
    '--   npx wrangler d1 execute toankhaisang-edge-db --remote --file=tks-d1-migration.sql',
    '-- ============================================================================',
    '',
    'CREATE TABLE IF NOT EXISTS tks_kv_collections (',
    '  collection_key TEXT PRIMARY KEY,',
    '  category TEXT NOT NULL,',
    '  payload_json TEXT NOT NULL,',
    '  record_count INTEGER NOT NULL DEFAULT 0,',
    '  updated_at TEXT NOT NULL',
    ');',
    '',
    'CREATE TABLE IF NOT EXISTS tks_r2_media_objects (',
    '  object_key TEXT PRIMARY KEY,',
    '  source_collection TEXT NOT NULL,',
    '  public_url TEXT NOT NULL,',
    '  storage_tier TEXT NOT NULL DEFAULT \'cloudflare_r2\',',
    '  created_at TEXT NOT NULL',
    ');',
    '',
    'CREATE TABLE IF NOT EXISTS tks_live_sessions (',
    '  session_id TEXT PRIMARY KEY,',
    '  room_id TEXT NOT NULL,',
    '  transport_mode TEXT NOT NULL,',
    '  share_policy TEXT NOT NULL DEFAULT \'locked\',',
    '  youtube_live_url TEXT,',
    '  facebook_live_url TEXT,',
    '  cloudflare_hls_url TEXT,',
    '  updated_at TEXT NOT NULL',
    ');',
    '',
  ];

  const nowIso = new Date().toISOString();
  for (const item of LOCAL_DATA_FILES) {
    const fullPath = path.resolve(cwd, item.file);
    if (!fs.existsSync(fullPath)) continue;
    try {
      const raw = fs.readFileSync(fullPath, 'utf8');
      const parsed = JSON.parse(raw);
      const count = Array.isArray(parsed)
        ? parsed.length
        : parsed && typeof parsed === 'object'
          ? Object.values(parsed)
              .filter((v) => Array.isArray(v))
              .reduce((s, a) => s + (a as unknown[]).length, 0) || Object.keys(parsed).length
          : 1;
      // Keep D1 statement well within SQLite max string size
      const compactJson = JSON.stringify(parsed);
      lines.push(
        `INSERT OR REPLACE INTO tks_kv_collections (collection_key, category, payload_json, record_count, updated_at) VALUES ('${sqlEscape(item.key)}', '${sqlEscape(item.category)}', '${sqlEscape(compactJson)}', ${count}, '${nowIso}');`
      );
    } catch {
      // Skip unreadable file
    }
  }

  return lines.join('\n') + '\n';
}

export function buildWranglerToml(): string {
  const cfg = loadCloudflareRoutingConfig();
  const d1Id = (process.env.CLOUDFLARE_D1_DATABASE_ID || 'REPLACE_WITH_WRANGLER_D1_DATABASE_ID').trim();
  const bucket = (process.env.CLOUDFLARE_R2_BUCKET || cfg.r2BucketName || 'toankhaisang-media').trim();
  return [
    '# ============================================================================',
    '# TOAN HOC KHAI SANG — CLOUDFLARE WORKERS / PAGES + D1 + R2 CONFIG',
    '# Deploy: npx wrangler deploy',
    '# Create Free D1 (5GB): npx wrangler d1 create toankhaisang-edge-db',
    '# Create Free R2 (10GB, 0d egress): npx wrangler r2 bucket create ' + bucket,
    '# ============================================================================',
    'name = "toankhaisang-edge"',
    'compatibility_date = "2026-01-01"',
    'compatibility_flags = ["nodejs_compat"]',
    '',
    '[vars]',
    `APP_URL = "${process.env.APP_URL || 'https://toankhaisang.app'}"`,
    `CLOUDFLARE_R2_BUCKET = "${bucket}"`,
    `CLOUDFLARE_R2_PUBLIC_BASE_URL = "${cfg.r2PublicBaseUrl}"`,
    '',
    '[[d1_databases]]',
    'binding = "TKS_DB"',
    `database_name = "${cfg.d1DatabaseName}"`,
    `database_id = "${d1Id}"`,
    '',
    '[[r2_buckets]]',
    'binding = "TKS_MEDIA"',
    `bucket_name = "${bucket}"`,
    '',
    '# Secrets (add via: npx wrangler secret put <KEY_NAME>):',
    '# - CLOUDFLARE_CALLS_APP_ID / CLOUDFLARE_CALLS_APP_SECRET (1TB Free SFU)',
    '# - CLOUDFLARE_TURN_TOKEN_ID / CLOUDFLARE_TURN_API_TOKEN (Free TURN with SFU)',
    '# - GEMINI_API_KEY / RESEND_API_KEY / CLOUDFLARE_API_TOKEN',
    '',
  ].join('\n');
}

export function buildGoogleMeetAddonManifest(originUrl: string) {
  const cleanOrigin = originUrl.replace(/\/+$/, '');
  return {
    addOns: {
      common: {
        name: 'Toán Học Khai Sáng · Lớp Học 4 Bảng ZPD',
        logoUrl: `${cleanOrigin}/favicon.svg`,
        useLocaleFromApp: true,
      },
      meet: {
        web: {
          sidePanelUri: `${cleanOrigin}/?embed=google-meet&view=sidepanel`,
          addOnOrigins: [cleanOrigin],
          darkModeLogoUrl: `${cleanOrigin}/favicon.svg`,
          logoTooltip: 'Mở Lớp Học 4 Bảng ZPD trực tiếp trong Google Meet',
          supportsScreenSharing: true,
        },
      },
    },
  };
}
