export type ErpProductCategory = 'course' | 'material' | 'calculator' | 'teacher_saas';

export type VnPaymentMethod = 'vietqr' | 'vnpay' | 'momo' | 'zalopay' | 'cash_cod';

export type ErpPaymentStatus = 'paid' | 'partial_debt' | 'pending_verify' | 'refunded';

export type ErpFulfillmentStatus =
  | 'completed'
  | 'enrolled_active'
  | 'packing'
  | 'shipping'
  | 'cancelled';

export type ErpTaxRegime = 'enterprise_vat_cit' | 'household_tt40';

export interface ErpProductItem {
  id: string;
  sku: string;
  name: string;
  category: ErpProductCategory;
  shortDesc: string;
  unitLabel: string;
  retailPriceVnd: number;
  wholesaleCostVnd: number;
  vatRatePercent: number; // 0 (Education/Software exempt), 8 (Devices/Materials), 10 (Other services)
  stockQty: number; // physical stock or seat/license cap
  isDigital: boolean;
  flashSaleActive: boolean;
  flashSalePriceVnd?: number;
  gradeOrScope: string;
  imageKey?: 'casio580' | 'casio880' | 'vinacal680' | 'flexio799';
  active: boolean;
  updatedAt: string;
}

export interface ErpOrderLineItem {
  productId: string;
  sku: string;
  name: string;
  category: ErpProductCategory;
  quantity: number;
  unitListPriceVnd: number;
  unitSoldPriceVnd: number;
  unitCostVnd: number;
  vatRatePercent: number;
  lineSubtotalVnd: number;
  lineVatVnd: number;
}

export interface ErpPosOrder {
  id: string;
  orderCode: string;
  einvoiceCode: string;
  channel: 'pos_counter' | 'online_store' | 'zalo_consult' | 'affiliate_link';
  buyerName: string;
  buyerRole: 'student' | 'parent' | 'teacher';
  buyerPhone: string;
  buyerEmail: string;
  studentNameForCourse?: string;
  shippingAddress: string;
  items: ErpOrderLineItem[];
  subtotalVnd: number;
  campaignCode: string;
  discountPercent: number;
  discountVnd: number;
  vatTotalVnd: number;
  shippingFeeVnd: number;
  grandTotalVnd: number;
  paidAmountVnd: number;
  debtAmountVnd: number;
  installmentPlan: 'full' | 'installment_2' | 'installment_3';
  paymentMethod: VnPaymentMethod;
  paymentRefCode: string;
  paymentStatus: ErpPaymentStatus;
  fulfillmentStatus: ErpFulfillmentStatus;
  wholesaleCostTotalVnd: number;
  affiliateCode: string;
  affiliateOwnerName: string;
  affiliateCommissionVnd: number;
  affiliatePaid: boolean;
  grossProfitVnd: number;
  note: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ErpCashbookCategory =
  | 'tuition_course'
  | 'material_sales'
  | 'calculator_pos'
  | 'teacher_saas'
  | 'api_wholesale'
  | 'inventory_purchase'
  | 'teacher_payroll'
  | 'marketing_ads'
  | 'affiliate_payout'
  | 'operating_rent';

export interface ErpCashbookEntry {
  id: string;
  voucherCode: string;
  type: 'income' | 'expense';
  category: ErpCashbookCategory;
  paymentMethod: VnPaymentMethod;
  amountVnd: number;
  relatedOrderCode?: string;
  counterparty: string;
  note: string;
  recordedBy: string;
  occurredAt: string;
}

export interface ErpMarketingCampaign {
  id: string;
  code: string;
  kind: 'flash_sale' | 'holiday_tet' | 'ad_banner' | 'social_referral';
  title: string;
  subtitle: string;
  discountPercent: number;
  minOrderVnd: number;
  maxUses: number;
  usedCount: number;
  applicableCategories: ErpProductCategory[];
  startsAt: string;
  endsAt: string;
  bannerEnabled: boolean;
  active: boolean;
  adSpendVnd: number;
  attributedRevenueVnd: number;
  clicksCount: number;
  socialShareCaption: string;
}

export interface ErpAffiliatePartner {
  code: string;
  ownerName: string;
  ownerEmail: string;
  ownerPhone: string;
  ownerRole: 'teacher' | 'parent' | 'student';
  commissionRatePercent: number; // 8% GV, 6% PH, 5% HS
  clicksCount: number;
  ordersCount: number;
  totalRevenueVnd: number;
  totalCommissionVnd: number;
  paidCommissionVnd: number;
  createdAt: string;
}

export interface TeacherLessonPlanItem {
  id: string;
  teacherEmail: string;
  teacherName: string;
  title: string;
  grade: string;
  topic: string;
  zpdFocus: string;
  sessionsCount: number;
  linkedExamTitle?: string;
  status: 'draft' | 'published' | 'teaching';
  updatedAt: string;
}

export interface TeacherDailyWorkLog {
  id: string;
  teacherEmail: string;
  teacherName: string;
  workDate: string; // YYYY-MM-DD
  category: 'teaching' | 'grading' | 'parent_report' | 'lesson_prep' | 'admin_meeting';
  classGroup: string;
  title: string;
  summary: string;
  studentsImpacted: number;
  durationMinutes: number;
  status: 'done' | 'in_progress' | 'planned';
  createdAt: string;
}

export interface ErpNotificationItem {
  id: string;
  category: 'order' | 'payment' | 'debt' | 'teacher_saas' | 'marketing' | 'teaching_report' | 'system';
  severity: 'info' | 'success' | 'warning' | 'urgent';
  title: string;
  message: string;
  targetTab: string;
  read: boolean;
  zaloTemplateText?: string;
  createdAt: string;
}

export interface ErpTaxConfig {
  defaultRegime: ErpTaxRegime;
  companyName: string;
  taxCode: string;
  einvoiceSeries: string;
  bankAccountName: string;
  bankName: string;
  bankAccountNo: string;
  citRatePercent: number; // 20%
}

export interface ErpTaxReportSummary {
  regime: ErpTaxRegime;
  periodLabel: string;
  grossSalesVnd: number;
  collectedCashVnd: number;
  pendingDebtVnd: number;
  educationExemptRevenueVnd: number;
  vat8RevenueVnd: number;
  vat10RevenueVnd: number;
  outputVatVnd: number;
  cogsVnd: number;
  operatingExpenseVnd: number;
  grossProfitVnd: number;
  netProfitBeforeTaxVnd: number;
  estimatedCitOrPitVnd: number;
  estimatedTotalTaxPayableVnd: number;
  netProfitAfterTaxVnd: number;
  categoryBreakdown: Array<{
    category: ErpProductCategory;
    label: string;
    ordersCount: number;
    revenueVnd: number;
    costVnd: number;
    vatVnd: number;
    grossProfitVnd: number;
  }>;
  monthlySeries: Array<{
    monthKey: string;
    label: string;
    revenueVnd: number;
    expenseVnd: number;
    netProfitVnd: number;
  }>;
  einvoiceRows: Array<{
    einvoiceCode: string;
    orderCode: string;
    date: string;
    buyerName: string;
    subtotalVnd: number;
    vatVnd: number;
    totalVnd: number;
    paymentMethod: VnPaymentMethod;
    paymentStatus: ErpPaymentStatus;
  }>;
}

export interface ErpSystemState {
  catalog: ErpProductItem[];
  orders: ErpPosOrder[];
  cashbook: ErpCashbookEntry[];
  campaigns: ErpMarketingCampaign[];
  affiliates: ErpAffiliatePartner[];
  teacherLessonPlans: TeacherLessonPlanItem[];
  teacherWorkLogs: TeacherDailyWorkLog[];
  notifications: ErpNotificationItem[];
  taxConfig: ErpTaxConfig;
  lastSeededAt: string;
}

export const VN_PAYMENT_LABELS: Record<VnPaymentMethod, string> = {
  vietqr: 'VietQR Chuyển khoản 24/7',
  vnpay: 'VNPay-QR / Thẻ nội địa & Quốc tế',
  momo: 'Ví điện tử MoMo',
  zalopay: 'Ví điện tử ZaloPay',
  cash_cod: 'Tiền mặt tại quầy / COD tận nhà',
};

export const ERP_CATEGORY_LABELS: Record<ErpProductCategory, string> = {
  course: 'Khóa học Toán ZPD',
  material: 'Học liệu & Đề thi',
  calculator: 'Máy tính GD&ĐT',
  teacher_saas: 'Gói SaaS Giáo viên',
};

export const CASHBOOK_CATEGORY_LABELS: Record<ErpCashbookCategory, string> = {
  tuition_course: 'Thu học phí khóa học',
  material_sales: 'Thu bán học liệu & đề thi',
  calculator_pos: 'Thu bán máy tính GD&ĐT',
  teacher_saas: 'Thu gói SaaS Giáo viên',
  api_wholesale: 'Chi mua API AI giá sỉ',
  inventory_purchase: 'Chi nhập kho máy tính / in ấn',
  teacher_payroll: 'Chi thù lao & lương giáo viên',
  marketing_ads: 'Chi quảng cáo Facebook / Zalo',
  affiliate_payout: 'Chi trả hoa hồng Affiliate',
  operating_rent: 'Chi vận hành & hạ tầng Cloud',
};

function isoDaysAgo(daysAgo: number, hour = 10): string {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  d.setHours(hour, 15, 0, 0);
  return d.toISOString();
}

function dateYmdDaysAgo(daysAgo: number): string {
  return isoDaysAgo(daysAgo, 9).slice(0, 10);
}

export function createFullStandardizedErpSeed(): ErpSystemState {
  const nowIso = new Date().toISOString();

  const catalog: ErpProductItem[] = [
    // 1. Courses (VAT 0% Education Exempt)
    {
      id: 'prod-course-zpd67',
      sku: 'KH-ZPD-67',
      name: 'Khóa Toán Tư Duy ZPD Khối 6–7 (3 Tháng · 24 Buổi)',
      category: 'course',
      shortDesc: 'Xây nền đại số, hình học trực quan, kèm bảng liên thông đa bảng & báo cáo Zalo hàng tuần.',
      unitLabel: 'Khóa 3 tháng',
      retailPriceVnd: 3600000,
      wholesaleCostVnd: 1250000,
      vatRatePercent: 0,
      stockQty: 45,
      isDigital: true,
      flashSaleActive: true,
      flashSalePriceVnd: 3150000,
      gradeOrScope: 'Lớp 6–7',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'prod-course-zpd8',
      sku: 'KH-ZPD-08',
      name: 'Khóa Toán Chuyên Sâu ZPD Lớp 8 (Hằng Đẳng Thức & Hình Học)',
      category: 'course',
      shortDesc: 'Phân tầng bài tập 3 vùng ZPD, luyện tư duy chứng minh hình học & kiểm tra online định kỳ.',
      unitLabel: 'Khóa 3 tháng',
      retailPriceVnd: 3900000,
      wholesaleCostVnd: 1350000,
      vatRatePercent: 0,
      stockQty: 38,
      isDigital: true,
      flashSaleActive: false,
      gradeOrScope: 'Lớp 8',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'prod-course-vao10',
      sku: 'KH-VAO10-VIP',
      name: 'Luyện Thi Toán Vào Lớp 10 Công Lập & Chuyên (Lộ Trình 6 Tháng)',
      category: 'course',
      shortDesc: 'Chinh phục 9+ đề Sở GD&ĐT GDPT 2018, thực chiến 20 đề chuẩn kèm AI chấm lỗi & thầy duyệt 1-1.',
      unitLabel: 'Trọn gói 6 tháng',
      retailPriceVnd: 7800000,
      wholesaleCostVnd: 2600000,
      vatRatePercent: 0,
      stockQty: 30,
      isDigital: true,
      flashSaleActive: true,
      flashSalePriceVnd: 6990000,
      gradeOrScope: 'Lớp 9 · Vào 10',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'prod-course-thpt12',
      sku: 'KH-THPT-2026',
      name: 'Tổng Ôn & Luyện Đề Tốt Nghiệp THPT Toán 2025–2026 (Cấu Trúc 3 Phần)',
      category: 'course',
      shortDesc: 'Chuyên sâu trắc nghiệm đúng/sai, trả lời ngắn & bài toán thực tế theo Quyết định 764/QĐ-BGDĐT.',
      unitLabel: 'Trọn gói 6 tháng',
      retailPriceVnd: 8400000,
      wholesaleCostVnd: 2850000,
      vatRatePercent: 0,
      stockQty: 26,
      isDigital: true,
      flashSaleActive: false,
      gradeOrScope: 'Lớp 12 · THPT',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'prod-course-1on1',
      sku: 'KH-MENTOR-11',
      name: 'Gói Kèm Cặp 1-1 Phục Hồi Gốc & Bứt Phá ZPD (12 Buổi)',
      category: 'course',
      shortDesc: 'Thiết kế giáo án riêng theo lỗ hổng từng học sinh, phụ huynh dự thính trực tuyến linh hoạt.',
      unitLabel: 'Gói 12 buổi',
      retailPriceVnd: 5400000,
      wholesaleCostVnd: 2400000,
      vatRatePercent: 0,
      stockQty: 15,
      isDigital: true,
      flashSaleActive: false,
      gradeOrScope: 'Lớp 6–12',
      active: true,
      updatedAt: nowIso,
    },

    // 2. Study Materials & Exam Packs (VAT 8%)
    {
      id: 'prod-mat-thpt30',
      sku: 'HL-THPT-30DE',
      name: 'Bộ 30 Đề Minh Họa THPT Toán 2026 (Sách In + File LaTeX + Đáp Án Video)',
      category: 'material',
      shortDesc: 'Đủ 3 phần cấu trúc mới Bộ GD&ĐT, giải chi tiết từng bước & mẹo bấm máy Casio 580/880.',
      unitLabel: 'Bộ sách + Digital',
      retailPriceVnd: 290000,
      wholesaleCostVnd: 95000,
      vatRatePercent: 8,
      stockQty: 140,
      isDigital: false,
      flashSaleActive: true,
      flashSalePriceVnd: 239000,
      gradeOrScope: 'Lớp 12',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'prod-mat-vao10',
      sku: 'HL-VAO10-25DE',
      name: 'Cẩm Nang 25 Chuyên Đề & Đề Thi Vào 10 Toán (GDPT 2018)',
      category: 'material',
      shortDesc: 'Bao gồm toàn bộ dạng toán thực tế lãi suất, xác suất, hình không gian và BĐT chọn lọc.',
      unitLabel: 'Bộ sách + PDF',
      retailPriceVnd: 245000,
      wholesaleCostVnd: 80000,
      vatRatePercent: 8,
      stockQty: 185,
      isDigital: false,
      flashSaleActive: false,
      gradeOrScope: 'Lớp 9',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'prod-mat-zpd-bank',
      sku: 'HL-BANK-ZPD',
      name: 'Thư Viện 500 Phiếu Bài Tập Phân Tầng 3 Vùng ZPD (THCS Lớp 6–9)',
      category: 'material',
      shortDesc: 'Tải trọn bộ PDF/Word chuẩn LaTeX, dùng ngay cho tự học tại nhà hoặc giao bài trên lớp.',
      unitLabel: 'Tài khoản 1 năm',
      retailPriceVnd: 450000,
      wholesaleCostVnd: 65000,
      vatRatePercent: 0,
      stockQty: 500,
      isDigital: true,
      flashSaleActive: false,
      gradeOrScope: 'Lớp 6–9',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'prod-mat-casio-guide',
      sku: 'HL-CASIO-PRO',
      name: 'Sổ Tay 108 Thủ Thuật Bấm Máy Tính Khoa Học Phòng Thi THPT & Vào 10',
      category: 'material',
      shortDesc: 'Hướng dẫn thao tác nhanh Casio fx-580VN X, 880BTG và Vinacal 680EX tiết kiệm 40% thời gian.',
      unitLabel: 'Cuốn in màu',
      retailPriceVnd: 149000,
      wholesaleCostVnd: 48000,
      vatRatePercent: 8,
      stockQty: 210,
      isDigital: false,
      flashSaleActive: false,
      gradeOrScope: 'Lớp 8–12',
      active: true,
      updatedAt: nowIso,
    },

    // 3. MOET Calculators (VAT 8%, synced with generated studio images)
    {
      id: 'sku-casio-580vnx',
      sku: 'MT-CASIO-580',
      name: 'Casio fx-580VN X ClassWiz Chính Hãng (Tem Bitex · Bảo Hành 7 Năm)',
      category: 'calculator',
      shortDesc: '521 tính năng chuyên sâu, màn hình độ phân giải cao, được Bộ GD&ĐT cho phép vào phòng thi.',
      unitLabel: 'Máy nguyên hộp',
      retailPriceVnd: 695000,
      wholesaleCostVnd: 540000,
      vatRatePercent: 8,
      stockQty: 42,
      isDigital: false,
      flashSaleActive: true,
      flashSalePriceVnd: 659000,
      gradeOrScope: 'Lớp 6–12 & Đại học',
      imageKey: 'casio580',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'sku-casio-880btg',
      sku: 'MT-CASIO-880',
      name: 'Casio fx-880BTG Thế Hệ Mới ClassWiz (Bảng Tính & QR Đồ Thị)',
      category: 'calculator',
      shortDesc: 'Tích hợp bảng tính Spreadsheet, hộp toán MathBox, phím bấm tròn chống mỏi chuẩn GDPT 2018.',
      unitLabel: 'Máy nguyên hộp',
      retailPriceVnd: 745000,
      wholesaleCostVnd: 585000,
      vatRatePercent: 8,
      stockQty: 28,
      isDigital: false,
      flashSaleActive: false,
      gradeOrScope: 'Lớp 8–12',
      imageKey: 'casio880',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'sku-vinacal-680ex',
      sku: 'MT-VINA-680',
      name: 'Vinacal 680EX Plus Chính Hãng (525 Tính Năng · Bảo Hành 7 Năm)',
      category: 'calculator',
      shortDesc: 'Tìm cực trị Parabol, tìm giới hạn Lim, giải hệ phương trình 4 ẩn cực nhanh, giá tối ưu.',
      unitLabel: 'Máy nguyên hộp',
      retailPriceVnd: 610000,
      wholesaleCostVnd: 465000,
      vatRatePercent: 8,
      stockQty: 35,
      isDigital: false,
      flashSaleActive: false,
      gradeOrScope: 'Lớp 6–12',
      imageKey: 'vinacal680',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'sku-flexio-fx799vn',
      sku: 'MT-FLEX-799',
      name: 'Thiên Long Flexio Fx799VN (Chuyên Hình Học Không Gian & Vào 10)',
      category: 'calculator',
      shortDesc: 'Phím tắt chuyên biệt giải hình học Oxyz, thống kê & phương trình, độ bền cao giá tiết kiệm.',
      unitLabel: 'Máy nguyên hộp',
      retailPriceVnd: 560000,
      wholesaleCostVnd: 420000,
      vatRatePercent: 8,
      stockQty: 22,
      isDigital: false,
      flashSaleActive: false,
      gradeOrScope: 'Lớp 6–12',
      imageKey: 'flexio799',
      active: true,
      updatedAt: nowIso,
    },

    // 4. Teacher Pro SaaS Packages (VAT 0% Software / 10% Support)
    {
      id: 'saas-teacher-pro-month',
      sku: 'SAAS-GV-PRO-M',
      name: 'Gói Giáo Viên Pro Tháng (AI Agent Soạn Đề · Giáo Án · Sổ Điểm & Báo Cáo)',
      category: 'teacher_saas',
      shortDesc: '80 lượt AI Agent/tháng, kho thư viện đề & giáo án riêng, chấm bài online & báo cáo công việc ngày.',
      unitLabel: '1 Tháng / 1 GV',
      retailPriceVnd: 199000,
      wholesaleCostVnd: 32000,
      vatRatePercent: 0,
      stockQty: 999,
      isDigital: true,
      flashSaleActive: true,
      flashSalePriceVnd: 149000,
      gradeOrScope: 'Giáo viên cá nhân',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'saas-teacher-pro-year',
      sku: 'SAAS-GV-PRO-Y',
      name: 'Gói Giáo Viên Pro Trọn Năm (AI Agent + Quản Lý Lớp & Nhật Ký Công Việc)',
      category: 'teacher_saas',
      shortDesc: '1.200 lượt AI/năm, không giới hạn giáo án & đề online, tự xuất báo cáo phụ huynh & kích hoạt Affiliate 8%.',
      unitLabel: '12 Tháng / 1 GV',
      retailPriceVnd: 1690000,
      wholesaleCostVnd: 320000,
      vatRatePercent: 0,
      stockQty: 999,
      isDigital: true,
      flashSaleActive: true,
      flashSalePriceVnd: 1390000,
      gradeOrScope: 'Giáo viên cả năm',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'saas-dept-annual',
      sku: 'SAAS-TOBM-10GV',
      name: 'Gói Tổ Bộ Môn / Trung Tâm (10 Tài Khoản GV · 450 Lượt AI/Tháng)',
      category: 'teacher_saas',
      shortDesc: 'Quản trị kho đề chung, phân bổ định mức AI từng thầy cô, sổ điểm tổng hợp & báo cáo Ban Giám Hiệu.',
      unitLabel: '12 Tháng / 10 GV',
      retailPriceVnd: 4900000,
      wholesaleCostVnd: 1150000,
      vatRatePercent: 0,
      stockQty: 200,
      isDigital: true,
      flashSaleActive: false,
      gradeOrScope: 'Trường học / Trung tâm',
      active: true,
      updatedAt: nowIso,
    },
    {
      id: 'saas-onboarding-setup',
      sku: 'DV-SETUP-GV',
      name: 'Dịch Vụ Huấn Luyện AI Agent Theo Bộ Giáo Án Riêng Của Thầy Cô',
      category: 'teacher_saas',
      shortDesc: 'Đội ngũ kỹ thuật số hóa 30 đề mẫu + phong cách chấm điểm cá nhân hóa cho giáo viên chuyên nghiệp.',
      unitLabel: 'Gói triển khai',
      retailPriceVnd: 850000,
      wholesaleCostVnd: 220000,
      vatRatePercent: 10,
      stockQty: 100,
      isDigital: true,
      flashSaleActive: false,
      gradeOrScope: 'Dịch vụ bổ trợ GV',
      active: true,
      updatedAt: nowIso,
    },
  ];

  const orders: ErpPosOrder[] = [
    {
      id: 'erp-ord-101',
      orderCode: 'TKS-2611-001',
      einvoiceCode: '1C26TKS-0000101',
      channel: 'pos_counter',
      buyerName: 'Chị Nguyễn Thị Lan Anh',
      buyerRole: 'parent',
      buyerPhone: '0903456123',
      buyerEmail: 'lananh.ph@gmail.com',
      studentNameForCourse: 'Nguyễn Minh Quân (Lớp 9A1)',
      shippingAddress: 'Đăng ký tại quầy · Nhận sách & máy tính trực tiếp',
      items: [
        {
          productId: 'prod-course-vao10',
          sku: 'KH-VAO10-VIP',
          name: 'Luyện Thi Toán Vào Lớp 10 Công Lập & Chuyên (Lộ Trình 6 Tháng)',
          category: 'course',
          quantity: 1,
          unitListPriceVnd: 7800000,
          unitSoldPriceVnd: 6990000,
          unitCostVnd: 2600000,
          vatRatePercent: 0,
          lineSubtotalVnd: 6990000,
          lineVatVnd: 0,
        },
        {
          productId: 'sku-casio-580vnx',
          sku: 'MT-CASIO-580',
          name: 'Casio fx-580VN X ClassWiz Chính Hãng (Tem Bitex · Bảo Hành 7 Năm)',
          category: 'calculator',
          quantity: 1,
          unitListPriceVnd: 695000,
          unitSoldPriceVnd: 659000,
          unitCostVnd: 540000,
          vatRatePercent: 8,
          lineSubtotalVnd: 659000,
          lineVatVnd: 52720,
        },
      ],
      subtotalVnd: 7649000,
      campaignCode: 'FLASH-CUOITUAN',
      discountPercent: 0,
      discountVnd: 0,
      vatTotalVnd: 52720,
      shippingFeeVnd: 0,
      grandTotalVnd: 7701720,
      paidAmountVnd: 7701720,
      debtAmountVnd: 0,
      installmentPlan: 'full',
      paymentMethod: 'vietqr',
      paymentRefCode: 'TKS2611001',
      paymentStatus: 'paid',
      fulfillmentStatus: 'enrolled_active',
      wholesaleCostTotalVnd: 3140000,
      affiliateCode: 'AFF-THAYKHOI',
      affiliateOwnerName: 'ThS. Nguyễn Minh Khôi',
      affiliateCommissionVnd: 611920,
      affiliatePaid: true,
      grossProfitVnd: 3897080,
      note: 'Phụ huynh đóng trọn khóa vào 10 + mua kèm máy tính Casio 580 cho con.',
      createdBy: 'Admin Tư Vấn Quầy 1',
      createdAt: isoDaysAgo(2, 9),
      updatedAt: isoDaysAgo(2, 10),
    },
    {
      id: 'erp-ord-102',
      orderCode: 'TKS-2611-002',
      einvoiceCode: '1C26TKS-0000102',
      channel: 'online_store',
      buyerName: 'Thầy Trần Quang Huy',
      buyerRole: 'teacher',
      buyerPhone: '0918224678',
      buyerEmail: 'quanghuy.toan@gmail.com',
      shippingAddress: 'Kích hoạt tài khoản Online · THPT Nguyễn Thượng Hiền',
      items: [
        {
          productId: 'saas-teacher-pro-year',
          sku: 'SAAS-GV-PRO-Y',
          name: 'Gói Giáo Viên Pro Trọn Năm (AI Agent + Quản Lý Lớp & Nhật Ký Công Việc)',
          category: 'teacher_saas',
          quantity: 1,
          unitListPriceVnd: 1690000,
          unitSoldPriceVnd: 1390000,
          unitCostVnd: 320000,
          vatRatePercent: 0,
          lineSubtotalVnd: 1390000,
          lineVatVnd: 0,
        },
        {
          productId: 'saas-onboarding-setup',
          sku: 'DV-SETUP-GV',
          name: 'Dịch Vụ Huấn Luyện AI Agent Theo Bộ Giáo Án Riêng Của Thầy Cô',
          category: 'teacher_saas',
          quantity: 1,
          unitListPriceVnd: 850000,
          unitSoldPriceVnd: 850000,
          unitCostVnd: 220000,
          vatRatePercent: 10,
          lineSubtotalVnd: 850000,
          lineVatVnd: 85000,
        },
      ],
      subtotalVnd: 2240000,
      campaignCode: 'NGAYNHA-2011',
      discountPercent: 10,
      discountVnd: 224000,
      vatTotalVnd: 76500,
      shippingFeeVnd: 0,
      grandTotalVnd: 2092500,
      paidAmountVnd: 2092500,
      debtAmountVnd: 0,
      installmentPlan: 'full',
      paymentMethod: 'vnpay',
      paymentRefCode: 'VNP2611002',
      paymentStatus: 'paid',
      fulfillmentStatus: 'completed',
      wholesaleCostTotalVnd: 540000,
      affiliateCode: '',
      affiliateOwnerName: '',
      affiliateCommissionVnd: 0,
      affiliatePaid: false,
      grossProfitVnd: 1476000,
      note: 'Thanh toán VNPay-QR thành công. Đã mở hạn mức AI 100 lượt/tháng + Nhật ký giáo án.',
      createdBy: 'Hệ thống Online Store',
      createdAt: isoDaysAgo(1, 14),
      updatedAt: isoDaysAgo(1, 14),
    },
    {
      id: 'erp-ord-103',
      orderCode: 'TKS-2611-003',
      einvoiceCode: '1C26TKS-0000103',
      channel: 'zalo_consult',
      buyerName: 'Anh Phạm Văn Đức',
      buyerRole: 'parent',
      buyerPhone: '0987611209',
      buyerEmail: 'ducpham.arch@gmail.com',
      studentNameForCourse: 'Phạm Gia Hân (Lớp 12A3)',
      shippingAddress: 'Tư vấn Zalo OA · Học Online lớp THPT 2026',
      items: [
        {
          productId: 'prod-course-thpt12',
          sku: 'KH-THPT-2026',
          name: 'Tổng Ôn & Luyện Đề Tốt Nghiệp THPT Toán 2025–2026 (Cấu Trúc 3 Phần)',
          category: 'course',
          quantity: 1,
          unitListPriceVnd: 8400000,
          unitSoldPriceVnd: 8400000,
          unitCostVnd: 2850000,
          vatRatePercent: 0,
          lineSubtotalVnd: 8400000,
          lineVatVnd: 0,
        },
        {
          productId: 'prod-mat-thpt30',
          sku: 'HL-THPT-30DE',
          name: 'Bộ 30 Đề Minh Họa THPT Toán 2026 (Sách In + File LaTeX + Đáp Án Video)',
          category: 'material',
          quantity: 1,
          unitListPriceVnd: 290000,
          unitSoldPriceVnd: 239000,
          unitCostVnd: 95000,
          vatRatePercent: 8,
          lineSubtotalVnd: 239000,
          lineVatVnd: 19120,
        },
      ],
      subtotalVnd: 8639000,
      campaignCode: '',
      discountPercent: 0,
      discountVnd: 0,
      vatTotalVnd: 19120,
      shippingFeeVnd: 0,
      grandTotalVnd: 8658120,
      paidAmountVnd: 4500000,
      debtAmountVnd: 4158120,
      installmentPlan: 'installment_2',
      paymentMethod: 'vietqr',
      paymentRefCode: 'TKS2611003',
      paymentStatus: 'partial_debt',
      fulfillmentStatus: 'enrolled_active',
      wholesaleCostTotalVnd: 2945000,
      affiliateCode: 'AFF-PH-MINHANH',
      affiliateOwnerName: 'Chị Lê Minh Ánh (Phụ huynh)',
      affiliateCommissionVnd: 518340,
      affiliatePaid: false,
      grossProfitVnd: 5175660,
      note: 'Đóng học phí 2 đợt: Đợt 1 đã chuyển VietQR 4.500.000đ, đợt 2 thu sau 30 ngày.',
      createdBy: 'Admin Tư Vấn Quầy 1',
      createdAt: isoDaysAgo(1, 16),
      updatedAt: isoDaysAgo(1, 16),
    },
    {
      id: 'erp-ord-104',
      orderCode: 'TKS-2611-004',
      einvoiceCode: '1C26TKS-0000104',
      channel: 'affiliate_link',
      buyerName: 'Em Lê Hoàng Bảo Ngọc',
      buyerRole: 'student',
      buyerPhone: '0932104556',
      buyerEmail: 'baongoc.hs9@gmail.com',
      shippingAddress: '48 Nguyễn Đình Chiểu, Quận 3, TP.HCM',
      items: [
        {
          productId: 'sku-casio-880btg',
          sku: 'MT-CASIO-880',
          name: 'Casio fx-880BTG Thế Hệ Mới ClassWiz (Bảng Tính & QR Đồ Thị)',
          category: 'calculator',
          quantity: 1,
          unitListPriceVnd: 745000,
          unitSoldPriceVnd: 745000,
          unitCostVnd: 585000,
          vatRatePercent: 8,
          lineSubtotalVnd: 745000,
          lineVatVnd: 59600,
        },
        {
          productId: 'prod-mat-casio-guide',
          sku: 'HL-CASIO-PRO',
          name: 'Sổ Tay 108 Thủ Thuật Bấm Máy Tính Khoa Học Phòng Thi THPT & Vào 10',
          category: 'material',
          quantity: 1,
          unitListPriceVnd: 149000,
          unitSoldPriceVnd: 149000,
          unitCostVnd: 48000,
          vatRatePercent: 8,
          lineSubtotalVnd: 149000,
          lineVatVnd: 11920,
        },
      ],
      subtotalVnd: 894000,
      campaignCode: 'HS-GIOI12',
      discountPercent: 12,
      discountVnd: 107280,
      vatTotalVnd: 62938,
      shippingFeeVnd: 30000,
      grandTotalVnd: 879658,
      paidAmountVnd: 0,
      debtAmountVnd: 879658,
      installmentPlan: 'full',
      paymentMethod: 'cash_cod',
      paymentRefCode: 'COD2611004',
      paymentStatus: 'pending_verify',
      fulfillmentStatus: 'shipping',
      wholesaleCostTotalVnd: 633000,
      affiliateCode: 'AFF-HS-MINHAN',
      affiliateOwnerName: 'Nguyễn Minh An (HS Giỏi Lớp 8)',
      affiliateCommissionVnd: 39336,
      affiliatePaid: false,
      grossProfitVnd: 114384,
      note: 'Đơn COD đang giao qua GHTK · Mã giảm Học sinh giỏi 12% + Link Affiliate HS.',
      createdBy: 'Hệ thống Online Store',
      createdAt: isoDaysAgo(0, 8),
      updatedAt: isoDaysAgo(0, 9),
    },
    {
      id: 'erp-ord-105',
      orderCode: 'TKS-2611-005',
      einvoiceCode: '1C26TKS-0000105',
      channel: 'online_store',
      buyerName: 'Cô Đỗ Thị Thanh Mai',
      buyerRole: 'teacher',
      buyerPhone: '0974551290',
      buyerEmail: 'thanhmai.toan@thcsleloi.edu.vn',
      shippingAddress: 'Tổ Toán · Trường THCS Lê Lợi, Hà Nội',
      items: [
        {
          productId: 'saas-dept-annual',
          sku: 'SAAS-TOBM-10GV',
          name: 'Gói Tổ Bộ Môn / Trung Tâm (10 Tài Khoản GV · 450 Lượt AI/Tháng)',
          category: 'teacher_saas',
          quantity: 1,
          unitListPriceVnd: 4900000,
          unitSoldPriceVnd: 4900000,
          unitCostVnd: 1150000,
          vatRatePercent: 0,
          lineSubtotalVnd: 4900000,
          lineVatVnd: 0,
        },
      ],
      subtotalVnd: 4900000,
      campaignCode: '',
      discountPercent: 0,
      discountVnd: 0,
      vatTotalVnd: 0,
      shippingFeeVnd: 0,
      grandTotalVnd: 4900000,
      paidAmountVnd: 0,
      debtAmountVnd: 4900000,
      installmentPlan: 'full',
      paymentMethod: 'vietqr',
      paymentRefCode: 'TKS2611005',
      paymentStatus: 'pending_verify',
      fulfillmentStatus: 'packing',
      wholesaleCostTotalVnd: 1150000,
      affiliateCode: 'AFF-THAYKHOI',
      affiliateOwnerName: 'ThS. Nguyễn Minh Khôi',
      affiliateCommissionVnd: 392000,
      affiliatePaid: false,
      grossProfitVnd: 3358000,
      note: 'Tổ trưởng bộ môn đã tạo lệnh chuyển khoản VietQR — Chờ Kế toán bấm Xác nhận tiền về.',
      createdBy: 'Hệ thống Online Store',
      createdAt: isoDaysAgo(0, 10),
      updatedAt: isoDaysAgo(0, 10),
    },
    {
      id: 'erp-ord-106',
      orderCode: 'TKS-2611-006',
      einvoiceCode: '1C26TKS-0000106',
      channel: 'online_store',
      buyerName: 'Chị Võ Thị Thu Hương',
      buyerRole: 'parent',
      buyerPhone: '0909887321',
      buyerEmail: 'thuhuong.vo@gmail.com',
      studentNameForCourse: 'Trần Gia Bảo (Lớp 7B)',
      shippingAddress: 'Thanh toán Ví MoMo Online',
      items: [
        {
          productId: 'prod-course-zpd67',
          sku: 'KH-ZPD-67',
          name: 'Khóa Toán Tư Duy ZPD Khối 6–7 (3 Tháng · 24 Buổi)',
          category: 'course',
          quantity: 1,
          unitListPriceVnd: 3600000,
          unitSoldPriceVnd: 3150000,
          unitCostVnd: 1250000,
          vatRatePercent: 0,
          lineSubtotalVnd: 3150000,
          lineVatVnd: 0,
        },
        {
          productId: 'prod-mat-zpd-bank',
          sku: 'HL-BANK-ZPD',
          name: 'Thư Viện 500 Phiếu Bài Tập Phân Tầng 3 Vùng ZPD (THCS Lớp 6–9)',
          category: 'material',
          quantity: 1,
          unitListPriceVnd: 450000,
          unitSoldPriceVnd: 450000,
          unitCostVnd: 65000,
          vatRatePercent: 0,
          lineSubtotalVnd: 450000,
          lineVatVnd: 0,
        },
      ],
      subtotalVnd: 3600000,
      campaignCode: 'FLASH-CUOITUAN',
      discountPercent: 0,
      discountVnd: 0,
      vatTotalVnd: 0,
      shippingFeeVnd: 0,
      grandTotalVnd: 3600000,
      paidAmountVnd: 3600000,
      debtAmountVnd: 0,
      installmentPlan: 'full',
      paymentMethod: 'momo',
      paymentRefCode: 'MOMO2611006',
      paymentStatus: 'paid',
      fulfillmentStatus: 'enrolled_active',
      wholesaleCostTotalVnd: 1315000,
      affiliateCode: 'AFF-PH-MINHANH',
      affiliateOwnerName: 'Chị Lê Minh Ánh (Phụ huynh)',
      affiliateCommissionVnd: 216000,
      affiliatePaid: true,
      grossProfitVnd: 2069000,
      note: 'Thanh toán MoMo thành công · Đã cấp quyền vào phòng học ZPD Lớp 7 & kho phiếu bài tập.',
      createdBy: 'Hệ thống Online Store',
      createdAt: isoDaysAgo(4, 19),
      updatedAt: isoDaysAgo(4, 19),
    },
    {
      id: 'erp-ord-107',
      orderCode: 'TKS-2611-007',
      einvoiceCode: '1C26TKS-0000107',
      channel: 'pos_counter',
      buyerName: 'Thầy Ngô Văn Bình',
      buyerRole: 'teacher',
      buyerPhone: '0945112889',
      buyerEmail: 'ngovanbinh.math@gmail.com',
      shippingAddress: 'Giao về Trường THCS Nguyễn Du, Đà Nẵng',
      items: [
        {
          productId: 'sku-casio-580vnx',
          sku: 'MT-CASIO-580',
          name: 'Casio fx-580VN X ClassWiz Chính Hãng (Tem Bitex · Bảo Hành 7 Năm)',
          category: 'calculator',
          quantity: 4,
          unitListPriceVnd: 695000,
          unitSoldPriceVnd: 659000,
          unitCostVnd: 540000,
          vatRatePercent: 8,
          lineSubtotalVnd: 2636000,
          lineVatVnd: 210880,
        },
        {
          productId: 'sku-vinacal-680ex',
          sku: 'MT-VINA-680',
          name: 'Vinacal 680EX Plus Chính Hãng (525 Tính Năng · Bảo Hành 7 Năm)',
          category: 'calculator',
          quantity: 2,
          unitListPriceVnd: 610000,
          unitSoldPriceVnd: 610000,
          unitCostVnd: 465000,
          vatRatePercent: 8,
          lineSubtotalVnd: 1220000,
          lineVatVnd: 97600,
        },
      ],
      subtotalVnd: 3856000,
      campaignCode: 'COMBO-LOP15',
      discountPercent: 15,
      discountVnd: 578400,
      vatTotalVnd: 262208,
      shippingFeeVnd: 0,
      grandTotalVnd: 3539808,
      paidAmountVnd: 3539808,
      debtAmountVnd: 0,
      installmentPlan: 'full',
      paymentMethod: 'zalopay',
      paymentRefCode: 'ZLP2611007',
      paymentStatus: 'paid',
      fulfillmentStatus: 'completed',
      wholesaleCostTotalVnd: 3090000,
      affiliateCode: '',
      affiliateOwnerName: '',
      affiliateCommissionVnd: 0,
      affiliatePaid: false,
      grossProfitVnd: 187600,
      note: 'Đơn đặt combo 6 máy tính cho nhóm lớp thi HSG, miễn phí vận chuyển.',
      createdBy: 'Admin Quầy POS',
      createdAt: isoDaysAgo(7, 11),
      updatedAt: isoDaysAgo(6, 15),
    },
    {
      id: 'erp-ord-108',
      orderCode: 'TKS-2610-018',
      einvoiceCode: '1C26TKS-0000088',
      channel: 'pos_counter',
      buyerName: 'Anh Hoàng Quốc Việt',
      buyerRole: 'parent',
      buyerPhone: '0912334789',
      buyerEmail: 'quocviet.hoang@gmail.com',
      studentNameForCourse: 'Hoàng Nhật Nam (Lớp 8A2)',
      shippingAddress: 'Thanh toán tiền mặt tại quầy trung tâm',
      items: [
        {
          productId: 'prod-course-1on1',
          sku: 'KH-MENTOR-11',
          name: 'Gói Kèm Cặp 1-1 Phục Hồi Gốc & Bứt Phá ZPD (12 Buổi)',
          category: 'course',
          quantity: 1,
          unitListPriceVnd: 5400000,
          unitSoldPriceVnd: 5400000,
          unitCostVnd: 2400000,
          vatRatePercent: 0,
          lineSubtotalVnd: 5400000,
          lineVatVnd: 0,
        },
      ],
      subtotalVnd: 5400000,
      campaignCode: '',
      discountPercent: 0,
      discountVnd: 0,
      vatTotalVnd: 0,
      shippingFeeVnd: 0,
      grandTotalVnd: 5400000,
      paidAmountVnd: 5400000,
      debtAmountVnd: 0,
      installmentPlan: 'full',
      paymentMethod: 'cash_cod',
      paymentRefCode: 'CASH2610018',
      paymentStatus: 'paid',
      fulfillmentStatus: 'enrolled_active',
      wholesaleCostTotalVnd: 2400000,
      affiliateCode: '',
      affiliateOwnerName: '',
      affiliateCommissionVnd: 0,
      affiliatePaid: false,
      grossProfitVnd: 3000000,
      note: 'Thu tiền mặt tại quầy, đã in phiếu thu liên 2 giao phụ huynh.',
      createdBy: 'Admin Quầy POS',
      createdAt: isoDaysAgo(18, 17),
      updatedAt: isoDaysAgo(18, 17),
    },
    {
      id: 'erp-ord-109',
      orderCode: 'TKS-2610-019',
      einvoiceCode: '1C26TKS-0000089',
      channel: 'online_store',
      buyerName: 'Cô Nguyễn Thu Trang',
      buyerRole: 'teacher',
      buyerPhone: '0966823110',
      buyerEmail: 'thutrang.math@gmail.com',
      shippingAddress: 'Kích hoạt SaaS Online',
      items: [
        {
          productId: 'saas-teacher-pro-month',
          sku: 'SAAS-GV-PRO-M',
          name: 'Gói Giáo Viên Pro Tháng (AI Agent Soạn Đề · Giáo Án · Sổ Điểm & Báo Cáo)',
          category: 'teacher_saas',
          quantity: 3,
          unitListPriceVnd: 199000,
          unitSoldPriceVnd: 149000,
          unitCostVnd: 32000,
          vatRatePercent: 0,
          lineSubtotalVnd: 447000,
          lineVatVnd: 0,
        },
      ],
      subtotalVnd: 447000,
      campaignCode: 'FLASH-CUOITUAN',
      discountPercent: 0,
      discountVnd: 0,
      vatTotalVnd: 0,
      shippingFeeVnd: 0,
      grandTotalVnd: 447000,
      paidAmountVnd: 447000,
      debtAmountVnd: 0,
      installmentPlan: 'full',
      paymentMethod: 'momo',
      paymentRefCode: 'MOMO2610019',
      paymentStatus: 'paid',
      fulfillmentStatus: 'completed',
      wholesaleCostTotalVnd: 96000,
      affiliateCode: 'AFF-CO-HANH',
      affiliateOwnerName: 'Cô Phạm Hồng Hạnh',
      affiliateCommissionVnd: 35760,
      affiliatePaid: true,
      grossProfitVnd: 315240,
      note: 'Gia hạn 3 tháng gói Giáo viên Pro qua ví MoMo.',
      createdBy: 'Hệ thống Online Store',
      createdAt: isoDaysAgo(24, 20),
      updatedAt: isoDaysAgo(24, 20),
    },
    {
      id: 'erp-ord-110',
      orderCode: 'TKS-2610-020',
      einvoiceCode: '1C26TKS-0000090',
      channel: 'zalo_consult',
      buyerName: 'Chị Bùi Thị Mỹ Linh',
      buyerRole: 'parent',
      buyerPhone: '0908441239',
      buyerEmail: 'mylinh.bui@gmail.com',
      studentNameForCourse: 'Bùi Khánh Vy (Lớp 8C)',
      shippingAddress: '112 Lý Thường Kiệt, Quận 10, TP.HCM',
      items: [
        {
          productId: 'prod-course-zpd8',
          sku: 'KH-ZPD-08',
          name: 'Khóa Toán Chuyên Sâu ZPD Lớp 8 (Hằng Đẳng Thức & Hình Học)',
          category: 'course',
          quantity: 1,
          unitListPriceVnd: 3900000,
          unitSoldPriceVnd: 3900000,
          unitCostVnd: 1350000,
          vatRatePercent: 0,
          lineSubtotalVnd: 3900000,
          lineVatVnd: 0,
        },
        {
          productId: 'prod-mat-vao10',
          sku: 'HL-VAO10-25DE',
          name: 'Cẩm Nang 25 Chuyên Đề & Đề Thi Vào 10 Toán (GDPT 2018)',
          category: 'material',
          quantity: 2,
          unitListPriceVnd: 245000,
          unitSoldPriceVnd: 245000,
          unitCostVnd: 80000,
          vatRatePercent: 8,
          lineSubtotalVnd: 490000,
          lineVatVnd: 39200,
        },
      ],
      subtotalVnd: 4390000,
      campaignCode: 'TET-KHAISANG',
      discountPercent: 8,
      discountVnd: 351200,
      vatTotalVnd: 36064,
      shippingFeeVnd: 0,
      grandTotalVnd: 4074864,
      paidAmountVnd: 4074864,
      debtAmountVnd: 0,
      installmentPlan: 'full',
      paymentMethod: 'vietqr',
      paymentRefCode: 'TKS2610020',
      paymentStatus: 'paid',
      fulfillmentStatus: 'enrolled_active',
      wholesaleCostTotalVnd: 1510000,
      affiliateCode: '',
      affiliateOwnerName: '',
      affiliateCommissionVnd: 0,
      affiliatePaid: false,
      grossProfitVnd: 2528800,
      note: 'Khách cũ tái tục khóa mới và mua thêm 2 bộ cẩm nang ôn thi.',
      createdBy: 'Admin Tư Vấn Quầy 2',
      createdAt: isoDaysAgo(35, 11),
      updatedAt: isoDaysAgo(35, 12),
    },
    {
      id: 'erp-ord-111',
      orderCode: 'TKS-2609-011',
      einvoiceCode: '1C26TKS-0000071',
      channel: 'pos_counter',
      buyerName: 'Anh Đặng Minh Trí',
      buyerRole: 'parent',
      buyerPhone: '0938775612',
      buyerEmail: 'minhtri.dang@gmail.com',
      studentNameForCourse: 'Đặng Tuấn Kiệt (Lớp 12A1)',
      shippingAddress: 'Đăng ký tại trung tâm · Thanh toán VNPay',
      items: [
        {
          productId: 'prod-course-thpt12',
          sku: 'KH-THPT-2026',
          name: 'Tổng Ôn & Luyện Đề Tốt Nghiệp THPT Toán 2025–2026 (Cấu Trúc 3 Phần)',
          category: 'course',
          quantity: 1,
          unitListPriceVnd: 8400000,
          unitSoldPriceVnd: 8400000,
          unitCostVnd: 2850000,
          vatRatePercent: 0,
          lineSubtotalVnd: 8400000,
          lineVatVnd: 0,
        },
      ],
      subtotalVnd: 8400000,
      campaignCode: '',
      discountPercent: 0,
      discountVnd: 0,
      vatTotalVnd: 0,
      shippingFeeVnd: 0,
      grandTotalVnd: 8400000,
      paidAmountVnd: 8400000,
      debtAmountVnd: 0,
      installmentPlan: 'full',
      paymentMethod: 'vnpay',
      paymentRefCode: 'VNP2609011',
      paymentStatus: 'paid',
      fulfillmentStatus: 'enrolled_active',
      wholesaleCostTotalVnd: 2850000,
      affiliateCode: 'AFF-THAYKHOI',
      affiliateOwnerName: 'ThS. Nguyễn Minh Khôi',
      affiliateCommissionVnd: 672000,
      affiliatePaid: true,
      grossProfitVnd: 4878000,
      note: 'Đơn ghi danh đầu kỳ tháng trước.',
      createdBy: 'Admin Quầy POS',
      createdAt: isoDaysAgo(48, 10),
      updatedAt: isoDaysAgo(48, 10),
    },
    {
      id: 'erp-ord-112',
      orderCode: 'TKS-2609-012',
      einvoiceCode: '1C26TKS-0000072',
      channel: 'online_store',
      buyerName: 'Em Trần Quốc Bảo',
      buyerRole: 'student',
      buyerPhone: '0971239800',
      buyerEmail: 'quocbao.hs11@gmail.com',
      shippingAddress: '205 Cách Mạng Tháng 8, TP.HCM',
      items: [
        {
          productId: 'sku-flexio-fx799vn',
          sku: 'MT-FLEX-799',
          name: 'Thiên Long Flexio Fx799VN (Chuyên Hình Học Không Gian & Vào 10)',
          category: 'calculator',
          quantity: 2,
          unitListPriceVnd: 560000,
          unitSoldPriceVnd: 560000,
          unitCostVnd: 420000,
          vatRatePercent: 8,
          lineSubtotalVnd: 1120000,
          lineVatVnd: 89600,
        },
      ],
      subtotalVnd: 1120000,
      campaignCode: '',
      discountPercent: 0,
      discountVnd: 0,
      vatTotalVnd: 89600,
      shippingFeeVnd: 0,
      grandTotalVnd: 1209600,
      paidAmountVnd: 1209600,
      debtAmountVnd: 0,
      installmentPlan: 'full',
      paymentMethod: 'zalopay',
      paymentRefCode: 'ZLP2609012',
      paymentStatus: 'paid',
      fulfillmentStatus: 'completed',
      wholesaleCostTotalVnd: 840000,
      affiliateCode: 'AFF-HS-MINHAN',
      affiliateOwnerName: 'Nguyễn Minh An (HS Giỏi Lớp 8)',
      affiliateCommissionVnd: 56000,
      affiliatePaid: true,
      grossProfitVnd: 224000,
      note: 'Giao thành công cho nhóm 2 bạn học sinh.',
      createdBy: 'Hệ thống Online Store',
      createdAt: isoDaysAgo(62, 15),
      updatedAt: isoDaysAgo(60, 11),
    },
  ];

  const cashbook: ErpCashbookEntry[] = [
    // Incomes linked to paid orders
    {
      id: 'cb-in-01',
      voucherCode: 'PT-2611-001',
      type: 'income',
      category: 'tuition_course',
      paymentMethod: 'vietqr',
      amountVnd: 7701720,
      relatedOrderCode: 'TKS-2611-001',
      counterparty: 'Chị Nguyễn Thị Lan Anh',
      note: 'Thu trọn gói Khóa Vào 10 + Casio 580VN X (VietQR).',
      recordedBy: 'Admin Quầy POS',
      occurredAt: isoDaysAgo(2, 10),
    },
    {
      id: 'cb-in-02',
      voucherCode: 'PT-2611-002',
      type: 'income',
      category: 'teacher_saas',
      paymentMethod: 'vnpay',
      amountVnd: 2092500,
      relatedOrderCode: 'TKS-2611-002',
      counterparty: 'Thầy Trần Quang Huy',
      note: 'Thu gói Giáo viên Pro Trọn năm + Setup AI Agent (VNPay).',
      recordedBy: 'Hệ thống Online',
      occurredAt: isoDaysAgo(1, 14),
    },
    {
      id: 'cb-in-03',
      voucherCode: 'PT-2611-003',
      type: 'income',
      category: 'tuition_course',
      paymentMethod: 'vietqr',
      amountVnd: 4500000,
      relatedOrderCode: 'TKS-2611-003',
      counterparty: 'Anh Phạm Văn Đức',
      note: 'Thu học phí đợt 1/2 Khóa THPT 2026 (Còn công nợ 4.158.120đ).',
      recordedBy: 'Admin Tư Vấn',
      occurredAt: isoDaysAgo(1, 16),
    },
    {
      id: 'cb-in-04',
      voucherCode: 'PT-2611-004',
      type: 'income',
      category: 'tuition_course',
      paymentMethod: 'momo',
      amountVnd: 3600000,
      relatedOrderCode: 'TKS-2611-006',
      counterparty: 'Chị Võ Thị Thu Hương',
      note: 'Thu khóa Toán ZPD 6–7 + Ngân hàng 500 phiếu bài tập (MoMo).',
      recordedBy: 'Hệ thống Online',
      occurredAt: isoDaysAgo(4, 19),
    },
    {
      id: 'cb-in-05',
      voucherCode: 'PT-2611-005',
      type: 'income',
      category: 'calculator_pos',
      paymentMethod: 'zalopay',
      amountVnd: 3539808,
      relatedOrderCode: 'TKS-2611-007',
      counterparty: 'Thầy Ngô Văn Bình',
      note: 'Thu combo 6 máy tính GD&ĐT lớp chuyên (ZaloPay).',
      recordedBy: 'Admin Quầy POS',
      occurredAt: isoDaysAgo(7, 11),
    },
    {
      id: 'cb-in-06',
      voucherCode: 'PT-2610-018',
      type: 'income',
      category: 'tuition_course',
      paymentMethod: 'cash_cod',
      amountVnd: 5400000,
      relatedOrderCode: 'TKS-2610-018',
      counterparty: 'Anh Hoàng Quốc Việt',
      note: 'Thu tiền mặt gói Kèm 1-1 ZPD 12 buổi.',
      recordedBy: 'Kế toán Thu Ngân',
      occurredAt: isoDaysAgo(18, 17),
    },
    {
      id: 'cb-in-07',
      voucherCode: 'PT-2610-019',
      type: 'income',
      category: 'teacher_saas',
      paymentMethod: 'momo',
      amountVnd: 447000,
      relatedOrderCode: 'TKS-2610-019',
      counterparty: 'Cô Nguyễn Thu Trang',
      note: 'Thu gia hạn 3 tháng AI Agent Giáo viên Pro.',
      recordedBy: 'Hệ thống Online',
      occurredAt: isoDaysAgo(24, 20),
    },
    {
      id: 'cb-in-08',
      voucherCode: 'PT-2610-020',
      type: 'income',
      category: 'tuition_course',
      paymentMethod: 'vietqr',
      amountVnd: 4074864,
      relatedOrderCode: 'TKS-2610-020',
      counterparty: 'Chị Bùi Thị Mỹ Linh',
      note: 'Thu Khóa Toán 8 ZPD + 2 bộ Cẩm nang ôn thi.',
      recordedBy: 'Admin Tư Vấn',
      occurredAt: isoDaysAgo(35, 12),
    },
    {
      id: 'cb-in-09',
      voucherCode: 'PT-2609-011',
      type: 'income',
      category: 'tuition_course',
      paymentMethod: 'vnpay',
      amountVnd: 8400000,
      relatedOrderCode: 'TKS-2609-011',
      counterparty: 'Anh Đặng Minh Trí',
      note: 'Thu trọn khóa THPT 2026 (VNPay).',
      recordedBy: 'Admin Quầy POS',
      occurredAt: isoDaysAgo(48, 10),
    },
    {
      id: 'cb-in-10',
      voucherCode: 'PT-2609-012',
      type: 'income',
      category: 'calculator_pos',
      paymentMethod: 'zalopay',
      amountVnd: 1209600,
      relatedOrderCode: 'TKS-2609-012',
      counterparty: 'Em Trần Quốc Bảo',
      note: 'Thu 2 máy Flexio Fx799VN (ZaloPay).',
      recordedBy: 'Hệ thống Online',
      occurredAt: isoDaysAgo(62, 15),
    },

    // Operating Expenses (Realistic Vietnam EdTech Center)
    {
      id: 'cb-ex-01',
      voucherCode: 'PC-2611-001',
      type: 'expense',
      category: 'inventory_purchase',
      paymentMethod: 'vietqr',
      amountVnd: 6200000,
      counterparty: 'NPP Bitex Casio & Thiên Long',
      note: 'Nhập lô 10 máy Casio 580VN X + 4 bộ sách in đề thi.',
      recordedBy: 'Kế toán trưởng',
      occurredAt: isoDaysAgo(8, 14),
    },
    {
      id: 'cb-ex-02',
      voucherCode: 'PC-2611-002',
      type: 'expense',
      category: 'api_wholesale',
      paymentMethod: 'vnpay',
      amountVnd: 1450000,
      counterparty: 'Google Cloud / Gemini API Sỉ',
      note: 'Thanh toán định mức API AI Agent soạn đề & chấm bài toàn trung tâm tháng này.',
      recordedBy: 'SuperAdmin',
      occurredAt: isoDaysAgo(5, 9),
    },
    {
      id: 'cb-ex-03',
      voucherCode: 'PC-2611-003',
      type: 'expense',
      category: 'marketing_ads',
      paymentMethod: 'vnpay',
      amountVnd: 2800000,
      counterparty: 'Meta Ads & Zalo Ads OA',
      note: 'Chi ngân sách quảng cáo chiến dịch Flash Sale & Tuyển sinh Vào 10.',
      recordedBy: 'Admin Marketing',
      occurredAt: isoDaysAgo(3, 11),
    },
    {
      id: 'cb-ex-04',
      voucherCode: 'PC-2611-004',
      type: 'expense',
      category: 'affiliate_payout',
      paymentMethod: 'vietqr',
      amountVnd: 1591680,
      counterparty: 'Đối tác Affiliate (Thầy Khôi · Chị Minh Ánh · Cô Hạnh · HS Minh An)',
      note: 'Chi trả hoa hồng giới thiệu kỳ đối soát tháng 11.',
      recordedBy: 'Kế toán trưởng',
      occurredAt: isoDaysAgo(2, 16),
    },
    {
      id: 'cb-ex-05',
      voucherCode: 'PC-2610-008',
      type: 'expense',
      category: 'teacher_payroll',
      paymentMethod: 'vietqr',
      amountVnd: 5800000,
      counterparty: 'Đội ngũ Giáo viên Đứng lớp ZPD',
      note: 'Chi thù lao giảng dạy & chấm bài kiểm tra online kỳ trước.',
      recordedBy: 'Kế toán trưởng',
      occurredAt: isoDaysAgo(20, 15),
    },
    {
      id: 'cb-ex-06',
      voucherCode: 'PC-2609-005',
      type: 'expense',
      category: 'operating_rent',
      paymentMethod: 'vietqr',
      amountVnd: 3200000,
      counterparty: 'Hạ tầng Cloud · Domain · Phòng Studio Ghi hình',
      note: 'Chi phí vận hành hệ thống phòng học đa bảng & lưu trữ video.',
      recordedBy: 'SuperAdmin',
      occurredAt: isoDaysAgo(42, 10),
    },
  ];

  const campaigns: ErpMarketingCampaign[] = [
    {
      id: 'camp-flash-weekend',
      code: 'FLASH-CUOITUAN',
      kind: 'flash_sale',
      title: 'Flash Sale Cuối Tuần · Khai Sáng Học Kỳ Mới',
      subtitle: 'Giảm trực tiếp đến 810.000đ khóa Vào 10, Casio 580VN X chỉ 659k & Gói GV Pro 149k/tháng.',
      discountPercent: 10,
      minOrderVnd: 149000,
      maxUses: 50,
      usedCount: 19,
      applicableCategories: ['course', 'material', 'calculator', 'teacher_saas'],
      startsAt: isoDaysAgo(1, 8),
      endsAt: isoDaysAgo(-3, 23),
      bannerEnabled: true,
      active: true,
      adSpendVnd: 1500000,
      attributedRevenueVnd: 11696000,
      clicksCount: 412,
      socialShareCaption:
        '🔥 FLASH SALE CUỐI TUẦN TẠI TOÁN HỌC KHAI SÁNG: Khóa Luyện thi Vào 10 giảm ngay 810k, Casio 580VN X chính hãng 659k & Gói AI Soạn Đề cho Thầy Cô chỉ 149k! Nhập mã FLASH-CUOITUAN tại toankhaisang.app',
    },
    {
      id: 'camp-tet-2026',
      code: 'TET-KHAISANG',
      kind: 'holiday_tet',
      title: 'Ưu Đãi Lễ Tết & Khai Xuân Học Giỏi (Lì Xì 8%)',
      subtitle: 'Tặng lì xì 8% học phí khóa 3–6 tháng + tặng kèm Sổ tay 108 thủ thuật bấm máy Casio.',
      discountPercent: 8,
      minOrderVnd: 500000,
      maxUses: 120,
      usedCount: 34,
      applicableCategories: ['course', 'material'],
      startsAt: isoDaysAgo(40, 8),
      endsAt: isoDaysAgo(-45, 23),
      bannerEnabled: false,
      active: true,
      adSpendVnd: 1300000,
      attributedRevenueVnd: 14250000,
      clicksCount: 528,
      socialShareCaption:
        '🧧 LÌ XÌ KHAI XUÂN TOÁN HỌC KHAI SÁNG: Nhập mã TET-KHAISANG giảm ngay 8% học phí lớp Toán ZPD & nhận ngay Sổ tay bấm máy Casio 580/880!',
    },
    {
      id: 'camp-2011-teacher',
      code: 'NGAYNHA-2011',
      kind: 'holiday_tet',
      title: 'Tri Ân Nhà Giáo 20/11 · Trợ Giá 10% Gói AI Agent Giáo Viên',
      subtitle: 'Dành riêng cho Thầy Cô đăng ký gói AI Soạn đề chuẩn Bộ GD&ĐT & Nhật ký giáo án online.',
      discountPercent: 10,
      minOrderVnd: 150000,
      maxUses: 100,
      usedCount: 27,
      applicableCategories: ['teacher_saas', 'calculator'],
      startsAt: isoDaysAgo(15, 0),
      endsAt: isoDaysAgo(-20, 23),
      bannerEnabled: false,
      active: true,
      adSpendVnd: 600000,
      attributedRevenueVnd: 6890000,
      clicksCount: 245,
      socialShareCaption:
        '🎓 TRI ÂN THẦY CÔ: Giảm 10% trọn bộ AI Agent Soạn Đề Toán chuẩn Bộ GD&ĐT + Quản lý sổ điểm & giáo án online với mã NGAYNHA-2011.',
    },
    {
      id: 'camp-combo-class',
      code: 'COMBO-LOP15',
      kind: 'ad_banner',
      title: 'Combo Nhóm Lớp Từ 3 Máy Tính / 3 Học Sinh · Giảm 15%',
      subtitle: 'Ưu đãi đặc biệt khi lớp trưởng, thầy cô hoặc nhóm phụ huynh đặt chung qua POS.',
      discountPercent: 15,
      minOrderVnd: 1500000,
      maxUses: 60,
      usedCount: 11,
      applicableCategories: ['calculator', 'material', 'course'],
      startsAt: isoDaysAgo(30, 0),
      endsAt: isoDaysAgo(-60, 23),
      bannerEnabled: false,
      active: true,
      adSpendVnd: 450000,
      attributedRevenueVnd: 7420000,
      clicksCount: 186,
      socialShareCaption:
        '📚 RỦ BẠN CÙNG HỌC — NHẬN NGAY ƯU ĐÃI 15%: Đặt chung từ 3 máy tính Casio/Vinacal hoặc đăng ký nhóm 3 học sinh nhập mã COMBO-LOP15!',
    },
    {
      id: 'camp-hs-gioi',
      code: 'HS-GIOI12',
      kind: 'social_referral',
      title: 'Học Bổng Học Sinh Giỏi & Chia Sẻ Bảng Điểm MXH (-12%)',
      subtitle: 'Học sinh chia sẻ thành tích ZPD lên Facebook/Zalo nhận ngay mã giảm 12% học liệu & máy tính.',
      discountPercent: 12,
      minOrderVnd: 200000,
      maxUses: 200,
      usedCount: 41,
      applicableCategories: ['calculator', 'material'],
      startsAt: isoDaysAgo(45, 0),
      endsAt: isoDaysAgo(-90, 23),
      bannerEnabled: false,
      active: true,
      adSpendVnd: 200000,
      attributedRevenueVnd: 5180000,
      clicksCount: 390,
      socialShareCaption:
        '🏅 KHOE THÀNH TÍCH TOÁN KHAI SÁNG — NHẬN MÃ HS-GIOI12 GIẢM 12% máy tính phòng thi và bộ đề chuyên sâu!',
    },
  ];

  const affiliates: ErpAffiliatePartner[] = [
    {
      code: 'AFF-THAYKHOI',
      ownerName: 'ThS. Nguyễn Minh Khôi',
      ownerEmail: 'thaykhoi.tks@gmail.com',
      ownerPhone: '0901234567',
      ownerRole: 'teacher',
      commissionRatePercent: 8,
      clicksCount: 164,
      ordersCount: 6,
      totalRevenueVnd: 20949000,
      totalCommissionVnd: 1675920,
      paidCommissionVnd: 1283920,
      createdAt: isoDaysAgo(55, 9),
    },
    {
      code: 'AFF-PH-MINHANH',
      ownerName: 'Chị Lê Minh Ánh (Phụ huynh)',
      ownerEmail: 'minhanh.parent@gmail.com',
      ownerPhone: '0913882411',
      ownerRole: 'parent',
      commissionRatePercent: 6,
      clicksCount: 92,
      ordersCount: 4,
      totalRevenueVnd: 12239000,
      totalCommissionVnd: 734340,
      paidCommissionVnd: 216000,
      createdAt: isoDaysAgo(32, 11),
    },
    {
      code: 'AFF-HS-MINHAN',
      ownerName: 'Nguyễn Minh An (HS Giỏi Lớp 8)',
      ownerEmail: 'minhan.hs8@gmail.com',
      ownerPhone: '0934998120',
      ownerRole: 'student',
      commissionRatePercent: 5,
      clicksCount: 78,
      ordersCount: 3,
      totalRevenueVnd: 1906720,
      totalCommissionVnd: 95336,
      paidCommissionVnd: 56000,
      createdAt: isoDaysAgo(65, 14),
    },
    {
      code: 'AFF-CO-HANH',
      ownerName: 'Cô Phạm Hồng Hạnh',
      ownerEmail: 'honghanh.toan@gmail.com',
      ownerPhone: '0988712345',
      ownerRole: 'teacher',
      commissionRatePercent: 8,
      clicksCount: 54,
      ordersCount: 2,
      totalRevenueVnd: 2837000,
      totalCommissionVnd: 226960,
      paidCommissionVnd: 35760,
      createdAt: isoDaysAgo(28, 10),
    },
  ];

  const teacherLessonPlans: TeacherLessonPlanItem[] = [
    {
      id: 'lp-01',
      teacherEmail: 'thaykhoi.tks@gmail.com',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      title: 'Giáo án ZPD: Phương Trình Quy Về Bậc Nhất & Bài Toán Thực Tế',
      grade: 'Lớp 8',
      topic: 'Đại số · Phương trình',
      zpdFocus: 'Vùng 1 (cơ bản) → Vùng 2 (đặt ẩn phụ) → Vùng 3 (toán chuyển động thực tế)',
      sessionsCount: 4,
      linkedExamTitle: 'Đề Chẩn Đoán ZPD: Phương Trình & Hàm Số (Online)',
      status: 'teaching',
      updatedAt: isoDaysAgo(1, 9),
    },
    {
      id: 'lp-02',
      teacherEmail: 'quanghuy.toan@gmail.com',
      teacherName: 'Thầy Trần Quang Huy',
      title: 'Giáo án Chuyên Đề: Hệ Thức Vi-ét & Tham Số m Thi Vào 10',
      grade: 'Lớp 9',
      topic: 'Ôn thi Vào 10 GDPT 2018',
      zpdFocus: 'Kỹ thuật xử lý biểu thức đối xứng & kiểm tra nghiệm bằng Casio 580VN X',
      sessionsCount: 6,
      linkedExamTitle: 'Đề Thử Sức Vào 10 Sở GD&ĐT Số 04 (Online AI Chấm)',
      status: 'published',
      updatedAt: isoDaysAgo(2, 15),
    },
    {
      id: 'lp-03',
      teacherEmail: 'honghanh.toan@gmail.com',
      teacherName: 'Cô Phạm Hồng Hạnh',
      title: 'Giáo án THPT 2026: Ứng Dụng Tích Phân Tính Thể Tích Khối Tròn Xoay',
      grade: 'Lớp 12',
      topic: 'Giải tích 12 · Cấu trúc 3 phần mới',
      zpdFocus: 'Câu hỏi Đúng/Sai thực tế kỹ thuật & trả lời ngắn chống bẫy đơn vị',
      sessionsCount: 5,
      linkedExamTitle: 'Đề Minh Họa Tốt Nghiệp THPT 2026 — Đề số 02',
      status: 'teaching',
      updatedAt: isoDaysAgo(3, 10),
    },
    {
      id: 'lp-04',
      teacherEmail: 'thaykhoi.tks@gmail.com',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      title: 'Giáo án Kèm 1-1: Phục Hồi Gốc Hình Học Tam Giác Đồng Dạng',
      grade: 'Lớp 8',
      topic: 'Hình học phẳng',
      zpdFocus: 'Khai thác sơ đồ ngược từ kết luận về giả thiết trên bảng trắng tương tác',
      sessionsCount: 3,
      status: 'draft',
      updatedAt: isoDaysAgo(0, 8),
    },
  ];

  const teacherWorkLogs: TeacherDailyWorkLog[] = [
    {
      id: 'wl-01',
      teacherEmail: 'thaykhoi.tks@gmail.com',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      workDate: dateYmdDaysAgo(0),
      category: 'teaching',
      classGroup: 'Nhóm Đa Cấp ZPD Tối Thứ 5 (Lớp 8)',
      title: 'Giảng dạy chuyên đề Hàm số bậc nhất & thực hành bảng liên thông',
      summary: '14/14 học sinh tham gia đầy đủ, 3 phụ huynh dự thính; em Minh An vượt lên Vùng ZPD 3.',
      studentsImpacted: 14,
      durationMinutes: 90,
      status: 'done',
      createdAt: isoDaysAgo(0, 11),
    },
    {
      id: 'wl-02',
      teacherEmail: 'thaykhoi.tks@gmail.com',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      workDate: dateYmdDaysAgo(0),
      category: 'grading',
      classGroup: 'Nhóm Đa Cấp ZPD Tối Thứ 5 (Lớp 8)',
      title: 'Duyệt kết quả chấm AI & phát hành báo cáo điểm Bài kiểm tra Online #1',
      summary: 'Đã duyệt 12 bài nộp online, điểm trung bình 8.4/10; bổ sung 2 bài tập bổ trợ cho 3 em sai dấu.',
      studentsImpacted: 12,
      durationMinutes: 40,
      status: 'done',
      createdAt: isoDaysAgo(0, 10),
    },
    {
      id: 'wl-03',
      teacherEmail: 'quanghuy.toan@gmail.com',
      teacherName: 'Thầy Trần Quang Huy',
      workDate: dateYmdDaysAgo(0),
      category: 'lesson_prep',
      classGroup: 'Lớp Luyện Thi Vào 10 Chuyên Đề',
      title: 'Dùng AI Agent Pro soạn Đề thi thử số 05 & ma trận đặc tả GDPT 2018',
      summary: 'Đã hoàn thành ma trận 40-30-20-10, xuất 4 mã đề và đẩy lên Kho Học Liệu nội bộ.',
      studentsImpacted: 22,
      durationMinutes: 55,
      status: 'in_progress',
      createdAt: isoDaysAgo(0, 9),
    },
    {
      id: 'wl-04',
      teacherEmail: 'honghanh.toan@gmail.com',
      teacherName: 'Cô Phạm Hồng Hạnh',
      workDate: dateYmdDaysAgo(1),
      category: 'parent_report',
      classGroup: 'Lớp Tổng Ôn THPT 2026 — Ca 1',
      title: 'Gửi báo cáo tiến độ tuần & khuyến nghị ôn phần Đúng/Sai qua Zalo/Email',
      summary: 'Đã gửi báo cáo cá nhân hóa cho 18 phụ huynh; 16 phụ huynh phản hồi hài lòng.',
      studentsImpacted: 18,
      durationMinutes: 45,
      status: 'done',
      createdAt: isoDaysAgo(1, 20),
    },
    {
      id: 'wl-05',
      teacherEmail: 'thaykhoi.tks@gmail.com',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      workDate: dateYmdDaysAgo(-1),
      category: 'admin_meeting',
      classGroup: 'Tổ Chuyên Môn Toán TKS',
      title: 'Họp chuyên môn thống nhất bộ đề giữa kỳ & kế hoạch dạy phụ đạo cuối tháng',
      summary: 'Rà soát tỷ lệ đạt mục tiêu ZPD của 4 lớp và phân công lịch trực giải đáp câu hỏi.',
      studentsImpacted: 56,
      durationMinutes: 60,
      status: 'planned',
      createdAt: isoDaysAgo(0, 7),
    },
  ];

  const notifications: ErpNotificationItem[] = [
    {
      id: 'ntf-01',
      category: 'payment',
      severity: 'urgent',
      title: 'Đơn Tổ Bộ Môn 4.900.000đ chờ đối soát VietQR',
      message: 'Cô Đỗ Thị Thanh Mai (THCS Lê Lợi) vừa đặt Gói Tổ Bộ Môn 10 GV — Mã CK: TKS2611005. Vui lòng kiểm tra sao kê và bấm Xác nhận.',
      targetTab: 'erp_pos',
      read: false,
      zaloTemplateText:
        'Chào cô Thanh Mai, Toán Học Khai Sáng đã tiếp nhận đơn TKS-2611-005 (Gói Tổ Bộ Môn 10 GV - 4.900.000đ). Hệ thống sẽ kích hoạt ngay 10 tài khoản AI Agent sau khi đối soát chuyển khoản TKS2611005.',
      createdAt: isoDaysAgo(0, 10),
    },
    {
      id: 'ntf-02',
      category: 'order',
      severity: 'info',
      title: 'Đơn COD mới từ Link Affiliate Học sinh giỏi',
      message: 'Em Lê Hoàng Bảo Ngọc đặt Casio fx-880BTG + Sổ tay bấm máy (879.658đ · Mã HS-GIOI12 · Affiliate AFF-HS-MINHAN).',
      targetTab: 'erp_pos',
      read: false,
      zaloTemplateText:
        'Chào Bảo Ngọc, đơn hàng TKS-2611-004 (Casio fx-880BTG + Sổ tay bấm máy, tổng COD 879.658đ) đang được giao đến 48 Nguyễn Đình Chiểu, Q.3. Dự kiến nhận trong 24–48h.',
      createdAt: isoDaysAgo(0, 9),
    },
    {
      id: 'ntf-03',
      category: 'debt',
      severity: 'warning',
      title: 'Công nợ học phí Đợt 2 cần theo dõi (4.158.120đ)',
      message: 'Phụ huynh Phạm Văn Đức (HS Phạm Gia Hân - Lớp 12A3) đã đóng đợt 1 khóa THPT 2026 (4.500.000đ), còn lại 4.158.120đ.',
      targetTab: 'erp_accounting',
      read: false,
      zaloTemplateText:
        'Kính gửi anh Phạm Văn Đức, Toán Học Khai Sáng xác nhận đã nhận học phí Đợt 1 (4.500.000đ) cho em Gia Hân. Học phí Đợt 2 còn lại là 4.158.120đ, anh có thể quét mã VietQR TKS2611003 khi đến hạn ạ.',
      createdAt: isoDaysAgo(1, 16),
    },
    {
      id: 'ntf-04',
      category: 'teacher_saas',
      severity: 'success',
      title: 'Thầy Trần Quang Huy đã kích hoạt Gói Giáo Viên Pro Trọn Năm',
      message: 'Thanh toán VNPay 2.092.500đ thành công (kèm gói Setup AI Agent theo giáo án riêng).',
      targetTab: 'erp_teacher_saas',
      read: false,
      zaloTemplateText:
        'Chúc mừng Thầy Trần Quang Huy đã kích hoạt Gói Giáo Viên Pro Trọn Năm tại Toán Học Khai Sáng (100 lượt AI/tháng + Nhật ký Giáo án & Sổ điểm Online).',
      createdAt: isoDaysAgo(1, 14),
    },
    {
      id: 'ntf-05',
      category: 'marketing',
      severity: 'info',
      title: 'Flash Sale Cuối Tuần đạt 19/50 suất (ROAS 7.8x)',
      message: 'Chiến dịch FLASH-CUOITUAN đã tạo 11.696.000đ doanh thu trên 1.500.000đ ngân sách quảng cáo.',
      targetTab: 'erp_marketing',
      read: true,
      createdAt: isoDaysAgo(2, 11),
    },
    {
      id: 'ntf-06',
      category: 'teaching_report',
      severity: 'success',
      title: 'Báo cáo công việc ngày: Thầy Minh Khôi hoàn tất duyệt 12 bài kiểm tra Online',
      message: 'Điểm trung bình Nhóm ZPD Lớp 8 đạt 8.4/10. Báo cáo đã sẵn sàng gửi phụ huynh qua Zalo.',
      targetTab: 'erp_teacher_saas',
      read: true,
      createdAt: isoDaysAgo(0, 11),
    },
    {
      id: 'ntf-07',
      category: 'system',
      severity: 'info',
      title: 'Sẵn sàng Bộ Dữ Liệu Kiểm Thử Chuẩn Toàn Hệ Thống',
      message: 'Đã nạp đủ 17 sản phẩm 4 nhóm, 12 đơn hàng 5 cổng thanh toán VN, 16 bút toán Sổ Quỹ, 5 chiến dịch Marketing và 4 đối tác Affiliate.',
      targetTab: 'erp_overview',
      read: true,
      createdAt: nowIso,
    },
  ];

  const taxConfig: ErpTaxConfig = {
    defaultRegime: 'enterprise_vat_cit',
    companyName: 'Công Ty TNHH Giáo Dục & Công Nghệ Toán Học Khai Sáng (TKS)',
    taxCode: '0318924675',
    einvoiceSeries: '1C26TKS',
    bankAccountName: 'CONG TY TNHH GIAO DUC TOAN HOC KHAI SANG',
    bankName: 'Vietcombank · CN TP.HCM',
    bankAccountNo: '1028996868',
    citRatePercent: 20,
  };

  return {
    catalog,
    orders,
    cashbook,
    campaigns,
    affiliates,
    teacherLessonPlans,
    teacherWorkLogs,
    notifications,
    taxConfig,
    lastSeededAt: nowIso,
  };
}
