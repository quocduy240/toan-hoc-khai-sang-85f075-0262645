import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  isSafeCloudflareSfuSessionId,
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
export type CloudflareRegionHint = 'apac' | 'auto';

export interface CloudflareEdgeOptimizationConfig {
  smartPlacement: boolean;
  regionHint: CloudflareRegionHint;
  http3QuicEnabled: boolean;
  tieredCacheEnabled: boolean;
  brotliCompression: boolean;
  earlyHintsEnabled: boolean;
  kvCmsTtlSeconds: number;
  kvLiveTtlSeconds: number;
  r2ImmutableCacheMaxAge: number;
  dualWriteOnMutation: boolean;
  wafStrictTls: boolean;
}

export interface CloudflareEdgeRoutingConfig {
  videoTransportMode: ClassroomVideoTransportMode;
  mediaStorageTarget: MediaStorageTarget;
  dbSyncTarget: DatabaseSyncTarget;
  r2BucketName: string;
  r2PublicBaseUrl: string;
  d1DatabaseName: string;
  kvNamespaceName: string;
  kvCacheEnabled: boolean;
  edgeOptimization: CloudflareEdgeOptimizationConfig;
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

const DEFAULT_EDGE_OPTIMIZATION: CloudflareEdgeOptimizationConfig = {
  smartPlacement: true,
  regionHint: 'apac',
  http3QuicEnabled: true,
  tieredCacheEnabled: true,
  brotliCompression: true,
  earlyHintsEnabled: true,
  kvCmsTtlSeconds: Math.max(
    30,
    Math.min(86400, Number(process.env.CLOUDFLARE_EDGE_CACHE_TTL) || 300)
  ),
  kvLiveTtlSeconds: 60,
  r2ImmutableCacheMaxAge: 31536000,
  dualWriteOnMutation: true,
  wafStrictTls: true,
};

const DEFAULT_ROUTING_CONFIG: CloudflareEdgeRoutingConfig = {
  videoTransportMode: 'google_meet_addon',
  mediaStorageTarget: 'cloudflare_r2',
  dbSyncTarget: 'cloudflare_d1',
  r2BucketName: process.env.CLOUDFLARE_R2_BUCKET || 'toan-hoc-khai-sang-85f075-0262645-r2',
  r2PublicBaseUrl: process.env.CLOUDFLARE_R2_PUBLIC_BASE_URL || 'https://media.toankhaisang.app',
  d1DatabaseName: 'toan-hoc-khai-sang-85f075-0262645-db',
  kvNamespaceName: process.env.CLOUDFLARE_KV_NAMESPACE_NAME || 'toan-hoc-khai-sang-85f075-0262645-kv',
  kvCacheEnabled: true,
  edgeOptimization: { ...DEFAULT_EDGE_OPTIMIZATION },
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

function isSafeCloudflareResourceId(val: string): boolean {
  return /^[a-fA-F0-9_-]{8,64}$/.test(val.trim());
}

export function loadCloudflareRoutingConfig(): CloudflareEdgeRoutingConfig {
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
      return {
        ...DEFAULT_ROUTING_CONFIG,
        ...parsed,
        edgeOptimization: {
          ...DEFAULT_EDGE_OPTIMIZATION,
          ...(parsed?.edgeOptimization || {}),
        },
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
  return {
    ...DEFAULT_ROUTING_CONFIG,
    edgeOptimization: { ...DEFAULT_EDGE_OPTIMIZATION },
  };
}

export function saveCloudflareRoutingConfig(
  patch: Partial<CloudflareEdgeRoutingConfig>
): CloudflareEdgeRoutingConfig {
  const current = loadCloudflareRoutingConfig();
  const next: CloudflareEdgeRoutingConfig = {
    ...current,
    ...patch,
    edgeOptimization: {
      ...current.edgeOptimization,
      ...(patch.edgeOptimization || {}),
    },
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
  const kvReady = accountIdSet && apiTokenSet && has('CLOUDFLARE_KV_NAMESPACE_ID');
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
    kvCacheReady: kvReady,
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
      kvStorageGb: 1,
      kvReadsPerDay: 100_000,
      kvWritesPerDay: 1_000,
      googleMeetVideoCostVnd: 0,
    },
  };
}

// =============================================================================
// RUNTIME MEMORY SNAPSHOT PROVIDER (CMS, RECORDINGS, PLATFORM GOVERNANCE)
// =============================================================================
export interface RuntimeSnapshotEntry {
  key: string;
  domainTier: 'cms' | 'erp' | 'classroom' | 'academy' | 'governance' | 'infra';
  category: string;
  isPublicKvSafe: boolean;
  kvTtlSeconds: number;
  getPayload: () => unknown;
}

let runtimeSnapshotEntries: RuntimeSnapshotEntry[] = [];

export function registerCloudflareRuntimeSnapshots(entries: RuntimeSnapshotEntry[]): void {
  runtimeSnapshotEntries = entries;
}

// =============================================================================
// REALTIME TURN / SFU / STREAM LIVE CLIENTS
// =============================================================================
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
    note: 'Đang dùng Cloudflare Anycast Edge STUN miễn phí (PoP Hà Nội/TP.HCM). Thêm CLOUDFLARE_TURN_TOKEN_ID & CLOUDFLARE_TURN_API_TOKEN vào Secrets để kích hoạt TURN Relay 1TB miễn phí.',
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
  if (!isSafeCloudflareSfuSessionId(sessionId)) {
    return {
      ok: false,
      status: 400,
      data: {
        error: 'Mã phiên Cloudflare SFU không hợp lệ.',
      },
    };
  }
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
      signal: AbortSignal.timeout(10_000),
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

  if (!accountId || !apiToken || !isSafeCloudflareResourceId(accountId)) {
    return {
      ok: false,
      configured: false,
      error:
        'Chưa cấu hình CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN hợp lệ trong biến môi trường server.',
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
// AWS SIGV4 PRESIGNER & SERVER-SIDE UPLOADER FOR CLOUDFLARE R2 (ZERO DEPS)
// =============================================================================
function hmacSha256(key: Buffer | string, data: string): Buffer {
  return crypto.createHmac('sha256', key).update(data, 'utf8').digest();
}

function sha256Hex(data: Buffer | string): string {
  return crypto.createHash('sha256').update(data).digest('hex');
}

function buildR2SignedRequestHeaders(params: {
  method: 'PUT' | 'GET' | 'HEAD';
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
  objectKey?: string;
  queryParams?: Record<string, string>;
  payloadBuffer?: Buffer;
  contentType?: string;
  cacheControl?: string;
}): { url: string; headers: Record<string, string> } {
  const host = `${params.accountId}.r2.cloudflarestorage.com`;
  const region = 'auto';
  const service = 's3';
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
  const payloadHash = sha256Hex(params.payloadBuffer || Buffer.alloc(0));

  const encodedBucket = encodeURIComponent(params.bucket);
  const canonicalUri = params.objectKey
    ? `/${encodedBucket}/${params.objectKey
        .split('/')
        .map((seg) => encodeURIComponent(seg))
        .join('/')}`
    : `/${encodedBucket}`;

  const qParams = params.queryParams || {};
  const canonicalQueryString = Object.keys(qParams)
    .sort()
    .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(qParams[k])}`)
    .join('&');

  const headerMap: Record<string, string> = {
    host,
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
  };
  if (params.contentType) {
    headerMap['content-type'] = params.contentType;
  }
  if (params.cacheControl) {
    headerMap['cache-control'] = params.cacheControl;
  }

  const sortedHeaderKeys = Object.keys(headerMap).sort();
  const canonicalHeaders = sortedHeaderKeys.map((k) => `${k}:${headerMap[k]}\n`).join('');
  const signedHeaders = sortedHeaderKeys.join(';');

  const canonicalRequest = [
    params.method,
    canonicalUri,
    canonicalQueryString,
    canonicalHeaders,
    signedHeaders,
    payloadHash,
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest),
  ].join('\n');

  const kDate = hmacSha256(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, service);
  const kSigning = hmacSha256(kService, 'aws4_request');
  const signature = hmacSha256(kSigning, stringToSign).toString('hex');

  const authorization = `AWS4-HMAC-SHA256 Credential=${params.accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const url = `https://${host}${canonicalUri}${canonicalQueryString ? `?${canonicalQueryString}` : ''}`;

  const outHeaders: Record<string, string> = {
    Authorization: authorization,
    'x-amz-date': amzDate,
    'x-amz-content-sha256': payloadHash,
  };
  if (params.contentType) outHeaders['Content-Type'] = params.contentType;
  if (params.cacheControl) outHeaders['Cache-Control'] = params.cacheControl;

  return { url, headers: outHeaders };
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
  const bucket = (process.env.CLOUDFLARE_R2_BUCKET || routing.r2BucketName || 'toan-hoc-khai-sang-85f075-0262645-r2').trim();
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

  if (!accountId || !accessKeyId || !secretAccessKey || !isSafeCloudflareResourceId(accountId)) {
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

export async function uploadBufferToCloudflareR2(params: {
  objectKey: string;
  body: Buffer | string;
  contentType: string;
  cacheControl?: string;
}): Promise<{
  ok: boolean;
  configured: boolean;
  objectKey: string;
  publicUrl?: string;
  sizeBytes: number;
  sha256?: string;
  error?: string;
}> {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const accessKeyId = (process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || '').trim();
  const routing = loadCloudflareRoutingConfig();
  const bucket = (process.env.CLOUDFLARE_R2_BUCKET || routing.r2BucketName || 'toan-hoc-khai-sang-85f075-0262645-r2').trim();

  const keyCheck = sanitizeR2ObjectKey(params.objectKey);
  if (!keyCheck.ok) {
    securityMetrics.r2PathTraversalBlocks += 1;
    return {
      ok: false,
      configured: Boolean(accountId && accessKeyId && secretAccessKey),
      objectKey: '',
      sizeBytes: 0,
      error: keyCheck.error || 'Đường dẫn tệp R2 không hợp lệ.',
    };
  }

  const buf = Buffer.isBuffer(params.body) ? params.body : Buffer.from(params.body, 'utf8');
  if (!accountId || !accessKeyId || !secretAccessKey || !isSafeCloudflareResourceId(accountId)) {
    return {
      ok: false,
      configured: false,
      objectKey: keyCheck.safeKey,
      sizeBytes: buf.byteLength,
      error:
        'Chưa cấu hình CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_R2_ACCESS_KEY_ID và CLOUDFLARE_R2_SECRET_ACCESS_KEY trong Secrets.',
    };
  }

  const { url, headers } = buildR2SignedRequestHeaders({
    method: 'PUT',
    accountId,
    accessKeyId,
    secretAccessKey,
    bucket,
    objectKey: keyCheck.safeKey,
    payloadBuffer: buf,
    contentType: params.contentType,
    cacheControl: params.cacheControl,
  });

  try {
    const resp = await fetch(url, {
      method: 'PUT',
      headers,
      body: new Uint8Array(buf),
    });
    if (!resp.ok) {
      const errText = await resp.text().catch(() => '');
      return {
        ok: false,
        configured: true,
        objectKey: keyCheck.safeKey,
        sizeBytes: buf.byteLength,
        error: `Cloudflare R2 PUT HTTP ${resp.status}${errText ? `: ${errText.slice(0, 140)}` : ''}`,
      };
    }
    const publicBase = (
      process.env.CLOUDFLARE_R2_PUBLIC_BASE_URL ||
      routing.r2PublicBaseUrl ||
      `https://pub-${accountId}.r2.dev`
    ).replace(/\/+$/, '');

    return {
      ok: true,
      configured: true,
      objectKey: keyCheck.safeKey,
      publicUrl: `${publicBase}/${keyCheck.safeKey}`,
      sizeBytes: buf.byteLength,
      sha256: sha256Hex(buf),
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      objectKey: keyCheck.safeKey,
      sizeBytes: buf.byteLength,
      error: err instanceof Error ? err.message : 'Lỗi kết nối Cloudflare R2.',
    };
  }
}

export async function testCloudflareR2Connection(): Promise<{
  ok: boolean;
  configured: boolean;
  bucket: string;
  latencyMs: number;
  message: string;
}> {
  const started = Date.now();
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const accessKeyId = (process.env.CLOUDFLARE_R2_ACCESS_KEY_ID || '').trim();
  const secretAccessKey = (process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || '').trim();
  const routing = loadCloudflareRoutingConfig();
  const bucket = (process.env.CLOUDFLARE_R2_BUCKET || routing.r2BucketName || 'toan-hoc-khai-sang-85f075-0262645-r2').trim();

  if (!accountId || !accessKeyId || !secretAccessKey || !isSafeCloudflareResourceId(accountId)) {
    return {
      ok: false,
      configured: false,
      bucket,
      latencyMs: Date.now() - started,
      message:
        'Chưa cấu hình CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_R2_ACCESS_KEY_ID và CLOUDFLARE_R2_SECRET_ACCESS_KEY trên server.',
    };
  }

  try {
    const { url, headers } = buildR2SignedRequestHeaders({
      method: 'GET',
      accountId,
      accessKeyId,
      secretAccessKey,
      bucket,
      queryParams: { 'list-type': '2', 'max-keys': '5' },
    });
    const resp = await fetch(url, { method: 'GET', headers });
    const latencyMs = Date.now() - started;
    if (!resp.ok) {
      return {
        ok: false,
        configured: true,
        bucket,
        latencyMs,
        message: `Kết nối bucket R2 "${bucket}" trả về HTTP ${resp.status}. Kiểm tra quyền R2 API Token và tên bucket.`,
      };
    }
    return {
      ok: true,
      configured: true,
      bucket,
      latencyMs,
      message: `Kết nối Cloudflare R2 bucket "${bucket}" thành công (${latencyMs} ms · 0đ phí Egress).`,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      bucket,
      latencyMs: Date.now() - started,
      message: err instanceof Error ? err.message : 'Không thể kết nối tới Cloudflare R2.',
    };
  }
}

// =============================================================================
// LIVE CLOUDFLARE D1 REST API CLIENT (STRICTLY PARAMETERIZED SQL QUERIES)
// =============================================================================
export async function executeCloudflareD1Query(
  sql: string,
  params: Array<string | number | null> = []
): Promise<{
  ok: boolean;
  configured: boolean;
  results?: unknown[];
  meta?: Record<string, unknown>;
  error?: string;
}> {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const databaseId = (process.env.CLOUDFLARE_D1_DATABASE_ID || '').trim();

  if (
    !accountId ||
    !apiToken ||
    !databaseId ||
    !isSafeCloudflareResourceId(accountId) ||
    !isSafeCloudflareResourceId(databaseId)
  ) {
    return {
      ok: false,
      configured: false,
      error:
        'Chưa cấu hình CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN và CLOUDFLARE_D1_DATABASE_ID trên server.',
    };
  }

  try {
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/d1/database/${encodeURIComponent(databaseId)}/query`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ sql, params }),
    });
    const json = (await resp.json().catch(() => ({}))) as {
      success?: boolean;
      result?: Array<{ results?: unknown[]; meta?: Record<string, unknown> }>;
      errors?: Array<{ message?: string }>;
    };
    if (!resp.ok || !json.success) {
      return {
        ok: false,
        configured: true,
        error: json.errors?.[0]?.message || `Cloudflare D1 HTTP ${resp.status}`,
      };
    }
    return {
      ok: true,
      configured: true,
      results: json.result?.[0]?.results || [],
      meta: json.result?.[0]?.meta || {},
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      error: err instanceof Error ? err.message : 'Lỗi kết nối Cloudflare D1 REST API.',
    };
  }
}

export async function testCloudflareD1Connection(): Promise<{
  ok: boolean;
  configured: boolean;
  latencyMs: number;
  message: string;
}> {
  const started = Date.now();
  const res = await executeCloudflareD1Query('SELECT 1 AS ping, datetime("now") AS server_utc;', []);
  const latencyMs = Date.now() - started;
  if (!res.configured) {
    return { ok: false, configured: false, latencyMs, message: res.error || 'Chưa cấu hình D1.' };
  }
  if (!res.ok) {
    return {
      ok: false,
      configured: true,
      latencyMs,
      message: res.error || 'Không thể truy vấn Cloudflare D1.',
    };
  }
  return {
    ok: true,
    configured: true,
    latencyMs,
    message: `Kết nối Cloudflare D1 Edge SQLite thành công (${latencyMs} ms · APAC Optimized).`,
  };
}

// =============================================================================
// LIVE CLOUDFLARE WORKERS KV (RV) REST API CLIENT (EDGE HOT-CACHE)
// =============================================================================
export interface KvBulkEntry {
  key: string;
  value: string;
  expiration_ttl: number;
  metadata?: Record<string, string | number | boolean>;
}

export async function testCloudflareKvConnection(): Promise<{
  ok: boolean;
  configured: boolean;
  latencyMs: number;
  keyCountSample?: number;
  message: string;
}> {
  const started = Date.now();
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const namespaceId = (process.env.CLOUDFLARE_KV_NAMESPACE_ID || '').trim();

  if (
    !accountId ||
    !apiToken ||
    !namespaceId ||
    !isSafeCloudflareResourceId(accountId) ||
    !isSafeCloudflareResourceId(namespaceId)
  ) {
    return {
      ok: false,
      configured: false,
      latencyMs: Date.now() - started,
      message:
        'Chưa cấu hình CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN và CLOUDFLARE_KV_NAMESPACE_ID trên server.',
    };
  }

  try {
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/storage/kv/namespaces/${encodeURIComponent(namespaceId)}/keys?limit=10`;
    const resp = await fetch(endpoint, {
      method: 'GET',
      headers: { Authorization: `Bearer ${apiToken}` },
    });
    const json = (await resp.json().catch(() => ({}))) as {
      success?: boolean;
      result?: unknown[];
      errors?: Array<{ message?: string }>;
    };
    const latencyMs = Date.now() - started;
    if (!resp.ok || !json.success) {
      return {
        ok: false,
        configured: true,
        latencyMs,
        message: json.errors?.[0]?.message || `Cloudflare KV HTTP ${resp.status}`,
      };
    }
    const sampleCount = Array.isArray(json.result) ? json.result.length : 0;
    return {
      ok: true,
      configured: true,
      latencyMs,
      keyCountSample: sampleCount,
      message: `Kết nối Cloudflare KV Hot-Cache thành công (${latencyMs} ms · ${sampleCount}+ khóa đang hoạt động tại Edge PoP).`,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      latencyMs: Date.now() - started,
      message: err instanceof Error ? err.message : 'Lỗi kết nối Cloudflare KV.',
    };
  }
}

export async function writeBulkToCloudflareKv(entries: KvBulkEntry[]): Promise<{
  ok: boolean;
  configured: boolean;
  keysWritten: number;
  totalBytes: number;
  error?: string;
}> {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || '').trim();
  const namespaceId = (process.env.CLOUDFLARE_KV_NAMESPACE_ID || '').trim();
  const totalBytes = entries.reduce((sum, item) => sum + Buffer.byteLength(item.value, 'utf8'), 0);

  if (
    !accountId ||
    !apiToken ||
    !namespaceId ||
    !isSafeCloudflareResourceId(accountId) ||
    !isSafeCloudflareResourceId(namespaceId)
  ) {
    return {
      ok: false,
      configured: false,
      keysWritten: 0,
      totalBytes,
      error:
        'Chưa cấu hình CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN và CLOUDFLARE_KV_NAMESPACE_ID trên server.',
    };
  }

  try {
    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/storage/kv/namespaces/${encodeURIComponent(namespaceId)}/bulk`;
    const resp = await fetch(endpoint, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(entries),
    });
    const json = (await resp.json().catch(() => ({}))) as {
      success?: boolean;
      errors?: Array<{ message?: string }>;
    };
    if (!resp.ok || !json.success) {
      return {
        ok: false,
        configured: true,
        keysWritten: 0,
        totalBytes,
        error: json.errors?.[0]?.message || `Cloudflare KV Bulk HTTP ${resp.status}`,
      };
    }
    return {
      ok: true,
      configured: true,
      keysWritten: entries.length,
      totalBytes,
    };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      keysWritten: 0,
      totalBytes,
      error: err instanceof Error ? err.message : 'Lỗi đẩy dữ liệu lên Cloudflare KV.',
    };
  }
}

// =============================================================================
// COMPLETE DATA INVENTORY (ALL 17 ACTIVE LOCAL STORES + RUNTIME SNAPSHOTS)
// =============================================================================
interface LocalStoreSpec {
  key: string;
  file: string;
  domainTier: 'cms' | 'erp' | 'classroom' | 'academy' | 'governance' | 'infra';
  category: string;
  isPublicKvSafe: boolean;
  kvTtlSeconds: number;
}

const LOCAL_DATA_FILES: LocalStoreSpec[] = [
  {
    key: 'erp_pos_state',
    file: '.tks-erp-pos-state.json',
    domainTier: 'erp',
    category: 'ERP Hợp nhất · POS · Đơn hàng · Sổ quỹ · Kế toán · Affiliate',
    isPublicKvSafe: false, // Contains buyer PII -> D1 & Private R2 backup only
    kvTtlSeconds: 0,
  },
  {
    key: 'live_suite_state',
    file: '.tks-live-suite.json',
    domainTier: 'classroom',
    category: '5-in-1 Live Suite · WHIP · AI Clips · Zalo Digest · Meet Exam',
    isPublicKvSafe: false, // Contains lead phones -> D1 & Private R2; sanitized session cached in KV
    kvTtlSeconds: 0,
  },
  {
    key: 'moet_exam_templates',
    file: '.tks-moet-templates.json',
    domainTier: 'academy',
    category: 'Bộ đề chuẩn Bộ GD&ĐT & Ma trận Đánh giá',
    isPublicKvSafe: true,
    kvTtlSeconds: 3600,
  },
  {
    key: 'online_assignments',
    file: '.tks-online-assignments.json',
    domainTier: 'academy',
    category: 'Đề thi & Bài tập Trực tuyến Giao Lớp',
    isPublicKvSafe: false,
    kvTtlSeconds: 0,
  },
  {
    key: 'online_submissions',
    file: '.tks-online-submissions.json',
    domainTier: 'academy',
    category: 'Bài nộp & Kết quả Chấm điểm Học sinh',
    isPublicKvSafe: false,
    kvTtlSeconds: 0,
  },
  {
    key: 'calc_store_skus',
    file: '.tks-calc-store-skus.json',
    domainTier: 'erp',
    category: 'Danh mục Máy tính Khoa học chuẩn Bộ GD&ĐT',
    isPublicKvSafe: true,
    kvTtlSeconds: 600,
  },
  {
    key: 'calc_store_orders',
    file: '.tks-calc-store-orders.json',
    domainTier: 'erp',
    category: 'Đơn đặt mua Máy tính Cầm tay',
    isPublicKvSafe: false,
    kvTtlSeconds: 0,
  },
  {
    key: 'calc_vouchers',
    file: '.tks-calc-vouchers.json',
    domainTier: 'erp',
    category: 'Mã ưu đãi & Khuyến mãi Cửa hàng',
    isPublicKvSafe: true,
    kvTtlSeconds: 300,
  },
  {
    key: 'calc_affiliates',
    file: '.tks-calc-affiliates.json',
    domainTier: 'erp',
    category: 'Cộng tác viên & Hoa hồng Thiết bị',
    isPublicKvSafe: false,
    kvTtlSeconds: 0,
  },
  {
    key: 'ai_agent_plans',
    file: '.tks-ai-agent-plans.json',
    domainTier: 'erp',
    category: 'Gói AI Agent Trợ giảng Giáo viên',
    isPublicKvSafe: true,
    kvTtlSeconds: 600,
  },
  {
    key: 'ai_agent_licenses',
    file: '.tks-ai-agent-licenses.json',
    domainTier: 'erp',
    category: 'Bản quyền & Hạn mức AI Agent đã cấp',
    isPublicKvSafe: false,
    kvTtlSeconds: 0,
  },
  {
    key: 'upgrade_proposals',
    file: '.tks-upgrade-proposals.json',
    domainTier: 'governance',
    category: 'Đề xuất Nâng cấp & Góp ý AI .md',
    isPublicKvSafe: false,
    kvTtlSeconds: 0,
  },
  {
    key: 'principal_observations',
    file: '.tks-principal-observations.json',
    domainTier: 'classroom',
    category: 'Hồ sơ Dự giờ & Đánh giá Chuyên môn Hiệu trưởng',
    isPublicKvSafe: false,
    kvTtlSeconds: 0,
  },
  {
    key: 'teacher_layouts',
    file: '.tks-teacher-layouts.json',
    domainTier: 'classroom',
    category: 'Bố cục Workspace & Bảng vẽ Giáo viên',
    isPublicKvSafe: false,
    kvTtlSeconds: 0,
  },
  {
    key: 'parent_notifications',
    file: '.tks-parent-notifications.json',
    domainTier: 'academy',
    category: 'Cấu hình Nhận báo cáo Zalo/Email Phụ huynh',
    isPublicKvSafe: false,
    kvTtlSeconds: 0,
  },
  {
    key: 'referral_attributions',
    file: '.tks-referrals.json',
    domainTier: 'erp',
    category: 'Ghi nhận Lượt giới thiệu & QR Phiếu học tập',
    isPublicKvSafe: false,
    kvTtlSeconds: 0,
  },
  {
    key: 'cloudflare_edge_routing',
    file: '.tks-cloudflare-edge.json',
    domainTier: 'infra',
    category: 'Cấu hình Định tuyến & Tối ưu Hạ tầng Cloudflare Edge',
    isPublicKvSafe: true,
    kvTtlSeconds: 300,
  },
];

interface ResolvedDataset {
  key: string;
  file: string;
  domainTier: 'cms' | 'erp' | 'classroom' | 'academy' | 'governance' | 'infra';
  category: string;
  isPublicKvSafe: boolean;
  kvTtlSeconds: number;
  exists: boolean;
  sizeBytes: number;
  recordCount: number;
  sha256: string;
  sampleAssets: string[];
  compactJson: string;
}

function countRecordsInPayload(parsed: unknown): number {
  if (Array.isArray(parsed)) return parsed.length;
  if (parsed && typeof parsed === 'object') {
    const arrays = Object.values(parsed as Record<string, unknown>).filter((v) =>
      Array.isArray(v)
    ) as unknown[][];
    if (arrays.length > 0) {
      return arrays.reduce((sum, arr) => sum + arr.length, 0);
    }
    return Object.keys(parsed as Record<string, unknown>).length;
  }
  return parsed ? 1 : 0;
}

function collectAllDatasets(): ResolvedDataset[] {
  const cwd = process.cwd();
  const cfg = loadCloudflareRoutingConfig();
  const results: ResolvedDataset[] = [];

  // 1. Runtime in-memory snapshots (CMS, Recordings Archive, Platform Governance)
  for (const entry of runtimeSnapshotEntries) {
    try {
      const payload = entry.getPayload();
      const compactJson = JSON.stringify(payload);
      const sizeBytes = Buffer.byteLength(compactJson, 'utf8');
      const matches = compactJson.match(
        /https?:\/\/[^"\s\\]+(\.mp4|\.pdf|\.png|\.jpg|\.jpeg|\.webp|youtu\.be|youtube\.com)[^"\s\\]*/gi
      );
      results.push({
        key: entry.key,
        file: '(runtime memory)',
        domainTier: entry.domainTier,
        category: entry.category,
        isPublicKvSafe: entry.isPublicKvSafe,
        kvTtlSeconds:
          entry.key === 'cms_site' ? cfg.edgeOptimization.kvCmsTtlSeconds : entry.kvTtlSeconds,
        exists: true,
        sizeBytes,
        recordCount: countRecordsInPayload(payload),
        sha256: sha256Hex(compactJson),
        sampleAssets: matches ? Array.from(new Set(matches)).slice(0, 8) : [],
        compactJson,
      });
    } catch {
      // Skip unreadable runtime snapshot
    }
  }

  // 2. All 17 active disk JSON stores
  for (const item of LOCAL_DATA_FILES) {
    const fullPath = path.resolve(cwd, item.file);
    let exists = false;
    let sizeBytes = 0;
    let recordCount = 0;
    let sampleAssets: string[] = [];
    let compactJson = '';
    let hash = '';

    try {
      if (fs.existsSync(fullPath)) {
        exists = true;
        const raw = fs.readFileSync(fullPath, 'utf8');
        const parsed = JSON.parse(raw);
        compactJson = JSON.stringify(parsed);
        sizeBytes = Buffer.byteLength(compactJson, 'utf8');
        recordCount = countRecordsInPayload(parsed);
        hash = sha256Hex(compactJson);
        const matches = raw.match(
          /https?:\/\/[^"\s\\]+(\.mp4|\.pdf|\.png|\.jpg|\.jpeg|\.webp|youtu\.be|youtube\.com)[^"\s\\]*/gi
        );
        if (matches) {
          sampleAssets = Array.from(new Set(matches)).slice(0, 8);
        }
      }
    } catch {
      // Ignore parse error
    }

    results.push({
      key: item.key,
      file: item.file,
      domainTier: item.domainTier,
      category: item.category,
      isPublicKvSafe: item.isPublicKvSafe,
      kvTtlSeconds: item.kvTtlSeconds,
      exists,
      sizeBytes,
      recordCount,
      sha256: hash,
      sampleAssets,
      compactJson,
    });
  }

  return results;
}

export function buildCloudflareMigrationInventory() {
  const resolved = collectAllDatasets();
  const active = resolved.filter((d) => d.exists);
  const totalBytes = active.reduce((acc, d) => acc + d.sizeBytes, 0);
  const totalRecords = active.reduce((acc, d) => acc + d.recordCount, 0);
  const totalR2Assets = active.reduce((acc, d) => acc + d.sampleAssets.length, 0);
  const kvKeysPlanned = active.filter((d) => d.isPublicKvSafe).length + 1; // +1 for sanitized live session metadata

  return {
    generatedAt: new Date().toISOString(),
    totalDatasets: active.length,
    totalRecords,
    totalBytes,
    estimatedD1UsagePct: Number(((totalBytes / (5 * 1024 * 1024 * 1024)) * 100).toFixed(4)),
    estimatedKvKeysPlanned: kvKeysPlanned,
    estimatedKvDailyWritePct: Number(((kvKeysPlanned / 1000) * 100).toFixed(2)),
    estimatedR2UsagePct: Number(((totalBytes / (10 * 1024 * 1024 * 1024)) * 100).toFixed(4)),
    totalR2AssetsDetected: totalR2Assets,
    datasets: resolved.map((d) => ({
      key: d.key,
      file: d.file,
      domainTier: d.domainTier,
      category: d.category,
      exists: d.exists,
      isPublicKvSafe: d.isPublicKvSafe,
      kvTtlSeconds: d.kvTtlSeconds,
      sizeBytes: d.sizeBytes,
      recordCount: d.recordCount,
      sampleAssets: d.sampleAssets,
    })),
  };
}

export function buildCloudflareKvBulkPayload(): KvBulkEntry[] {
  const cfg = loadCloudflareRoutingConfig();
  const resolved = collectAllDatasets().filter((d) => d.exists);
  const entries: KvBulkEntry[] = [];

  for (const ds of resolved) {
    if (!ds.isPublicKvSafe) continue;
    entries.push({
      key: `tks:edge:${ds.key}`,
      value: ds.compactJson,
      expiration_ttl: Math.max(60, ds.kvTtlSeconds || cfg.edgeOptimization.kvCmsTtlSeconds),
      metadata: {
        domainTier: ds.domainTier,
        recordCount: ds.recordCount,
        sha256: ds.sha256.slice(0, 16),
      },
    });
  }

  // Also cache non-PII live session public metadata in KV with short TTL (60s)
  const liveDs = resolved.find((d) => d.key === 'live_suite_state');
  if (liveDs) {
    try {
      const parsed = JSON.parse(liveDs.compactJson) as { activeSession?: Record<string, unknown> };
      if (parsed.activeSession) {
        entries.push({
          key: 'tks:edge:live_active_session',
          value: JSON.stringify(parsed.activeSession),
          expiration_ttl: Math.max(60, cfg.edgeOptimization.kvLiveTtlSeconds),
          metadata: {
            domainTier: 'classroom',
            publicSafe: true,
          },
        });
      }
    } catch {
      // Skip if malformed
    }
  }

  return entries;
}

function sqlEscape(val: string): string {
  return val.replace(/'/g, "''");
}

export function buildCloudflareD1MigrationSql(): string {
  const cfg = loadCloudflareRoutingConfig();
  const resolved = collectAllDatasets().filter((d) => d.exists);
  const nowIso = new Date().toISOString();

  const lines: string[] = [
    '-- ============================================================================',
    '-- TOAN HOC KHAI SANG — CLOUDFLARE D1 EDGE SQLITE FULL MIGRATION BUNDLE',
    `-- Generated: ${nowIso}`,
    `-- Target DB: ${cfg.d1DatabaseName} (Jurisdiction: ${cfg.edgeOptimization.regionHint.toUpperCase()})`,
    '-- Apply command:',
    `--   npx wrangler d1 execute ${cfg.d1DatabaseName} --remote --file=tks-d1-migration.sql`,
    '-- ============================================================================',
    '',
    'CREATE TABLE IF NOT EXISTS tks_d1_collections (',
    '  collection_key TEXT PRIMARY KEY,',
    '  domain_tier TEXT NOT NULL,',
    '  category TEXT NOT NULL,',
    '  payload_json TEXT NOT NULL,',
    '  record_count INTEGER NOT NULL DEFAULT 0,',
    '  size_bytes INTEGER NOT NULL DEFAULT 0,',
    '  sha256_hash TEXT NOT NULL,',
    '  is_public_kv_safe INTEGER NOT NULL DEFAULT 0,',
    '  updated_at TEXT NOT NULL',
    ');',
    '',
    'CREATE INDEX IF NOT EXISTS idx_tks_d1_collections_tier ON tks_d1_collections (domain_tier, updated_at DESC);',
    '',
    'CREATE TABLE IF NOT EXISTS tks_kv_cache_index (',
    '  kv_key TEXT PRIMARY KEY,',
    '  namespace_name TEXT NOT NULL,',
    '  source_collection TEXT NOT NULL,',
    '  ttl_seconds INTEGER NOT NULL DEFAULT 300,',
    '  is_public_safe INTEGER NOT NULL DEFAULT 1,',
    '  size_bytes INTEGER NOT NULL DEFAULT 0,',
    '  last_warmed_at TEXT NOT NULL',
    ');',
    '',
    'CREATE TABLE IF NOT EXISTS tks_r2_media_objects (',
    '  object_key TEXT PRIMARY KEY,',
    '  bucket_name TEXT NOT NULL,',
    '  source_collection TEXT NOT NULL,',
    '  content_type TEXT NOT NULL DEFAULT \'application/octet-stream\',',
    '  size_bytes INTEGER NOT NULL DEFAULT 0,',
    '  cache_control TEXT NOT NULL DEFAULT \'public, max-age=31536000, immutable\',',
    '  public_url TEXT NOT NULL,',
    '  storage_tier TEXT NOT NULL DEFAULT \'cloudflare_r2\',',
    '  sha256_hash TEXT NOT NULL DEFAULT \'\',',
    '  created_at TEXT NOT NULL',
    ');',
    '',
    'CREATE TABLE IF NOT EXISTS tks_migration_runs (',
    '  run_id TEXT PRIMARY KEY,',
    '  actor_email TEXT NOT NULL,',
    '  mode TEXT NOT NULL,',
    '  targets_json TEXT NOT NULL,',
    '  d1_rows_synced INTEGER NOT NULL DEFAULT 0,',
    '  kv_keys_synced INTEGER NOT NULL DEFAULT 0,',
    '  r2_objects_synced INTEGER NOT NULL DEFAULT 0,',
    '  total_bytes INTEGER NOT NULL DEFAULT 0,',
    '  duration_ms INTEGER NOT NULL DEFAULT 0,',
    '  status TEXT NOT NULL,',
    '  created_at TEXT NOT NULL',
    ');',
    '',
  ];

  for (const ds of resolved) {
    lines.push(
      `INSERT OR REPLACE INTO tks_d1_collections (collection_key, domain_tier, category, payload_json, record_count, size_bytes, sha256_hash, is_public_kv_safe, updated_at) VALUES ('${sqlEscape(ds.key)}', '${sqlEscape(ds.domainTier)}', '${sqlEscape(ds.category)}', '${sqlEscape(ds.compactJson)}', ${ds.recordCount}, ${ds.sizeBytes}, '${sqlEscape(ds.sha256)}', ${ds.isPublicKvSafe ? 1 : 0}, '${nowIso}');`
    );
  }

  return lines.join('\n') + '\n';
}

export function buildCloudflareR2CorsPolicy() {
  const appOrigin = (process.env.APP_URL || 'https://toankhaisang.app').replace(/\/+$/, '');
  const origins = Array.from(
    new Set([appOrigin, 'https://toankhaisang.app', 'https://www.toankhaisang.app', 'http://localhost:3000'])
  );
  return [
    {
      AllowedOrigins: origins,
      AllowedMethods: ['GET', 'HEAD', 'PUT'],
      AllowedHeaders: [
        'Content-Type',
        'Content-Length',
        'Cache-Control',
        'ETag',
        'x-amz-date',
        'x-amz-content-sha256',
        'Authorization',
      ],
      ExposeHeaders: ['ETag', 'Content-Length', 'Content-Type'],
      MaxAgeSeconds: 86400,
    },
  ];
}

export function buildWranglerToml(): string {
  const cfg = loadCloudflareRoutingConfig();
  const d1Id = (process.env.CLOUDFLARE_D1_DATABASE_ID || '98cb2607-65f3-4d60-9c0c-94f51e01b976').trim();
  const kvId = (process.env.CLOUDFLARE_KV_NAMESPACE_ID || 'ec7c9c317f9a404cbeaf2085fa3cfabf').trim();
  const bucket = (process.env.CLOUDFLARE_R2_BUCKET || cfg.r2BucketName || 'toan-hoc-khai-sang-85f075-0262645-r2').trim();
  const regionFlag = cfg.edgeOptimization.regionHint === 'apac' ? ' --location=apac' : '';
  return [
    '# ============================================================================',
    '# TOAN HOC KHAI SANG — CLOUDFLARE WORKERS + D1 + KV + R2 OPTIMAL EDGE CONFIG',
    '# Provision Free Tier (run once):',
    `#   1. npx wrangler d1 create ${cfg.d1DatabaseName}${regionFlag}`,
    `#   2. npx wrangler kv namespace create TKS_KV`,
    `#   3. npx wrangler r2 bucket create ${bucket}${regionFlag}`,
    `#   4. npx wrangler r2 bucket cors set ${bucket} --file=cloudflare/r2-cors-policy.json`,
    `#   5. npx wrangler d1 execute ${cfg.d1DatabaseName} --remote --file=tks-d1-migration.sql`,
    `#   6. npx wrangler kv bulk put --binding=TKS_KV tks-kv-bulk.json`,
    '# ============================================================================',
    'name = "toankhaisang-edge"',
    'compatibility_date = "2026-01-01"',
    'compatibility_flags = ["nodejs_compat"]',
    '',
    ...(cfg.edgeOptimization.smartPlacement
      ? ['# Smart Placement runs edge compute close to APAC D1 for <25ms VN latency', '[placement]', 'mode = "smart"', '']
      : []),
    '[observability]',
    'enabled = true',
    '',
    '[vars]',
    `APP_URL = "${process.env.APP_URL || 'https://toankhaisang.app'}"`,
    `CLOUDFLARE_D1_JURISDICTION = "${cfg.edgeOptimization.regionHint}"`,
    `CLOUDFLARE_KV_NAMESPACE_NAME = "${cfg.kvNamespaceName}"`,
    `CLOUDFLARE_R2_BUCKET = "${bucket}"`,
    `CLOUDFLARE_R2_PUBLIC_BASE_URL = "${cfg.r2PublicBaseUrl}"`,
    `CLOUDFLARE_EDGE_CACHE_TTL = "${cfg.edgeOptimization.kvCmsTtlSeconds}"`,
    '',
    '[[d1_databases]]',
    'binding = "TKS_DB"',
    `database_name = "${cfg.d1DatabaseName}"`,
    `database_id = "${d1Id}"`,
    'migrations_dir = "cloudflare"',
    '',
    '[[kv_namespaces]]',
    'binding = "TKS_KV"',
    `id = "${kvId}"`,
    '',
    '[[r2_buckets]]',
    'binding = "TKS_MEDIA"',
    `bucket_name = "${bucket}"`,
    '',
    '# Secrets (add via: npx wrangler secret put <KEY_NAME>):',
    '# - CLOUDFLARE_API_TOKEN / CLOUDFLARE_R2_ACCESS_KEY_ID / CLOUDFLARE_R2_SECRET_ACCESS_KEY',
    '# - CLOUDFLARE_CALLS_APP_ID / CLOUDFLARE_CALLS_APP_SECRET (1TB Free SFU)',
    '# - CLOUDFLARE_TURN_TOKEN_ID / CLOUDFLARE_TURN_API_TOKEN (Free TURN with SFU)',
    '# - GEMINI_API_KEY / RESEND_API_KEY',
    '',
  ].join('\n');
}

// =============================================================================
// UNIFIED D1 + KV + R2 MIGRATION ORCHESTRATOR & NON-BLOCKING DUAL-WRITE HOOK
// =============================================================================
export interface CloudflareMigrationTargetResult {
  target: 'd1' | 'kv' | 'r2';
  status: 'synced' | 'dry_run_ready' | 'missing_env' | 'error';
  itemsProcessed: number;
  bytesProcessed: number;
  latencyMs: number;
  message: string;
}

export interface CloudflareMigrationRunReport {
  runId: string;
  actorEmail: string;
  mode: 'live' | 'dry_run';
  startedAt: string;
  completedAt: string;
  durationMs: number;
  overallStatus: 'synced' | 'partial' | 'dry_run_ready' | 'missing_env' | 'error';
  totalBytes: number;
  results: CloudflareMigrationTargetResult[];
}

let lastMigrationReport: CloudflareMigrationRunReport | null = null;

export function getLastCloudflareMigrationReport(): CloudflareMigrationRunReport | null {
  return lastMigrationReport;
}

const D1_INIT_DDL_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS tks_d1_collections (
    collection_key TEXT PRIMARY KEY,
    domain_tier TEXT NOT NULL,
    category TEXT NOT NULL,
    payload_json TEXT NOT NULL,
    record_count INTEGER NOT NULL DEFAULT 0,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    sha256_hash TEXT NOT NULL,
    is_public_kv_safe INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS tks_kv_cache_index (
    kv_key TEXT PRIMARY KEY,
    namespace_name TEXT NOT NULL,
    source_collection TEXT NOT NULL,
    ttl_seconds INTEGER NOT NULL DEFAULT 300,
    is_public_safe INTEGER NOT NULL DEFAULT 1,
    size_bytes INTEGER NOT NULL DEFAULT 0,
    last_warmed_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS tks_r2_media_objects (
    object_key TEXT PRIMARY KEY,
    bucket_name TEXT NOT NULL,
    source_collection TEXT NOT NULL,
    content_type TEXT NOT NULL DEFAULT 'application/octet-stream',
    size_bytes INTEGER NOT NULL DEFAULT 0,
    cache_control TEXT NOT NULL DEFAULT 'public, max-age=31536000, immutable',
    public_url TEXT NOT NULL,
    storage_tier TEXT NOT NULL DEFAULT 'cloudflare_r2',
    sha256_hash TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL
  );`,
  `CREATE TABLE IF NOT EXISTS tks_migration_runs (
    run_id TEXT PRIMARY KEY,
    actor_email TEXT NOT NULL,
    mode TEXT NOT NULL,
    targets_json TEXT NOT NULL,
    d1_rows_synced INTEGER NOT NULL DEFAULT 0,
    kv_keys_synced INTEGER NOT NULL DEFAULT 0,
    r2_objects_synced INTEGER NOT NULL DEFAULT 0,
    total_bytes INTEGER NOT NULL DEFAULT 0,
    duration_ms INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    created_at TEXT NOT NULL
  );`,
];

export async function runCloudflareFullMigration(opts: {
  targets: Array<'d1' | 'kv' | 'r2'>;
  actorEmail: string;
  dryRun?: boolean;
}): Promise<CloudflareMigrationRunReport> {
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  const runId = `cf-mig-${startedMs}-${crypto.randomBytes(2).toString('hex')}`;
  const isDryRun = Boolean(opts.dryRun);
  const datasets = collectAllDatasets().filter((d) => d.exists);
  const kvEntries = buildCloudflareKvBulkPayload();
  const cfg = loadCloudflareRoutingConfig();
  const readiness = getCloudflareEnvReadiness();
  const results: CloudflareMigrationTargetResult[] = [];

  // 1. CLOUDFLARE D1 MIGRATION (PARAMETERIZED SQL)
  if (opts.targets.includes('d1')) {
    const t0 = Date.now();
    const totalD1Bytes = datasets.reduce((s, d) => s + d.sizeBytes, 0);
    if (isDryRun) {
      results.push({
        target: 'd1',
        status: 'dry_run_ready',
        itemsProcessed: datasets.length,
        bytesProcessed: totalD1Bytes,
        latencyMs: Date.now() - t0,
        message: `Sẵn sàng đồng bộ ${datasets.length} bảng dữ liệu (${(totalD1Bytes / 1024).toFixed(1)} KB) vào Cloudflare D1 "${cfg.d1DatabaseName}" (${cfg.edgeOptimization.regionHint.toUpperCase()}).`,
      });
    } else if (!readiness.d1DatabaseReady) {
      results.push({
        target: 'd1',
        status: 'missing_env',
        itemsProcessed: 0,
        bytesProcessed: 0,
        latencyMs: Date.now() - t0,
        message:
          'Thiếu CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN hoặc CLOUDFLARE_D1_DATABASE_ID trong Secrets máy chủ.',
      });
    } else {
      let syncedRows = 0;
      let d1Error: string | null = null;
      for (const ddl of D1_INIT_DDL_STATEMENTS) {
        const res = await executeCloudflareD1Query(ddl, []);
        if (!res.ok) {
          d1Error = res.error || 'Khởi tạo bảng D1 thất bại.';
          break;
        }
      }
      if (!d1Error) {
        const nowIso = new Date().toISOString();
        for (const ds of datasets) {
          const res = await executeCloudflareD1Query(
            `INSERT OR REPLACE INTO tks_d1_collections
              (collection_key, domain_tier, category, payload_json, record_count, size_bytes, sha256_hash, is_public_kv_safe, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
            [
              ds.key,
              ds.domainTier,
              ds.category,
              ds.compactJson,
              ds.recordCount,
              ds.sizeBytes,
              ds.sha256,
              ds.isPublicKvSafe ? 1 : 0,
              nowIso,
            ]
          );
          if (!res.ok) {
            d1Error = res.error || `Ghi collection ${ds.key} vào D1 thất bại.`;
            break;
          }
          syncedRows += 1;
        }
      }
      results.push({
        target: 'd1',
        status: d1Error ? 'error' : 'synced',
        itemsProcessed: syncedRows,
        bytesProcessed: d1Error ? 0 : totalD1Bytes,
        latencyMs: Date.now() - t0,
        message: d1Error
          ? d1Error
          : `Đã đẩy thành công ${syncedRows} tập dữ liệu (${(totalD1Bytes / 1024).toFixed(1)} KB) lên Cloudflare D1 "${cfg.d1DatabaseName}".`,
      });
    }
  }

  // 2. CLOUDFLARE WORKERS KV (HOT-CACHE — STRICTLY NON-PII PUBLIC KEYS)
  if (opts.targets.includes('kv')) {
    const t0 = Date.now();
    const totalKvBytes = kvEntries.reduce((s, e) => s + Buffer.byteLength(e.value, 'utf8'), 0);
    if (isDryRun) {
      results.push({
        target: 'kv',
        status: 'dry_run_ready',
        itemsProcessed: kvEntries.length,
        bytesProcessed: totalKvBytes,
        latencyMs: Date.now() - t0,
        message: `Sẵn sàng làm nóng ${kvEntries.length} khóa Edge KV không chứa PII (${(totalKvBytes / 1024).toFixed(1)} KB · TTL ${cfg.edgeOptimization.kvCmsTtlSeconds}s) tại namespace "${cfg.kvNamespaceName}".`,
      });
    } else if (!readiness.kvCacheReady) {
      results.push({
        target: 'kv',
        status: 'missing_env',
        itemsProcessed: 0,
        bytesProcessed: 0,
        latencyMs: Date.now() - t0,
        message:
          'Thiếu CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_API_TOKEN hoặc CLOUDFLARE_KV_NAMESPACE_ID trong Secrets máy chủ.',
      });
    } else {
      const kvRes = await writeBulkToCloudflareKv(kvEntries);
      results.push({
        target: 'kv',
        status: kvRes.ok ? 'synced' : 'error',
        itemsProcessed: kvRes.keysWritten,
        bytesProcessed: kvRes.ok ? kvRes.totalBytes : 0,
        latencyMs: Date.now() - t0,
        message: kvRes.ok
          ? `Đã nạp ${kvRes.keysWritten} khóa Edge Hot-Cache (${(kvRes.totalBytes / 1024).toFixed(1)} KB) lên Cloudflare KV "${cfg.kvNamespaceName}".`
          : kvRes.error || 'Ghi Cloudflare KV thất bại.',
      });
    }
  }

  // 3. CLOUDFLARE R2 OBJECT STORAGE (SNAPSHOT ARCHIVES & MEDIA MANIFEST)
  if (opts.targets.includes('r2')) {
    const t0 = Date.now();
    const snapshotBundle = JSON.stringify(
      {
        runId,
        exportedAt: startedAt,
        source: 'toankhaisang.app',
        datasetCount: datasets.length,
        collections: Object.fromEntries(
          datasets.map((d) => [
            d.key,
            {
              domainTier: d.domainTier,
              recordCount: d.recordCount,
              sha256: d.sha256,
              payload: JSON.parse(d.compactJson),
            },
          ])
        ),
      },
      null,
      2
    );
    const mediaManifest = JSON.stringify(
      {
        generatedAt: startedAt,
        bucket: cfg.r2BucketName,
        publicBaseUrl: cfg.r2PublicBaseUrl,
        cacheControlImmutable: `public, max-age=${cfg.edgeOptimization.r2ImmutableCacheMaxAge}, immutable`,
        assets: datasets.flatMap((d) =>
          d.sampleAssets.map((url) => ({
            sourceCollection: d.key,
            url,
          }))
        ),
      },
      null,
      2
    );
    const edgeOptimizationDoc = JSON.stringify(
      {
        generatedAt: startedAt,
        routing: cfg,
        corsPolicy: buildCloudflareR2CorsPolicy(),
      },
      null,
      2
    );

    const r2Objects = [
      {
        key: 'uploads/backups/tks-full-snapshot-latest.json',
        body: snapshotBundle,
        contentType: 'application/json; charset=utf-8',
        cacheControl: 'private, max-age=60',
      },
      {
        key: 'media/tks-r2-media-manifest.json',
        body: mediaManifest,
        contentType: 'application/json; charset=utf-8',
        cacheControl: 'public, max-age=300, stale-while-revalidate=600',
      },
      {
        key: 'media/tks-edge-optimization.json',
        body: edgeOptimizationDoc,
        contentType: 'application/json; charset=utf-8',
        cacheControl: 'public, max-age=300',
      },
    ];
    const totalR2Bytes = r2Objects.reduce((s, o) => s + Buffer.byteLength(o.body, 'utf8'), 0);

    if (isDryRun) {
      results.push({
        target: 'r2',
        status: 'dry_run_ready',
        itemsProcessed: r2Objects.length,
        bytesProcessed: totalR2Bytes,
        latencyMs: Date.now() - t0,
        message: `Sẵn sàng tải ${r2Objects.length} gói snapshot & danh mục media (${(totalR2Bytes / 1024).toFixed(1)} KB) lên Cloudflare R2 bucket "${cfg.r2BucketName}" (0đ phí Egress).`,
      });
    } else if (!readiness.r2StorageReady) {
      results.push({
        target: 'r2',
        status: 'missing_env',
        itemsProcessed: 0,
        bytesProcessed: 0,
        latencyMs: Date.now() - t0,
        message:
          'Thiếu CLOUDFLARE_ACCOUNT_ID, CLOUDFLARE_R2_ACCESS_KEY_ID hoặc CLOUDFLARE_R2_SECRET_ACCESS_KEY trong Secrets máy chủ.',
      });
    } else {
      let uploaded = 0;
      let r2Err: string | null = null;
      for (const obj of r2Objects) {
        const up = await uploadBufferToCloudflareR2({
          objectKey: obj.key,
          body: obj.body,
          contentType: obj.contentType,
          cacheControl: obj.cacheControl,
        });
        if (!up.ok) {
          r2Err = up.error || `Tải tệp ${obj.key} lên R2 thất bại.`;
          break;
        }
        uploaded += 1;
      }
      results.push({
        target: 'r2',
        status: r2Err ? 'error' : 'synced',
        itemsProcessed: uploaded,
        bytesProcessed: r2Err ? 0 : totalR2Bytes,
        latencyMs: Date.now() - t0,
        message: r2Err
          ? r2Err
          : `Đã tải thành công ${uploaded} gói dữ liệu & manifest (${(totalR2Bytes / 1024).toFixed(1)} KB) lên Cloudflare R2 bucket "${cfg.r2BucketName}".`,
      });
    }
  }

  const completedMs = Date.now();
  const totalBytes = results.reduce((s, r) => s + r.bytesProcessed, 0);
  const statuses = results.map((r) => r.status);
  let overallStatus: CloudflareMigrationRunReport['overallStatus'] = 'synced';
  if (isDryRun) {
    overallStatus = 'dry_run_ready';
  } else if (statuses.every((s) => s === 'synced')) {
    overallStatus = 'synced';
  } else if (statuses.every((s) => s === 'missing_env')) {
    overallStatus = 'missing_env';
  } else if (statuses.some((s) => s === 'synced')) {
    overallStatus = 'partial';
  } else {
    overallStatus = 'error';
  }

  const report: CloudflareMigrationRunReport = {
    runId,
    actorEmail: opts.actorEmail,
    mode: isDryRun ? 'dry_run' : 'live',
    startedAt,
    completedAt: new Date(completedMs).toISOString(),
    durationMs: completedMs - startedMs,
    overallStatus,
    totalBytes,
    results,
  };

  // Log completed live run into Cloudflare D1 audit table if D1 succeeded
  const d1Result = results.find((r) => r.target === 'd1');
  if (!isDryRun && d1Result?.status === 'synced') {
    const kvRes = results.find((r) => r.target === 'kv');
    const r2Res = results.find((r) => r.target === 'r2');
    void executeCloudflareD1Query(
      `INSERT OR REPLACE INTO tks_migration_runs
        (run_id, actor_email, mode, targets_json, d1_rows_synced, kv_keys_synced, r2_objects_synced, total_bytes, duration_ms, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
      [
        runId,
        opts.actorEmail,
        'live',
        JSON.stringify(opts.targets),
        d1Result.itemsProcessed,
        kvRes?.itemsProcessed || 0,
        r2Res?.itemsProcessed || 0,
        totalBytes,
        report.durationMs,
        overallStatus,
        report.completedAt,
      ]
    ).catch(() => {});
  }

  lastMigrationReport = report;
  return report;
}

/**
 * Non-blocking dual-write hook invoked when core server data (CMS, Edge Routing)
 * is updated. Syncs silently to Cloudflare D1 + warms KV cache when configured.
 */
export function queueCloudflareEdgeDualWrite(params: {
  collectionKey: string;
  domainTier: 'cms' | 'erp' | 'classroom' | 'academy' | 'governance' | 'infra';
  category: string;
  payload: unknown;
  isPublicKvSafe: boolean;
}): void {
  const cfg = loadCloudflareRoutingConfig();
  if (!cfg.edgeOptimization.dualWriteOnMutation) return;
  const readiness = getCloudflareEnvReadiness();
  if (!readiness.d1DatabaseReady && !(params.isPublicKvSafe && readiness.kvCacheReady)) return;

  void (async () => {
    try {
      const compactJson = JSON.stringify(params.payload);
      const sizeBytes = Buffer.byteLength(compactJson, 'utf8');
      const hash = sha256Hex(compactJson);
      const nowIso = new Date().toISOString();

      if (cfg.dbSyncTarget === 'cloudflare_d1' && readiness.d1DatabaseReady) {
        await executeCloudflareD1Query(
          `INSERT OR REPLACE INTO tks_d1_collections
            (collection_key, domain_tier, category, payload_json, record_count, size_bytes, sha256_hash, is_public_kv_safe, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);`,
          [
            params.collectionKey,
            params.domainTier,
            params.category,
            compactJson,
            countRecordsInPayload(params.payload),
            sizeBytes,
            hash,
            params.isPublicKvSafe ? 1 : 0,
            nowIso,
          ]
        );
      }
      if (params.isPublicKvSafe && cfg.kvCacheEnabled && readiness.kvCacheReady) {
        await writeBulkToCloudflareKv([
          {
            key: `tks:edge:${params.collectionKey}`,
            value: compactJson,
            expiration_ttl: Math.max(60, cfg.edgeOptimization.kvCmsTtlSeconds),
            metadata: { domainTier: params.domainTier, sha256: hash.slice(0, 16) },
          },
        ]);
      }
    } catch {
      // Never impact primary local request lifecycle
    }
  })();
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
