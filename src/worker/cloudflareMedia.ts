/**
 * Cloudflare Realtime SFU (Calls), Managed TURN, RealtimeKit & Stream Live Edge Module
 * Pure Web Standard TypeScript (zero Node.js imports) — runs identically on Cloudflare Workers and Node 20+.
 *
 * Security Invariants:
 *  - Public resource IDs (Live Input UID, Customer Subdomain, Calls App ID, RealtimeKit App ID) may be in vars.
 *  - ALL secret keys/tokens (CLOUDFLARE_CALLS_APP_SECRET, CLOUDFLARE_STREAM_WHIP_URL, CLOUDFLARE_API_TOKEN,
 *    CLOUDFLARE_TURN_API_TOKEN, CLOUDFLARE_STREAM_WEBHOOK_SECRET, and user YouTube/Facebook/TikTok streamKeys)
 *    stay strictly server-side and are NEVER returned in plaintext to browsers.
 *  - WHIP proxy strictly allowlists `https://*.cloudflarestream.com/.../webRTC/publish` to prevent SSRF.
 *  - Stream Webhook validates HMAC-SHA256 `Webhook-Signature` via Web Crypto API before writing VOD records.
 */

export interface CloudflareMediaEnv {
  APP_URL?: string;
  CLOUDFLARE_ACCOUNT_ID?: string;
  CLOUDFLARE_API_TOKEN?: string;
  CLOUDFLARE_CALLS_APP_ID?: string;
  CLOUDFLARE_CALLS_APP_SECRET?: string;
  CLOUDFLARE_REALTIMEKIT_APP_ID?: string;
  CLOUDFLARE_TURN_TOKEN_ID?: string;
  CLOUDFLARE_TURN_API_TOKEN?: string;
  CLOUDFLARE_STREAM_LIVE_INPUT_NAME?: string;
  CLOUDFLARE_STREAM_LIVE_INPUT_UID?: string;
  CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN?: string;
  CLOUDFLARE_STREAM_WHIP_URL?: string;
  CLOUDFLARE_STREAM_WEBHOOK_SECRET?: string;
  CLOUDFLARE_R2_BUCKET?: string;
  CLOUDFLARE_R2_PUBLIC_BASE_URL?: string;
}

export type SimulcastPlatform = 'youtube' | 'facebook' | 'tiktok' | 'custom_rtmp';

export interface SimulcastOutputRecord {
  uid: string;
  platform: SimulcastPlatform;
  label: string;
  rtmpUrl: string;
  enabled: boolean;
  publicUrl: string;
  maskedKeyHint: string;
  syncedToCloudflare: boolean;
  updatedAt: string;
}

export interface CloudflareMediaSettings {
  defaultAudioRoute: 'all' | 'cluster-1' | 'cluster-2' | 'cluster-3' | 'cluster-4' | 'bridge';
  autoHideStudents: boolean;
  videoQuality: '720p30' | '1080p30';
  autoArchiveVod: boolean;
  publicChannelLinks: {
    youtube: string;
    facebook: string;
    tiktok: string;
    zalo: string;
  };
  outputs: SimulcastOutputRecord[];
  updatedAt: string;
}

export const DEFAULT_CLOUDFLARE_MEDIA_IDS = {
  liveInputName: 'toan-khai-sang-live',
  liveInputUid: 'ba7476c5099ba0226801b42b7896afa6',
  customerSubdomain: 'customer-u4rwu47stivb0vy6.cloudflarestream.com',
  callsAppId: '71e0b963b6adcd623d2a0c4072cc08b3',
  realtimeKitAppId: 'e2174553-23da-4a82-beb9-f892e738e74a',
} as const;

export const DEFAULT_CLOUDFLARE_MEDIA_SETTINGS: CloudflareMediaSettings = {
  defaultAudioRoute: 'all',
  autoHideStudents: true,
  videoQuality: '720p30',
  autoArchiveVod: true,
  publicChannelLinks: {
    youtube: 'https://www.youtube.com/@ToanHocKhaiSang',
    facebook: 'https://www.facebook.com/ToanHocKhaiSang',
    tiktok: '',
    zalo: 'https://zalo.me/toankhaisang',
  },
  outputs: [],
  updatedAt: new Date(0).toISOString(),
};

const PLATFORM_DEFAULT_RTMP: Record<SimulcastPlatform, string> = {
  youtube: 'rtmps://a.rtmps.youtube.com/live2',
  facebook: 'rtmps://live-api-s.facebook.com:443/rtmp/',
  tiktok: 'rtmps://push-rtmp-l11-sg.tiktokcdn.com/stage/',
  custom_rtmp: '',
};

function cleanStr(raw: unknown, maxLen = 240): string {
  if (typeof raw !== 'string') return '';
  return raw.trim().slice(0, maxLen);
}

export function resolvePublicMediaIds(env: CloudflareMediaEnv) {
  const liveInputName = cleanStr(env.CLOUDFLARE_STREAM_LIVE_INPUT_NAME, 120) || DEFAULT_CLOUDFLARE_MEDIA_IDS.liveInputName;
  const liveInputUid = cleanStr(env.CLOUDFLARE_STREAM_LIVE_INPUT_UID, 128) || DEFAULT_CLOUDFLARE_MEDIA_IDS.liveInputUid;
  const rawSubdomain =
    cleanStr(env.CLOUDFLARE_STREAM_CUSTOMER_SUBDOMAIN, 160) || DEFAULT_CLOUDFLARE_MEDIA_IDS.customerSubdomain;
  const customerSubdomain = rawSubdomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const callsAppId = cleanStr(env.CLOUDFLARE_CALLS_APP_ID, 128) || DEFAULT_CLOUDFLARE_MEDIA_IDS.callsAppId;
  const realtimeKitAppId =
    cleanStr(env.CLOUDFLARE_REALTIMEKIT_APP_ID, 128) || DEFAULT_CLOUDFLARE_MEDIA_IDS.realtimeKitAppId;

  return {
    liveInputName,
    liveInputUid,
    customerSubdomain,
    callsAppId,
    realtimeKitAppId,
    playbackUrls: buildStreamPlaybackUrls(customerSubdomain, liveInputUid),
  };
}

export function buildStreamPlaybackUrls(customerSubdomain: string, videoOrLiveUid: string) {
  const host = customerSubdomain.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  const uid = videoOrLiveUid.replace(/[^a-zA-Z0-9_-]/g, '');
  if (!host || !uid) {
    return { hlsUrl: '', whepUrl: '', iframeUrl: '', thumbnailUrl: '' };
  }
  return {
    hlsUrl: `https://${host}/${uid}/manifest/video.m3u8`,
    whepUrl: `https://${host}/${uid}/webRTC/play`,
    iframeUrl: `https://${host}/${uid}/iframe`,
    thumbnailUrl: `https://${host}/${uid}/thumbnails/thumbnail.jpg`,
  };
}

export function buildCloudflareMediaStatusSummary(env: CloudflareMediaEnv, settings: CloudflareMediaSettings) {
  const ids = resolvePublicMediaIds(env);
  const appOrigin = (cleanStr(env.APP_URL, 240) || 'https://toankhaisang.app').replace(/\/+$/, '');

  const callsSecretReady = Boolean(cleanStr(env.CLOUDFLARE_CALLS_APP_SECRET, 300));
  const turnReady = Boolean(cleanStr(env.CLOUDFLARE_TURN_TOKEN_ID, 200) && cleanStr(env.CLOUDFLARE_TURN_API_TOKEN, 300));
  const streamApiReady = Boolean(cleanStr(env.CLOUDFLARE_ACCOUNT_ID, 120) && cleanStr(env.CLOUDFLARE_API_TOKEN, 300));
  const whipReady = Boolean(cleanStr(env.CLOUDFLARE_STREAM_WHIP_URL, 400) || streamApiReady);
  const webhookSecretReady = Boolean(cleanStr(env.CLOUDFLARE_STREAM_WEBHOOK_SECRET, 300));
  const r2Ready = Boolean(cleanStr(env.CLOUDFLARE_R2_BUCKET, 120));

  return {
    ok: true,
    ids,
    webhookUrl: `${appOrigin}/api/cloudflare/stream/webhook`,
    services: {
      realtimeSfu: {
        name: 'Cloudflare Realtime SFU (Calls)',
        appId: ids.callsAppId,
        configured: callsSecretReady,
        secretEnvVar: 'CLOUDFLARE_CALLS_APP_SECRET',
      },
      realtimeKit: {
        name: 'Cloudflare RealtimeKit',
        appId: ids.realtimeKitAppId,
        configured: Boolean(ids.realtimeKitAppId),
        secretEnvVar: 'CLOUDFLARE_API_TOKEN',
      },
      managedTurn: {
        name: 'Cloudflare Managed TURN',
        configured: turnReady,
        secretEnvVar: 'CLOUDFLARE_TURN_TOKEN_ID / CLOUDFLARE_TURN_API_TOKEN',
      },
      streamLiveWhip: {
        name: 'Cloudflare Stream Live (WHIP)',
        liveInputName: ids.liveInputName,
        liveInputUid: ids.liveInputUid,
        configured: whipReady,
        secretEnvVar: 'CLOUDFLARE_STREAM_WHIP_URL',
      },
      streamOutputsApi: {
        name: 'Multi-Platform Simulcast API (YT · FB · TikTok)',
        configured: streamApiReady,
        secretEnvVar: 'CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN',
      },
      streamWebhookVod: {
        name: 'Auto-VOD Recording Webhook',
        configured: webhookSecretReady,
        secretEnvVar: 'CLOUDFLARE_STREAM_WEBHOOK_SECRET',
      },
      r2Archive: {
        name: 'Cloudflare R2 Zero-Egress Archive',
        bucket: cleanStr(env.CLOUDFLARE_R2_BUCKET, 120) || 'toan-hoc-khai-sang-85f075-0262645-r2',
        configured: r2Ready,
      },
    },
    settings,
  };
}

export function isValidCloudflareWhipUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    const host = parsed.hostname.toLowerCase();
    if (!host.endsWith('.cloudflarestream.com') && host !== 'live.cloudflare.com') {
      return false;
    }
    if (!parsed.pathname.includes('/webRTC/publish')) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function isValidRtmpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'rtmps:' && parsed.protocol !== 'rtmp:') return false;
    const host = parsed.hostname.toLowerCase();
    // Block loopback and private network targets
    if (
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host)
    ) {
      return false;
    }
    return Boolean(host);
  } catch {
    return false;
  }
}

export function isSafeSfuSessionId(sessionId: string): boolean {
  return /^[a-zA-Z0-9_-]{8,128}$/.test(sessionId);
}

export function maskStreamKey(rawKey: string): string {
  const k = rawKey.trim();
  if (!k) return 'Chưa có khóa';
  if (k.length <= 6) return '••••••';
  return `${k.slice(0, 3)}••••${k.slice(-4)}`;
}

/* -------------------------------------------------------------------------- */
/* 1. Cloudflare Managed TURN Credentials                                     */
/* -------------------------------------------------------------------------- */

export async function generateEdgeTurnCredentials(env: CloudflareMediaEnv) {
  const tokenId = cleanStr(env.CLOUDFLARE_TURN_TOKEN_ID, 200);
  const apiToken = cleanStr(env.CLOUDFLARE_TURN_API_TOKEN, 300);

  if (!tokenId || !apiToken) {
    return {
      ok: true,
      configured: false,
      provider: 'cloudflare_stun_fallback',
      iceServers: [{ urls: ['stun:stun.cloudflare.com:3478'] }],
    };
  }

  try {
    const res = await fetch(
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
    if (!res.ok) {
      return {
        ok: true,
        configured: true,
        provider: 'cloudflare_stun_fallback',
        iceServers: [{ urls: ['stun:stun.cloudflare.com:3478'] }],
        warning: `Cloudflare TURN API trả về HTTP ${res.status}, đang dùng STUN Cloudflare dự phòng.`,
      };
    }
    const data = (await res.json()) as { iceServers?: unknown };
    const servers = Array.isArray(data.iceServers)
      ? data.iceServers
      : data.iceServers
        ? [data.iceServers]
        : [{ urls: ['stun:stun.cloudflare.com:3478'] }];
    return {
      ok: true,
      configured: true,
      provider: 'cloudflare_turn',
      iceServers: servers,
    };
  } catch {
    return {
      ok: true,
      configured: true,
      provider: 'cloudflare_stun_fallback',
      iceServers: [{ urls: ['stun:stun.cloudflare.com:3478'] }],
    };
  }
}

/* -------------------------------------------------------------------------- */
/* 2. Cloudflare Realtime SFU (Calls) Session & Tracks                        */
/* -------------------------------------------------------------------------- */

export async function createEdgeSfuSession(env: CloudflareMediaEnv) {
  const { callsAppId } = resolvePublicMediaIds(env);
  const appSecret = cleanStr(env.CLOUDFLARE_CALLS_APP_SECRET, 300);
  if (!callsAppId || !appSecret) {
    return {
      ok: false,
      configured: false,
      appId: callsAppId,
      error:
        'Chưa nạp biến bí mật CLOUDFLARE_CALLS_APP_SECRET trên Cloudflare Worker. Lớp vẫn hoạt động qua WebRTC P2P dự phòng.',
    };
  }

  try {
    const res = await fetch(`https://rtc.live.cloudflare.com/v1/apps/${encodeURIComponent(callsAppId)}/sessions/new`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${appSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok || !json.sessionId) {
      return {
        ok: false,
        configured: true,
        appId: callsAppId,
        error: `Cloudflare Realtime SFU trả về HTTP ${res.status}.`,
      };
    }
    return {
      ok: true,
      configured: true,
      appId: callsAppId,
      sessionId: String(json.sessionId),
    };
  } catch {
    return {
      ok: false,
      configured: true,
      appId: callsAppId,
      error: 'Không thể kết nối tới máy chủ Cloudflare Realtime SFU lúc này.',
    };
  }
}

export async function proxyEdgeSfuTracks(
  env: CloudflareMediaEnv,
  sessionId: string,
  payload: Record<string, unknown>,
  action: 'tracks' | 'renegotiate' = 'tracks'
) {
  const { callsAppId } = resolvePublicMediaIds(env);
  const appSecret = cleanStr(env.CLOUDFLARE_CALLS_APP_SECRET, 300);
  if (!callsAppId || !appSecret) {
    return {
      status: 503,
      data: {
        ok: false,
        configured: false,
        error: 'Chưa nạp CLOUDFLARE_CALLS_APP_SECRET trên máy chủ.',
      },
    };
  }
  if (!isSafeSfuSessionId(sessionId)) {
    return {
      status: 400,
      data: { ok: false, error: 'Mã phiên sessionId không hợp lệ.' },
    };
  }

  const endpoint =
    action === 'renegotiate'
      ? `https://rtc.live.cloudflare.com/v1/apps/${encodeURIComponent(callsAppId)}/sessions/${encodeURIComponent(sessionId)}/renegotiate`
      : `https://rtc.live.cloudflare.com/v1/apps/${encodeURIComponent(callsAppId)}/sessions/${encodeURIComponent(sessionId)}/tracks/new`;

  try {
    const res = await fetch(endpoint, {
      method: action === 'renegotiate' ? 'PUT' : 'POST',
      headers: {
        Authorization: `Bearer ${appSecret}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return {
      status: res.ok ? 200 : res.status,
      data: { ok: res.ok, ...data },
    };
  } catch {
    return {
      status: 502,
      data: { ok: false, error: 'Lỗi kết nối tới Cloudflare Realtime SFU.' },
    };
  }
}

/* -------------------------------------------------------------------------- */
/* 3. Cloudflare Stream Live Input, WHIP Proxy & Multi-Platform Outputs       */
/* -------------------------------------------------------------------------- */

async function resolveWhipPublishUrl(env: CloudflareMediaEnv, requestedWhipUrl?: string): Promise<string | null> {
  // 1. Prefer server-configured secret WHIP URL
  const envWhip = cleanStr(env.CLOUDFLARE_STREAM_WHIP_URL, 500);
  if (envWhip && isValidCloudflareWhipUrl(envWhip)) {
    return envWhip;
  }

  // 2. If teacher explicitly passed a valid Cloudflare Stream WHIP URL
  if (requestedWhipUrl && isValidCloudflareWhipUrl(requestedWhipUrl)) {
    return requestedWhipUrl;
  }

  // 3. Otherwise query Cloudflare Stream API for the live input's webRTC.url
  const accountId = cleanStr(env.CLOUDFLARE_ACCOUNT_ID, 120);
  const apiToken = cleanStr(env.CLOUDFLARE_API_TOKEN, 300);
  const { liveInputUid } = resolvePublicMediaIds(env);
  if (!accountId || !apiToken || !liveInputUid) {
    return null;
  }

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/live_inputs/${encodeURIComponent(liveInputUid)}`,
      {
        headers: { Authorization: `Bearer ${apiToken}` },
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { result?: { webRTC?: { url?: string } } };
    const apiWhipUrl = json.result?.webRTC?.url || '';
    return isValidCloudflareWhipUrl(apiWhipUrl) ? apiWhipUrl : null;
  } catch {
    return null;
  }
}

export async function proxyEdgeWhipOffer(
  env: CloudflareMediaEnv,
  params: { sdpOffer: string; whipUrl?: string }
) {
  const { sdpOffer, whipUrl } = params;
  if (!sdpOffer || !sdpOffer.includes('v=0')) {
    return { ok: false, status: 400, error: 'Thiếu SDP Offer WebRTC hợp lệ từ trình duyệt.' };
  }

  const targetUrl = await resolveWhipPublishUrl(env, whipUrl);
  const ids = resolvePublicMediaIds(env);
  if (!targetUrl) {
    return {
      ok: false,
      status: 200,
      configured: false,
      playbackUrls: ids.playbackUrls,
      error:
        'Chưa nạp bí mật CLOUDFLARE_STREAM_WHIP_URL (hoặc CLOUDFLARE_API_TOKEN) trên máy chủ Edge. Đang dùng chế độ Ghi hình Studio & Lưu R2 dự phòng.',
    };
  }

  try {
    const upstream = await fetch(targetUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/sdp',
      },
      body: sdpOffer,
    });
    const answerSdp = await upstream.text();
    if (!upstream.ok || !answerSdp.includes('v=0')) {
      return {
        ok: false,
        status: 502,
        configured: true,
        playbackUrls: ids.playbackUrls,
        error: `Cloudflare Stream WHIP trả về HTTP ${upstream.status}. Kiểm tra lại CLOUDFLARE_STREAM_WHIP_URL trên Cloudflare Secrets.`,
      };
    }

    return {
      ok: true,
      status: 200,
      configured: true,
      sdpAnswer: answerSdp,
      location: upstream.headers.get('location') || undefined,
      liveInputUid: ids.liveInputUid,
      playbackUrls: ids.playbackUrls,
    };
  } catch {
    return {
      ok: false,
      status: 502,
      configured: true,
      playbackUrls: ids.playbackUrls,
      error: 'Không thể kết nối WHIP tới Cloudflare Stream Edge lúc này.',
    };
  }
}

export async function getEdgeStreamLiveInputInfo(env: CloudflareMediaEnv) {
  const ids = resolvePublicMediaIds(env);
  const accountId = cleanStr(env.CLOUDFLARE_ACCOUNT_ID, 120);
  const apiToken = cleanStr(env.CLOUDFLARE_API_TOKEN, 300);

  if (!accountId || !apiToken) {
    return {
      ok: true,
      configured: Boolean(cleanStr(env.CLOUDFLARE_STREAM_WHIP_URL, 500)),
      apiConnected: false,
      liveInputName: ids.liveInputName,
      liveInputUid: ids.liveInputUid,
      customerSubdomain: ids.customerSubdomain,
      playbackUrls: ids.playbackUrls,
      recordingMode: 'automatic',
    };
  }

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/live_inputs/${encodeURIComponent(ids.liveInputUid)}`,
      {
        headers: { Authorization: `Bearer ${apiToken}` },
      }
    );
    const json = (await res.json().catch(() => ({}))) as {
      success?: boolean;
      result?: {
        uid?: string;
        status?: { current?: { state?: string } } | null;
        recording?: { mode?: string };
        meta?: { name?: string };
      };
    };
    return {
      ok: true,
      configured: true,
      apiConnected: res.ok && Boolean(json.success),
      liveInputName: json.result?.meta?.name || ids.liveInputName,
      liveInputUid: json.result?.uid || ids.liveInputUid,
      customerSubdomain: ids.customerSubdomain,
      liveState: json.result?.status?.current?.state || 'disconnected',
      recordingMode: json.result?.recording?.mode || 'automatic',
      playbackUrls: ids.playbackUrls,
    };
  } catch {
    return {
      ok: true,
      configured: true,
      apiConnected: false,
      liveInputName: ids.liveInputName,
      liveInputUid: ids.liveInputUid,
      customerSubdomain: ids.customerSubdomain,
      playbackUrls: ids.playbackUrls,
    };
  }
}

export async function syncCloudflareStreamOutputCreate(
  env: CloudflareMediaEnv,
  input: {
    platform: SimulcastPlatform;
    label: string;
    rtmpUrl?: string;
    streamKey: string;
    publicUrl?: string;
    enabled?: boolean;
  }
): Promise<{ ok: boolean; record?: SimulcastOutputRecord; error?: string; cloudflareWarning?: string }> {
  const platform: SimulcastPlatform =
    input.platform === 'youtube' ||
    input.platform === 'facebook' ||
    input.platform === 'tiktok' ||
    input.platform === 'custom_rtmp'
      ? input.platform
      : 'custom_rtmp';

  const rtmpUrl = cleanStr(input.rtmpUrl, 300) || PLATFORM_DEFAULT_RTMP[platform];
  const streamKey = cleanStr(input.streamKey, 300);
  const label = cleanStr(input.label, 120) || `Kênh ${platform.toUpperCase()}`;
  const publicUrl = cleanStr(input.publicUrl, 300);
  const enabled = input.enabled !== false;

  if (!rtmpUrl || !isValidRtmpUrl(rtmpUrl)) {
    return {
      ok: false,
      error: 'Địa chỉ máy chủ RTMP/RTMPS không hợp lệ (phải bắt đầu bằng rtmps:// hoặc rtmp:// công khai).',
    };
  }
  if (!streamKey || streamKey.length < 4) {
    return {
      ok: false,
      error: 'Vui lòng nhập Stream Key hợp lệ từ YouTube Studio / Facebook Live / TikTok Live.',
    };
  }

  const accountId = cleanStr(env.CLOUDFLARE_ACCOUNT_ID, 120);
  const apiToken = cleanStr(env.CLOUDFLARE_API_TOKEN, 300);
  const { liveInputUid } = resolvePublicMediaIds(env);
  const nowIso = new Date().toISOString();

  if (accountId && apiToken && liveInputUid) {
    try {
      const res = await fetch(
        `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/live_inputs/${encodeURIComponent(liveInputUid)}/outputs`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            url: rtmpUrl,
            streamKey,
            enabled,
          }),
        }
      );
      const json = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        result?: { uid?: string; enabled?: boolean };
        errors?: Array<{ message?: string }>;
      };
      if (res.ok && json.success && json.result?.uid) {
        return {
          ok: true,
          record: {
            uid: json.result.uid,
            platform,
            label,
            rtmpUrl,
            enabled: json.result.enabled !== false,
            publicUrl,
            maskedKeyHint: maskStreamKey(streamKey),
            syncedToCloudflare: true,
            updatedAt: nowIso,
          },
        };
      }
      return {
        ok: false,
        error: json.errors?.[0]?.message || `Cloudflare Stream Outputs API trả về HTTP ${res.status}.`,
      };
    } catch {
      return {
        ok: false,
        error: 'Không thể kết nối Cloudflare Stream Outputs API để tạo kênh phát.',
      };
    }
  }

  // Fallback local/D1 configuration entry when CLOUDFLARE_API_TOKEN is not yet provisioned
  return {
    ok: true,
    cloudflareWarning:
      'Đã lưu cấu hình kênh vào hệ thống (nạp CLOUDFLARE_ACCOUNT_ID và CLOUDFLARE_API_TOKEN vào Cloudflare Secrets để đồng bộ RTMPS tự động lên Cloudflare Stream).',
    record: {
      uid: `local-out-${crypto.randomUUID().slice(0, 10)}`,
      platform,
      label,
      rtmpUrl,
      enabled,
      publicUrl,
      maskedKeyHint: maskStreamKey(streamKey),
      syncedToCloudflare: false,
      updatedAt: nowIso,
    },
  };
}

export async function syncCloudflareStreamOutputToggle(
  env: CloudflareMediaEnv,
  outputUid: string,
  enabled: boolean
): Promise<{ ok: boolean; syncedToCloudflare: boolean; error?: string }> {
  const accountId = cleanStr(env.CLOUDFLARE_ACCOUNT_ID, 120);
  const apiToken = cleanStr(env.CLOUDFLARE_API_TOKEN, 300);
  const { liveInputUid } = resolvePublicMediaIds(env);

  if (!accountId || !apiToken || !liveInputUid || outputUid.startsWith('local-out-')) {
    return { ok: true, syncedToCloudflare: false };
  }

  try {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/live_inputs/${encodeURIComponent(liveInputUid)}/outputs/${encodeURIComponent(outputUid)}`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ enabled }),
      }
    );
    if (!res.ok) {
      return {
        ok: false,
        syncedToCloudflare: false,
        error: `Cloudflare Stream trả về HTTP ${res.status} khi bật/tắt kênh.`,
      };
    }
    return { ok: true, syncedToCloudflare: true };
  } catch {
    return { ok: false, syncedToCloudflare: false, error: 'Lỗi mạng khi gọi Cloudflare Stream Outputs API.' };
  }
}

export async function syncCloudflareStreamOutputDelete(
  env: CloudflareMediaEnv,
  outputUid: string
): Promise<{ ok: boolean; syncedToCloudflare: boolean }> {
  const accountId = cleanStr(env.CLOUDFLARE_ACCOUNT_ID, 120);
  const apiToken = cleanStr(env.CLOUDFLARE_API_TOKEN, 300);
  const { liveInputUid } = resolvePublicMediaIds(env);

  if (!accountId || !apiToken || !liveInputUid || outputUid.startsWith('local-out-')) {
    return { ok: true, syncedToCloudflare: false };
  }

  try {
    await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/stream/live_inputs/${encodeURIComponent(liveInputUid)}/outputs/${encodeURIComponent(outputUid)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${apiToken}` },
      }
    );
    return { ok: true, syncedToCloudflare: true };
  } catch {
    return { ok: true, syncedToCloudflare: false };
  }
}

/* -------------------------------------------------------------------------- */
/* 4. Cloudflare Stream Webhook HMAC-SHA256 Verification (Web Crypto API)     */
/* -------------------------------------------------------------------------- */

export async function verifyCloudflareStreamWebhookSignature(
  secret: string,
  signatureHeader: string,
  rawBody: string
): Promise<boolean> {
  if (!secret || !signatureHeader) return false;
  const parts: Record<string, string> = {};
  for (const segment of signatureHeader.split(',')) {
    const [k, v] = segment.split('=');
    if (k && v) parts[k.trim()] = v.trim();
  }
  const timestamp = parts.time;
  const sigHex = parts.sig1;
  if (!timestamp || !sigHex || !/^[0-9a-fA-F]{64}$/.test(sigHex)) {
    return false;
  }

  // Reject replayed webhook events older than 10 minutes
  const tsSec = Number(timestamp);
  if (!Number.isFinite(tsSec) || Math.abs(Math.floor(Date.now() / 1000) - tsSec) > 600) {
    return false;
  }

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signedBuf = await crypto.subtle.sign('HMAC', key, encoder.encode(`${timestamp}.${rawBody}`));
  const expectedHex = Array.from(new Uint8Array(signedBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

  if (expectedHex.length !== sigHex.length) return false;
  let diff = 0;
  for (let i = 0; i < expectedHex.length; i++) {
    diff |= expectedHex.charCodeAt(i) ^ sigHex.toLowerCase().charCodeAt(i);
  }
  return diff === 0;
}
