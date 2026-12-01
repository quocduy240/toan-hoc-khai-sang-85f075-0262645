import { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Bot,
  Calculator,
  CheckCircle2,
  CreditCard,
  FileText,
  QrCode,
  ShoppingBag,
  ShoppingCart,
  Trash2,
  X,
  AlertTriangle,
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

const CALCULATOR_IMAGE_MAP: Record<NonNullable<ErpProductItem['imageKey']>, string> = {
  casio580: '/src/assets/images/calc_casio_580vnx_1795765537178.jpg',
  casio880: '/src/assets/images/calc_casio_880btg_1795765537815.jpg',
  vinacal680: '/src/assets/images/calc_vinacal_680ex_1795765538291.jpg',
  flexio799: '/src/assets/images/calc_flexio_fx799vn_1795765539336.jpg',
};

interface UnifiedStorefrontModalProps {
  open: boolean;
  onClose: () => void;
  initialCategory?: 'all' | ErpProductCategory;
  initialCampaignCode?: string;
  initialAffiliateCode?: string;
  defaultBuyerName?: string;
  defaultBuyerEmail?: string;
}

export function UnifiedStorefrontModal({
  open,
  onClose,
  initialCategory = 'all',
  initialCampaignCode = '',
  initialAffiliateCode = '',
  defaultBuyerName = '',
  defaultBuyerEmail = '',
}: UnifiedStorefrontModalProps) {
  const [catalog, setCatalog] = useState<ErpProductItem[]>([]);
  const [campaigns, setCampaigns] = useState<ErpMarketingCampaign[]>([]);
  const [taxConfig, setTaxConfig] = useState<ErpTaxConfig | null>(null);
  const [loading, setLoading] = useState(false);

  const [category, setCategory] = useState<'all' | ErpProductCategory>(initialCategory);
  const [cart, setCart] = useState<Array<{ productId: string; quantity: number }>>([]);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Checkout state
  const [buyerName, setBuyerName] = useState(defaultBuyerName);
  const [buyerRole, setBuyerRole] = useState<'parent' | 'student' | 'teacher'>('parent');
  const [buyerPhone, setBuyerPhone] = useState('');
  const [buyerEmail, setBuyerEmail] = useState(defaultBuyerEmail);
  const [studentNameForCourse, setStudentNameForCourse] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [campaignCode, setCampaignCode] = useState(initialCampaignCode);
  const [affiliateCode, setAffiliateCode] = useState(initialAffiliateCode);
  const [paymentMethod, setPaymentMethod] = useState<VnPaymentMethod>('vietqr');
  const [installmentPlan, setInstallmentPlan] = useState<'full' | 'installment_2' | 'installment_3'>('full');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<ErpPosOrder | null>(null);

  useEffect(() => {
    if (!open) return;
    setCategory(initialCategory);
    if (initialCampaignCode) setCampaignCode(initialCampaignCode);
    if (initialAffiliateCode) setAffiliateCode(initialAffiliateCode);
    setLoading(true);
    fetch('/api/erp/bootstrap')
      .then((r) => (r.ok ? r.json() : null))
      .then((raw) => {
        const data = raw && typeof raw === 'object' && 'data' in raw && raw.data && typeof raw.data === 'object'
          ? raw.data
          : raw;
        if (data) {
          setCatalog(Array.isArray(data.catalog) ? data.catalog : []);
          setCampaigns(Array.isArray(data.campaigns) ? data.campaigns : []);
          setTaxConfig(data.taxConfig || null);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [open, initialCategory, initialCampaignCode, initialAffiliateCode]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredProducts = useMemo(
    () =>
      catalog.filter((p) => p.active && (category === 'all' ? true : p.category === category)),
    [catalog, category]
  );

  const cartSummary = useMemo(() => {
    let subtotal = 0;
    let hasCourse = false;
    let hasPhysical = false;
    let physQty = 0;

    const lines = cart
      .map((item) => {
        const prod = catalog.find((p) => p.id === item.productId);
        if (!prod) return null;
        if (prod.category === 'course') hasCourse = true;
        if (!prod.isDigital) {
          hasPhysical = true;
          physQty += item.quantity;
        }
        const unitPrice =
          prod.flashSaleActive && prod.flashSalePriceVnd ? prod.flashSalePriceVnd : prod.retailPriceVnd;
        const lineSub = unitPrice * item.quantity;
        subtotal += lineSub;
        return { prod, quantity: item.quantity, unitPrice, lineSub };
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
        c.code.toUpperCase() === campaignCode.trim().toUpperCase() &&
        subtotal >= c.minOrderVnd
    );
    const discountPct = camp ? camp.discountPercent : 0;
    const discountVnd = Math.round((subtotal * discountPct) / 100);
    const ratio = subtotal > 0 ? Math.max(0, 1 - discountVnd / subtotal) : 1;
    const vatVnd = lines.reduce(
      (acc, l) => acc + Math.round((Math.round(l.lineSub * ratio) * l.prod.vatRatePercent) / 100),
      0
    );
    const netBeforeShip = Math.max(0, subtotal - discountVnd);
    const shippingFee = !hasPhysical || physQty >= 2 || netBeforeShip >= 1200000 ? 0 : 30000;
    const grandTotal = netBeforeShip + vatVnd + shippingFee;
    return {
      lines,
      hasCourse,
      hasPhysical,
      subtotal,
      discountPct,
      discountVnd,
      vatVnd,
      shippingFee,
      grandTotal,
    };
  }, [cart, catalog, campaigns, campaignCode]);

  function addToCart(productId: string) {
    setConfirmedOrder(null);
    setCart((prev) => {
      const ex = prev.find((i) => i.productId === productId);
      if (ex) {
        return prev.map((i) =>
          i.productId === productId ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i
        );
      }
      return [...prev, { productId, quantity: 1 }];
    });
  }

  function updateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.productId === productId ? { ...i, quantity: i.quantity + delta } : i))
        .filter((i) => i.quantity > 0)
    );
  }

  async function handleSubmitOrder() {
    setErrorMsg(null);
    if (cart.length === 0) {
      setErrorMsg('Giỏ hàng của bạn đang trống.');
      return;
    }
    if (!buyerName.trim() || buyerPhone.replace(/[^0-9]/g, '').length < 9) {
      setErrorMsg('Vui lòng nhập đầy đủ Họ tên và Số điện thoại để nhận xác nhận.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/erp/pos/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: affiliateCode.trim() ? 'affiliate_link' : 'online_store',
          buyerName,
          buyerRole,
          buyerPhone,
          buyerEmail,
          studentNameForCourse,
          shippingAddress:
            shippingAddress.trim() ||
            (cartSummary.hasPhysical
              ? 'Nhận tại Trung tâm Toán Học Khai Sáng'
              : 'Kích hoạt tài khoản học tập Online'),
          items: cart,
          campaignCode,
          affiliateCode,
          paymentMethod,
          installmentPlan,
          markPaidImmediately: false,
          createdBy: 'Cửa hàng Hợp nhất TKS',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Không thể gửi đơn hàng.');
        return;
      }
      setConfirmedOrder(data.order as ErpPosOrder);
      setCart([]);
    } catch {
      setErrorMsg('Lỗi kết nối máy chủ. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/65 flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#F8FAFC] w-full max-w-6xl max-h-[92vh] rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#0F2D52] text-white px-5 py-4 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <ShoppingBag className="w-5 h-5 text-white shrink-0" />
            <div className="min-w-0">
              <h2 className="font-display text-base sm:text-lg font-bold truncate">
                Cửa Hàng Hợp Nhất · Khóa Học · Học Liệu · Máy Tính GD&ĐT & Gói Giáo Viên
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                Thanh toán VietQR 24/7 · VNPay · MoMo · ZaloPay · COD · Hỗ trợ chia đợt học phí & mã ưu đãi Flash Sale
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Đóng</span>
          </button>
        </div>

        {/* Category Filter Bar */}
        <div className="bg-white border-b border-slate-200 px-5 py-3 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
            {(
              [
                { id: 'all', label: 'Tất cả sản phẩm' },
                { id: 'course', label: 'Khóa học Toán ZPD' },
                { id: 'material', label: 'Học liệu & Đề thi' },
                { id: 'calculator', label: 'Máy tính GD&ĐT' },
                { id: 'teacher_saas', label: 'Gói SaaS Giáo viên' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  category === t.id
                    ? 'bg-[#0F2D52] text-white'
                    : 'text-slate-700 hover:text-[#0F2D52]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="text-xs font-mono text-slate-600 tabular-nums">
            Giỏ hàng: <strong className="text-[#C8102E]">{cart.reduce((a, b) => a + b.quantity, 0)}</strong> mục
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Product Grid (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            {loading ? (
              <div className="p-10 text-center text-xs text-slate-500">
                Đang tải danh mục khóa học và sản phẩm...
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredProducts.map((prod) => {
                  const effPrice =
                    prod.flashSaleActive && prod.flashSalePriceVnd
                      ? prod.flashSalePriceVnd
                      : prod.retailPriceVnd;
                  const imgUrl = prod.imageKey ? CALCULATOR_IMAGE_MAP[prod.imageKey] : null;
                  const imgBroken = Boolean(failedImages[prod.id]);
                  const qtyInCart = cart.find((c) => c.productId === prod.id)?.quantity || 0;

                  return (
                    <div
                      key={prod.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between hover:border-[#0F2D52] transition-colors"
                    >
                      {imgUrl && !imgBroken ? (
                        <div className="h-40 bg-slate-100 overflow-hidden border-b border-slate-100">
                          <img
                            src={imgUrl}
                            alt={prod.name}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => ({ ...prev, [prod.id]: true }))
                            }
                            className="w-full h-full object-cover"
                          />
                        </div>
                      ) : (
                        <div className="h-24 bg-[#0F2D52] text-white px-4 py-3 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
                            <span>{prod.sku}</span>
                            <span>{prod.gradeOrScope}</span>
                          </div>
                          <div className="flex items-center gap-2 text-xs font-semibold">
                            {prod.category === 'course' ? (
                              <BookOpen className="w-4 h-4 text-amber-300" />
                            ) : prod.category === 'teacher_saas' ? (
                              <Bot className="w-4 h-4 text-emerald-300" />
                            ) : prod.category === 'calculator' ? (
                              <Calculator className="w-4 h-4 text-sky-300" />
                            ) : (
                              <FileText className="w-4 h-4 text-amber-300" />
                            )}
                            <span>{ERP_CATEGORY_LABELS[prod.category]}</span>
                          </div>
                        </div>
                      )}

                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-mono text-slate-500">
                            {prod.unitLabel} · {prod.vatRatePercent === 0 ? 'Miễn thuế GTGT' : `VAT ${prod.vatRatePercent}%`}
                            {prod.flashSaleActive ? ' · Flash Sale' : ''}
                          </p>
                          <h3 className="text-sm font-bold text-[#0F2D52] mt-1 leading-snug">
                            {prod.name}
                          </h3>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">
                            {prod.shortDesc}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          <div className="font-mono tabular-nums">
                            <p className="text-base font-bold text-[#C8102E]">
                              {effPrice.toLocaleString('vi-VN')}đ
                            </p>
                            {prod.flashSaleActive && prod.flashSalePriceVnd && (
                              <p className="text-[11px] text-slate-400 line-through">
                                {prod.retailPriceVnd.toLocaleString('vi-VN')}đ
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => addToCart(prod.id)}
                            className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                          >
                            {qtyInCart > 0 ? `Đã chọn (${qtyInCart}) +` : 'Chọn mua'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right: Contiguous Cart & Vietnam Checkout Drawer (4 cols) */}
          <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-4 space-y-4 lg:sticky lg:top-0">
            {confirmedOrder ? (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 text-emerald-800 font-bold text-sm">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>Đặt hàng thành công · {confirmedOrder.orderCode}</span>
                  </div>
                  <p className="text-xs text-emerald-900 leading-relaxed">
                    Đơn của <strong>{confirmedOrder.buyerName}</strong> đã gửi trực tiếp về Quầy POS & Kế toán Backend Toán Học Khai Sáng.
                  </p>
                  <div className="font-mono text-xs tabular-nums pt-2 border-t border-emerald-200 space-y-1">
                    <p>
                      Tổng thanh toán: <strong>{confirmedOrder.grandTotalVnd.toLocaleString('vi-VN')}đ</strong>
                    </p>
                    <p>
                      Phương thức: <strong>{VN_PAYMENT_LABELS[confirmedOrder.paymentMethod]}</strong>
                    </p>
                    <p>
                      Nội dung chuyển khoản: <strong className="text-[#C8102E]">{confirmedOrder.paymentRefCode}</strong>
                    </p>
                  </div>
                </div>

                {taxConfig && confirmedOrder.paymentMethod === 'vietqr' && (
                  <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200 text-xs space-y-1.5">
                    <div className="flex items-center gap-2 font-bold text-[#0F2D52]">
                      <QrCode className="w-4 h-4 text-[#C8102E]" />
                      <span>Thông tin Chuyển khoản VietQR 24/7</span>
                    </div>
                    <p>Ngân hàng: <strong>{taxConfig.bankName}</strong></p>
                    <p className="font-mono">Số tài khoản: <strong>{taxConfig.bankAccountNo}</strong></p>
                    <p>Chủ TK: <strong>{taxConfig.bankAccountName}</strong></p>
                    <p className="font-mono">Nội dung: <strong className="text-[#C8102E]">{confirmedOrder.paymentRefCode}</strong></p>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setConfirmedOrder(null)}
                  className="w-full h-10 rounded-lg bg-[#0F2D52] text-white text-xs font-semibold cursor-pointer"
                >
                  Tiếp tục mua thêm
                </button>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
                  <h3 className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
                    <ShoppingCart className="w-4 h-4 text-[#C8102E]" />
                    <span>Giỏ Hàng & Thanh Toán</span>
                  </h3>
                  <span className="font-mono text-xs text-slate-500">
                    {cartSummary.lines.length} loại
                  </span>
                </div>

                {cartSummary.lines.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                    Chọn khóa học, bộ đề, máy tính hoặc gói SaaS Giáo viên bên trái để đặt mua.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {cartSummary.lines.map(({ prod, quantity, unitPrice, lineSub }) => (
                      <div
                        key={prod.id}
                        className="p-2 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-[#0F2D52] truncate">{prod.name}</p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {unitPrice.toLocaleString('vi-VN')}đ × {quantity}
                          </p>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => updateQty(prod.id, -1)}
                            className="w-6 h-6 rounded border border-slate-300 bg-white font-bold cursor-pointer"
                          >
                            -
                          </button>
                          <button
                            type="button"
                            onClick={() => updateQty(prod.id, 1)}
                            className="w-6 h-6 rounded border border-slate-300 bg-white font-bold cursor-pointer"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            onClick={() => updateQty(prod.id, -quantity)}
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <span className="font-mono font-bold text-[#0F2D52] tabular-nums">
                          {lineSub.toLocaleString('vi-VN')}đ
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-2.5 text-xs">
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Họ tên người mua *"
                      className="h-9 px-2.5 rounded-lg border border-slate-300"
                    />
                    <input
                      type="tel"
                      value={buyerPhone}
                      onChange={(e) => setBuyerPhone(e.target.value)}
                      placeholder="Số điện thoại Zalo *"
                      className="h-9 px-2.5 rounded-lg border border-slate-300 font-mono"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={buyerRole}
                      onChange={(e) =>
                        setBuyerRole(e.target.value as 'parent' | 'student' | 'teacher')
                      }
                      className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="parent">Tôi là Phụ huynh</option>
                      <option value="student">Tôi là Học sinh</option>
                      <option value="teacher">Tôi là Giáo viên</option>
                    </select>
                    <input
                      type="email"
                      value={buyerEmail}
                      onChange={(e) => setBuyerEmail(e.target.value)}
                      placeholder="Email nhận hóa đơn"
                      className="h-9 px-2.5 rounded-lg border border-slate-300"
                    />
                  </div>
                  {cartSummary.hasCourse && (
                    <input
                      type="text"
                      value={studentNameForCourse}
                      onChange={(e) => setStudentNameForCourse(e.target.value)}
                      placeholder="Họ tên & Khối lớp học sinh (khi mua khóa học)"
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                    />
                  )}
                  {cartSummary.hasPhysical && (
                    <input
                      type="text"
                      value={shippingAddress}
                      onChange={(e) => setShippingAddress(e.target.value)}
                      placeholder="Địa chỉ giao tận nhà (hoặc để trống để nhận tại trung tâm)"
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300"
                    />
                  )}

                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={campaignCode}
                      onChange={(e) => setCampaignCode(e.target.value)}
                      className="h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-mono text-[11px]"
                    >
                      <option value="">Chọn mã Flash Sale / Lễ</option>
                      {campaigns
                        .filter((c) => c.active)
                        .map((c) => (
                          <option key={c.id} value={c.code}>
                            {c.code} (-{c.discountPercent}%)
                          </option>
                        ))}
                    </select>
                    <input
                      type="text"
                      value={affiliateCode}
                      onChange={(e) => setAffiliateCode(e.target.value.toUpperCase())}
                      placeholder="Mã giới thiệu (AFF-...)"
                      className="h-9 px-2.5 rounded-lg border border-slate-300 font-mono text-[11px]"
                    />
                  </div>

                  {/* 5 VN Payments */}
                  <div>
                    <p className="font-semibold text-slate-600 mb-1.5">Phương thức thanh toán VN</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {(['vietqr', 'vnpay', 'momo', 'zalopay', 'cash_cod'] as VnPaymentMethod[]).map(
                        (m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setPaymentMethod(m)}
                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold text-left cursor-pointer ${
                              paymentMethod === m
                                ? 'bg-[#0F2D52] border-[#0F2D52] text-white'
                                : 'bg-white border-slate-200 text-[#0F2D52]'
                            }`}
                          >
                            {m === 'vietqr'
                              ? 'VietQR 24/7'
                              : m === 'vnpay'
                              ? 'VNPay-QR / Thẻ'
                              : m === 'momo'
                              ? 'Ví MoMo'
                              : m === 'zalopay'
                              ? 'Ví ZaloPay'
                              : 'Tiền mặt / COD'}
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {cartSummary.hasCourse && (
                    <select
                      value={installmentPlan}
                      onChange={(e) =>
                        setInstallmentPlan(
                          e.target.value as 'full' | 'installment_2' | 'installment_3'
                        )
                      }
                      className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white font-semibold"
                    >
                      <option value="full">Đóng học phí 1 lần (100%)</option>
                      <option value="installment_2">Chia 2 đợt đóng học phí (50% - 50%)</option>
                      <option value="installment_3">Chia 3 đợt đóng học phí (40% - 30% - 30%)</option>
                    </select>
                  )}
                </div>

                {errorMsg && (
                  <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {/* Totals */}
                <div className="border-t border-slate-200 pt-3 space-y-1 text-xs font-mono tabular-nums">
                  <div className="flex justify-between text-slate-600">
                    <span>Tạm tính</span>
                    <span>{cartSummary.subtotal.toLocaleString('vi-VN')}đ</span>
                  </div>
                  {cartSummary.discountVnd > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Giảm mã ({cartSummary.discountPct}%)</span>
                      <span>-{cartSummary.discountVnd.toLocaleString('vi-VN')}đ</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Thuế VAT</span>
                    <span>{cartSummary.vatVnd.toLocaleString('vi-VN')}đ</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Phí vận chuyển</span>
                    <span>
                      {cartSummary.shippingFee === 0
                        ? 'Miễn phí'
                        : `${cartSummary.shippingFee.toLocaleString('vi-VN')}đ`}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm font-bold text-[#0F2D52] pt-1.5 border-t border-slate-200">
                    <span>Tổng thanh toán</span>
                    <span className="text-[#C8102E]">
                      {cartSummary.grandTotal.toLocaleString('vi-VN')}đ
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submitting || cartSummary.lines.length === 0}
                  onClick={() => void handleSubmitOrder()}
                  className="w-full h-11 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CreditCard className="w-4 h-4" />
                  <span>{submitting ? 'Đang gửi đơn hàng...' : 'Xác Nhận Đặt Mua Ngay'}</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
