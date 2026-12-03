import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Cloud,
  CloudUpload,
  Copy,
  Database,
  Download,
  ExternalLink,
  Gauge,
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
  Zap,
} from 'lucide-react';
import { CloudflareRealtimeStreamControlCenter } from './CloudflareRealtimeStreamControlCenter';

type VideoTransportMode = 'google_meet_addon' | 'cloudflare_sfu' | 'p2p_cloudflare_stun';
type MediaStorageTarget = 'cloudflare_r2' | 'local';
type DatabaseSyncTarget = 'cloudflare_d1' | 'local_firestore';
type LivePublicSharePolicy = 'locked' | 'public_watch' | 'public_affiliate';
type CloudflareRegionHint = 'apac' | 'auto';
type MigrationTarget = 'd1' | 'kv' | 'r2';

interface CloudflareEdgeOptimizationConfig {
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

interface CloudflareRoutingConfig {
  videoTransportMode: VideoTransportMode;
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

interface CloudflareEnvReadiness {
  stunEdgeFree: boolean;
  stunUrls: string[];
  realtimeSfuReady: boolean;
  turnRelayReady: boolean;
  r2StorageReady: boolean;
  d1DatabaseReady: boolean;
  kvCacheReady: boolean;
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
    kvStorageGb: number;
    kvReadsPerDay: number;
    kvWritesPerDay: number;
    googleMeetVideoCostVnd: number;
  };
}

interface MigrationInventory {
  generatedAt: string;
  totalDatasets: number;
  totalRecords: number;
  totalBytes: number;
  estimatedD1UsagePct: number;
  estimatedKvKeysPlanned: number;
  estimatedKvDailyWritePct: number;
  estimatedR2UsagePct: number;
  totalR2AssetsDetected: number;
  datasets: Array<{
    key: string;
    file: string;
    domainTier: string;
    category: string;
    exists: boolean;
    isPublicKvSafe: boolean;
    kvTtlSeconds: number;
    sizeBytes: number;
    recordCount: number;
    sampleAssets: string[];
  }>;
}

interface MigrationTargetResult {
  target: MigrationTarget;
  status: 'synced' | 'dry_run_ready' | 'missing_env' | 'error';
  itemsProcessed: number;
  bytesProcessed: number;
  latencyMs: number;
  message: string;
}

interface MigrationRunReport {
  runId: string;
  actorEmail: string;
  mode: 'live' | 'dry_run';
  startedAt: string;
  completedAt: string;
  durationMs: number;
  overallStatus: 'synced' | 'partial' | 'dry_run_ready' | 'missing_env' | 'error';
  totalBytes: number;
  results: MigrationTargetResult[];
}

interface CloudflareStatusResponse {
  routing: CloudflareRoutingConfig;
  readiness: CloudflareEnvReadiness;
  inventory: MigrationInventory;
  lastMigrationReport: MigrationRunReport | null;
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
  const [notice, setNotice] = useState<{ type: 'ok' | 'warn'; text: string } | null>(null);
  const [diagLog, setDiagLog] = useState<string | null>(null);
  const [testingTool, setTestingTool] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // D1 + KV + R2 Migration state
  const [selectedTargets, setSelectedTargets] = useState<Record<MigrationTarget, boolean>>({
    d1: true,
    kv: true,
    r2: true,
  });
  const [migratingMode, setMigratingMode] = useState<'dry_run' | 'live' | null>(null);
  const [migrationReport, setMigrationReport] = useState<MigrationRunReport | null>(null);
  const [datasetFilter, setDatasetFilter] = useState<'all' | 'active' | 'kv_safe'>('active');

  const loadStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/infra/cloudflare/status');
      if (res.ok) {
        const json = (await res.json()) as CloudflareStatusResponse;
        setData(json);
        setDraft(json.routing);
        if (json.lastMigrationReport) {
          setMigrationReport(json.lastMigrationReport);
        }
      }
    } catch {
      setNotice({ type: 'warn', text: 'Không tải được trạng thái hạ tầng Cloudflare Edge.' });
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
        setNotice({
          type: 'ok',
          text: 'Đã lưu cấu hình định tuyến D1 · KV · R2 và tham số tối ưu Cloudflare Edge.',
        });
        void loadStatus();
      } else {
        setNotice({
          type: 'warn',
          text:
            json?.error ||
            'Cần đăng nhập tài khoản Quản trị viên Google đã xác thực để lưu cấu hình hạ tầng.',
        });
      }
    } catch {
      setNotice({ type: 'warn', text: 'Lỗi kết nối máy chủ khi lưu cấu hình.' });
    } finally {
      setSaving(false);
    }
  };

  const runMigration = async (dryRun: boolean) => {
    const targets = (['d1', 'kv', 'r2'] as const).filter((k) => selectedTargets[k]);
    if (targets.length === 0) {
      setNotice({ type: 'warn', text: 'Vui lòng chọn ít nhất một đích (D1, KV hoặc R2).' });
      return;
    }
    setMigratingMode(dryRun ? 'dry_run' : 'live');
    setNotice(null);
    try {
      const res = await fetch('/api/cloudflare/migration/push-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targets, dryRun }),
      });
      const json = (await res.json()) as {
        ok?: boolean;
        report?: MigrationRunReport;
        error?: string;
      };
      if (res.ok && json.ok && json.report) {
        setMigrationReport(json.report);
        const isOk =
          json.report.overallStatus === 'synced' || json.report.overallStatus === 'dry_run_ready';
        setNotice({
          type: isOk ? 'ok' : 'warn',
          text:
            json.report.overallStatus === 'synced'
              ? `Hoàn tất đẩy dữ liệu lên Cloudflare (${targets.map((t) => t.toUpperCase()).join(' + ')}) trong ${json.report.durationMs} ms.`
              : json.report.overallStatus === 'dry_run_ready'
                ? `Kiểm tra đóng gói hoàn tất (${formatBytes(json.report.totalBytes)}) — sẵn sàng đồng bộ lên Cloudflare D1 · KV · R2.`
                : 'Một số dịch vụ Cloudflare chưa có khóa môi trường trong Secrets máy chủ — xem chi tiết từng tầng bên dưới.',
        });
      } else {
        setNotice({
          type: 'warn',
          text:
            json?.error ||
            'Vui lòng đăng nhập tài khoản Quản trị viên Google đã xác thực để chạy lệnh chuyển dữ liệu.',
        });
      }
    } catch {
      setNotice({ type: 'warn', text: 'Không thể kết nối máy chủ khi thực hiện đồng bộ.' });
    } finally {
      setMigratingMode(null);
    }
  };

  const handleAuthenticatedDownload = async (endpoint: string, filename: string) => {
    setNotice(null);
    try {
      const res = await fetch(endpoint);
      if (!res.ok) {
        const errJson = (await res.json().catch(() => ({}))) as { error?: string };
        setNotice({
          type: 'warn',
          text:
            errJson.error ||
            'Cần đăng nhập tài khoản Quản trị viên Google đã xác thực để tải gói xuất dữ liệu này.',
        });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      setNotice({ type: 'ok', text: `Đã tải xuống tệp ${filename}.` });
    } catch {
      setNotice({ type: 'warn', text: `Không thể tải xuống tệp ${filename}.` });
    }
  };

  const runLiveDiagnostic = async (kind: 'd1' | 'kv' | 'r2' | 'turn' | 'sfu' | 'stream') => {
    setTestingTool(kind);
    setDiagLog(null);
    try {
      if (kind === 'd1') {
        const res = await fetch('/api/cloudflare/d1/test', { method: 'POST' });
        const json = await res.json();
        setDiagLog(`[Cloudflare D1] ${json.message || json.error || 'Chưa xác thực hoặc thiếu ENV.'}`);
      } else if (kind === 'kv') {
        const res = await fetch('/api/cloudflare/kv/test', { method: 'POST' });
        const json = await res.json();
        setDiagLog(`[Cloudflare KV] ${json.message || json.error || 'Chưa xác thực hoặc thiếu ENV.'}`);
      } else if (kind === 'r2') {
        const res = await fetch('/api/cloudflare/r2/test', { method: 'POST' });
        const json = await res.json();
        setDiagLog(`[Cloudflare R2] ${json.message || json.error || 'Chưa xác thực hoặc thiếu ENV.'}`);
      } else if (kind === 'turn') {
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
      } else {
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

  if (loading) {
    return (
      <div className="space-y-5">
        <CloudflareRealtimeStreamControlCenter onOpenPublicLiveWatch={onOpenPublicLiveWatch} />
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-xs text-slate-600 flex items-center gap-2">
          <RefreshCw className="w-4 h-4 animate-spin text-[#0F2D52]" aria-hidden="true" />
          <span>Đang đọc trạng thái hạ tầng Cloudflare D1 · KV · R2 &amp; Google Meet Add-on...</span>
        </div>
      </div>
    );
  }

  if (!data || !draft || !data.inventory) {
    return (
      <div className="space-y-5">
        <CloudflareRealtimeStreamControlCenter onOpenPublicLiveWatch={onOpenPublicLiveWatch} />
      </div>
    );
  }

  const { readiness, inventory, googleMeetUrls } = data;
  const filteredDatasets = inventory.datasets.filter((ds) => {
    if (datasetFilter === 'active') return ds.exists;
    if (datasetFilter === 'kv_safe') return ds.exists && ds.isPublicKvSafe;
    return true;
  });

  const regionFlag = draft.edgeOptimization.regionHint === 'apac' ? ' --location=apac' : '';
  const wranglerCliScript = [
    `npx wrangler d1 create ${draft.d1DatabaseName}${regionFlag}`,
    `npx wrangler kv namespace create TKS_KV`,
    `npx wrangler r2 bucket create ${draft.r2BucketName}${regionFlag}`,
    `npx wrangler r2 bucket cors set ${draft.r2BucketName} --file=tks-r2-cors-policy.json`,
    `npx wrangler d1 execute ${draft.d1DatabaseName} --remote --file=tks-d1-migration.sql`,
    `npx wrangler kv bulk put --binding=TKS_KV tks-kv-bulk.json`,
  ].join('\n');

  const updateEdgeOpt = (patch: Partial<CloudflareEdgeOptimizationConfig>) => {
    setDraft({
      ...draft,
      edgeOptimization: {
        ...draft.edgeOptimization,
        ...patch,
      },
    });
  };

  return (
    <div className="space-y-5">
      <CloudflareRealtimeStreamControlCenter onOpenPublicLiveWatch={onOpenPublicLiveWatch} />

      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <Cloud className="w-4 h-4 text-[#0F2D52] shrink-0" aria-hidden="true" />
            <span>Hạ tầng Cloudflare Edge APAC</span>
            <span aria-hidden="true">·</span>
            <span>D1 SQLite · KV Hot-Cache · R2 0đ Egress · Smart Placement</span>
          </div>
          <h2 className="font-display text-lg font-bold text-[#0F2D52]">
            Chuyển Dữ Liệu Lên Cloudflare (D1 · KV · R2) & Tối Ưu Hạ Tầng Biên
          </h2>
          <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">
            Đồng bộ trọn bộ {inventory.totalDatasets} tập dữ liệu vào <strong className="text-[#0F2D52]">Cloudflare D1 (5 GB)</strong>,
            tăng tốc đọc dưới 25ms tại PoP Hà Nội/TP.HCM qua <strong className="text-[#0F2D52]">Cloudflare KV (1 GB · không lưu PII nhạy cảm)</strong>,
            và lưu bản sao lưu + media miễn phí băng thông trên <strong className="text-[#0F2D52]">Cloudflare R2 (10 GB)</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadStatus()}
            className="min-h-[40px] px-3.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Làm mới</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSaveRouting()}
            className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{saving ? 'Đang lưu...' : 'Lưu Cấu Hình Cloudflare'}</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs flex items-center gap-2 ${
            notice.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-200 bg-amber-50 text-amber-950'
          }`}
        >
          {notice.type === 'ok' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" aria-hidden="true" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* 1. 6-SERVICE CLOUDFLARE FREE-TIER & ENV READINESS MATRIX */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
        {[
          {
            title: 'Cloudflare D1 SQL',
            quota: '5 GB · 5M reads/ngày',
            ready: readiness.d1DatabaseReady,
            envHint: 'CLOUDFLARE_D1_DATABASE_ID',
            icon: Database,
            activeNote: `${inventory.totalDatasets} bảng · ${inventory.totalRecords} bản ghi`,
          },
          {
            title: 'Cloudflare KV Cache',
            quota: '1 GB · 100k reads/ngày',
            ready: readiness.kvCacheReady,
            envHint: 'CLOUDFLARE_KV_NAMESPACE_ID',
            icon: Zap,
            activeNote: `${inventory.estimatedKvKeysPlanned} khóa công khai (TTL ${draft.edgeOptimization.kvCmsTtlSeconds}s)`,
          },
          {
            title: 'Cloudflare R2 Media',
            quota: '10 GB · 0đ phí Egress',
            ready: readiness.r2StorageReady,
            envHint: 'CLOUDFLARE_R2_ACCESS_KEY_ID',
            icon: HardDrive,
            activeNote: `${formatBytes(inventory.totalBytes)} · ${inventory.totalR2AssetsDetected} media`,
          },
          {
            title: 'Cloudflare SFU + TURN',
            quota: '1,000 GB/tháng miễn phí',
            ready: readiness.realtimeSfuReady && readiness.turnRelayReady,
            envHint: 'CLOUDFLARE_CALLS_APP_*',
            icon: Wifi,
            activeNote: 'STUN PoP Hà Nội/TP.HCM sẵn sàng',
          },
          {
            title: 'Cloudflare Stream',
            quota: 'Simulcast YT · FB · Zalo',
            ready: readiness.streamLiveReady,
            envHint: 'CLOUDFLARE_API_TOKEN',
            icon: Radio,
            activeNote: 'LL-HLS không tốn CPU server',
          },
          {
            title: 'Google Meet 4-Board',
            quota: '0đ Video/Mic · 20–100 HS',
            ready: readiness.googleMeetAddonReady,
            envHint: 'GOOGLE_MEET_CLOUD_PROJECT_NUMBER',
            icon: Video,
            activeNote: 'Nhúng 4 Bảng ZPD vào Main Stage',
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
                  <Icon className="w-3.5 h-3.5 text-[#0F2D52] shrink-0" aria-hidden="true" />
                  <span>{card.title}</span>
                </span>
                <span
                  className={`text-[10px] font-mono font-bold whitespace-nowrap ${
                    card.ready ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {card.ready ? 'SẴN SÀNG' : 'CHỜ ENV'}
                </span>
              </div>
              <p className="text-sm font-extrabold text-[#0F2D52] font-mono tabular-nums">
                {card.quota}
              </p>
              <div className="space-y-0.5 text-[11px] text-slate-500">
                <p className="truncate">{card.activeNote}</p>
                <p className="font-mono text-[10px] text-slate-400 truncate">{card.envHint}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* 2. UNIFIED D1 + KV + R2 DATA MIGRATION CENTER */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
        <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-2">
              <CloudUpload className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
              <span>Trung Tâm Chuyển Dữ Liệu Trực Tiếp Lên Cloudflare D1 · KV · R2</span>
            </h3>
            <p className="text-xs text-slate-600 font-mono tabular-nums">
              {inventory.totalDatasets} tập dữ liệu · {inventory.totalRecords} bản ghi ·{' '}
              {formatBytes(inventory.totalBytes)} · D1: {inventory.estimatedD1UsagePct}% / 5 GB ·
              KV: {inventory.estimatedKvKeysPlanned} khóa ({inventory.estimatedKvDailyWritePct}% hạn mức ghi/ngày) ·
              R2: {inventory.estimatedR2UsagePct}% / 10 GB
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={migratingMode !== null}
              onClick={() => void runMigration(true)}
              className="min-h-[40px] px-3.5 rounded-lg border border-[#0F2D52] bg-white hover:bg-[#F8FAFC] disabled:opacity-50 text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Gauge className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{migratingMode === 'dry_run' ? 'Đang kiểm tra...' : 'Kiểm tra Dry-Run'}</span>
            </button>
            <button
              type="button"
              disabled={migratingMode !== null}
              onClick={() => void runMigration(false)}
              className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {migratingMode === 'live'
                  ? 'Đang đẩy lên Cloudflare...'
                  : 'Đẩy Dữ Liệu Lên D1 · KV · R2'}
              </span>
            </button>
          </div>
        </div>

        {/* Target Selector & Resource Names */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {[
            {
              id: 'd1' as const,
              title: '1. Cloudflare D1 (SQLite Biên APAC)',
              desc: 'Lưu toàn bộ dữ liệu giao dịch CMS, ERP, bài thi, lịch học, cấu hình bằng câu lệnh SQL tham số hóa.',
              fieldLabel: 'Tên D1 Database',
              fieldValue: draft.d1DatabaseName,
              onFieldChange: (v: string) => setDraft({ ...draft, d1DatabaseName: v }),
            },
            {
              id: 'kv' as const,
              title: '2. Cloudflare KV (Edge Hot-Cache)',
              desc: 'Chỉ đẩy khóa dữ liệu công khai (CMS, danh mục máy tính, gói AI, lịch live) để tải <25ms tại PoP VN — tuyệt đối không đẩy PII.',
              fieldLabel: 'Tên KV Namespace',
              fieldValue: draft.kvNamespaceName,
              onFieldChange: (v: string) => setDraft({ ...draft, kvNamespaceName: v }),
            },
            {
              id: 'r2' as const,
              title: '3. Cloudflare R2 (Media & Backup 0đ Egress)',
              desc: 'Lưu bản chụp toàn hệ thống, danh mục media, video/PDF bài giảng với Cache-Control tối ưu không tốn phí băng thông.',
              fieldLabel: 'Tên R2 Bucket',
              fieldValue: draft.r2BucketName,
              onFieldChange: (v: string) => setDraft({ ...draft, r2BucketName: v }),
            },
          ].map((target) => (
            <div
              key={target.id}
              className={`rounded-lg border p-3.5 space-y-2.5 ${
                selectedTargets[target.id]
                  ? 'border-[#0F2D52] bg-[#F8FAFC]'
                  : 'border-slate-200 bg-white opacity-75'
              }`}
            >
              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedTargets[target.id]}
                  onChange={(e) =>
                    setSelectedTargets((prev) => ({ ...prev, [target.id]: e.target.checked }))
                  }
                  className="mt-0.5 rounded border-slate-300 text-[#0F2D52]"
                />
                <div className="space-y-0.5">
                  <span className="block text-xs font-bold text-[#0F2D52]">{target.title}</span>
                  <span className="block text-[11px] text-slate-600 leading-relaxed">
                    {target.desc}
                  </span>
                </div>
              </label>
              <div className="space-y-1 pt-1">
                <span className="block text-[11px] font-semibold text-slate-600">
                  {target.fieldLabel}
                </span>
                <input
                  type="text"
                  value={target.fieldValue}
                  onChange={(e) => target.onFieldChange(e.target.value)}
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white font-mono text-xs text-[#0F2D52]"
                />
              </div>
            </div>
          ))}
        </div>

        {/* Live Migration Execution Result Table */}
        {migrationReport && (
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#0F2D52]">
                Kết quả lượt chạy gần nhất ({migrationReport.mode === 'dry_run' ? 'Kiểm tra Dry-Run' : 'Đồng bộ trực tiếp'})
              </span>
              <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                {migrationReport.runId} · {migrationReport.durationMs} ms ·{' '}
                {new Date(migrationReport.completedAt).toLocaleTimeString('vi-VN')}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[11px] text-slate-500 font-semibold">
                    <th className="py-2 px-4">Tầng Cloudflare</th>
                    <th className="py-2 px-3">Trạng thái</th>
                    <th className="py-2 px-3 text-right">Số mục</th>
                    <th className="py-2 px-3 text-right">Dung lượng</th>
                    <th className="py-2 px-3 text-right">Độ trễ</th>
                    <th className="py-2 px-4">Chi tiết</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {migrationReport.results.map((r) => (
                    <tr key={r.target}>
                      <td className="py-2.5 px-4 font-mono font-bold text-[#0F2D52] uppercase">
                        {r.target}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] font-semibold">
                        <span
                          className={
                            r.status === 'synced' || r.status === 'dry_run_ready'
                              ? 'text-emerald-700'
                              : r.status === 'missing_env'
                                ? 'text-amber-700'
                                : 'text-[#C8102E]'
                          }
                        >
                          {r.status === 'synced'
                            ? 'Đã đồng bộ'
                            : r.status === 'dry_run_ready'
                              ? 'Sẵn sàng đẩy'
                              : r.status === 'missing_env'
                                ? 'Chờ khóa ENV'
                                : 'Lỗi kết nối'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0F2D52]">
                        {r.itemsProcessed}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatBytes(r.bytesProcessed)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {r.latencyMs} ms
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">{r.message}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Export Files & Filterable Complete Dataset Table */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'active', label: `Đang có dữ liệu (${inventory.totalDatasets})` },
                  {
                    id: 'kv_safe',
                    label: `Tầng KV công khai (${inventory.datasets.filter((d) => d.exists && d.isPublicKvSafe).length})`,
                  },
                  { id: 'all', label: `Tất cả (${inventory.datasets.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setDatasetFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    datasetFilter === tab.id
                      ? 'bg-white text-[#0F2D52] shadow-sm'
                      : 'text-slate-600 hover:text-[#0F2D52]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void handleAuthenticatedDownload(
                    '/api/cloudflare/migration/d1-sql',
                    'tks-d1-migration.sql'
                  )
                }
                className="min-h-[36px] px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Xuất D1 (.sql)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void handleAuthenticatedDownload(
                    '/api/cloudflare/migration/kv-bulk',
                    'tks-kv-bulk.json'
                  )
                }
                className="min-h-[36px] px-3 rounded-lg border border-[#0F2D52] text-[#0F2D52] hover:bg-[#0F2D52] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Xuất KV (.json)</span>
              </button>
              <a
                href="/api/cloudflare/migration/wrangler-toml"
                download="wrangler.toml"
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-[#0F2D52] hover:border-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>wrangler.toml</span>
              </a>
              <a
                href="/api/cloudflare/migration/r2-cors"
                download="tks-r2-cors-policy.json"
                className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-[#0F2D52] hover:border-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>R2 CORS (.json)</span>
              </a>
            </div>
          </div>

          <div className="border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-slate-200 text-[11px] text-slate-500 font-semibold">
                  <th className="py-2.5 px-3.5">Tập dữ liệu</th>
                  <th className="py-2.5 px-3">Phân hệ nghiệp vụ</th>
                  <th className="py-2.5 px-3 text-right">Bản ghi</th>
                  <th className="py-2.5 px-3 text-right">Dung lượng</th>
                  <th className="py-2.5 px-3.5 text-right">Đích đồng bộ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDatasets.map((ds) => (
                  <tr key={ds.key} className="hover:bg-[#F8FAFC]">
                    <td className="py-2.5 px-3.5 font-mono text-[11px] font-semibold text-[#0F2D52]">
                      {ds.key}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{ds.category}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#0F2D52]">
                      {ds.recordCount}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatBytes(ds.sizeBytes)}
                    </td>
                    <td className="py-2.5 px-3.5 text-right font-mono text-[11px]">
                      {ds.exists ? (
                        <span className="text-emerald-700 font-semibold">
                          {ds.isPublicKvSafe
                            ? `D1 · KV (${ds.kvTtlSeconds}s) · R2`
                            : 'D1 · R2 riêng tư (Che PII)'}
                        </span>
                      ) : (
                        <span className="text-slate-400">Chưa phát sinh</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Copyable Wrangler CLI Provisioning Script */}
          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#0F2D52]">
                Chuỗi lệnh Wrangler CLI khởi tạo & nạp D1 · KV · R2 (chạy 1 lần)
              </span>
              <button
                type="button"
                onClick={() => copyText('wrangler-cli', wranglerCliScript)}
                className="text-xs font-semibold text-[#0F2D52] hover:text-[#C8102E] inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{copiedId === 'wrangler-cli' ? 'Đã sao chép' : 'Sao chép lệnh'}</span>
              </button>
            </div>
            <pre className="text-[11px] font-mono text-slate-700 overflow-x-auto leading-relaxed">
              {wranglerCliScript}
            </pre>
          </div>
        </div>
      </div>

      {/* 3. OPTIMAL CLOUDFLARE INFRASTRUCTURE TUNING & LIVE DIAGNOSTICS */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Left: Edge Optimization Parameters + Video Transport */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
              <Server className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
              <span>Cấu Hình Tối Ưu Hạ Tầng Cloudflare Edge & Lưu Trữ</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Tối ưu độ trễ cho người dùng Việt Nam (APAC PoP Hà Nội / TP.HCM / Singapore) và tự động đồng bộ hai chiều.
            </p>
          </div>

          {/* Optimization Switches */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            {[
              {
                key: 'smartPlacement' as const,
                label: 'Smart Placement (Đặt Worker gần D1 APAC)',
                checked: draft.edgeOptimization.smartPlacement,
              },
              {
                key: 'tieredCacheEnabled' as const,
                label: 'Smart Tiered Cache (Giảm tải origin 80%)',
                checked: draft.edgeOptimization.tieredCacheEnabled,
              },
              {
                key: 'http3QuicEnabled' as const,
                label: 'HTTP/3 + QUIC (Ổn định trên 4G Việt Nam)',
                checked: draft.edgeOptimization.http3QuicEnabled,
              },
              {
                key: 'brotliCompression' as const,
                label: 'Nén Brotli + Early Hints 103',
                checked: draft.edgeOptimization.brotliCompression,
              },
              {
                key: 'dualWriteOnMutation' as const,
                label: 'Tự đồng bộ D1 + làm nóng KV khi lưu CMS',
                checked: draft.edgeOptimization.dualWriteOnMutation,
              },
              {
                key: 'wafStrictTls' as const,
                label: 'Full (Strict) TLS + Chặn truy cập bất thường',
                checked: draft.edgeOptimization.wafStrictTls,
              },
            ].map((opt) => (
              <label
                key={opt.key}
                className="flex items-start gap-2 p-2.5 rounded-lg border border-slate-200 bg-[#F8FAFC] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={opt.checked}
                  onChange={(e) => updateEdgeOpt({ [opt.key]: e.target.checked })}
                  className="mt-0.5 rounded border-slate-300 text-[#0F2D52]"
                />
                <span className="text-[11px] font-medium text-[#0F2D52] leading-snug">
                  {opt.label}
                </span>
              </label>
            ))}
          </div>

          {/* Region & TTL Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 text-xs">
              <span className="block font-semibold text-[#0F2D52]">Vùng ưu tiên D1/R2</span>
              <select
                value={draft.edgeOptimization.regionHint}
                onChange={(e) =>
                  updateEdgeOpt({ regionHint: e.target.value as CloudflareRegionHint })
                }
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52] bg-white"
              >
                <option value="apac">APAC (Tối ưu Việt Nam)</option>
                <option value="auto">Tự động toàn cầu</option>
              </select>
            </label>
            <label className="space-y-1 text-xs">
              <span className="block font-semibold text-[#0F2D52]">TTL KV CMS (giây)</span>
              <input
                type="number"
                min={60}
                max={86400}
                value={draft.edgeOptimization.kvCmsTtlSeconds}
                onChange={(e) =>
                  updateEdgeOpt({ kvCmsTtlSeconds: Number(e.target.value) || 300 })
                }
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 font-mono text-xs text-[#0F2D52]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="block font-semibold text-[#0F2D52]">TTL KV Live (giây)</span>
              <input
                type="number"
                min={60}
                max={3600}
                value={draft.edgeOptimization.kvLiveTtlSeconds}
                onChange={(e) =>
                  updateEdgeOpt({ kvLiveTtlSeconds: Number(e.target.value) || 60 })
                }
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 font-mono text-xs text-[#0F2D52]"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs">
              <span className="block font-semibold text-[#0F2D52]">Đường dẫn CDN R2 công khai</span>
              <input
                type="url"
                value={draft.r2PublicBaseUrl}
                onChange={(e) => setDraft({ ...draft, r2PublicBaseUrl: e.target.value })}
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 font-mono text-xs text-[#0F2D52]"
              />
            </label>
            <label className="space-y-1 text-xs">
              <span className="block font-semibold text-[#0F2D52]">Kênh Video Phòng Học 4 Bảng</span>
              <select
                value={draft.videoTransportMode}
                onChange={(e) =>
                  setDraft({ ...draft, videoTransportMode: e.target.value as VideoTransportMode })
                }
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52] bg-white"
              >
                <option value="google_meet_addon">Google Meet Add-on (0đ phí video)</option>
                <option value="cloudflare_sfu">Cloudflare Realtime SFU + TURN (1TB Free)</option>
                <option value="p2p_cloudflare_stun">WebRTC P2P + Cloudflare STUN (Nhóm 1–5 HS)</option>
              </select>
            </label>
          </div>

          {/* 6-Service Live Diagnostics */}
          <div className="border-t border-slate-100 pt-3.5 space-y-2.5">
            <span className="block text-xs font-bold text-[#0F2D52]">
              Kiểm tra kết nối trực tiếp tới 6 cụm dịch vụ Cloudflare
            </span>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { id: 'd1', label: 'Test D1 SQL' },
                  { id: 'kv', label: 'Test KV Cache' },
                  { id: 'r2', label: 'Test R2 Bucket' },
                  { id: 'turn', label: 'Test TURN/STUN' },
                  { id: 'sfu', label: 'Test SFU 1TB' },
                  { id: 'stream', label: 'Test Stream Live' },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.id}
                  type="button"
                  disabled={testingTool !== null}
                  onClick={() => void runLiveDiagnostic(btn.id)}
                  className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] whitespace-nowrap shrink-0 cursor-pointer"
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

        {/* Right: Livestream Public Share & Google Meet Embedded 4-Board Add-on */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
              <MonitorPlay className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
              <span>Google Meet Add-on & Đường Link Livestream Công Khai</span>
            </h3>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Nhúng trọn 4 Bảng ZPD vào khung chính Google Meet và quản lý link phát đồng thời YouTube · Facebook · Zalo.
            </p>
          </div>

          {/* Interactive Live Preview Launchers */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onOpenGoogleMeetPreview?.('sidepanel')}
              className="min-h-[40px] px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Layers className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Mở Side Panel Meet</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenGoogleMeetPreview?.('mainstage')}
              className="min-h-[40px] px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <MonitorPlay className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Mở Main Stage 4 Bảng</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenGoogleMeetPreview?.('exam')}
              className="min-h-[40px] px-3 rounded-lg border border-[#0F2D52] bg-white hover:bg-[#0F2D52] hover:text-white text-[#0F2D52] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            >
              <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Phòng Thi Chấm AI</span>
            </button>
            {onOpenPublicLiveWatch && (
              <button
                type="button"
                onClick={onOpenPublicLiveWatch}
                className="min-h-[40px] px-3 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-[#C8102E] text-xs font-bold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Radio className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Trang Xem Live (#live)</span>
              </button>
            )}
          </div>

          {/* Public Watch URLs */}
          <div className="border-t border-slate-100 pt-3 space-y-2.5">
            <span className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
              <Share2 className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
              <span>Kênh Xem Live Công Khai (Ẩn thông tin học sinh)</span>
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="space-y-1">
                <span className="block text-[11px] font-semibold text-slate-600">YouTube Live URL</span>
                <input
                  type="url"
                  value={draft.publicWatchUrls.youtubeLiveUrl}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      publicWatchUrls: { ...draft.publicWatchUrls, youtubeLiveUrl: e.target.value },
                    })
                  }
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] font-semibold text-slate-600">Facebook Live URL</span>
                <input
                  type="url"
                  value={draft.publicWatchUrls.facebookLiveUrl}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      publicWatchUrls: { ...draft.publicWatchUrls, facebookLiveUrl: e.target.value },
                    })
                  }
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] font-semibold text-slate-600">Zalo OA / LL-HLS</span>
                <input
                  type="url"
                  value={draft.publicWatchUrls.zaloOaBroadcastUrl}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      publicWatchUrls: { ...draft.publicWatchUrls, zaloOaBroadcastUrl: e.target.value },
                    })
                  }
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </label>
              <label className="space-y-1">
                <span className="block text-[11px] font-semibold text-slate-600">Quyền chia sẻ mặc định</span>
                <select
                  value={draft.defaultPublicSharePolicy}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      defaultPublicSharePolicy: e.target.value as LivePublicSharePolicy,
                    })
                  }
                  className="w-full min-h-[36px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52] bg-white"
                >
                  <option value="locked">Khóa mặc định</option>
                  <option value="public_watch">Cho phép xem công khai (Ẩn HS)</option>
                  <option value="public_affiliate">Công khai + Gắn mã giới thiệu</option>
                </select>
              </label>
            </div>
          </div>

          {/* Meet Endpoints */}
          <div className="border-t border-slate-100 pt-3 space-y-2">
            {[
              { id: 'sp', label: 'Side Panel URI', value: googleMeetUrls.sidePanelUri },
              { id: 'ms', label: 'Main Stage URL', value: googleMeetUrls.mainStageUrl },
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
                <div className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-700 break-all">
                  {row.value}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <a
              href="/api/integrations/google-meet/manifest.json"
              download="google-meet-addon-manifest.json"
              className="min-h-[36px] px-3 rounded-lg border border-[#0F2D52] text-[#0F2D52] hover:bg-[#0F2D52] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tải Manifest Meet (.json)</span>
            </a>
            <a
              href={draft.meetDefaultRoomUrl || 'https://meet.google.com/new'}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-slate-700 hover:border-[#0F2D52] hover:text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mở Google Meet</span>
            </a>
          </div>

          <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-[11px] text-slate-600 flex items-start gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Toàn bộ khóa kết nối Cloudflare (<code className="font-mono">CLOUDFLARE_API_TOKEN</code>,{' '}
              <code className="font-mono">CLOUDFLARE_D1_DATABASE_ID</code>,{' '}
              <code className="font-mono">CLOUDFLARE_KV_NAMESPACE_ID</code>,{' '}
              <code className="font-mono">CLOUDFLARE_R2_SECRET_ACCESS_KEY</code>) chỉ cấu hình trong{' '}
              <strong>Settings → Secrets</strong> ở máy chủ, không bao giờ lưu trên trình duyệt.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
