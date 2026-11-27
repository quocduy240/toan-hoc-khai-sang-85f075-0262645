import React, { useEffect, useState } from 'react';
import {
  Bot,
  Calculator,
  CheckCircle2,
  Crown,
  FileCheck2,
  Link2,
  Loader2,
  Package,
  Plus,
  RefreshCw,
  Save,
  TrendingUp,
} from 'lucide-react';
import type {
  AffiliatePartnerRecord,
  AiAgentPlanSpec,
  AiAgentTierId,
  CalculatorOrderRecord,
  CalculatorOrderStatus,
  CalculatorStoreSku,
  DiscountVoucherRule,
  MoetExamTemplate,
  TeacherAgentLicense,
} from '../types/examStudioAndCommerce';

function formatVnd(n: number): string {
  return `${Math.round(n).toLocaleString('vi-VN')}đ`;
}

const ORDER_STATUS_LABELS: Record<CalculatorOrderStatus, string> = {
  pending_confirm: 'Chờ xác nhận',
  packing: 'Đang đóng gói',
  shipping_cod: 'Đang giao tận nhà',
  delivered: 'Đã giao thành công',
  cancelled: 'Đã hủy',
};

export const AdminCommerceAndAiAgentPanel: React.FC = () => {
  const [subTab, setSubTab] = useState<'pos_orders' | 'affiliates' | 'ai_agents_moet'>('pos_orders');
  const [loading, setLoading] = useState<boolean>(true);
  const [banner, setBanner] = useState<string>('');

  // POS & Affiliate state
  const [orders, setOrders] = useState<CalculatorOrderRecord[]>([]);
  const [skus, setSkus] = useState<CalculatorStoreSku[]>([]);
  const [affiliates, setAffiliates] = useState<AffiliatePartnerRecord[]>([]);
  const [vouchers, setVouchers] = useState<DiscountVoucherRule[]>([]);
  const [posSummary, setPosSummary] = useState({
    pendingOrdersCount: 0,
    totalOrdersCount: 0,
    totalRevenueVnd: 0,
    totalProfitVnd: 0,
    totalAffiliateCommissionVnd: 0,
  });

  // AI Agent Wholesale/Retail & MOET Templates state
  const [plans, setPlans] = useState<AiAgentPlanSpec[]>([]);
  const [licenses, setLicenses] = useState<TeacherAgentLicense[]>([]);
  const [aiEconomics, setAiEconomics] = useState({
    activeLicensesCount: 0,
    pendingApprovalsCount: 0,
    totalRetailRevenueVnd: 0,
    totalWholesaleApiCostVnd: 0,
    estimatedGrossMarginVnd: 0,
  });
  const [templates, setTemplates] = useState<MoetExamTemplate[]>([]);

  // New MOET Template publisher state
  const [newTplCode, setNewTplCode] = useState('MOET-THPT-2026-V2');
  const [newTplTitle, setNewTplTitle] = useState('');
  const [newTplRef, setNewTplRef] = useState('Công văn cập nhật chuẩn đề Bộ GD&ĐT 2026');
  const [newTplGrade, setNewTplGrade] = useState('Lớp 12');
  const [newTplDuration, setNewTplDuration] = useState(90);
  const [newTplNb, setNewTplNb] = useState(30);
  const [newTplTh, setNewTplTh] = useState(40);
  const [newTplVd, setNewTplVd] = useState(20);
  const [newTplVdc, setNewTplVdc] = useState(10);
  const [savingTpl, setSavingTpl] = useState(false);

  // SKU external affiliate link edits
  const [skuEdits, setSkuEdits] = useState<
    Record<string, { retailPriceVnd: number; stockQty: number; externalAffiliateUrl: string }>
  >({});

  async function loadAll() {
    setLoading(true);
    try {
      const [storeRes, agentRes, tplRes] = await Promise.all([
        fetch('/api/commerce/store').then((r) => (r.ok ? r.json() : null)),
        fetch('/api/exam-studio/agent-state').then((r) => (r.ok ? r.json() : null)),
        fetch('/api/exam-studio/templates').then((r) => (r.ok ? r.json() : null)),
      ]);
      if (storeRes) {
        setOrders(storeRes.orders || []);
        setSkus(storeRes.skus || []);
        setAffiliates(storeRes.affiliates || []);
        setVouchers(storeRes.vouchers || []);
        if (storeRes.summary) setPosSummary(storeRes.summary);
        const map: Record<
          string,
          { retailPriceVnd: number; stockQty: number; externalAffiliateUrl: string }
        > = {};
        (storeRes.skus || []).forEach((s: CalculatorStoreSku) => {
          map[s.id] = {
            retailPriceVnd: s.retailPriceVnd,
            stockQty: s.stockQty,
            externalAffiliateUrl: s.externalAffiliateUrl || '',
          };
        });
        setSkuEdits(map);
      }
      if (agentRes) {
        setPlans(agentRes.plans || []);
        setLicenses(agentRes.allLicenses || []);
        if (agentRes.economics) setAiEconomics(agentRes.economics);
      }
      if (tplRes) {
        setTemplates(tplRes.templates || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  async function handleUpdateOrderStatus(
    orderId: string,
    patch: { status?: CalculatorOrderStatus; affiliatePaid?: boolean }
  ) {
    const res = await fetch(`/api/commerce/orders/${encodeURIComponent(orderId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setBanner('Đã cập nhật trạng thái đơn hàng POS thành công!');
      await loadAll();
    }
  }

  async function handleSaveSku(skuId: string) {
    const edit = skuEdits[skuId];
    if (!edit) return;
    const res = await fetch(`/api/commerce/skus/${encodeURIComponent(skuId)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(edit),
    });
    if (res.ok) {
      setBanner('Đã cập nhật giá bán, tồn kho & link đại lý cho dòng máy tính!');
      await loadAll();
    }
  }

  async function handleApproveTeacherAgent(
    teacherEmail: string,
    teacherName: string,
    planId: AiAgentTierId,
    resetUsage = false
  ) {
    const res = await fetch('/api/exam-studio/agent-approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ teacherEmail, teacherName, planId, resetUsage }),
    });
    if (res.ok) {
      setBanner(`Đã kích hoạt gói ${planId} cho giáo viên ${teacherName}!`);
      await loadAll();
    }
  }

  async function handleCreateMoetTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTplTitle.trim()) return;
    setSavingTpl(true);
    try {
      const res = await fetch('/api/exam-studio/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: newTplCode.trim(),
          title: newTplTitle.trim(),
          circularRef: newTplRef.trim(),
          gradeScope: newTplGrade,
          durationMinutes: newTplDuration,
          cognitiveMatrix: {
            nhanBiet: newTplNb,
            thongHieu: newTplTh,
            vanDung: newTplVd,
            vanDungCao: newTplVdc,
          },
        }),
      });
      if (res.ok) {
        setNewTplTitle('');
        setBanner('Đã xuất bản Biểu mẫu đề chuẩn Bộ GD&ĐT mới vào Trình Soạn Đề #library!');
        await loadAll();
      }
    } finally {
      setSavingTpl(false);
    }
  }

  return (
    <section className="space-y-5">
      {/* Header & KPI Row */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F2D52]">
              POS Máy Tính · Mạng Lưới Affiliate & Phân Phối Gói AI Agent Soạn Đề
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Tiếp nhận đơn đặt máy tính giao tận nhà, đối soát hoa hồng Thầy/Trò và vận hành mô hình phân phối AI Agent giá sỉ → gói Tháng/Năm.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="h-9 px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Làm mới số liệu</span>
          </button>
        </div>

        {/* 4-column KPI strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500">Đơn POS chờ xác nhận</p>
            <p className="text-xl font-bold text-[#C8102E] tabular-nums mt-1">
              {posSummary.pendingOrdersCount} đơn
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              Tổng {posSummary.totalOrdersCount} đơn toàn hệ thống
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500">Doanh thu & Lãi gộp POS</p>
            <p className="text-xl font-bold text-[#0F2D52] tabular-nums mt-1">
              {formatVnd(posSummary.totalRevenueVnd)}
            </p>
            <p className="text-[11px] text-emerald-700 font-semibold mt-0.5 tabular-nums">
              Lãi ròng dự kiến: {formatVnd(posSummary.totalProfitVnd)}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500">Gói AI Agent đang chạy / Chờ duyệt</p>
            <p className="text-xl font-bold text-[#0F2D52] tabular-nums mt-1">
              {aiEconomics.activeLicensesCount} / {aiEconomics.pendingApprovalsCount} chờ
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Bán sỉ API → Phân phối gói Tháng/Năm
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200">
            <p className="text-[11px] font-semibold text-slate-500">Biên lợi nhuận Gói AI Agent</p>
            <p className="text-xl font-bold text-emerald-700 tabular-nums mt-1">
              {formatVnd(aiEconomics.estimatedGrossMarginVnd)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
              Giá vốn sỉ API: {formatVnd(aiEconomics.totalWholesaleApiCostVnd)}
            </p>
          </div>
        </div>

        {/* Sub-tab Segmented Bar */}
        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setSubTab('pos_orders')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'pos_orders' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-600'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Đơn hàng POS & Kho máy ({orders.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('affiliates')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'affiliates' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-600'
            }`}
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Affiliate Thầy/Trò & Mã giảm giá ({affiliates.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('ai_agents_moet')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subTab === 'ai_agents_moet' ? 'bg-white text-[#0F2D52] shadow-xs' : 'text-slate-600'
            }`}
          >
            <Bot className="w-3.5 h-3.5" />
            <span>Gói AI Agent Soạn Đề & Mẫu Bộ GD&ĐT</span>
          </button>
        </div>

        {banner && (
          <div className="px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-emerald-900">
            {banner}
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-12 flex items-center justify-center gap-2 text-slate-500 text-sm">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span>Đang tải dữ liệu POS & AI Agent...</span>
        </div>
      ) : subTab === 'pos_orders' ? (
        <div className="space-y-5">
          {/* ORDERS TABLE */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#0F2D52]">
                Danh sách Đơn Đặt Máy Tính từ Lớp học & Thư viện
              </h3>
              <span className="text-xs text-slate-500">Giao tận nhà có tính phí / COD / QR</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Mã đơn / Thời gian</th>
                    <th className="py-2.5 px-4 font-semibold">Người mua & Địa chỉ giao</th>
                    <th className="py-2.5 px-4 font-semibold">Sản phẩm</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Tổng tiền / Lãi ròng</th>
                    <th className="py-2.5 px-4 font-semibold">Affiliate</th>
                    <th className="py-2.5 px-4 font-semibold">Trạng thái xử lý</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {orders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3 px-4 tabular-nums">
                        <p className="font-mono font-bold text-[#0F2D52]">{ord.orderCode}</p>
                        <p className="text-[11px] text-slate-500">
                          {new Date(ord.createdAt).toLocaleString('vi-VN')}
                        </p>
                      </td>
                      <td className="py-3 px-4 max-w-[240px]">
                        <p className="font-semibold text-[#0F2D52]">
                          {ord.buyerName} · <span className="font-mono">{ord.buyerPhone}</span>
                        </p>
                        <p className="text-[11px] text-slate-600 mt-0.5">{ord.shippingAddress}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {ord.paymentMethod === 'cod' ? 'COD khi nhận hàng' : 'Chuyển khoản QR'} · Ship{' '}
                          {formatVnd(ord.shippingFeeVnd)}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        {ord.items.map((it, i) => (
                          <p key={i} className="text-slate-700">
                            <strong>{it.quantity}×</strong> {it.skuName}
                          </p>
                        ))}
                        {ord.discountCode && (
                          <p className="text-[11px] text-emerald-700 mt-0.5">
                            Mã ưu đãi {ord.discountCode} (-{ord.discountPercent}%)
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        <p className="font-bold text-[#C8102E]">{formatVnd(ord.totalVnd)}</p>
                        <p className="text-[11px] text-emerald-700">
                          Lãi: {formatVnd(ord.estimatedGrossProfitVnd)}
                        </p>
                      </td>
                      <td className="py-3 px-4">
                        {ord.affiliateCode ? (
                          <div className="space-y-1">
                            <p className="font-mono font-bold text-[#0F2D52]">{ord.affiliateCode}</p>
                            <p className="text-[11px] text-slate-600 tabular-nums">
                              HH: {formatVnd(ord.affiliateCommissionVnd)}
                            </p>
                            <button
                              type="button"
                              onClick={() =>
                                void handleUpdateOrderStatus(ord.id, {
                                  affiliatePaid: !ord.affiliatePaid,
                                })
                              }
                              className={`text-[11px] font-semibold cursor-pointer ${
                                ord.affiliatePaid ? 'text-emerald-700' : 'text-amber-700 underline'
                              }`}
                            >
                              {ord.affiliatePaid ? 'Đã chi trả HH' : 'Đánh dấu đã chi'}
                            </button>
                          </div>
                        ) : (
                          <span className="text-slate-400">Trực tiếp</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          value={ord.status}
                          onChange={(e) =>
                            void handleUpdateOrderStatus(ord.id, {
                              status: e.target.value as CalculatorOrderStatus,
                            })
                          }
                          className="h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0F2D52]"
                        >
                          {(Object.keys(ORDER_STATUS_LABELS) as CalculatorOrderStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {ORDER_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* SKU INVENTORY & EXTERNAL AFFILIATE URL MANAGER */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-2">
              <Calculator className="w-4 h-4 text-[#C8102E]" />
              <span>Quản lý Giá Bán, Tồn Kho & Link Đại Lý Affiliate Ngoài</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {skus.map((sku) => {
                const edit = skuEdits[sku.id] || {
                  retailPriceVnd: sku.retailPriceVnd,
                  stockQty: sku.stockQty,
                  externalAffiliateUrl: sku.externalAffiliateUrl || '',
                };
                return (
                  <div
                    key={sku.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-[#F8FAFC] space-y-2.5"
                  >
                    <p className="font-bold text-[#0F2D52]">{sku.name}</p>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="block">
                        <span className="text-[11px] text-slate-600">Giá bán lẻ (VNĐ)</span>
                        <input
                          type="number"
                          value={edit.retailPriceVnd}
                          onChange={(e) =>
                            setSkuEdits((prev) => ({
                              ...prev,
                              [sku.id]: { ...edit, retailPriceVnd: Number(e.target.value) || 0 },
                            }))
                          }
                          className="mt-1 w-full h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs tabular-nums"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-slate-600">Tồn kho (máy)</span>
                        <input
                          type="number"
                          value={edit.stockQty}
                          onChange={(e) =>
                            setSkuEdits((prev) => ({
                              ...prev,
                              [sku.id]: { ...edit, stockQty: Number(e.target.value) || 0 },
                            }))
                          }
                          className="mt-1 w-full h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs tabular-nums"
                        />
                      </label>
                    </div>
                    <label className="block">
                      <span className="text-[11px] text-slate-600">
                        Link Affiliate ngoài (Shopee/Lazada/Bitex — tùy chọn)
                      </span>
                      <input
                        type="url"
                        value={edit.externalAffiliateUrl}
                        onChange={(e) =>
                          setSkuEdits((prev) => ({
                            ...prev,
                            [sku.id]: { ...edit, externalAffiliateUrl: e.target.value },
                          }))
                        }
                        placeholder="https://..."
                        className="mt-1 w-full h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-xs"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void handleSaveSku(sku.id)}
                      className="h-8 px-3 rounded-lg bg-[#0F2D52] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Lưu SKU</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      ) : subTab === 'affiliates' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h3 className="font-display text-sm font-bold text-[#0F2D52]">
                Bảng Đối Soát Đối Tác Affiliate (Giáo viên 8% · Học sinh Tiêu biểu 5%)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Mã Affiliate</th>
                    <th className="py-2.5 px-4 font-semibold">Chủ sở hữu</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Tỷ lệ</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Đơn hàng</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Doanh số</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Tổng hoa hồng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {affiliates.map((a) => (
                    <tr key={a.code}>
                      <td className="py-3 px-4 font-mono font-bold text-[#C8102E]">{a.code}</td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-[#0F2D52]">{a.ownerName}</p>
                        <p className="text-[11px] text-slate-500">{a.ownerEmail}</p>
                      </td>
                      <td className="py-3 px-4 text-right font-semibold">{a.commissionRatePercent}%</td>
                      <td className="py-3 px-4 text-right">{a.ordersCount}</td>
                      <td className="py-3 px-4 text-right">{formatVnd(a.totalRevenueVnd)}</td>
                      <td className="py-3 px-4 text-right font-bold text-emerald-700">
                        {formatVnd(a.totalCommissionVnd)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 space-y-3 text-xs">
            <h3 className="font-display text-sm font-bold text-[#0F2D52]">
              Chính Sách Giảm Giá Tự Động Đang Bật
            </h3>
            {vouchers.map((v) => (
              <div key={v.code} className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
                <div className="flex items-center justify-between font-bold text-[#0F2D52]">
                  <span className="font-mono text-[#C8102E]">{v.code}</span>
                  <span>-{v.percentOff}%</span>
                </div>
                <p className="text-slate-600 mt-0.5">{v.label}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Tối thiểu {v.minQty} máy · Trạng thái: {v.active ? 'Đang hoạt động' : 'Tạm tắt'}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* TAB 3: AI AGENT WHOLESALE -> RETAIL DISTRIBUTION + MOET TEMPLATES */
        <div className="space-y-5">
          {/* Unit Economics Cards */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-emerald-700" />
              <span>Cơ Cấu Giá Sỉ API → Phân Phối Gói AI Agent Soạn Đề (Lợi Nhuận Gộp 75%–81%)</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              {plans.map((p) => {
                const margin = p.retailPriceVnd - p.wholesaleApiCostVnd;
                return (
                  <div
                    key={p.id}
                    className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-1.5 tabular-nums"
                  >
                    <p className="font-bold text-[#0F2D52]">{p.name}</p>
                    <p className="text-base font-bold text-[#C8102E]">
                      {p.retailPriceVnd === 0 ? 'Miễn phí' : formatVnd(p.retailPriceVnd)}
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Giá vốn API sỉ: <strong>{formatVnd(p.wholesaleApiCostVnd)}</strong>
                    </p>
                    <p className="text-[11px] text-emerald-700 font-semibold">
                      Lãi gộp/gói: {margin >= 0 ? formatVnd(margin) : 'Đầu tư phễu'}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Hạn mức: {p.monthlyQuota} đề/tháng · {p.seatsIncluded} tài khoản
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Teacher AI Agent Licenses & Approvals */}
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-2">
                <Crown className="w-4 h-4 text-[#C8102E]" />
                <span>Danh Sách Bản Quyền AI Agent Giáo Viên & Duyệt Nâng Cấp</span>
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] border-b border-slate-200 text-slate-600">
                  <tr>
                    <th className="py-2.5 px-4 font-semibold">Giáo viên</th>
                    <th className="py-2.5 px-4 font-semibold">Gói hiện tại</th>
                    <th className="py-2.5 px-4 font-semibold text-right">Đã dùng / Quota</th>
                    <th className="py-2.5 px-4 font-semibold">Yêu cầu nâng cấp</th>
                    <th className="py-2.5 px-4 font-semibold">Thao tác SuperAdmin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {licenses.map((lic) => (
                    <tr key={lic.teacherEmail}>
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#0F2D52]">{lic.teacherName}</p>
                        <p className="text-[11px] text-slate-500">{lic.teacherEmail}</p>
                      </td>
                      <td className="py-3 px-4 font-semibold text-[#0F2D52]">{lic.planId}</td>
                      <td className="py-3 px-4 text-right tabular-nums">
                        {lic.quotaUsedThisMonth} / {lic.quotaMonthly} lượt
                      </td>
                      <td className="py-3 px-4">
                        {lic.status === 'pending_approval' && lic.requestedPlanId ? (
                          <div>
                            <p className="font-bold text-[#C8102E]">
                              Xin nâng lên: {lic.requestedPlanId}
                            </p>
                            {lic.requestedNote && (
                              <p className="text-[11px] text-slate-500">{lic.requestedNote}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-emerald-700 font-semibold inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Đang hoạt động
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleApproveTeacherAgent(
                                lic.teacherEmail,
                                lic.teacherName,
                                lic.requestedPlanId || 'teacher_pro_monthly',
                                true
                              )
                            }
                            className="h-8 px-2.5 rounded-lg bg-[#0F2D52] hover:bg-[#193E6E] text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            Duyệt Pro Tháng
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void handleApproveTeacherAgent(
                                lic.teacherEmail,
                                lic.teacherName,
                                'teacher_pro_annual',
                                true
                              )
                            }
                            className="h-8 px-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer whitespace-nowrap"
                          >
                            Cấp Gói Năm
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* MOET Official Exam Template Updater */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
            <h3 className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-[#0F2D52]" />
              <span>Cập Nhật Biểu Mẫu Đề Chuẩn Bộ GD&ĐT Mới Nhất ({templates.length} mẫu đang phát hành)</span>
            </h3>

            <form
              onSubmit={(e) => void handleCreateMoetTemplate(e)}
              className="grid grid-cols-1 sm:grid-cols-6 gap-3 text-xs bg-[#F8FAFC] p-4 rounded-xl border border-slate-200"
            >
              <label className="sm:col-span-2 block">
                <span className="font-semibold text-[#0F2D52]">Mã chuẩn</span>
                <input
                  type="text"
                  required
                  value={newTplCode}
                  onChange={(e) => setNewTplCode(e.target.value)}
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-xs"
                />
              </label>
              <label className="sm:col-span-4 block">
                <span className="font-semibold text-[#0F2D52]">Tiêu đề Biểu mẫu mới *</span>
                <input
                  type="text"
                  required
                  value={newTplTitle}
                  onChange={(e) => setNewTplTitle(e.target.value)}
                  placeholder="VD: Đề Minh Họa Tốt Nghiệp THPT 2026 — Môn Toán (Bộ GD&ĐT)"
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </label>
              <label className="sm:col-span-3 block">
                <span className="font-semibold text-[#0F2D52]">Căn cứ thông tư / công văn</span>
                <input
                  type="text"
                  value={newTplRef}
                  onChange={(e) => setNewTplRef(e.target.value)}
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </label>
              <label className="sm:col-span-2 block">
                <span className="font-semibold text-[#0F2D52]">Khối lớp áp dụng</span>
                <input
                  type="text"
                  value={newTplGrade}
                  onChange={(e) => setNewTplGrade(e.target.value)}
                  className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs"
                />
              </label>
              <label className="sm:col-span-1 block">
                <span className="font-semibold text-[#0F2D52]">Phút</span>
                <input
                  type="number"
                  value={newTplDuration}
                  onChange={(e) => setNewTplDuration(Number(e.target.value) || 90)}
                  className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs tabular-nums"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-slate-600">Nhận biết %</span>
                <input
                  type="number"
                  value={newTplNb}
                  onChange={(e) => setNewTplNb(Number(e.target.value) || 0)}
                  className="mt-1 w-full h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs tabular-nums"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-slate-600">Thông hiểu %</span>
                <input
                  type="number"
                  value={newTplTh}
                  onChange={(e) => setNewTplTh(Number(e.target.value) || 0)}
                  className="mt-1 w-full h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs tabular-nums"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-slate-600">Vận dụng %</span>
                <input
                  type="number"
                  value={newTplVd}
                  onChange={(e) => setNewTplVd(Number(e.target.value) || 0)}
                  className="mt-1 w-full h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs tabular-nums"
                />
              </label>
              <label className="block">
                <span className="font-semibold text-slate-600">VD Cao %</span>
                <input
                  type="number"
                  value={newTplVdc}
                  onChange={(e) => setNewTplVdc(Number(e.target.value) || 0)}
                  className="mt-1 w-full h-8 px-2 rounded-lg border border-slate-300 bg-white text-xs tabular-nums"
                />
              </label>
              <div className="sm:col-span-2 flex items-end justify-end">
                <button
                  type="submit"
                  disabled={savingTpl}
                  className="h-9 px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  {savingTpl ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>Xuất bản Mẫu Chuẩn Mới</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
};
