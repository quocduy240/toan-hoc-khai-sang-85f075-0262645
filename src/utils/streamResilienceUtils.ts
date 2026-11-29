import type {
  LiveTransportMode,
  RoomCapacityScenario,
  RoomCapacitySnapshot,
  StreamDropReasonCode,
  StreamQualityPreference,
  StreamQualityTier,
} from '../types/zpdWhiteboard';

export const MAX_STUDENTS_PER_ROOM = 60;
export const P2P_SAFE_PEER_THRESHOLD = 8;
export const SFU_IDEAL_PEER_THRESHOLD = 30;
export const RECONNECT_BACKOFF_MS = [1500, 3000, 6000, 10000, 12000];

export interface QualityProfileConfig {
  tier: StreamQualityTier;
  shortLabel: string;
  labelVi: string;
  maxBitrateBps: number;
  maxFramerate: number;
  scaleResolutionDownBy: number;
  idealWidth: number;
  idealHeight: number;
  audioOnly: boolean;
}

export const STREAM_QUALITY_ORDER: StreamQualityTier[] = ['720p', '480p', '360p', 'audio_only'];

export const STREAM_QUALITY_PROFILES: Record<StreamQualityTier, QualityProfileConfig> = {
  '720p': {
    tier: '720p',
    shortLabel: '720p HD',
    labelVi: 'HD 720p · 30fps (1.2 Mbps)',
    maxBitrateBps: 1_200_000,
    maxFramerate: 30,
    scaleResolutionDownBy: 1,
    idealWidth: 1280,
    idealHeight: 720,
    audioOnly: false,
  },
  '480p': {
    tier: '480p',
    shortLabel: '480p Ổn định',
    labelVi: 'SD 480p · 24fps (650 kbps)',
    maxBitrateBps: 650_000,
    maxFramerate: 24,
    scaleResolutionDownBy: 1.5,
    idealWidth: 854,
    idealHeight: 480,
    audioOnly: false,
  },
  '360p': {
    tier: '360p',
    shortLabel: '360p Tiết kiệm',
    labelVi: '360p · 15fps (280 kbps)',
    maxBitrateBps: 280_000,
    maxFramerate: 15,
    scaleResolutionDownBy: 2,
    idealWidth: 640,
    idealHeight: 360,
    audioOnly: false,
  },
  audio_only: {
    tier: 'audio_only',
    shortLabel: 'Audio + Bảng',
    labelVi: 'Chỉ Giọng Thầy (32 kbps) + 100% Bảng CAD',
    maxBitrateBps: 0,
    maxFramerate: 0,
    scaleResolutionDownBy: 4,
    idealWidth: 0,
    idealHeight: 0,
    audioOnly: true,
  },
};

export const TRANSPORT_MODE_LABELS: Record<LiveTransportMode, string> = {
  p2p_cloudflare_stun: 'P2P + Cloudflare STUN/TURN',
  cloudflare_sfu: 'Cloudflare Calls SFU (1→N)',
  google_meet_addon: 'Google Meet 0đ + 4 Bảng Web',
};

export function computeReconnectDelayMs(attemptIndex: number): number {
  const safeIdx = Math.max(0, Math.min(RECONNECT_BACKOFF_MS.length - 1, attemptIndex));
  return RECONNECT_BACKOFF_MS[safeIdx];
}

/**
 * Hysteresis-protected 4-tier Adaptive Bitrate (ABR) decision engine.
 * - Steps DOWN after 2 consecutive bad readings (~4s) to eliminate video stutter quickly.
 * - Steps UP only after 3 consecutive healthy readings (~6s) to prevent quality flapping.
 */
export function evaluateNextQualityTier(params: {
  currentTier: StreamQualityTier;
  preference: StreamQualityPreference;
  rttMs: number | null;
  packetLossPct: number;
  jitterMs: number;
  consecutiveBad: number;
  consecutiveGood: number;
  p2pPeerCount: number;
  transportMode: LiveTransportMode;
}): {
  nextTier: StreamQualityTier;
  nextBad: number;
  nextGood: number;
  isDegraded: boolean;
} {
  if (params.preference !== 'auto') {
    return {
      nextTier: params.preference,
      nextBad: 0,
      nextGood: 0,
      isDegraded: params.preference === '360p' || params.preference === 'audio_only',
    };
  }

  const rtt = params.rttMs ?? 45;
  const loss = params.packetLossPct;
  const jitter = params.jitterMs;

  // Hard P2P fanout protection: cap video quality early when >8 peers are on P2P
  const p2pPressure =
    params.transportMode === 'p2p_cloudflare_stun' && params.p2pPeerCount > P2P_SAFE_PEER_THRESHOLD;

  const isSevere = rtt > 280 || loss >= 8 || jitter > 65;
  const isBad = rtt > 160 || loss >= 3.5 || jitter > 35 || p2pPressure;
  const isVeryClean = rtt < 85 && loss < 1.2 && jitter < 18 && !p2pPressure;

  let nextBad = isBad || isSevere ? params.consecutiveBad + 1 : 0;
  let nextGood = isVeryClean ? params.consecutiveGood + 1 : 0;
  let nextTier = params.currentTier;
  const idx = STREAM_QUALITY_ORDER.indexOf(params.currentTier);

  if (isSevere && nextBad >= 2 && idx < STREAM_QUALITY_ORDER.length - 1) {
    // Jump down immediately toward audio_only or 360p when severely congested
    nextTier = STREAM_QUALITY_ORDER[Math.min(STREAM_QUALITY_ORDER.length - 1, idx + 1)];
    nextBad = 0;
    nextGood = 0;
  } else if (isBad && nextBad >= 2 && idx < STREAM_QUALITY_ORDER.length - 1) {
    nextTier = STREAM_QUALITY_ORDER[idx + 1];
    nextBad = 0;
    nextGood = 0;
  } else if (isVeryClean && nextGood >= 3 && idx > 0) {
    nextTier = STREAM_QUALITY_ORDER[idx - 1];
    nextBad = 0;
    nextGood = 0;
  }

  return {
    nextTier,
    nextBad,
    nextGood,
    isDegraded: isBad || isSevere || nextTier === '360p' || nextTier === 'audio_only',
  };
}

export function diagnoseStreamIssue(params: {
  code: StreamDropReasonCode;
  rttMs?: number | null;
  packetLossPct?: number;
  peerCount?: number;
}): string {
  switch (params.code) {
    case 'offline':
      return 'Thiết bị vừa mất kết nối Internet (đứt Wi-Fi hoặc 4G). Bảng vẽ CAD vẫn giữ tạm nét mới và hệ thống sẽ tự nối lại ngay khi có sóng.';
    case 'ice_failed_nat':
      return 'Tường lửa mạng hoặc 4G CGNAT đang chặn kết nối trực tiếp (ICE Failed). Hệ thống đang tự khởi động lại ICE và chuyển tiếp qua máy chủ Cloudflare TURN.';
    case 'bandwidth_congested':
      return `Đường truyền đang nghẽn (Ping ${params.rttMs ?? '—'}ms · Mất gói ${(params.packetLossPct ?? 0).toFixed(1)}%). Đã tự động hạ bậc video để ưu tiên 100% giọng giảng của Thầy và 4 Bảng CAD.`;
    case 'p2p_overload':
      return `Lớp hiện có ${params.peerCount ?? 10} kết nối đang chạy P2P trực tiếp (vượt ngưỡng tối ưu ${P2P_SAFE_PEER_THRESHOLD} máy). Khuyến nghị nâng 1 chạm lên Cloudflare SFU hoặc Google Meet 0đ để chống rung lắc.`;
    case 'ws_disconnected':
      return 'Gián đoạn tạm thời kênh đồng bộ phòng học (WebSocket). Các thao tác bảng vẽ được giữ an toàn và sẽ tự khớp ngay khi nối lại.';
    case 'device_track_ended':
      return 'Tín hiệu Camera/Micro từ thiết bị bị ngắt (rút cáp hoặc trình duyệt thu hồi quyền). Bấm "Kết nối lại ngay" để khởi tạo lại luồng.';
    default:
      return 'Đường truyền ổn định — Video, giọng nói và 4 Bảng ZPD đang đồng bộ mượt mà.';
  }
}

export function buildRoomCapacitySnapshot(params: {
  roomId: string;
  connectedPeers: number;
  activeStudents: number;
  activeTeachers: number;
  activeParents: number;
  currentTransportMode: LiveTransportMode;
  largeClassMode: boolean;
  streamQualityPolicy: StreamQualityPreference;
  wsBackpressureDrops: number;
  cloudflareReadiness: {
    stunFree: boolean;
    turnReady: boolean;
    sfuReady: boolean;
    streamLiveReady: boolean;
    googleMeetReady: boolean;
  };
}): RoomCapacitySnapshot {
  const effectiveAudience = Math.max(params.activeStudents, Math.max(0, params.connectedPeers - 1));

  let recommendedTransportMode: LiveTransportMode = 'p2p_cloudflare_stun';
  if (effectiveAudience > SFU_IDEAL_PEER_THRESHOLD) {
    recommendedTransportMode = params.cloudflareReadiness.sfuReady
      ? 'cloudflare_sfu'
      : 'google_meet_addon';
  } else if (effectiveAudience > P2P_SAFE_PEER_THRESHOLD) {
    recommendedTransportMode = params.cloudflareReadiness.sfuReady
      ? 'cloudflare_sfu'
      : 'google_meet_addon';
  }

  let loadStatus: 'safe' | 'elevated' | 'scale_recommended' = 'safe';
  if (
    params.currentTransportMode === 'p2p_cloudflare_stun' &&
    effectiveAudience > P2P_SAFE_PEER_THRESHOLD
  ) {
    loadStatus = 'scale_recommended';
  } else if (effectiveAudience >= 25 && !params.largeClassMode) {
    loadStatus = 'elevated';
  } else if (params.wsBackpressureDrops > 0) {
    loadStatus = 'elevated';
  }

  const buildScenario = (targetStudents: 25 | 30 | 40): RoomCapacityScenario => {
    const p2pUploadMbps = Number((targetStudents * 1.15).toFixed(1));
    const sfuUploadMbps = targetStudents >= 40 ? 1.5 : 1.3;
    const meetUploadMbps = 1.2;

    if (params.cloudflareReadiness.sfuReady) {
      return {
        targetStudents,
        recommendedTransport: 'cloudflare_sfu',
        p2pUploadMbps,
        sfuUploadMbps,
        meetUploadMbps,
        canHandleNow: true,
        verdictVi: `Sẵn sàng ngay bằng Cloudflare Calls SFU (Thầy chỉ upload 1 luồng ~${sfuUploadMbps} Mbps cố định cho cả ${targetStudents} học viên; 4 Bảng CAD chạy WebSocket chống nghẽn trần ${MAX_STUDENTS_PER_ROOM} HS).`,
        actionLabelVi: 'Kích hoạt Cloudflare SFU + Lớp Đông',
      };
    }

    return {
      targetStudents,
      recommendedTransport: 'google_meet_addon',
      p2pUploadMbps,
      sfuUploadMbps,
      meetUploadMbps,
      canHandleNow: true,
      verdictVi: `Sẵn sàng 0đ bằng Nhúng 4 Bảng vào Google Meet (tới 100 người, Thầy upload ~${meetUploadMbps} Mbps), HOẶC điền khóa CLOUDFLARE_CALLS_APP_ID để bật SFU nội bộ (1,000 GB/tháng miễn phí). P2P thuần ở ${targetStudents} HS sẽ cần ~${p2pUploadMbps} Mbps upload (quá tải).`,
      actionLabelVi:
        targetStudents >= 30
          ? 'Chuyển Google Meet 0đ + Bật Lớp Đông'
          : 'Chuyển Meet 0đ hoặc Bật Audio+Bảng',
    };
  };

  const scaleScenarios: RoomCapacityScenario[] = [
    buildScenario(25),
    buildScenario(30),
    buildScenario(40),
  ];

  let advisoryVi =
    'Phòng học đang vận hành dư tải. Máy chủ WebSocket đã nâng trần lên 60 học viên/phòng với cơ chế chống nghẽn bộ đệm và tự nối lại.';
  if (loadStatus === 'scale_recommended') {
    advisoryVi = `Đang có ${effectiveAudience} học viên trên P2P trực tiếp — bấm 1 chạm chuyển sang ${
      params.cloudflareReadiness.sfuReady ? 'Cloudflare SFU' : 'Google Meet 0đ'
    } + Chế độ Lớp Đông để giữ video mượt 100%.`;
  } else if (loadStatus === 'elevated') {
    advisoryVi =
      'Sĩ số cao hoặc có học viên mạng yếu — khuyến nghị bật Chế độ Lớp Đông (ưu tiên Video Thầy, tắt Cam học viên không phát biểu) để đảm bảo 0% rung lắc.';
  }

  return {
    roomId: params.roomId,
    maxStudentsPerRoom: MAX_STUDENTS_PER_ROOM,
    connectedPeers: params.connectedPeers,
    activeStudents: params.activeStudents,
    activeTeachers: params.activeTeachers,
    activeParents: params.activeParents,
    currentTransportMode: params.currentTransportMode,
    recommendedTransportMode,
    loadStatus,
    largeClassMode: params.largeClassMode,
    streamQualityPolicy: params.streamQualityPolicy,
    wsBackpressureDrops: params.wsBackpressureDrops,
    cloudflareReadiness: params.cloudflareReadiness,
    scaleScenarios,
    advisoryVi,
    updatedAt: new Date().toISOString(),
  };
}
