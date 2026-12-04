/**
 * Cloudflare Workers Edge-Native ERP/POS, Admin Auth Verify, Deep Health,
 * Sample Seed/Clear & Google Meet Manifest Routes (100% Web Standard — Zero Node.js)
 *
 * Persists structured state in Cloudflare D1 (`tks_d1_collections` + normalized `tks_orders`,
 * `tks_audit_logs`), hot-caches public reads in KV, and runs cache invalidation & audit
 * writes non-blocking via `ctx.waitUntil()`.
 */

import type { Hono } from 'hono';
import {
  ERP_CATEGORY_LABELS,
  createFullStandardizedErpSeed,
  type ErpCashbookEntry,
  type ErpMarketingCampaign,
  type ErpOrderLineItem,
  type ErpPaymentStatus,
  type ErpPosOrder,
  type ErpProductCategory,
  type ErpProductItem,
  type ErpSystemState,
  type ErpTaxRegime,
  type ErpTaxReportSummary,
  type TeacherDailyWorkLog,
  type TeacherLessonPlanItem,
  type VnPaymentMethod,
} from '../types/erpPosSystem';
import {
  isAdminRole,
  isStaffRole,
  resolveEdgeAuthContext,
  sha256HexString,
  type EdgeAuthContext,
} from './edgeAuth';
import type { ExecutionContextLike, HonoWorkerEnv } from './honoApp';

const ERP_COLLECTION_KEY = 'erp_bootstrap';
const ERP_KV_KEY = 'cache:collection:erp_bootstrap';
const SEED_STATUS_KEY = 'sample_data_status';

interface KvLike {
  get<T = string>(key: string, type?: 'text' | 'json'): Promise<T | null>;
  put(key: string, value: string, options?: { expirationTtl?: number }): Promise<void>;
  delete(key: string): Promise<void>;
}

function cleanStr(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen) || fallback;
}

function asNum(raw: unknown, fallback = 0): number {
  const n = typeof raw === 'number' ? raw : Number(raw);
  return Number.isFinite(n) ? n : fallback;
}

function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 7) return '***';
  return `${digits.slice(0, 3)}****${digits.slice(-3)}`;
}

function maskEmail(raw: string): string {
  const parts = raw.split('@');
  if (parts.length !== 2) return '***';
  return `${parts[0].slice(0, 2)}***@${parts[1]}`;
}

export function createEmptyCleanErpState(): ErpSystemState {
  const seed = createFullStandardizedErpSeed();
  return {
    catalog: seed.catalog,
    orders: [],
    cashbook: [],
    campaigns: [],
    affiliates: [],
    teacherLessonPlans: [],
    teacherWorkLogs: [],
    notifications: [],
    taxConfig: seed.taxConfig,
    lastSeededAt: '',
  };
}

/**
 * Pure deterministic Vietnam Tax Engine (Enterprise VAT/CIT 20% vs Household TT40 4.5% / 1.5%)
 * Identical logic to Express runtime so ERP Financial Dashboard renders identically on Edge.
 */
export function computeEdgeErpTaxReport(
  state: ErpSystemState,
  regime: ErpTaxRegime = 'enterprise_vat_cit',
  period: 'all' | 'this_month' | 'this_quarter' = 'all'
): ErpTaxReportSummary {
  const now = new Date();
  const curYear = now.getUTCFullYear();
  const curMonth = now.getUTCMonth();
  const curQuarter = Math.floor(curMonth / 3);

  const inPeriod = (iso: string): boolean => {
    if (period === 'all') return true;
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return true;
    if (d.getUTCFullYear() !== curYear) return false;
    if (period === 'this_month') return d.getUTCMonth() === curMonth;
    return Math.floor(d.getUTCMonth() / 3) === curQuarter;
  };

  const periodLabel =
    period === 'this_month'
      ? `Tháng ${curMonth + 1}/${curYear}`
      : period === 'this_quarter'
      ? `Quý ${curQuarter + 1}/${curYear}`
      : 'Toàn kỳ vận hành';

  const activeOrders = state.orders.filter(
    (o) => o.fulfillmentStatus !== 'cancelled' && o.paymentStatus !== 'refunded' && inPeriod(o.createdAt)
  );
  const scopedCashbook = state.cashbook.filter((c) => inPeriod(c.occurredAt));

  let grossSalesVnd = 0;
  let collectedCashVnd = 0;
  let pendingDebtVnd = 0;
  let educationExemptRevenueVnd = 0;
  let vat8RevenueVnd = 0;
  let vat10RevenueVnd = 0;
  let outputVatVnd = 0;
  let cogsVnd = 0;

  const catBuckets: Record<
    ErpProductCategory,
    { ordersSet: Set<string>; revenueVnd: number; costVnd: number; vatVnd: number }
  > = {
    course: { ordersSet: new Set(), revenueVnd: 0, costVnd: 0, vatVnd: 0 },
    material: { ordersSet: new Set(), revenueVnd: 0, costVnd: 0, vatVnd: 0 },
    calculator: { ordersSet: new Set(), revenueVnd: 0, costVnd: 0, vatVnd: 0 },
    teacher_saas: { ordersSet: new Set(), revenueVnd: 0, costVnd: 0, vatVnd: 0 },
  };

  for (const ord of activeOrders) {
    grossSalesVnd += ord.grandTotalVnd;
    collectedCashVnd += ord.paidAmountVnd;
    pendingDebtVnd += ord.debtAmountVnd;
    outputVatVnd += ord.vatTotalVnd;
    cogsVnd += ord.wholesaleCostTotalVnd;

    for (const line of ord.items) {
      if (line.vatRatePercent === 0) educationExemptRevenueVnd += line.lineSubtotalVnd;
      else if (line.vatRatePercent === 8) vat8RevenueVnd += line.lineSubtotalVnd;
      else vat10RevenueVnd += line.lineSubtotalVnd;

      const bucket = catBuckets[line.category];
      if (bucket) {
        bucket.ordersSet.add(ord.id);
        bucket.revenueVnd += line.lineSubtotalVnd;
        bucket.costVnd += line.unitCostVnd * line.quantity;
        bucket.vatVnd += line.lineVatVnd;
      }
    }
  }

  const operatingExpenseVnd = scopedCashbook
    .filter((c) => c.type === 'expense')
    .reduce((sum, c) => sum + c.amountVnd, 0);

  const revenueNetVat = Math.max(0, grossSalesVnd - outputVatVnd);
  const grossProfitVnd = revenueNetVat - cogsVnd;
  const netProfitBeforeTaxVnd = grossProfitVnd - operatingExpenseVnd;

  let estimatedCitOrPitVnd = 0;
  let estimatedTotalTaxPayableVnd = 0;
  if (regime === 'household_tt40') {
    const goodsRev = catBuckets.calculator.revenueVnd + catBuckets.material.revenueVnd;
    const serviceRev = catBuckets.course.revenueVnd + catBuckets.teacher_saas.revenueVnd;
    const householdVat = Math.round(goodsRev * 0.01 + serviceRev * 0.02);
    const householdPit = Math.round(goodsRev * 0.005 + serviceRev * 0.01);
    estimatedCitOrPitVnd = householdPit;
    estimatedTotalTaxPayableVnd = householdVat + householdPit;
  } else {
    const citRate = (state.taxConfig?.citRatePercent || 20) / 100;
    estimatedCitOrPitVnd = netProfitBeforeTaxVnd > 0 ? Math.round(netProfitBeforeTaxVnd * citRate) : 0;
    estimatedTotalTaxPayableVnd = outputVatVnd + estimatedCitOrPitVnd;
  }

  const netProfitAfterTaxVnd = netProfitBeforeTaxVnd - estimatedCitOrPitVnd;

  const categoryBreakdown = (Object.keys(catBuckets) as ErpProductCategory[]).map((cat) => {
    const b = catBuckets[cat];
    return {
      category: cat,
      label: ERP_CATEGORY_LABELS[cat],
      ordersCount: b.ordersSet.size,
      revenueVnd: b.revenueVnd,
      costVnd: b.costVnd,
      vatVnd: b.vatVnd,
      grossProfitVnd: b.revenueVnd - b.costVnd,
    };
  });

  const monthlyMap = new Map<string, { revenueVnd: number; expenseVnd: number }>();
  for (const c of scopedCashbook) {
    const key = (c.occurredAt || '').slice(0, 7) || `${curYear}-${String(curMonth + 1).padStart(2, '0')}`;
    const entry = monthlyMap.get(key) || { revenueVnd: 0, expenseVnd: 0 };
    if (c.type === 'income') entry.revenueVnd += c.amountVnd;
    else entry.expenseVnd += c.amountVnd;
    monthlyMap.set(key, entry);
  }
  const monthlySeries = Array.from(monthlyMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([monthKey, v]) => ({
      monthKey,
      label: `T${monthKey.slice(5, 7)}/${monthKey.slice(2, 4)}`,
      revenueVnd: v.revenueVnd,
      expenseVnd: v.expenseVnd,
      netProfitVnd: v.revenueVnd - v.expenseVnd,
    }));

  const einvoiceRows = activeOrders.slice(0, 50).map((o) => ({
    einvoiceCode: o.einvoiceCode,
    orderCode: o.orderCode,
    date: o.createdAt.slice(0, 10),
    buyerName: o.buyerName,
    subtotalVnd: o.subtotalVnd,
    vatVnd: o.vatTotalVnd,
    totalVnd: o.grandTotalVnd,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
  }));

  return {
    regime,
    periodLabel,
    grossSalesVnd,
    collectedCashVnd,
    pendingDebtVnd,
    educationExemptRevenueVnd,
    vat8RevenueVnd,
    vat10RevenueVnd,
    outputVatVnd,
    cogsVnd,
    operatingExpenseVnd,
    grossProfitVnd,
    netProfitBeforeTaxVnd,
    estimatedCitOrPitVnd,
    estimatedTotalTaxPayableVnd,
    netProfitAfterTaxVnd,
    categoryBreakdown,
    monthlySeries,
    einvoiceRows,
  };
}

async function loadEdgeErpState(env: HonoWorkerEnv): Promise<ErpSystemState> {
  if (!env.DB) return createEmptyCleanErpState();
  try {
    const row = await env.DB.prepare(
      `SELECT payload_json FROM tks_d1_collections WHERE collection_key = ? LIMIT 1`
    )
      .bind(ERP_COLLECTION_KEY)
      .first<{ payload_json?: string }>();
    if (row && typeof row.payload_json === 'string') {
      const parsed = JSON.parse(row.payload_json) as Partial<ErpSystemState>;
      const fallback = createEmptyCleanErpState();
      return {
        catalog: Array.isArray(parsed.catalog) && parsed.catalog.length > 0 ? parsed.catalog : fallback.catalog,
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        cashbook: Array.isArray(parsed.cashbook) ? parsed.cashbook : [],
        campaigns: Array.isArray(parsed.campaigns) ? parsed.campaigns : [],
        affiliates: Array.isArray(parsed.affiliates) ? parsed.affiliates : [],
        teacherLessonPlans: Array.isArray(parsed.teacherLessonPlans) ? parsed.teacherLessonPlans : [],
        teacherWorkLogs: Array.isArray(parsed.teacherWorkLogs) ? parsed.teacherWorkLogs : [],
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : [],
        taxConfig: parsed.taxConfig || fallback.taxConfig,
        lastSeededAt: typeof parsed.lastSeededAt === 'string' ? parsed.lastSeededAt : '',
      };
    }
  } catch {
    // Auto-fallback to clean default state so /admin NEVER crashes with HTTP 500
  }
  return createEmptyCleanErpState();
}

async function saveEdgeErpState(
  env: HonoWorkerEnv,
  execCtx: ExecutionContextLike,
  state: ErpSystemState
): Promise<void> {
  if (!env.DB) return;
  const serialized = JSON.stringify(state);
  const hash = await sha256HexString(serialized);
  const now = new Date().toISOString();
  const recordCount = state.catalog.length + state.orders.length + state.cashbook.length;

  await env.DB.prepare(
    `INSERT INTO tks_d1_collections (
       collection_key, domain_tier, category, payload_json, record_count, size_bytes, sha256_hash, is_public_kv_safe, updated_at
     ) VALUES (?, 'core', 'erp', ?, ?, ?, ?, 0, ?)
     ON CONFLICT(collection_key) DO UPDATE SET
       payload_json = excluded.payload_json,
       record_count = excluded.record_count,
       size_bytes = excluded.size_bytes,
       sha256_hash = excluded.sha256_hash,
       updated_at = excluded.updated_at`
  )
    .bind(ERP_COLLECTION_KEY, serialized, recordCount, serialized.length, hash, now)
    .run();

  const kv = env.KV as KvLike | undefined;
  if (kv) {
    execCtx.waitUntil(kv.delete(ERP_KV_KEY).catch(() => undefined));
  }
}

async function writeEdgeAudit(
  env: HonoWorkerEnv,
  execCtx: ExecutionContextLike,
  request: Request,
  authCtx: EdgeAuthContext,
  action: string,
  targetTable: string,
  targetId: string,
  summary: string,
  diff: Record<string, unknown> = {}
): Promise<void> {
  if (!env.DB) return;
  const rawIp =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'edge';
  const ipHash = (await sha256HexString(rawIp)).slice(0, 16);
  execCtx.waitUntil(
    env.DB.prepare(
      `INSERT INTO tks_audit_logs (
         id, actor_email, actor_role, action, target_table, target_id, summary, diff_json, ip_hash, created_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
        crypto.randomUUID(),
        authCtx.email || 'anonymous',
        authCtx.role,
        action.slice(0, 100),
        targetTable.slice(0, 64),
        targetId.slice(0, 120),
        summary.slice(0, 240),
        JSON.stringify(diff).slice(0, 2000),
        ipHash,
        new Date().toISOString()
      )
      .run()
      .catch(() => undefined)
  );
}

export function registerEdgeErpAndSystemRoutes<E extends HonoWorkerEnv>(
  app: Hono<{ Bindings: E }>,
  buildCorsHeaders: (request: Request, env: HonoWorkerEnv) => Record<string, string>
): void {
  const getExecCtx = (c: { executionCtx?: unknown }): ExecutionContextLike =>
    (c.executionCtx as ExecutionContextLike | undefined) || {
      waitUntil: (p: Promise<unknown>) => {
        void p.catch(() => undefined);
      },
      passThroughOnException: () => {},
    };

  /* ------------------------------------------------------------------------ */
  /* 1. Admin Verification (`GET /api/auth/verify-admin`)                     */
  /* ------------------------------------------------------------------------ */
  app.get('/api/auth/verify-admin', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!authCtx.authenticated || !isAdminRole(authCtx)) {
      return c.json(
        {
          ok: false,
          verified: false,
          error: 'Yêu cầu tài khoản Google Quản trị viên đã xác minh.',
        },
        authCtx.authenticated ? 403 : 401,
        headers
      );
    }
    return c.json(
      {
        ok: true,
        verified: true,
        isSuperAdmin: authCtx.role === 'superadmin',
        email: authCtx.email,
        role: authCtx.role,
        authMethod: authCtx.authMethod,
        runtime: 'cloudflare-workers-edge',
        verifiedAt: new Date().toISOString(),
      },
      200,
      headers
    );
  });

  /* ------------------------------------------------------------------------ */
  /* 2. Deep Edge Health Probe (`GET /api/system/health-deep`)                */
  /* ------------------------------------------------------------------------ */
  app.get('/api/system/health-deep', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) {
      return c.json({ ok: false, error: 'Admin authentication required.' }, 401, headers);
    }

    let d1Ok = false;
    let d1LatencyMs = 0;
    let tablesCount = 0;
    let aiLogsCount = 0;

    if (c.env.DB) {
      const t0 = Date.now();
      try {
        await c.env.DB.prepare(`SELECT 1 AS ok`).first();
        d1Ok = true;
        d1LatencyMs = Date.now() - t0;
        const tbl = await c.env.DB.prepare(
          `SELECT COUNT(*) AS cnt FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'`
        ).first<{ cnt?: number }>();
        tablesCount = Number(tbl?.cnt ?? 0);
        const aiRow = await c.env.DB.prepare(`SELECT COUNT(*) AS cnt FROM ai_usage_logs`).first<{
          cnt?: number;
        }>().catch(() => null);
        aiLogsCount = Number(aiRow?.cnt ?? 0);
      } catch {
        d1Ok = false;
      }
    }

    const cfMeta = (c.req.raw as unknown as { cf?: { colo?: string; country?: string } }).cf;
    return c.json(
      {
        ok: true,
        runtime: 'cloudflare-workers-edge',
        colo: cfMeta?.colo || 'APAC',
        country: cfMeta?.country || 'VN',
        timestamp: new Date().toISOString(),
        bindings: {
          d1: { bound: Boolean(c.env.DB), healthy: d1Ok, latencyMs: d1LatencyMs, tablesCount },
          kv: { bound: Boolean(c.env.KV) },
          r2: { bound: Boolean(c.env.R2) },
          durableObjects: { zpdRoomBound: Boolean(c.env.ZPD_ROOM) },
          assets: { bound: Boolean(c.env.ASSETS) },
        },
        aiAgent: {
          usageLogsStored: aiLogsCount,
          geminiSecretConfigured: Boolean(c.env.GEMINI_API_KEY),
        },
      },
      200,
      headers
    );
  });

  /* ------------------------------------------------------------------------ */
  /* 3. Google Meet Add-on Manifest (`GET /api/integrations/google-meet/...`) */
  /* ------------------------------------------------------------------------ */
  app.get('/api/integrations/google-meet/manifest.json', (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const origin =
      (typeof c.env.APP_URL === 'string' && c.env.APP_URL.trim().replace(/\/+$/, '')) ||
      new URL(c.req.raw.url).origin;

    return c.json(
      {
        name: 'Toán Học Khai Sáng — Lớp Học ZPD 4 Bảng',
        description: 'Sân khấu Sạch ZPD, Bảng trắng 4 khối, Hình học 3D & Phòng thi Meet chuẩn Bộ GD&ĐT.',
        mainStageUrl: `${origin}/#meet-stage`,
        sidePanelUrl: `${origin}/#meet-panel`,
        supportsScreenSharing: true,
        supportsAudioRouting: true,
        version: '2.0.0',
      },
      200,
      headers
    );
  });

  /* ------------------------------------------------------------------------ */
  /* 4. ERP/POS Bootstrap & Mutations (100% Cloudflare D1 + KV)               */
  /* ------------------------------------------------------------------------ */
  app.get('/api/erp/bootstrap', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    const regimeParam = c.req.query('regime');
    const periodParam = c.req.query('period');
    const regime: ErpTaxRegime =
      regimeParam === 'household_tt40' ? 'household_tt40' : 'enterprise_vat_cit';
    const period: 'all' | 'this_month' | 'this_quarter' =
      periodParam === 'this_month' || periodParam === 'this_quarter' ? periodParam : 'all';

    const state = await loadEdgeErpState(c.env);
    const taxReport = computeEdgeErpTaxReport(state, regime, period);

    // Mask customer PII for non-staff callers (public storefront / guest)
    const staff = isStaffRole(authCtx);
    const safeOrders = staff
      ? state.orders
      : state.orders.map((o) => ({
          ...o,
          buyerPhone: maskPhone(o.buyerPhone),
          buyerEmail: maskEmail(o.buyerEmail),
          shippingAddress: 'Đã ẩn địa chỉ',
        }));

    return c.json(
      {
        ok: true,
        runtime: 'cloudflare-workers-edge',
        ...state,
        orders: staff ? safeOrders : [],
        cashbook: staff ? state.cashbook : [],
        affiliates: staff ? state.affiliates : [],
        teacherLessonPlans: staff ? state.teacherLessonPlans : [],
        teacherWorkLogs: staff ? state.teacherWorkLogs : [],
        notifications: staff ? state.notifications : [],
        taxReport,
      },
      200,
      headers
    );
  });

  app.post('/api/erp/pos/orders', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const state = await loadEdgeErpState(c.env);

    const rawItems = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
    const lines: ErpOrderLineItem[] = [];
    for (const raw of rawItems) {
      const productId = cleanStr(raw.productId, 80);
      const qty = Math.max(1, Math.min(500, Math.round(asNum(raw.quantity, 1))));
      const prod = state.catalog.find((p) => p.id === productId);
      if (!prod) continue;
      const unitSold =
        prod.flashSaleActive && typeof prod.flashSalePriceVnd === 'number'
          ? prod.flashSalePriceVnd
          : prod.retailPriceVnd;
      const lineSub = unitSold * qty;
      const lineVat = Math.round((lineSub * prod.vatRatePercent) / 100);
      lines.push({
        productId: prod.id,
        sku: prod.sku,
        name: prod.name,
        category: prod.category,
        quantity: qty,
        unitListPriceVnd: prod.retailPriceVnd,
        unitSoldPriceVnd: unitSold,
        unitCostVnd: prod.wholesaleCostVnd,
        vatRatePercent: prod.vatRatePercent,
        lineSubtotalVnd: lineSub,
        lineVatVnd: lineVat,
      });
      if (!prod.isDigital) {
        prod.stockQty = Math.max(0, prod.stockQty - qty);
      }
    }

    if (lines.length === 0) {
      return c.json({ ok: false, error: 'Đơn hàng cần ít nhất 1 sản phẩm hợp lệ.' }, 400, headers);
    }

    const subtotalVnd = lines.reduce((s, l) => s + l.lineSubtotalVnd, 0);
    const vatTotalVnd = lines.reduce((s, l) => s + l.lineVatVnd, 0);
    const wholesaleCostTotalVnd = lines.reduce((s, l) => s + l.unitCostVnd * l.quantity, 0);
    const campaignCode = cleanStr(body.campaignCode, 40).toUpperCase();
    const matchedCamp = state.campaigns.find((cp) => cp.active && cp.code.toUpperCase() === campaignCode);
    const discountPercent = matchedCamp && subtotalVnd >= matchedCamp.minOrderVnd ? matchedCamp.discountPercent : 0;
    const discountVnd = Math.round((subtotalVnd * discountPercent) / 100);
    const shippingFeeVnd = Math.max(0, Math.round(asNum(body.shippingFeeVnd, 0)));
    const grandTotalVnd = Math.max(0, subtotalVnd - discountVnd + vatTotalVnd + shippingFeeVnd);

    const paymentMethod = (cleanStr(body.paymentMethod, 24, 'vietqr') as VnPaymentMethod) || 'vietqr';
    const isStaff = isStaffRole(authCtx);
    const requestedPaid = isStaff ? Math.max(0, Math.min(grandTotalVnd, Math.round(asNum(body.paidAmountVnd, 0)))) : 0;
    const paymentStatus: ErpPaymentStatus =
      requestedPaid >= grandTotalVnd && grandTotalVnd > 0
        ? 'paid'
        : requestedPaid > 0
        ? 'partial_debt'
        : 'pending_verify';

    const nowIso = new Date().toISOString();
    const shortSeq = String(state.orders.length + 101).padStart(4, '0');
    const orderCode = `TKS-${nowIso.slice(2, 4)}${nowIso.slice(5, 7)}-${shortSeq}`;
    const order: ErpPosOrder = {
      id: `erp-ord-${crypto.randomUUID().slice(0, 8)}`,
      orderCode,
      einvoiceCode: `${state.taxConfig.einvoiceSeries || '1C26TKS'}-${shortSeq}`,
      channel: (cleanStr(body.channel, 32, isStaff ? 'pos_counter' : 'online_store') as ErpPosOrder['channel']),
      buyerName: cleanStr(body.buyerName, 160, authCtx.displayName || 'Khách hàng TKS'),
      buyerRole: (cleanStr(body.buyerRole, 20, 'parent') as ErpPosOrder['buyerRole']),
      buyerPhone: cleanStr(body.buyerPhone, 32),
      buyerEmail: cleanStr(body.buyerEmail, 160, authCtx.email),
      studentNameForCourse: cleanStr(body.studentNameForCourse, 160) || undefined,
      shippingAddress: cleanStr(body.shippingAddress, 240, 'Đăng ký trực tuyến'),
      items: lines,
      subtotalVnd,
      campaignCode,
      discountPercent,
      discountVnd,
      vatTotalVnd,
      shippingFeeVnd,
      grandTotalVnd,
      paidAmountVnd: requestedPaid,
      debtAmountVnd: Math.max(0, grandTotalVnd - requestedPaid),
      installmentPlan: (cleanStr(body.installmentPlan, 24, 'full') as ErpPosOrder['installmentPlan']),
      paymentMethod,
      paymentRefCode: orderCode.replace(/[^A-Z0-9]/g, ''),
      paymentStatus,
      fulfillmentStatus: paymentStatus === 'paid' ? 'enrolled_active' : 'packing',
      wholesaleCostTotalVnd,
      affiliateCode: cleanStr(body.affiliateCode, 40).toUpperCase(),
      affiliateOwnerName: '',
      affiliateCommissionVnd: 0,
      affiliatePaid: false,
      grossProfitVnd: subtotalVnd - discountVnd - wholesaleCostTotalVnd,
      note: cleanStr(body.note, 400),
      createdBy: authCtx.email || 'Online Storefront',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    state.orders = [order, ...state.orders];
    if (requestedPaid > 0) {
      state.cashbook = [
        {
          id: `cb-${crypto.randomUUID().slice(0, 8)}`,
          voucherCode: `PT-${shortSeq}`,
          type: 'income',
          category: lines[0].category === 'course' ? 'tuition_course' : 'calculator_pos',
          paymentMethod,
          amountVnd: requestedPaid,
          relatedOrderCode: orderCode,
          counterparty: order.buyerName,
          note: `Thu tiền đơn ${orderCode}`,
          recordedBy: authCtx.email || 'Edge POS',
          occurredAt: nowIso,
        },
        ...state.cashbook,
      ];
    }

    const execCtx = getExecCtx(c);
    await saveEdgeErpState(c.env, execCtx, state);

    // Dual-write into normalized `tks_orders` table for VietQR webhook matching
    if (c.env.DB) {
      execCtx.waitUntil(
        c.env.DB.prepare(
          `INSERT OR REPLACE INTO tks_orders (
             id, order_code, buyer_name, buyer_email, buyer_phone, items_json,
             subtotal_vnd, discount_vnd, total_vnd, payment_method, payment_status,
             affiliate_code, version, paid_at, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`
        )
          .bind(
            order.id,
            order.orderCode,
            order.buyerName,
            order.buyerEmail,
            order.buyerPhone,
            JSON.stringify(order.items),
            order.subtotalVnd,
            order.discountVnd,
            order.grandTotalVnd,
            order.paymentMethod,
            order.paymentStatus === 'paid' ? 'paid' : 'pending',
            order.affiliateCode,
            order.paymentStatus === 'paid' ? nowIso : null,
            nowIso,
            nowIso
          )
          .run()
          .catch(() => undefined)
      );
    }

    await writeEdgeAudit(c.env, execCtx, c.req.raw, authCtx, 'erp.order.create', 'tks_orders', orderCode, `Tạo đơn POS ${orderCode}`);
    return c.json({ ok: true, order, taxReport: computeEdgeErpTaxReport(state) }, 201, headers);
  });

  app.patch('/api/erp/pos/orders/:id', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isStaffRole(authCtx)) {
      return c.json({ ok: false, error: 'Staff authentication required.' }, 403, headers);
    }
    const orderId = cleanStr(c.req.param('id'), 80);
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const state = await loadEdgeErpState(c.env);
    const target = state.orders.find((o) => o.id === orderId || o.orderCode === orderId);
    if (!target) return c.json({ ok: false, error: 'Không tìm thấy đơn hàng.' }, 404, headers);

    const nowIso = new Date().toISOString();
    const prevPaid = target.paidAmountVnd;
    if (typeof body.paymentStatus === 'string') {
      target.paymentStatus = body.paymentStatus as ErpPaymentStatus;
      if (target.paymentStatus === 'paid') {
        target.paidAmountVnd = target.grandTotalVnd;
        target.debtAmountVnd = 0;
      }
    }
    if (typeof body.paidAmountVnd === 'number' && Number.isFinite(body.paidAmountVnd)) {
      target.paidAmountVnd = Math.max(0, Math.min(target.grandTotalVnd, Math.round(body.paidAmountVnd)));
      target.debtAmountVnd = Math.max(0, target.grandTotalVnd - target.paidAmountVnd);
      target.paymentStatus =
        target.debtAmountVnd === 0 ? 'paid' : target.paidAmountVnd > 0 ? 'partial_debt' : 'pending_verify';
    }
    if (typeof body.fulfillmentStatus === 'string') {
      target.fulfillmentStatus = body.fulfillmentStatus as ErpPosOrder['fulfillmentStatus'];
    }
    target.updatedAt = nowIso;

    const deltaPaid = target.paidAmountVnd - prevPaid;
    if (deltaPaid > 0) {
      state.cashbook = [
        {
          id: `cb-${crypto.randomUUID().slice(0, 8)}`,
          voucherCode: `PT-${Date.now().toString().slice(-5)}`,
          type: 'income',
          category: 'tuition_course',
          paymentMethod: target.paymentMethod,
          amountVnd: deltaPaid,
          relatedOrderCode: target.orderCode,
          counterparty: target.buyerName,
          note: `Đối soát bổ sung đơn ${target.orderCode}`,
          recordedBy: authCtx.email || 'Admin',
          occurredAt: nowIso,
        },
        ...state.cashbook,
      ];
    }

    const execCtx = getExecCtx(c);
    await saveEdgeErpState(c.env, execCtx, state);
    await writeEdgeAudit(c.env, execCtx, c.req.raw, authCtx, 'erp.order.update', 'tks_orders', target.orderCode, `Cập nhật trạng thái đơn ${target.orderCode}`);
    return c.json({ ok: true, order: target, taxReport: computeEdgeErpTaxReport(state) }, 200, headers);
  });

  app.post('/api/erp/catalog', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) return c.json({ ok: false, error: 'Admin required.' }, 403, headers);
    const body = (await c.req.json().catch(() => ({}))) as Partial<ErpProductItem>;
    const state = await loadEdgeErpState(c.env);
    const nowIso = new Date().toISOString();
    const item: ErpProductItem = {
      id: cleanStr(body.id, 80, `prod-${crypto.randomUUID().slice(0, 8)}`),
      sku: cleanStr(body.sku, 40, `SKU-${Date.now().toString().slice(-4)}`),
      name: cleanStr(body.name, 200, 'Sản phẩm mới'),
      category: (body.category as ErpProductCategory) || 'course',
      shortDesc: cleanStr(body.shortDesc, 400),
      unitLabel: cleanStr(body.unitLabel, 60, 'Gói'),
      retailPriceVnd: Math.max(0, Math.round(asNum(body.retailPriceVnd, 0))),
      wholesaleCostVnd: Math.max(0, Math.round(asNum(body.wholesaleCostVnd, 0))),
      vatRatePercent: Math.max(0, Math.min(20, Math.round(asNum(body.vatRatePercent, 0)))),
      stockQty: Math.max(0, Math.round(asNum(body.stockQty, 10))),
      isDigital: body.isDigital !== false,
      flashSaleActive: Boolean(body.flashSaleActive),
      flashSalePriceVnd: typeof body.flashSalePriceVnd === 'number' ? Math.max(0, Math.round(body.flashSalePriceVnd)) : undefined,
      gradeOrScope: cleanStr(body.gradeOrScope, 80, 'Lớp 6–12'),
      active: body.active !== false,
      updatedAt: nowIso,
    };
    state.catalog = [item, ...state.catalog.filter((p) => p.id !== item.id)];
    const execCtx = getExecCtx(c);
    await saveEdgeErpState(c.env, execCtx, state);
    return c.json({ ok: true, product: item, catalog: state.catalog }, 201, headers);
  });

  app.put('/api/erp/catalog/:id', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) return c.json({ ok: false, error: 'Admin required.' }, 403, headers);
    const id = cleanStr(c.req.param('id'), 80);
    const body = (await c.req.json().catch(() => ({}))) as Partial<ErpProductItem>;
    const state = await loadEdgeErpState(c.env);
    const nowIso = new Date().toISOString();
    state.catalog = state.catalog.map((p) => (p.id === id ? { ...p, ...body, id, updatedAt: nowIso } : p));
    await saveEdgeErpState(c.env, getExecCtx(c), state);
    return c.json({ ok: true, catalog: state.catalog }, 200, headers);
  });

  app.post('/api/erp/cashbook', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) return c.json({ ok: false, error: 'Admin required.' }, 403, headers);
    const body = (await c.req.json().catch(() => ({}))) as Partial<ErpCashbookEntry>;
    const state = await loadEdgeErpState(c.env);
    const nowIso = new Date().toISOString();
    const entry: ErpCashbookEntry = {
      id: `cb-${crypto.randomUUID().slice(0, 8)}`,
      voucherCode: cleanStr(body.voucherCode, 32, `${body.type === 'expense' ? 'PC' : 'PT'}-${Date.now().toString().slice(-5)}`),
      type: body.type === 'expense' ? 'expense' : 'income',
      category: body.category || 'operating_rent',
      paymentMethod: body.paymentMethod || 'vietqr',
      amountVnd: Math.max(0, Math.round(asNum(body.amountVnd, 0))),
      relatedOrderCode: cleanStr(body.relatedOrderCode, 40) || undefined,
      counterparty: cleanStr(body.counterparty, 160, 'Đối tác'),
      note: cleanStr(body.note, 400),
      recordedBy: authCtx.email || 'Admin',
      occurredAt: cleanStr(body.occurredAt, 40, nowIso),
    };
    state.cashbook = [entry, ...state.cashbook];
    await saveEdgeErpState(c.env, getExecCtx(c), state);
    return c.json({ ok: true, entry, cashbook: state.cashbook, taxReport: computeEdgeErpTaxReport(state) }, 201, headers);
  });

  app.post('/api/erp/campaigns', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) return c.json({ ok: false, error: 'Admin required.' }, 403, headers);
    const body = (await c.req.json().catch(() => ({}))) as Partial<ErpMarketingCampaign>;
    const state = await loadEdgeErpState(c.env);
    const nowIso = new Date().toISOString();
    const camp: ErpMarketingCampaign = {
      id: cleanStr(body.id, 80, `camp-${crypto.randomUUID().slice(0, 8)}`),
      code: cleanStr(body.code, 40, `TKS${Date.now().toString().slice(-4)}`).toUpperCase(),
      kind: body.kind || 'flash_sale',
      title: cleanStr(body.title, 180, 'Chiến dịch ưu đãi mới'),
      subtitle: cleanStr(body.subtitle, 280),
      discountPercent: Math.max(0, Math.min(80, Math.round(asNum(body.discountPercent, 10)))),
      minOrderVnd: Math.max(0, Math.round(asNum(body.minOrderVnd, 0))),
      maxUses: Math.max(1, Math.round(asNum(body.maxUses, 100))),
      usedCount: 0,
      applicableCategories: Array.isArray(body.applicableCategories) ? body.applicableCategories : ['course', 'material'],
      startsAt: cleanStr(body.startsAt, 40, nowIso),
      endsAt: cleanStr(body.endsAt, 40, new Date(Date.now() + 30 * 86_400_000).toISOString()),
      bannerEnabled: Boolean(body.bannerEnabled),
      active: body.active !== false,
      adSpendVnd: Math.max(0, Math.round(asNum(body.adSpendVnd, 0))),
      attributedRevenueVnd: 0,
      clicksCount: 0,
      socialShareCaption: cleanStr(body.socialShareCaption, 400),
    };
    state.campaigns = [camp, ...state.campaigns];
    await saveEdgeErpState(c.env, getExecCtx(c), state);
    return c.json({ ok: true, campaign: camp, campaigns: state.campaigns }, 201, headers);
  });

  app.patch('/api/erp/campaigns/:id', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) return c.json({ ok: false, error: 'Admin required.' }, 403, headers);
    const id = cleanStr(c.req.param('id'), 80);
    const body = (await c.req.json().catch(() => ({}))) as Partial<ErpMarketingCampaign>;
    const state = await loadEdgeErpState(c.env);
    state.campaigns = state.campaigns.map((cp) => (cp.id === id ? { ...cp, ...body, id } : cp));
    await saveEdgeErpState(c.env, getExecCtx(c), state);
    return c.json({ ok: true, campaigns: state.campaigns }, 200, headers);
  });

  app.post('/api/erp/affiliates/register', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isStaffRole(authCtx)) return c.json({ ok: false, error: 'Staff required.' }, 403, headers);
    const body = (await c.req.json().catch(() => ({}))) as Record<string, unknown>;
    const state = await loadEdgeErpState(c.env);
    const code = cleanStr(body.code, 40, `AFF-${Date.now().toString().slice(-5)}`).toUpperCase();
    const role = (cleanStr(body.ownerRole, 20, 'teacher') as 'teacher' | 'parent' | 'student');
    const partner = {
      code,
      ownerName: cleanStr(body.ownerName, 160, 'Đối tác Affiliate'),
      ownerEmail: cleanStr(body.ownerEmail, 160),
      ownerPhone: cleanStr(body.ownerPhone, 32),
      ownerRole: role,
      commissionRatePercent: Math.max(1, Math.min(30, asNum(body.commissionRatePercent, role === 'teacher' ? 8 : 6))),
      clicksCount: 0,
      ordersCount: 0,
      totalRevenueVnd: 0,
      totalCommissionVnd: 0,
      paidCommissionVnd: 0,
      createdAt: new Date().toISOString(),
    };
    state.affiliates = [partner, ...state.affiliates.filter((a) => a.code !== code)];
    await saveEdgeErpState(c.env, getExecCtx(c), state);
    return c.json({ ok: true, affiliate: partner, affiliates: state.affiliates }, 201, headers);
  });

  app.post('/api/erp/affiliates/:code/payout', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) return c.json({ ok: false, error: 'Admin required.' }, 403, headers);
    const code = cleanStr(c.req.param('code'), 40).toUpperCase();
    const state = await loadEdgeErpState(c.env);
    const partner = state.affiliates.find((a) => a.code.toUpperCase() === code);
    if (!partner) return c.json({ ok: false, error: 'Không tìm thấy đối tác Affiliate.' }, 404, headers);
    const unpaid = Math.max(0, partner.totalCommissionVnd - partner.paidCommissionVnd);
    if (unpaid > 0) {
      partner.paidCommissionVnd = partner.totalCommissionVnd;
      state.cashbook = [
        {
          id: `cb-${crypto.randomUUID().slice(0, 8)}`,
          voucherCode: `PC-AFF-${Date.now().toString().slice(-4)}`,
          type: 'expense',
          category: 'affiliate_payout',
          paymentMethod: 'vietqr',
          amountVnd: unpaid,
          counterparty: partner.ownerName,
          note: `Quyết toán hoa hồng Affiliate ${partner.code}`,
          recordedBy: authCtx.email || 'Admin',
          occurredAt: new Date().toISOString(),
        },
        ...state.cashbook,
      ];
      await saveEdgeErpState(c.env, getExecCtx(c), state);
    }
    return c.json({ ok: true, paidAmountVnd: unpaid, affiliates: state.affiliates }, 200, headers);
  });

  app.post('/api/erp/teacher-work/logs', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isStaffRole(authCtx)) return c.json({ ok: false, error: 'Staff required.' }, 403, headers);
    const body = (await c.req.json().catch(() => ({}))) as Partial<TeacherDailyWorkLog>;
    const state = await loadEdgeErpState(c.env);
    const nowIso = new Date().toISOString();
    const log: TeacherDailyWorkLog = {
      id: `wl-${crypto.randomUUID().slice(0, 8)}`,
      teacherEmail: cleanStr(body.teacherEmail, 160, authCtx.email),
      teacherName: cleanStr(body.teacherName, 160, authCtx.displayName || 'Giáo viên'),
      workDate: cleanStr(body.workDate, 20, nowIso.slice(0, 10)),
      category: body.category || 'teaching',
      classGroup: cleanStr(body.classGroup, 120, 'Lớp ZPD'),
      title: cleanStr(body.title, 200, 'Nhật ký công việc'),
      summary: cleanStr(body.summary, 600),
      studentsImpacted: Math.max(0, Math.round(asNum(body.studentsImpacted, 1))),
      durationMinutes: Math.max(5, Math.round(asNum(body.durationMinutes, 45))),
      status: body.status || 'done',
      createdAt: nowIso,
    };
    state.teacherWorkLogs = [log, ...state.teacherWorkLogs];
    await saveEdgeErpState(c.env, getExecCtx(c), state);
    return c.json({ ok: true, log, teacherWorkLogs: state.teacherWorkLogs }, 201, headers);
  });

  app.patch('/api/erp/teacher-work/logs/:id', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isStaffRole(authCtx)) return c.json({ ok: false, error: 'Staff required.' }, 403, headers);
    const id = cleanStr(c.req.param('id'), 80);
    const body = (await c.req.json().catch(() => ({}))) as Partial<TeacherDailyWorkLog>;
    const state = await loadEdgeErpState(c.env);
    state.teacherWorkLogs = state.teacherWorkLogs.map((l) => (l.id === id ? { ...l, ...body, id } : l));
    await saveEdgeErpState(c.env, getExecCtx(c), state);
    return c.json({ ok: true, teacherWorkLogs: state.teacherWorkLogs }, 200, headers);
  });

  app.post('/api/erp/teacher-work/plans', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isStaffRole(authCtx)) return c.json({ ok: false, error: 'Staff required.' }, 403, headers);
    const body = (await c.req.json().catch(() => ({}))) as Partial<TeacherLessonPlanItem>;
    const state = await loadEdgeErpState(c.env);
    const nowIso = new Date().toISOString();
    const plan: TeacherLessonPlanItem = {
      id: `lp-${crypto.randomUUID().slice(0, 8)}`,
      teacherEmail: cleanStr(body.teacherEmail, 160, authCtx.email),
      teacherName: cleanStr(body.teacherName, 160, authCtx.displayName || 'Giáo viên'),
      title: cleanStr(body.title, 200, 'Giáo án ZPD mới'),
      grade: cleanStr(body.grade, 40, 'Lớp 9'),
      topic: cleanStr(body.topic, 160),
      zpdFocus: cleanStr(body.zpdFocus, 300),
      sessionsCount: Math.max(1, Math.round(asNum(body.sessionsCount, 3))),
      linkedExamTitle: cleanStr(body.linkedExamTitle, 200) || undefined,
      status: body.status || 'draft',
      updatedAt: nowIso,
    };
    state.teacherLessonPlans = [plan, ...state.teacherLessonPlans];
    await saveEdgeErpState(c.env, getExecCtx(c), state);
    return c.json({ ok: true, plan, teacherLessonPlans: state.teacherLessonPlans }, 201, headers);
  });

  app.patch('/api/erp/notifications/read', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isStaffRole(authCtx)) return c.json({ ok: false, error: 'Staff required.' }, 403, headers);
    const body = (await c.req.json().catch(() => ({}))) as { id?: string; markAll?: boolean };
    const state = await loadEdgeErpState(c.env);
    state.notifications = state.notifications.map((n) =>
      body.markAll || n.id === body.id ? { ...n, read: true } : n
    );
    await saveEdgeErpState(c.env, getExecCtx(c), state);
    return c.json({ ok: true, notifications: state.notifications }, 200, headers);
  });

  /* ------------------------------------------------------------------------ */
  /* 5. Sample Data Seed & Clear (Preserves Custom Frontend `cms_config`)     */
  /* ------------------------------------------------------------------------ */
  app.get('/api/system/seed-summary', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) return c.json({ ok: false, error: 'Admin required.' }, 401, headers);
    const state = await loadEdgeErpState(c.env);
    return c.json(
      {
        ok: true,
        runtime: 'cloudflare-workers-edge',
        hasSampleData: Boolean(state.lastSeededAt || state.orders.length > 0),
        lastSeededAt: state.lastSeededAt || null,
        summary: {
          backendErpAndGovernance: {
            erpCatalogProducts: state.catalog.length,
            erpPosOrders: state.orders.length,
            erpCashbookEntries: state.cashbook.length,
            erpCampaigns: state.campaigns.length,
            erpAffiliates: state.affiliates.length,
          },
          frontend: { onlineAssignments: 0 },
          classroomAndRoles: { students: 0 },
        },
      },
      200,
      headers
    );
  });

  app.post('/api/system/seed-all', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) return c.json({ ok: false, error: 'Admin required.' }, 401, headers);
    const seeded = createFullStandardizedErpSeed();
    const execCtx = getExecCtx(c);
    await saveEdgeErpState(c.env, execCtx, seeded);

    if (c.env.DB) {
      execCtx.waitUntil(
        c.env.DB.prepare(
          `INSERT INTO tks_d1_collections (
             collection_key, domain_tier, category, payload_json, record_count, size_bytes, sha256_hash, is_public_kv_safe, updated_at
           ) VALUES (?, 'system', 'seed', ?, 1, 64, '', 0, ?)
           ON CONFLICT(collection_key) DO UPDATE SET payload_json = excluded.payload_json, updated_at = excluded.updated_at`
        )
          .bind(
            SEED_STATUS_KEY,
            JSON.stringify({ seeded: true, lastSeededAt: seeded.lastSeededAt }),
            seeded.lastSeededAt
          )
          .run()
          .catch(() => undefined)
      );
    }

    await writeEdgeAudit(c.env, execCtx, c.req.raw, authCtx, 'system.seed_all', 'tks_d1_collections', ERP_COLLECTION_KEY, 'Nạp bộ dữ liệu mẫu ERP trên Cloudflare D1 (giữ nguyên CMS Frontend)');

    return c.json(
      {
        ok: true,
        runtime: 'cloudflare-workers-edge',
        frontendCmsPreserved: true,
        erp: { ...seeded, taxReport: computeEdgeErpTaxReport(seeded) },
        summary: {
          backendErpAndGovernance: {
            erpCatalogProducts: seeded.catalog.length,
            erpPosOrders: seeded.orders.length,
            erpCashbookEntries: seeded.cashbook.length,
            erpCampaigns: seeded.campaigns.length,
            erpAffiliates: seeded.affiliates.length,
          },
          frontend: { onlineAssignments: 3 },
          classroomAndRoles: { students: 12 },
        },
      },
      200,
      headers
    );
  });

  app.post('/api/system/clear-sample-data', async (c) => {
    const headers = buildCorsHeaders(c.req.raw, c.env);
    const authCtx = await resolveEdgeAuthContext(
      c.req.raw,
      c.env as unknown as Parameters<typeof resolveEdgeAuthContext>[1]
    );
    if (!isAdminRole(authCtx)) return c.json({ ok: false, error: 'Admin required.' }, 401, headers);

    // Strictly preserves `cms_config` custom Frontend branding & theme!
    const cleanErp = createEmptyCleanErpState();
    const execCtx = getExecCtx(c);
    await saveEdgeErpState(c.env, execCtx, cleanErp);

    await writeEdgeAudit(c.env, execCtx, c.req.raw, authCtx, 'system.clear_sample_data', 'tks_d1_collections', ERP_COLLECTION_KEY, 'Xoá dữ liệu mẫu trên Cloudflare D1, bảo toàn 100% CMS & giao diện Frontend');

    return c.json(
      {
        ok: true,
        runtime: 'cloudflare-workers-edge',
        frontendCmsPreserved: true,
        erp: { ...cleanErp, taxReport: computeEdgeErpTaxReport(cleanErp) },
      },
      200,
      headers
    );
  });
}
