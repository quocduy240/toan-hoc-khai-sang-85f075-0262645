/**
 * @deprecated Local Express fallback routes for AI Studio preview compatibility.
 * Production edge routing lives in `src/worker/honoApp.ts` + `src/worker.ts` (Cloudflare Workers + Hono + Durable Objects).
 * For local Cloudflare emulation, use `npx wrangler dev` (see `docs/CLOUDFLARE_LOCAL_DEV.md`).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type { Express, Request, Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  createSlidingRateLimiter,
  requireVerifiedAdmin,
  requireVerifiedStaff,
  requireVerifiedUser,
  type AuthenticatedRequest,
} from './securityGuard.ts';
import {
  DEFAULT_CLOUDFLARE_MEDIA_SETTINGS,
  buildCloudflareMediaStatusSummary,
  buildStreamPlaybackUrls,
  resolvePublicMediaIds,
  syncCloudflareStreamOutputCreate,
  syncCloudflareStreamOutputDelete,
  syncCloudflareStreamOutputToggle,
  verifyCloudflareStreamWebhookSignature,
  type CloudflareMediaEnv,
  type CloudflareMediaSettings,
  type SimulcastPlatform,
} from '../src/worker/cloudflareMedia.ts';
import {
  AI_GOVERNANCE_COLLECTION_KEY,
  AI_MODULE_DESCRIPTORS,
  countEnabledAiModules,
} from '../src/core/policy/aiGovernancePolicy.ts';
import {
  orchestrateAdaptiveWorksheet,
  runDeterministicSelfTestSuite,
} from '../src/core/services/classroomIntelligenceOrchestrator.ts';
import { loadLocalAiGovernancePolicy, saveLocalAiGovernancePolicy } from './aiPolicyStore.ts';
import {
  AGENT_TASK_DESCRIPTORS,
  executeEdgeAgent,
  isValidAgentTaskType,
  runAgentVerificationSuite,
  summarizeAiUsageTelemetry,
  TIMEOUT_GUARD_MS,
  type AiUsageLogRecord,
} from '../src/services/agent/index.ts';

export interface LocalRbacUser {
  uid: string;
  email: string;
  displayName: string;
  role: 'superadmin' | 'admin' | 'teacher' | 'student' | 'parent';
  status: string;
  gradeLevel: string;
  updatedAt: string;
}

export interface LocalAuditLog {
  id: string;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId: string;
  ipHash: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface LocalOrder {
  id: string;
  orderCode: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string;
  items: unknown[];
  totalVnd: number;
  voucherCode: string | null;
  status: 'pending_payment' | 'paid' | 'fulfilled' | 'cancelled';
  paymentRef: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface LocalPayment {
  id: string;
  orderCode: string;
  provider: string;
  providerTxId: string;
  amountVnd: number;
  verifiedHmac: boolean;
  createdAt: string;
}

export interface LocalZpdMasteryRecord {
  id: string;
  studentId: string;
  studentName: string;
  grade: string;
  topicCode: string;
  topicLabel: string;
  masteryScore: number;
  zpdZone: 'comfort' | 'zpd_optimal' | 'frustration';
  attemptsCount: number;
  lastErrorPattern: string;
  recommendedAction: string;
  updatedAt: string;
}

interface FullstackStoreData {
  rbacUsers: LocalRbacUser[];
  auditLogs: LocalAuditLog[];
  orders: LocalOrder[];
  payments: LocalPayment[];
  zpdMastery: LocalZpdMasteryRecord[];
  cloudflareMediaSettings: CloudflareMediaSettings;
  aiUsageLogs: AiUsageLogRecord[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'fullstack-store.json');

function loadStore(): FullstackStoreData {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf-8')) as Partial<FullstackStoreData>;
      return {
        rbacUsers: Array.isArray(parsed.rbacUsers) ? parsed.rbacUsers : [],
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        payments: Array.isArray(parsed.payments) ? parsed.payments : [],
        zpdMastery: Array.isArray(parsed.zpdMastery) ? parsed.zpdMastery : [],
        cloudflareMediaSettings: {
          ...DEFAULT_CLOUDFLARE_MEDIA_SETTINGS,
          ...(parsed.cloudflareMediaSettings || {}),
          publicChannelLinks: {
            ...DEFAULT_CLOUDFLARE_MEDIA_SETTINGS.publicChannelLinks,
            ...(parsed.cloudflareMediaSettings?.publicChannelLinks || {}),
          },
          outputs: Array.isArray(parsed.cloudflareMediaSettings?.outputs)
            ? parsed.cloudflareMediaSettings.outputs
            : [],
        },
        aiUsageLogs: Array.isArray(parsed.aiUsageLogs) ? parsed.aiUsageLogs : [],
      };
    }
  } catch {
    // Initialize clean empty store
  }
  return {
    rbacUsers: [],
    auditLogs: [],
    orders: [],
    payments: [],
    zpdMastery: [],
    cloudflareMediaSettings: { ...DEFAULT_CLOUDFLARE_MEDIA_SETTINGS, outputs: [] },
    aiUsageLogs: [],
  };
}

function saveStore(store: FullstackStoreData): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmpPath = `${STORE_PATH}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
    fs.renameSync(tmpPath, STORE_PATH);
  } catch {
    // Non-fatal in read-only sandboxes
  }
}

function cleanStr(value: unknown, maxLen: number, fallback = ''): string {
  if (typeof value !== 'string') return fallback;
  return value.trim().slice(0, maxLen) || fallback;
}

function computeZpdZone(score: number): 'comfort' | 'zpd_optimal' | 'frustration' {
  if (score >= 82) return 'comfort';
  if (score >= 48) return 'zpd_optimal';
  return 'frustration';
}

function resolveVerifiedRole(
  u?: AuthenticatedRequest['authUser']
): 'superadmin' | 'admin' | 'teacher' | 'student' | 'guest' {
  if (!u) return 'guest';
  if (u.isSuperAdmin) return 'superadmin';
  if (u.isAdmin) return 'admin';
  if (u.isTeacher) return 'teacher';
  return 'student';
}

function appendAudit(
  store: FullstackStoreData,
  req: AuthenticatedRequest,
  action: string,
  entityType: string,
  entityId: string,
  metadata: Record<string, unknown> = {}
): void {
  const ip = req.ip || req.socket.remoteAddress || 'local';
  const ipHash = crypto.createHash('sha256').update(ip).digest('hex').slice(0, 16);
  const entry: LocalAuditLog = {
    id: crypto.randomUUID(),
    actorEmail: req.authUser?.email || 'anonymous',
    actorRole: resolveVerifiedRole(req.authUser),
    action,
    entityType,
    entityId,
    ipHash,
    metadata,
    createdAt: new Date().toISOString(),
  };
  store.auditLogs = [entry, ...store.auditLogs].slice(0, 500);
}

const aiCache = new Map<string, { text: string; expiresAt: number }>();

export function registerFullstackRoutes(app: Express): void {
  const store = loadStore();

  // 1. Unified Current Session Identity
  app.get('/api/me', (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const u = authReq.authUser;
    res.json({
      ok: true,
      authenticated: Boolean(u),
      role: resolveVerifiedRole(u),
      email: u?.email || null,
      displayName: u?.name || null,
      authMethod: u ? 'firebase_jwt' : 'none',
    });
  });

  // 2. Admin 5-Role RBAC Directory
  app.get('/api/admin/rbac', requireVerifiedAdmin, (_req: Request, res: Response) => {
    res.json({ ok: true, users: store.rbacUsers });
  });

  app.post('/api/admin/rbac', requireVerifiedAdmin, (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const body = (req.body || {}) as Record<string, unknown>;
    const email = cleanStr(body.email, 200).toLowerCase();
    const role = cleanStr(body.role, 32, 'student').toLowerCase() as LocalRbacUser['role'];
    const validRoles: LocalRbacUser['role'][] = ['superadmin', 'admin', 'teacher', 'student', 'parent'];
    if (!email || !email.includes('@') || !validRoles.includes(role)) {
      res.status(400).json({ ok: false, error: 'Email và vai trò hợp lệ là bắt buộc.' });
      return;
    }
    const now = new Date().toISOString();
    const next: LocalRbacUser = {
      uid: cleanStr(body.uid, 128) || `rbac:${email}`,
      email,
      displayName: cleanStr(body.displayName ?? body.display_name, 160, email.split('@')[0]),
      role,
      status: cleanStr(body.status, 32, 'active'),
      gradeLevel: cleanStr(body.gradeLevel ?? body.grade_level, 32),
      updatedAt: now,
    };
    const idx = store.rbacUsers.findIndex((u) => u.email === email);
    if (idx >= 0) store.rbacUsers[idx] = next;
    else store.rbacUsers.unshift(next);
    appendAudit(store, authReq, 'rbac.upsert', 'tks_users_rbac', email, { role, status: next.status });
    saveStore(store);
    res.json({ ok: true, user: next });
  });

  app.put('/api/admin/rbac', requireVerifiedAdmin, (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const body = (req.body || {}) as Record<string, unknown>;
    const email = cleanStr(body.email, 200).toLowerCase();
    const role = cleanStr(body.role, 32, 'student').toLowerCase() as LocalRbacUser['role'];
    const validRoles: LocalRbacUser['role'][] = ['superadmin', 'admin', 'teacher', 'student', 'parent'];
    if (!email || !email.includes('@') || !validRoles.includes(role)) {
      res.status(400).json({ ok: false, error: 'Email và vai trò hợp lệ là bắt buộc.' });
      return;
    }
    const now = new Date().toISOString();
    const next: LocalRbacUser = {
      uid: cleanStr(body.uid, 128) || `rbac:${email}`,
      email,
      displayName: cleanStr(body.displayName ?? body.display_name, 160, email.split('@')[0]),
      role,
      status: cleanStr(body.status, 32, 'active'),
      gradeLevel: cleanStr(body.gradeLevel ?? body.grade_level, 32),
      updatedAt: now,
    };
    const idx = store.rbacUsers.findIndex((u) => u.email === email);
    if (idx >= 0) store.rbacUsers[idx] = next;
    else store.rbacUsers.unshift(next);
    appendAudit(store, authReq, 'rbac.upsert', 'tks_users_rbac', email, { role, status: next.status });
    saveStore(store);
    res.json({ ok: true, user: next });
  });

  // 3. Immutable Audit Trail & Cron Execution Logs
  app.get('/api/admin/audit-logs', requireVerifiedAdmin, (req: Request, res: Response) => {
    const limit = Math.min(200, Math.max(10, Number.parseInt(String(req.query.limit || '60'), 10) || 60));
    res.json({ ok: true, logs: store.auditLogs.slice(0, limit) });
  });

  app.get('/api/admin/ai-policy', requireVerifiedAdmin, (_req: Request, res: Response) => {
    const policy = loadLocalAiGovernancePolicy();
    const serverAiKeyConfigured = Boolean((process.env.GEMINI_API_KEY || '').trim());
    res.json({
      ok: true,
      policy,
      modules: AI_MODULE_DESCRIPTORS,
      serverAiKeyConfigured,
      activeAiModulesCount: countEnabledAiModules(policy),
      defaultMode: 'deterministic_only',
    });
  });

  app.put('/api/admin/ai-policy', requireVerifiedAdmin, (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const actor = authReq.authUser?.email || authReq.authUser?.name || 'admin';
    const saved = saveLocalAiGovernancePolicy(req.body || {}, actor);
    const serverAiKeyConfigured = Boolean((process.env.GEMINI_API_KEY || '').trim());
    appendAudit(store, authReq, 'ai_policy.update', 'tks_d1_collections', AI_GOVERNANCE_COLLECTION_KEY, {
      mode: saved.mode,
      modules: saved.modules,
      fallbackToDeterministicOnAiError: saved.fallbackToDeterministicOnAiError,
    });
    saveStore(store);
    res.json({
      ok: true,
      policy: saved,
      modules: AI_MODULE_DESCRIPTORS,
      serverAiKeyConfigured,
      activeAiModulesCount: countEnabledAiModules(saved),
    });
  });

  app.post('/api/admin/ai-policy/self-test', requireVerifiedAdmin, (_req: Request, res: Response) => {
    const report = runDeterministicSelfTestSuite();
    res.json({ ok: true, report });
  });

  app.get('/api/admin/cron-logs', requireVerifiedAdmin, (_req: Request, res: Response) => {
    res.json({
      ok: true,
      logs: [
        {
          id: 'local-cron-reminders',
          jobName: 't_minus_10m_class_reminders',
          cronExpr: '*/10 * * * *',
          status: 'ok',
          processedCount: 0,
          details: { mode: 'local-dev-interval', schedule: 'Mỗi 10 phút trên Cloudflare Edge' },
          executedAt: new Date().toISOString(),
        },
        {
          id: 'local-cron-digest',
          jobName: 'weekly_zpd_parent_digest',
          cronExpr: '0 12 * * SUN',
          status: 'ok',
          processedCount: store.zpdMastery.length,
          details: { mode: 'cloudflare-cron-ready', totalMasteryRecords: store.zpdMastery.length },
          executedAt: new Date().toISOString(),
        },
      ],
    });
  });

  // 4. Orders Checkout & VietQR HMAC Webhook
  app.post('/api/orders/checkout', (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const body = (req.body || {}) as Record<string, unknown>;
    const buyerName = cleanStr(body.buyerName ?? body.customerName ?? body.name, 200);
    const totalVnd = Math.max(0, Math.round(Number(body.totalVnd ?? body.amount ?? 0) || 0));
    if (!buyerName || totalVnd <= 0) {
      res.status(400).json({ ok: false, error: 'Thông tin người mua và số tiền hợp lệ là bắt buộc.' });
      return;
    }
    const id = crypto.randomUUID();
    const orderCode =
      cleanStr(body.orderCode, 40) || `TKS${Date.now().toString().slice(-6)}${id.slice(0, 4).toUpperCase()}`;
    const now = new Date().toISOString();
    const order: LocalOrder = {
      id,
      orderCode,
      buyerName,
      buyerPhone: cleanStr(body.buyerPhone ?? body.phone, 40),
      buyerEmail: cleanStr(body.buyerEmail ?? body.email, 200).toLowerCase() || authReq.authUser?.email || '',
      items: Array.isArray(body.items) ? body.items : [],
      totalVnd,
      voucherCode: cleanStr(body.voucherCode, 64) || null,
      status: 'pending_payment',
      paymentRef: null,
      version: 1,
      createdAt: now,
      updatedAt: now,
    };
    store.orders.unshift(order);
    appendAudit(store, authReq, 'order.create', 'tks_orders', orderCode, { totalVnd });
    saveStore(store);
    res.status(201).json({ ok: true, ...order });
  });

  app.get('/api/orders', requireVerifiedStaff, (_req: Request, res: Response) => {
    res.json({ ok: true, orders: store.orders });
  });

  app.post('/api/webhooks/vietqr', (req: Request, res: Response) => {
    const secret = (process.env.VIETQR_WEBHOOK_SECRET || '').trim();
    if (!secret) {
      res.status(503).json({ ok: false, error: 'VIETQR_WEBHOOK_SECRET chưa được cấu hình.' });
      return;
    }
    const rawBody = JSON.stringify(req.body || {});
    const sigHeader = String(
      req.headers['x-vietqr-signature'] || req.headers['x-sepay-signature'] || req.headers['x-signature'] || ''
    )
      .replace(/^sha256=/i, '')
      .trim()
      .toLowerCase();
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
    if (
      !sigHeader ||
      sigHeader.length !== expected.length ||
      !crypto.timingSafeEqual(Buffer.from(sigHeader), Buffer.from(expected))
    ) {
      res.status(401).json({ ok: false, error: 'Invalid webhook HMAC-SHA256 signature.' });
      return;
    }

    const body = (req.body || {}) as Record<string, unknown>;
    const provider = cleanStr(body.provider ?? body.gateway, 40, 'vietqr');
    const providerTxId = cleanStr(body.providerTxId ?? body.transactionId ?? body.referenceCode ?? body.id, 128);
    const amountVnd = Math.round(Number(body.amountVnd ?? body.transferAmount ?? body.amount ?? 0) || 0);
    const content = cleanStr(body.content ?? body.description ?? body.orderCode, 300);
    const match = /TKS[A-Z0-9]{6,16}/i.exec(content);
    const orderCode = cleanStr(body.orderCode, 64) || (match ? match[0].toUpperCase() : '');

    if (!providerTxId || amountVnd <= 0 || !orderCode) {
      res.status(400).json({ ok: false, error: 'Thiếu providerTxId, amountVnd hoặc orderCode.' });
      return;
    }

    const dup = store.payments.find((p) => p.providerTxId === providerTxId);
    if (dup) {
      res.json({ ok: true, idempotent: true, paymentId: dup.id, orderCode: dup.orderCode });
      return;
    }

    const now = new Date().toISOString();
    const payment: LocalPayment = {
      id: crypto.randomUUID(),
      orderCode,
      provider,
      providerTxId,
      amountVnd,
      verifiedHmac: true,
      createdAt: now,
    };
    store.payments.unshift(payment);

    const order = store.orders.find((o) => o.orderCode === orderCode);
    let markedPaid = false;
    if (order && amountVnd >= order.totalVnd) {
      order.status = 'paid';
      order.paymentRef = providerTxId;
      order.version += 1;
      order.updatedAt = now;
      markedPaid = true;
    }

    appendAudit(store, req as AuthenticatedRequest, 'payment.vietqr_confirmed', 'tks_orders', orderCode, {
      providerTxId,
      amountVnd,
      markedPaid,
    });
    saveStore(store);
    res.json({ ok: true, paymentId: payment.id, orderCode, orderMarkedPaid: markedPaid, processedAt: now });
  });

  // 5. Layer 5 — Closed-Loop ZPD Mastery Graph
  app.get('/api/zpd/mastery', requireVerifiedUser, (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const role = resolveVerifiedRole(authReq.authUser);
    const isStaff = role === 'admin' || role === 'superadmin' || role === 'teacher';
    const requestedStudentId = cleanStr(req.query.studentId, 128);
    const grade = cleanStr(req.query.grade, 32);

    let items = store.zpdMastery;
    if (!isStaff) {
      const selfId = authReq.authUser?.uid || authReq.authUser?.email || '';
      items = items.filter((item) => item.studentId === selfId);
    } else if (requestedStudentId) {
      items = items.filter((item) => item.studentId === requestedStudentId);
    } else if (grade) {
      items = items.filter((item) => item.grade === grade);
    }

    res.json({ ok: true, items });
  });

  app.post('/api/zpd/mastery', requireVerifiedUser, (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const role = resolveVerifiedRole(authReq.authUser);
    const isStaff = role === 'admin' || role === 'superadmin' || role === 'teacher';
    const body = (req.body || {}) as Record<string, unknown>;

    const studentId = isStaff
      ? cleanStr(body.studentId, 128) || authReq.authUser?.uid || authReq.authUser?.email || ''
      : authReq.authUser?.uid || authReq.authUser?.email || '';
    const studentName = cleanStr(body.studentName, 160, authReq.authUser?.name || 'Học sinh TKS');
    const grade = cleanStr(body.grade, 32, '12');
    const topicCode = cleanStr(body.topicCode, 80);
    const topicLabel = cleanStr(body.topicLabel, 200);
    if (!studentId || !topicCode || !topicLabel) {
      res.status(400).json({ ok: false, error: 'studentId, topicCode và topicLabel là bắt buộc.' });
      return;
    }

    const masteryScore = Math.max(0, Math.min(100, Math.round(Number(body.masteryScore ?? 50) || 0)));
    const zpdZone = computeZpdZone(masteryScore);
    const lastErrorPattern = cleanStr(body.lastErrorPattern, 300);
    const recommendedAction =
      cleanStr(body.recommendedAction, 300) ||
      (zpdZone === 'frustration'
        ? 'Ôn lại định nghĩa nền + ví dụ trực quan có gợi ý bước 1'
        : zpdZone === 'zpd_optimal'
          ? 'Luyện 3 bài vận dụng tương tự trong vùng ZPD mục tiêu'
          : 'Mở rộng bài toán vận dụng cao / hình học 3D trực quan');

    const id = `${studentId}::${topicCode}`;
    const now = new Date().toISOString();
    const existingIdx = store.zpdMastery.findIndex((item) => item.id === id);
    const record: LocalZpdMasteryRecord = {
      id,
      studentId,
      studentName,
      grade,
      topicCode,
      topicLabel,
      masteryScore,
      zpdZone,
      attemptsCount: existingIdx >= 0 ? store.zpdMastery[existingIdx].attemptsCount + 1 : 1,
      lastErrorPattern,
      recommendedAction,
      updatedAt: now,
    };

    if (existingIdx >= 0) store.zpdMastery[existingIdx] = record;
    else store.zpdMastery.unshift(record);

    appendAudit(store, authReq, 'zpd_mastery.upsert', 'tks_zpd_mastery', id, { masteryScore, zpdZone });
    saveStore(store);
    res.json({ ok: true, item: record });
  });

  // 6. Layer 5 — Deterministic-First Adaptive ZPD Worksheet Generator (Optional AI gated by Backend Policy)
  app.post('/api/ai/adaptive-worksheet', async (req: Request, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const studentName = cleanStr(body.studentName, 120, 'Học sinh');
    const grade = cleanStr(body.grade, 32, '12');
    const topicLabel = cleanStr(body.topicLabel, 200);
    const masteryScore = Math.max(0, Math.min(100, Math.round(Number(body.masteryScore ?? 55) || 0)));
    const errorPattern = cleanStr(body.lastErrorPattern, 300);

    if (!topicLabel) {
      res.status(400).json({ ok: false, error: 'topicLabel là bắt buộc.' });
      return;
    }

    const zpdZone = computeZpdZone(masteryScore);
    const policy = loadLocalAiGovernancePolicy();
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    const serverAiKeyConfigured = Boolean(apiKey);

    const orch = await orchestrateAdaptiveWorksheet(
      { studentName, grade, topicLabel, masteryScore, lastErrorPattern: errorPattern },
      { policy, serverAiKeyConfigured },
      async (baseline) => {
        const prompt = [
          `Học sinh: ${studentName} (Lớp ${grade})`,
          `Chủ đề: ${topicLabel}`,
          `Mức độ làm chủ hiện tại: ${masteryScore}% (Vùng ZPD: ${zpdZone})`,
          errorPattern ? `Lỗi thường gặp gần nhất: ${errorPattern}` : '',
          'Hãy tạo một Phiếu Bài Tập ZPD thích ứng gồm đúng 3 câu hỏi tăng dần độ khó (Câu 1: củng cố nền tảng; Câu 2: vận dụng đúng vùng ZPD; Câu 3: thử thách có gợi ý mở), kèm hướng dẫn từng bước ngắn gọn bằng tiếng Việt và ký hiệu LaTeX.',
        ]
          .filter(Boolean)
          .join('\n');

        const cacheKey = crypto.createHash('sha256').update(prompt).digest('hex').slice(0, 24);
        const cached = aiCache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
          return { data: { ...baseline, text: cached.text }, modelUsed: 'gemini-4-hydrogen' };
        }

        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
        });
        const response = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: prompt,
          config: {
            systemInstruction:
              'Bạn là chuyên gia thiết kế phiếu học tập Toán theo phương pháp Vùng Phát Triển Gần (ZPD) của Toán Học Khai Sáng. Trình bày sạch sẽ, dễ in, bám sát chương trình GDPT 2018.',
            maxOutputTokens: 1600,
          },
        });
        const text = (response.text || '').trim();
        if (!text) throw new Error('Mô hình AI không trả về nội dung.');
        aiCache.set(cacheKey, { text, expiresAt: Date.now() + 3600_000 });
        return { data: { ...baseline, text }, modelUsed: 'gemini-4-hydrogen' };
      }
    );

    if (!orch.ok) {
      res.status(503).json({ ok: false, error: orch.error || 'Không thể tạo phiếu bài tập ZPD.' });
      return;
    }

    res.json({
      ok: true,
      text: orch.data.text,
      answer: orch.data.text,
      zpdZone: orch.data.zpdZone,
      cached: false,
      engine: orch.meta.engine,
      latencyMs: orch.meta.latencyMs,
      deterministicVerified: orch.meta.deterministicVerified,
      modelUsed: orch.meta.modelUsed || 'deterministic-zpd-worksheet-v1',
      fallbackNotice: orch.meta.fallbackNotice,
    });
  });

  // 7. Cloudflare Realtime SFU + Stream Live Simulcast + Auto-VOD Settings & Outputs
  const envView = () => process.env as unknown as CloudflareMediaEnv;

  app.get('/api/cloudflare/media/config', (req: Request, res: Response) => {
    const authUser = (req as AuthenticatedRequest).authUser;
    const isStaff = Boolean(authUser && (authUser.isAdmin || authUser.isTeacher));
    const store = loadStore();
    const summary = buildCloudflareMediaStatusSummary(envView(), store.cloudflareMediaSettings);
    if (!isStaff) {
      res.json({
        ...summary,
        settings: {
          ...summary.settings,
          outputs: summary.settings.outputs.map((o) => ({
            ...o,
            rtmpUrl: '',
            maskedKeyHint: '',
          })),
        },
      });
      return;
    }
    res.json(summary);
  });

  app.put('/api/cloudflare/media/settings', requireVerifiedStaff, (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const body = (req.body || {}) as Record<string, unknown>;
    const store = loadStore();
    const prev = store.cloudflareMediaSettings;
    const allowedRoutes = new Set(['all', 'cluster-1', 'cluster-2', 'cluster-3', 'cluster-4', 'bridge']);
    const defaultAudioRoute =
      typeof body.defaultAudioRoute === 'string' && allowedRoutes.has(body.defaultAudioRoute)
        ? (body.defaultAudioRoute as CloudflareMediaSettings['defaultAudioRoute'])
        : prev.defaultAudioRoute;
    const videoQuality: '720p30' | '1080p30' =
      body.videoQuality === '1080p30' ? '1080p30' : body.videoQuality === '720p30' ? '720p30' : prev.videoQuality;
    const rawLinks = (body.publicChannelLinks && typeof body.publicChannelLinks === 'object'
      ? body.publicChannelLinks
      : {}) as Record<string, unknown>;

    store.cloudflareMediaSettings = {
      ...prev,
      defaultAudioRoute,
      autoHideStudents: typeof body.autoHideStudents === 'boolean' ? body.autoHideStudents : prev.autoHideStudents,
      videoQuality,
      autoArchiveVod: typeof body.autoArchiveVod === 'boolean' ? body.autoArchiveVod : prev.autoArchiveVod,
      publicChannelLinks: {
        youtube: typeof rawLinks.youtube === 'string' ? cleanStr(rawLinks.youtube, 300) : prev.publicChannelLinks.youtube,
        facebook: typeof rawLinks.facebook === 'string' ? cleanStr(rawLinks.facebook, 300) : prev.publicChannelLinks.facebook,
        tiktok: typeof rawLinks.tiktok === 'string' ? cleanStr(rawLinks.tiktok, 300) : prev.publicChannelLinks.tiktok,
        zalo: typeof rawLinks.zalo === 'string' ? cleanStr(rawLinks.zalo, 300) : prev.publicChannelLinks.zalo,
      },
      updatedAt: new Date().toISOString(),
    };
    appendAudit(store, authReq, 'cloudflare_media.settings_update', 'cloudflare_media', 'settings');
    saveStore(store);
    res.json({ ok: true, settings: store.cloudflareMediaSettings });
  });

  app.get('/api/cloudflare/stream/outputs', requireVerifiedStaff, (_req: Request, res: Response) => {
    const store = loadStore();
    res.json({ ok: true, outputs: store.cloudflareMediaSettings.outputs });
  });

  app.post('/api/cloudflare/stream/outputs', requireVerifiedStaff, async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const body = (req.body || {}) as Record<string, unknown>;
    const created = await syncCloudflareStreamOutputCreate(envView(), {
      platform: cleanStr(body.platform, 32, 'youtube') as SimulcastPlatform,
      label: cleanStr(body.label, 120),
      rtmpUrl: cleanStr(body.rtmpUrl, 300),
      streamKey: cleanStr(body.streamKey, 300),
      publicUrl: cleanStr(body.publicUrl, 300),
      enabled: body.enabled !== false,
    });
    if (!created.ok || !created.record) {
      res.status(400).json({ ok: false, error: created.error || 'Không thể tạo kênh phát đa nền tảng.' });
      return;
    }
    const store = loadStore();
    store.cloudflareMediaSettings = {
      ...store.cloudflareMediaSettings,
      outputs: [
        created.record,
        ...store.cloudflareMediaSettings.outputs.filter((o) => o.uid !== created.record!.uid),
      ],
      updatedAt: new Date().toISOString(),
    };
    appendAudit(store, authReq, 'stream_output.create', 'cloudflare_stream_outputs', created.record.uid);
    saveStore(store);
    res.status(201).json({
      ok: true,
      output: created.record,
      outputs: store.cloudflareMediaSettings.outputs,
      warning: created.cloudflareWarning,
    });
  });

  app.patch('/api/cloudflare/stream/outputs/:uid', requireVerifiedStaff, async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const outputUid = cleanStr(req.params.uid, 128);
    const body = (req.body || {}) as Record<string, unknown>;
    const enabled = body.enabled !== false;
    const toggleRes = await syncCloudflareStreamOutputToggle(envView(), outputUid, enabled);
    if (!toggleRes.ok) {
      res.status(502).json({ ok: false, error: toggleRes.error || 'Lỗi bật/tắt kênh phát trên Cloudflare Stream.' });
      return;
    }
    const store = loadStore();
    const nowIso = new Date().toISOString();
    store.cloudflareMediaSettings.outputs = store.cloudflareMediaSettings.outputs.map((o) =>
      o.uid === outputUid
        ? {
            ...o,
            enabled,
            label: typeof body.label === 'string' ? cleanStr(body.label, 120, o.label) : o.label,
            publicUrl: typeof body.publicUrl === 'string' ? cleanStr(body.publicUrl, 300) : o.publicUrl,
            updatedAt: nowIso,
          }
        : o
    );
    store.cloudflareMediaSettings.updatedAt = nowIso;
    appendAudit(store, authReq, 'stream_output.toggle', 'cloudflare_stream_outputs', outputUid);
    saveStore(store);
    res.json({ ok: true, outputs: store.cloudflareMediaSettings.outputs });
  });

  app.delete('/api/cloudflare/stream/outputs/:uid', requireVerifiedStaff, async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const outputUid = cleanStr(req.params.uid, 128);
    await syncCloudflareStreamOutputDelete(envView(), outputUid);
    const store = loadStore();
    store.cloudflareMediaSettings.outputs = store.cloudflareMediaSettings.outputs.filter((o) => o.uid !== outputUid);
    store.cloudflareMediaSettings.updatedAt = new Date().toISOString();
    appendAudit(store, authReq, 'stream_output.delete', 'cloudflare_stream_outputs', outputUid);
    saveStore(store);
    res.json({ ok: true, outputs: store.cloudflareMediaSettings.outputs });
  });

  app.post('/api/cloudflare/stream/webhook', async (req: Request, res: Response) => {
    const webhookSecret = (process.env.CLOUDFLARE_STREAM_WEBHOOK_SECRET || '').trim();
    if (!webhookSecret) {
      res.status(503).json({
        ok: false,
        error: 'CLOUDFLARE_STREAM_WEBHOOK_SECRET chưa được cấu hình trên máy chủ.',
      });
      return;
    }
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body || {});
    const sigHeader = String(req.headers['webhook-signature'] || '');
    const valid = await verifyCloudflareStreamWebhookSignature(webhookSecret, sigHeader, rawBody);
    if (!valid) {
      res.status(401).json({ ok: false, error: 'Invalid Cloudflare Stream Webhook-Signature.' });
      return;
    }
    const payload = (typeof req.body === 'object' && req.body ? req.body : {}) as Record<string, unknown>;
    const uid = cleanStr(payload.uid, 128);
    if (!uid || payload.readyToStream !== true) {
      res.json({ ok: true, received: true, uid, readyToStream: Boolean(payload.readyToStream) });
      return;
    }
    const ids = resolvePublicMediaIds(envView());
    const playback = buildStreamPlaybackUrls(ids.customerSubdomain, uid);
    res.json({
      ok: true,
      archived: true,
      recordingId: `cf-stream-${uid}`,
      videoUrl: playback.iframeUrl || playback.hlsUrl,
    });
  });

  // ===========================================================================
  // 8. EDGE AI AGENT BRIDGE (LOCAL EXPRESS PARITY · 3000ms GUARD · GRACEFUL FALLBACK)
  // ===========================================================================
  const agentRateLimiter = createSlidingRateLimiter({
    windowMs: 60_000,
    maxRequests: 30,
    bucketName: 'ai',
    errorMessageVi: 'Bạn thao tác quá nhanh trên Edge AI Agent. Vui lòng thử lại sau ít giây.',
  });

  app.post('/api/agent/execute', agentRateLimiter, async (req: Request, res: Response) => {
    const authReq = req as AuthenticatedRequest;
    const body = (req.body || {}) as Record<string, unknown>;
    if (!isValidAgentTaskType(body.taskType)) {
      res.status(400).json({
        ok: false,
        error: 'taskType không hợp lệ.',
        supportedTaskTypes: Object.keys(AGENT_TASK_DESCRIPTORS),
      });
      return;
    }

    const prompt = typeof body.prompt === 'string' ? body.prompt : '';
    const context =
      body.context && typeof body.context === 'object' && !Array.isArray(body.context)
        ? (body.context as Record<string, unknown>)
        : undefined;
    const wantsStream =
      body.stream === true ||
      String(req.headers.accept || '').toLowerCase().includes('text/event-stream');

    const authUser = authReq.authUser;
    const mappedRole: 'superadmin' | 'admin' | 'teacher' | 'student' | 'parent' | 'guest' =
      authUser?.isSuperAdmin
        ? 'superadmin'
        : authUser?.isAdmin
        ? 'admin'
        : authUser?.isTeacher
        ? 'teacher'
        : authUser
        ? 'student'
        : 'guest';

    const agentReq = {
      taskType: body.taskType,
      prompt,
      context,
      actor: {
        authenticated: Boolean(authUser),
        email: authUser?.email || '',
        displayName: authUser?.name || authUser?.email || 'Khách',
        role: mappedRole,
      },
    };

    const agentEnv = {
      geminiApiKey: (process.env.GEMINI_API_KEY || '').trim() || undefined,
      policy: loadLocalAiGovernancePolicy(),
      toolAdapter: {
        readLocalZpdMastery: (studentEmail: string) => {
          const store = loadStore();
          const target = studentEmail.trim().toLowerCase();
          return store.zpdMastery
            .filter(
              (r) =>
                r.studentId.toLowerCase() === target ||
                r.studentName.toLowerCase().includes(target)
            )
            .map((r) => ({
              studentEmail: target,
              studentName: r.studentName,
              grade: r.grade,
              topicLabel: r.topicLabel,
              masteryScore: r.masteryScore,
              zpdZone: r.zpdZone,
            }));
        },
        searchLocalLibraryResources: (grade: string, keyword: string) => [
          {
            id: `res_local_${Date.now()}`,
            title: `Chuyên đề ${keyword || 'Toán GDPT 2018'} (${grade || 'Lớp 9–12'})`,
            grade: grade || 'Lớp 9–12',
            topic: keyword || 'Toán học Khai Sáng',
          },
        ],
      },
      onLocalUsageLog: (record: AiUsageLogRecord) => {
        const store = loadStore();
        store.aiUsageLogs = [record, ...store.aiUsageLogs].slice(0, 500);
        saveStore(store);
      },
    };

    if (wantsStream) {
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.write(
        `event: meta\ndata: ${JSON.stringify({
          taskType: agentReq.taskType,
          timeoutGuardMs: TIMEOUT_GUARD_MS,
          startedAt: Date.now(),
        })}\n\n`
      );
      const result = await executeEdgeAgent(agentReq, agentEnv);
      for (const tool of result.toolTrace) {
        res.write(`event: tool\ndata: ${JSON.stringify(tool)}\n\n`);
      }
      res.write(`event: result\ndata: ${JSON.stringify(result)}\n\n`);
      res.write(
        `event: done\ndata: ${JSON.stringify({
          ok: result.ok,
          latencyMs: result.latencyMs,
          degradedMode: result.degradedMode,
        })}\n\n`
      );
      res.end();
      return;
    }

    const result = await executeEdgeAgent(agentReq, agentEnv);
    const status = result.ok ? 200 : result.blockedRule === 'role_forbidden' ? 403 : 400;
    res.status(status).json(result);
  });

  app.get('/api/agent/telemetry', requireVerifiedAdmin, (req: Request, res: Response) => {
    const rawHours = Number(req.query.windowHours ?? 24);
    const windowHours = Number.isFinite(rawHours) ? Math.max(1, Math.min(168, Math.round(rawHours))) : 24;
    const store = loadStore();
    res.json({
      ok: true,
      runtime: 'local-express-parity',
      summary: summarizeAiUsageTelemetry(store.aiUsageLogs, windowHours),
      tasks: Object.values(AGENT_TASK_DESCRIPTORS).map((t) => ({
        taskType: t.taskType,
        taskGroup: t.taskGroup,
        labelVi: t.labelVi,
        mappedPolicyModule: t.mappedPolicyModule,
        requiresStaffRole: t.requiresStaffRole,
      })),
    });
  });

  app.post('/api/agent/self-test', requireVerifiedAdmin, async (_req: Request, res: Response) => {
    const report = await runAgentVerificationSuite();
    res.json({ ok: true, report });
  });
}
