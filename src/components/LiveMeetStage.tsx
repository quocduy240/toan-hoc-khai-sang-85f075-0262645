import { memo, useCallback, useEffect, useRef, useState } from 'react';
import {
  Video,
  VideoOff,
  Mic,
  MicOff,
  MonitorUp,
  MonitorOff,
  Radio,
  Volume2,
  Eye,
  Users,
  PhoneOff,
  AlertCircle,
  Hand,
  ShieldAlert,
  Lock,
  Unlock,
  RotateCcw,
  CheckCircle2,
  Clock,
  VolumeX,
  Share2,
  MonitorPlay,
} from 'lucide-react';
import type { ZpdClassroomStudent } from '../data/zpdClassroomData';
import {
  DEFAULT_MIC_GOVERNANCE,
  type ClassroomPeer,
  type ClassroomRole,
  type ClientWsEvent,
  type LiveTransportMode,
  type MicGovernanceState,
  type RaisedHandEntry,
  type RoomCapacitySnapshot,
  type SfuPublishedTrackEntry,
  type StreamDropReasonCode,
  type StreamHealthSnapshot,
  type StreamQualityPreference,
  type StreamQualityTier,
  type TeacherAudioTargetScope,
  type TeacherLiveBroadcastState,
  type WebRtcSignalPayload,
  type ZpdAudioRouteState,
  type ZpdAudioRouteTarget,
} from '../types/zpdWhiteboard';
import type {
  IncomingWebRtcSignal,
  RealtimeConnectionStatus,
} from '../services/zpdRealtimeService';
import {
  publishStreamToCloudflareSfu,
  pullRemoteTracksFromCloudflareSfu,
} from '../services/cloudflareSfuClient';
import {
  RECONNECT_BACKOFF_MS,
  STREAM_QUALITY_PROFILES,
  buildRoomCapacitySnapshot,
  computeReconnectDelayMs,
  diagnoseStreamIssue,
  evaluateNextQualityTier,
} from '../utils/streamResilienceUtils';
import { StreamResilienceAndScaleBar } from './StreamResilienceAndScaleBar';

interface LiveMeetStageProps {
  roomId?: string;
  roleView: ClassroomRole;
  displayName: string;
  peers: ClassroomPeer[];
  selfPeerId: string | null;
  students: ZpdClassroomStudent[];
  liveBroadcast: TeacherLiveBroadcastState;
  micGovernance?: MicGovernanceState;
  activeStudentId?: string;
  activeStudentGrade?: string;
  activeStudentBoardId?: string;
  incomingSignal: IncomingWebRtcSignal | null;
  wsStatus?: RealtimeConnectionStatus;
  wsLatencyMs?: number | null;
  onForceReconnectWs?: () => void;
  onUpdateBroadcast: (patch: Partial<TeacherLiveBroadcastState>) => void;
  onMicCommand?: (event: ClientWsEvent) => void;
  onSendSignal: (payload: WebRtcSignalPayload) => void;
  onMediaStatusChange: (active: boolean) => void;
  onOpenLiveShare?: () => void;
  onOpenGoogleMeetAddon?: () => void;
  audioRoute?: ZpdAudioRouteState;
  sfuTracks?: SfuPublishedTrackEntry[];
  raisedHands?: RaisedHandEntry[];
  onRouteAudio?: (target: ZpdAudioRouteTarget) => void;
  onAnnounceSfuTrack?: (track: {
    sessionId: string;
    trackNames: string[];
    clusterId?: string;
    hasAudio?: boolean;
    hasVideo?: boolean;
  }) => void;
  onRemoveSfuTrack?: () => void;
  onToggleRaisedHand?: (raised: boolean, targetPeerId?: string) => void;
}

const DEFAULT_ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: 'stun:stun.l.google.com:19302' },
  ],
};

const SCOPE_LABELS: Record<TeacherAudioTargetScope, string> = {
  all: 'Phát Toàn lớp (Tất cả cấp học)',
  'board-1': 'Chỉ Bảng 1 · Lớp 5',
  'board-2': 'Chỉ Bảng 2 · Lớp 8',
  'board-3': 'Chỉ Bảng 3 · Lớp 9',
  'board-4': 'Chỉ Bảng 4 · Lớp 11',
  bridge: 'Nhóm Bảng Liên Thông Xuyên Cấp',
  private: 'Giảng riêng 1-1 với Học sinh',
};

function playSoftEmergencyChime() {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // Ignore autoplay restrictions
  }
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function LiveMeetStageInner({
  roomId = 'tks-zpd-room-1',
  roleView,
  displayName,
  peers,
  selfPeerId,
  students,
  liveBroadcast,
  micGovernance = DEFAULT_MIC_GOVERNANCE,
  activeStudentId,
  activeStudentGrade = 'Học sinh',
  activeStudentBoardId = 'board-1',
  incomingSignal,
  wsStatus = 'connected',
  wsLatencyMs = null,
  onForceReconnectWs,
  onUpdateBroadcast,
  onMicCommand,
  onSendSignal,
  onMediaStatusChange,
  onOpenLiveShare,
  onOpenGoogleMeetAddon,
  audioRoute = {
    target: 'all',
    label: 'Phát cả 4 khối (Tất cả)',
    allowedSpeakerPeerIds: [],
    updatedBy: 'Hệ thống',
    updatedAt: '',
  },
  sfuTracks = [],
  raisedHands = [],
  onRouteAudio,
  onAnnounceSfuTrack,
  onRemoveSfuTrack,
  onToggleRaisedHand,
}: LiveMeetStageProps) {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const sfuPublishPcRef = useRef<RTCPeerConnection | null>(null);
  const sfuPullPcRef = useRef<RTCPeerConnection | null>(null);
  const sfuSessionIdRef = useRef<string | null>(null);
  const lastPulledSfuKeyRef = useRef<string>('');
  const prevEmergencyIdRef = useRef<string | null>(null);
  const iceConfigRef = useRef<RTCConfiguration>(DEFAULT_ICE_CONFIG);
  const prevStatsSampleRef = useRef<{ bytes: number; ts: number }>({ bytes: 0, ts: 0 });
  const abrBadTicksRef = useRef<number>(0);
  const abrGoodTicksRef = useRef<number>(0);
  const reconnectTimerRef = useRef<number | null>(null);
  const reconnectCountdownRef = useRef<number | null>(null);
  const reconnectAttemptRef = useRef<number>(0);
  const qualityPreferenceRef = useRef<StreamQualityPreference>(
    liveBroadcast.streamQualityPolicy || 'auto'
  );
  const activeTierRef = useRef<StreamQualityTier>('720p');
  const [studentAudioUnlocked, setStudentAudioUnlocked] = useState<boolean>(roleView !== 'student');
  const [sfuActiveSessionId, setSfuActiveSessionId] = useState<string | null>(null);

  const [camOn, setCamOn] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [screenOn, setScreenOn] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [emergencyReasonDraft, setEmergencyReasonDraft] = useState('');
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [iceProviderLabel, setIceProviderLabel] = useState<string>('Cloudflare Edge STUN');
  const [preflightRttMs, setPreflightRttMs] = useState<number | null>(null);
  const [checkingPreflight, setCheckingPreflight] = useState<boolean>(false);
  const [sfuProbing, setSfuProbing] = useState<boolean>(false);
  const [sfuNotice, setSfuNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [capacitySnapshot, setCapacitySnapshot] = useState<RoomCapacitySnapshot | null>(null);
  const [streamHealth, setStreamHealth] = useState<StreamHealthSnapshot>(() => ({
    status: 'healthy',
    activeTier: '720p',
    preference: liveBroadcast.streamQualityPolicy || 'auto',
    rttMs: null,
    packetLossPct: 0,
    jitterMs: 0,
    bitrateKbps: 0,
    fps: 0,
    dropReasonCode: 'none',
    dropReasonVi: diagnoseStreamIssue({ code: 'none' }),
    reconnectAttempt: 0,
    maxReconnectAttempts: RECONNECT_BACKOFF_MS.length,
    nextReconnectSec: 0,
    lastUpdatedMs: Date.now(),
  }));
  const [remoteStreams, setRemoteStreams] = useState<
    Array<{ peerId: string; name: string; role: ClassroomRole; stream: MediaStream }>
  >([]);

  const currentTransportMode: LiveTransportMode =
    liveBroadcast.transportMode || 'p2p_cloudflare_stun';
  const largeClassMode = Boolean(liveBroadcast.largeClassMode);

  const refreshIceCredentials = useCallback(async () => {
    try {
      const r = await fetch('/api/cloudflare/turn/credentials', { method: 'POST' });
      if (!r.ok) return false;
      const json = await r.json();
      if (!json || !Array.isArray(json.iceServers) || json.iceServers.length === 0) return false;
      iceConfigRef.current = { iceServers: json.iceServers };
      setIceProviderLabel(
        json.provider === 'cloudflare_turn'
          ? 'Cloudflare TURN + SFU Ready (1TB Free)'
          : 'Cloudflare Edge STUN (Miễn phí)'
      );
      return true;
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    void refreshIceCredentials();
  }, [refreshIceCredentials]);

  const runPreflightCheck = useCallback(async () => {
    setCheckingPreflight(true);
    const t0 = performance.now();
    try {
      const ok = await refreshIceCredentials();
      const rtt = Math.max(1, Math.round(performance.now() - t0));
      setPreflightRttMs(ok ? rtt : -1);
      if (ok) {
        setStreamHealth((prev) => ({
          ...prev,
          rttMs: rtt,
          lastUpdatedMs: Date.now(),
        }));
      }
    } catch {
      setPreflightRttMs(-1);
    } finally {
      setCheckingPreflight(false);
    }
  }, [refreshIceCredentials]);

  // Apply chosen ABR tier to active RTCRtpSender encoding parameters & local video track
  const applyQualityTierToConnections = useCallback((tier: StreamQualityTier) => {
    activeTierRef.current = tier;
    const profile = STREAM_QUALITY_PROFILES[tier];

    // Toggle camera video track without disrupting Teacher Audio or 4-Board CAD
    if (localStreamRef.current) {
      localStreamRef.current.getVideoTracks().forEach((track) => {
        track.enabled = !profile.audioOnly;
        if (!profile.audioOnly && typeof track.applyConstraints === 'function') {
          void track
            .applyConstraints({
              width: { ideal: profile.idealWidth },
              height: { ideal: profile.idealHeight },
              frameRate: { ideal: profile.maxFramerate, max: profile.maxFramerate },
            })
            .catch(() => {});
        }
      });
    }

    for (const pc of peerConnectionsRef.current.values()) {
      for (const sender of pc.getSenders()) {
        if (sender.track?.kind !== 'video') continue;
        try {
          const params = sender.getParameters();
          if (!params.encodings || params.encodings.length === 0) {
            params.encodings = [{}];
          }
          params.encodings[0].active = !profile.audioOnly;
          if (!profile.audioOnly) {
            params.encodings[0].maxBitrate = profile.maxBitrateBps;
            params.encodings[0].maxFramerate = profile.maxFramerate;
            params.encodings[0].scaleResolutionDownBy = profile.scaleResolutionDownBy;
          }
          void sender.setParameters(params).catch(() => {});
        } catch {
          // Ignore browsers that restrict specific sender parameters
        }
      }
    }
  }, []);

  const clearReconnectTimers = useCallback(() => {
    if (reconnectTimerRef.current !== null) {
      window.clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = null;
    }
    if (reconnectCountdownRef.current !== null) {
      window.clearInterval(reconnectCountdownRef.current);
      reconnectCountdownRef.current = null;
    }
  }, []);

  const performIceAndMediaRecovery = useCallback(async () => {
    clearReconnectTimers();
    if (wsStatus !== 'connected') {
      onForceReconnectWs?.();
    }
    await refreshIceCredentials();

    const activePeers = Array.from(peerConnectionsRef.current.entries());
    for (const [peerId, pc] of activePeers) {
      try {
        if (typeof pc.restartIce === 'function') {
          pc.restartIce();
        }
        const offer = await pc.createOffer({ iceRestart: true });
        await pc.setLocalDescription(offer);
        onSendSignal({
          targetPeerId: peerId,
          signalType: 'offer',
          sdp: offer,
        });
      } catch {
        // Ignore individual peer restart failure; next backoff attempt will retry
      }
    }

    const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
    if (isOnline && wsStatus === 'connected') {
      reconnectAttemptRef.current = 0;
      setStreamHealth((prev) => ({
        ...prev,
        status: prev.activeTier === 'audio_only' ? 'degraded' : 'healthy',
        dropReasonCode: prev.activeTier === 'audio_only' ? 'bandwidth_congested' : 'none',
        dropReasonVi: diagnoseStreamIssue({
          code: prev.activeTier === 'audio_only' ? 'bandwidth_congested' : 'none',
          rttMs: prev.rttMs,
          packetLossPct: prev.packetLossPct,
        }),
        reconnectAttempt: 0,
        nextReconnectSec: 0,
        lastUpdatedMs: Date.now(),
      }));
    }
  }, [clearReconnectTimers, onForceReconnectWs, onSendSignal, refreshIceCredentials, wsStatus]);

  const scheduleAutoReconnect = useCallback(
    (reasonCode: StreamDropReasonCode) => {
      clearReconnectTimers();
      const attemptIdx = reconnectAttemptRef.current;
      const maxAttempts = RECONNECT_BACKOFF_MS.length;

      if (attemptIdx >= maxAttempts) {
        setStreamHealth((prev) => ({
          ...prev,
          status: 'dropped',
          dropReasonCode: reasonCode,
          dropReasonVi: diagnoseStreamIssue({
            code: reasonCode,
            rttMs: prev.rttMs,
            packetLossPct: prev.packetLossPct,
            peerCount: peers.length,
          }),
          reconnectAttempt: maxAttempts,
          nextReconnectSec: 0,
          lastUpdatedMs: Date.now(),
        }));
        return;
      }

      const delayMs = computeReconnectDelayMs(attemptIdx);
      const nextAttemptNumber = attemptIdx + 1;
      reconnectAttemptRef.current = nextAttemptNumber;
      const targetAt = Date.now() + delayMs;

      setStreamHealth((prev) => ({
        ...prev,
        status: 'reconnecting',
        dropReasonCode: reasonCode,
        dropReasonVi: diagnoseStreamIssue({
          code: reasonCode,
          rttMs: prev.rttMs,
          packetLossPct: prev.packetLossPct,
          peerCount: peers.length,
        }),
        reconnectAttempt: nextAttemptNumber,
        maxReconnectAttempts: maxAttempts,
        nextReconnectSec: Math.max(1, Math.ceil(delayMs / 1000)),
        lastUpdatedMs: Date.now(),
      }));

      reconnectCountdownRef.current = window.setInterval(() => {
        const remainSec = Math.max(0, Math.ceil((targetAt - Date.now()) / 1000));
        setStreamHealth((prev) =>
          prev.status === 'reconnecting' ? { ...prev, nextReconnectSec: remainSec } : prev
        );
      }, 1000);

      reconnectTimerRef.current = window.setTimeout(() => {
        void performIceAndMediaRecovery();
      }, delayMs);
    },
    [clearReconnectTimers, peers.length, performIceAndMediaRecovery]
  );

  // Sync teacher's shared quality policy if updated remotely
  useEffect(() => {
    if (liveBroadcast.streamQualityPolicy) {
      qualityPreferenceRef.current = liveBroadcast.streamQualityPolicy;
      if (liveBroadcast.streamQualityPolicy !== 'auto') {
        applyQualityTierToConnections(liveBroadcast.streamQualityPolicy);
      }
      setStreamHealth((prev) => ({
        ...prev,
        preference: liveBroadcast.streamQualityPolicy || 'auto',
        activeTier:
          liveBroadcast.streamQualityPolicy && liveBroadcast.streamQualityPolicy !== 'auto'
            ? liveBroadcast.streamQualityPolicy
            : prev.activeTier,
      }));
    }
  }, [liveBroadcast.streamQualityPolicy, applyQualityTierToConnections]);

  // Monitor browser offline/online events for instant drop diagnosis & immediate recovery
  useEffect(() => {
    const handleOffline = () => {
      scheduleAutoReconnect('offline');
    };
    const handleOnline = () => {
      reconnectAttemptRef.current = 0;
      void performIceAndMediaRecovery();
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [performIceAndMediaRecovery, scheduleAutoReconnect]);

  // Reflect WebSocket status into StreamHealthSnapshot
  useEffect(() => {
    if (wsStatus === 'offline') {
      setStreamHealth((prev) => ({
        ...prev,
        status: 'dropped',
        dropReasonCode: 'ws_disconnected',
        dropReasonVi: diagnoseStreamIssue({ code: 'ws_disconnected' }),
        lastUpdatedMs: Date.now(),
      }));
    } else if (wsStatus === 'reconnecting') {
      setStreamHealth((prev) => ({
        ...prev,
        status: 'reconnecting',
        dropReasonCode: 'ws_disconnected',
        dropReasonVi: diagnoseStreamIssue({ code: 'ws_disconnected' }),
        lastUpdatedMs: Date.now(),
      }));
    } else if (wsStatus === 'connected') {
      setStreamHealth((prev) =>
        prev.dropReasonCode === 'ws_disconnected'
          ? {
              ...prev,
              status: prev.activeTier === 'audio_only' ? 'degraded' : 'healthy',
              dropReasonCode: 'none',
              dropReasonVi: diagnoseStreamIssue({ code: 'none' }),
              reconnectAttempt: 0,
              nextReconnectSec: 0,
              lastUpdatedMs: Date.now(),
            }
          : prev
      );
    }
  }, [wsStatus]);

  // Fetch live server capacity & 25/30/40 scale-up scenarios (with instant client fallback)
  useEffect(() => {
    let active = true;
    const fallback = buildRoomCapacitySnapshot({
      roomId,
      connectedPeers: Math.max(1, peers.length),
      activeStudents: students.length,
      activeTeachers: peers.filter((p) => p.role === 'teacher').length || 1,
      activeParents: peers.filter((p) => p.role === 'parent').length,
      currentTransportMode,
      largeClassMode,
      streamQualityPolicy: qualityPreferenceRef.current,
      wsBackpressureDrops: 0,
      cloudflareReadiness: {
        stunFree: true,
        turnReady: iceProviderLabel.includes('TURN'),
        sfuReady: false,
        streamLiveReady: Boolean(liveBroadcast.livestreamActive),
        googleMeetReady: true,
      },
    });
    setCapacitySnapshot((prev) => prev || fallback);

    fetch(`/api/zpd/rooms/${encodeURIComponent(roomId)}/capacity`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { capacity?: RoomCapacitySnapshot } | RoomCapacitySnapshot | null) => {
        const snap =
          json && 'capacity' in json && json.capacity
            ? json.capacity
            : (json as RoomCapacitySnapshot | null);
        if (active && snap && typeof snap.maxStudentsPerRoom === 'number') {
          setCapacitySnapshot(snap);
        }
      })
      .catch(() => {
        if (active) setCapacitySnapshot(fallback);
      });

    return () => {
      active = false;
    };
  }, [
    roomId,
    peers.length,
    students.length,
    currentTransportMode,
    largeClassMode,
    iceProviderLabel,
    liveBroadcast.livestreamActive,
  ]);

  // Real WebRTC getStats() 2-second telemetry & hysteresis-guarded ABR controller
  useEffect(() => {
    const intervalId = window.setInterval(async () => {
      const activePcs = Array.from(peerConnectionsRef.current.values());
      const now = Date.now();

      if (activePcs.length === 0) {
        const fallbackRtt = wsLatencyMs ?? (preflightRttMs && preflightRttMs > 0 ? preflightRttMs : null);
        setStreamHealth((prev) => ({
          ...prev,
          rttMs: fallbackRtt,
          bitrateKbps: 0,
          fps: 0,
          packetLossPct: 0,
          jitterMs: 0,
          lastUpdatedMs: now,
        }));
        return;
      }

      let rttSum = 0;
      let rttCount = 0;
      let jitterMaxMs = 0;
      let packetsLostTotal = 0;
      let packetsRecvTotal = 0;
      let totalBytes = 0;
      let fpsMax = 0;

      for (const pc of activePcs) {
        try {
          const stats = await pc.getStats();
          stats.forEach((report) => {
            if (report.type === 'candidate-pair' && report.state === 'succeeded') {
              const rttSec = Number(report.currentRoundTripTime);
              if (Number.isFinite(rttSec) && rttSec > 0) {
                rttSum += rttSec * 1000;
                rttCount += 1;
              }
            } else if (report.type === 'remote-inbound-rtp') {
              const rttSec = Number(report.roundTripTime);
              if (Number.isFinite(rttSec) && rttSec > 0) {
                rttSum += rttSec * 1000;
                rttCount += 1;
              }
              const jitterSec = Number(report.jitter);
              if (Number.isFinite(jitterSec)) {
                jitterMaxMs = Math.max(jitterMaxMs, jitterSec * 1000);
              }
              const lost = Number(report.packetsLost || 0);
              if (lost > 0) packetsLostTotal += lost;
            } else if (report.type === 'inbound-rtp') {
              const lost = Number(report.packetsLost || 0);
              const recv = Number(report.packetsReceived || 0);
              if (lost > 0) packetsLostTotal += lost;
              if (recv > 0) packetsRecvTotal += recv;
              const bytes = Number(report.bytesReceived || 0);
              if (bytes > 0) totalBytes += bytes;
              const jitterSec = Number(report.jitter);
              if (Number.isFinite(jitterSec)) {
                jitterMaxMs = Math.max(jitterMaxMs, jitterSec * 1000);
              }
              const fps = Number(report.framesPerSecond || 0);
              if (fps > 0) fpsMax = Math.max(fpsMax, Math.round(fps));
            } else if (report.type === 'outbound-rtp') {
              const bytes = Number(report.bytesSent || 0);
              if (bytes > 0) totalBytes += bytes;
              const fps = Number(report.framesPerSecond || 0);
              if (fps > 0) fpsMax = Math.max(fpsMax, Math.round(fps));
            }
          });
        } catch {
          // Ignore transient stats read errors on closing PC
        }
      }

      const avgRttMs =
        rttCount > 0
          ? Math.round(rttSum / rttCount)
          : wsLatencyMs ?? (preflightRttMs && preflightRttMs > 0 ? preflightRttMs : null);
      const totalPackets = packetsLostTotal + packetsRecvTotal;
      const packetLossPct =
        totalPackets > 0 ? Number(((packetsLostTotal / totalPackets) * 100).toFixed(1)) : 0;
      const jitterMs = Math.round(jitterMaxMs);

      const prevSample = prevStatsSampleRef.current;
      let bitrateKbps = 0;
      if (prevSample.ts > 0 && now > prevSample.ts && totalBytes >= prevSample.bytes) {
        const dtSec = (now - prevSample.ts) / 1000;
        bitrateKbps = Math.round(((totalBytes - prevSample.bytes) * 8) / (dtSec * 1000));
      }
      prevStatsSampleRef.current = { bytes: totalBytes, ts: now };

      const decision = evaluateNextQualityTier({
        currentTier: activeTierRef.current,
        preference: qualityPreferenceRef.current,
        rttMs: avgRttMs,
        packetLossPct,
        jitterMs,
        consecutiveBad: abrBadTicksRef.current,
        consecutiveGood: abrGoodTicksRef.current,
        p2pPeerCount: activePcs.length,
        transportMode: currentTransportMode,
      });

      abrBadTicksRef.current = decision.nextBad;
      abrGoodTicksRef.current = decision.nextGood;

      if (decision.nextTier !== activeTierRef.current) {
        applyQualityTierToConnections(decision.nextTier);
      }

      const isP2pOverload =
        currentTransportMode === 'p2p_cloudflare_stun' && activePcs.length > 8;
      const nextReasonCode: StreamDropReasonCode = isP2pOverload
        ? 'p2p_overload'
        : decision.isDegraded
          ? 'bandwidth_congested'
          : 'none';

      setStreamHealth((prev) => {
        if (prev.status === 'reconnecting' || prev.status === 'dropped') {
          return {
            ...prev,
            rttMs: avgRttMs,
            packetLossPct,
            jitterMs,
            bitrateKbps,
            fps: fpsMax,
            lastUpdatedMs: now,
          };
        }
        return {
          ...prev,
          status: decision.isDegraded || isP2pOverload ? 'degraded' : 'healthy',
          activeTier: decision.nextTier,
          preference: qualityPreferenceRef.current,
          rttMs: avgRttMs,
          packetLossPct,
          jitterMs,
          bitrateKbps,
          fps: fpsMax,
          dropReasonCode: nextReasonCode,
          dropReasonVi: diagnoseStreamIssue({
            code: nextReasonCode,
            rttMs: avgRttMs,
            packetLossPct,
            peerCount: activePcs.length,
          }),
          lastUpdatedMs: now,
        };
      });
    }, 2000);

    return () => window.clearInterval(intervalId);
  }, [applyQualityTierToConnections, currentTransportMode, preflightRttMs, wsLatencyMs]);

  const isParentObserver = roleView === 'parent';
  const isTeacher = roleView === 'teacher';
  const isStudent = roleView === 'student';

  const effectiveStudentId = activeStudentId || students[0]?.id || 'stu-1';
  const isHandRaised = micGovernance.handRaiseQueue.some((h) => h.studentId === effectiveStudentId);
  const handQueuePos =
    micGovernance.handRaiseQueue.findIndex((h) => h.studentId === effectiveStudentId) + 1;

  const isEmergencyActive =
    Boolean(micGovernance.emergencySpeaker) &&
    (micGovernance.emergencySpeaker?.expiresAtMs || 0) > nowMs;
  const isSelfEmergencySpeaker =
    isEmergencyActive && micGovernance.emergencySpeaker?.studentId === effectiveStudentId;
  const isSelfGrantedByTeacher = micGovernance.allowedStudentIds.includes(effectiveStudentId);

  const studentCanSpeak =
    !isStudent ||
    !micGovernance.masterMuteStudents ||
    isSelfGrantedByTeacher ||
    isSelfEmergencySpeaker;

  const selfCooldownUntil =
    micGovernance.emergencyCooldownUntilByStudent[effectiveStudentId] || 0;
  const isManualOnlyLock = selfCooldownUntil >= 8_000_000_000_000;
  const selfCooldownRemainMs = Math.max(0, selfCooldownUntil - nowMs);
  const canTriggerEmergency =
    isStudent &&
    micGovernance.emergencyEnabled &&
    !isEmergencyActive &&
    selfCooldownRemainMs === 0;

  // Tick every 1s whenever an emergency timer or cooldown is running
  const hasAnyActiveTimer =
    Boolean(micGovernance.emergencySpeaker) ||
    Object.values(micGovernance.emergencyCooldownUntilByStudent).some(
      (ts) => ts > nowMs && ts < 8_000_000_000_000
    );

  useEffect(() => {
    if (!hasAnyActiveTimer) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasAnyActiveTimer]);

  // Play soft chime when a new emergency priority mic starts
  useEffect(() => {
    const curId = micGovernance.emergencySpeaker
      ? `${micGovernance.emergencySpeaker.studentId}-${micGovernance.emergencySpeaker.startedAtMs}`
      : null;
    if (curId && curId !== prevEmergencyIdRef.current) {
      playSoftEmergencyChime();
    }
    prevEmergencyIdRef.current = curId;
  }, [micGovernance.emergencySpeaker]);

  const stopAllTracks = useCallback(() => {
    clearReconnectTimers();
    localStreamRef.current?.getTracks().forEach((t) => t.stop());
    localStreamRef.current = null;
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    for (const pc of peerConnectionsRef.current.values()) {
      pc.close();
    }
    peerConnectionsRef.current.clear();
    if (sfuPublishPcRef.current) {
      sfuPublishPcRef.current.close();
      sfuPublishPcRef.current = null;
    }
    if (sfuPullPcRef.current) {
      sfuPullPcRef.current.close();
      sfuPullPcRef.current = null;
    }
    sfuSessionIdRef.current = null;
    lastPulledSfuKeyRef.current = '';
    setSfuActiveSessionId(null);
    onRemoveSfuTrack?.();
    setRemoteStreams([]);
    setCamOn(false);
    setMicOn(false);
    setScreenOn(false);
    onMediaStatusChange(false);
  }, [clearReconnectTimers, onMediaStatusChange, onRemoveSfuTrack]);

  // Automatically pull announced remote Cloudflare SFU tracks from teacher/students
  useEffect(() => {
    const remoteSfuTracks = sfuTracks.filter((t) => t.peerId !== selfPeerId);
    const sigKey = remoteSfuTracks
      .map((t) => `${t.peerId}:${t.sessionId}:${(t.trackNames || []).join(',')}`)
      .sort()
      .join('|');
    if (sigKey === lastPulledSfuKeyRef.current) return;
    lastPulledSfuKeyRef.current = sigKey;

    if (sfuPullPcRef.current) {
      sfuPullPcRef.current.close();
      sfuPullPcRef.current = null;
    }
    if (remoteSfuTracks.length === 0) return;

    let cancelled = false;
    void pullRemoteTracksFromCloudflareSfu(
      remoteSfuTracks,
      iceConfigRef.current.iceServers || DEFAULT_ICE_CONFIG.iceServers || [],
      (peerId, name, role, stream) => {
        if (cancelled) return;
        const safeRole: ClassroomRole =
          role === 'teacher' || role === 'parent' || role === 'principal' ? role : 'student';
        setRemoteStreams((prev) => {
          const exists = prev.some((r) => r.peerId === peerId);
          if (exists) {
            return prev.map((r) => (r.peerId === peerId ? { ...r, stream } : r));
          }
          return [...prev, { peerId, name, role: safeRole, stream }];
        });
      }
    ).then((res) => {
      if (cancelled) {
        res.pc?.close();
        return;
      }
      if (res.ok && res.pc) {
        sfuPullPcRef.current = res.pc;
      }
    });

    return () => {
      cancelled = true;
    };
  }, [sfuTracks, selfPeerId]);

  // Automatically enforce Teacher Mic Governance on Student audio tracks
  useEffect(() => {
    if (isStudent && !studentCanSpeak && micOn) {
      localStreamRef.current?.getAudioTracks().forEach((t) => t.stop());
      setMicOn(false);
      setMediaError(
        'Micro của em đã tự động tắt theo quyền điều phối của Thầy giáo (hoặc hết thời lượng Mic khẩn cấp).'
      );
    }
  }, [isStudent, studentCanSpeak, micOn]);

  // Large-Class Mode (25-40 learners): automatically pause student camera when not speaking to save 70% bandwidth
  useEffect(() => {
    if (largeClassMode && isStudent && !studentCanSpeak && camOn) {
      localStreamRef.current?.getVideoTracks().forEach((t) => t.stop());
      setCamOn(false);
      setMediaError(
        'Lớp đang bật Chế độ Lớp Đông (25–40 HS): Camera học sinh tạm tắt khi không phát biểu để ưu tiên 100% độ mượt cho Video Thầy và 4 Bảng Toán.'
      );
    }
  }, [largeClassMode, isStudent, studentCanSpeak, camOn]);

  // Automatically lock mic/cam off if user switches to Parent Silent Observer
  useEffect(() => {
    if (isParentObserver && (camOn || micOn || screenOn)) {
      stopAllTracks();
    }
  }, [isParentObserver, camOn, micOn, screenOn, stopAllTracks]);

  useEffect(() => {
    return () => {
      stopAllTracks();
    };
  }, [stopAllTracks]);

  const getOrCreatePeerConnection = useCallback(
    (targetPeerId: string, remoteName: string, remoteRole: ClassroomRole) => {
      let pc = peerConnectionsRef.current.get(targetPeerId);
      if (pc) return pc;

      pc = new RTCPeerConnection(iceConfigRef.current);
      peerConnectionsRef.current.set(targetPeerId, pc);

      const activeStream = screenStreamRef.current || localStreamRef.current;
      if (activeStream && !isParentObserver) {
        activeStream.getTracks().forEach((track) => {
          pc?.addTrack(track, activeStream);
        });
      }

      pc.onicecandidate = (ev) => {
        if (ev.candidate) {
          onSendSignal({
            targetPeerId,
            signalType: 'ice',
            candidate: ev.candidate.toJSON(),
          });
        }
      };

      pc.ontrack = (ev) => {
        const stream = ev.streams[0];
        if (!stream) return;
        setRemoteStreams((prev) => {
          const exists = prev.some((r) => r.peerId === targetPeerId);
          if (exists) {
            return prev.map((r) => (r.peerId === targetPeerId ? { ...r, stream } : r));
          }
          return [...prev, { peerId: targetPeerId, name: remoteName, role: remoteRole, stream }];
        });
      };

      pc.oniceconnectionstatechange = () => {
        const state = pc?.iceConnectionState;
        if (state === 'disconnected' || state === 'failed') {
          const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
          scheduleAutoReconnect(isOnline ? 'ice_failed_nat' : 'offline');
        } else if (state === 'connected' || state === 'completed') {
          clearReconnectTimers();
          reconnectAttemptRef.current = 0;
          setStreamHealth((prev) =>
            prev.status === 'reconnecting' || prev.status === 'dropped'
              ? {
                  ...prev,
                  status: prev.activeTier === 'audio_only' ? 'degraded' : 'healthy',
                  dropReasonCode: 'none',
                  dropReasonVi: diagnoseStreamIssue({ code: 'none' }),
                  reconnectAttempt: 0,
                  nextReconnectSec: 0,
                  lastUpdatedMs: Date.now(),
                }
              : prev
          );
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc?.connectionState === 'failed') {
          const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
          scheduleAutoReconnect(isOnline ? 'ice_failed_nat' : 'offline');
        } else if (pc?.connectionState === 'closed') {
          peerConnectionsRef.current.delete(targetPeerId);
          setRemoteStreams((prev) => prev.filter((r) => r.peerId !== targetPeerId));
        }
      };

      return pc;
    },
    [clearReconnectTimers, isParentObserver, onSendSignal, scheduleAutoReconnect]
  );

  useEffect(() => {
    if (!incomingSignal) return;
    let cancelled = false;

    async function processSignal(sig: IncomingWebRtcSignal) {
      try {
        const pc = getOrCreatePeerConnection(sig.fromPeerId, sig.fromName, sig.fromRole);
        if (sig.signalType === 'offer' && sig.sdp) {
          await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          if (!cancelled) {
            onSendSignal({
              targetPeerId: sig.fromPeerId,
              signalType: 'answer',
              sdp: answer,
            });
          }
        } else if (sig.signalType === 'answer' && sig.sdp) {
          if (pc.signalingState === 'have-local-offer') {
            await pc.setRemoteDescription(new RTCSessionDescription(sig.sdp));
          }
        } else if (sig.signalType === 'ice' && sig.candidate) {
          await pc.addIceCandidate(new RTCIceCandidate(sig.candidate));
        }
      } catch {
        // Ignore transient SDP negotiation mismatch
      }
    }

    void processSignal(incomingSignal);
    return () => {
      cancelled = true;
    };
  }, [incomingSignal, getOrCreatePeerConnection, onSendSignal]);

  async function broadcastOfferToPeers(stream: MediaStream) {
    const others = peers.filter((p) => p.peerId !== selfPeerId);
    for (const remote of others) {
      try {
        const pc = getOrCreatePeerConnection(remote.peerId, remote.displayName, remote.role);
        const existingSenders = pc.getSenders();
        stream.getTracks().forEach((track) => {
          const already = existingSenders.find((s) => s.track?.kind === track.kind);
          if (already) {
            void already.replaceTrack(track);
          } else {
            pc.addTrack(track, stream);
          }
        });
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        onSendSignal({
          targetPeerId: remote.peerId,
          signalType: 'offer',
          sdp: offer,
        });
      } catch {
        // Ignore individual peer failure
      }
    }
  }

  async function toggleCameraOrMic(kind: 'video' | 'audio') {
    if (isParentObserver) return;
    setMediaError(null);

    // Enforce Teacher Supreme Mic Authority for Students
    if (kind === 'audio' && !micOn && isStudent && !studentCanSpeak) {
      setMediaError(
        'Thầy đang giữ quyền điều phối Micro lớp học. Em hãy bấm "Giơ tay xin phát biểu" chờ Thầy duyệt, hoặc dùng nút "Mic ưu tiên khẩn cấp" nếu thật sự cần hỏi gấp!'
      );
      return;
    }

    if (kind === 'video' && camOn) {
      localStreamRef.current?.getVideoTracks().forEach((t) => t.stop());
      setCamOn(false);
      if (isTeacher) onUpdateBroadcast({ cameraOn: false });
      if (!micOn && !screenOn) onMediaStatusChange(false);
      return;
    }
    if (kind === 'audio' && micOn) {
      localStreamRef.current?.getAudioTracks().forEach((t) => t.stop());
      setMicOn(false);
      if (isTeacher) onUpdateBroadcast({ micOn: false });
      if (!camOn && !screenOn) onMediaStatusChange(false);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError(
        'Trình duyệt hiện tại không hỗ trợ Camera/Mic trực tiếp. Bạn vẫn có thể sử dụng đầy đủ Bảng Toán, Giơ tay & Điều phối lớp.'
      );
      return;
    }

    try {
      const desiredProfile = STREAM_QUALITY_PROFILES[activeTierRef.current];
      const stream = await navigator.mediaDevices.getUserMedia({
        video:
          kind === 'video'
            ? {
                width: { ideal: desiredProfile.idealWidth || 1280 },
                height: { ideal: desiredProfile.idealHeight || 720 },
                frameRate: { ideal: desiredProfile.maxFramerate || 30 },
              }
            : camOn,
        audio:
          kind === 'audio'
            ? { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
            : micOn,
      });
      localStreamRef.current?.getTracks().forEach((t) => t.stop());
      localStreamRef.current = stream;
      stream.getTracks().forEach((track) => {
        track.onended = () => {
          setStreamHealth((prev) => ({
            ...prev,
            status: 'dropped',
            dropReasonCode: 'device_track_ended',
            dropReasonVi: diagnoseStreamIssue({ code: 'device_track_ended' }),
            lastUpdatedMs: Date.now(),
          }));
        };
      });
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
      }
      const hasVid = stream.getVideoTracks().length > 0;
      const hasAud = stream.getAudioTracks().length > 0;
      setCamOn(hasVid);
      setMicOn(hasAud);
      onMediaStatusChange(true);
      if (isTeacher) onUpdateBroadcast({ cameraOn: hasVid, micOn: hasAud });
      await broadcastOfferToPeers(stream);
      applyQualityTierToConnections(activeTierRef.current);

      // Publish single uplink to Cloudflare Realtime SFU when SFU mode is active
      if (currentTransportMode === 'cloudflare_sfu') {
        if (sfuPublishPcRef.current) {
          sfuPublishPcRef.current.close();
          sfuPublishPcRef.current = null;
        }
        const pubRes = await publishStreamToCloudflareSfu(
          stream,
          iceConfigRef.current.iceServers || DEFAULT_ICE_CONFIG.iceServers || [],
          sfuSessionIdRef.current
        );
        if (pubRes.ok && pubRes.pc && pubRes.sessionId) {
          sfuPublishPcRef.current = pubRes.pc;
          sfuSessionIdRef.current = pubRes.sessionId;
          setSfuActiveSessionId(pubRes.sessionId);
          const clusterId = activeStudentBoardId.replace('board-', 'cluster-');
          const trackNames = (pubRes.publishedTracks || []).map((pt) => pt.trackName);
          if (trackNames.length > 0) {
            onAnnounceSfuTrack?.({
              sessionId: pubRes.sessionId,
              trackNames,
              clusterId: isTeacher ? 'all' : clusterId,
              hasAudio: hasAud,
              hasVideo: hasVid,
            });
          }
        }
      }
    } catch {
      setMediaError(
        'Không tìm thấy thiết bị Camera/Micro hoặc quyền trình duyệt đang bị chặn. Quyền điều phối âm thanh & Bảng Toán vẫn hoạt động đồng bộ.'
      );
    }
  }

  const handleChangeQualityPreference = useCallback(
    (pref: StreamQualityPreference) => {
      qualityPreferenceRef.current = pref;
      abrBadTicksRef.current = 0;
      abrGoodTicksRef.current = 0;
      const targetTier: StreamQualityTier = pref === 'auto' ? '720p' : pref;
      applyQualityTierToConnections(targetTier);
      setStreamHealth((prev) => ({
        ...prev,
        preference: pref,
        activeTier: targetTier,
        status: targetTier === 'audio_only' ? 'degraded' : 'healthy',
        dropReasonCode: targetTier === 'audio_only' ? 'bandwidth_congested' : 'none',
        dropReasonVi:
          targetTier === 'audio_only'
            ? 'Đang ở chế độ Chỉ Audio (32 kbps) + 100% Bảng CAD theo lựa chọn chủ động để tối ưu đường truyền yếu.'
            : diagnoseStreamIssue({ code: 'none' }),
        lastUpdatedMs: Date.now(),
      }));
      if (isTeacher) {
        onUpdateBroadcast({ streamQualityPolicy: pref });
      }
    },
    [applyQualityTierToConnections, isTeacher, onUpdateBroadcast]
  );

  const handleActivateCloudflareSfu = useCallback(async () => {
    setSfuProbing(true);
    setSfuNotice(null);
    try {
      const resp = await fetch('/api/cloudflare/sfu/session', { method: 'POST' });
      const data = await resp.json();
      if (resp.ok && data?.ok && data?.configured) {
        onUpdateBroadcast({
          transportMode: 'cloudflare_sfu',
          largeClassMode: students.length >= 20 ? true : liveBroadcast.largeClassMode,
        });
        setSfuNotice({
          tone: 'ok',
          text: `Đã kích hoạt Cloudflare Calls SFU (Phiên ${String(data.sessionId || '').slice(0, 10)}...). Thầy chỉ cần upload 1 luồng duy nhất ~1.3–1.5 Mbps cho 25–40 học viên.`,
        });
      } else {
        setSfuNotice({
          tone: 'warn',
          text:
            data?.error ||
            'Máy chủ chưa cấu hình CLOUDFLARE_CALLS_APP_ID / SECRET. Thầy có thể bấm "Mở Google Meet 0đ" ngay để dạy mượt 25–40–100 học viên miễn phí mà không gián đoạn lớp!',
        });
      }
    } catch {
      setSfuNotice({
        tone: 'warn',
        text: 'Không thể kết nối tới cổng Cloudflare Calls SFU lúc này. Hãy dùng ngay "Mở Google Meet 0đ" hoặc bật "Chế độ Lớp Đông" để đảm bảo lớp học mượt mà.',
      });
    } finally {
      setSfuProbing(false);
    }
  }, [liveBroadcast.largeClassMode, onUpdateBroadcast, students.length]);

  const handleSwitchToGoogleMeet = useCallback(() => {
    if (isTeacher) {
      onUpdateBroadcast({
        transportMode: 'google_meet_addon',
        largeClassMode: true,
      });
    }
    setSfuNotice({
      tone: 'ok',
      text: 'Đã chuyển sang chế độ Nhúng 4 Bảng Web vào Google Meet 0đ (hỗ trợ 25–40–100 học viên mượt mà, Thầy upload chỉ ~1.2 Mbps).',
    });
    onOpenGoogleMeetAddon?.();
  }, [isTeacher, onOpenGoogleMeetAddon, onUpdateBroadcast]);

  async function toggleScreenShare() {
    if (isParentObserver) return;
    setMediaError(null);
    if (screenOn) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenOn(false);
      if (localVideoRef.current) localVideoRef.current.srcObject = localStreamRef.current;
      if (isTeacher) onUpdateBroadcast({ screenSharing: false });
      return;
    }

    if (!navigator.mediaDevices?.getDisplayMedia) {
      setMediaError('Trình duyệt không hỗ trợ Chia sẻ màn hình trong khung này.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      screenStreamRef.current = stream;
      setScreenOn(true);
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;
      onMediaStatusChange(true);
      if (isTeacher) onUpdateBroadcast({ screenSharing: true });
      stream.getVideoTracks()[0].onended = () => {
        setScreenOn(false);
        if (isTeacher) onUpdateBroadcast({ screenSharing: false });
      };
      await broadcastOfferToPeers(stream);
    } catch {
      setMediaError('Đã hủy hoặc chưa cấp quyền Chia sẻ màn hình.');
    }
  }

  const privateTargetStudent = students.find((s) => s.id === liveBroadcast.privateStudentId);

  // Map student's assigned board (board-1..board-4) to ZPD audio cluster (cluster-1..cluster-4)
  const studentClusterId = activeStudentBoardId.startsWith('board-')
    ? (`cluster-${activeStudentBoardId.slice('board-'.length)}` as ZpdAudioRouteTarget)
    : 'cluster-1';
  const studentHearsTeacher =
    !isStudent ||
    audioRoute.target === 'all' ||
    audioRoute.target === studentClusterId ||
    audioRoute.target === 'bridge';
  const isSelfHandRaisedLive = Boolean(
    selfPeerId && raisedHands.some((h) => h.peerId === selfPeerId)
  );

  const AUDIO_ROUTE_OPTIONS: Array<{ id: ZpdAudioRouteTarget; label: string; scope: TeacherAudioTargetScope }> = [
    { id: 'all', label: 'Cả 4 khối', scope: 'all' },
    { id: 'cluster-1', label: 'Bảng 1', scope: 'board-1' },
    { id: 'cluster-2', label: 'Bảng 2', scope: 'board-2' },
    { id: 'cluster-3', label: 'Bảng 3', scope: 'board-3' },
    { id: 'cluster-4', label: 'Bảng 4', scope: 'board-4' },
    { id: 'bridge', label: 'Cứu trợ ZPD', scope: 'bridge' },
  ];

  const handleUnlockStudentAudio = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        void ctx.resume().then(() => ctx.close()).catch(() => {});
      }
    } catch {
      // Ignore if AudioContext unavailable
    }
    setStudentAudioUnlocked(true);
  };

  // Cooldown list for Teacher to unlock a student's 2nd emergency turn anytime
  const lockedEmergencyStudents = Object.entries(micGovernance.emergencyCooldownUntilByStudent)
    .filter(([, until]) => until > nowMs)
    .map(([studentId, until]) => {
      const stu = students.find((s) => s.id === studentId);
      return {
        studentId,
        name: stu?.name || studentId,
        grade: stu?.grade || '',
        until,
      };
    });

  return (
    <section className="rounded-xl bg-[#0F2D52] text-white border border-[#163B6B] overflow-hidden">
      {/* Row 1: Room Header & Media Controls */}
      <div className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 border-b border-white/10">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <div className="inline-flex items-center gap-2 text-xs font-semibold">
            <Radio className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span className="font-display text-sm font-bold text-white">
              Phòng Trực Tuyến · Điều phối Micro Chủ động
            </span>
          </div>
          <span aria-hidden="true" className="text-white/25">
            ·
          </span>
          <span className="text-xs text-slate-200 inline-flex items-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
            <span>
              Kênh giảng:{' '}
              <strong className="text-amber-300">
                {liveBroadcast.audioScope === 'private' && privateTargetStudent
                  ? `Giảng riêng 1-1: ${privateTargetStudent.name} (${privateTargetStudent.grade})`
                  : SCOPE_LABELS[liveBroadcast.audioScope]}
              </strong>
            </span>
          </span>
        </div>

        {/* Media Controls or Parent Silent Observer Lock */}
        {isParentObserver ? (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white/10 border border-white/20 text-xs font-semibold text-amber-200">
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Phụ huynh Dự thính im lặng (Tự khóa Mic & Camera — không làm gián đoạn lớp)</span>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void toggleCameraOrMic('video')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                camOn
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {camOn ? (
                <Video className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <VideoOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{camOn ? 'Tắt Cam' : 'Bật Cam'}</span>
            </button>

            <button
              type="button"
              onClick={() => void toggleCameraOrMic('audio')}
              title={
                isStudent && !studentCanSpeak
                  ? 'Thầy đang khóa Mic lớp — hãy Giơ tay chờ Thầy cấp phép hoặc dùng Mic khẩn cấp'
                  : 'Bật/tắt Micro'
              }
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                micOn
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : isStudent && !studentCanSpeak
                    ? 'bg-slate-700/70 text-slate-300 border border-white/15'
                    : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {micOn ? (
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              ) : isStudent && !studentCanSpeak ? (
                <Lock className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
              ) : (
                <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {micOn
                  ? 'Tắt Mic'
                  : isStudent && !studentCanSpeak
                    ? 'Mic đang chờ Thầy cấp'
                    : 'Bật Mic'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => void toggleScreenShare()}
              className={`h-8 px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                screenOn
                  ? 'bg-[#C8102E] text-white'
                  : 'bg-white/10 hover:bg-white/20 text-white'
              }`}
            >
              {screenOn ? (
                <MonitorOff className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <MonitorUp className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{screenOn ? 'Dừng Chia sẻ' : 'Chia sẻ màn hình'}</span>
            </button>

            {(camOn || micOn || screenOn) && (
              <button
                type="button"
                onClick={stopAllTracks}
                className="h-8 px-2.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <PhoneOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Ngắt</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* 4-GRADE ZPD AUDIO ROUTER BAR (TEACHER) & ZERO-FRICTION ENTRY BAR (STUDENT) */}
      <div className="px-4 py-2.5 bg-[#0A2240] border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5">
        {isTeacher ? (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-300 mr-1 whitespace-nowrap">
              Định tuyến giọng 4 khối:
            </span>
            {AUDIO_ROUTE_OPTIONS.map((opt) => {
              const active = audioRoute.target === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    onRouteAudio?.(opt.id);
                    onUpdateBroadcast({ audioScope: opt.scope });
                  }}
                  className={`h-8 px-2.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap border ${
                    active
                      ? 'bg-[#C8102E] border-[#E02442] text-white'
                      : 'bg-white/5 border-white/15 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
            {sfuActiveSessionId && (
              <span className="ml-1 text-[11px] font-medium text-emerald-300 tabular-nums whitespace-nowrap">
                · SFU Live ({sfuTracks.length} luồng)
              </span>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5 w-full justify-between">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {studentHearsTeacher ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-300 font-semibold">
                  <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    {audioRoute.target === 'all'
                      ? 'Đang nghe Thầy giảng chung cả 4 khối'
                      : `Đang nghe Thầy kèm trực tiếp (${AUDIO_ROUTE_OPTIONS.find((o) => o.id === audioRoute.target)?.label || audioRoute.target})`}
                  </span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-amber-200 font-medium">
                  <VolumeX className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>
                    Thầy đang giảng riêng cho{' '}
                    {AUDIO_ROUTE_OPTIONS.find((o) => o.id === audioRoute.target)?.label || audioRoute.target} ·
                    Âm thanh tự tách để em tập trung làm bài
                  </span>
                </span>
              )}
            </div>

            {isStudent && (
              <div className="flex flex-wrap items-center gap-2">
                {!studentAudioUnlocked && (
                  <button
                    type="button"
                    onClick={handleUnlockStudentAudio}
                    className="min-h-[44px] px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Volume2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Bật âm thanh nghe Thầy giảng</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onToggleRaisedHand?.(!isSelfHandRaisedLive)}
                  className={`min-h-[44px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap border ${
                    isSelfHandRaisedLive
                      ? 'bg-amber-500 border-amber-400 text-slate-950'
                      : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                  }`}
                >
                  <Hand className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{isSelfHandRaisedLive ? 'Đã giơ tay (Bấm để hạ)' : 'Giơ tay phát biểu'}</span>
                </button>
              </div>
            )}
          </div>
        )}

        {isTeacher && raisedHands.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="text-amber-300 font-semibold tabular-nums whitespace-nowrap">
              Giơ tay ({raisedHands.length}):
            </span>
            {raisedHands.slice(0, 4).map((h) => (
              <span
                key={h.peerId}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-amber-500/15 border border-amber-400/35 text-amber-100"
              >
                <span className="font-medium">{h.displayName}</span>
                {h.clusterId && <span className="text-amber-300/80">· {h.clusterId.replace('cluster-', 'Bảng ')}</span>}
                <button
                  type="button"
                  onClick={() => onToggleRaisedHand?.(false, h.peerId)}
                  className="text-[11px] underline text-white hover:text-amber-200 cursor-pointer"
                >
                  Hạ tay
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* REAL-TIME STREAM HEALTH, 4-TIER ABR, DROP DIAGNOSIS & 25-30-40 SCALE-UP BAR */}
      <StreamResilienceAndScaleBar
        isTeacher={isTeacher}
        wsStatus={wsStatus}
        health={streamHealth}
        capacity={capacitySnapshot}
        currentTransportMode={currentTransportMode}
        largeClassMode={largeClassMode}
        iceProviderLabel={iceProviderLabel}
        checkingPreflight={checkingPreflight}
        sfuProbing={sfuProbing}
        sfuNotice={sfuNotice}
        onDismissSfuNotice={() => setSfuNotice(null)}
        onRunPreflight={() => void runPreflightCheck()}
        onChangeQualityPreference={handleChangeQualityPreference}
        onReconnectNow={() => {
          reconnectAttemptRef.current = 0;
          void performIceAndMediaRecovery();
        }}
        onActivateSfu={() => void handleActivateCloudflareSfu()}
        onSwitchToGoogleMeet={handleSwitchToGoogleMeet}
        onSwitchToP2p={() => {
          onUpdateBroadcast({ transportMode: 'p2p_cloudflare_stun' });
          setSfuNotice(null);
        }}
        onToggleLargeClassMode={(enabled) =>
          onUpdateBroadcast({ largeClassMode: enabled })
        }
      />

      {/* GOOGLE MEET 0Đ QUICK EMBED & MULTI-PLATFORM LIVESTREAM GOVERNANCE */}
      <div className="px-4 py-1.5 bg-[#0C2647] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          {onOpenGoogleMeetAddon && (
            <button
              type="button"
              onClick={handleSwitchToGoogleMeet}
              className="h-6 px-2.5 rounded bg-emerald-600/90 hover:bg-emerald-500 text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <MonitorPlay className="w-3 h-3" aria-hidden="true" />
              <span>Nhúng 4 Bảng vào Google Meet (0đ · 25–100 HS)</span>
            </button>
          )}
          {largeClassMode && (
            <span className="px-2 py-0.5 rounded bg-sky-500/20 border border-sky-300/35 text-sky-200 font-semibold">
              Chế độ Lớp Đông đang bật (Ưu tiên Video Thầy & 4 Bảng CAD)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {isTeacher ? (
            <>
              <button
                type="button"
                onClick={() =>
                  onUpdateBroadcast({
                    livestreamActive: !liveBroadcast.livestreamActive,
                    hideStudentsInLivestream: liveBroadcast.hideStudentsInLivestream ?? true,
                  })
                }
                className={`h-6 px-2.5 rounded font-bold inline-flex items-center gap-1 cursor-pointer ${
                  liveBroadcast.livestreamActive
                    ? 'bg-[#C8102E] text-white'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                }`}
              >
                <Radio className="w-3 h-3" aria-hidden="true" />
                <span>
                  {liveBroadcast.livestreamActive
                    ? 'Đang Live Đa Nền Tảng (YT/FB/Zalo)'
                    : 'Bật Livestream Đa Nền Tảng'}
                </span>
              </button>

              <select
                aria-label="Quyền Học sinh và Phụ huynh chia sẻ buổi Live"
                value={liveBroadcast.publicSharePolicy || 'locked'}
                onChange={(e) =>
                  onUpdateBroadcast({
                    publicSharePolicy: e.target.value as 'locked' | 'public_watch' | 'public_affiliate',
                  })
                }
                className="h-6 px-2 rounded bg-white/10 border border-white/20 text-white text-[11px] font-semibold focus:outline-none cursor-pointer"
              >
                <option value="locked" className="text-[#0F2D52]">
                  Chia sẻ Live: Khóa (Nội bộ)
                </option>
                <option value="public_watch" className="text-[#0F2D52]">
                  Cho HS/PH chia sẻ Live (Ẩn HS)
                </option>
                <option value="public_affiliate" className="text-[#0F2D52]">
                  Cho chia sẻ + Mã giới thiệu
                </option>
              </select>
            </>
          ) : (
            (liveBroadcast.publicSharePolicy === 'public_watch' ||
              liveBroadcast.publicSharePolicy === 'public_affiliate') &&
            onOpenLiveShare && (
              <button
                type="button"
                onClick={onOpenLiveShare}
                className="h-7 px-3 rounded-md bg-[#C8102E] hover:bg-[#A30D25] text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {liveBroadcast.publicSharePolicy === 'public_affiliate'
                    ? 'Chia sẻ Live của Thầy (Kèm mã giới thiệu)'
                    : 'Chia sẻ buổi Live của Thầy (Zalo · FB)'}
                </span>
              </button>
            )
          )}
        </div>
      </div>

      {/* ACTIVE EMERGENCY PRIORITY MIC BANNER (VISIBLE TO ENTIRE CLASSROOM) */}
      {isEmergencyActive && micGovernance.emergencySpeaker && (
        <div className="px-4 py-2.5 bg-[#C8102E] text-white border-b border-red-300/30 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" aria-hidden="true" />
            <span className="font-bold">
              MIC ƯU TIÊN KHẨN CẤP: {micGovernance.emergencySpeaker.studentName} (
              {micGovernance.emergencySpeaker.grade})
            </span>
            {micGovernance.emergencySpeaker.reason && (
              <span className="text-red-100 truncate">
                — “{micGovernance.emergencySpeaker.reason}”
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="px-2 py-0.5 rounded bg-black/30 font-mono font-bold text-amber-200 tabular-nums">
              Tự trả Mic Thầy sau{' '}
              {Math.max(
                0,
                Math.ceil((micGovernance.emergencySpeaker.expiresAtMs - nowMs) / 1000)
              )}
              s
            </span>
            {isTeacher && onMicCommand && (
              <button
                type="button"
                onClick={() =>
                  onMicCommand({
                    type: 'mic:teacher_revoke_student',
                    payload: { studentId: micGovernance.emergencySpeaker!.studentId },
                  })
                }
                className="px-2.5 py-1 rounded bg-white text-[#C8102E] hover:bg-slate-100 font-bold whitespace-nowrap cursor-pointer"
              >
                Thu hồi Mic ngay
              </button>
            )}
          </div>
        </div>
      )}

      {/* TEACHER SUPREME MICROPHONE GOVERNANCE & AUDIENCE ORCHESTRATION */}
      {isTeacher && (
        <div className="px-4 py-2.5 bg-[#163B6B]/75 border-b border-white/10 space-y-2.5 text-xs">
          {/* Row A: Teacher Master Mic Governance Controls */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-amber-200 inline-flex items-center gap-1 mr-1">
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Điều phối Micro (Quyền Thầy):</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  onMicCommand?.({
                    type: 'mic:teacher_set_policy',
                    payload: { masterMuteStudents: !micGovernance.masterMuteStudents },
                  })
                }
                className={`h-7 px-2.5 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                  micGovernance.masterMuteStudents
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-500 text-slate-950'
                }`}
              >
                {micGovernance.masterMuteStudents ? (
                  <>
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    <span>Trật tự: HS giơ tay mới nói</span>
                  </>
                ) : (
                  <>
                    <Unlock className="w-3 h-3" aria-hidden="true" />
                    <span>Đang mở Mic tự do cả lớp</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onMicCommand?.({ type: 'mic:teacher_mute_all' })}
                className="h-7 px-2.5 rounded-md bg-[#C8102E] hover:bg-[#A30D25] text-white font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <VolumeX className="w-3 h-3" aria-hidden="true" />
                <span>Tắt toàn bộ Mic HS</span>
              </button>
            </div>

            {/* Teacher Quick Cooldown & Emergency Settings */}
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <label className="inline-flex items-center gap-1 text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={micGovernance.emergencyEnabled}
                  onChange={(e) =>
                    onMicCommand?.({
                      type: 'mic:teacher_set_policy',
                      payload: { emergencyEnabled: e.target.checked },
                    })
                  }
                />
                <span>Cho phép Mic khẩn</span>
              </label>

              <label className="inline-flex items-center gap-1 text-slate-200">
                <Clock className="w-3 h-3 text-amber-300" aria-hidden="true" />
                <span>Hồi quyền:</span>
                <select
                  aria-label="Thời gian hồi quyền Mic khẩn cấp"
                  value={micGovernance.emergencyCooldownMinutes}
                  onChange={(e) =>
                    onMicCommand?.({
                      type: 'mic:teacher_set_policy',
                      payload: { emergencyCooldownMinutes: Number(e.target.value) },
                    })
                  }
                  className="h-7 px-1.5 rounded bg-white text-[#0F2D52] font-semibold"
                >
                  <option value={3}>3 phút</option>
                  <option value={5}>5 phút</option>
                  <option value={10}>10 phút</option>
                  <option value={15}>15 phút</option>
                  <option value={0}>Chỉ Thầy mở lại</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1 text-slate-200">
                <span>Nói khẩn:</span>
                <select
                  aria-label="Thời lượng tối đa mỗi lượt Mic khẩn cấp"
                  value={micGovernance.emergencyMaxDurationSec}
                  onChange={(e) =>
                    onMicCommand?.({
                      type: 'mic:teacher_set_policy',
                      payload: { emergencyMaxDurationSec: Number(e.target.value) },
                    })
                  }
                  className="h-7 px-1.5 rounded bg-white text-[#0F2D52] font-semibold"
                >
                  <option value={15}>15 giây</option>
                  <option value={20}>20 giây</option>
                  <option value={30}>30 giây</option>
                </select>
              </label>
            </div>
          </div>

          {/* Row B: Hand-Raise Queue, Granted Mics, & Emergency Cooldown Reset */}
          {(micGovernance.handRaiseQueue.length > 0 ||
            micGovernance.allowedStudentIds.length > 0 ||
            lockedEmergencyStudents.length > 0) && (
            <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-white/10">
              {micGovernance.handRaiseQueue.map((h, idx) => (
                <div
                  key={h.studentId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-300/50 text-amber-100"
                >
                  <Hand className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                  <span className="font-semibold">
                    #{idx + 1} {h.studentName} ({h.grade})
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onMicCommand?.({
                        type: 'mic:teacher_grant_student',
                        payload: { studentId: h.studentId, studentName: h.studentName },
                      })
                    }
                    className="px-2 py-0.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[10px] font-bold cursor-pointer whitespace-nowrap"
                  >
                    Cấp Mic
                  </button>
                </div>
              ))}

              {micGovernance.allowedStudentIds.map((sid) => {
                const stu = students.find((s) => s.id === sid);
                return (
                  <div
                    key={sid}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/25 border border-emerald-300/50 text-emerald-100"
                  >
                    <Mic className="w-3.5 h-3.5 text-emerald-300 shrink-0" aria-hidden="true" />
                    <span className="font-semibold">{stu?.name || sid} đang có Mic</span>
                    <button
                      type="button"
                      onClick={() =>
                        onMicCommand?.({
                          type: 'mic:teacher_revoke_student',
                          payload: { studentId: sid },
                        })
                      }
                      className="px-2 py-0.5 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white text-[10px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      Thu hồi
                    </button>
                  </div>
                );
              })}

              {lockedEmergencyStudents.map((item) => (
                <div
                  key={item.studentId}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 border border-white/20 text-slate-200"
                >
                  <Clock className="w-3 h-3 text-amber-300 shrink-0" aria-hidden="true" />
                  <span className="text-[11px]">
                    {item.name}:{' '}
                    {item.until >= 8_000_000_000_000
                      ? 'Đã hết 1 lượt khẩn'
                      : `Hồi sau ${formatCountdown(item.until - nowMs)}`}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onMicCommand?.({
                        type: 'mic:teacher_reset_emergency',
                        payload: { studentId: item.studentId },
                      })
                    }
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white text-[#0F2D52] hover:bg-amber-100 text-[10px] font-bold cursor-pointer whitespace-nowrap"
                    title="Cho phép học sinh này có thêm lượt Mic khẩn cấp ngay mà không cần đợi hết giờ chờ"
                  >
                    <RotateCcw className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>Cấp lại lượt khẩn</span>
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Row C: Multi-Class Audio Routing Scope */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-slate-200 mr-1">Phạm vi giảng & âm thanh:</span>
              {(
                [
                  ['all', 'Toàn lớp'],
                  ['board-1', 'Bảng 1 (L5)'],
                  ['board-2', 'Bảng 2 (L8)'],
                  ['board-3', 'Bảng 3 (L9)'],
                  ['board-4', 'Bảng 4 (L11)'],
                  ['bridge', 'Bảng Liên thông'],
                  ['private', 'Nói riêng 1-1'],
                ] as Array<[TeacherAudioTargetScope, string]>
              ).map(([scopeKey, label]) => (
                <button
                  key={scopeKey}
                  type="button"
                  onClick={() =>
                    onUpdateBroadcast({
                      audioScope: scopeKey,
                      privateStudentId:
                        scopeKey === 'private'
                          ? liveBroadcast.privateStudentId || students[0]?.id || null
                          : null,
                    })
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold cursor-pointer whitespace-nowrap transition-colors ${
                    liveBroadcast.audioScope === scopeKey
                      ? 'bg-white text-[#0F2D52]'
                      : 'bg-white/10 text-slate-200 hover:bg-white/20'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {liveBroadcast.audioScope === 'private' && (
              <select
                aria-label="Chọn học sinh nói riêng 1-1"
                value={liveBroadcast.privateStudentId || students[0]?.id || ''}
                onChange={(e) =>
                  onUpdateBroadcast({
                    audioScope: 'private',
                    privateStudentId: e.target.value,
                  })
                }
                className="h-7 px-2.5 rounded-md bg-white text-[#0F2D52] text-xs font-semibold"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    1-1: {s.name} ({s.grade})
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      )}

      {/* STUDENT ACTIVE MICROPHONE, HAND-RAISE & 1-TIME EMERGENCY PRIORITY BAR */}
      {isStudent && (
        <div className="px-4 py-2.5 bg-[#163B6B]/75 border-b border-white/10 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {studentCanSpeak ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-200">
                <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                <span>
                  {isSelfEmergencySpeaker
                    ? `Em đang dùng Mic ưu tiên khẩn cấp (còn ${Math.max(
                        0,
                        Math.ceil((micGovernance.emergencySpeaker!.expiresAtMs - nowMs) / 1000)
                      )}s) — hãy nói ngắn gọn nhé!`
                    : 'Thầy đã cho phép mở Micro — em có thể bấm "Bật Mic" ở trên để phát biểu.'}
                </span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-slate-200">
                <Lock className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
                <span>
                  Thầy đang giữ quyền điều phối Micro. Muốn phát biểu, em hãy{' '}
                  <strong className="text-amber-200">Giơ tay chờ Thầy gọi</strong> nhé.
                </span>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Hand Raise Button */}
            <button
              type="button"
              onClick={() => {
                if (!onMicCommand) return;
                if (isHandRaised) {
                  onMicCommand({
                    type: 'mic:student_lower_hand',
                    payload: { studentId: effectiveStudentId },
                  });
                } else {
                  onMicCommand({
                    type: 'mic:student_raise_hand',
                    payload: {
                      studentId: effectiveStudentId,
                      studentName: displayName,
                      grade: activeStudentGrade,
                      boardId: activeStudentBoardId,
                    },
                  });
                }
              }}
              className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                isHandRaised
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-white text-[#0F2D52] hover:bg-slate-100'
              }`}
            >
              <Hand className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isHandRaised
                  ? `Đang giơ tay (#${handQueuePos}) · Bấm hạ tay`
                  : 'Giơ tay xin phát biểu'}
              </span>
            </button>

            {/* 1-Time Emergency Priority Mic Controls */}
            {micGovernance.emergencyEnabled && (
              <div className="flex items-center gap-1.5">
                {canTriggerEmergency && (
                  <input
                    type="text"
                    value={emergencyReasonDraft}
                    onChange={(e) => setEmergencyReasonDraft(e.target.value)}
                    placeholder="Lý do khẩn (tuỳ chọn)..."
                    className="hidden md:block h-8 w-44 px-2.5 rounded-lg bg-white/15 border border-white/25 text-white placeholder:text-slate-300 text-[11px] focus:outline-none focus:bg-white/20"
                  />
                )}
                <button
                  type="button"
                  disabled={!canTriggerEmergency}
                  onClick={() => {
                    onMicCommand?.({
                      type: 'mic:student_trigger_emergency',
                      payload: {
                        studentId: effectiveStudentId,
                        studentName: displayName,
                        grade: activeStudentGrade,
                        reason: emergencyReasonDraft.trim() || 'Em cần hỏi gấp ý đang giảng ạ',
                      },
                    });
                    setEmergencyReasonDraft('');
                  }}
                  title={
                    canTriggerEmergency
                      ? `Giành mic khẩn cấp 1 lần (${micGovernance.emergencyMaxDurationSec}s). Sau đó sẽ khóa ${
                          micGovernance.emergencyCooldownMinutes > 0
                            ? `${micGovernance.emergencyCooldownMinutes} phút`
                            : 'tới khi Thầy cho phép lượt 2'
                        }.`
                      : 'Chưa thể bấm Mic khẩn cấp lúc này'
                  }
                  className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap ${
                    canTriggerEmergency
                      ? 'bg-[#C8102E] hover:bg-[#A30D25] text-white cursor-pointer shadow-sm'
                      : 'bg-white/10 text-slate-300 border border-white/15 cursor-not-allowed'
                  }`}
                >
                  <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {isSelfEmergencySpeaker
                      ? `Đang nói ưu tiên (${Math.max(
                          0,
                          Math.ceil((micGovernance.emergencySpeaker!.expiresAtMs - nowMs) / 1000)
                        )}s)`
                      : selfCooldownRemainMs > 0
                        ? isManualOnlyLock
                          ? 'Đã dùng lượt khẩn · Chờ Thầy mở lại'
                          : `Hồi Mic khẩn: ${formatCountdown(selfCooldownRemainMs)}`
                        : `Nói ưu tiên khẩn cấp (1 lượt · ${micGovernance.emergencyMaxDurationSec}s)`}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Video & Presence Strip */}
      <div className="px-4 py-3 flex flex-wrap items-center gap-3">
        {(camOn || screenOn) && (
          <div className="w-44 h-24 rounded-lg overflow-hidden border border-white/20 bg-slate-900 relative shrink-0">
            <video
              ref={localVideoRef}
              autoPlay
              muted
              playsInline
              className="w-full h-full object-cover"
            />
            <span className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-[10px] text-white font-medium">
              {displayName} {screenOn ? '(Màn hình)' : '(Bạn)'}
            </span>
          </div>
        )}

        {remoteStreams.map((rs) => {
          const shouldMuteRemote =
            isStudent && (!studentAudioUnlocked || (rs.role === 'teacher' && !studentHearsTeacher));
          return (
            <RemoteVideoTile
              key={rs.peerId}
              name={rs.name}
              stream={rs.stream}
              muted={shouldMuteRemote}
              isolatedNote={
                isStudent && rs.role === 'teacher' && !studentHearsTeacher
                  ? 'Đang tách âm khối khác'
                  : undefined
              }
            />
          );
        })}

        <div className="flex-1 min-w-[220px] flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-slate-300 font-medium">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="tabular-nums">Trong phòng ({peers.length}):</span>
            </span>
            {peers.slice(0, 8).map((p) => (
              <span
                key={p.peerId}
                className="px-2 py-0.5 rounded bg-white/10 text-[11px] text-slate-100 whitespace-nowrap"
              >
                {p.displayName} ·{' '}
                {p.role === 'teacher'
                  ? 'GV'
                  : p.role === 'parent'
                    ? 'PH Dự thính'
                    : p.role === 'principal'
                      ? 'Hiệu trưởng'
                      : 'HS'}
              </span>
            ))}
          </div>
          {micGovernance.lastEventNote && (
            <span className="text-[11px] text-amber-200/90 truncate max-w-full">
              {micGovernance.lastEventNote}
            </span>
          )}
        </div>
      </div>

      {mediaError && (
        <div className="px-4 py-2 bg-amber-950/60 border-t border-amber-400/30 text-amber-100 text-xs flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>{mediaError}</span>
          </span>
          <button
            type="button"
            onClick={() => setMediaError(null)}
            className="underline text-[11px] cursor-pointer"
          >
            Đóng
          </button>
        </div>
      )}
    </section>
  );
}

export const LiveMeetStage = memo(LiveMeetStageInner);

function RemoteVideoTile({
  name,
  stream,
  muted = false,
  isolatedNote,
}: {
  name: string;
  stream: MediaStream;
  muted?: boolean;
  isolatedNote?: string;
}) {
  const ref = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    if (ref.current) ref.current.srcObject = stream;
  }, [stream]);

  return (
    <div className="w-44 h-24 rounded-lg overflow-hidden border border-emerald-400/40 bg-slate-900 relative shrink-0">
      <video ref={ref} autoPlay playsInline muted={muted} className="w-full h-full object-cover" />
      <span className="absolute bottom-1 left-1.5 px-1.5 py-0.5 rounded bg-black/65 text-[10px] text-white font-medium">
        {name}
      </span>
      {isolatedNote && (
        <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-amber-950/85 text-[9px] text-amber-200 font-semibold">
          {isolatedNote}
        </span>
      )}
    </div>
  );
}
