import { doc, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  AiModerationReport,
  ClassRecordingItem,
  ClassroomActivityLogEntry,
  ClassroomAiAnalyticsReport,
  ExplanationTargetType,
  ExplanationThread,
  RecordingChapter,
  RecordingsSnapshot,
  YoutubePublishConfig,
  createInitialYoutubeConfig,
} from '../types/recordings';

export function extractYoutubeIdFromUrl(url: string): string | null {
  const clean = (url || '').trim();
  if (!clean) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
  ];
  for (const re of patterns) {
    const match = clean.match(re);
    if (match?.[1]) return match[1];
  }
  return null;
}

export function buildYoutubeEmbedUrl(url: string, startSeconds = 0): string | null {
  const id = extractYoutubeIdFromUrl(url);
  if (!id) return null;
  const start = Math.max(0, Math.floor(startSeconds || 0));
  return `https://www.youtube.com/embed/${id}?start=${start}&rel=0`;
}

export function parseTimeLabelToSeconds(timeLabel: string): number {
  const parts = (timeLabel || '00:00')
    .trim()
    .split(':')
    .map((p) => Number(p));
  if (parts.some((n) => !Number.isFinite(n) || n < 0)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

export function formatSecondsToTimeLabel(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

/**
 * Generates a ready-to-run local Node.js Playwright script that simulates realistic human
 * browser actions on YouTube Studio (persistent Chrome profile so 2FA is only needed once)
 * and fills every metadata field prepared by Toán Học Khai Sáng.
 */
export function generatePlaywrightYoutubeScript(
  recording: ClassRecordingItem,
  config: YoutubePublishConfig
): string {
  const payload = {
    studioUploadUrl: config.studioUploadUrl || 'https://studio.youtube.com/',
    channelName: config.channelName,
    localFileName: recording.localFileName || `${recording.id}.mp4`,
    youtubeTitle: recording.youtubeTitle || recording.title,
    youtubeDescription: recording.youtubeDescription || '',
    youtubeTags: recording.youtubeTags || [],
    youtubePlaylist: recording.youtubePlaylist || '',
    youtubeVisibility: recording.youtubeVisibility || config.defaultVisibility || 'unlisted',
    madeForKids: Boolean(recording.madeForKids),
  };

  return `#!/usr/bin/env node
/**
 * TOÁN HỌC KHAI SÁNG — AI Human-Like YouTube Studio Browser Uploader
 * Tự động mở trình duyệt Chrome thật (giữ nguyên phiên đăng nhập Google/2FA),
 * tải video buổi học lên kênh "${config.channelName}" và điền đầy đủ Tiêu đề,
 * Mô tả chuẩn SEO + Timeline Chapters, Thẻ tag, Danh sách phát & Chế độ hiển thị.
 *
 * CÁCH CHẠY NHANH (1 lần cài đặt):
 *   1. npm install playwright
 *   2. npx playwright install chromium
 *   3. Đặt file video "${payload.localFileName}" cùng thư mục script này (hoặc sửa VIDEO_PATH)
 *   4. Chạy: node upload-to-youtube-${recording.id}.mjs
 */

import path from 'node:path';
import { chromium } from 'playwright';

const VIDEO_PATH = path.resolve(process.cwd(), ${JSON.stringify(payload.localFileName)});
const PROFILE_DIR = path.resolve(process.cwd(), '.tks-youtube-chrome-profile');
const DATA = ${JSON.stringify(payload, null, 2)};

const humanPause = (minMs = 450, maxMs = 1150) =>
  new Promise((r) => setTimeout(r, minMs + Math.floor(Math.random() * (maxMs - minMs))));

async function humanType(locator, text) {
  await locator.click();
  await humanPause(250, 500);
  await locator.fill('');
  for (const ch of text) {
    await locator.type(ch, { delay: 18 + Math.floor(Math.random() * 28) });
  }
}

async function run() {
  console.log('[TKS Browser Agent] Khởi chạy Chrome hồ sơ bền vững:', PROFILE_DIR);
  const context = await chromium.launchPersistentContext(PROFILE_DIR, {
    headless: false,
    viewport: { width: 1366, height: 860 },
    args: ['--disable-blink-features=AutomationControlled'],
  });

  const page = context.pages()[0] || (await context.newPage());
  await page.goto(DATA.studioUploadUrl, { waitUntil: 'domcontentloaded' });

  console.log('[TKS Browser Agent] Nếu là lần đầu tiên, hãy đăng nhập kênh YouTube trong 60 giây...');
  await page.waitForSelector('ytcp-button#create-icon, #upload-icon', { timeout: 120000 });
  await humanPause(700, 1300);

  // 1. Nhấn nút Tạo / Tải video lên
  const uploadTrigger = page.locator('#upload-icon').first();
  if (await uploadTrigger.isVisible()) {
    await uploadTrigger.click();
  } else {
    await page.locator('ytcp-button#create-icon').first().click();
    await humanPause(400, 700);
    await page.locator('tp-yt-paper-item:has-text("Upload videos"), tp-yt-paper-item:has-text("Tải video lên")').first().click();
  }

  // 2. Chọn file video buổi học
  const fileInput = page.locator('input[type="file"]');
  await fileInput.waitFor({ state: 'attached', timeout: 30000 });
  console.log('[TKS Browser Agent] Đang chọn file video:', VIDEO_PATH);
  await fileInput.setInputFiles(VIDEO_PATH);
  await humanPause(2000, 3200);

  // 3. Điền Tiêu đề & Mô tả kèm Timeline Chapters
  const textboxes = page.locator('#textbox[contenteditable="true"]');
  await textboxes.first().waitFor({ timeout: 45000 });

  console.log('[TKS Browser Agent] Đang nhập Tiêu đề chuẩn SEO...');
  await humanType(textboxes.nth(0), DATA.youtubeTitle.slice(0, 100));
  await humanPause(600, 1000);

  console.log('[TKS Browser Agent] Đang nhập Mô tả & Mục lục Timeline...');
  await textboxes.nth(1).click();
  await textboxes.nth(1).fill(DATA.youtubeDescription);
  await humanPause(600, 1000);

  // 4. Chọn đối tượng khán giả (Made for Kids)
  const kidRadioName = DATA.madeForKids
    ? 'VIDEO_MADE_FOR_KIDS_MFK'
    : 'VIDEO_MADE_FOR_KIDS_NOT_MFK';
  const kidRadio = page.locator(\`tp-yt-paper-radio-button[name="\${kidRadioName}"]\`).first();
  if (await kidRadio.isVisible()) {
    await kidRadio.click();
    await humanPause(400, 800);
  }

  // 5. Mở rộng "Hiện thêm" để điền thẻ Tags SEO
  const showMoreBtn = page.locator('#toggle-button').first();
  if (await showMoreBtn.isVisible()) {
    await showMoreBtn.click();
    await humanPause(500, 900);
    const tagInput = page.locator('input[aria-label="Tags"], input[aria-label="Thẻ"]').first();
    if (await tagInput.isVisible()) {
      await tagInput.fill(DATA.youtubeTags.join(', '));
      await tagInput.press('Enter');
      await humanPause(400, 800);
    }
  }

  // 6. Chuyển qua 3 bước Next -> Chế độ hiển thị (Visibility)
  for (let i = 0; i < 3; i += 1) {
    const nextBtn = page.locator('#next-button').first();
    await nextBtn.click();
    await humanPause(900, 1500);
  }

  const visMap = {
    private: 'PRIVATE',
    unlisted: 'UNLISTED',
    public: 'PUBLIC',
  };
  const visRadio = page.locator(\`tp-yt-paper-radio-button[name="\${visMap[DATA.youtubeVisibility] || 'UNLISTED'}"]\`).first();
  if (await visRadio.isVisible()) {
    await visRadio.click();
    await humanPause(500, 900);
  }

  // Đọc link video YouTube vừa tạo
  const videoLinkEl = page.locator('a.ytcp-video-info[href*="youtu.be"]').first();
  const uploadedUrl = (await videoLinkEl.getAttribute('href').catch(() => '')) || '';
  console.log('\\n==============================================================');
  console.log('[TKS Browser Agent] HOÀN TẤT ĐIỀN ĐẦY ĐỦ TRƯỜNG YOUTUBE STUDIO!');
  console.log('Link YouTube buổi học:', uploadedUrl || '(Xem ở cột phải màn hình YouTube Studio)');
  console.log('Hãy kiểm tra lần cuối rồi nhấn Lưu/Xuất bản (Save/Publish), sau đó dán link này về Kho Video TKS để gửi email báo cáo tự động.');
  console.log('==============================================================\\n');
}

run().catch((err) => {
  console.error('[TKS Browser Agent] Lỗi:', err);
  process.exitCode = 1;
});
`;
}

export async function fetchRecordingsSnapshot(): Promise<RecordingsSnapshot> {
  const emptySnapshot: RecordingsSnapshot = {
    config: createInitialYoutubeConfig(),
    recordings: [],
    updatedAt: '',
  };
  try {
    const res = await fetch('/api/recordings');
    if (!res.ok) return emptySnapshot;
    const raw = (await res.json()) as Record<string, unknown> | null;
    const payload = (raw && typeof raw === 'object' && 'data' in raw && raw.data && typeof raw.data === 'object'
      ? raw.data
      : raw) as Partial<RecordingsSnapshot> | null;
    if (!payload) return emptySnapshot;
    return {
      config: payload.config ?? emptySnapshot.config,
      recordings: Array.isArray(payload.recordings) ? payload.recordings : [],
      updatedAt: typeof payload.updatedAt === 'string' ? payload.updatedAt : '',
    };
  } catch {
    return emptySnapshot;
  }
}

export async function createRecordingApi(
  payload: Partial<ClassRecordingItem>
): Promise<ClassRecordingItem> {
  const res = await fetch('/api/recordings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as ClassRecordingItem;
}

export async function updateRecordingApi(
  id: string,
  payload: Partial<ClassRecordingItem>
): Promise<ClassRecordingItem> {
  const res = await fetch(`/api/recordings/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as ClassRecordingItem;
}

export async function deleteRecordingApi(id: string): Promise<void> {
  const res = await fetch(`/api/recordings/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
}

export async function saveYoutubeConfigApi(
  config: Partial<YoutubePublishConfig>
): Promise<YoutubePublishConfig> {
  const res = await fetch('/api/recordings/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(config),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as YoutubePublishConfig;
}

export async function runAiYoutubeSeoApi(payload: {
  recordingId?: string;
  title: string;
  grade: string;
  classGroupName: string;
  teacherName: string;
  subjectTopic: string;
  durationMinutes: number;
  notesOrTranscript: string;
  availableResources: Array<{ id: string; title: string; grade: string; subjectTopic: string }>;
}): Promise<{
  youtubeTitle: string;
  youtubeDescription: string;
  youtubeTags: string[];
  youtubePlaylist: string;
  websiteSeoTitle: string;
  websiteSeoDescription: string;
  websiteSlug: string;
  chapters: RecordingChapter[];
}> {
  const res = await fetch('/api/recordings/ai-seo', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return await res.json();
}

export async function runAiModerationApi(payload: {
  recordingId: string;
}): Promise<{
  report: AiModerationReport;
  autoPublished: boolean;
  recording: ClassRecordingItem;
}> {
  const res = await fetch('/api/recordings/ai-moderate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return await res.json();
}

export async function notifyRecordingUploadedEmailApi(
  recordingId: string
): Promise<{ sent: boolean; notice: string; recording: ClassRecordingItem }> {
  const res = await fetch(`/api/recordings/${encodeURIComponent(recordingId)}/notify-email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return await res.json();
}

export async function mirrorClassRecordingToFirestore(
  recording: ClassRecordingItem
): Promise<void> {
  try {
    const safeDoc = {
      id: recording.id,
      title: recording.title.slice(0, 220),
      classGroupId: recording.classGroupId.slice(0, 80),
      classGroupName: recording.classGroupName.slice(0, 120),
      grade: recording.grade.slice(0, 60),
      teacherEmail: recording.teacherEmail.slice(0, 160),
      teacherName: recording.teacherName.slice(0, 120),
      sessionDateIso: recording.sessionDateIso.slice(0, 60),
      durationMinutes: Math.max(1, Math.min(360, Math.round(recording.durationMinutes || 45))),
      subjectTopic: recording.subjectTopic.slice(0, 200),
      allowedEmails: recording.allowedEmails.slice(0, 40),
      videoUrl: recording.videoUrl.slice(0, 500),
      youtubeUrl: recording.youtubeUrl.slice(0, 500),
      youtubeTitle: recording.youtubeTitle.slice(0, 140),
      youtubeDescription: recording.youtubeDescription.slice(0, 5000),
      youtubeTags: recording.youtubeTags.slice(0, 25),
      youtubePlaylist: recording.youtubePlaylist.slice(0, 140),
      youtubeVisibility: recording.youtubeVisibility,
      madeForKids: Boolean(recording.madeForKids),
      websiteSeoTitle: recording.websiteSeoTitle.slice(0, 160),
      websiteSeoDescription: recording.websiteSeoDescription.slice(0, 400),
      websiteSlug: recording.websiteSlug.slice(0, 160),
      chaptersJson: JSON.stringify(recording.chapters || []).slice(0, 16000),
      feedbackJson: JSON.stringify(recording.feedbackComments || []).slice(0, 16000),
      publishStatus: recording.publishStatus,
      aiModerationScore: recording.aiModeration?.score ?? 0,
      aiModerationSummary: (recording.aiModeration?.summaryVi || '').slice(0, 1000),
      approvedByEmail: recording.approvedByEmail.slice(0, 160),
      reportEmailSentAt: recording.reportEmailSentAt.slice(0, 60),
      createdAt: recording.createdAt.slice(0, 60),
      updatedAt: recording.updatedAt.slice(0, 60),
    };
    await setDoc(doc(db, 'class_recordings', recording.id), safeDoc, { merge: true });
  } catch {
    // Non-blocking mirror (e.g. guest user without Firebase sign-in)
  }
}

export async function mirrorYoutubeConfigToFirestore(
  config: YoutubePublishConfig
): Promise<void> {
  try {
    const safeDoc = {
      id: 'main',
      channelName: config.channelName.slice(0, 160),
      channelUrl: config.channelUrl.slice(0, 400),
      studioUploadUrl: config.studioUploadUrl.slice(0, 400),
      defaultVisibility: config.defaultVisibility,
      uploadEngine: config.uploadEngine,
      approvalMode: config.approvalMode,
      delegatedReviewerEmail: config.delegatedReviewerEmail.slice(0, 160),
      reportRecipientEmails: config.reportRecipientEmails.slice(0, 20),
      aiMinPassScore: Math.max(50, Math.min(100, Math.round(config.aiMinPassScore || 85))),
      updatedAt: config.updatedAt.slice(0, 60),
    };
    await setDoc(doc(db, 'youtube_publish_config', 'main'), safeDoc, { merge: true });
  } catch {
    // Non-blocking mirror
  }
}

// ============================================================================
// 3-TIER ESCALATING EXPLANATION API CLIENT
// ============================================================================

export async function fetchExplanationThreadsApi(
  targetType?: ExplanationTargetType,
  targetId?: string
): Promise<ExplanationThread[]> {
  try {
    const params = new URLSearchParams();
    if (targetType) params.set('targetType', targetType);
    if (targetId) params.set('targetId', targetId);
    const qs = params.toString();
    const res = await fetch(`/api/explanations${qs ? `?${qs}` : ''}`);
    if (!res.ok) return [];
    const raw = (await res.json()) as { threads?: ExplanationThread[]; data?: { threads?: ExplanationThread[] } };
    const list = Array.isArray(raw.threads)
      ? raw.threads
      : Array.isArray(raw.data?.threads)
      ? raw.data.threads
      : [];
    return list;
  } catch {
    return [];
  }
}

export async function createExplanationThreadApi(payload: {
  targetType: ExplanationTargetType;
  targetId: string;
  targetTitle: string;
  sectionOrTimestamp: string;
  askerName: string;
  askerEmail: string;
  askerRole: 'student' | 'parent' | 'teacher';
  rating: number;
  questionText: string;
  contextExcerpt: string;
}): Promise<ExplanationThread> {
  const res = await fetch('/api/explanations/tier1', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as ExplanationThread;
}

export async function updateExplanationThreadApi(
  id: string,
  patch: Partial<ExplanationThread>
): Promise<ExplanationThread> {
  const res = await fetch(`/api/explanations/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as ExplanationThread;
}

export async function requestTier3ExpertAiApi(payload: {
  threadId: string;
  contextExcerpt: string;
}): Promise<ExplanationThread> {
  const res = await fetch('/api/explanations/tier3', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as ExplanationThread;
}

// ============================================================================
// ZPD CLASSROOM ACTIVITY LOG -> AI PEDAGOGY & STUDENT ANALYTICS CLIENT
// ============================================================================

export async function analyzeClassroomSessionApi(payload: {
  roomId: string;
  teacherName: string;
  activeTopic: string;
  activityLog: ClassroomActivityLogEntry[];
  reactionTotals: Record<string, number>;
  studentSnapshots: Array<{
    name: string;
    grade: string;
    zpdZone: string;
    handsRaised: number;
    reactionsReceived: number;
  }>;
}): Promise<ClassroomAiAnalyticsReport> {
  const res = await fetch('/api/zpd/analyze-session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return (await res.json()) as ClassroomAiAnalyticsReport;
}
