import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  Cloud,
  Cpu,
  Download,
  Loader2,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  ShoppingBag,
  Users,
  XCircle,
} from 'lucide-react';
import { downloadCsvFile } from '../utils/csvExport';
import { BackendAiPolicyPanel } from './BackendAiPolicyPanel';
import { useToast } from './ToastProvider';

type EdgeTab = 'ai_policy' | 'rbac' | 'audit' | 'orders' | 'cron';

interface RbacUserRow {
  uid: string;
  email: string;
  display_name?: string;
  displayName?: string;
  role: 'superadmin' | 'admin' | 'teacher' | 'student' | 'parent';
  status: string;
  grade_level?: string;
  gradeLevel?: string;
  updated_at?: string;
  updatedAt?: string;
}

interface AuditLogRow {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  ipHash: string;
  createdAt: string;
}

interface OrderRow {
  id: string;
  orderCode: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string;
  totalVnd: number;
  voucherCode: string | null;
  status: string;
  paymentRef: string | null;
  createdAt: string;
}

interface CronLogRow {
  id: string;
  jobName: string;
  cronExpr: string;
  status: string;
  processedCount: number;
  executedAt: string;
}

interface InfraStatusPayload {
  ok?: boolean;
  mode?: string;
  d1?: { bound?: boolean; jurisdiction?: string };
  kv?: { bound?: boolean; namespace?: string };
  r2?: { bound?: boolean; bucket?: string };
  durableObjects?: { zpdRoomBound?: boolean };
  secretsConfigured?: Record<string, boolean>;
}

const ROLE_LABELS: Record<string, string> = {
  superadmin: 'Quản trị tối cao',
  admin: 'Quản trị viên',
  teacher: 'Giáo viên',
  parent: 'Phụ huynh',
  student: 'Học sinh',
};

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('vi-VN', { hour12: false });
}

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')} đ`;
}

export function EdgeGovernanceCenter() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [subTab, setSubTab] = useState<EdgeTab>('ai_policy');
  const [searchTerm, setSearchTerm] = useState('');

  // RBAC Form state
  const [newEmail, setNewEmail] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<RbacUserRow['role']>('teacher');
  const [newGrade, setNewGrade] = useState('');

  const rbacQuery = useQuery<RbacUserRow[]>({
    queryKey: ['edge-admin-rbac'],
    queryFn: async () => {
      const res = await fetch('/api/admin/rbac');
      if (!res.ok) throw new Error(`Không thể tải danh bạ phân quyền (${res.status})`);
      const data = (await res.json()) as { users?: RbacUserRow[] };
      return Array.isArray(data.users) ? data.users : [];
    },
  });

  const auditQuery = useQuery<AuditLogRow[]>({
    queryKey: ['edge-admin-audit'],
    enabled: subTab === 'audit',
    queryFn: async () => {
      const res = await fetch('/api/admin/audit-logs?limit=100');
      if (!res.ok) throw new Error(`Không thể tải nhật ký kiểm toán (${res.status})`);
      const data = (await res.json()) as { logs?: AuditLogRow[] };
      return Array.isArray(data.logs) ? data.logs : [];
    },
  });

  const ordersQuery = useQuery<OrderRow[]>({
    queryKey: ['edge-admin-orders'],
    enabled: subTab === 'orders',
    queryFn: async () => {
      const res = await fetch('/api/orders');
      if (!res.ok) throw new Error(`Không thể tải danh sách đơn hàng (${res.status})`);
      const data = (await res.json()) as { orders?: OrderRow[] };
      return Array.isArray(data.orders) ? data.orders : [];
    },
  });

  const cronQuery = useQuery<CronLogRow[]>({
    queryKey: ['edge-admin-cron'],
    enabled: subTab === 'cron',
    queryFn: async () => {
      const res = await fetch('/api/admin/cron-logs');
      if (!res.ok) throw new Error(`Không thể tải lịch sử Cron (${res.status})`);
      const data = (await res.json()) as { logs?: CronLogRow[] };
      return Array.isArray(data.logs) ? data.logs : [];
    },
  });

  const infraQuery = useQuery<InfraStatusPayload>({
    queryKey: ['edge-infra-status'],
    enabled: subTab === 'cron',
    queryFn: async () => {
      const res = await fetch('/api/infra/cloudflare/status');
      if (!res.ok) return {};
      return (await res.json()) as InfraStatusPayload;
    },
  });

  const upsertRbacMutation = useMutation({
    mutationFn: async (payload: {
      email: string;
      displayName: string;
      role: RbacUserRow['role'];
      gradeLevel: string;
      status: string;
    }) => {
      const res = await fetch('/api/admin/rbac', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok) throw new Error(data.error || 'Cập nhật phân quyền thất bại.');
      return data;
    },
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['edge-admin-rbac'] });
      void queryClient.invalidateQueries({ queryKey: ['edge-admin-audit'] });
      toast.success('Đã cập nhật phân quyền D1', `${variables.email} → ${ROLE_LABELS[variables.role]}`);
      setNewEmail('');
      setNewName('');
      setNewGrade('');
    },
    onError: (err) => {
      toast.error('Lỗi cập nhật phân quyền', err instanceof Error ? err.message : 'Vui lòng thử lại.');
    },
  });

  const rbacUsers = (rbacQuery.data ?? []).filter((u) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      u.email.toLowerCase().includes(q) ||
      (u.displayName || u.display_name || '').toLowerCase().includes(q) ||
      u.role.toLowerCase().includes(q)
    );
  });

  const auditLogs = (auditQuery.data ?? []).filter((log) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      log.actorEmail.toLowerCase().includes(q) ||
      log.action.toLowerCase().includes(q) ||
      log.entityId.toLowerCase().includes(q)
    );
  });

  const orders = (ordersQuery.data ?? []).filter((o) => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      o.orderCode.toLowerCase().includes(q) ||
      o.buyerName.toLowerCase().includes(q) ||
      o.buyerPhone.toLowerCase().includes(q)
    );
  });

  function handleAddRbac(e: React.FormEvent) {
    e.preventDefault();
    const cleanEmail = newEmail.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      toast.warning('Email chưa hợp lệ', 'Vui lòng nhập đúng định dạng email Google.');
      return;
    }
    upsertRbacMutation.mutate({
      email: cleanEmail,
      displayName: newName.trim() || cleanEmail.split('@')[0],
      role: newRole,
      gradeLevel: newGrade.trim(),
      status: 'active',
    });
  }

  function handleExportOrdersCsv() {
    if (orders.length === 0) {
      toast.warning('Chưa có đơn hàng để xuất CSV');
      return;
    }
    downloadCsvFile('tks-don-hang-vietqr', orders, [
      { header: 'Mã đơn', accessor: (o) => o.orderCode },
      { header: 'Người mua', accessor: (o) => o.buyerName },
      { header: 'Điện thoại', accessor: (o) => o.buyerPhone },
      { header: 'Email', accessor: (o) => o.buyerEmail },
      { header: 'Tổng tiền (VND)', accessor: (o) => o.totalVnd },
      { header: 'Mã giảm giá', accessor: (o) => o.voucherCode || '' },
      { header: 'Trạng thái', accessor: (o) => o.status },
      { header: 'Mã GD Ngân hàng', accessor: (o) => o.paymentRef || '' },
      { header: 'Ngày tạo', accessor: (o) => o.createdAt },
    ]);
    toast.success('Đã xuất danh sách đơn hàng (.csv)', 'Mở trực tiếp trên Excel không lỗi phông tiếng Việt.');
  }

  function handleExportAuditCsv() {
    if (auditLogs.length === 0) {
      toast.warning('Chưa có nhật ký kiểm toán để xuất CSV');
      return;
    }
    downloadCsvFile('tks-audit-logs', auditLogs, [
      { header: 'Thời gian', accessor: (l) => l.createdAt },
      { header: 'Người thực hiện', accessor: (l) => l.actorEmail },
      { header: 'Vai trò', accessor: (l) => l.actorRole },
      { header: 'Hành động', accessor: (l) => l.action },
      { header: 'Bảng dữ liệu', accessor: (l) => l.entityType },
      { header: 'Mã bản ghi', accessor: (l) => l.entityId },
      { header: 'Mã IP (Hash)', accessor: (l) => l.ipHash },
    ]);
    toast.success('Đã xuất Nhật ký Kiểm toán (.csv)');
  }

  return (
    <section className="space-y-6">
      {/* Header & Sub-tab Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-[#0F2D52] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#C8102E]" />
              <span>Trung tâm Quản trị Dữ liệu Thật (RBAC · Kiểm toán · VietQR · Cron)</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Kết nối trực tiếp cơ sở dữ liệu Cloudflare D1 và Nhật ký kiểm toán bất biến — không dùng dữ liệu giả lập.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Lọc nhanh email, mã đơn..."
                className="h-9 pl-8 pr-3 rounded-lg border border-slate-300 text-xs w-52 focus:outline-none focus:border-[#0F2D52]"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                void queryClient.invalidateQueries({ queryKey: ['edge-admin-ai-policy'] });
                void queryClient.invalidateQueries({ queryKey: ['edge-admin-rbac'] });
                void queryClient.invalidateQueries({ queryKey: ['edge-admin-audit'] });
                void queryClient.invalidateQueries({ queryKey: ['edge-admin-orders'] });
                void queryClient.invalidateQueries({ queryKey: ['edge-admin-cron'] });
                toast.info('Đã làm mới dữ liệu quản trị');
              }}
              className="h-9 px-3 rounded-lg border border-slate-300 hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Làm mới</span>
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'ai_policy' as EdgeTab, label: 'Chính sách AI & Code Thuần', Icon: Cpu },
            { id: 'rbac' as EdgeTab, label: 'Phân quyền 5 vai trò', Icon: Users },
            { id: 'audit' as EdgeTab, label: 'Nhật ký Kiểm toán', Icon: ScrollText },
            { id: 'orders' as EdgeTab, label: 'Đơn hàng & VietQR', Icon: ShoppingBag },
            { id: 'cron' as EdgeTab, label: 'Hạ tầng Edge & Cron', Icon: Clock },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
                subTab === id
                  ? 'bg-white text-[#0F2D52] shadow-sm'
                  : 'text-slate-600 hover:text-[#0F2D52]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 0: DETERMINISTIC-FIRST AI POLICY SWITCHBOARD */}
      {subTab === 'ai_policy' && <BackendAiPolicyPanel />}

      {/* TAB 1: RBAC 5 ROLES */}
      {subTab === 'rbac' && (
        <div className="space-y-5">
          <form
            onSubmit={handleAddRbac}
            className="bg-white border border-slate-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
          >
            <div className="md:col-span-2 space-y-1">
              <label className="text-xs font-semibold text-slate-700">Email Google thành viên</label>
              <input
                type="email"
                required
                value={newEmail}
                onChange={(e) => setNewEmail(e.target.value)}
                placeholder="giaovien@toankhaisang.app"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Họ tên hiển thị</label>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Thầy/Cô hoặc Học sinh"
                className="w-full h-10 px-3 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Vai trò hệ thống</label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as RbacUserRow['role'])}
                className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs"
              >
                <option value="teacher">Giáo viên</option>
                <option value="admin">Quản trị viên</option>
                <option value="student">Học sinh</option>
                <option value="parent">Phụ huynh</option>
                <option value="superadmin">Quản trị tối cao</option>
              </select>
            </div>
            <button
              type="submit"
              disabled={upsertRbacMutation.isPending}
              className="h-10 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#1E4B85] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {upsertRbacMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>Cấp quyền D1</span>
            </button>
          </form>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F2D52]">Danh bạ phân quyền đang hiệu lực</h3>
              <span className="font-mono text-xs text-slate-500 tabular-nums">{rbacUsers.length} tài khoản</span>
            </div>
            {rbacQuery.isLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Đang tải danh bạ phân quyền...</div>
            ) : rbacQuery.isError ? (
              <div className="p-6 text-xs text-rose-700">
                {rbacQuery.error instanceof Error ? rbacQuery.error.message : 'Cần quyền Quản trị để xem.'}
              </div>
            ) : rbacUsers.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Chưa có tài khoản nào được gán vai trò riêng trong D1. Hãy thêm email đầu tiên ở biểu mẫu phía trên.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Email & Tên</th>
                      <th className="py-2.5 px-4 font-semibold">Vai trò hiện tại</th>
                      <th className="py-2.5 px-4 font-semibold">Cập nhật lúc</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Đổi vai trò</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rbacUsers.map((u) => (
                      <tr key={u.email} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <p className="font-semibold text-[#0F2D52]">{u.displayName || u.display_name || u.email}</p>
                          <p className="font-mono text-[11px] text-slate-500">{u.email}</p>
                        </td>
                        <td className="py-3 px-4 font-medium text-slate-800">{ROLE_LABELS[u.role] || u.role}</td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500 tabular-nums">
                          {formatDateTime(u.updatedAt || u.updated_at)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <select
                            aria-label={`Đổi vai trò ${u.email}`}
                            value={u.role}
                            onChange={(e) =>
                              upsertRbacMutation.mutate({
                                email: u.email,
                                displayName: u.displayName || u.display_name || u.email.split('@')[0],
                                role: e.target.value as RbacUserRow['role'],
                                gradeLevel: u.gradeLevel || u.grade_level || '',
                                status: u.status || 'active',
                              })
                            }
                            className="h-8 px-2.5 rounded border border-slate-300 bg-white text-xs"
                          >
                            <option value="student">Học sinh</option>
                            <option value="parent">Phụ huynh</option>
                            <option value="teacher">Giáo viên</option>
                            <option value="admin">Quản trị viên</option>
                            <option value="superadmin">Quản trị tối cao</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: AUDIT LOGS */}
      {subTab === 'audit' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0F2D52]">Nhật ký Kiểm toán Bất biến (tks_audit_logs)</h3>
            <button
              type="button"
              onClick={handleExportAuditCsv}
              className="h-8 px-3 rounded-lg border border-slate-300 hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất CSV</span>
            </button>
          </div>
          {auditQuery.isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500">Đang tải nhật ký kiểm toán...</div>
          ) : auditQuery.isError ? (
            <div className="p-6 text-xs text-rose-700">
              {auditQuery.error instanceof Error ? auditQuery.error.message : 'Không thể đọc nhật ký.'}
            </div>
          ) : auditLogs.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">Chưa có bản ghi kiểm toán nào được ghi nhận.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Thời gian</th>
                    <th className="py-2.5 px-4 font-semibold">Người thực hiện</th>
                    <th className="py-2.5 px-4 font-semibold">Hành động</th>
                    <th className="py-2.5 px-4 font-semibold">Đối tượng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="py-2.5 px-4">
                        <span className="font-medium text-[#0F2D52]">{log.actorEmail}</span>
                        <span className="text-slate-400"> · {ROLE_LABELS[log.actorRole] || log.actorRole}</span>
                      </td>
                      <td className="py-2.5 px-4 font-mono text-[11px] text-[#0F2D52]">{log.action}</td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {log.entityType} <span className="text-slate-400">/</span> <span className="font-mono">{log.entityId}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ORDERS & VIETQR */}
      {subTab === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F2D52]">Đơn hàng & Đối soát VietQR Tự động</h3>
              <p className="text-xs text-slate-500">Webhook `/api/webhooks/vietqr` xác thực chữ ký HMAC-SHA256 và tự động gạch nợ đơn hàng.</p>
            </div>
            <button
              type="button"
              onClick={handleExportOrdersCsv}
              className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#1E4B85] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất CSV Excel</span>
            </button>
          </div>
          {ordersQuery.isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500">Đang tải danh sách đơn hàng...</div>
          ) : ordersQuery.isError ? (
            <div className="p-6 text-xs text-rose-700">
              {ordersQuery.error instanceof Error ? ordersQuery.error.message : 'Không thể tải đơn hàng.'}
            </div>
          ) : orders.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">Chưa có đơn hàng nào được tạo qua cổng thanh toán mới.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <th className="py-2.5 px-4 font-semibold">Mã đơn</th>
                    <th className="py-2.5 px-4 font-semibold">Khách hàng</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Số tiền</th>
                    <th className="py-2.5 px-4 font-semibold">Trạng thái</th>
                    <th className="py-2.5 px-4 font-semibold">Ngày tạo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 font-mono font-bold text-[#0F2D52]">{order.orderCode}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0F2D52]">{order.buyerName}</p>
                        <p className="text-slate-500">{[order.buyerPhone, order.buyerEmail].filter(Boolean).join(' · ')}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-[#0F2D52] tabular-nums">
                        {formatVnd(order.totalVnd)}
                      </td>
                      <td className="py-3 px-4">
                        {order.status === 'paid' ? (
                          <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Đã thanh toán {order.paymentRef ? `(${order.paymentRef})` : ''}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-amber-700">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Chờ chuyển khoản</span>
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-500 tabular-nums">
                        {formatDateTime(order.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: EDGE INFRA & CRON HEALTH */}
      {subTab === 'cron' && (
        <div className="space-y-5">
          {infraQuery.data && Object.keys(infraQuery.data).length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { label: 'Cloudflare D1', ok: Boolean(infraQuery.data.d1?.bound), detail: infraQuery.data.d1?.jurisdiction || 'apac' },
                { label: 'Workers KV Cache', ok: Boolean(infraQuery.data.kv?.bound), detail: infraQuery.data.kv?.namespace || 'KV' },
                { label: 'R2 Object Storage', ok: Boolean(infraQuery.data.r2?.bound), detail: infraQuery.data.r2?.bucket || 'R2' },
                { label: 'Durable Object ZPD', ok: Boolean(infraQuery.data.durableObjects?.zpdRoomBound), detail: 'ZpdRoomDO' },
              ].map((card) => (
                <div key={card.label} className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#0F2D52]">
                    <span className="flex items-center gap-1.5">
                      <Cloud className="w-4 h-4 text-[#0F2D52]" />
                      {card.label}
                    </span>
                    {card.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <XCircle className="w-4 h-4 text-slate-400" />
                    )}
                  </div>
                  <p className="text-xs text-slate-500 truncate">{card.ok ? `Đang kết nối · ${card.detail}` : 'Chế độ cục bộ'}</p>
                </div>
              ))}
            </div>
          )}

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="text-sm font-bold text-[#0F2D52]">Lịch sử chạy Tự động hóa (Cloudflare Cron Triggers)</h3>
            </div>
            {cronQuery.isLoading ? (
              <div className="p-8 text-center text-xs text-slate-500">Đang tải lịch sử Cron...</div>
            ) : (cronQuery.data ?? []).length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Chưa có lượt chạy Cron nào được ghi nhận (lịch tự chạy mỗi 10 phút và 19:00 Chủ Nhật sau khi deploy Worker).
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                      <th className="py-2.5 px-4 font-semibold">Tác vụ</th>
                      <th className="py-2.5 px-4 font-semibold">Lịch Cron</th>
                      <th className="py-2.5 px-4 font-semibold">Trạng thái</th>
                      <th className="py-2.5 px-4 font-semibold text-right">Bản ghi xử lý</th>
                      <th className="py-2.5 px-4 font-semibold">Lần chạy gần nhất</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(cronQuery.data ?? []).map((row) => (
                      <tr key={row.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 font-semibold text-[#0F2D52]">{row.jobName}</td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-600">{row.cronExpr}</td>
                        <td className="py-3 px-4">
                          {row.status === 'ok' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Hoàn tất</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                              <XCircle className="w-3.5 h-3.5" />
                              <span>Lỗi</span>
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0F2D52]">
                          {row.processedCount}
                        </td>
                        <td className="py-3 px-4 font-mono text-[11px] text-slate-500 tabular-nums">
                          {formatDateTime(row.executedAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
