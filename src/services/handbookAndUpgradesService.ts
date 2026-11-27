import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type {
  ExamCalcDiagnosticResult,
  ExamCalcKeyLogEntry,
  HandbookAnnotationKind,
  HandbookAnnotationRecord,
  HandbookSurface,
  HandbookZpdExplainerResponse,
  ProposalReactionEmoji,
  ReferralAttributionRecord,
  UpgradeProposalRecord,
  UpgradeProposalStatus,
} from '../types/handbookAndUpgrades';

const LOCAL_ANNOTATIONS_KEY = 'tks_handbook_annotations_v1';
const LOCAL_MASTERY_KEY = 'tks_handbook_mastery_v1';

// =============================================================================
// 1. Personal Handbook Annotations & Mastery Checklist (Local + Firestore Mirror)
// =============================================================================

export function loadLocalHandbookAnnotations(): HandbookAnnotationRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ANNOTATIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HandbookAnnotationRecord[]) : [];
  } catch {
    return [];
  }
}

export function saveLocalHandbookAnnotations(items: HandbookAnnotationRecord[]): void {
  try {
    window.localStorage.setItem(LOCAL_ANNOTATIONS_KEY, JSON.stringify(items.slice(0, 120)));
  } catch {
    // Ignore quota errors
  }
}

export function loadLocalMasteryChecklist(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(LOCAL_MASTERY_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function saveLocalMasteryChecklist(map: Record<string, boolean>): void {
  try {
    window.localStorage.setItem(LOCAL_MASTERY_KEY, JSON.stringify(map));
  } catch {
    // Ignore
  }
}

export async function syncHandbookAnnotationsFromFirestore(): Promise<HandbookAnnotationRecord[]> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return loadLocalHandbookAnnotations();
  try {
    const q = query(
      collection(db, 'handbook_annotations'),
      where('ownerUid', '==', user.uid)
    );
    const snap = await getDocs(q);
    const remote: HandbookAnnotationRecord[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      remote.push({
        id: docSnap.id,
        ownerUid: String(d.ownerUid || user.uid),
        surface: d.surface === 'backend' ? 'backend' : 'frontend',
        chapterId: String(d.chapterId || ''),
        kind: (d.kind || 'highlight_yellow') as HandbookAnnotationKind,
        quotedText: String(d.quotedText || ''),
        note: String(d.note || ''),
        aiAnswerSummary: String(d.aiAnswerSummary || ''),
        createdAt: d.createdAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
        updatedAt: d.updatedAt?.toDate?.()?.toISOString?.() || new Date().toISOString(),
      });
    });
    const local = loadLocalHandbookAnnotations();
    const byId = new Map<string, HandbookAnnotationRecord>();
    for (const item of local) byId.set(item.id, item);
    for (const item of remote) byId.set(item.id, item);
    const merged = Array.from(byId.values()).sort((a, b) =>
      b.updatedAt.localeCompare(a.updatedAt)
    );
    saveLocalHandbookAnnotations(merged);
    return merged;
  } catch {
    return loadLocalHandbookAnnotations();
  }
}

export async function upsertHandbookAnnotation(
  item: HandbookAnnotationRecord
): Promise<HandbookAnnotationRecord> {
  const local = loadLocalHandbookAnnotations();
  const next = [item, ...local.filter((x) => x.id !== item.id)];
  saveLocalHandbookAnnotations(next);

  const user = auth.currentUser;
  if (user && user.emailVerified) {
    try {
      const cleanId = item.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) || `ann-${Date.now()}`;
      await setDoc(doc(db, 'handbook_annotations', cleanId), {
        ownerUid: user.uid,
        surface: item.surface,
        chapterId: item.chapterId.slice(0, 80),
        kind: item.kind,
        quotedText: item.quotedText.slice(0, 400),
        note: item.note.slice(0, 1200),
        aiAnswerSummary: item.aiAnswerSummary.slice(0, 2400),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // Local copy already persisted cleanly
    }
  }
  return item;
}

export async function removeHandbookAnnotation(annotationId: string): Promise<void> {
  const local = loadLocalHandbookAnnotations().filter((x) => x.id !== annotationId);
  saveLocalHandbookAnnotations(local);
  const user = auth.currentUser;
  if (user && user.emailVerified) {
    try {
      const cleanId = annotationId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
      if (cleanId) await deleteDoc(doc(db, 'handbook_annotations', cleanId));
    } catch {
      // Ignore
    }
  }
}

// =============================================================================
// 2. AI 3-Level ZPD Phrase Explainer (Server-side Free Gemini 4 Flash)
// =============================================================================

export async function explainHandbookPhraseZpd(payload: {
  phrase: string;
  chapterTitle: string;
  surface: HandbookSurface;
  userRole: string;
  extraQuestion?: string;
}): Promise<HandbookZpdExplainerResponse> {
  const res = await fetch('/api/handbook/explain-term', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể kết nối AI giải thích 3 nấc ZPD lúc này.');
  }
  return (await res.json()) as HandbookZpdExplainerResponse;
}

// =============================================================================
// 3. Exam Calculator Key Log AI Diagnostic
// =============================================================================

export async function diagnoseExamCalculatorKeyLog(payload: {
  trackLabel: string;
  scoreSummary: string;
  entries: ExamCalcKeyLogEntry[];
}): Promise<ExamCalcDiagnosticResult> {
  const res = await fetch('/api/calculator/diagnose-keylog', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể phân tích nhật ký bấm máy lúc này.');
  }
  return (await res.json()) as ExamCalcDiagnosticResult;
}

// =============================================================================
// 4. Contextual Upgrade Proposals -> AI Studio .md Spec -> SuperAdmin Inbox
// =============================================================================

export async function fetchUpgradeProposals(): Promise<UpgradeProposalRecord[]> {
  const res = await fetch('/api/upgrade-proposals');
  if (!res.ok) throw new Error('Không thể tải hộp thư đề xuất nâng cấp.');
  const data = (await res.json()) as { proposals: UpgradeProposalRecord[] };
  return data.proposals || [];
}

export async function createUpgradeProposal(payload: {
  submitterUid: string;
  submitterName: string;
  submitterEmail: string;
  submitterRole: 'superadmin' | 'admin' | 'teacher' | 'parent' | 'student';
  contextSurface: HandbookSurface;
  contextModule: string;
  category: 'ux_ui' | 'pedagogy' | 'operations_crm' | 'security_calc' | 'viral_growth';
  urgency: 'normal' | 'high';
  title: string;
  originalIdea: string;
}): Promise<UpgradeProposalRecord> {
  const res = await fetch('/api/upgrade-proposals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể gửi đề xuất nâng cấp.');
  }
  const data = (await res.json()) as { proposal: UpgradeProposalRecord };
  void mirrorUpgradeProposalToFirestore(data.proposal);
  return data.proposal;
}

export async function regenerateProposalMarkdown(
  proposalId: string
): Promise<UpgradeProposalRecord> {
  const res = await fetch(`/api/upgrade-proposals/${encodeURIComponent(proposalId)}/regenerate-md`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể tái tạo file .md bằng AI.');
  }
  const data = (await res.json()) as { proposal: UpgradeProposalRecord };
  return data.proposal;
}

export async function updateUpgradeProposalStatus(
  proposalId: string,
  payload: {
    status: UpgradeProposalStatus;
    declineReason?: string;
    alternativeGuidance?: string;
    superAdminSummary?: string;
    releaseNote?: string;
    actorName?: string;
    actorEmail?: string;
  }
): Promise<UpgradeProposalRecord> {
  const res = await fetch(`/api/upgrade-proposals/${encodeURIComponent(proposalId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể cập nhật tiến trình đề xuất.');
  }
  const data = (await res.json()) as { proposal: UpgradeProposalRecord };
  return data.proposal;
}

export async function postProposalReply(
  proposalId: string,
  payload: {
    authorName: string;
    authorEmail: string;
    authorRole: 'superadmin' | 'admin' | 'teacher' | 'parent' | 'student';
    message: string;
  }
): Promise<UpgradeProposalRecord> {
  const res = await fetch(`/api/upgrade-proposals/${encodeURIComponent(proposalId)}/reply`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể gửi phản hồi.');
  }
  const data = (await res.json()) as { proposal: UpgradeProposalRecord };
  return data.proposal;
}

export async function toggleProposalReaction(
  proposalId: string,
  payload: {
    emoji: ProposalReactionEmoji;
    actorKey: string;
  }
): Promise<UpgradeProposalRecord> {
  const res = await fetch(`/api/upgrade-proposals/${encodeURIComponent(proposalId)}/react`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể cập nhật biểu cảm.');
  }
  const data = (await res.json()) as { proposal: UpgradeProposalRecord };
  return data.proposal;
}

export async function generateBatchReleaseMarkdown(
  proposalIds: string[]
): Promise<{ markdown: string; filename: string; count: number }> {
  const res = await fetch('/api/upgrade-proposals/batch-md', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ proposalIds }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể xuất file .md tổng hợp.');
  }
  return (await res.json()) as { markdown: string; filename: string; count: number };
}

async function mirrorUpgradeProposalToFirestore(p: UpgradeProposalRecord): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  try {
    const cleanId = p.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
    if (!cleanId) return;
    await setDoc(doc(db, 'upgrade_proposals', cleanId), {
      proposalCode: p.proposalCode.slice(0, 32),
      submitterUid: user.uid,
      submitterName: p.submitterName.slice(0, 80),
      submitterEmail: (user.email || p.submitterEmail).slice(0, 160),
      submitterRole: p.submitterRole,
      contextSurface: p.contextSurface,
      contextModule: p.contextModule.slice(0, 120),
      title: p.title.slice(0, 160),
      originalIdea: p.originalIdea.slice(0, 2500),
      aiMarkdownSpec: p.aiMarkdownSpec.slice(0, 14000),
      conflictRisk: p.conflictRisk,
      affectedModules: p.affectedModules.slice(0, 12),
      status: 'submitted',
      declineReason: p.declineReason.slice(0, 1200),
      superAdminSummary: p.superAdminSummary.slice(0, 1200),
      replies: p.replies.slice(0, 30),
      reactions: p.reactions,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Express server already persisted the proposal
  }
}

// =============================================================================
// 5. Viral Referral Attribution Tracking
// =============================================================================

export async function trackReferralVisit(payload: {
  refCode: string;
  referrerName?: string;
  sourceChannel: 'social_card' | 'resource_link' | 'a4_qr_code' | 'weekend_honor';
  landingPath: string;
}): Promise<void> {
  try {
    await fetch('/api/referrals/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-blocking analytics
  }
}

export async function fetchReferralStats(): Promise<{
  totalVisits: number;
  byCode: Record<string, { count: number; referrerName: string; lastSeen: string }>;
  recent: ReferralAttributionRecord[];
}> {
  const res = await fetch('/api/referrals');
  if (!res.ok) {
    return { totalVisits: 0, byCode: {}, recent: [] };
  }
  return (await res.json()) as {
    totalVisits: number;
    byCode: Record<string, { count: number; referrerName: string; lastSeen: string }>;
    recent: ReferralAttributionRecord[];
  };
}

export function downloadTextFile(filename: string, content: string, mime = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
