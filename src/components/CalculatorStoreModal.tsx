import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Gift,
  Link2,
  Loader2,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Truck,
  X,
} from 'lucide-react';
import type {
  AffiliatePartnerRecord,
  CalculatorOrderRecord,
  CalculatorStoreSku,
  DiscountVoucherRule,
} from '../types/examStudioAndCommerce';

const SKU_IMAGE_MAP: Record<string, string> = {
  'sku-casio-580vnx': '/src/assets/images/calc_casio_580vnx_1795765537178.jpg',
  'sku-casio-880btg': '/src/assets/images/calc_casio_880btg_1795765537815.jpg',
  'sku-vinacal-680ex': '/src/assets/images/calc_vinacal_680ex_1795765538291.jpg',
  'sku-flexio-fx799vn': '/src/assets/images/calc_flexio_fx799vn_1795765539336.jpg',
};

export interface CalculatorStoreModalProps {
  isOpen: boolean;
  onClose: () => void;
  highlightModelName?: string;
  buyerRole?: 'student' | 'teacher' | 'parent';
  defaultBuyerName?: string;
  defaultBuyerEmail?: string;
  initialAffiliateCode?: string;
}

function formatVnd(amount: number): string {
  return `${Math.round(amount).toLocaleString('vi-VN')}đ`;
}

export const CalculatorStoreModal: React.FC<CalculatorStoreModalProps> = ({
  isOpen,
  onClose,
  highlightModelName,
  buyerRole = 'student',
  defaultBuyerName = '',
  defaultBuyerEmail = '',
  initialAffiliateCode = '',
}) => {
  const [viewTab, setViewTab] = useState<'shop' | 'affiliate'>('shop');
  const [skus, setSkus] = useState<CalculatorStoreSku[]>([]);
  const [vouchers, setVouchers] = useState<DiscountVoucherRule[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  // Checkout state
  const [buyerName, setBuyerName] = useState<string>(defaultBuyerName);
  const [buyerEmail, setBuyerEmail] = useState<string>(defaultBuyerEmail);
  const [buyerPhone, setBuyerPhone] = useState<string>('');
  const [roleChoice, setRoleChoice] = useState<'student' | 'teacher' | 'parent'>(buyerRole);
  const [shippingMethod, setShippingMethod] = useState<'home_delivery' | 'center_pickup'>(
    'home_delivery'
  );
  const [shippingAddress, setShippingAddress] = useState<string>('');
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'bank_transfer_qr'>('cod');
  const [discountCode, setDiscountCode] = useState<string>(
    buyerRole === 'teacher' ? 'GV-TKS10' : 'HS-GIOI12'
  );
  const [affiliateCode, setAffiliateCode] = useState<string>(initialAffiliateCode);
  const [placingOrder, setPlacingOrder] = useState<boolean>(false);
  const [orderError, setOrderError] = useState<string>('');
  const [confirmedOrder, setConfirmedOrder] = useState<CalculatorOrderRecord | null>(null);

  // Affiliate self-registration state
  const [affName, setAffName] = useState<string>(defaultBuyerName || '');
  const [affEmail, setAffEmail] = useState<string>(defaultBuyerEmail || '');
  const [affRole, setAffRole] = useState<'teacher' | 'student'>(
    buyerRole === 'teacher' ? 'teacher' : 'student'
  );
  const [myAffiliate, setMyAffiliate] = useState<AffiliatePartnerRecord | null>(null);
  const [affBusy, setAffBusy] = useState<boolean>(false);
  const [copiedAff, setCopiedAff] = useState<boolean>(false);

  // Detect ?ref=AFF-... in URL automatically
  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref');
    if (refParam && refParam.toUpperCase().startsWith('AFF-')) {
      setAffiliateCode(refParam.toUpperCase());
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    fetch('/api/commerce/store')
      .then((r) => (r.ok ? r.json() : null))
      .then((raw) => {
        if (!active || !raw) return;
        const data = (raw && typeof raw === 'object' && 'data' in raw && raw.data && typeof raw.data === 'object'
          ? raw.data
          : raw) as { skus?: CalculatorStoreSku[]; vouchers?: DiscountVoucherRule[] };
        if (Array.isArray(data.skus)) {
          setSkus(data.skus);
          if (data.skus.length > 0) {
            setCart((prev) => {
              if (Object.keys(prev).length > 0) return prev;
              const match = highlightModelName
                ? data.skus!.find((s) =>
                    s.name.toLowerCase().includes(highlightModelName.toLowerCase().slice(0, 8))
                  )
                : null;
              const initialSku = match || data.skus![0];
              return initialSku ? { [initialSku.id]: 1 } : prev;
            });
          }
        }
        if (Array.isArray(data.vouchers)) {
          setVouchers(data.vouchers);
        }
      })
      .catch(() => {
        if (!active) return;
        setSkus([]);
        setVouchers([]);
      });
    return () => {
      active = false;
    };
  }, [isOpen, highlightModelName]);

  const cartLines = useMemo(() => {
    return Object.entries(cart)
      .filter(([, qty]) => qty > 0)
      .map(([skuId, qty]) => {
        const sku = skus.find((s) => s.id === skuId);
        return sku ? { sku, qty } : null;
      })
      .filter((row): row is { sku: CalculatorStoreSku; qty: number } => Boolean(row));
  }, [cart, skus]);

  const totalQty = useMemo(
    () => cartLines.reduce((acc, row) => acc + row.qty, 0),
    [cartLines]
  );

  const subtotalVnd = useMemo(
    () => cartLines.reduce((acc, row) => acc + row.sku.retailPriceVnd * row.qty, 0),
    [cartLines]
  );

  const appliedVoucher = useMemo(() => {
    const clean = discountCode.trim().toUpperCase();
    return vouchers.find((v) => v.active && v.code.toUpperCase() === clean && totalQty >= v.minQty);
  }, [discountCode, vouchers, totalQty]);

  const discountVnd = appliedVoucher
    ? Math.round((subtotalVnd * appliedVoucher.percentOff) / 100)
    : 0;
  const afterDiscountVnd = Math.max(0, subtotalVnd - discountVnd);
  const shippingFeeVnd =
    totalQty === 0 ||
    shippingMethod === 'center_pickup' ||
    totalQty >= 2 ||
    afterDiscountVnd >= 1200000
      ? 0
      : 30000;
  const totalVnd = afterDiscountVnd + shippingFeeVnd;

  if (!isOpen) return null;

  function updateQty(skuId: string, delta: number) {
    setCart((prev) => {
      const nextQty = Math.max(0, Math.min(30, (prev[skuId] || 0) + delta));
      const copy = { ...prev };
      if (nextQty === 0) delete copy[skuId];
      else copy[skuId] = nextQty;
      return copy;
    });
  }

  async function handleCheckoutSubmit(e: React.FormEvent) {
    e.preventDefault();
    setOrderError('');
    if (cartLines.length === 0) {
      setOrderError('Vui lòng chọn ít nhất 1 máy tính trước khi đặt hàng.');
      return;
    }
    setPlacingOrder(true);
    try {
      const res = await fetch('/api/commerce/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          buyerName,
          buyerRole: roleChoice,
          buyerEmail,
          buyerPhone,
          shippingMethod,
          shippingAddress,
          paymentMethod,
          items: cartLines.map((l) => ({ skuId: l.sku.id, quantity: l.qty })),
          discountCode: appliedVoucher ? appliedVoucher.code : '',
          affiliateCode: affiliateCode.trim().toUpperCase(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Không thể gửi đơn đặt hàng.');
      }
      setConfirmedOrder(data.order);
      setCart({});
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Lỗi đặt hàng. Vui lòng thử lại.');
    } finally {
      setPlacingOrder(false);
    }
  }

  async function handleRegisterAffiliate(e: React.FormEvent) {
    e.preventDefault();
    setAffBusy(true);
    try {
      const res = await fetch('/api/commerce/affiliates/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ownerName: affName,
          ownerEmail: affEmail,
          ownerRole: affRole,
        }),
      });
      const data = await res.json();
      if (res.ok && data.affiliate) {
        setMyAffiliate(data.affiliate);
      }
    } finally {
      setAffBusy(false);
    }
  }

  const shareableAffiliateUrl = myAffiliate
    ? `${typeof window !== 'undefined' ? window.location.origin : 'https://toankhaisang.app'}/?calc_shop=1&ref=${myAffiliate.code}#library`
    : '';

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#0A203B]/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calc-store-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-6xl max-h-[93vh] flex flex-col overflow-hidden">
        {/* TOP HEADER */}
        <div className="bg-[#0F2D52] text-white px-5 py-3.5 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 id="calc-store-title" className="font-display text-base font-bold text-white truncate">
              Cửa Hàng Máy Tính Chuẩn Bộ GD&ĐT · Giao Tận Nhà & Ưu Đãi Thầy – Trò
            </h2>
            <p className="text-xs text-slate-300 mt-0.5 truncate">
              Bảo hành chính hãng · Miễn phí giao từ 2 máy · Đơn báo trực tiếp về Backend Admin xử lý ngay
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <div className="hidden sm:flex items-center gap-1 p-1 bg-white/10 rounded-lg">
              <button
                type="button"
                onClick={() => setViewTab('shop')}
                className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  viewTab === 'shop' ? 'bg-white text-[#0F2D52]' : 'text-slate-200 hover:text-white'
                }`}
              >
                Mua máy ({totalQty})
              </button>
              <button
                type="button"
                onClick={() => setViewTab('affiliate')}
                className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  viewTab === 'affiliate'
                    ? 'bg-white text-[#0F2D52]'
                    : 'text-slate-200 hover:text-white'
                }`}
              >
                Link Affiliate (5%–8%)
              </button>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="h-9 px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <span>Đóng</span>
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile Tab Switcher */}
        <div className="sm:hidden px-4 py-2 bg-[#F8FAFC] border-b border-slate-200 flex gap-2">
          <button
            type="button"
            onClick={() => setViewTab('shop')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold ${
              viewTab === 'shop' ? 'bg-[#0F2D52] text-white' : 'bg-white text-[#0F2D52] border border-slate-200'
            }`}
          >
            Mua máy ({totalQty})
          </button>
          <button
            type="button"
            onClick={() => setViewTab('affiliate')}
            className={`flex-1 py-1.5 rounded-lg text-xs font-bold ${
              viewTab === 'affiliate'
                ? 'bg-[#0F2D52] text-white'
                : 'bg-white text-[#0F2D52] border border-slate-200'
            }`}
          >
            Affiliate Thầy/Trò
          </button>
        </div>

        {/* CONTENT BODY */}
        <div className="flex-1 overflow-y-auto p-5 bg-[#F8FAFC]">
          {viewTab === 'shop' ? (
            confirmedOrder ? (
              /* POST-ORDER CONFIRMATION RECEIPT */
              <div className="max-w-2xl mx-auto bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-8 h-8 text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#0F2D52]">
                      Đơn Hàng #{confirmedOrder.orderCode} Đã Gửi Về Admin Thành Công!
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Bộ phận Giáo vụ & POS Toán Học Khai Sáng đã nhận thông báo đơn hàng và sẽ liên hệ xác nhận giao hàng tận nhà trong vòng 30 phút.
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Người nhận:</span>
                    <strong className="text-[#0F2D52]">
                      {confirmedOrder.buyerName} · {confirmedOrder.buyerPhone}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Giao nhận:</span>
                    <span className="text-slate-800 text-right">{confirmedOrder.shippingAddress}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Thanh toán:</span>
                    <span className="text-slate-800">
                      {confirmedOrder.paymentMethod === 'cod'
                        ? 'Thanh toán khi nhận hàng (COD)'
                        : 'Chuyển khoản ngân hàng (QR)'}
                    </span>
                  </div>
                  {confirmedOrder.discountCode && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Mã ưu đãi ({confirmedOrder.discountCode}):</span>
                      <span className="tabular-nums font-semibold">
                        -{formatVnd(confirmedOrder.discountVnd)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-slate-500">Phí vận chuyển:</span>
                    <span className="tabular-nums">
                      {confirmedOrder.shippingFeeVnd === 0
                        ? 'Miễn phí'
                        : formatVnd(confirmedOrder.shippingFeeVnd)}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-[#C8102E] tabular-nums">
                    <span>Tổng thanh toán:</span>
                    <span>{formatVnd(confirmedOrder.totalVnd)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmedOrder(null)}
                    className="h-10 px-4 rounded-lg border border-slate-300 text-xs font-semibold text-[#0F2D52] cursor-pointer"
                  >
                    Đặt thêm máy khác
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-10 px-5 rounded-lg bg-[#0F2D52] text-white text-xs font-bold cursor-pointer"
                  >
                    Quay lại học tập
                  </button>
                </div>
              </div>
            ) : (
              /* TWO-COLUMN STOREFRONT: CATALOG LEFT (7) + CONTIGUOUS POS CHECKOUT RIGHT (5) */
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* PRODUCT GRID */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#0F2D52]">
                        4 Dòng Máy Tính Được Bộ GD&ĐT Cho Phép Vào Phòng Thi
                      </h3>
                      <p className="text-xs text-slate-500">
                        Giá ưu đãi đặc biệt cho Giáo viên (-10%), Học sinh học tốt (-12%) & Đặt nhóm từ 3 máy (-15%)
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {skus.map((sku) => {
                      const imgSrc = SKU_IMAGE_MAP[sku.id];
                      const qty = cart[sku.id] || 0;
                      const isFailed = failedImages[sku.id];
                      return (
                        <div
                          key={sku.id}
                          className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between transition-transform hover:-translate-y-0.5"
                        >
                          <div>
                            <div className="aspect-[4/3] bg-slate-100 relative overflow-hidden">
                              {imgSrc && !isFailed ? (
                                <img
                                  src={imgSrc}
                                  alt={sku.name}
                                  referrerPolicy="no-referrer"
                                  onError={() =>
                                    setFailedImages((prev) => ({ ...prev, [sku.id]: true }))
                                  }
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex flex-col items-center justify-center text-slate-400 gap-2 p-4 text-center">
                                  <Calculator className="w-8 h-8" />
                                  <span className="text-xs font-semibold text-slate-600">
                                    {sku.modelCode}
                                  </span>
                                </div>
                              )}
                            </div>

                            <div className="p-4 space-y-2">
                              <p className="text-[11px] font-semibold text-slate-500">
                                {sku.brand} · Bảo hành {sku.warrantyMonths} tháng · Còn {sku.stockQty} máy
                              </p>
                              <h4 className="font-display text-sm font-bold text-[#0F2D52] leading-snug">
                                {sku.name}
                              </h4>
                              <p className="text-base font-bold text-[#C8102E] tabular-nums">
                                {formatVnd(sku.retailPriceVnd)}
                              </p>
                              <ul className="space-y-1 text-[11px] text-slate-600 pt-1">
                                {sku.highlights.slice(0, 2).map((h, i) => (
                                  <li key={i} className="leading-snug">
                                    · {h}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          </div>

                          <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2">
                            {qty === 0 ? (
                              <button
                                type="button"
                                onClick={() => updateQty(sku.id, 1)}
                                className="flex-1 h-9 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#183E6D] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                              >
                                <ShoppingBag className="w-3.5 h-3.5" />
                                <span>Chọn mua</span>
                              </button>
                            ) : (
                              <div className="flex-1 flex items-center justify-between h-9 px-2 rounded-lg border border-[#0F2D52] bg-slate-50">
                                <button
                                  type="button"
                                  onClick={() => updateQty(sku.id, -1)}
                                  className="w-7 h-7 rounded hover:bg-slate-200 inline-flex items-center justify-center text-[#0F2D52] cursor-pointer"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="text-xs font-bold text-[#0F2D52] tabular-nums">
                                  {qty} máy
                                </span>
                                <button
                                  type="button"
                                  onClick={() => updateQty(sku.id, 1)}
                                  className="w-7 h-7 rounded hover:bg-slate-200 inline-flex items-center justify-center text-[#0F2D52] cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}

                            {sku.externalAffiliateUrl && (
                              <a
                                href={sku.externalAffiliateUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="h-9 px-2.5 rounded-lg border border-slate-300 text-[#0F2D52] hover:bg-slate-100 text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>Đại lý</span>
                              </a>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* CONTIGUOUS POS CHECKOUT MODULE */}
                <form
                  onSubmit={(e) => void handleCheckoutSubmit(e)}
                  className="lg:col-span-5 bg-white rounded-xl border border-slate-200 p-5 space-y-4 lg:sticky lg:top-0"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <h3 className="font-display text-sm font-bold text-[#0F2D52] flex items-center gap-2">
                      <PackageCheck className="w-4 h-4 text-[#C8102E]" />
                      <span>Đặt Hàng Giao Tận Nhà (POS Trung Tâm)</span>
                    </h3>
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">
                      {totalQty} sản phẩm
                    </span>
                  </div>

                  {/* Quick Discount Selector */}
                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold text-[#0F2D52] flex items-center gap-1">
                      <Gift className="w-3.5 h-3.5 text-[#C8102E]" />
                      <span>Ưu đãi dành riêng Thầy Cô & Học Sinh TKS</span>
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {vouchers
                        .filter((v) => v.active)
                        .map((v) => {
                          const selected = discountCode.toUpperCase() === v.code;
                          return (
                            <button
                              key={v.code}
                              type="button"
                              onClick={() => setDiscountCode(selected ? '' : v.code)}
                              className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                                selected
                                  ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                                  : 'bg-[#F8FAFC] text-[#0F2D52] border-slate-200 hover:border-[#0F2D52]'
                              }`}
                            >
                              {v.code} (-{v.percentOff}%)
                            </button>
                          );
                        })}
                    </div>
                    {appliedVoucher ? (
                      <p className="text-[11px] text-emerald-700 font-medium">
                        Đã áp dụng: {appliedVoucher.label}
                      </p>
                    ) : discountCode ? (
                      <p className="text-[11px] text-amber-700">
                        Mã {discountCode} yêu cầu số lượng tối thiểu hoặc chưa hợp lệ.
                      </p>
                    ) : null}
                  </div>

                  {/* Buyer info */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <label className="block">
                      <span className="font-semibold text-[#0F2D52]">Họ tên người nhận *</span>
                      <input
                        type="text"
                        required
                        value={buyerName}
                        onChange={(e) => setBuyerName(e.target.value)}
                        placeholder="Nguyễn Văn A"
                        className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold text-[#0F2D52]">Số điện thoại *</span>
                      <input
                        type="tel"
                        required
                        value={buyerPhone}
                        onChange={(e) => setBuyerPhone(e.target.value)}
                        placeholder="0909xxxxxx"
                        className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52] tabular-nums"
                      />
                    </label>
                    <label className="block">
                      <span className="font-semibold text-[#0F2D52]">Vai trò</span>
                      <select
                        value={roleChoice}
                        onChange={(e) =>
                          setRoleChoice(e.target.value as 'student' | 'teacher' | 'parent')
                        }
                        className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                      >
                        <option value="student">Học sinh</option>
                        <option value="parent">Phụ huynh</option>
                        <option value="teacher">Giáo viên</option>
                      </select>
                    </label>
                    <label className="block">
                      <span className="font-semibold text-[#0F2D52]">Mã Affiliate giới thiệu</span>
                      <input
                        type="text"
                        value={affiliateCode}
                        onChange={(e) => setAffiliateCode(e.target.value.toUpperCase())}
                        placeholder="VD: AFF-THAYKHOI"
                        className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-300 font-mono text-xs text-[#0F2D52]"
                      />
                    </label>
                  </div>

                  {/* Shipping & Payment */}
                  <div className="space-y-2.5 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setShippingMethod('home_delivery')}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer ${
                          shippingMethod === 'home_delivery'
                            ? 'border-[#0F2D52] bg-slate-50'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <p className="font-bold text-[#0F2D52] inline-flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5" />
                          <span>Giao tận nhà</span>
                        </p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          30.000đ · Miễn phí từ 2 máy
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShippingMethod('center_pickup')}
                        className={`p-2.5 rounded-lg border text-left cursor-pointer ${
                          shippingMethod === 'center_pickup'
                            ? 'border-[#0F2D52] bg-slate-50'
                            : 'border-slate-200 bg-white'
                        }`}
                      >
                        <p className="font-bold text-[#0F2D52]">Nhận tại Trung tâm</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">Miễn phí vận chuyển (0đ)</p>
                      </button>
                    </div>

                    {shippingMethod === 'home_delivery' && (
                      <label className="block">
                        <span className="font-semibold text-[#0F2D52]">
                          Địa chỉ giao hàng tận nhà *
                        </span>
                        <input
                          type="text"
                          required
                          value={shippingAddress}
                          onChange={(e) => setShippingAddress(e.target.value)}
                          placeholder="Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP..."
                          className="mt-1 w-full h-9 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                        />
                      </label>
                    )}

                    <div className="flex items-center gap-3 pt-1">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="payMethod"
                          checked={paymentMethod === 'cod'}
                          onChange={() => setPaymentMethod('cod')}
                        />
                        <span className="font-medium text-slate-700">Thanh toán khi nhận (COD)</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="radio"
                          name="payMethod"
                          checked={paymentMethod === 'bank_transfer_qr'}
                          onChange={() => setPaymentMethod('bank_transfer_qr')}
                        />
                        <span className="font-medium text-slate-700">Chuyển khoản QR</span>
                      </label>
                    </div>
                  </div>

                  {/* Order Totals */}
                  <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1.5 text-xs tabular-nums">
                    <div className="flex justify-between text-slate-600">
                      <span>Tạm tính ({totalQty} máy):</span>
                      <span>{formatVnd(subtotalVnd)}</span>
                    </div>
                    {discountVnd > 0 && (
                      <div className="flex justify-between text-emerald-700 font-semibold">
                        <span>Giảm giá ({appliedVoucher?.code}):</span>
                        <span>-{formatVnd(discountVnd)}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-slate-600">
                      <span>Phí giao tận nhà:</span>
                      <span>{shippingFeeVnd === 0 ? 'Miễn phí' : formatVnd(shippingFeeVnd)}</span>
                    </div>
                    <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-[#C8102E]">
                      <span>Tổng thanh toán:</span>
                      <span>{formatVnd(totalVnd)}</span>
                    </div>
                  </div>

                  {orderError && (
                    <p className="text-xs font-semibold text-[#C8102E]">{orderError}</p>
                  )}

                  <button
                    type="submit"
                    disabled={placingOrder || totalQty === 0}
                    className="w-full h-11 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-50 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {placingOrder ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <ShieldCheck className="w-4 h-4" />
                    )}
                    <span>Xác Nhận Đặt Hàng — Báo Về Admin Ngay</span>
                  </button>
                </form>
              </div>
            )
          ) : (
            /* TAB 2: TEACHER & HONOR STUDENT AFFILIATE LINK GENERATOR */
            <div className="max-w-3xl mx-auto bg-white rounded-xl border border-slate-200 p-6 space-y-5">
              <div>
                <h3 className="font-display text-base font-bold text-[#0F2D52] flex items-center gap-2">
                  <Link2 className="w-5 h-5 text-[#C8102E]" />
                  <span>Chương Trình Affiliate Máy Tính Cho Giáo Viên & Học Sinh Tiêu Biểu</span>
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Mỗi Giáo viên (hoa hồng <strong>8%</strong>) và Học sinh học tốt (thưởng <strong>5%</strong> quy đổi học bổng/học phí) được cấp 1 liên kết Cửa hàng Máy tính nhúng riêng. Khi phụ huynh hoặc bạn bè đặt mua qua liên kết của bạn, hệ thống POS tự động ghi nhận doanh thu và đối soát minh bạch tại Backend Admin.
                </p>
              </div>

              <form
                onSubmit={(e) => void handleRegisterAffiliate(e)}
                className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs"
              >
                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Họ tên của bạn</span>
                  <input
                    type="text"
                    required
                    value={affName}
                    onChange={(e) => setAffName(e.target.value)}
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Gmail đăng ký</span>
                  <input
                    type="email"
                    required
                    value={affEmail}
                    onChange={(e) => setAffEmail(e.target.value)}
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Hạng đối tác</span>
                  <select
                    value={affRole}
                    onChange={(e) => setAffRole(e.target.value as 'teacher' | 'student')}
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                  >
                    <option value="teacher">Giáo viên (Hoa hồng 8%)</option>
                    <option value="student">Học sinh học tốt (Thưởng 5%)</option>
                  </select>
                </label>
                <div className="sm:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={affBusy}
                    className="h-10 px-5 rounded-lg bg-[#0F2D52] hover:bg-[#193E6E] text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {affBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Link2 className="w-4 h-4" />}
                    <span>Lấy Mã & Liên Kết Affiliate Của Tôi</span>
                  </button>
                </div>
              </form>

              {myAffiliate && (
                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-bold text-[#0F2D52] text-sm">
                        Mã đối tác: <span className="font-mono text-[#C8102E]">{myAffiliate.code}</span>
                      </p>
                      <p className="text-slate-600">
                        Mức chiết khấu hoa hồng: <strong>{myAffiliate.commissionRatePercent}%</strong> · Đơn đã giới thiệu:{' '}
                        <strong className="tabular-nums">{myAffiliate.ordersCount}</strong> · Tổng hoa hồng:{' '}
                        <strong className="tabular-nums text-emerald-700">
                          {formatVnd(myAffiliate.totalCommissionVnd)}
                        </strong>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareableAffiliateUrl}
                      className="flex-1 h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-[11px] text-[#0F2D52]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(shareableAffiliateUrl);
                        setCopiedAff(true);
                        window.setTimeout(() => setCopiedAff(false), 2000);
                      }}
                      className="h-9 px-3.5 rounded-lg bg-[#0F2D52] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      {copiedAff ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedAff ? 'Đã sao chép' : 'Sao chép link'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
