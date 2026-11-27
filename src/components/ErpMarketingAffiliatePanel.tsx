import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Gift,
  Megaphone,
  Plus,
  Share2,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import type { ErpAffiliatePartner, ErpMarketingCampaign } from '../types/erpPosSystem';

interface ErpMarketingAffiliatePanelProps {
  campaigns: ErpMarketingCampaign[];
  affiliates: ErpAffiliatePartner[];
  onRefresh: () => Promise<void>;
}

const KIND_LABELS: Record<ErpMarketingCampaign['kind'], string> = {
  flash_sale: 'Flash Sale khung giờ',
  holiday_tet: 'Sự kiện Lễ / Tết',
  ad_banner: 'Quảng cáo / Combo lớp',
  social_referral: 'Lan tỏa MXH & Học bổng',
};

export function ErpMarketingAffiliatePanel({
  campaigns,
  affiliates,
  onRefresh,
}: ErpMarketingAffiliatePanelProps) {
  const [subTab, setSubTab] = useState<'campaigns' | 'affiliate' | 'social'>('campaigns');
  const [createCampOpen, setCreateCampOpen] = useState(false);
  const [campForm, setCampForm] = useState({
    code: '',
    kind: 'flash_sale' as ErpMarketingCampaign['kind'],
    title: '',
    subtitle: '',
    discountPercent: '12',
    minOrderVnd: '200000',
    maxUses: '80',
    adSpendVnd: '1000000',
    bannerEnabled: false,
  });

  const [affFormOpen, setAffFormOpen] = useState(false);
  const [affForm, setAffForm] = useState({
    ownerName: '',
    ownerEmail: '',
    ownerPhone: '',
    ownerRole: 'teacher' as 'teacher' | 'parent' | 'student',
  });

  const [selectedCampId, setSelectedCampId] = useState<string>(campaigns[0]?.id || '');
  const [selectedAffCode, setSelectedAffCode] = useState<string>(affiliates[0]?.code || '');
  const [socialPlatform, setSocialPlatform] = useState<'facebook' | 'zalo' | 'tiktok'>('facebook');
  const [copiedMsg, setCopiedMsg] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const totalAdSpend = campaigns.reduce((a, c) => a + c.adSpendVnd, 0);
  const totalAttrRev = campaigns.reduce((a, c) => a + c.attributedRevenueVnd, 0);
  const roas = totalAdSpend > 0 ? (totalAttrRev / totalAdSpend).toFixed(1) : '0.0';
  const totalUnpaidAff = affiliates.reduce(
    (a, p) => a + Math.max(0, p.totalCommissionVnd - p.paidCommissionVnd),
    0
  );

  async function handleToggleCampaign(
    camp: ErpMarketingCampaign,
    patch: Partial<ErpMarketingCampaign>
  ) {
    await fetch(`/api/erp/campaigns/${encodeURIComponent(camp.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    setStatusMsg(`Đã cập nhật chiến dịch ${camp.code}.`);
    await onRefresh();
  }

  async function handleCreateCampaign() {
    const res = await fetch('/api/erp/campaigns', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...campForm,
        discountPercent: Number(campForm.discountPercent),
        minOrderVnd: Number(campForm.minOrderVnd),
        maxUses: Number(campForm.maxUses),
        adSpendVnd: Number(campForm.adSpendVnd),
      }),
    });
    const data = await res.json();
    if (res.ok) {
      setCreateCampOpen(false);
      setCampForm({
        code: '',
        kind: 'flash_sale',
        title: '',
        subtitle: '',
        discountPercent: '12',
        minOrderVnd: '200000',
        maxUses: '80',
        adSpendVnd: '1000000',
        bannerEnabled: false,
      });
      setStatusMsg(`Đã khởi chạy chiến dịch ${data.campaign.code}.`);
      await onRefresh();
    } else {
      setStatusMsg(data.error || 'Không thể tạo chiến dịch.');
    }
  }

  async function handleRegisterAffiliate() {
    const res = await fetch('/api/erp/affiliates/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(affForm),
    });
    const data = await res.json();
    if (res.ok) {
      setAffFormOpen(false);
      setAffForm({ ownerName: '', ownerEmail: '', ownerPhone: '', ownerRole: 'teacher' });
      setStatusMsg(`Đã cấp mã Affiliate ${data.affiliate.code} (${data.affiliate.commissionRatePercent}%).`);
      await onRefresh();
    } else {
      setStatusMsg(data.error || 'Không thể tạo đối tác Affiliate.');
    }
  }

  async function handlePayoutAffiliate(code: string) {
    const res = await fetch(`/api/erp/affiliates/${encodeURIComponent(code)}/payout`, {
      method: 'PATCH',
    });
    const data = await res.json();
    if (res.ok) {
      setStatusMsg(
        `Đã quyết toán ${Number(data.paidAmountVnd || 0).toLocaleString('vi-VN')}đ cho mã ${code} và tự hạch toán Phiếu Chi Sổ Quỹ.`
      );
      await onRefresh();
    }
  }

  const chosenCamp = campaigns.find((c) => c.id === selectedCampId) || campaigns[0];
  const shareOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://toankhaisang.app';
  const shareUrl = `${shareOrigin}/?store=1${chosenCamp ? `&code=${chosenCamp.code}` : ''}${
    selectedAffCode ? `&ref=${selectedAffCode}` : ''
  }`;
  const shareText =
    socialPlatform === 'facebook'
      ? `${chosenCamp?.socialShareCaption || ''}\n\n👉 Đăng ký & mua trực tuyến (áp tự động mã ưu đãi): ${shareUrl}\n#ToanHocKhaiSang #PhuongPhapZPD #LuyenThiVao10 #THPT2026`
      : socialPlatform === 'zalo'
      ? `[TOÁN HỌC KHAI SÁNG · ƯU ĐÃI ${chosenCamp?.discountPercent || 10}%]\n${chosenCamp?.title || ''}\n${chosenCamp?.subtitle || ''}\nMã áp dụng: ${chosenCamp?.code || ''}\nLink đặt nhanh (hỗ trợ VietQR / MoMo / VNPay): ${shareUrl}`
      : `Kịch bản Video 30s TikTok / Reels:\n- 0-5s: "Phụ huynh & Thầy cô đừng bỏ lỡ ưu đãi ${chosenCamp?.discountPercent || 10}% tại Toán Học Khai Sáng!"\n- 5-20s: Giới thiệu ${chosenCamp?.title || ''} — ${chosenCamp?.subtitle || ''}\n- 20-30s: "Nhấn link Bio hoặc nhập mã ${chosenCamp?.code || ''} (kèm mã giới thiệu ${selectedAffCode || 'TKS'}) để nhận quà ngay!"\nLink gắn Bio: ${shareUrl}`;

  function copyShare(text: string, label: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedMsg(`Đã sao chép ${label}!`);
    setTimeout(() => setCopiedMsg(null), 2500);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2D52]">
            Marketing · Flash Sale · Lễ Tết & Affiliate Hoa Hồng
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Điều khiển thanh ưu đãi Frontend, đo lường hiệu quả ROAS quảng cáo và quyết toán hoa hồng đa vai trò (GV 8% · PH 6% · HS 5%).
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
          {[
            { id: 'campaigns' as const, label: `Flash Sale & Lễ Tết (${campaigns.length})` },
            { id: 'affiliate' as const, label: `Affiliate Hoa Hồng (${affiliates.length})` },
            { id: 'social' as const, label: 'Bộ Chia Sẻ MXH & Link' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                subTab === t.id ? 'bg-[#0F2D52] text-white' : 'text-slate-700 hover:text-[#0F2D52]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Doanh Thu Từ Khuyến Mãi / QC</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0F2D52] mt-1">
            {totalAttrRev.toLocaleString('vi-VN')}đ
          </p>
          <p className="text-[11px] text-emerald-700 mt-1 font-mono tabular-nums">
            Hiệu suất ROAS trung bình: {roas}x
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Tổng Ngân Sách Quảng Cáo</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0F2D52] mt-1">
            {totalAdSpend.toLocaleString('vi-VN')}đ
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
            Tổng lượt nhấp: {campaigns.reduce((a, c) => a + c.clicksCount, 0)} clicks
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Doanh Thu Kênh Affiliate</p>
          <p className="font-mono tabular-nums text-xl font-bold text-emerald-700 mt-1">
            {affiliates.reduce((a, p) => a + p.totalRevenueVnd, 0).toLocaleString('vi-VN')}đ
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
            {affiliates.reduce((a, p) => a + p.ordersCount, 0)} đơn giới thiệu thành công
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Hoa Hồng Chờ Quyết Toán</p>
          <p className="font-mono tabular-nums text-xl font-bold text-amber-700 mt-1">
            {totalUnpaidAff.toLocaleString('vi-VN')}đ
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Bấm quyết toán sẽ tự ghi Phiếu Chi</p>
        </div>
      </div>

      {(statusMsg || copiedMsg) && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{copiedMsg || statusMsg}</span>
        </div>
      )}

      {/* TAB 1: FLASH SALES & HOLIDAY CAMPAIGNS */}
      {subTab === 'campaigns' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Megaphone className="w-4 h-4 text-[#C8102E]" />
              <span>Bật &ldquo;Hiện Thanh Ưu Đãi Trang Chủ&rdquo; trên 1 chiến dịch trọng điểm để hiển thị gọn đẹp ngoài Frontend.</span>
            </div>
            <button
              type="button"
              onClick={() => setCreateCampOpen((v) => !v)}
              className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tạo Chiến Dịch Mới</span>
            </button>
          </div>

          {createCampOpen && (
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <input
                type="text"
                value={campForm.code}
                onChange={(e) => setCampForm({ ...campForm, code: e.target.value.toUpperCase() })}
                placeholder="Mã Voucher (VD: SUMMER2026) *"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
              />
              <select
                value={campForm.kind}
                onChange={(e) =>
                  setCampForm({ ...campForm, kind: e.target.value as ErpMarketingCampaign['kind'] })
                }
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              >
                <option value="flash_sale">Flash Sale khung giờ</option>
                <option value="holiday_tet">Sự kiện Lễ / Tết</option>
                <option value="ad_banner">Quảng cáo / Combo lớp</option>
                <option value="social_referral">Lan tỏa MXH</option>
              </select>
              <input
                type="number"
                value={campForm.discountPercent}
                onChange={(e) => setCampForm({ ...campForm, discountPercent: e.target.value })}
                placeholder="% Giảm giá (1-50)"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
              />
              <input
                type="text"
                value={campForm.title}
                onChange={(e) => setCampForm({ ...campForm, title: e.target.value })}
                placeholder="Tiêu đề chiến dịch *"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white sm:col-span-2"
              />
              <input
                type="number"
                value={campForm.adSpendVnd}
                onChange={(e) => setCampForm({ ...campForm, adSpendVnd: e.target.value })}
                placeholder="Ngân sách QC dự kiến (VNĐ)"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
              />
              <div className="sm:col-span-3 flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={campForm.bannerEnabled}
                    onChange={(e) => setCampForm({ ...campForm, bannerEnabled: e.target.checked })}
                  />
                  <span>Bật thanh thông báo mảnh trên Trang Chủ ngay khi lưu</span>
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setCreateCampOpen(false)}
                    className="h-9 px-3 rounded-lg border border-slate-300 font-semibold cursor-pointer"
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCreateCampaign()}
                    className="h-9 px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white font-semibold cursor-pointer"
                  >
                    Khởi chạy
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="divide-y divide-slate-200">
            {campaigns.map((camp) => {
              const pct = Math.min(100, Math.round((camp.usedCount / Math.max(1, camp.maxUses)) * 100));
              const campRoas =
                camp.adSpendVnd > 0 ? (camp.attributedRevenueVnd / camp.adSpendVnd).toFixed(1) : '—';
              return (
                <div
                  key={camp.id}
                  className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-500">
                      <span className="font-bold text-[#C8102E]">{camp.code}</span>
                      <span>·</span>
                      <span>{KIND_LABELS[camp.kind]}</span>
                      <span>·</span>
                      <span>Giảm {camp.discountPercent}%</span>
                      <span>·</span>
                      <span className={camp.active ? 'text-emerald-700 font-semibold' : 'text-slate-400'}>
                        {camp.active ? 'Đang hoạt động' : 'Tạm dừng'}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#0F2D52]">{camp.title}</p>
                    <p className="text-xs text-slate-600">{camp.subtitle}</p>
                    <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] font-mono tabular-nums text-slate-600">
                      <span>
                        Đã dùng: <strong>{camp.usedCount}/{camp.maxUses}</strong> ({pct}%)
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
                        DT: <strong>{camp.attributedRevenueVnd.toLocaleString('vi-VN')}đ</strong> (ROAS {campRoas}x)
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        void handleToggleCampaign(camp, { bannerEnabled: !camp.bannerEnabled })
                      }
                      className={`h-8 px-3 rounded-lg text-[11px] font-semibold cursor-pointer ${
                        camp.bannerEnabled
                          ? 'bg-[#C8102E] text-white'
                          : 'border border-slate-300 text-[#0F2D52] hover:bg-slate-50'
                      }`}
                    >
                      {camp.bannerEnabled ? 'Đang ghim Thanh Ưu Đãi Trang Chủ' : 'Ghim lên Trang Chủ'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleToggleCampaign(camp, { active: !camp.active })}
                      className="h-8 px-3 rounded-lg border border-slate-300 text-[11px] font-semibold text-slate-700 hover:border-[#0F2D52] cursor-pointer"
                    >
                      {camp.active ? 'Tạm dừng' : 'Kích hoạt'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: MULTI-ROLE AFFILIATE LEDGER */}
      {subTab === 'affiliate' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <Users className="w-4 h-4 text-[#0F2D52]" />
              <span>Chính sách hoa hồng tự động: Giáo viên 8% · Phụ huynh giới thiệu 6% · Học sinh xuất sắc 5%.</span>
            </div>
            <button
              type="button"
              onClick={() => setAffFormOpen((v) => !v)}
              className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Cấp Mã Đối Tác Affiliate</span>
            </button>
          </div>

          {affFormOpen && (
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <input
                type="text"
                value={affForm.ownerName}
                onChange={(e) => setAffForm({ ...affForm, ownerName: e.target.value })}
                placeholder="Họ và tên đối tác *"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="email"
                value={affForm.ownerEmail}
                onChange={(e) => setAffForm({ ...affForm, ownerEmail: e.target.value })}
                placeholder="Email đăng ký *"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="tel"
                value={affForm.ownerPhone}
                onChange={(e) => setAffForm({ ...affForm, ownerPhone: e.target.value })}
                placeholder="Số điện thoại Zalo"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
              />
              <select
                value={affForm.ownerRole}
                onChange={(e) =>
                  setAffForm({
                    ...affForm,
                    ownerRole: e.target.value as 'teacher' | 'parent' | 'student',
                  })
                }
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              >
                <option value="teacher">Giáo viên (Hoa hồng 8%)</option>
                <option value="parent">Phụ huynh (Hoa hồng 6%)</option>
                <option value="student">Học sinh giỏi (Thưởng 5%)</option>
              </select>
              <div className="sm:col-span-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setAffFormOpen(false)}
                  className="h-9 px-3 rounded-lg border border-slate-300 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => void handleRegisterAffiliate()}
                  className="h-9 px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white font-semibold cursor-pointer"
                >
                  Cấp Mã Ngay
                </button>
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-[11px] text-slate-500">
                  <th className="py-2 pr-3 font-semibold">Mã & Vai trò</th>
                  <th className="py-2 pr-3 font-semibold">Đối tác</th>
                  <th className="py-2 pr-3 font-semibold text-right">Clicks / Đơn</th>
                  <th className="py-2 pr-3 font-semibold text-right">Doanh số mang về</th>
                  <th className="py-2 pr-3 font-semibold text-right">Tổng HH / Đã trả</th>
                  <th className="py-2 pr-3 font-semibold text-right">Còn phải trả</th>
                  <th className="py-2 font-semibold text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {affiliates.map((p) => {
                  const unpaid = Math.max(0, p.totalCommissionVnd - p.paidCommissionVnd);
                  return (
                    <tr key={p.code} className="hover:bg-slate-50">
                      <td className="py-2.5 pr-3">
                        <p className="font-bold text-[#0F2D52]">{p.code}</p>
                        <p className="font-sans text-[10px] text-slate-500">
                          {p.ownerRole === 'teacher'
                            ? 'Giáo viên'
                            : p.ownerRole === 'parent'
                            ? 'Phụ huynh'
                            : 'Học sinh'}{' '}
                          · {p.commissionRatePercent}%
                        </p>
                      </td>
                      <td className="py-2.5 pr-3 font-sans">
                        <p className="font-semibold text-[#0F2D52]">{p.ownerName}</p>
                        <p className="text-[11px] text-slate-500">{p.ownerEmail}</p>
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        {p.clicksCount} / <strong>{p.ordersCount}</strong>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-semibold text-[#0F2D52]">
                        {p.totalRevenueVnd.toLocaleString('vi-VN')}đ
                      </td>
                      <td className="py-2.5 pr-3 text-right">
                        <div>{p.totalCommissionVnd.toLocaleString('vi-VN')}đ</div>
                        <div className="text-[10px] text-emerald-700">
                          Đã trả: {p.paidCommissionVnd.toLocaleString('vi-VN')}đ
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-bold text-amber-700">
                        {unpaid.toLocaleString('vi-VN')}đ
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap space-x-1.5 font-sans">
                        <button
                          type="button"
                          onClick={() =>
                            copyShare(`${shareOrigin}/?store=1&ref=${p.code}`, `Link ${p.code}`)
                          }
                          className="px-2 py-1 rounded border border-slate-300 text-[11px] font-semibold text-[#0F2D52] hover:bg-slate-50 cursor-pointer"
                        >
                          Copy Link
                        </button>
                        {unpaid > 0 && (
                          <button
                            type="button"
                            onClick={() => void handlePayoutAffiliate(p.code)}
                            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Wallet className="w-3 h-3" />
                            <span>Quyết toán</span>
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SOCIAL SHARE KIT */}
      {subTab === 'social' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F2D52]">
            <Share2 className="w-4 h-4 text-[#C8102E]" />
            <span>Tạo Bài Đăng Quảng Bá Mạng Xã Hội Kèm Link Affiliate Tự Tính Hoa Hồng</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Chọn Chiến dịch / Ưu đãi</label>
              <select
                value={selectedCampId}
                onChange={(e) => setSelectedCampId(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white"
              >
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Gắn Mã Affiliate đối tác</label>
              <select
                value={selectedAffCode}
                onChange={(e) => setSelectedAffCode(e.target.value)}
                className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
              >
                <option value="">Link trực tiếp trung tâm (Không gắn Affiliate)</option>
                {affiliates.map((a) => (
                  <option key={a.code} value={a.code}>
                    {a.code} — {a.ownerName} ({a.commissionRatePercent}%)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 mb-1">Định dạng kênh chia sẻ</label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {(['facebook', 'zalo', 'tiktok'] as const).map((pl) => (
                  <button
                    key={pl}
                    type="button"
                    onClick={() => setSocialPlatform(pl)}
                    className={`py-1.5 rounded text-[11px] font-semibold capitalize cursor-pointer ${
                      socialPlatform === pl ? 'bg-[#0F2D52] text-white' : 'text-slate-600'
                    }`}
                  >
                    {pl}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-mono text-slate-600 truncate">
                <Gift className="w-3.5 h-3.5 inline mr-1 text-[#C8102E]" />
                {shareUrl}
              </span>
              <button
                type="button"
                onClick={() => copyShare(shareUrl, 'đường dẫn theo dõi')}
                className="px-2.5 py-1 rounded border border-slate-300 bg-white text-[11px] font-semibold text-[#0F2D52] shrink-0 cursor-pointer"
              >
                Copy Link
              </button>
            </div>
            <textarea
              readOnly
              rows={5}
              value={shareText}
              className="w-full p-3 rounded-lg border border-slate-300 bg-white text-xs leading-relaxed text-[#0F2D52]"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => copyShare(shareText, `mẫu bài đăng ${socialPlatform.toUpperCase()}`)}
                className="h-9 px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Sao Chép Toàn Bộ Nội Dung Đăng Bài</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
