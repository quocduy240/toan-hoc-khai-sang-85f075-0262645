import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  FileText,
  Package,
  Plus,
  Printer,
  QrCode,
  Search,
  ShoppingCart,
  Trash2,
  X,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import {
  ERP_CATEGORY_LABELS,
  VN_PAYMENT_LABELS,
  type ErpMarketingCampaign,
  type ErpPosOrder,
  type ErpProductCategory,
  type ErpProductItem,
  type ErpTaxConfig,
  type VnPaymentMethod,
} from '../types/erpPosSystem';

interface PosDraftTab {
  id: string;
  label: string;
  items: Array<{ productId: string; quantity: number }>;
  buyerName: string;
  buyerRole: 'student' | 'parent' | 'teacher';
  buyerPhone: string;
  buyerEmail: string;
  studentNameForCourse: string;
  shippingAddress: string;
  campaignCode: string;
  affiliateCode: string;
  paymentMethod: VnPaymentMethod;
  installmentPlan: 'full' | 'installment_2' | 'installment_3';
  markPaidImmediately: boolean;
  note: string;
}

function createEmptyPosTab(index: number): PosDraftTab {
  return {
    id: `tab-${Date.now()}-${index}`,
    label: `Hóa đơn #${index}`,
    items: [],
    buyerName: '',
    buyerRole: 'parent',
    buyerPhone: '',
    buyerEmail: '',
    studentNameForCourse: '',
    shippingAddress: '',
    campaignCode: '',
    affiliateCode: '',
    paymentMethod: 'vietqr',
    installmentPlan: 'full',
    markPaidImmediately: true,
    note: '',
  };
}

interface ErpPosTerminalPanelProps {
  catalog: ErpProductItem[];
  orders: ErpPosOrder[];
  campaigns: ErpMarketingCampaign[];
  taxConfig: ErpTaxConfig;
  actorName: string;
  onRefresh: () => Promise<void>;
  initialSubView?: 'pos' | 'orders' | 'catalog';
}

export function ErpPosTerminalPanel({
  catalog,
  orders,
  campaigns,
  taxConfig,
  actorName,
  onRefresh,
  initialSubView = 'pos',
}: ErpPosTerminalPanelProps) {
  const [subView, setSubView] = useState<'pos' | 'orders' | 'catalog'>(initialSubView);

  // Multi-tab KiotViet-style POS tabs
  const [tabs, setTabs] = useState<PosDraftTab[]>(() => [createEmptyPosTab(1)]);
  const [activeTabId, setActiveTabId] = useState<string>(() => tabs[0]?.id || 'tab-1');
  const [searchQuery, setSearchQuery] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | ErpProductCategory>('all');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [receiptOrder, setReceiptOrder] = useState<ErpPosOrder | null>(null);

  // Orders filter
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'pending_verify' | 'partial_debt' | 'paid'>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  // Add new SKU form
  const [newSkuOpen, setNewSkuOpen] = useState(false);
  const [newSkuForm, setNewSkuForm] = useState({
    sku: '',
    name: '',
    category: 'course' as ErpProductCategory,
    retailPriceVnd: '3500000',
    wholesaleCostVnd: '1100000',
    vatRatePercent: '0',
    stockQty: '40',
    gradeOrScope: 'Lớp 9',
    shortDesc: '',
  });
  const [savingSku, setSavingSku] = useState(false);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) || tabs[0],
    [tabs, activeTabId]
  );

  function updateActiveTab(patch: Partial<PosDraftTab>) {
    setTabs((prev) => prev.map((t) => (t.id === activeTab.id ? { ...t, ...patch } : t)));
  }

  function addNewTab() {
    if (tabs.length >= 5) return;
    const next = createEmptyPosTab(tabs.length + 1);
    setTabs((prev) => [...prev, next]);
    setActiveTabId(next.id);
  }

  function closeTab(id: string) {
    if (tabs.length <= 1) {
      const fresh = createEmptyPosTab(1);
      setTabs([fresh]);
      setActiveTabId(fresh.id);
      return;
    }
    const nextTabs = tabs.filter((t) => t.id !== id);
    setTabs(nextTabs);
    if (activeTabId === id) setActiveTabId(nextTabs[0].id);
  }

  function addProductToCart(prod: ErpProductItem) {
    const existing = activeTab.items.find((i) => i.productId === prod.id);
    if (existing) {
      updateActiveTab({
        items: activeTab.items.map((i) =>
          i.productId === prod.id ? { ...i, quantity: Math.min(50, i.quantity + 1) } : i
        ),
      });
    } else {
      updateActiveTab({
        items: [...activeTab.items, { productId: prod.id, quantity: 1 }],
      });
    }
  }

  function updateCartQty(productId: string, delta: number) {
    const next = activeTab.items
      .map((i) => (i.productId === productId ? { ...i, quantity: i.quantity + delta } : i))
      .filter((i) => i.quantity > 0);
    updateActiveTab({ items: next });
  }

  const filteredCatalog = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((p) => {
      if (!p.active && subView === 'pos') return false;
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.gradeOrScope.toLowerCase().includes(q)
      );
    });
  }, [catalog, searchQuery, catFilter, subView]);

  const cartPreview = useMemo(() => {
    let subtotal = 0;
    let hasCourse = false;
    const lines = activeTab.items
      .map((row) => {
        const prod = catalog.find((p) => p.id === row.productId);
        if (!prod) return null;
        if (prod.category === 'course') hasCourse = true;
        const unitPrice =
          prod.flashSaleActive && prod.flashSalePriceVnd ? prod.flashSalePriceVnd : prod.retailPriceVnd;
        const lineSub = unitPrice * row.quantity;
        subtotal += lineSub;
        return { prod, quantity: row.quantity, unitPrice, lineSub };
      })
      .filter(Boolean) as Array<{
      prod: ErpProductItem;
      quantity: number;
      unitPrice: number;
      lineSub: number;
    }>;

    const camp = campaigns.find(
      (c) =>
        c.active &&
        c.code.toUpperCase() === activeTab.campaignCode.trim().toUpperCase() &&
        subtotal >= c.minOrderVnd
    );
    const discountPct = camp ? camp.discountPercent : 0;
    const discountVnd = Math.round((subtotal * discountPct) / 100);
    const ratio = subtotal > 0 ? Math.max(0, 1 - discountVnd / subtotal) : 1;
    const vatVnd = lines.reduce(
      (acc, l) => acc + Math.round((Math.round(l.lineSub * ratio) * l.prod.vatRatePercent) / 100),
      0
    );
    const grandTotal = Math.max(0, subtotal - discountVnd) + vatVnd;
    const payNow =
      !activeTab.markPaidImmediately
        ? 0
        : hasCourse && activeTab.installmentPlan === 'installment_2'
        ? Math.round(grandTotal * 0.5)
        : hasCourse && activeTab.installmentPlan === 'installment_3'
        ? Math.round(grandTotal * 0.4)
        : grandTotal;

    return {
      lines,
      hasCourse,
      subtotal,
      discountPct,
      discountVnd,
      vatVnd,
      grandTotal,
      payNow,
      debtVnd: Math.max(0, grandTotal - payNow),
    };
  }, [activeTab, catalog, campaigns]);

  async function handleCheckoutPos() {
    setBanner(null);
    if (activeTab.items.length === 0) {
      setBanner({ type: 'err', text: 'Vui lòng chọn ít nhất 1 khóa học, học liệu, máy tính hoặc gói SaaS.' });
      return;
    }
    if (!activeTab.buyerName.trim() || activeTab.buyerPhone.replace(/[^0-9]/g, '').length < 9) {
      setBanner({ type: 'err', text: 'Vui lòng nhập đầy đủ Họ tên và Số điện thoại khách hàng.' });
      return;
    }
    setSubmittingOrder(true);
    try {
      const res = await fetch('/api/erp/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: 'pos_counter',
          buyerName: activeTab.buyerName,
          buyerRole: activeTab.buyerRole,
          buyerPhone: activeTab.buyerPhone,
          buyerEmail: activeTab.buyerEmail,
          studentNameForCourse: activeTab.studentNameForCourse,
          shippingAddress: activeTab.shippingAddress || 'Giao dịch trực tiếp tại Quầy POS TKS',
          items: activeTab.items,
          campaignCode: activeTab.campaignCode,
          affiliateCode: activeTab.affiliateCode,
          paymentMethod: activeTab.paymentMethod,
          installmentPlan: activeTab.installmentPlan,
          markPaidImmediately: activeTab.markPaidImmediately,
          note: activeTab.note,
          createdBy: actorName || 'Admin Quầy POS',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'err', text: data.error || 'Không thể tạo hóa đơn POS.' });
        return;
      }
      setReceiptOrder(data.order as ErpPosOrder);
      setBanner({
        type: 'ok',
        text: `Đã lập hóa đơn ${data.order.orderCode} (${Number(data.order.grandTotalVnd).toLocaleString('vi-VN')}đ) và đồng bộ Sổ Quỹ Kế toán.`,
      });
      // Reset current tab for next customer
      updateActiveTab({
        items: [],
        buyerName: '',
        buyerPhone: '',
        buyerEmail: '',
        studentNameForCourse: '',
        campaignCode: '',
        affiliateCode: '',
        note: '',
      });
      await onRefresh();
    } catch {
      setBanner({ type: 'err', text: 'Lỗi kết nối máy chủ khi thanh toán POS.' });
    } finally {
      setSubmittingOrder(false);
    }
  }

  async function handleOrderAction(
    orderId: string,
    payload: {
      action?: 'verify_paid' | 'collect_debt' | 'update_fulfillment' | 'cancel_refund';
      fulfillmentStatus?: ErpPosOrder['fulfillmentStatus'];
    }
  ) {
    setBusyOrderId(orderId);
    setBanner(null);
    try {
      const res = await fetch(`/api/erp/pos/orders/${encodeURIComponent(orderId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'err', text: data.error || 'Không thể cập nhật đơn hàng.' });
      } else {
        setBanner({ type: 'ok', text: `Đã cập nhật đơn ${data.order.orderCode} thành công.` });
        await onRefresh();
      }
    } finally {
      setBusyOrderId(null);
    }
  }

  async function handleToggleFlashSale(prod: ErpProductItem) {
    const nextFlash = !prod.flashSaleActive;
    const defaultFlashPrice =
      prod.flashSalePriceVnd || Math.round((prod.retailPriceVnd * 0.9) / 1000) * 1000;
    await fetch(`/api/erp/catalog/${encodeURIComponent(prod.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        flashSaleActive: nextFlash,
        flashSalePriceVnd: defaultFlashPrice,
      }),
    });
    await onRefresh();
  }

  async function handleCreateProduct() {
    setSavingSku(true);
    setBanner(null);
    try {
      const res = await fetch('/api/erp/catalog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sku: newSkuForm.sku,
          name: newSkuForm.name,
          category: newSkuForm.category,
          retailPriceVnd: Number(newSkuForm.retailPriceVnd),
          wholesaleCostVnd: Number(newSkuForm.wholesaleCostVnd),
          vatRatePercent: Number(newSkuForm.vatRatePercent),
          stockQty: Number(newSkuForm.stockQty),
          gradeOrScope: newSkuForm.gradeOrScope,
          shortDesc: newSkuForm.shortDesc,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBanner({ type: 'err', text: data.error || 'Không thể thêm mặt hàng.' });
        return;
      }
      setNewSkuOpen(false);
      setNewSkuForm({
        sku: '',
        name: '',
        category: 'course',
        retailPriceVnd: '3500000',
        wholesaleCostVnd: '1100000',
        vatRatePercent: '0',
        stockQty: '40',
        gradeOrScope: 'Lớp 9',
        shortDesc: '',
      });
      setBanner({ type: 'ok', text: `Đã thêm sản phẩm ${data.product.sku} vào danh mục POS.` });
      await onRefresh();
    } finally {
      setSavingSku(false);
    }
  }

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.paymentStatus !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.buyerName.toLowerCase().includes(q) ||
        o.buyerPhone.includes(q) ||
        (o.studentNameForCourse || '').toLowerCase().includes(q)
      );
    });
  }, [orders, orderStatusFilter, orderSearch]);

  return (
    <div className="space-y-5">
      {/* Sub-navigation Segmented Control */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2D52]">
            Quầy Bán Hàng POS Chuẩn KiotViet & Quản Lý Đơn Hàng
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Bán gộp Khóa học, Học liệu, Máy tính GD&ĐT và Gói SaaS Giáo viên trên cùng 1 hóa đơn · Tự tách thuế VAT & đẩy Sổ Quỹ.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
          {[
            { id: 'pos' as const, label: 'Quầy Bán Nhanh POS' },
            { id: 'orders' as const, label: `Đơn Hàng & Công Nợ (${orders.length})` },
            { id: 'catalog' as const, label: `Kho Hàng & Khóa Học (${catalog.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                subView === tab.id
                  ? 'bg-[#0F2D52] text-white'
                  : 'text-slate-700 hover:text-[#0F2D52]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {banner && (
        <div
          className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-3 ${
            banner.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'ok' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-700 shrink-0" />
            )}
            <span>{banner.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs font-semibold underline cursor-pointer shrink-0"
          >
            Đóng
          </button>
        </div>
      )}

      {/* VIEW 1: KIOTVIET 2-COLUMN POS TERMINAL */}
      {subView === 'pos' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left: Product Picker (7 cols) */}
          <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            <div className="flex flex-col sm:flex-row gap-2.5">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm nhanh theo Mã SKU, tên khóa học, máy tính, gói GV..."
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0F2D52]"
                />
              </div>
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg overflow-x-auto">
                {(['all', 'course', 'material', 'calculator', 'teacher_saas'] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setCatFilter(c)}
                    className={`px-2.5 py-1.5 rounded-md text-[11px] font-semibold whitespace-nowrap cursor-pointer ${
                      catFilter === c
                        ? 'bg-white text-[#0F2D52] shadow-sm'
                        : 'text-slate-600 hover:text-[#0F2D52]'
                    }`}
                  >
                    {c === 'all' ? 'Tất cả' : ERP_CATEGORY_LABELS[c]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[640px] overflow-y-auto pr-1">
              {filteredCatalog.map((prod) => {
                const effPrice =
                  prod.flashSaleActive && prod.flashSalePriceVnd
                    ? prod.flashSalePriceVnd
                    : prod.retailPriceVnd;
                const inCartQty =
                  activeTab.items.find((i) => i.productId === prod.id)?.quantity || 0;
                return (
                  <button
                    key={prod.id}
                    type="button"
                    onClick={() => addProductToCart(prod)}
                    className="text-left p-3.5 rounded-lg border border-slate-200 hover:border-[#0F2D52] hover:bg-slate-50 transition-colors flex flex-col justify-between gap-2 cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 font-mono">
                        <span>
                          {prod.sku} · {ERP_CATEGORY_LABELS[prod.category]}
                        </span>
                        <span>VAT {prod.vatRatePercent}%</span>
                      </div>
                      <p className="text-xs font-bold text-[#0F2D52] mt-1 line-clamp-2">
                        {prod.name}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {prod.gradeOrScope} · {prod.isDigital ? 'Kích hoạt số' : `Tồn kho: ${prod.stockQty}`}
                      </p>
                    </div>
                    <div className="flex items-end justify-between gap-2 pt-2 border-t border-slate-100">
                      <div className="font-mono tabular-nums">
                        <span className="text-sm font-bold text-[#C8102E]">
                          {effPrice.toLocaleString('vi-VN')}đ
                        </span>
                        {prod.flashSaleActive && prod.flashSalePriceVnd && (
                          <span className="ml-2 text-[11px] text-slate-400 line-through">
                            {prod.retailPriceVnd.toLocaleString('vi-VN')}đ
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] font-semibold text-[#0F2D52]">
                        {inCartQty > 0 ? `Trong giỏ: ${inCartQty}` : '+ Thêm'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Multi-Tab Invoice Cart & VN Payment (5 cols) */}
          <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
            {/* Invoice Tabs Bar */}
            <div className="flex items-center gap-1.5 border-b border-slate-200 pb-2.5 overflow-x-auto">
              {tabs.map((tab) => (
                <div
                  key={tab.id}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                    tab.id === activeTab.id
                      ? 'bg-[#0F2D52] text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveTabId(tab.id)}
                    className="cursor-pointer whitespace-nowrap"
                  >
                    {tab.label} ({tab.items.reduce((a, b) => a + b.quantity, 0)})
                  </button>
                  <button
                    type="button"
                    onClick={() => closeTab(tab.id)}
                    aria-label="Đóng tab hóa đơn"
                    className="hover:text-red-300 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {tabs.length < 5 && (
                <button
                  type="button"
                  onClick={addNewTab}
                  className="px-2 py-1.5 rounded-lg border border-dashed border-slate-300 text-xs font-semibold text-slate-600 hover:border-[#0F2D52] hover:text-[#0F2D52] inline-flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Hóa đơn mới</span>
                </button>
              )}
            </div>

            {/* Cart Items */}
            <div className="space-y-2 max-h-52 overflow-y-auto">
              {cartPreview.lines.length === 0 ? (
                <div className="py-6 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
                  <ShoppingCart className="w-5 h-5 mx-auto text-slate-400 mb-1.5" />
                  Chọn khóa học, học liệu, máy tính hoặc gói SaaS bên trái để lập hóa đơn.
                </div>
              ) : (
                cartPreview.lines.map(({ prod, quantity, unitPrice, lineSub }) => (
                  <div
                    key={prod.id}
                    className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-[#0F2D52] truncate">{prod.name}</p>
                      <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {unitPrice.toLocaleString('vi-VN')}đ × {quantity} · VAT {prod.vatRatePercent}%
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updateCartQty(prod.id, -1)}
                        className="w-6 h-6 rounded border border-slate-300 bg-white font-bold text-[#0F2D52] cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-6 text-center font-mono tabular-nums font-semibold">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(prod.id, 1)}
                        className="w-6 h-6 rounded border border-slate-300 bg-white font-bold text-[#0F2D52] cursor-pointer"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        onClick={() => updateCartQty(prod.id, -quantity)}
                        className="ml-1 text-slate-400 hover:text-red-600 cursor-pointer"
                        title="Xóa dòng"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="font-mono font-bold text-[#0F2D52] tabular-nums w-24 text-right shrink-0">
                      {lineSub.toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                ))
              )}
            </div>

            {/* Customer Info */}
            <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-200">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Khách hàng / Phụ huynh *
                </label>
                <input
                  type="text"
                  value={activeTab.buyerName}
                  onChange={(e) => updateActiveTab({ buyerName: e.target.value })}
                  placeholder="VD: Chị Nguyễn Mai Hương"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Số điện thoại (Zalo) *
                </label>
                <input
                  type="tel"
                  value={activeTab.buyerPhone}
                  onChange={(e) => updateActiveTab({ buyerPhone: e.target.value })}
                  placeholder="090xxxxxxx"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Vai trò khách hàng
                </label>
                <select
                  value={activeTab.buyerRole}
                  onChange={(e) =>
                    updateActiveTab({ buyerRole: e.target.value as PosDraftTab['buyerRole'] })
                  }
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs bg-white"
                >
                  <option value="parent">Phụ huynh</option>
                  <option value="student">Học sinh</option>
                  <option value="teacher">Giáo viên</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Tên học sinh (nếu mua khóa học)
                </label>
                <input
                  type="text"
                  value={activeTab.studentNameForCourse}
                  onChange={(e) => updateActiveTab({ studentNameForCourse: e.target.value })}
                  placeholder="VD: Trần Minh Khang - Lớp 9"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Mã Khuyến mãi / Flash Sale
                </label>
                <select
                  value={activeTab.campaignCode}
                  onChange={(e) => updateActiveTab({ campaignCode: e.target.value })}
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs bg-white font-mono"
                >
                  <option value="">Không dùng mã</option>
                  {campaigns
                    .filter((c) => c.active)
                    .map((c) => (
                      <option key={c.id} value={c.code}>
                        {c.code} (-{c.discountPercent}%)
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Mã Affiliate Giới thiệu
                </label>
                <input
                  type="text"
                  value={activeTab.affiliateCode}
                  onChange={(e) => updateActiveTab({ affiliateCode: e.target.value.toUpperCase() })}
                  placeholder="VD: AFF-THAYKHOI"
                  className="w-full h-9 px-2.5 rounded-lg border border-slate-300 text-xs font-mono"
                />
              </div>
            </div>

            {/* 5 Vietnam Payment Methods + Installment */}
            <div className="space-y-2.5 pt-2 border-t border-slate-200">
              <label className="block text-[11px] font-semibold text-slate-600">
                Phương thức thanh toán Việt Nam
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {(['vietqr', 'vnpay', 'momo', 'zalopay', 'cash_cod'] as VnPaymentMethod[]).map(
                  (m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => updateActiveTab({ paymentMethod: m })}
                      className={`px-2.5 py-2 rounded-lg border text-[11px] font-semibold text-left cursor-pointer transition-colors ${
                        activeTab.paymentMethod === m
                          ? 'border-[#0F2D52] bg-[#0F2D52] text-white'
                          : 'border-slate-200 bg-white text-[#0F2D52] hover:bg-slate-50'
                      }`}
                    >
                      {m === 'vietqr'
                        ? 'VietQR 24/7'
                        : m === 'vnpay'
                        ? 'VNPay-QR'
                        : m === 'momo'
                        ? 'Ví MoMo'
                        : m === 'zalopay'
                        ? 'ZaloPay'
                        : 'Tiền mặt / COD'}
                    </button>
                  )
                )}
              </div>

              {cartPreview.hasCourse && (
                <div className="flex items-center justify-between gap-2 text-xs bg-[#F8FAFC] p-2.5 rounded-lg border border-slate-200">
                  <span className="font-semibold text-[#0F2D52]">Lịch đóng học phí:</span>
                  <select
                    value={activeTab.installmentPlan}
                    onChange={(e) =>
                      updateActiveTab({
                        installmentPlan: e.target.value as PosDraftTab['installmentPlan'],
                      })
                    }
                    className="h-8 px-2 rounded border border-slate-300 bg-white text-xs font-semibold"
                  >
                    <option value="full">Đóng đủ 100%</option>
                    <option value="installment_2">Chia 2 đợt (Thu trước 50%)</option>
                    <option value="installment_3">Chia 3 đợt (Thu trước 40%)</option>
                  </select>
                </div>
              )}

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeTab.markPaidImmediately}
                  onChange={(e) => updateActiveTab({ markPaidImmediately: e.target.checked })}
                  className="rounded border-slate-300"
                />
                <span>Khách đã thanh toán ngay (tự hạch toán Phiếu Thu vào Sổ Quỹ)</span>
              </label>

              {activeTab.paymentMethod === 'vietqr' && cartPreview.grandTotal > 0 && (
                <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center gap-3 text-xs">
                  <div className="w-14 h-14 rounded-lg bg-white border border-slate-300 flex items-center justify-center shrink-0">
                    <QrCode className="w-9 h-9 text-[#0F2D52]" />
                  </div>
                  <div className="min-w-0 text-[11px] leading-relaxed">
                    <p className="font-bold text-[#0F2D52]">
                      VietQR Napas · {taxConfig.bankName}
                    </p>
                    <p className="font-mono text-slate-700">
                      STK: <strong>{taxConfig.bankAccountNo}</strong>
                    </p>
                    <p className="text-slate-600 truncate">Chủ TK: {taxConfig.bankAccountName}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Totals Summary */}
            <div className="pt-3 border-t border-slate-200 space-y-1.5 text-xs font-mono tabular-nums">
              <div className="flex justify-between text-slate-600">
                <span>Tạm tính ({cartPreview.lines.length} mục)</span>
                <span>{cartPreview.subtotal.toLocaleString('vi-VN')}đ</span>
              </div>
              {cartPreview.discountVnd > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Giảm giá ({cartPreview.discountPct}%)</span>
                  <span>-{cartPreview.discountVnd.toLocaleString('vi-VN')}đ</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Thuế GTGT (VAT tự tách từng nhóm)</span>
                <span>{cartPreview.vatVnd.toLocaleString('vi-VN')}đ</span>
              </div>
              <div className="flex justify-between text-sm font-bold text-[#0F2D52] pt-1.5 border-t border-slate-200">
                <span>Tổng thanh toán</span>
                <span className="text-[#C8102E]">
                  {cartPreview.grandTotal.toLocaleString('vi-VN')}đ
                </span>
              </div>
              {cartPreview.debtVnd > 0 && (
                <div className="flex justify-between text-amber-700 text-[11px]">
                  <span>Thu ngay: {cartPreview.payNow.toLocaleString('vi-VN')}đ</span>
                  <span>Ghi công nợ: {cartPreview.debtVnd.toLocaleString('vi-VN')}đ</span>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={submittingOrder}
              onClick={() => void handleCheckoutPos()}
              className="w-full h-11 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <CreditCard className="w-4 h-4" />
              <span>
                {submittingOrder
                  ? 'Đang xử lý hóa đơn...'
                  : 'Thanh Toán & Xuất Hóa Đơn POS'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* VIEW 2: ORDERS & TUITION ENROLLMENT TABLE */}
      {subView === 'orders' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Tìm mã đơn, tên phụ huynh/học sinh/giáo viên, SĐT..."
                className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-300 text-xs"
              />
            </div>
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'pending_verify', label: 'Chờ đối soát' },
                  { id: 'partial_debt', label: 'Còn công nợ' },
                  { id: 'paid', label: 'Đã thu đủ' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setOrderStatusFilter(f.id)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer ${
                    orderStatusFilter === f.id
                      ? 'bg-white text-[#0F2D52] shadow-sm'
                      : 'text-slate-600'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2.5 pr-3 font-semibold">Mã đơn / HĐĐT</th>
                  <th className="py-2.5 pr-3 font-semibold">Khách hàng & Mặt hàng</th>
                  <th className="py-2.5 pr-3 font-semibold">Cổng TT VN</th>
                  <th className="py-2.5 pr-3 font-semibold text-right">Tổng đơn</th>
                  <th className="py-2.5 pr-3 font-semibold text-right">Đã thu / Nợ</th>
                  <th className="py-2.5 pr-3 font-semibold">Trạng thái</th>
                  <th className="py-2.5 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredOrders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3 align-top font-mono">
                      <p className="font-bold text-[#0F2D52]">{ord.orderCode}</p>
                      <p className="text-[10px] text-slate-500">{ord.einvoiceCode}</p>
                      <p className="text-[10px] text-slate-400">{ord.createdAt.slice(0, 10)}</p>
                    </td>
                    <td className="py-3 pr-3 align-top max-w-xs">
                      <p className="font-semibold text-[#0F2D52]">
                        {ord.buyerName} · <span className="font-mono font-normal text-slate-600">{ord.buyerPhone}</span>
                      </p>
                      {ord.studentNameForCourse && (
                        <p className="text-[11px] text-slate-600">Học sinh: {ord.studentNameForCourse}</p>
                      )}
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">
                        {ord.items.map((i) => `${i.sku} (×${i.quantity})`).join(', ')}
                      </p>
                      {ord.affiliateCode && (
                        <p className="text-[10px] font-mono text-indigo-700 mt-0.5">
                          Affiliate: {ord.affiliateCode} (HH {ord.affiliateCommissionVnd.toLocaleString('vi-VN')}đ)
                        </p>
                      )}
                    </td>
                    <td className="py-3 pr-3 align-top text-[11px]">
                      <p className="font-semibold text-[#0F2D52]">
                        {VN_PAYMENT_LABELS[ord.paymentMethod]}
                      </p>
                      <p className="font-mono text-slate-500">{ord.paymentRefCode}</p>
                    </td>
                    <td className="py-3 pr-3 align-top text-right font-mono tabular-nums font-bold text-[#0F2D52]">
                      {ord.grandTotalVnd.toLocaleString('vi-VN')}đ
                      <div className="text-[10px] font-normal text-slate-500">
                        VAT: {ord.vatTotalVnd.toLocaleString('vi-VN')}đ
                      </div>
                    </td>
                    <td className="py-3 pr-3 align-top text-right font-mono tabular-nums">
                      <div className="text-emerald-700 font-semibold">
                        {ord.paidAmountVnd.toLocaleString('vi-VN')}đ
                      </div>
                      {ord.debtAmountVnd > 0 && (
                        <div className="text-[11px] text-amber-700 font-semibold">
                          Nợ: {ord.debtAmountVnd.toLocaleString('vi-VN')}đ
                        </div>
                      )}
                    </td>
                    <td className="py-3 pr-3 align-top text-[11px]">
                      <span
                        className={`font-semibold ${
                          ord.paymentStatus === 'paid'
                            ? 'text-emerald-700'
                            : ord.paymentStatus === 'partial_debt'
                            ? 'text-amber-700'
                            : ord.paymentStatus === 'refunded'
                            ? 'text-red-700'
                            : 'text-[#C8102E]'
                        }`}
                      >
                        {ord.paymentStatus === 'paid'
                          ? 'Đã thu đủ'
                          : ord.paymentStatus === 'partial_debt'
                          ? 'Đóng đợt · Còn nợ'
                          : ord.paymentStatus === 'refunded'
                          ? 'Đã hoàn hủy'
                          : 'Chờ đối soát tiền'}
                      </span>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        {ord.fulfillmentStatus === 'enrolled_active'
                          ? 'Đã kích hoạt lớp'
                          : ord.fulfillmentStatus === 'completed'
                          ? 'Hoàn tất bàn giao'
                          : ord.fulfillmentStatus === 'shipping'
                          ? 'Đang giao vận'
                          : ord.fulfillmentStatus === 'cancelled'
                          ? 'Đã hủy'
                          : 'Chờ xử lý'}
                      </div>
                    </td>
                    <td className="py-3 align-top text-right space-x-1.5 whitespace-nowrap">
                      {ord.paymentStatus === 'pending_verify' && (
                        <button
                          type="button"
                          disabled={busyOrderId === ord.id}
                          onClick={() => void handleOrderAction(ord.id, { action: 'verify_paid' })}
                          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          Xác nhận tiền về
                        </button>
                      )}
                      {ord.paymentStatus === 'partial_debt' && ord.debtAmountVnd > 0 && (
                        <button
                          type="button"
                          disabled={busyOrderId === ord.id}
                          onClick={() => void handleOrderAction(ord.id, { action: 'collect_debt' })}
                          className="px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Wallet className="w-3 h-3" />
                          <span>Thu nốt nợ</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReceiptOrder(ord)}
                        className="px-2 py-1 rounded border border-slate-300 hover:border-[#0F2D52] text-[#0F2D52] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3 h-3" />
                        <span>In</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* VIEW 3: UNIFIED CATALOG & INVENTORY */}
      {subView === 'catalog' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Package className="w-4 h-4 text-[#0F2D52]" />
              <span>Quản trị đồng bộ giá bán, giá vốn, thuế suất VAT & tồn kho cho cả 4 nhóm sản phẩm.</span>
            </div>
            <button
              type="button"
              onClick={() => setNewSkuOpen((v) => !v)}
              className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm Khóa học / Sản phẩm mới</span>
            </button>
          </div>

          {newSkuOpen && (
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <input
                type="text"
                value={newSkuForm.sku}
                onChange={(e) => setNewSkuForm({ ...newSkuForm, sku: e.target.value.toUpperCase() })}
                placeholder="Mã SKU (VD: KH-ZPD-10)"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
              />
              <input
                type="text"
                value={newSkuForm.name}
                onChange={(e) => setNewSkuForm({ ...newSkuForm, name: e.target.value })}
                placeholder="Tên khóa học / học liệu / máy tính *"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white sm:col-span-2"
              />
              <select
                value={newSkuForm.category}
                onChange={(e) =>
                  setNewSkuForm({ ...newSkuForm, category: e.target.value as ErpProductCategory })
                }
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              >
                <option value="course">Khóa học Toán ZPD (VAT 0%)</option>
                <option value="material">Học liệu & Đề thi (VAT 8%)</option>
                <option value="calculator">Máy tính GD&ĐT (VAT 8%)</option>
                <option value="teacher_saas">Gói SaaS Giáo viên (VAT 0%)</option>
              </select>
              <input
                type="number"
                value={newSkuForm.retailPriceVnd}
                onChange={(e) => setNewSkuForm({ ...newSkuForm, retailPriceVnd: e.target.value })}
                placeholder="Giá bán (VNĐ)"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
              />
              <input
                type="number"
                value={newSkuForm.wholesaleCostVnd}
                onChange={(e) => setNewSkuForm({ ...newSkuForm, wholesaleCostVnd: e.target.value })}
                placeholder="Giá vốn / API (VNĐ)"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
              />
              <div className="sm:col-span-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewSkuOpen(false)}
                  className="h-9 px-3 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={savingSku}
                  onClick={() => void handleCreateProduct()}
                  className="h-9 px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white font-semibold cursor-pointer"
                >
                  {savingSku ? 'Đang lưu...' : 'Lưu vào Kho POS'}
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 pr-3 font-semibold">SKU & Nhóm</th>
                  <th className="py-2 pr-3 font-semibold">Tên sản phẩm / Khóa học</th>
                  <th className="py-2 pr-3 font-semibold text-right">Giá niêm yết</th>
                  <th className="py-2 pr-3 font-semibold text-right">Giá vốn</th>
                  <th className="py-2 pr-3 font-semibold text-right">VAT</th>
                  <th className="py-2 pr-3 font-semibold text-right">Tồn / Suất</th>
                  <th className="py-2 font-semibold text-right">Flash Sale</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {catalog.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-mono">
                      <p className="font-bold text-[#0F2D52]">{p.sku}</p>
                      <p className="text-[10px] text-slate-500">{ERP_CATEGORY_LABELS[p.category]}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <p className="font-semibold text-[#0F2D52]">{p.name}</p>
                      <p className="text-[11px] text-slate-500">{p.gradeOrScope}</p>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-semibold text-[#0F2D52]">
                      {p.retailPriceVnd.toLocaleString('vi-VN')}đ
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-600">
                      {p.wholesaleCostVnd.toLocaleString('vi-VN')}đ
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                      {p.vatRatePercent}%
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-semibold">
                      {p.isDigital ? `${p.stockQty} suất` : `${p.stockQty} chiếc`}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => void handleToggleFlashSale(p)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                          p.flashSaleActive
                            ? 'bg-[#C8102E] text-white'
                            : 'border border-slate-300 text-slate-600 hover:border-[#0F2D52]'
                        }`}
                      >
                        {p.flashSaleActive
                          ? `Đang Sale (${(p.flashSalePriceVnd || p.retailPriceVnd).toLocaleString('vi-VN')}đ)`
                          : 'Bật Flash Sale'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Printable A5 Invoice / Receipt Modal */}
      {receiptOrder && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <p className="font-mono text-[11px] text-slate-500">
                  {taxConfig.companyName} · MST {taxConfig.taxCode}
                </p>
                <h3 className="font-display text-lg font-bold text-[#0F2D52] flex items-center gap-2 mt-0.5">
                  <FileText className="w-4 h-4 text-[#C8102E]" />
                  <span>Hóa Đơn Bán Hàng / Phiếu Thu POS</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="h-9 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Đóng</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-[#F8FAFC] p-3 rounded-lg border border-slate-200">
              <div>
                <span className="text-slate-500">Mã đơn:</span>{' '}
                <strong className="font-mono">{receiptOrder.orderCode}</strong>
              </div>
              <div>
                <span className="text-slate-500">Ký hiệu HĐĐT:</span>{' '}
                <strong className="font-mono">{receiptOrder.einvoiceCode}</strong>
              </div>
              <div>
                <span className="text-slate-500">Khách hàng:</span>{' '}
                <strong>{receiptOrder.buyerName}</strong>
              </div>
              <div>
                <span className="text-slate-500">Điện thoại:</span>{' '}
                <strong className="font-mono">{receiptOrder.buyerPhone}</strong>
              </div>
              <div className="col-span-2">
                <span className="text-slate-500">Thanh toán:</span>{' '}
                <strong>{VN_PAYMENT_LABELS[receiptOrder.paymentMethod]}</strong> · Mã CK:{' '}
                <span className="font-mono">{receiptOrder.paymentRefCode}</span>
              </div>
            </div>

            <div className="divide-y divide-slate-100 text-xs">
              {receiptOrder.items.map((it) => (
                <div key={it.productId} className="py-2 flex justify-between gap-3">
                  <div>
                    <p className="font-semibold text-[#0F2D52]">{it.name}</p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {it.quantity} × {it.unitSoldPriceVnd.toLocaleString('vi-VN')}đ (VAT {it.vatRatePercent}%)
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-[#0F2D52] shrink-0">
                    {it.lineSubtotalVnd.toLocaleString('vi-VN')}đ
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-1 text-xs font-mono tabular-nums">
              <div className="flex justify-between">
                <span>Tiền hàng trước thuế</span>
                <span>{(receiptOrder.subtotalVnd - receiptOrder.discountVnd).toLocaleString('vi-VN')}đ</span>
              </div>
              <div className="flex justify-between">
                <span>Thuế GTGT (VAT)</span>
                <span>{receiptOrder.vatTotalVnd.toLocaleString('vi-VN')}đ</span>
              </div>
              <div className="flex justify-between font-bold text-sm text-[#0F2D52] pt-1">
                <span>Tổng cộng thanh toán</span>
                <span className="text-[#C8102E]">{receiptOrder.grandTotalVnd.toLocaleString('vi-VN')}đ</span>
              </div>
              <div className="flex justify-between text-emerald-700">
                <span>Đã thu</span>
                <span>{receiptOrder.paidAmountVnd.toLocaleString('vi-VN')}đ</span>
              </div>
              {receiptOrder.debtAmountVnd > 0 && (
                <div className="flex justify-between text-amber-700 font-semibold">
                  <span>Còn nợ học phí</span>
                  <span>{receiptOrder.debtAmountVnd.toLocaleString('vi-VN')}đ</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>In Hóa Đơn A5</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
