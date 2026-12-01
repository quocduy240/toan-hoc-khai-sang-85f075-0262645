import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { auth, db } from '../firebase';
import type {
  LibraryFolder,
  LibraryResourceItem,
  LibrarySnapshot,
} from '../types/library';
import { LIBRARY_TYPE_META } from '../types/library';
import { buildQrSvgDataUrl } from '../utils/qrSvgGenerator';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function sanitizeExternalUrl(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function extractYouTubeEmbedUrl(rawUrl: string): string | null {
  const safe = sanitizeExternalUrl(rawUrl);
  if (!safe) return null;
  try {
    const url = new URL(safe);
    const host = url.hostname.replace(/^www\./, '').toLowerCase();
    let videoId = '';
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (url.pathname === '/watch') {
        videoId = url.searchParams.get('v') || '';
      } else if (url.pathname.startsWith('/embed/')) {
        videoId = url.pathname.split('/')[2] || '';
      } else if (url.pathname.startsWith('/shorts/')) {
        videoId = url.pathname.split('/')[2] || '';
      }
    } else if (host === 'youtu.be') {
      videoId = url.pathname.slice(1).split('/')[0] || '';
    }
    if (videoId && /^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return `https://www.youtube.com/embed/${videoId}?rel=0`;
    }
    if (host === 'vimeo.com') {
      const vimeoId = url.pathname.replace(/^\//, '').split('/')[0] || '';
      if (/^\d{5,15}$/.test(vimeoId)) {
        return `https://player.vimeo.com/video/${vimeoId}`;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function isDirectVideoFileUrl(rawUrl: string): boolean {
  const safe = sanitizeExternalUrl(rawUrl);
  if (!safe) return false;
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(safe);
}

// =========================================================================
// Express REST API Sync (/api/library)
// =========================================================================

export async function fetchLibrarySnapshot(): Promise<LibrarySnapshot> {
  const res = await fetch('/api/library');
  if (!res.ok) throw new Error('Không thể tải dữ liệu thư viện.');
  const raw = (await res.json()) as Record<string, unknown> | null;
  const payload = (raw && typeof raw === 'object' && 'data' in raw && raw.data && typeof raw.data === 'object'
    ? raw.data
    : raw) as Partial<LibrarySnapshot> | null;
  return {
    resources: Array.isArray(payload?.resources) ? payload.resources : [],
    folders: Array.isArray(payload?.folders) ? payload.folders : [],
    updatedAt: typeof payload?.updatedAt === 'string' ? payload.updatedAt : '',
  };
}

export async function createLibraryResourceApi(
  item: Omit<LibraryResourceItem, 'id' | 'createdAt' | 'updatedAt' | 'downloadsCount' | 'viewsCount'> & {
    id?: string;
  }
): Promise<LibraryResourceItem> {
  const res = await fetch('/api/library/resources', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể lưu tài nguyên mới.');
  }
  const data = (await res.json()) as { item: LibraryResourceItem };
  return data.item;
}

export async function updateLibraryResourceApi(
  id: string,
  patch: Partial<LibraryResourceItem>
): Promise<LibraryResourceItem> {
  const res = await fetch(`/api/library/resources/${encodeURIComponent(id)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể cập nhật tài nguyên.');
  }
  const data = (await res.json()) as { item: LibraryResourceItem };
  return data.item;
}

export async function deleteLibraryResourceApi(id: string): Promise<void> {
  const res = await fetch(`/api/library/resources/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error('Không thể xóa tài nguyên.');
  }
}

export async function createLibraryFolderApi(
  folder: Omit<LibraryFolder, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<LibraryFolder> {
  const res = await fetch('/api/library/folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(folder),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Không thể tạo thư mục mới.');
  }
  const data = (await res.json()) as { folder: LibraryFolder };
  return data.folder;
}

export async function deleteLibraryFolderApi(id: string): Promise<void> {
  const res = await fetch(`/api/library/folders/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  if (!res.ok) {
    throw new Error('Không thể xóa thư mục.');
  }
}

// =========================================================================
// Cloud Firestore Mirror (Verified Gmail Users — Excludes Heavy Binary Data)
// =========================================================================

function toFirestoreSafeId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120);
  return cleaned || `lib_${Date.now()}`;
}

export async function mirrorLibraryResourceToFirestore(
  item: LibraryResourceItem,
  isCreate: boolean
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified) return false;
  try {
    const docId = toFirestoreSafeId(item.id);
    const ref = doc(db, 'library_resources', docId);
    const payload = {
      title: item.title.slice(0, 180),
      type: item.type,
      scope: item.scope,
      ownerUid: user.uid,
      ownerEmail: user.email.toLowerCase(),
      ownerName: (item.ownerName || user.displayName || 'Thành viên TKS').slice(0, 80),
      ownerRole: item.ownerRole,
      grade: item.grade.slice(0, 40),
      subjectTopic: item.subjectTopic.slice(0, 120),
      zpdZone: item.zpdZone,
      folderId: item.folderId.slice(0, 128),
      tags: item.tags.slice(0, 12).map((t) => String(t).slice(0, 40)),
      accentColor: item.accentColor.slice(0, 24),
      summary: item.summary.slice(0, 600),
      contentMarkdown: item.contentMarkdown.slice(0, 15000),
      latexSnippets: item.latexSnippets.slice(0, 12).map((s) => String(s).slice(0, 300)),
      videoUrl: item.videoUrl.slice(0, 400),
      externalUrl: item.externalUrl.slice(0, 400),
      attachmentName: item.attachmentName.slice(0, 140),
      attachmentMime: item.attachmentMime.slice(0, 80),
      isPinned: Boolean(item.isPinned),
      isFavorite: Boolean(item.isFavorite),
      personalNote: item.personalNote.slice(0, 2000),
      downloadsCount: Math.max(0, Math.floor(item.downloadsCount || 0)),
      viewsCount: Math.max(0, Math.floor(item.viewsCount || 0)),
      clonedFromId: item.clonedFromId.slice(0, 128),
      ...(isCreate ? { createdAt: serverTimestamp() } : {}),
      updatedAt: serverTimestamp(),
    };
    await setDoc(ref, payload, { merge: !isCreate });
    return true;
  } catch {
    return false;
  }
}

export async function deleteLibraryResourceFromFirestore(id: string): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  try {
    await deleteDoc(doc(db, 'library_resources', toFirestoreSafeId(id)));
  } catch {
    // Non-blocking fallback
  }
}

export async function mirrorLibraryFolderToFirestore(folder: LibraryFolder): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.email || !user.emailVerified) return false;
  try {
    const ref = doc(db, 'library_folders', toFirestoreSafeId(folder.id));
    await setDoc(ref, {
      name: folder.name.slice(0, 80),
      color: folder.color.slice(0, 24),
      iconName: folder.iconName.slice(0, 32),
      scope: folder.scope,
      ownerUid: user.uid,
      ownerEmail: user.email.toLowerCase(),
      description: folder.description.slice(0, 240),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch {
    return false;
  }
}

export function subscribePersonalAndCenterLibraryFirestore(
  userUid: string,
  onMerged: (items: LibraryResourceItem[]) => void
): Unsubscribe {
  const personalItems = new Map<string, LibraryResourceItem>();
  const centerItems = new Map<string, LibraryResourceItem>();

  const emit = () => {
    const merged = new Map<string, LibraryResourceItem>();
    centerItems.forEach((v, k) => merged.set(k, v));
    personalItems.forEach((v, k) => merged.set(k, v));
    onMerged(Array.from(merged.values()));
  };

  const toItem = (id: string, raw: Record<string, unknown>): LibraryResourceItem => {
    const toIso = (val: unknown) =>
      val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function'
        ? (val as { toDate: () => Date }).toDate().toISOString()
        : new Date().toISOString();
    return {
      id,
      title: String(raw.title || ''),
      type: (raw.type as LibraryResourceItem['type']) || 'document',
      scope: (raw.scope as LibraryResourceItem['scope']) || 'personal',
      ownerUid: String(raw.ownerUid || ''),
      ownerEmail: String(raw.ownerEmail || ''),
      ownerName: String(raw.ownerName || 'Thành viên TKS'),
      ownerRole: (raw.ownerRole as LibraryResourceItem['ownerRole']) || 'student',
      grade: String(raw.grade || 'Liên cấp (Lớp 4–12)'),
      subjectTopic: String(raw.subjectTopic || ''),
      zpdZone: (raw.zpdZone as LibraryResourceItem['zpdZone']) || 'all',
      folderId: String(raw.folderId || ''),
      tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
      accentColor: String(raw.accentColor || '#0F2D52'),
      summary: String(raw.summary || ''),
      contentMarkdown: String(raw.contentMarkdown || ''),
      latexSnippets: Array.isArray(raw.latexSnippets) ? raw.latexSnippets.map(String) : [],
      videoUrl: String(raw.videoUrl || ''),
      externalUrl: String(raw.externalUrl || ''),
      attachmentName: String(raw.attachmentName || ''),
      attachmentMime: String(raw.attachmentMime || ''),
      isPinned: Boolean(raw.isPinned),
      isFavorite: Boolean(raw.isFavorite),
      personalNote: String(raw.personalNote || ''),
      downloadsCount: Number(raw.downloadsCount || 0),
      viewsCount: Number(raw.viewsCount || 0),
      clonedFromId: String(raw.clonedFromId || ''),
      createdAt: toIso(raw.createdAt),
      updatedAt: toIso(raw.updatedAt),
    };
  };

  const qCenter = query(
    collection(db, 'library_resources'),
    where('scope', '==', 'center_shared')
  );
  const qPersonal = query(
    collection(db, 'library_resources'),
    where('ownerUid', '==', userUid)
  );

  const unsubCenter = onSnapshot(
    qCenter,
    (snap) => {
      centerItems.clear();
      snap.forEach((docSnap) => {
        centerItems.set(docSnap.id, toItem(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      emit();
    },
    () => {
      // Silent fallback to server REST API
    }
  );

  const unsubPersonal = onSnapshot(
    qPersonal,
    (snap) => {
      personalItems.clear();
      snap.forEach((docSnap) => {
        personalItems.set(docSnap.id, toItem(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      emit();
    },
    () => {
      // Silent fallback to server REST API
    }
  );

  return () => {
    unsubCenter();
    unsubPersonal();
  };
}

// =========================================================================
// Printable A4 HTML, Word (.doc), Markdown, Attachment Download & Sharing
// =========================================================================

function formatMarkdownLinesToHtml(md: string): string {
  const lines = (md || '').split(/\r?\n/);
  const htmlParts: string[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      htmlParts.push('<div style="height:8px"></div>');
    } else if (line.startsWith('## ')) {
      htmlParts.push(
        `<h2 style="font-size:15px;font-weight:700;color:#0F2D52;border-bottom:1px solid #CBD5E1;padding-bottom:4px;margin:18px 0 8px 0;">${escapeHtml(
          line.slice(3)
        )}</h2>`
      );
    } else if (line.startsWith('### ')) {
      htmlParts.push(
        `<h3 style="font-size:14px;font-weight:700;color:#163B6B;margin:12px 0 6px 0;">${escapeHtml(
          line.slice(4)
        )}</h3>`
      );
    } else if (line.startsWith('- ')) {
      htmlParts.push(
        `<p style="margin:4px 0 4px 16px;line-height:1.65;">• ${escapeHtml(line.slice(2))}</p>`
      );
    } else {
      htmlParts.push(`<p style="margin:5px 0;line-height:1.7;">${escapeHtml(line)}</p>`);
    }
  }
  return htmlParts.join('\n');
}

export function buildPrintableA4Html(item: LibraryResourceItem): string {
  const typeLabel = LIBRARY_TYPE_META[item.type]?.labelVi || 'Tài liệu học tập';
  const formulasHtml =
    item.latexSnippets.length > 0
      ? `<div style="margin-top:16px;padding:12px 14px;background:#F8FAFC;border:1px solid #CBD5E1;border-radius:6px;">
          <div style="font-size:12px;font-weight:700;color:#0F2D52;margin-bottom:6px;text-transform:uppercase;letter-spacing:0.04em;">Công thức trọng tâm</div>
          ${item.latexSnippets
            .map(
              (f) =>
                `<div style="font-family:'Cambria Math','Times New Roman',serif;font-size:14px;padding:4px 0;color:#0F2D52;"><code>${escapeHtml(
                  f
                )}</code></div>`
            )
            .join('')}
        </div>`
      : '';

  const noteHtml = item.personalNote.trim()
    ? `<div style="margin-top:18px;padding:12px 14px;background:#FFFBEB;border:1px solid #FDE68A;border-radius:6px;">
        <div style="font-size:12px;font-weight:700;color:#92400E;margin-bottom:4px;">Ghi chú cá nhân</div>
        <div style="font-size:13px;color:#78350F;line-height:1.6;">${escapeHtml(item.personalNote)}</div>
      </div>`
    : '';

  const shareLink = buildLibraryShareLink(item);
  const qrImgSrc = buildQrSvgDataUrl(shareLink);

  return `<!DOCTYPE html>
<html lang="vi">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(item.title)} — Toán Học Khai Sáng</title>
<style>
  @page { size: A4; margin: 18mm 16mm; }
  body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F2D52; margin: 0; padding: 24px; background: #fff; }
  .sheet { max-width: 780px; margin: 0 auto; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0F2D52; padding-bottom: 12px; margin-bottom: 18px; }
  .brand { font-size: 15px; font-weight: 800; letter-spacing: 0.02em; color: #0F2D52; }
  .slogan { font-size: 11px; color: #C8102E; margin-top: 2px; font-weight: 600; }
  .meta { text-align: right; font-size: 11px; color: #475569; line-height: 1.5; }
  .title { font-size: 20px; font-weight: 800; color: #0F2D52; margin: 0 0 8px 0; line-height: 1.3; }
  .summary { font-size: 13px; color: #334155; background: #F8FAFC; border: 1px solid #E2E8F0; padding: 10px 12px; border-radius: 6px; margin-bottom: 16px; }
  .footer { margin-top: 28px; padding-top: 12px; border-top: 1px solid #CBD5E1; font-size: 11px; color: #475569; display: flex; justify-content: space-between; align-items: center; gap: 16px; }
  .qr-box { display: flex; align-items: center; gap: 10px; background: #F8FAFC; border: 1px solid #CBD5E1; border-radius: 6px; padding: 6px 10px; }
  @media print { body { padding: 0; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div>
        <div class="brand">TOÁN HỌC KHAI SÁNG (TKS)</div>
        <div class="slogan">Trao Trí Thức - Gửi Yêu Thương · toankhaisang.app</div>
      </div>
      <div class="meta">
        <div><strong>${escapeHtml(typeLabel)}</strong> · ${escapeHtml(item.grade)}</div>
        <div>Chủ đề: ${escapeHtml(item.subjectTopic)}</div>
        <div>Tác giả: ${escapeHtml(item.ownerName)}</div>
      </div>
    </div>
    <h1 class="title">${escapeHtml(item.title)}</h1>
    ${item.summary ? `<div class="summary">${escapeHtml(item.summary)}</div>` : ''}
    <div style="font-size:14px;color:#0F2D52;">
      ${formatMarkdownLinesToHtml(item.contentMarkdown)}
    </div>
    ${formulasHtml}
    ${noteHtml}
    <div class="footer">
      <div>
        <div style="font-weight:700;color:#0F2D52;">Triết lý TKS: “Khai sáng cho trẻ - Hạnh phúc của thầy.”</div>
        <div style="margin-top:4px;color:#64748B;">Mã tài liệu: ${escapeHtml(item.id)} · ${escapeHtml(shareLink)}</div>
      </div>
      <div class="qr-box">
        <img src="${qrImgSrc}" width="72" height="72" alt="QR Giải thích 3 tầng TKS" />
        <div style="max-width:170px;line-height:1.4;">
          <div style="font-weight:700;color:#0F2D52;">Quét mã QR ôn tập</div>
          <div style="font-size:10px;color:#475569;">Mở Video lồng ghép & Giải thích 3 tầng ZPD</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;
}

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

function slugifyFileName(title: string): string {
  return (
    title
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .replace(/[^a-zA-Z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 60) || 'tai_lieu_tks'
  );
}

export function downloadResourceAsPrintableHtml(item: LibraryResourceItem) {
  const html = buildPrintableA4Html(item);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerBlobDownload(blob, `${slugifyFileName(item.title)}_A4_TKS.html`);
}

export function downloadResourceAsWordDoc(item: LibraryResourceItem) {
  const html = buildPrintableA4Html(item);
  const blob = new Blob(['\ufeff', html], {
    type: 'application/msword;charset=utf-8',
  });
  triggerBlobDownload(blob, `${slugifyFileName(item.title)}_TKS.doc`);
}

export function downloadResourceAsMarkdown(item: LibraryResourceItem) {
  const lines = [
    `# ${item.title}`,
    ``,
    `- **Phân loại:** ${LIBRARY_TYPE_META[item.type]?.labelVi || item.type}`,
    `- **Khối lớp:** ${item.grade}`,
    `- **Chuyên đề:** ${item.subjectTopic}`,
    `- **Tác giả:** ${item.ownerName}`,
    item.videoUrl ? `- **Video bài giảng:** ${item.videoUrl}` : '',
    item.externalUrl ? `- **Liên kết tài nguyên:** ${item.externalUrl}` : '',
    ``,
    item.summary ? `> ${item.summary}` : '',
    ``,
    item.contentMarkdown,
    ``,
    item.latexSnippets.length > 0 ? `## Công thức LaTeX\n${item.latexSnippets.map((l) => `$$${l}$$`).join('\n')}` : '',
    item.personalNote ? `\n## Ghi chú cá nhân\n${item.personalNote}` : '',
  ]
    .filter(Boolean)
    .join('\n');
  const blob = new Blob([lines], { type: 'text/markdown;charset=utf-8' });
  triggerBlobDownload(blob, `${slugifyFileName(item.title)}_TKS.md`);
}

export function downloadOriginalAttachment(item: LibraryResourceItem): boolean {
  if (!item.attachmentDataUrl) return false;
  const a = document.createElement('a');
  a.href = item.attachmentDataUrl;
  a.download = item.attachmentName || `${slugifyFileName(item.title)}_file`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  return true;
}

export function buildLibraryShareLink(item: LibraryResourceItem): string {
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://toankhaisang.app';
  return `${origin}/#library?item=${encodeURIComponent(item.id)}`;
}

export function buildLibraryShareMessage(item: LibraryResourceItem): string {
  const typeLabel = LIBRARY_TYPE_META[item.type]?.labelVi || 'Tài liệu';
  const link = buildLibraryShareLink(item);
  return [
    `[TOÁN HỌC KHAI SÁNG · THƯ VIỆN SỐ]`,
    `• ${typeLabel}: ${item.title}`,
    `• Khối lớp: ${item.grade} | Chuyên đề: ${item.subjectTopic}`,
    item.summary ? `• Tóm tắt: ${item.summary}` : '',
    `• Mở xem / In A4 / Tải ngay: ${link}`,
  ]
    .filter(Boolean)
    .join('\n');
}
