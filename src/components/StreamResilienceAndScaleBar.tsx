import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cloud,
  Gauge,
  Headphones,
  MonitorPlay,
  RefreshCw,
  Server,
  ShieldCheck,
  Users,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import type {
  LiveTransportMode,
  RoomCapacitySnapshot,
  StreamHealthSnapshot,
  StreamQualityPreference,
} from '../types/zpdWhiteboard';
import type { RealtimeConnectionStatus } from '../services/zpdRealtimeService';
import {
  MAX_STUDENTS_PER_ROOM,
  P2P_SAFE_PEER_THRESHOLD,
  STREAM_QUALITY_PROFILES,
  TRANSPORT_MODE_LABELS,
} from '../utils/streamResilienceUtils';

interface StreamResilienceAndScaleBarProps {
  isTeacher: boolean;
  wsStatus: RealtimeConnectionStatus;
  health: StreamHealthSnapshot;
  capacity: RoomCapacitySnapshot | null;
  currentTransportMode: LiveTransportMode;
  largeClassMode: boolean;
  iceProviderLabel: string;
  checkingPreflight: boolean;
  sfuProbing: boolean;
  sfuNotice: { tone: 'ok' | 'warn'; text: string } | null;
  onDismissSfuNotice: () => void;
  onRunPreflight: () => void;
  onChangeQualityPreference: (pref: StreamQualityPreference) => void;
  onReconnectNow: () => void;
  onActivateSfu: () => void;
  onSwitchToGoogleMeet: () => void;
  onSwitchToP2p: () => void;
  onToggleLargeClassMode: (enabled: boolean) => void;
}

export function StreamResilienceAndScaleBar({
  isTeacher,
  wsStatus,
  health,
  capacity,
  currentTransportMode,
  largeClassMode,
  iceProviderLabel,
  checkingPreflight,
  sfuProbing,
  sfuNotice,
  onDismissSfuNotice,
  onRunPreflight,
  onChangeQualityPreference,
  onReconnectNow,
  onActivateSfu,
  onSwitchToGoogleMeet,
  onSwitchToP2p,
  onToggleLargeClassMode,
}: StreamResilienceAndScaleBarProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const activeProfile = STREAM_QUALITY_PROFILES[health.activeTier];
  const isWsDown = wsStatus !== 'connected';
  const isStreamIncident =
    health.status === 'degraded' ||
    health.status === 'reconnecting' ||
    health.status === 'dropped' ||
    isWsDown;
  const isCapacityScaleNeeded = capacity?.loadStatus === 'scale_recommended';
  const showAutoAlert = isStreamIncident || isCapacityScaleNeeded || Boolean(sfuNotice);

  const activeStudentsCount = capacity?.activeStudents ?? 0;
  const maxStudents = capacity?.maxStudentsPerRoom ?? MAX_STUDENTS_PER_ROOM;

  const statusMeta = (() => {
    if (health.status === 'dropped' || wsStatus === 'offline') {
      return {
        label: 'Mất kết nối luồng',
        badgeClass: 'bg-[#C8102E] text-white',
        icon: <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      };
    }
    if (health.status === 'reconnecting' || wsStatus === 'reconnecting') {
      return {
        label:
          health.reconnectAttempt > 0
            ? `Tự nối lại (${health.reconnectAttempt}/${health.maxReconnectAttempts})`
            : 'Đang nối lại...',
        badgeClass: 'bg-amber-500 text-slate-950',
        icon: <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" aria-hidden="true" />,
      };
    }
    if (health.status === 'degraded' || isCapacityScaleNeeded) {
      return {
        label:
          health.activeTier === 'audio_only'
            ? 'Đã hạ Audio + Bảng'
            : `Tự hạ ${activeProfile.shortLabel}`,
        badgeClass: 'bg-amber-400/20 text-amber-200 border border-amber-300/40',
        icon: <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-amber-300" aria-hidden="true" />,
      };
    }
    return {
      label: 'Đường truyền ổn định',
      badgeClass: 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/35',
      icon: <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-300" aria-hidden="true" />,
    };
  })();

  const alertReasonText = (() => {
    if (sfuNotice) return sfuNotice.text;
    if (health.status === 'dropped' || health.status === 'reconnecting' || health.status === 'degraded') {
      return health.dropReasonVi;
    }
    if (isWsDown) {
      return 'Kênh đồng bộ phòng học (WebSocket) đang tự động kết nối lại. Nét vẽ 4 Bảng CAD được giữ an toàn trong bộ đệm cục bộ.';
    }
    if (isCapacityScaleNeeded && capacity) {
      return capacity.advisoryVi;
    }
    return '';
  })();

  return (
    <div className="bg-[#0A203C] border-b border-white/10 text-[11px] text-slate-100">
      {/* 1. COMPACT 1-LINE HEALTH & LOAD STRIP (Always Visible, Zero Clutter) */}
      <div className="px-4 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-semibold whitespace-nowrap ${statusMeta.badgeClass}`}
          >
            {statusMeta.icon}
            <span>{statusMeta.label}</span>
          </span>

          <span className="inline-flex items-center gap-1 text-sky-200 font-medium whitespace-nowrap">
            <Cloud className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
            <span>{TRANSPORT_MODE_LABELS[currentTransportMode]}</span>
          </span>

          <span aria-hidden="true" className="text-white/25 hidden sm:inline">
            |
          </span>

          <div className="inline-flex flex-wrap items-center gap-2 font-mono tabular-nums text-slate-200">
            <span
              className={
                health.rttMs === null
                  ? 'text-slate-300'
                  : health.rttMs <= 120
                    ? 'text-emerald-300 font-semibold'
                    : health.rttMs <= 220
                      ? 'text-amber-300 font-semibold'
                      : 'text-red-300 font-bold'
              }
            >
              Ping {health.rttMs !== null ? `${health.rttMs}ms` : '—'}
            </span>
            <span className="text-white/25">·</span>
            <span
              className={
                health.packetLossPct < 2
                  ? 'text-slate-200'
                  : health.packetLossPct < 5
                    ? 'text-amber-300 font-semibold'
                    : 'text-red-300 font-bold'
              }
            >
              Mất gói {health.packetLossPct.toFixed(1)}%
            </span>
            {health.bitrateKbps > 0 && (
              <>
                <span className="text-white/25 hidden md:inline">·</span>
                <span className="text-sky-200 hidden md:inline">
                  {health.bitrateKbps} kbps
                  {health.fps > 0 ? ` · ${health.fps}fps` : ''}
                </span>
              </>
            )}
            <span className="text-white/25">·</span>
            <span className="inline-flex items-center gap-1 text-slate-200">
              <Users className="w-3 h-3 text-sky-300 shrink-0" aria-hidden="true" />
              <span>
                Sĩ số {activeStudentsCount}/{maxStudents}
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <label className="inline-flex items-center gap-1">
            <span className="sr-only">Chế độ chất lượng video truyền tải</span>
            <Gauge className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
            <select
              aria-label="Chất lượng luồng video (ABR)"
              value={health.preference}
              onChange={(e) =>
                onChangeQualityPreference(e.target.value as StreamQualityPreference)
              }
              className="h-7 px-2 rounded bg-white/10 border border-white/20 text-white text-[11px] font-semibold focus:outline-none cursor-pointer"
            >
              <option value="auto" className="text-[#0F2D52]">
                Tự động ABR ({activeProfile.shortLabel})
              </option>
              <option value="720p" className="text-[#0F2D52]">
                Cố định 720p HD (1.2 Mbps)
              </option>
              <option value="480p" className="text-[#0F2D52]">
                Cố định 480p Ổn định (650 kbps)
              </option>
              <option value="360p" className="text-[#0F2D52]">
                Cố định 360p Tiết kiệm (280 kbps)
              </option>
              <option value="audio_only" className="text-[#0F2D52]">
                Chỉ Audio + 4 Bảng CAD (32 kbps)
              </option>
            </select>
          </label>

          <button
            type="button"
            disabled={checkingPreflight}
            onClick={onRunPreflight}
            className="h-7 px-2 rounded bg-white/10 hover:bg-white/20 text-white font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            title="Kiểm tra tốc độ kết nối tới Cloudflare Edge"
          >
            <Wifi className="w-3 h-3" aria-hidden="true" />
            <span className="hidden sm:inline">
              {checkingPreflight ? 'Đang đo...' : 'Đo mạng'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-expanded={drawerOpen}
            className={`h-7 px-2.5 rounded font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap border ${
              drawerOpen
                ? 'bg-white text-[#0F2D52] border-white'
                : isCapacityScaleNeeded
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-[#163B6B] hover:bg-[#1E4A84] text-white border-white/20'
            }`}
          >
            <Server className="w-3 h-3 shrink-0" aria-hidden="true" />
            <span>Tải lớp & Scale 25–40 HS</span>
            {drawerOpen ? (
              <ChevronUp className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* 2. AUTO-SURFACING INCIDENT & RECOVERY BANNER (ONLY SHOWN ON REAL ISSUE / SCALE THRESHOLD) */}
      {showAutoAlert && (
        <div
          role="alert"
          className={`px-4 py-2.5 border-t flex flex-wrap items-center justify-between gap-2.5 text-xs ${
            health.status === 'dropped' || wsStatus === 'offline'
              ? 'bg-[#7F1D1D] border-red-400/40 text-red-50'
              : sfuNotice?.tone === 'ok'
                ? 'bg-emerald-950/90 border-emerald-400/40 text-emerald-100'
                : 'bg-amber-950/90 border-amber-400/40 text-amber-100'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            {health.status === 'dropped' || wsStatus === 'offline' ? (
              <WifiOff className="w-4 h-4 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
            ) : sfuNotice?.tone === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="min-w-0 space-y-0.5">
              <p className="font-semibold leading-snug">{alertReasonText}</p>
              {(health.status === 'reconnecting' || health.nextReconnectSec > 0) && (
                <p className="text-[11px] font-mono tabular-nums text-amber-200">
                  Cơ chế tự phục hồi: Đang tự nối lại lần {Math.max(1, health.reconnectAttempt)}/
                  {health.maxReconnectAttempts}
                  {health.nextReconnectSec > 0
                    ? ` (thử tiếp sau ${health.nextReconnectSec}s · làm mới Cloudflare TURN + ICE Restart)`
                    : ' (đang thực hiện ICE Restart...)'}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            {isStreamIncident && (
              <>
                <button
                  type="button"
                  onClick={onReconnectNow}
                  className="h-8 px-3 rounded-md bg-white text-[#0F2D52] hover:bg-slate-100 font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Kết nối lại ngay</span>
                </button>

                {health.activeTier !== 'audio_only' && (
                  <button
                    type="button"
                    onClick={() => onChangeQualityPreference('audio_only')}
                    className="h-8 px-3 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Chỉ giữ Audio + Bảng vẽ</span>
                  </button>
                )}
              </>
            )}

            {isTeacher && (isCapacityScaleNeeded || health.dropReasonCode === 'p2p_overload') && (
              <>
                <button
                  type="button"
                  disabled={sfuProbing}
                  onClick={onActivateSfu}
                  className="h-8 px-3 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{sfuProbing ? 'Đang kích hoạt SFU...' : 'Nâng lên Cloudflare SFU'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSwitchToGoogleMeet}
                  className="h-8 px-3 rounded-md bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <MonitorPlay className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mở Google Meet 0đ</span>
                </button>
              </>
            )}

            {sfuNotice && (
              <button
                type="button"
                onClick={onDismissSfuNotice}
                className="h-8 px-2.5 rounded-md bg-white/10 hover:bg-white/20 text-white font-semibold cursor-pointer"
              >
                Đóng
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. EXPANDABLE 25 · 30 · 40 LEARNER CAPACITY & SCALE-UP DRAWER */}
      {drawerOpen && (
        <div className="px-4 py-3.5 bg-[#081A32] border-t border-white/15 space-y-3.5">
          {/* Row A: Live Server Telemetry + Cloudflare Readiness Checklist */}
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Activity className="w-4 h-4 text-emerald-300 shrink-0" aria-hidden="true" />
                <h4 className="font-display text-xs font-bold text-white uppercase tracking-wide">
                  Đánh giá Khả năng Scale Up (25 · 30 · 40 Học viên) & Chống Rung Lắc
                </h4>
              </div>
              <p className="text-[11px] text-slate-300">
                Hạ tầng hiện tại: <strong className="text-sky-200">{iceProviderLabel}</strong> · Trần đồng bộ WebSocket{' '}
                <strong className="font-mono text-emerald-300">{maxStudents} HS/phòng</strong> (có bảo vệ chống nghẽn hàng đợi & tự nối lại).
              </p>
            </div>

            {isTeacher && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleLargeClassMode(!largeClassMode)}
                  className={`h-8 px-3 rounded-lg text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer border ${
                    largeClassMode
                      ? 'bg-emerald-600 text-white border-emerald-400'
                      : 'bg-white/10 hover:bg-white/20 text-slate-100 border-white/20'
                  }`}
                >
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {largeClassMode
                      ? 'Đang bật Chế độ Lớp Đông (Ưu tiên Video Thầy)'
                      : 'Bật Chế độ Lớp Đông (Tắt Cam HS không phát biểu)'}
                  </span>
                </button>
              </div>
            )}
          </div>

          {/* Live Room Counters & Readiness Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2">
              <div className="text-slate-300">Thiết bị đang kết nối</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-white tabular-nums">
                {capacity?.connectedPeers ?? 1} máy · {activeStudentsCount}/{maxStudents} HS
              </div>
            </div>
            <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2">
              <div className="text-slate-300">Ngưỡng P2P an toàn</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-sky-200 tabular-nums">
                ≤ {P2P_SAFE_PEER_THRESHOLD} HS (Trên mức này → SFU/Meet)
              </div>
            </div>
            <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2">
              <div className="text-slate-300">Chống nghẽn WebSocket</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-emerald-300 tabular-nums">
                {capacity?.wsBackpressureDrops ?? 0} gói cắt giảm · Ping {health.rttMs ?? '—'}ms
              </div>
            </div>
            <div className="rounded-lg bg-white/5 border border-white/10 px-3 py-2">
              <div className="text-slate-300">Hạ tầng Cloudflare + Meet</div>
              <div className="mt-0.5 font-semibold text-white">
                {capacity?.cloudflareReadiness.sfuReady
                  ? 'SFU Sẵn sàng (1,000 GB Free)'
                  : 'STUN Free + Google Meet 0đ (SFU chờ khóa)'}
              </div>
            </div>
          </div>

          {/* 3-Column Scale Scenarios: 25 · 30 · 40 Students */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {(capacity?.scaleScenarios || []).map((sc) => (
              <div
                key={sc.targetStudents}
                className="rounded-lg bg-[#0F2D52] border border-white/15 p-3 flex flex-col justify-between gap-2.5"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-white">
                      Quy mô {sc.targetStudents} Học viên
                    </span>
                    <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/35 text-emerald-200 text-[10px] font-bold">
                      Chịu tải tốt
                    </span>
                  </div>

                  {/* Bandwidth Comparison Table */}
                  <div className="rounded bg-[#0A203C] border border-white/10 p-2 space-y-1 font-mono text-[11px] tabular-nums">
                    <div className="flex items-center justify-between text-red-300">
                      <span>P2P trực tiếp (không nên):</span>
                      <span className="font-bold">~{sc.p2pUploadMbps} Mbps ↑</span>
                    </div>
                    <div className="flex items-center justify-between text-emerald-300">
                      <span>Cloudflare Calls SFU:</span>
                      <span className="font-bold">~{sc.sfuUploadMbps} Mbps ↑</span>
                    </div>
                    <div className="flex items-center justify-between text-sky-200">
                      <span>Google Meet 0đ + 4 Bảng:</span>
                      <span className="font-bold">~{sc.meetUploadMbps} Mbps ↑</span>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-200 leading-relaxed">{sc.verdictVi}</p>
                </div>

                {isTeacher && (
                  <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      disabled={sfuProbing}
                      onClick={onActivateSfu}
                      className="flex-1 h-8 px-2.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap disabled:opacity-60"
                    >
                      {sfuProbing ? 'Đang kết nối...' : 'Dùng Cloudflare SFU'}
                    </button>
                    <button
                      type="button"
                      onClick={onSwitchToGoogleMeet}
                      className="flex-1 h-8 px-2.5 rounded bg-white text-[#0F2D52] hover:bg-slate-100 text-[11px] font-bold cursor-pointer whitespace-nowrap"
                    >
                      Nhúng Meet 0đ
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Transport Quick Switcher for Teacher */}
          {isTeacher && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px]">
              <span className="text-slate-300">
                Chế độ truyền tải đang chọn:{' '}
                <strong className="text-amber-300">{TRANSPORT_MODE_LABELS[currentTransportMode]}</strong>
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={onSwitchToP2p}
                  className={`h-7 px-2.5 rounded font-semibold cursor-pointer ${
                    currentTransportMode === 'p2p_cloudflare_stun'
                      ? 'bg-white text-[#0F2D52]'
                      : 'bg-white/10 hover:bg-white/20 text-slate-200'
                  }`}
                >
                  P2P (≤ 8 HS)
                </button>
                <button
                  type="button"
                  disabled={sfuProbing}
                  onClick={onActivateSfu}
                  className={`h-7 px-2.5 rounded font-semibold cursor-pointer ${
                    currentTransportMode === 'cloudflare_sfu'
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-white/10 hover:bg-white/20 text-slate-200'
                  }`}
                >
                  Cloudflare SFU (9–40 HS)
                </button>
                <button
                  type="button"
                  onClick={onSwitchToGoogleMeet}
                  className={`h-7 px-2.5 rounded font-semibold cursor-pointer ${
                    currentTransportMode === 'google_meet_addon'
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-white/10 hover:bg-white/20 text-slate-200'
                  }`}
                >
                  Google Meet 0đ (Tới 100 HS)
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
