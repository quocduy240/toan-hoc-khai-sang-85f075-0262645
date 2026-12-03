import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cloud,
  Copy,
  ExternalLink,
  Plus,
  Radio,
  RefreshCw,
  Save,
  ShieldCheck,
  Terminal,
  Trash2,
  Video,
  Wifi,
} from 'lucide-react';

type SimulcastPlatform = 'youtube' | 'facebook' | 'tiktok' | 'custom_rtmp';

interface SimulcastOutputItem {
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

interface MediaSettingsState {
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
  outputs: SimulcastOutputItem[];
  updatedAt: string;
}

interface MediaConfigResponse {
  ok: boolean;
  ids: {
    liveInputName: string;
    liveInputUid: string;
    customerSubdomain: string;
    callsAppId: string;
    realtimeKitAppId: string;
    playbackUrls: {
      hlsUrl: string;
      whepUrl: string;
      iframeUrl: string;
      thumbnailUrl: string;
    };
  };
  webhookUrl: string;
  services: {
    realtimeSfu: { name: string; appId: string; configured: boolean; secretEnvVar: string };
    realtimeKit: { name: string; appId: string; configured: boolean; secretEnvVar: string };
    managedTurn: { name: string; configured: boolean; secretEnvVar: string };
    streamLiveWhip: { name: string; liveInputName: string; liveInputUid: string; configured: boolean; secretEnvVar: string };
    streamOutputsApi: { name: string; configured: boolean; secretEnvVar: string };
    streamWebhookVod: { name: string; configured: boolean; secretEnvVar: string };
    r2Archive: { name: string; bucket: string; configured: boolean };
  };
  settings: MediaSettingsState;
}

interface CloudflareRealtimeStreamControlCenterProps {
  onOpenPublicLiveWatch?: () => void;
}

const PLATFORM_LABELS: Record<SimulcastPlatform, string> = {
  youtube: 'YouTube Live',
  facebook: 'Facebook Live',
  tiktok: 'TikTok Live',
  custom_rtmp: 'RTMPS Tùy chỉnh',
};

const WRANGLER_SECRETS_CMD = [
  'npx wrangler secret put CLOUDFLARE_CALLS_APP_SECRET',
  'npx wrangler secret put CLOUDFLARE_STREAM_WHIP_URL',
  'npx wrangler secret put CLOUDFLARE_ACCOUNT_ID',
  'npx wrangler secret put CLOUDFLARE_API_TOKEN',
  'npx wrangler secret put CLOUDFLARE_TURN_TOKEN_ID',
  'npx wrangler secret put CLOUDFLARE_TURN_API_TOKEN',
  'npx wrangler secret put CLOUDFLARE_STREAM_WEBHOOK_SECRET',
].join('\n');

export function CloudflareRealtimeStreamControlCenter({
  onOpenPublicLiveWatch,
}: CloudflareRealtimeStreamControlCenterProps) {
  const [config, setConfig] = useState<MediaConfigResponse | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<MediaSettingsState | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'ok' | 'warn'; text: string } | null>(null);
  const [probeBusy, setProbeBusy] = useState<string | null>(null);
  const [probeResult, setProbeResult] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // New Simulcast output form state (Stream Key never persisted in plaintext)
  const [newPlatform, setNewPlatform] = useState<SimulcastPlatform>('youtube');
  const [newLabel, setNewLabel] = useState('YouTube Chính · Toán Học Khai Sáng');
  const [newRtmpUrl, setNewRtmpUrl] = useState('');
  const [newStreamKey, setNewStreamKey] = useState('');
  const [newPublicUrl, setNewPublicUrl] = useState('');
  const [outputBusy, setOutputBusy] = useState(false);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/cloudflare/media/config');
      if (res.ok) {
        const json = (await res.json()) as MediaConfigResponse;
        setConfig(json);
        setSettingsDraft(json.settings);
      }
    } catch {
      setNotice({ tone: 'warn', text: 'Không tải được cấu hình Cloudflare Realtime & Stream.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  const copyValue = (id: string, value: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    }
  };

  const runLiveProbe = async (target: 'sfu' | 'turn' | 'stream') => {
    setProbeBusy(target);
    setProbeResult(null);
    const t0 = performance.now();
    try {
      const endpoint =
        target === 'sfu'
          ? '/api/cloudflare/sfu/session'
          : target === 'turn'
            ? '/api/cloudflare/turn/credentials'
            : '/api/cloudflare/stream/live-input';
      const res = await fetch(endpoint, { method: 'POST' });
      const json = await res.json().catch(() => ({}));
      const ms = Math.max(1, Math.round(performance.now() - t0));
      if (target === 'sfu') {
        setProbeResult(
          json.ok
            ? `Cloudflare Realtime SFU hoạt động (${ms}ms) · Phiên: ${String(json.sessionId || '').slice(0, 14)}...`
            : `${json.error || 'Chưa nạp CLOUDFLARE_CALLS_APP_SECRET'} (${ms}ms)`
        );
      } else if (target === 'turn') {
        setProbeResult(
          json.provider === 'cloudflare_turn'
            ? `Cloudflare Managed TURN sẵn sàng (${ms}ms) · ${Array.isArray(json.iceServers) ? json.iceServers.length : 1} máy chủ ICE.`
            : `Đang dùng Cloudflare STUN dự phòng (${ms}ms) — nạp CLOUDFLARE_TURN_TOKEN_ID & CLOUDFLARE_TURN_API_TOKEN để bật TURN Relay.`
        );
      } else {
        setProbeResult(
          json.apiConnected
            ? `Cloudflare Stream Live Input "${json.liveInputName}" đã kết nối API (${ms}ms) · Trạng thái: ${json.liveState || 'ready'} · Recording: ${json.recordingMode || 'automatic'}.`
            : `Live Input "${json.liveInputName || 'toan-khai-sang-live'}" (${json.liveInputUid || ''}) đã gắn ID (${ms}ms). Nạp CLOUDFLARE_ACCOUNT_ID + CLOUDFLARE_API_TOKEN để đồng bộ Outputs API.`
        );
      }
    } catch {
      setProbeResult('Không thể gọi API kiểm tra kết nối Cloudflare lúc này.');
    } finally {
      setProbeBusy(null);
    }
  };

  const handleSaveSettings = async () => {
    if (!settingsDraft) return;
    setSavingSettings(true);
    setNotice(null);
    try {
      const res = await fetch('/api/cloudflare/media/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settingsDraft),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setSettingsDraft(json.settings);
        setNotice({
          tone: 'ok',
          text: 'Đã lưu bộ thông số cài đặt lớp học ZPD 4 khối & liên kết kênh đa nền tảng.',
        });
        void loadConfig();
      } else {
        setNotice({
          tone: 'warn',
          text: json.error || 'Cần đăng nhập tài khoản Giáo viên / Quản trị viên để lưu cài đặt.',
        });
      }
    } catch {
      setNotice({ tone: 'warn', text: 'Lỗi mạng khi lưu cài đặt Cloudflare Realtime & Stream.' });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleCreateOutput = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStreamKey.trim()) return;
    setOutputBusy(true);
    setNotice(null);
    try {
      const res = await fetch('/api/cloudflare/stream/outputs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: newPlatform,
          label: newLabel.trim() || PLATFORM_LABELS[newPlatform],
          rtmpUrl: newRtmpUrl.trim() || undefined,
          streamKey: newStreamKey.trim(),
          publicUrl: newPublicUrl.trim() || undefined,
          enabled: true,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok) {
        setSettingsDraft((prev) => (prev ? { ...prev, outputs: json.outputs || [] } : prev));
        setNewStreamKey('');
        setNewRtmpUrl('');
        setNotice({
          tone: json.warning ? 'warn' : 'ok',
          text: json.warning || `Đã thêm kênh phát ${PLATFORM_LABELS[newPlatform]} thành công!`,
        });
      } else {
        setNotice({ tone: 'warn', text: json.error || 'Không thể thêm kênh phát đa nền tảng.' });
      }
    } catch {
      setNotice({ tone: 'warn', text: 'Lỗi kết nối khi thêm kênh Simulcast.' });
    } finally {
      setOutputBusy(false);
    }
  };

  const handleToggleOutput = async (uid: string, enabled: boolean) => {
    setOutputBusy(true);
    try {
      const res = await fetch(`/api/cloudflare/stream/outputs/${encodeURIComponent(uid)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok && Array.isArray(json.outputs)) {
        setSettingsDraft((prev) => (prev ? { ...prev, outputs: json.outputs } : prev));
      } else if (json.error) {
        setNotice({ tone: 'warn', text: json.error });
      }
    } finally {
      setOutputBusy(false);
    }
  };

  const handleDeleteOutput = async (uid: string) => {
    setOutputBusy(true);
    try {
      const res = await fetch(`/api/cloudflare/stream/outputs/${encodeURIComponent(uid)}`, {
        method: 'DELETE',
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.ok && Array.isArray(json.outputs)) {
        setSettingsDraft((prev) => (prev ? { ...prev, outputs: json.outputs } : prev));
      }
    } finally {
      setOutputBusy(false);
    }
  };

  if (loading || !config || !settingsDraft) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-5 text-xs text-slate-600 flex items-center gap-2">
        <RefreshCw className="w-4 h-4 animate-spin text-[#0F2D52]" aria-hidden="true" />
        <span>Đang tải Trung tâm Điều phối Cloudflare Realtime SFU & Stream Đa Nền Tảng...</span>
      </div>
    );
  }

  const serviceCards = [
    {
      key: 'sfu',
      title: config.services.realtimeSfu.name,
      idLine: `App ID: ${config.ids.callsAppId}`,
      ready: config.services.realtimeSfu.configured,
      secretHint: config.services.realtimeSfu.secretEnvVar,
      probe: 'sfu' as const,
    },
    {
      key: 'rtk',
      title: config.services.realtimeKit.name,
      idLine: `App ID: ${config.ids.realtimeKitAppId}`,
      ready: config.services.realtimeKit.configured,
      secretHint: config.services.realtimeKit.secretEnvVar,
      probe: null,
    },
    {
      key: 'turn',
      title: config.services.managedTurn.name,
      idLine: 'ICE Relay 4G/Wifi vượt tường lửa',
      ready: config.services.managedTurn.configured,
      secretHint: config.services.managedTurn.secretEnvVar,
      probe: 'turn' as const,
    },
    {
      key: 'whip',
      title: config.services.streamLiveWhip.name,
      idLine: `${config.ids.liveInputName} · ${config.ids.liveInputUid.slice(0, 12)}...`,
      ready: config.services.streamLiveWhip.configured,
      secretHint: config.services.streamLiveWhip.secretEnvVar,
      probe: 'stream' as const,
    },
    {
      key: 'outputs',
      title: config.services.streamOutputsApi.name,
      idLine: `${settingsDraft.outputs.filter((o) => o.enabled).length} kênh đang bật`,
      ready: config.services.streamOutputsApi.configured,
      secretHint: config.services.streamOutputsApi.secretEnvVar,
      probe: null,
    },
    {
      key: 'vod',
      title: config.services.streamWebhookVod.name,
      idLine: 'Tự động lưu VOD → D1 tks_recordings',
      ready: config.services.streamWebhookVod.configured,
      secretHint: config.services.streamWebhookVod.secretEnvVar,
      probe: null,
    },
  ];

  return (
    <section className="space-y-4">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Radio className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
            <span>Cloudflare Realtime SFU · Managed TURN · Stream Live Simulcast · Auto-VOD</span>
          </div>
          <h2 className="font-display text-lg font-bold text-[#0F2D52]">
            Trung Tâm Cài Đặt Lớp Học Realtime ZPD 4 Khối & Phát Live Đa Nền Tảng
          </h2>
          <p className="text-xs text-slate-600 max-w-3xl leading-relaxed">
            Quản lý đồng bộ <strong>toan-khai-sang-realtime</strong> (Âm thanh/Camera 2 chiều độ trễ &lt;300ms) và{' '}
            <strong>toan-khai-sang-live</strong> (Phát 1 chạm từ trình duyệt sang YouTube · Facebook · TikTok &amp; Tự động lưu VOD).
            Mọi khóa bí mật được giữ an toàn trong Cloudflare Worker Secrets, không bao giờ lộ ra trình duyệt.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onOpenPublicLiveWatch && (
            <button
              type="button"
              onClick={onOpenPublicLiveWatch}
              className="min-h-[40px] px-3.5 rounded-lg border border-[#0F2D52] text-[#0F2D52] hover:bg-[#0F2D52] hover:text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mở Trang Xem Live (#live)</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void loadConfig()}
            className="min-h-[40px] px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Làm mới trạng thái</span>
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`rounded-xl border px-4 py-3 text-xs flex items-center justify-between gap-2 ${
            notice.tone === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-amber-200 bg-amber-50 text-amber-900'
          }`}
        >
          <span>{notice.text}</span>
          <button type="button" onClick={() => setNotice(null)} className="underline text-[11px] cursor-pointer">
            Đóng
          </button>
        </div>
      )}

      {/* 6-Service Live Health Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
        {serviceCards.map((card) => (
          <div
            key={card.key}
            className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
          >
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-[#0F2D52]">{card.title}</h3>
                <span
                  className={`text-[11px] font-semibold inline-flex items-center gap-1 ${
                    card.ready ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>{card.ready ? 'Sẵn sàng' : 'Chờ nạp Secret'}</span>
                </span>
              </div>
              <p className="text-[11px] font-mono text-slate-600 break-all">{card.idLine}</p>
              {!card.ready && (
                <p className="text-[11px] text-slate-500">
                  Biến bí mật: <code className="font-mono text-[#0F2D52]">{card.secretHint}</code>
                </p>
              )}
            </div>

            {card.probe && (
              <button
                type="button"
                disabled={probeBusy === card.probe}
                onClick={() => void runLiveProbe(card.probe!)}
                className="min-h-[34px] px-3 rounded-lg border border-slate-300 hover:border-[#0F2D52] text-[#0F2D52] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer self-start"
              >
                <Activity className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{probeBusy === card.probe ? 'Đang kiểm tra...' : 'Kiểm tra kết nối thực'}</span>
              </button>
            )}
          </div>
        ))}
      </div>

      {probeResult && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs text-[#0F2D52] flex items-center gap-2">
          <Wifi className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span>{probeResult}</span>
        </div>
      )}

      {/* Two-Column Operational Settings: Simulcast Outputs Manager + ZPD 4-Grade Defaults */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left 7 cols: Multi-Platform Simulcast Outputs Manager */}
        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                <Video className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Quản Lý Kênh Simulcast Đa Nền Tảng (YouTube · Facebook · TikTok · RTMPS)</span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Thầy chỉ phát 1 luồng WHIP duy nhất từ trình duyệt — Cloudflare Stream tự nhân bản ra tất cả các kênh đang bật bên dưới.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleCreateOutput(e)} className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200">
            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-[#0F2D52]">Nền tảng phát sóng</label>
              <select
                value={newPlatform}
                onChange={(e) => {
                  const p = e.target.value as SimulcastPlatform;
                  setNewPlatform(p);
                  setNewLabel(`${PLATFORM_LABELS[p]} · Toán Học Khai Sáng`);
                }}
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
              >
                <option value="youtube">YouTube Live (RTMPS)</option>
                <option value="facebook">Facebook Live (RTMPS)</option>
                <option value="tiktok">TikTok Live (RTMPS)</option>
                <option value="custom_rtmp">Máy chủ RTMP/RTMPS tùy chỉnh</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-[#0F2D52]">Tên hiển thị kênh</label>
              <input
                type="text"
                value={newLabel}
                onChange={(e) => setNewLabel(e.target.value)}
                placeholder="VD: YouTube Toán Học Khai Sáng"
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
              />
            </div>

            {newPlatform === 'custom_rtmp' && (
              <div className="sm:col-span-2 space-y-1">
                <label className="block text-[11px] font-bold text-[#0F2D52]">Địa chỉ máy chủ RTMPS *</label>
                <input
                  type="text"
                  required
                  value={newRtmpUrl}
                  onChange={(e) => setNewRtmpUrl(e.target.value)}
                  placeholder="rtmps://live-server.example.com:443/live/"
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-[#0F2D52]">Stream Key (ẩn hoàn toàn sau khi lưu) *</label>
              <input
                type="password"
                required
                value={newStreamKey}
                onChange={(e) => setNewStreamKey(e.target.value)}
                placeholder="Dán Stream Key từ YouTube / Facebook / TikTok"
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-[11px] font-bold text-[#0F2D52]">Link kênh xem công khai (tuỳ chọn)</label>
              <input
                type="url"
                value={newPublicUrl}
                onChange={(e) => setNewPublicUrl(e.target.value)}
                placeholder="https://youtube.com/@ToanHocKhaiSang"
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
              />
            </div>

            <div className="sm:col-span-2 flex justify-end pt-1">
              <button
                type="submit"
                disabled={outputBusy || !newStreamKey.trim()}
                className="min-h-[38px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{outputBusy ? 'Đang đồng bộ...' : 'Thêm Kênh Phát Đa Nền Tảng'}</span>
              </button>
            </div>
          </form>

          {/* Configured Outputs Table */}
          {settingsDraft.outputs.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              Chưa có kênh Simulcast nào được gắn. Hãy thêm YouTube Live, Facebook Live hoặc TikTok Live ở khung trên.
            </p>
          ) : (
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
              {settingsDraft.outputs.map((out) => (
                <div
                  key={out.uid}
                  className="px-3.5 py-2.5 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                    <input
                      type="checkbox"
                      disabled={outputBusy}
                      checked={out.enabled}
                      onChange={(e) => void handleToggleOutput(out.uid, e.target.checked)}
                      className="rounded border-slate-300 text-[#0F2D52]"
                    />
                    <div className="min-w-0">
                      <p className="font-bold text-[#0F2D52] truncate">{out.label}</p>
                      <p className="text-[11px] font-mono text-slate-500 truncate">
                        {PLATFORM_LABELS[out.platform]} · Key: {out.maskedKeyHint} ·{' '}
                        {out.syncedToCloudflare ? 'Đã đồng bộ Cloudflare Stream' : 'Lưu cục bộ D1'}
                      </p>
                    </div>
                  </label>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[11px] font-semibold ${
                        out.enabled ? 'text-emerald-700' : 'text-slate-400'
                      }`}
                    >
                      {out.enabled ? 'Đang bật' : 'Tạm tắt'}
                    </span>
                    <button
                      type="button"
                      disabled={outputBusy}
                      onClick={() => void handleDeleteOutput(out.uid)}
                      aria-label={`Xóa kênh ${out.label}`}
                      className="p-1.5 rounded hover:bg-red-50 text-slate-400 hover:text-[#C8102E] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right 5 cols: ZPD 4-Grade Classroom Defaults + Webhook & Playback Endpoints */}
        <div className="xl:col-span-5 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
              <Cloud className="w-4 h-4 text-[#0F2D52]" aria-hidden="true" />
              <span>Cấu Hình Mặc Định Lớp Học ZPD 4 Khối</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-[#0F2D52]">Kênh âm thanh mặc định</label>
                <select
                  value={settingsDraft.defaultAudioRoute}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      defaultAudioRoute: e.target.value as MediaSettingsState['defaultAudioRoute'],
                    })
                  }
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                >
                  <option value="all">Phát cả 4 khối (Mặc định)</option>
                  <option value="cluster-1">Chỉ Bảng 1</option>
                  <option value="cluster-2">Chỉ Bảng 2</option>
                  <option value="cluster-3">Chỉ Bảng 3</option>
                  <option value="cluster-4">Chỉ Bảng 4</option>
                  <option value="bridge">Nhóm Cứu trợ ZPD</option>
                </select>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-[#0F2D52]">Chất lượng phát Live WHIP</label>
                <select
                  value={settingsDraft.videoQuality}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...settingsDraft,
                      videoQuality: e.target.value as '720p30' | '1080p30',
                    })
                  }
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                >
                  <option value="720p30">720p · 30fps (Khuyên dùng)</option>
                  <option value="1080p30">1080p · 30fps (Full HD)</option>
                </select>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsDraft.autoHideStudents}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, autoHideStudents: e.target.checked })
                  }
                  className="rounded border-slate-300 text-[#0F2D52]"
                />
                <span>Mặc định bật lớp phủ ẩn mặt &amp; tên học sinh khi phát Live công khai</span>
              </label>
              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsDraft.autoArchiveVod}
                  onChange={(e) =>
                    setSettingsDraft({ ...settingsDraft, autoArchiveVod: e.target.checked })
                  }
                  className="rounded border-slate-300 text-[#0F2D52]"
                />
                <span>Tự động lưu VOD bài giảng vào Kho Video (#recordings) &amp; Cổng Học Tập</span>
              </label>
            </div>

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <span className="block text-[11px] font-bold text-[#0F2D52]">
                Liên kết kênh xem công khai hiển thị trên Trang Live (#live)
              </span>
              {(
                [
                  { key: 'youtube' as const, label: 'YouTube' },
                  { key: 'facebook' as const, label: 'Facebook' },
                  { key: 'tiktok' as const, label: 'TikTok' },
                  { key: 'zalo' as const, label: 'Zalo OA' },
                ] as const
              ).map((item) => (
                <div key={item.key} className="flex items-center gap-2">
                  <span className="w-16 text-[11px] font-semibold text-slate-600 shrink-0">{item.label}</span>
                  <input
                    type="url"
                    value={settingsDraft.publicChannelLinks[item.key] || ''}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...settingsDraft,
                        publicChannelLinks: {
                          ...settingsDraft.publicChannelLinks,
                          [item.key]: e.target.value,
                        },
                      })
                    }
                    placeholder={`https://...`}
                    className="flex-1 min-h-[34px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={savingSettings}
              onClick={() => void handleSaveSettings()}
              className="w-full min-h-[40px] rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" aria-hidden="true" />
              <span>{savingSettings ? 'Đang lưu cài đặt...' : 'Lưu Bộ Thông Số Cài Đặt'}</span>
            </button>
          </div>

          {/* Copyable Webhook & Stream Playback Endpoints */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
            <h3 className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700" aria-hidden="true" />
              <span>Endpoint Webhook Auto-VOD &amp; Stream Playback</span>
            </h3>

            {[
              { id: 'webhook', label: 'Webhook Auto-VOD (Dán vào Cloudflare Stream → Webhooks)', value: config.webhookUrl },
              { id: 'iframe', label: 'Stream Iframe Player', value: config.ids.playbackUrls.iframeUrl },
              { id: 'hls', label: 'Stream LL-HLS Manifest', value: config.ids.playbackUrls.hlsUrl },
            ].map((row) => (
              <div key={row.id} className="space-y-1">
                <span className="block text-[11px] font-medium text-slate-500">{row.label}</span>
                <div className="flex items-center gap-1.5">
                  <code className="flex-1 px-2.5 py-1.5 rounded bg-[#F8FAFC] border border-slate-200 text-[11px] font-mono text-[#0F2D52] truncate">
                    {row.value}
                  </code>
                  <button
                    type="button"
                    onClick={() => copyValue(row.id, row.value)}
                    className="min-h-[30px] px-2.5 rounded border border-slate-300 hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" />
                    <span>{copiedId === row.id ? 'Đã chép' : 'Chép'}</span>
                  </button>
                </div>
              </div>
            ))}

            <details className="pt-1 border-t border-slate-100">
              <summary className="text-[11px] font-bold text-[#0F2D52] cursor-pointer inline-flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Lệnh nạp Cloudflare Worker Secrets (chạy 1 lần khi triển khai)</span>
              </summary>
              <div className="mt-2 space-y-1.5">
                <pre className="p-2.5 rounded-lg bg-[#0A203C] text-sky-100 text-[10px] font-mono overflow-x-auto leading-relaxed">
                  {WRANGLER_SECRETS_CMD}
                </pre>
                <button
                  type="button"
                  onClick={() => copyValue('secrets-cmd', WRANGLER_SECRETS_CMD)}
                  className="text-[11px] font-semibold text-[#0F2D52] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" aria-hidden="true" />
                  <span>{copiedId === 'secrets-cmd' ? 'Đã chép lệnh Wrangler Secrets' : 'Chép toàn bộ lệnh nạp Secrets'}</span>
                </button>
              </div>
            </details>
          </div>
        </div>
      </div>
    </section>
  );
}
