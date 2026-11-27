import { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  Receipt,
  Wallet,
} from 'lucide-react';
import {
  CASHBOOK_CATEGORY_LABELS,
  VN_PAYMENT_LABELS,
  type ErpCashbookCategory,
  type ErpCashbookEntry,
  type ErpTaxConfig,
  type ErpTaxRegime,
  type ErpTaxReportSummary,
  type VnPaymentMethod,
} from '../types/erpPosSystem';

interface ErpAccountingTaxPanelProps {
  cashbook: ErpCashbookEntry[];
  taxConfig: ErpTaxConfig;
  taxReport: ErpTaxReportSummary;
  regime: ErpTaxRegime;
  period: 'all' | 'this_month' | 'this_quarter';
  onChangeRegime: (next: ErpTaxRegime) => void;
  onChangePeriod: (next: 'all' | 'this_month' | 'this_quarter') => void;
  onRefresh: () => Promise<void>;
}

export function ErpAccountingTaxPanel({
  cashbook,
  taxConfig,
  taxReport,
  regime,
  period,
  onChangeRegime,
  onChangePeriod,
  onRefresh,
}: ErpAccountingTaxPanelProps) {
  const [subTab, setSubTab] = useState<'pnl_tax' | 'cashbook' | 'einvoice'>('pnl_tax');
  const [cashFilter, setCashFilter] = useState<'all' | 'income' | 'expense'>('all');
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [formState, setFormState] = useState({
    type: 'expense' as 'income' | 'expense',
    category: 'marketing_ads' as ErpCashbookCategory,
    paymentMethod: 'vietqr' as VnPaymentMethod,
    amountVnd: '1500000',
    counterparty: '',
    note: '',
  });
  const [savingEntry, setSavingEntry] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const filteredCashbook = useMemo(
    () => cashbook.filter((c) => (cashFilter === 'all' ? true : c.type === cashFilter)),
    [cashbook, cashFilter]
  );

  const totalCashIn = useMemo(
    () => cashbook.filter((c) => c.type === 'income').reduce((a, b) => a + b.amountVnd, 0),
    [cashbook]
  );
  const totalCashOut = useMemo(
    () => cashbook.filter((c) => c.type === 'expense').reduce((a, b) => a + b.amountVnd, 0),
    [cashbook]
  );

  const maxMonthlyVal = useMemo(() => {
    const vals = taxReport.monthlySeries.flatMap((m) => [m.revenueVnd, m.expenseVnd]);
    return Math.max(1_000_000, ...vals);
  }, [taxReport.monthlySeries]);

  async function handleSaveCashbookEntry() {
    setSavingEntry(true);
    setStatusMsg(null);
    try {
      const res = await fetch('/api/erp/cashbook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formState,
          amountVnd: Number(formState.amountVnd),
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAddFormOpen(false);
        setFormState({
          type: 'expense',
          category: 'marketing_ads',
          paymentMethod: 'vietqr',
          amountVnd: '1500000',
          counterparty: '',
          note: '',
        });
        setStatusMsg(`Đã ghi nhận ${data.entry.voucherCode} vào Sổ Quỹ Kế toán.`);
        await onRefresh();
      } else {
        setStatusMsg(data.error || 'Không thể lưu phiếu thu/chi.');
      }
    } finally {
      setSavingEntry(false);
    }
  }

  function handleExportCsv() {
    const header = [
      'Ky hieu HDDT',
      'Ma Don Hang',
      'Ngay Chung Tu',
      'Khach Hang',
      'Doanh Thu Truoc Thue (VND)',
      'Thue GTGT VAT (VND)',
      'Tong Thanh Toan (VND)',
      'Phuong Thuc TT',
      'Trang Thai TT',
    ];
    const rows = taxReport.einvoiceRows.map((r) => [
      r.einvoiceCode,
      r.orderCode,
      r.date,
      `"${r.buyerName.replace(/"/g, '""')}"`,
      r.subtotalVnd,
      r.vatVnd,
      r.totalVnd,
      r.paymentMethod,
      r.paymentStatus,
    ]);
    const csv = '\uFEFF' + [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `TKS-BangKeThue-${regime}-${period}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-5">
      {/* Header + Regime & Period Switchers */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2D52]">
            Kế Toán · Sổ Quỹ Thu–Chi & Báo Cáo Thuế Việt Nam
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            {taxConfig.companyName} · MST <span className="font-mono font-semibold">{taxConfig.taxCode}</span> · Kỳ:{' '}
            <strong>{taxReport.periodLabel}</strong>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={period}
            onChange={(e) => onChangePeriod(e.target.value as 'all' | 'this_month' | 'this_quarter')}
            className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-[#0F2D52]"
          >
            <option value="all">Toàn kỳ (3 tháng)</option>
            <option value="this_quarter">Quý hiện tại</option>
            <option value="this_month">Tháng hiện tại</option>
          </select>

          <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => onChangeRegime('enterprise_vat_cit')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                regime === 'enterprise_vat_cit'
                  ? 'bg-[#0F2D52] text-white'
                  : 'text-slate-700 hover:text-[#0F2D52]'
              }`}
            >
              Doanh nghiệp (VAT + TNDN 20%)
            </button>
            <button
              type="button"
              onClick={() => onChangeRegime('household_tt40')}
              className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                regime === 'household_tt40'
                  ? 'bg-[#0F2D52] text-white'
                  : 'text-slate-700 hover:text-[#0F2D52]'
              }`}
            >
              Hộ Kinh Doanh (TT 40/2021)
            </button>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Xuất CSV Kế Toán / MISA</span>
          </button>
        </div>
      </div>

      {/* 4-Column Financial KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Tổng Doanh Số Ghi Nhận</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0F2D52] mt-1">
            {taxReport.grossSalesVnd.toLocaleString('vi-VN')}đ
          </p>
          <p className="text-[11px] text-emerald-700 mt-1 font-mono tabular-nums">
            Thực thu tiền mặt/CK: {taxReport.collectedCashVnd.toLocaleString('vi-VN')}đ
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Lợi Nhuận Gộp (Sau Giá Vốn)</p>
          <p className="font-mono tabular-nums text-xl font-bold text-emerald-700 mt-1">
            {taxReport.grossProfitVnd.toLocaleString('vi-VN')}đ
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
            Giá vốn hàng & API: {taxReport.cogsVnd.toLocaleString('vi-VN')}đ
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">
            Lợi Nhuận Ròng Sau Thuế ({regime === 'enterprise_vat_cit' ? 'DN' : 'HKD'})
          </p>
          <p
            className={`font-mono tabular-nums text-xl font-bold mt-1 ${
              taxReport.netProfitAfterTaxVnd >= 0 ? 'text-[#0F2D52]' : 'text-[#C8102E]'
            }`}
          >
            {taxReport.netProfitAfterTaxVnd.toLocaleString('vi-VN')}đ
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
            Tổng thuế tạm tính: {taxReport.estimatedTotalTaxPayableVnd.toLocaleString('vi-VN')}đ
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Công Nợ Học Phí / Chờ Đối Soát</p>
          <p className="font-mono tabular-nums text-xl font-bold text-amber-700 mt-1">
            {taxReport.pendingDebtVnd.toLocaleString('vi-VN')}đ
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
            Tồn quỹ thực tế: {(totalCashIn - totalCashOut).toLocaleString('vi-VN')}đ
          </p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200 w-fit">
        {[
          { id: 'pnl_tax' as const, label: 'Báo Cáo Lãi Lỗ & Tờ Khai Thuế VN' },
          { id: 'cashbook' as const, label: `Sổ Quỹ Thu – Chi (${cashbook.length})` },
          { id: 'einvoice' as const, label: `Bảng Kê Hóa Đơn Điện Tử (${taxReport.einvoiceRows.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
              subTab === t.id ? 'bg-white text-[#0F2D52] shadow-sm' : 'text-slate-600 hover:text-[#0F2D52]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {statusMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* TAB 1: P&L + VIETNAM TAX DECLARATION */}
      {subTab === 'pnl_tax' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Left 7 cols: Monthly Chart + Category Profitability */}
          <div className="xl:col-span-7 space-y-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm font-bold text-[#0F2D52]">
                  Biểu Đồ Dòng Tiền 3 Tháng Gần Nhất (Thu vs Chi)
                </h3>
                <span className="text-[11px] text-slate-500">Đơn vị: VNĐ</span>
              </div>
              <div className="space-y-4">
                {taxReport.monthlySeries.map((m) => {
                  const revPct = Math.round((m.revenueVnd / maxMonthlyVal) * 100);
                  const expPct = Math.round((m.expenseVnd / maxMonthlyVal) * 100);
                  return (
                    <div key={m.monthKey} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#0F2D52]">{m.label}</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          Thu <strong className="text-emerald-700">{m.revenueVnd.toLocaleString('vi-VN')}đ</strong> · Chi{' '}
                          <strong className="text-[#C8102E]">{m.expenseVnd.toLocaleString('vi-VN')}đ</strong> · Ròng{' '}
                          <strong className="text-[#0F2D52]">{m.netProfitVnd.toLocaleString('vi-VN')}đ</strong>
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2.5 w-full bg-slate-100 rounded overflow-hidden">
                          <div
                            className="h-full bg-[#0F2D52] rounded"
                            style={{ width: `${Math.max(2, revPct)}%` }}
                          />
                        </div>
                        <div className="h-2 w-full bg-slate-100 rounded overflow-hidden">
                          <div
                            className="h-full bg-[#C8102E]/80 rounded"
                            style={{ width: `${Math.max(2, expPct)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <h3 className="font-display text-sm font-bold text-[#0F2D52]">
                Phân Tích Doanh Thu & Lãi Gộp Theo 4 Mảng Kinh Doanh
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Mảng kinh doanh</th>
                      <th className="py-2 pr-3 font-semibold text-right">Đơn</th>
                      <th className="py-2 pr-3 font-semibold text-right">Doanh thu (trước VAT)</th>
                      <th className="py-2 pr-3 font-semibold text-right">Giá vốn</th>
                      <th className="py-2 pr-3 font-semibold text-right">Lãi gộp</th>
                      <th className="py-2 font-semibold text-right">Biên lãi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {taxReport.categoryBreakdown.map((row) => {
                      const margin =
                        row.revenueVnd > 0
                          ? Math.round((row.grossProfitVnd / row.revenueVnd) * 100)
                          : 0;
                      return (
                        <tr key={row.category}>
                          <td className="py-2.5 pr-3 font-sans font-semibold text-[#0F2D52]">
                            {row.label}
                          </td>
                          <td className="py-2.5 pr-3 text-right">{row.ordersCount}</td>
                          <td className="py-2.5 pr-3 text-right">
                            {row.revenueVnd.toLocaleString('vi-VN')}đ
                          </td>
                          <td className="py-2.5 pr-3 text-right text-slate-500">
                            {row.costVnd.toLocaleString('vi-VN')}đ
                          </td>
                          <td className="py-2.5 pr-3 text-right font-bold text-emerald-700">
                            {row.grossProfitVnd.toLocaleString('vi-VN')}đ
                          </td>
                          <td className="py-2.5 text-right font-semibold text-[#0F2D52]">
                            {margin}%
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Right 5 cols: Vietnam Tax Sheet */}
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
                  {regime === 'enterprise_vat_cit' ? (
                    <Building2 className="w-4 h-4 text-[#C8102E]" />
                  ) : (
                    <Calculator className="w-4 h-4 text-[#C8102E]" />
                  )}
                  <span>
                    {regime === 'enterprise_vat_cit'
                      ? 'Bảng Tạm Tính Thuế Doanh Nghiệp (VAT + TNDN)'
                      : 'Bảng Kê Thuế Hộ Kinh Doanh (Thông Tư 40/2021)'}
                  </span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-1">
                  {regime === 'enterprise_vat_cit'
                    ? 'Tự động tách doanh thu Đào tạo & Phần mềm miễn thuế GTGT (0%) khỏi nhóm Máy tính/Sách chịu VAT 8% và Dịch vụ 10%.'
                    : 'Áp dụng biểu thuế khoán/kê khai TT40: Giáo dục miễn VAT + 2% TNCN; Thương mại 1% VAT + 0.5% TNCN; Phần mềm/SaaS tách riêng.'}
                </p>
              </div>
            </div>

            <div className="space-y-2.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="font-sans text-slate-600">
                  1. Doanh thu Miễn thuế GTGT (Giáo dục & Phần mềm 0%)
                </span>
                <strong className="text-[#0F2D52]">
                  {taxReport.educationExemptRevenueVnd.toLocaleString('vi-VN')}đ
                </strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="font-sans text-slate-600">
                  2. Doanh thu Chịu VAT 8% (Máy tính GD&ĐT & Học liệu)
                </span>
                <strong className="text-[#0F2D52]">
                  {taxReport.vat8RevenueVnd.toLocaleString('vi-VN')}đ
                </strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="font-sans text-slate-600">
                  3. Doanh thu Chịu VAT 10% (Dịch vụ setup & hỗ trợ)
                </span>
                <strong className="text-[#0F2D52]">
                  {taxReport.vat10RevenueVnd.toLocaleString('vi-VN')}đ
                </strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="font-sans text-slate-600">4. Chi phí hoạt động hợp lệ (Lương, QC, API, HH)</span>
                <strong className="text-slate-700">
                  -{taxReport.operatingExpenseVnd.toLocaleString('vi-VN')}đ
                </strong>
              </div>
              <div className="flex justify-between py-1.5 border-b border-slate-200">
                <span className="font-sans font-semibold text-[#0F2D52]">
                  5. Lợi nhuận trước thuế TNDN
                </span>
                <strong className="text-[#0F2D52]">
                  {taxReport.netProfitBeforeTaxVnd.toLocaleString('vi-VN')}đ
                </strong>
              </div>

              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-2 mt-2">
                <div className="flex justify-between">
                  <span className="font-sans text-slate-700">
                    Thuế GTGT (VAT) phải nộp dự kiến:
                  </span>
                  <strong className="text-[#C8102E]">
                    {taxReport.outputVatVnd.toLocaleString('vi-VN')}đ
                  </strong>
                </div>
                <div className="flex justify-between">
                  <span className="font-sans text-slate-700">
                    {regime === 'enterprise_vat_cit'
                      ? `Thuế TNDN tạm tính (${taxConfig.citRatePercent}%):`
                      : 'Thuế TNCN Hộ kinh doanh (TT40):'}
                  </span>
                  <strong className="text-[#C8102E]">
                    {taxReport.estimatedCitOrPitVnd.toLocaleString('vi-VN')}đ
                  </strong>
                </div>
                <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-bold">
                  <span className="font-sans text-[#0F2D52]">Tổng nghĩa vụ thuế tạm tính</span>
                  <span className="text-[#C8102E]">
                    {taxReport.estimatedTotalTaxPayableVnd.toLocaleString('vi-VN')}đ
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: CASHBOOK LEDGER */}
      {subTab === 'cashbook' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                <ArrowDownLeft className="w-4 h-4" />
                Tổng Thu: {totalCashIn.toLocaleString('vi-VN')}đ
              </span>
              <span className="text-slate-300">|</span>
              <span className="inline-flex items-center gap-1 text-[#C8102E] font-bold">
                <ArrowUpRight className="w-4 h-4" />
                Tổng Chi: {totalCashOut.toLocaleString('vi-VN')}đ
              </span>
              <span className="text-slate-300">|</span>
              <span className="inline-flex items-center gap-1 text-[#0F2D52] font-bold">
                <Wallet className="w-4 h-4" />
                Tồn Quỹ: {(totalCashIn - totalCashOut).toLocaleString('vi-VN')}đ
              </span>
            </div>

            <div className="flex items-center gap-2">
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['all', 'income', 'expense'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setCashFilter(f)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded cursor-pointer ${
                      cashFilter === f ? 'bg-white text-[#0F2D52] shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {f === 'all' ? 'Tất cả' : f === 'income' ? 'Phiếu Thu' : 'Phiếu Chi'}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setAddFormOpen((v) => !v)}
                className="h-9 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Lập Phiếu Thu / Chi</span>
              </button>
            </div>
          </div>

          {addFormOpen && (
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <select
                value={formState.type}
                onChange={(e) =>
                  setFormState({ ...formState, type: e.target.value as 'income' | 'expense' })
                }
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-semibold"
              >
                <option value="expense">Phiếu Chi vận hành</option>
                <option value="income">Phiếu Thu bổ sung</option>
              </select>
              <select
                value={formState.category}
                onChange={(e) =>
                  setFormState({ ...formState, category: e.target.value as ErpCashbookCategory })
                }
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              >
                {(Object.keys(CASHBOOK_CATEGORY_LABELS) as ErpCashbookCategory[]).map((k) => (
                  <option key={k} value={k}>
                    {CASHBOOK_CATEGORY_LABELS[k]}
                  </option>
                ))}
              </select>
              <input
                type="number"
                value={formState.amountVnd}
                onChange={(e) => setFormState({ ...formState, amountVnd: e.target.value })}
                placeholder="Số tiền (VNĐ)"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
              />
              <input
                type="text"
                value={formState.counterparty}
                onChange={(e) => setFormState({ ...formState, counterparty: e.target.value })}
                placeholder="Đối tượng nộp / nhận tiền *"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                value={formState.note}
                onChange={(e) => setFormState({ ...formState, note: e.target.value })}
                placeholder="Diễn giải chứng từ..."
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white sm:col-span-2"
              />
              <div className="sm:col-span-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAddFormOpen(false)}
                  className="h-9 px-3 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={savingEntry}
                  onClick={() => void handleSaveCashbookEntry()}
                  className="h-9 px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white font-semibold cursor-pointer"
                >
                  {savingEntry ? 'Đang ghi sổ...' : 'Ghi Sổ Quỹ'}
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Mã phiếu & Ngày</th>
                  <th className="py-2 pr-3 font-semibold">Khoản mục</th>
                  <th className="py-2 pr-3 font-semibold">Đối tượng & Diễn giải</th>
                  <th className="py-2 pr-3 font-semibold">Kênh tiền</th>
                  <th className="py-2 font-semibold text-right">Số tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCashbook.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono">
                      <p className="font-bold text-[#0F2D52]">{row.voucherCode}</p>
                      <p className="text-[10px] text-slate-400">{row.occurredAt.slice(0, 10)}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-[11px] font-semibold text-slate-700">
                      {CASHBOOK_CATEGORY_LABELS[row.category]}
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-[#0F2D52]">{row.counterparty}</p>
                      <p className="text-[11px] text-slate-500">{row.note}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-[11px] text-slate-600">
                      {VN_PAYMENT_LABELS[row.paymentMethod]}
                    </td>
                    <td
                      className={`py-2.5 text-right font-mono tabular-nums font-bold ${
                        row.type === 'income' ? 'text-emerald-700' : 'text-[#C8102E]'
                      }`}
                    >
                      {row.type === 'income' ? '+' : '-'}
                      {row.amountVnd.toLocaleString('vi-VN')}đ
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: E-INVOICE LEDGER */}
      {subTab === 'einvoice' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <FileSpreadsheet className="w-4 h-4 text-[#0F2D52]" />
              <span>
                Bảng kê hóa đơn bán ra chuẩn xuất nạp phần mềm kế toán (MISA / Fast / HTKK Tổng cục Thuế).
              </span>
            </div>
            <Receipt className="w-4 h-4 text-slate-400" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Ký hiệu HĐĐT</th>
                  <th className="py-2 pr-3 font-semibold">Ngày lập</th>
                  <th className="py-2 pr-3 font-semibold">Khách hàng</th>
                  <th className="py-2 pr-3 font-semibold text-right">Doanh thu chưa VAT</th>
                  <th className="py-2 pr-3 font-semibold text-right">Thuế VAT</th>
                  <th className="py-2 font-semibold text-right">Tổng thanh toán</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {taxReport.einvoiceRows.map((row) => (
                  <tr key={row.einvoiceCode} className="hover:bg-slate-50">
                    <td className="py-2 pr-3 font-bold text-[#0F2D52]">{row.einvoiceCode}</td>
                    <td className="py-2 pr-3 text-slate-600">{row.date}</td>
                    <td className="py-2 pr-3 font-sans font-semibold text-[#0F2D52]">
                      {row.buyerName}
                    </td>
                    <td className="py-2 pr-3 text-right">
                      {row.subtotalVnd.toLocaleString('vi-VN')}đ
                    </td>
                    <td className="py-2 pr-3 text-right text-slate-600">
                      {row.vatVnd.toLocaleString('vi-VN')}đ
                    </td>
                    <td className="py-2 text-right font-bold text-[#0F2D52]">
                      {row.totalVnd.toLocaleString('vi-VN')}đ
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
