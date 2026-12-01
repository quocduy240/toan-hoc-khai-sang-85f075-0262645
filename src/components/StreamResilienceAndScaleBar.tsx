import {
  AlertTriangle,
  CheckCircle2,
  Gauge,
  Headphones,
  MonitorPlay,
  RefreshCw,
  ShieldCheck,
  Users,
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
  STREAM_QUALITY_PROFILES,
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
  largeClassMode,
  sfuProbing,
  sfuNotice,
  onDismissSfuNotice,
  onChangeQualityPreference,
  onReconnectNow,
  onActivateSfu,
  onSwitchToGoogleMeet,
  onToggleLargeClassMode,
}: StreamResilienceAndScaleBarProps) {
  const activeProfile = STREAM_QUALITY_PROFILES[health.activeTier];
  const isWsDown = wsStatus !== 'connected';
  const isStreamIncident =
    health.status === 'degraded' ||
    health.status === 'reconnecting' ||
    health.status === 'dropped' ||
    isWsDown;
  const isCapacityScaleNeeded = isTeacher && capacity?.loadStatus === 'scale_recommended';
  const showAutoAlert = isStreamIncident || isCapacityScaleNeeded || (isTeacher && Boolean(sfuNotice));

  // Students only see a clean recovery bar during a real connection incident (no backend telemetry on normal operation)
  if (!isTeacher && !isStreamIncident) {
    return null;
  }

  const activeStudentsCount = capacity?.activeStudents ?? 0;
  const maxStudents = capacity?.maxStudentsPerRoom ?? MAX_STUDENTS_PER_ROOM;

  const statusMeta = (() => {
    if (health.status === 'dropped' || wsStatus === 'offline') {
      return {
        label: 'Mất kết nối lớp học',
        badgeClass: 'bg-[#C8102E] text-white',
        icon: <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />,
      };
    }
    if (health.status === 'reconnecting' || wsStatus === 'reconnecting') {
      return {
        label: 'Đang kết nối lại...',
        badgeClass: 'bg-amber-500 text-slate-950',
        icon: <RefreshCw className="w-3.5 h-3.5 shrink-0 animate-spin" aria-hidden="true" />,
      };
    }
    if (health.status === 'degraded' || isCapacityScaleNeeded) {
      return {
        label:
          health.activeTier === 'audio_only'
            ? 'Chế độ tiết kiệm mạng (Audio + Bảng)'
            : `Tối ưu hình ảnh (${activeProfile.shortLabel})`,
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
    if (isTeacher && sfuNotice) return sfuNotice.text;
    if (health.status === 'dropped' || wsStatus === 'offline') {
      return 'Kết nối mạng đang gián đoạn. Nét vẽ trên bảng của bạn vẫn được giữ an toàn, hãy nhấn Kết nối lại.';
    }
    if (health.status === 'reconnecting' || wsStatus === 'reconnecting') {
      return 'Hệ thống đang tự động khôi phục kết nối phòng học. Vui lòng đợi trong giây lát.';
    }
    if (health.status === 'degraded') {
      return 'Đường truyền mạng đang chậm. Bạn có thể chuyển sang chế độ Chỉ Audio + Bảng vẽ để học mượt hơn.';
    }
    if (isCapacityScaleNeeded) {
      return 'Lớp học đang có sĩ số đông. Khuyến nghị bật Chế độ Lớp Đông hoặc chuyển sang phòng mở rộng để đảm bảo mượt mà.';
    }
    return '';
  })();

  return (
    <div className="bg-[#0A203C] border-b border-white/10 text-[11px] text-slate-100">
      {/* Compact Teacher Status & Quality Strip (No raw backend infrastructure telemetry) */}
      {isTeacher && (
        <div className="px-4 py-2 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2.5 min-w-0">
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded font-semibold whitespace-nowrap ${statusMeta.badgeClass}`}
            >
              {statusMeta.icon}
              <span>{statusMeta.label}</span>
            </span>

            <span className="inline-flex items-center gap-1 text-slate-200 font-medium tabular-nums">
              <Users className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
              <span>
                Sĩ số {activeStudentsCount}/{maxStudents}
              </span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <label className="inline-flex items-center gap-1">
              <span className="sr-only">Chế độ chất lượng video</span>
              <Gauge className="w-3.5 h-3.5 text-sky-300 shrink-0" aria-hidden="true" />
              <select
                aria-label="Chất lượng hình ảnh lớp học"
                value={health.preference}
                onChange={(e) =>
                  onChangeQualityPreference(e.target.value as StreamQualityPreference)
                }
                className="h-7 px-2 rounded bg-white/10 border border-white/20 text-white text-[11px] font-semibold focus:outline-none cursor-pointer"
              >
                <option value="auto" className="text-[#0F2D52]">
                  Chất lượng tự động ({activeProfile.shortLabel})
                </option>
                <option value="720p" className="text-[#0F2D52]">
                  HD 720p
                </option>
                <option value="480p" className="text-[#0F2D52]">
                  Tiêu chuẩn 480p
                </option>
                <option value="360p" className="text-[#0F2D52]">
                  Tiết kiệm mạng 360p
                </option>
                <option value="audio_only" className="text-[#0F2D52]">
                  Chỉ Audio + Bảng vẽ
                </option>
              </select>
            </label>

            <button
              type="button"
              onClick={() => onToggleLargeClassMode(!largeClassMode)}
              className={`h-7 px-2.5 rounded font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap border ${
                largeClassMode
                  ? 'bg-emerald-600 text-white border-emerald-400'
                  : 'bg-white/10 hover:bg-white/20 text-slate-100 border-white/20'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{largeClassMode ? 'Chế độ Lớp Đông: Bật' : 'Chế độ Lớp Đông'}</span>
            </button>
          </div>
        </div>
      )}

      {/* User-Friendly Recovery Banner (Only shown on real connection issues) */}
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
            <p className="font-semibold leading-snug">{alertReasonText}</p>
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
                  <span>{sfuProbing ? 'Đang chuyển luồng...' : 'Mở rộng luồng lớp đông'}</span>
                </button>
                <button
                  type="button"
                  onClick={onSwitchToGoogleMeet}
                  className="h-8 px-3 rounded-md bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <MonitorPlay className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mở Google Meet</span>
                </button>
              </>
            )}

            {isTeacher && sfuNotice && (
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
    </div>
  );
}
