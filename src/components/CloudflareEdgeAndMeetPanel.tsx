import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cloud,
  Copy,
  Database,
  Download,
  ExternalLink,
  GraduationCap,
  HardDrive,
  Layers,
  MonitorPlay,
  Radio,
  RefreshCw,
  Save,
  Server,
  Share2,
  ShieldCheck,
  Video,
  Wifi,
} from 'lucide-react';

type VideoTransportMode = 'google_meet_addon' | 'cloudflare_sfu' | 'p2p_cloudflare_stun';
type MediaStorageTarget = 'cloudflare_r2' | 'local';
type DatabaseSyncTarget = 'cloudflare_d1' | 'local_firestore';
type LivePublicSharePolicy = 'locked' | 'public_watch' | 'public_affiliate';

interface CloudflareRoutingConfig {
  videoTransportMode: VideoTransportMode;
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

interface CloudflareEnvReadiness {
  stunEdgeFree: boolean;
  stunUrls: string[];
  realtimeSfuReady: boolean;
  turnRelayReady: boolean;
  r2StorageReady: boolean;
  d1DatabaseReady: boolean;
  streamLiveReady: boolean;
  streamLiveInputConfigured: boolean;
  googleMeetAddonReady: boolean;
  googleMeetCloudProjectNumber: string;
  freeTierQuotas: {
    realtimeSfuTurnGbPerMonth: number;
    r2StorageGb: number;
    r2EgressCostVnd: number;
    d1StorageGb: number;
    d1ReadsPerDay: number;
    d1WritesPerDay: number;
    googleMeetVideoCostVnd: number;
  };
}

interface MigrationInventory {
  generatedAt: string;
  totalDatasets: number;
  totalRecords: number;
  totalBytes: number;
  estimatedD1UsagePct: number;
  totalR2AssetsDetected: number;
  datasets: Array<{
    key: string;
    file: string;
    category: string;
    exists: boolean;
    sizeBytes: number;
    recordCount: number;
    sampleAssets: string[];
  }>;
}

interface CloudflareStatusResponse {
  routing: CloudflareRoutingConfig;
  readiness: CloudflareEnvReadiness;
  inventory: MigrationInventory;
  googleMeetUrls: {
    sidePanelUri: string;
    mainStageUrl: string;
    manifestUrl: string;
  };
}

interface CloudflareEdgeAndMeetPanelProps {
  onOpenGoogleMeetPreview?: (view: 'sidepanel' | 'mainstage' | 'exam') => void;
  onOpenPublicLiveWatch?: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function CloudflareEdgeAndMeetPanel({
  onOpenGoogleMeetPreview,
  onOpenPublicLiveWatch,
}: CloudflareEdgeAndMeetPanelProps) {
  const [data, setData] = useState<CloudflareStatusResponse | null>(null);
  const [draft, setDraft] = useState<CloudflareRoutingConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [diagLog, setDiagLog] = useState<string | null>(null);
  const [testingTool, setTestingTool] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/infra/cloudflare/status');
      if (res.ok) {
        const json = (await res.json()) as CloudflareStatusResponse;
        setData(json);
        setDraft(json.routing);
      }
    } catch {
      setNotice('Không tải được trạng thái hạ tầng Cloudflare Edge.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleSaveRouting = async () => {
    if (!draft) return;
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/infra/cloudflare/routing', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setDraft(json.routing);
        setNotice('Đã lưu cấu hình định tuyến Cloudflare Edge & Google Meet Add-on thành công.');
        void loadStatus();
      } else {
        setNotice('Lưu cấu hình thất bại.');
      }
    } catch {
      setNotice('Lỗi kết nối máy chủ khi lưu cấu hình.');
    } finally {
      setSaving(false);
    }
  };

  const runLiveDiagnostic = async (
    kind: 'turn' | 'sfu' | 'stream' | 'r2'
  ) => {
    setTestingTool(kind);
    setDiagLog(null);
    try {
      if (kind === 'turn') {
        const res = await fetch('/api/cloudflare/turn/credentials', { method: 'POST' });
        const json = await res.json();
        setDiagLog(
          `[TURN/STUN] Provider: ${json.provider} · ${Array.isArray(json.iceServers) ? json.iceServers.length : 0} máy chủ ICE sẵn sàng · ${json.note}`
        );
      } else if (kind === 'sfu') {
        const res = await fetch('/api/cloudflare/sfu/session', { method: 'POST' });
        const json = await res.json();
        setDiagLog(
          json.ok
            ? `[Cloudflare SFU] Kết nối thành công! Session ID: ${json.sessionId}`
            : `[Cloudflare SFU] ${json.error || 'Chưa cấu hình biến môi trường server.'}`
        );
      } else if (kind === 'stream') {
        const res = await fetch('/api/cloudflare/stream/live-input', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ title: 'Toán Học Khai Sáng · Kiểm tra Live Input' }),
        });
        const json = await res.json();
        setDiagLog(
          json.ok
            ? `[Cloudflare Stream Live] Live Input UID: ${json.liveInput?.uid} · LL-HLS: ${json.liveInput?.playbackHlsUrl}`
            : `[Cloudflare Stream Live] ${json.error || 'Chưa cấu hình biến môi trường server.'}`
        );
      } else {
        const res = await fetch('/api/cloudflare/r2/presign', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            objectKey: `diagnostics/health-${Date.now()}.txt`,
            contentType: 'text/plain',
          }),
        });
        const json = await res.json();
        setDiagLog(
          json.ok
            ? `[Cloudflare R2] Ký SigV4 Presigned PUT thành công · Public URL: ${json.publicUrl}`
            : `[Cloudflare R2] ${json.error || 'Chưa cấu hình biến môi trường R2 trên server.'}`
        );
      }
    } catch {
      setDiagLog('Không thể thực hiện kiểm tra kết nối tại thời điểm này.');
    } finally {
      setTestingTool(null);
    }
  };

  const copyText = (id: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  if (loading || !data || !draft) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-xs text-slate-600 flex items-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin text-[#0F2D52]" aria-hidden="true" />
        <span>Đang đọc trạng thái hạ tầng Cloudflare Edge & Google Meet Add-on...</span>
      </div>
    );
  }

  const { readiness, inventory, googleMeetUrls } = data;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-slate-500">
            <Cloud className="w-3.5 h-3.5 text-[#0F2D52]" aria-hidden="true" />
            <span>Hạ tầng Tiết kiệm Tối đa · Cloudflare Free Tier + Google Meet Add-on</span>
          </div>
          <h2 className="text-lg font-bold text-[#0F2D52]">
            Chuyển Dữ liệu, Media, Livestream sang Cloudflare & Nhúng 4 Bảng vào Google Meet
          </h2>
          <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">
            Kết hợp <strong className="text-[#0F2D52]">Google Meet Add-on (0đ phí video 20 học sinh)</strong>{' '}
            hoặc <strong className="text-[#0F2D52]">Cloudflare Realtime SFU + TURN (1,000 GB/tháng miễn phí)</strong>,
            lưu media/ghi hình không phí băng thông trên <strong className="text-[#0F2D52]">Cloudflare R2 (10 GB miễn phí)</strong>{' '}
            và đồng bộ cơ sở dữ liệu biên <strong className="text-[#0F2D52]">Cloudflare D1 (5 GB miễn phí)</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="min-h-[40px] px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveRouting()}
            className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saving ? 'Đang lưu...' : 'Lưu Định tuyến Hạ tầng'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {/* 1. FREE-TIER QUOTA & SERVER ENV READINESS MATRIX */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-3">
        {[
          {
            title: 'Google Meet 4-Board',
            quota: '0đ Video/Mic · 20–100 HS',
            ready: readiness.googleMeetAddonReady,
            envHint: 'GOOGLE_MEET_CLOUD_PROJECT_NUMBER',
            icon: Video,
            activeNote: 'Sẵn sàng xem trước & nhúng Main Stage',
          },
          {
            title: 'Cloudflare SFU + TURN',
            quota: '1,000 GB/tháng miễn phí',
            ready: readiness.realtimeSfuReady && readiness.turnRelayReady,
            envHint: 'CLOUDFLARE_CALLS_APP_* & TURN_*',
            icon: Wifi,
            activeNote: 'STUN Edge Hà Nội/TP.HCM đang bật sẵn',
          },
          {
            title: 'Cloudflare R2 Media',
            quota: '10 GB · 0đ phí Egress',
            ready: readiness.r2StorageReady,
            envHint: 'CLOUDFLARE_R2_ACCESS_KEY_ID',
            icon: HardDrive,
            activeNote: `${inventory.totalR2AssetsDetected} tài nguyên sẵn sàng chuyển`,
          },
          {
            title: 'Cloudflare D1 Edge SQL',
            quota: '5 GB · 5M reads/ngày',
            ready: readiness.d1DatabaseReady,
            envHint: 'CLOUDFLARE_D1_DATABASE_ID',
            icon: Database,
            activeNote: `${inventory.totalRecords} bản ghi (${formatBytes(inventory.totalBytes)})`,
          },
          {
            title: 'Cloudflare Stream Live',
            quota: 'Simulcast YT · FB · Zalo HLS',
            ready: readiness.streamLiveReady,
            envHint: 'CLOUDFLARE_ACCOUNT_ID & API_TOKEN',
            icon: Radio,
            activeNote: 'Không tốn CPU Web Server khi live',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.title}
              className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col justify-between gap-2"
            >
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                  <Icon className="w-4 h-4 text-[#0F2D52] shrink-0" aria-hidden="true" />
                  <span>{card.title}</span>
                </span>
                <span
                  className={`text-[10px] font-mono font-bold uppercase ${
                    card.ready ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {card.ready ? 'ENV OK' : 'CHỜ ENV'}
                </span>
              </div>
              <p className="text-sm font-extrabold text-[#0F2D52] tabular-nums">{card.quota}</p>
              <div className="space-y-0.5 text-[11px] text-slate-500">
                <p>{card.activeNote}</p>
                <p className="font-mono text-[10px] text-slate-400 truncate">{card.envHint}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. TWO-COLUMN OPERATIONAL CONFIGURATION: TRANSPORT & GOOGLE MEET ADD-ON */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Left: Classroom Video Transport & Multi-Platform Livestream */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
                <Server className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Chế độ Video 1 Thầy – 20 Trò & Định tuyến Lưu trữ</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Mọi khóa bí mật API chỉ cấu hình qua biến môi trường server (.env / Secrets) — không nhập khóa trên trình duyệt.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <span className="block text-xs font-bold text-[#0F2D52]">
              1. Kênh Video & Âm thanh Phòng học 4 Bảng
            </span>
            <div className="grid grid-cols-1 gap-2">
              {(
                [
                  {
                    id: 'google_meet_addon',
                    title: 'Nhúng Lớp 4 Bảng vào Google Meet (Khuyên dùng · 0đ phí Video)',
                    desc: 'Google Meet xử lý 100% camera/mic 20 học sinh, chống ồn & ghi hình Drive; 4 Bảng ZPD chạy ngay giữa Màn hình Chính.',
                  },
                  {
                    id: 'cloudflare_sfu',
                    title: 'Cloudflare Realtime SFU + TURN (1,000 GB/tháng miễn phí)',
                    desc: 'Thầy chỉ upload 1 luồng Simulcast lên Cloudflare Edge; SFU tự nhân bản xuống 20 học sinh + Phụ huynh không giật lag.',
                  },
                  {
                    id: 'p2p_cloudflare_stun',
                    title: 'WebRTC P2P + Cloudflare Anycast STUN (Lớp nhỏ 1–5 học sinh)',
                    desc: 'Dùng stun.cloudflare.com:3478 đặt tại VN hoàn toàn miễn phí cho nhóm kèm riêng 1–5 em.',
                  },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setDraft({ ...draft, videoTransportMode: mode.id })}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    draft.videoTransportMode === mode.id
                      ? 'border-[#0F2D52] bg-[#F8FAFC]'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F2D52]">{mode.title}</span>
                    {draft.videoTransportMode === mode.id && (
                      <span className="text-[10px] font-mono font-bold text-[#C8102E] shrink-0">
                        ĐANG CHỌN
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{mode.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#0F2D52]">Kho lưu Media / Đề thi</label>
              <select
                value={draft.mediaStorageTarget}
                onChange={(e) =>
                  setDraft({ ...draft, mediaStorageTarget: e.target.value as MediaStorageTarget })
                }
                className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52] bg-white"
              >
                <option value="cloudflare_r2">Cloudflare R2 (10GB Free · 0đ Egress)</option>
                <option value="local">Lưu cục bộ máy chủ</option>
              </select>
            </div>
            <div className="space-y-1">
              <label className="block text-xs font-bold text-[#0F2D52]">Cơ sở dữ liệu Biên</label>
              <select
                value={draft.dbSyncTarget}
                onChange={(e) =>
                  setDraft({ ...draft, dbSyncTarget: e.target.value as DatabaseSyncTarget })
                }
                className="w-full min-h-[40px] px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52] bg-white"
              >
                <option value="cloudflare_d1">Cloudflare D1 Edge SQLite (5GB Free)</option>
                <option value="local_firestore">Firestore / JSON cục bộ</option>
              </select>
            </div>
          </div>

          {/* Public Watch URLs for Multi-Platform Livestream & Student/Parent Sharing */}
          <div className="border-t border-slate-100 pt-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                <Share2 className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                <span>Đường link Xem Live Công Khai (Khi Thầy cho phép HS/PH chia sẻ)</span>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600">
                  YouTube Live URL
                </label>
                <input
                  type="url"
                  value={draft.publicWatchUrls.youtubeLiveUrl}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      publicWatchUrls: { ...draft.publicWatchUrls, youtubeLiveUrl: e.target.value },
                    })
                  }
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Facebook Live Fanpage URL
                </label>
                <input
                  type="url"
                  value={draft.publicWatchUrls.facebookLiveUrl}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      publicWatchUrls: { ...draft.publicWatchUrls, facebookLiveUrl: e.target.value },
                    })
                  }
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Zalo OA / Trình phát LL-HLS
                </label>
                <input
                  type="url"
                  value={draft.publicWatchUrls.zaloOaBroadcastUrl}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      publicWatchUrls: {
                        ...draft.publicWatchUrls,
                        zaloOaBroadcastUrl: e.target.value,
                      },
                    })
                  }
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-semibold text-slate-600">
                  Quyền chia sẻ mặc định trong lớp
                </label>
                <select
                  value={draft.defaultPublicSharePolicy}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      defaultPublicSharePolicy: e.target.value as LivePublicSharePolicy,
                    })
                  }
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52] bg-white"
                >
                  <option value="locked">Khóa mặc định (Thầy tự mở trong lớp)</option>
                  <option value="public_watch">Cho phép chia sẻ Live công khai (Ẩn học sinh)</option>
                  <option value="public_affiliate">Cho phép chia sẻ + Tự gắn mã giới thiệu</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={draft.livestreamDefaultHideStudents}
                onChange={(e) =>
                  setDraft({ ...draft, livestreamDefaultHideStudents: e.target.checked })
                }
                className="rounded border-slate-300 text-[#0F2D52]"
              />
              <span>
                Bắt buộc ẩn camera, tên thật & điểm số học sinh khi đẩy Livestream đa nền tảng
              </span>
            </label>
          </div>

          {/* Live Diagnostics */}
          <div className="border-t border-slate-100 pt-3 space-y-2">
            <span className="block text-xs font-bold text-[#0F2D52]">
              Kiểm tra kết nối trực tiếp tới cụm máy chủ Cloudflare
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'turn', label: 'Test TURN/STUN Edge' },
                  { id: 'sfu', label: 'Test SFU 1TB' },
                  { id: 'stream', label: 'Test Stream Live' },
                  { id: 'r2', label: 'Test R2 SigV4' },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  disabled={testingTool !== null}
                  onClick={() => void runLiveDiagnostic(btn.id)}
                  className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] cursor-pointer"
                >
                  {testingTool === btn.id ? 'Đang kiểm tra...' : btn.label}
                </button>
              ))}
            </div>
            {diagLog && (
              <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-[11px] font-mono text-[#0F2D52] break-all">
                {diagLog}
              </div>
            )}
          </div>
        </div>

        {/* Right: Google Meet Embedded 4-Board Add-on Studio */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
                <MonitorPlay className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Google Meet Add-on · Nhúng Lớp 4 Bảng vào Phòng Họp</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Thầy và 20 trò họp trên Google Meet (miễn phí âm thanh/video), toàn bộ 4 Bảng ZPD chạy ngay trong khung chính Google Meet.
              </p>
            </div>
          </div>

          {/* Interactive Live Preview Launchers */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F2D52]">
                Xem thử & Chạy ngay Chế độ Nhúng Google Meet
              </span>
              <span className="text-[11px] font-mono text-emerald-700 font-semibold">
                SDK @googleworkspace/meet-addons
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onOpenGoogleMeetPreview?.('sidepanel')}
                className="min-h-[42px] px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Mở Side Panel (Thanh điều khiển)</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenGoogleMeetPreview?.('mainstage')}
                className="min-h-[42px] px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MonitorPlay className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Mở Main Stage (4 Bảng trong Meet)</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenGoogleMeetPreview?.('exam')}
                className="min-h-[42px] px-3 rounded-lg border border-[#0F2D52] bg-white hover:bg-[#0F2D52] hover:text-white text-[#0F2D52] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Phòng Thi & Chấm AI (Google Meet)</span>
              </button>
              {onOpenPublicLiveWatch && (
                <button
                  type="button"
                  onClick={onOpenPublicLiveWatch}
                  className="min-h-[42px] px-3 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-[#C8102E] text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Radio className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Trang Xem Live Công Khai (#live)</span>
                </button>
              )}
            </div>
          </div>

          {/* Deployment Endpoints */}
          <div className="space-y-2.5">
            {[
              { id: 'sp', label: 'Side Panel URI (Dán vào Google Workspace Add-on)', value: googleMeetUrls.sidePanelUri },
              { id: 'ms', label: 'Main Stage URL (Khung 4 Bảng ZPD chính)', value: googleMeetUrls.mainStageUrl },
              { id: 'mf', label: 'Deployment Manifest JSON tự động', value: googleMeetUrls.manifestUrl },
            ].map((row) => (
              <div key={row.id} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-slate-600">{row.label}</span>
                  <button
                    type="button"
                    onClick={() => copyText(row.id, row.value)}
                    className="text-[#0F2D52] hover:text-[#C8102E] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>{copiedId === row.id ? 'Đã chép' : 'Sao chép'}</span>
                  </button>
                </div>
                <div className="px-2.5 py-2 rounded-lg border border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-700 break-all">
                  {row.value}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href="/api/integrations/google-meet/manifest.json"
              download="google-meet-addon-manifest.json"
              className="min-h-[38px] px-3 rounded-lg border border-[#0F2D52] text-[#0F2D52] hover:bg-[#0F2D52] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tải Manifest Google Meet (.json)</span>
            </a>
            <a
              href={draft.meetDefaultRoomUrl || 'https://meet.google.com/new'}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[38px] px-3 rounded-lg border border-slate-300 text-slate-700 hover:border-[#0F2D52] hover:text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mở Google Meet</span>
            </a>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-3 space-y-1.5 text-[11px] text-slate-600">
            <p className="font-bold text-[#0F2D52] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
              <span>3 bước kích hoạt Google Meet Add-on cho Trung tâm (Miễn phí)</span>
            </p>
            <ol className="list-decimal list-inside space-y-1 leading-relaxed">
              <li>Mở Google Cloud Console → bật <strong>Google Workspace Marketplace SDK</strong> và lấy <code>Project Number</code>.</li>
              <li>Thêm biến <code>GOOGLE_MEET_CLOUD_PROJECT_NUMBER</code> & <code>VITE_GOOGLE_MEET_CLOUD_PROJECT_NUMBER</code> vào Secrets máy chủ.</li>
              <li>Nhập file <code>google-meet-addon-manifest.json</code> (vừa tải ở trên) vào mục Meet Add-on Configuration → Cài nội bộ cho toàn bộ giáo viên & học sinh.</li>
            </ol>
          </div>
        </div>
      </div>

      {/* 3. ONE-CLICK DATA & MEDIA MIGRATION TO CLOUDFLARE D1 + R2 */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
              <Database className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
              <span>Chuyển đổi Dữ liệu & Tài nguyên Media sang Cloudflare D1 + R2 (1 Chạm)</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              Hiện có <strong>{inventory.totalDatasets}</strong> tập dữ liệu ·{' '}
              <strong>{inventory.totalRecords}</strong> bản ghi · Tổng dung lượng{' '}
              <strong>{formatBytes(inventory.totalBytes)}</strong> (chỉ chiếm{' '}
              <strong>{inventory.estimatedD1UsagePct}%</strong> hạn mức 5 GB miễn phí của Cloudflare D1).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <a
              href="/api/cloudflare/migration/d1-sql"
              download="tks-d1-migration.sql"
              className="min-h-[40px] px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Xuất SQL nạp Cloudflare D1 (.sql)</span>
            </a>
            <a
              href="/api/cloudflare/migration/wrangler-toml"
              download="wrangler.toml"
              className="min-h-[40px] px-3.5 rounded-lg border border-[#0F2D52] text-[#0F2D52] hover:bg-[#0F2D52] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tải cấu hình wrangler.toml</span>
            </a>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-[11px] text-slate-500 uppercase font-mono">
                <th className="py-2 pr-3">Tập dữ liệu</th>
                <th className="py-2 px-3">Phân hệ nghiệp vụ</th>
                <th className="py-2 px-3 text-right">Bản ghi</th>
                <th className="py-2 px-3 text-right">Dung lượng</th>
                <th className="py-2 pl-3 text-right">Đích Cloudflare</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {inventory.datasets.map((ds) => (
                <tr key={ds.key} className="hover:bg-[#F8FAFC]">
                  <td className="py-2.5 pr-3 font-mono text-[11px] font-semibold text-[#0F2D52]">
                    {ds.key}
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">{ds.category}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0F2D52]">
                    {ds.recordCount}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                    {formatBytes(ds.sizeBytes)}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono text-[11px]">
                    <span className={ds.exists ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                      {ds.exists ? 'D1 + R2 Sẵn sàng' : 'Chưa phát sinh'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-[11px] font-mono text-slate-700 space-y-1">
          <p className="font-sans font-bold text-[#0F2D52]">
            Lệnh đẩy toàn bộ Dữ liệu & Kho Media lên Cloudflare Free Tier (chạy 1 lần):
          </p>
          <p>1. npx wrangler d1 create {draft.d1DatabaseName}</p>
          <p>2. npx wrangler d1 execute {draft.d1DatabaseName} --remote --file=tks-d1-migration.sql</p>
          <p>3. npx wrangler r2 bucket create {draft.r2BucketName}</p>
        </div>
      </div>
    </div>
  );
}
