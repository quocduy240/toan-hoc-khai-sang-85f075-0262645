import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Users,
  Wifi,
} from 'lucide-react';

interface SystemHealthDeepPayload {
  status: string;
  authenticatedAs: {
    email: string;
    isAdmin: boolean;
    isTeacher: boolean;
  } | null;
  previewSafeMode: boolean;
  uptimeSeconds: number;
  memoryRssMb: number;
  memoryHeapUsedMb: number;
  websocket: {
    activeRooms: number;
    maxConcurrentRooms: number;
    totalPeers: number;
    maxStudentsPerRoom: number;
    totalBackpressureDrops: number;
    idleRoomTtlMinutes: number;
    rooms: Array<{
      roomId: string;
      peers: number;
      students: number;
      backpressureDrops: number;
    }>;
  };
  securityPosture: {
    firebaseTokenAuthActive: boolean;
    aiRateLimitPerMin: number;
    mutationRateLimitPerMin: number;
    atomicJsonWritesActive: boolean;
    whipHttpsAllowlistActive: boolean;
    r2PathTraversalGuardActive: boolean;
    katexStrictNoTrustActive: boolean;
    firestore60StudentRulesSynced: boolean;
    wsAntiRoleSpoofActive: boolean;
    metrics: {
      aiRateLimitBlocks: number;
      mutationRateLimitBlocks: number;
      unauthorizedBlocks: number;
      forbiddenBlocks: number;
      wsRoleSpoofBlocks: number;
      wsRateLimitBlocks: number;
      whipUrlBlocks: number;
      r2PathTraversalBlocks: number;
      evictedIdleRooms: number;
    };
  };
  cloudflare: {
    r2Configured: boolean;
    streamConfigured: boolean;
    turnConfigured: boolean;
    meetOriginReady?: boolean;
  };
  checkedAt: string;
}

function formatUptimeVi(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}g ${m}p`;
  if (m > 0) return `${m}p ${s}s`;
  return `${s}s`;
}

export function AdminSystemAuditPanel() {
  const [data, setData] = useState<SystemHealthDeepPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/system/health-deep');
      if (!res.ok) {
        throw new Error(`Máy chủ trả về mã ${res.status}`);
      }
      const json = (await res.json()) as SystemHealthDeepPayload;
      setData(json);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Không thể tải báo cáo kiểm toán hệ thống lúc này.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHealth();
  }, [loadHealth]);

  const metrics = data?.securityPosture.metrics;
  const totalBlocked = metrics
    ? metrics.unauthorizedBlocks +
      metrics.forbiddenBlocks +
      metrics.aiRateLimitBlocks +
      metrics.mutationRateLimitBlocks +
      metrics.whipUrlBlocks +
      metrics.r2PathTraversalBlocks +
      metrics.wsRoleSpoofBlocks +
      metrics.wsRateLimitBlocks
    : 0;

  const safeguardChecklist = data
    ? [
        {
          id: 'auth',
          title: 'Xác thực phiên quản trị & Xem thử an toàn',
          detail:
            'Các cổng ghi CMS, ERP, bảo mật phòng học và cấu hình hạ tầng yêu cầu tài khoản quản trị xác thực; khách chưa đăng nhập tự động được che số điện thoại và email nhạy cảm.',
          active: data.securityPosture.firebaseTokenAuthActive,
        },
        {
          id: 'ws_auth',
          title: 'Bảo vệ quyền Giáo viên phòng học trực tuyến',
          detail:
            'Xác minh quyền Giáo viên từ máy chủ cho lệnh xóa bảng, khóa mic, gom cụm bảng; vẫn cho phép Giáo viên đã đăng nhập chuyển vai để kiểm thử lớp học.',
          active: data.securityPosture.wsAntiRoleSpoofActive,
        },
        {
          id: 'rate_limit',
          title: 'Kiểm soát tần suất gọi AI & thao tác ghi',
          detail: `Giới hạn trượt ${data.securityPosture.aiRateLimitPerMin} lượt/phút cho cổng AI và ${data.securityPosture.mutationRateLimitPerMin} lượt/phút cho thao tác cập nhật để tránh nghẽn hệ thống.`,
          active: data.securityPosture.aiRateLimitPerMin > 0,
        },
        {
          id: 'atomic',
          title: 'Lưu dữ liệu nguyên tử chống hỏng tệp',
          detail:
            'Ghi tệp tạm rồi hoán đổi đồng bộ khi cập nhật dữ liệu CMS, ERP và Live Suite, giữ an toàn ngay cả khi máy chủ khởi động lại đột ngột.',
          active: data.securityPosture.atomicJsonWritesActive,
        },
        {
          id: 'whip',
          title: 'Kiểm duyệt chặt địa chỉ phát luồng Cloudflare',
          detail:
            'Chỉ cho phép phát luồng qua HTTPS tới đúng miền Cloudflare Stream hợp lệ, tự động chặn địa chỉ nội bộ hoặc miền lạ.',
          active: data.securityPosture.whipHttpsAllowlistActive,
        },
        {
          id: 'r2',
          title: 'Chuẩn hóa đường dẫn tệp lưu trữ R2',
          detail:
            'Kiểm tra thư mục cho phép và chặn ký tự leo thư mục khi tạo liên kết tải lên kho lưu trữ bài giảng R2.',
          active: data.securityPosture.r2PathTraversalGuardActive,
        },
        {
          id: 'katex',
          title: 'Hiển thị công thức Toán KaTeX an toàn',
          detail:
            'Khóa chế độ thực thi liên kết nhúng và giới hạn độ sâu mở rộng macro trên mọi khung hiển thị công thức Toán và máy tính GD&ĐT.',
          active: data.securityPosture.katexStrictNoTrustActive,
        },
        {
          id: 'firestore',
          title: 'Đồng bộ luật Firestore quy mô 60 học viên',
          detail:
            'Nâng trần sĩ số phòng học ZPD, nhóm học, lịch học và kho video lên 60–65 tài khoản cùng lưu trọn cấu hình gom bảng ZPD.',
          active: data.securityPosture.firestore60StudentRulesSynced,
        },
      ]
    : [];

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Header Strip */}
      <div className="px-6 py-4 bg-[#F8FAFC] border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#0F2D52] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-[#0F2D52]">
              Trung Tâm Kiểm Toán An Toàn & Sức Khỏe Hệ Thống
            </h3>
            <p className="text-xs text-slate-600 mt-0.5">
              Theo dõi thời gian thực bộ nhớ máy chủ, tải phòng học WebSocket, độ sẵn sàng Cloudflare và 8 lớp bảo vệ vận hành.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {data && (
            <span className="font-mono text-[11px] font-semibold text-slate-600 tabular-nums">
              {data.authenticatedAs
                ? `Phiên xác thực: ${data.authenticatedAs.email}`
                : 'Chế độ Xem thử an toàn (đã che PII)'}
            </span>
          )}
          <button
            type="button"
            onClick={() => void loadHealth()}
            disabled={loading}
            className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Quét lại</span>
          </button>
        </div>
      </div>

      <div className="p-6 space-y-6">
        {error && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-900 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        {data && (
          <>
            {/* 4 Key System Telemetry Cells */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold">Bộ nhớ máy chủ</span>
                  <Cpu className="w-4 h-4 text-[#0F2D52]" aria-hidden="true" />
                </div>
                <p className="font-mono text-2xl font-bold text-[#0F2D52] tabular-nums">
                  {data.memoryRssMb} MB
                </p>
                <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                  Heap: {data.memoryHeapUsedMb} MB · Uptime: {formatUptimeVi(data.uptimeSeconds)}
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold">Phòng học trực tuyến</span>
                  <Wifi className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                </div>
                <p className="font-mono text-2xl font-bold text-[#0F2D52] tabular-nums">
                  {data.websocket.activeRooms} / {data.websocket.maxConcurrentRooms}
                </p>
                <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                  {data.websocket.totalPeers} kết nối · Tự dọn sau {data.websocket.idleRoomTtlMinutes}p trống
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold">Sức chứa lớp chuẩn hóa</span>
                  <Users className="w-4 h-4 text-[#0F2D52]" aria-hidden="true" />
                </div>
                <p className="font-mono text-2xl font-bold text-[#0F2D52] tabular-nums">
                  {data.websocket.maxStudentsPerRoom} HS / phòng
                </p>
                <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                  Gói nghẽn bị xả: {data.websocket.totalBackpressureDrops} · Phòng đã dọn: {metrics?.evictedIdleRooms ?? 0}
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold">Yêu cầu bất thường đã chặn</span>
                  <Lock className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                </div>
                <p className="font-mono text-2xl font-bold text-[#0F2D52] tabular-nums">
                  {totalBlocked}
                </p>
                <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                  Auth: {(metrics?.unauthorizedBlocks ?? 0) + (metrics?.forbiddenBlocks ?? 0)} · WS: {(metrics?.wsRoleSpoofBlocks ?? 0) + (metrics?.wsRateLimitBlocks ?? 0)} · Link/R2: {(metrics?.whipUrlBlocks ?? 0) + (metrics?.r2PathTraversalBlocks ?? 0)}
                </p>
              </div>
            </div>

            {/* 8 Active Operational Safeguards Matrix */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h4 className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>8 Lớp Bảo Vệ & Đồng Bộ Dữ Liệu Đang Hoạt Động</span>
                </h4>
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  Kiểm tra lúc {new Date(data.checkedAt).toLocaleTimeString('vi-VN')}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {safeguardChecklist.map((item) => (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-lg border border-slate-200 bg-white flex items-start gap-3"
                  >
                    <CheckCircle2
                      className={`w-4 h-4 shrink-0 mt-0.5 ${
                        item.active ? 'text-emerald-700' : 'text-amber-600'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs font-bold text-[#0F2D52]">{item.title}</p>
                      <p className="text-[11px] text-slate-600 leading-relaxed">{item.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Active WebSocket Rooms Table */}
            <div className="space-y-2.5">
              <h4 className="font-display text-sm font-bold text-[#0F2D52]">
                Phòng Học WebSocket Đang Mở Trong Bộ Nhớ ({data.websocket.rooms.length})
              </h4>
              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-slate-200 text-slate-500 font-semibold">
                      <th className="py-2.5 px-3.5">Mã phòng</th>
                      <th className="py-2.5 px-3.5">Kết nối trực tuyến</th>
                      <th className="py-2.5 px-3.5">Học viên trong danh sách</th>
                      <th className="py-2.5 px-3.5">Gói nghẽn bị xả</th>
                      <th className="py-2.5 px-3.5">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.websocket.rooms.map((room) => (
                      <tr key={room.roomId} className="hover:bg-slate-50/70">
                        <td className="py-2.5 px-3.5 font-mono font-semibold text-[#0F2D52]">
                          {room.roomId}
                        </td>
                        <td className="py-2.5 px-3.5 font-mono tabular-nums text-slate-700">
                          {room.peers} thiết bị
                        </td>
                        <td className="py-2.5 px-3.5 font-mono tabular-nums text-slate-700">
                          {room.students} / {data.websocket.maxStudentsPerRoom} HS
                        </td>
                        <td className="py-2.5 px-3.5 font-mono tabular-nums text-slate-700">
                          {room.backpressureDrops}
                        </td>
                        <td className="py-2.5 px-3.5 font-semibold text-emerald-700">
                          Ổn định
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
