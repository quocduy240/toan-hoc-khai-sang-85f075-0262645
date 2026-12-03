import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Calculator,
  CalendarCheck,
  Database,
  Megaphone,
  RotateCcw,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  ErpMarketingCampaign,
  ErpPosOrder,
  ErpTaxReportSummary,
  TeacherDailyWorkLog,
} from '../types/erpPosSystem';

interface ErpExecutiveOverviewPanelProps {
  taxReport: ErpTaxReportSummary;
  orders: ErpPosOrder[];
  campaigns: ErpMarketingCampaign[];
  workLogs: TeacherDailyWorkLog[];
  lastSeededAt: string;
  seeding: boolean;
  clearingSampleData?: boolean;
  onResetFullSeed: () => Promise<void>;
  onClearSampleData?: () => Promise<void>;
  onJumpTab: (tab: string) => void;
}

export function ErpExecutiveOverviewPanel({
  taxReport,
  orders,
  campaigns,
  workLogs,
  lastSeededAt,
  seeding,
  clearingSampleData = false,
  onResetFullSeed,
  onClearSampleData,
  onJumpTab,
}: ErpExecutiveOverviewPanelProps) {
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const pendingOrders = orders.filter((o) => o.paymentStatus === 'pending_verify');
  const debtOrders = orders.filter((o) => o.debtAmountVnd > 0);
  const activeCampaigns = campaigns.filter((c) => c.active);
  const hasAnySampleData =
    orders.length > 0 || campaigns.length > 0 || workLogs.length > 0 || Boolean(lastSeededAt);

  return (
    <div className="space-y-6">
      {/* Top Executive Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] font-semibold text-[#C8102E]">
              BẢNG ĐIỀU HÀNH TỔNG QUAN · TOÁN HỌC KHAI SÁNG ERP &amp; POS
            </p>
            <h2 className="font-display text-xl font-bold text-[#0F2D52] mt-1">
              Trung Tâm Vận Hành Kinh Doanh · Kế Toán Thuế &amp; Đào Tạo Hợp Nhất
            </h2>
            <p className="text-xs text-slate-600 mt-1">
              {hasAnySampleData
                ? 'Bộ dữ liệu mẫu FE + BE đã sẵn sàng để kiểm thử POS, 5 cổng thanh toán VN, Sổ quỹ, Thuế, Flash Sale, Affiliate, Phòng thi Meet và Lớp học ZPD.'
                : 'Hệ thống đang ở trạng thái sạch ban đầu (đã xoá dữ liệu mẫu). Toàn bộ Thông tin & Giao diện Frontend của bạn vẫn được giữ nguyên.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onJumpTab('erp_pos')}
              className="h-10 px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              <span>Mở Quầy Bán Hàng POS</span>
            </button>
            <button
              type="button"
              disabled={seeding || clearingSampleData}
              onClick={() => void onResetFullSeed()}
              className="h-10 px-3.5 rounded-lg border border-slate-300 hover:border-[#0F2D52] bg-white text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5 text-[#0F2D52]" />
              <span>{seeding ? 'Đang nạp...' : 'Nạp Dữ Liệu Mẫu FE + BE'}</span>
            </button>
            {onClearSampleData && (
              <button
                type="button"
                disabled={seeding || clearingSampleData}
                onClick={() => setConfirmClearOpen((v) => !v)}
                className="h-10 px-3.5 rounded-lg border border-rose-300 hover:bg-rose-50 bg-white text-[#C8102E] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{clearingSampleData ? 'Đang xoá...' : 'Xoá Dữ Liệu Mẫu'}</span>
              </button>
            )}
          </div>
        </div>

        {confirmClearOpen && onClearSampleData && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5 text-rose-950">
              <AlertTriangle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Xác nhận xoá toàn bộ dữ liệu mẫu để trả hệ thống về hiện trạng sạch ban đầu?
                </p>
                <p className="text-rose-800 mt-0.5">
                  Sẽ xoá đơn POS, sổ quỹ, học sinh/lịch mẫu, bài nộp/đề thi mẫu, video mẫu và cảnh báo mẫu.{' '}
                  <strong>
                    Thông tin thương hiệu, liên hệ, cấu hình &amp; giao diện Frontend của bạn được giữ nguyên 100%.
                  </strong>
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-slate-700 font-semibold cursor-pointer"
              >
                Huỷ
              </button>
              <button
                type="button"
                disabled={clearingSampleData}
                onClick={async () => {
                  await onClearSampleData();
                  setConfirmClearOpen(false);
                }}
                className="h-9 px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white font-bold cursor-pointer disabled:opacity-50"
              >
                {clearingSampleData ? 'Đang xoá...' : 'Xác nhận Xoá Dữ Liệu Mẫu'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 4-Column Executive KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Tổng Doanh Số (3 Tháng)</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#0F2D52] mt-1">
            {taxReport.grossSalesVnd.toLocaleString('vi-VN')}đ
          </p>
          <p className="text-[11px] text-emerald-700 mt-1 font-mono tabular-nums">
            Đã thực thu: {taxReport.collectedCashVnd.toLocaleString('vi-VN')}đ
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Lợi Nhuận Ròng Sau Thuế</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-emerald-700 mt-1">
            {taxReport.netProfitAfterTaxVnd.toLocaleString('vi-VN')}đ
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
            Thuế tạm tính: {taxReport.estimatedTotalTaxPayableVnd.toLocaleString('vi-VN')}đ
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Chờ Đối Soát &amp; Công Nợ Học Phí</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-amber-700 mt-1">
            {taxReport.pendingDebtVnd.toLocaleString('vi-VN')}đ
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {pendingOrders.length} đơn chờ duyệt · {debtOrders.length} hồ sơ có công nợ
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Chiến Dịch &amp; Hoạt Động Giảng Dạy</p>
          <p className="font-mono tabular-nums text-2xl font-bold text-[#0F2D52] mt-1">
            {activeCampaigns.length} chiến dịch
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {workLogs.length} nhật ký công việc GV ·{' '}
            {lastSeededAt ? `Seed ${lastSeededAt.slice(0, 10)}` : 'Trạng thái sạch'}
          </p>
        </div>
      </div>

      {/* Quick Action Cards (4 Pillars) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            tab: 'erp_pos',
            icon: ShoppingCart,
            title: 'Quầy POS KiotViet & Ghi Danh',
            desc: 'Lập hóa đơn đa tab gộp Khóa học, Học liệu, Máy tính & SaaS GV; thu VietQR / VNPay / MoMo / ZaloPay / COD.',
          },
          {
            tab: 'erp_accounting',
            icon: Wallet,
            title: 'Sổ Quỹ · Lãi Lỗ & Thuế VN',
            desc: 'Tự tách doanh thu Giáo dục miễn VAT 0% khỏi nhóm 8%/10%; đổi chế độ Doanh nghiệp & HKD TT40; xuất CSV.',
          },
          {
            tab: 'erp_teacher_saas',
            icon: Bot,
            title: 'Gói SaaS GV · Giáo Án & Báo Cáo',
            desc: 'Quản trị AI Agent soạn thư viện đề riêng, giáo án ZPD, sổ điểm bài kiểm tra online & nhật ký công việc ngày.',
          },
          {
            tab: 'erp_marketing',
            icon: Megaphone,
            title: 'Flash Sale · Lễ Tết & Affiliate',
            desc: 'Điều khiển thanh ưu đãi trang chủ, đo ROAS quảng cáo, chia sẻ MXH & quyết toán hoa hồng đa vai trò.',
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.tab}
              type="button"
              onClick={() => onJumpTab(card.tab)}
              className="text-left bg-white border border-slate-200 hover:border-[#0F2D52] rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors cursor-pointer"
            >
              <div className="space-y-2">
                <Icon className="w-5 h-5 text-[#C8102E]" />
                <h3 className="font-display text-sm font-bold text-[#0F2D52]">{card.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{card.desc}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F2D52]">
                <span>Mở phân hệ</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          );
        })}
      </div>

      {/* 2-Column Operational Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Revenue Mix by 4 Categories */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#C8102E]" />
              <span>Cơ Cấu Doanh Thu & Lãi Gộp Theo 4 Mảng Sản Phẩm</span>
            </h3>
            <button
              type="button"
              onClick={() => onJumpTab('erp_accounting')}
              className="text-xs font-semibold text-[#0F2D52] hover:text-[#C8102E] cursor-pointer"
            >
              Xem báo cáo chi tiết
            </button>
          </div>
          <div className="space-y-3">
            {taxReport.categoryBreakdown.map((cat) => {
              const totalRev = Math.max(
                1,
                taxReport.categoryBreakdown.reduce((a, b) => a + b.revenueVnd, 0)
              );
              const share = Math.round((cat.revenueVnd / totalRev) * 100);
              return (
                <div key={cat.category} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#0F2D52]">
                      {cat.label} ({cat.ordersCount} đơn)
                    </span>
                    <span className="font-mono tabular-nums text-slate-700">
                      <strong>{cat.revenueVnd.toLocaleString('vi-VN')}đ</strong> · Lãi gộp{' '}
                      <span className="text-emerald-700 font-semibold">
                        {cat.grossProfitVnd.toLocaleString('vi-VN')}đ
                      </span>{' '}
                      ({share}%)
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded overflow-hidden">
                    <div
                      className="h-full bg-[#0F2D52] rounded"
                      style={{ width: `${Math.max(3, share)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pending Actions & Latest Teaching Reports */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <h3 className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
            <CalendarCheck className="w-4 h-4 text-[#C8102E]" />
            <span>Việc Cần Xử Lý Ngay Trong Ngày</span>
          </h3>
          <div className="space-y-2.5 text-xs">
            {pendingOrders.length === 0 && workLogs.length === 0 && (
              <div className="p-4 rounded-lg bg-slate-50 border border-dashed border-slate-300 text-center space-y-1.5">
                <p className="font-semibold text-[#0F2D52]">Chưa có đơn hàng hay nhật ký chờ xử lý</p>
                <p className="text-[11px] text-slate-500">
                  Hệ thống đang ở hiện trạng sạch ban đầu. Bạn có thể tạo đơn POS thật hoặc bấm{' '}
                  <strong>Nạp Dữ Liệu Mẫu FE + BE</strong> để kiểm thử.
                </p>
              </div>
            )}
            {pendingOrders.slice(0, 3).map((ord) => (
              <div
                key={ord.id}
                className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="font-bold text-[#0F2D52] truncate">
                    {ord.orderCode} · {ord.buyerName}
                  </p>
                  <p className="font-mono text-[11px] text-amber-700">
                    Chờ đối soát {ord.grandTotalVnd.toLocaleString('vi-VN')}đ ({ord.paymentMethod.toUpperCase()})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onJumpTab('erp_pos')}
                  className="px-2.5 py-1 rounded bg-[#0F2D52] text-white text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  Duyệt
                </button>
              </div>
            ))}
            {workLogs.slice(0, 2).map((w) => (
              <div
                key={w.id}
                className="p-3 rounded-lg border border-slate-200 flex items-start gap-2.5"
              >
                <Calculator className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F2D52] truncate">{w.title}</p>
                  <p className="text-[11px] text-slate-500">
                    {w.teacherName} · {w.classGroup} · {w.workDate}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
