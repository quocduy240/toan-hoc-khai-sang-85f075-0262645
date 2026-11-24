import { useState, useEffect, useCallback } from 'react';
import {
  X,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Plus,
  Trash2,
  FileSpreadsheet,
  Copy,
  Check,
  Send,
  Link2,
} from 'lucide-react';
import type {
  CmsArticle,
  CmsData,
  GoogleFormFieldMap,
  GoogleFormSyncStatus,
  Lang,
} from '../types/app';

interface CmsDrawerProps {
  open: boolean;
  lang: Lang;
  cms: CmsData;
  onClose: () => void;
  onUpdated: (next: CmsData) => void;
  onOpenAutopilot: () => void;
}

const EMPTY_FIELD_MAP: GoogleFormFieldMap = {
  ticket: '',
  name: '',
  phone: '',
  grade: '',
  packageTitle: '',
  slot: '',
  note: '',
};

const FIELD_ORDER: Array<{
  key: keyof GoogleFormFieldMap;
  envName: string;
  labelVi: string;
  labelEn: string;
  sampleToken: string;
  matchHints: string[];
}> = [
  {
    key: 'ticket',
    envName: 'GOOGLE_FORM_ENTRY_TICKET',
    labelVi: 'Mã hồ sơ (KS-2026-XXXX)',
    labelEn: 'Reference Code',
    sampleToken: 'TICKET',
    matchHints: ['ticket', 'ks-', 'ma', 'code', 'ho so'],
  },
  {
    key: 'name',
    envName: 'GOOGLE_FORM_ENTRY_NAME',
    labelVi: 'Họ tên Phụ huynh / Học sinh',
    labelEn: 'Parent / Student Name',
    sampleToken: 'NAME',
    matchHints: ['name', 'ten', 'phu huynh', 'hoc sinh'],
  },
  {
    key: 'phone',
    envName: 'GOOGLE_FORM_ENTRY_PHONE',
    labelVi: 'Số điện thoại / Zalo',
    labelEn: 'Phone / Zalo',
    sampleToken: 'PHONE',
    matchHints: ['phone', 'sdt', 'zalo', '09', '08', '03', '07', '05', 'dien thoai'],
  },
  {
    key: 'grade',
    envName: 'GOOGLE_FORM_ENTRY_GRADE',
    labelVi: 'Khối lớp',
    labelEn: 'Grade Level',
    sampleToken: 'GRADE',
    matchHints: ['grade', 'lop', 'khoi'],
  },
  {
    key: 'packageTitle',
    envName: 'GOOGLE_FORM_ENTRY_PACKAGE',
    labelVi: 'Chương trình quan tâm',
    labelEn: 'Selected Program',
    sampleToken: 'PACKAGE',
    matchHints: ['package', 'chuong', 'khoa', 'goi', 'program'],
  },
  {
    key: 'slot',
    envName: 'GOOGLE_FORM_ENTRY_SLOT',
    labelVi: 'Khung giờ đánh giá',
    labelEn: 'Preferred Slot',
    sampleToken: 'SLOT',
    matchHints: ['slot', 'gio', 'khung', 'lich', 'time'],
  },
  {
    key: 'note',
    envName: 'GOOGLE_FORM_ENTRY_NOTE',
    labelVi: 'Ghi chú / Mục tiêu',
    labelEn: 'Goals / Notes',
    sampleToken: 'NOTE',
    matchHints: ['note', 'ghi chu', 'muc tieu', 'goal'],
  },
];

function parsePrefilledGoogleFormUrl(rawUrl: string): {
  actionUrl: string;
  entries: GoogleFormFieldMap;
  matchedCount: number;
} | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' || parsed.hostname !== 'docs.google.com') {
      return null;
    }
    const pathMatch = /^\/forms\/d\/(e\/)?([A-Za-z0-9_-]{10,120})\/(viewform|formResponse)$/.exec(
      parsed.pathname
    );
    if (!pathMatch) return null;
    const isPublished = pathMatch[1] ? 'e/' : '';
    const formId = pathMatch[2];
    const actionUrl = `https://docs.google.com/forms/d/${isPublished}${formId}/formResponse`;

    const rawPairs: Array<{ key: string; value: string }> = [];
    parsed.searchParams.forEach((value, key) => {
      if (/^entry\.[0-9]{4,16}$/.test(key) && !rawPairs.some((p) => p.key === key)) {
        rawPairs.push({ key, value: value.trim() });
      }
    });

    const entries: GoogleFormFieldMap = { ...EMPTY_FIELD_MAP };
    const usedKeys = new Set<string>();

    // Pass 1: Match by semantic sample values (e.g. TICKET, NAME, PHONE...)
    for (const field of FIELD_ORDER) {
      const hit = rawPairs.find((pair) => {
        if (usedKeys.has(pair.key)) return false;
        const normalizedVal = pair.value
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .toLowerCase();
        return field.matchHints.some((hint) => normalizedVal.includes(hint));
      });
      if (hit) {
        entries[field.key] = hit.key;
        usedKeys.add(hit.key);
      }
    }

    // Pass 2: Assign remaining entry.* params in document order to unassigned slots
    const remainingPairs = rawPairs.filter((p) => !usedKeys.has(p.key));
    let cursor = 0;
    for (const field of FIELD_ORDER) {
      if (!entries[field.key] && cursor < remainingPairs.length) {
        entries[field.key] = remainingPairs[cursor].key;
        cursor += 1;
      }
    }

    const matchedCount = Object.values(entries).filter(Boolean).length;
    return { actionUrl, entries, matchedCount };
  } catch {
    return null;
  }
}

export function CmsDrawer({
  open,
  lang,
  cms,
  onClose,
  onUpdated,
  onOpenAutopilot,
}: CmsDrawerProps) {
  const [draft, setDraft] = useState<CmsData>(cms);
  const [activeTab, setActiveTab] = useState<'hero' | 'articles' | 'courses' | 'faqs' | 'sheets'>(
    'articles'
  );
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Quick New Article Form inside CMS
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Phương pháp Toán tư duy');
  const [newExcerpt, setNewExcerpt] = useState('');
  const [newBody, setNewBody] = useState('');

  // Google Form -> Google Sheets Sync State
  const [sheetsStatus, setSheetsStatus] = useState<GoogleFormSyncStatus | null>(null);
  const [prefilledUrlInput, setPrefilledUrlInput] = useState('');
  const [formActionUrl, setFormActionUrl] = useState('');
  const [fieldMap, setFieldMap] = useState<GoogleFormFieldMap>(EMPTY_FIELD_MAP);
  const [sheetsBusy, setSheetsBusy] = useState(false);
  const [testingSync, setTestingSync] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);

  const loadSheetsStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/integrations/google-form');
      if (!res.ok) return;
      const data = (await res.json()) as GoogleFormSyncStatus;
      setSheetsStatus(data);
      if (data.configured) {
        setFieldMap(data.entries);
      }
    } catch {
      // Non-blocking status refresh
    }
  }, []);

  useEffect(() => {
    setDraft(cms);
  }, [cms, open]);

  useEffect(() => {
    if (open && activeTab === 'sheets') {
      void loadSheetsStatus();
    }
  }, [open, activeTab, loadSheetsStatus]);

  if (!open) return null;

  function handleParsePrefilledUrl() {
    setErrorMessage(null);
    setStatusMessage(null);
    const parsed = parsePrefilledGoogleFormUrl(prefilledUrlInput);
    if (!parsed) {
      setErrorMessage(
        lang === 'vi'
          ? 'Link không đúng định dạng Google Form (cần bắt đầu bằng https://docs.google.com/forms/d/.../viewform).'
          : 'Invalid Google Form link (must start with https://docs.google.com/forms/d/.../viewform).'
      );
      return;
    }
    setFormActionUrl(parsed.actionUrl);
    setFieldMap(parsed.entries);
    setStatusMessage(
      parsed.matchedCount > 0
        ? lang === 'vi'
          ? `Đã trích xuất liên kết /formResponse và tự động ghép ${parsed.matchedCount}/7 mã trường entry.*.`
          : `Extracted /formResponse URL and mapped ${parsed.matchedCount}/7 entry.* fields.`
        : lang === 'vi'
          ? 'Đã tách được liên kết /formResponse, nhưng chưa thấy tham số entry.* trong link. Hãy dùng "Nhận đường liên kết được điền sẵn" và điền chữ mẫu vào 7 câu hỏi.'
          : 'Extracted /formResponse URL, but no entry.* params were found. Use "Get pre-filled link" with sample values in all 7 questions.'
    );
  }

  async function handleActivateSheetsSync() {
    setSheetsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/integrations/google-form', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionUrl: formActionUrl.trim(),
          entries: fieldMap,
        }),
      });
      const data = (await res.json()) as GoogleFormSyncStatus & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Không thể lưu cấu hình đồng bộ Google Form.');
      }
      setSheetsStatus(data);
      setStatusMessage(
        lang === 'vi'
          ? 'Đã kích hoạt đồng bộ Google Form → Google Sheets trên máy chủ. Bạn có thể bấm "Gửi dòng kiểm thử" để xác minh ngay.'
          : 'Server-side Google Form → Google Sheets sync is now active. Send a test row to verify.'
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Lỗi kết nối cấu hình.');
    } finally {
      setSheetsBusy(false);
    }
  }

  async function handleClearRuntimeSheetsSync() {
    setSheetsBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/integrations/google-form', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clear: true }),
      });
      if (res.ok) {
        const data = (await res.json()) as GoogleFormSyncStatus;
        setSheetsStatus(data);
        setStatusMessage(
          lang === 'vi'
            ? 'Đã ngắt cấu hình đồng bộ thử nghiệm.'
            : 'Disconnected temporary runtime sync configuration.'
        );
      }
    } catch {
      setErrorMessage('Không thể ngắt kết nối lúc này.');
    } finally {
      setSheetsBusy(false);
    }
  }

  async function handleSendTestRow() {
    setTestingSync(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/integrations/google-form/test', { method: 'POST' });
      const data = (await res.json()) as {
        message?: string;
        error?: string;
        status?: GoogleFormSyncStatus;
      };
      if (data.status) {
        setSheetsStatus(data.status);
      }
      if (!res.ok) {
        throw new Error(data.error || data.message || 'Kiểm thử thất bại.');
      }
      setStatusMessage(
        data.message ||
          (lang === 'vi'
            ? 'Đã gửi thành công dòng kiểm thử sang Google Sheets.'
            : 'Test row delivered to Google Sheets.')
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Không thể gửi dòng kiểm thử.');
    } finally {
      setTestingSync(false);
    }
  }

  async function handleCopyEnvSnippet() {
    const snippet = [
      `GOOGLE_FORM_ACTION_URL="${formActionUrl.trim()}"`,
      `GOOGLE_FORM_ENTRY_TICKET="${fieldMap.ticket.trim()}"`,
      `GOOGLE_FORM_ENTRY_NAME="${fieldMap.name.trim()}"`,
      `GOOGLE_FORM_ENTRY_PHONE="${fieldMap.phone.trim()}"`,
      `GOOGLE_FORM_ENTRY_GRADE="${fieldMap.grade.trim()}"`,
      `GOOGLE_FORM_ENTRY_PACKAGE="${fieldMap.packageTitle.trim()}"`,
      `GOOGLE_FORM_ENTRY_SLOT="${fieldMap.slot.trim()}"`,
      `GOOGLE_FORM_ENTRY_NOTE="${fieldMap.note.trim()}"`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(snippet);
      setCopiedEnv(true);
      setTimeout(() => setCopiedEnv(false), 2500);
    } catch {
      setCopiedEnv(false);
    }
  }

  function handleAddArticle() {
    if (newTitle.trim().length < 5) {
      setErrorMessage(
        lang === 'vi' ? 'Vui lòng nhập tiêu đề bài viết (tối thiểu 5 ký tự).' : 'Enter an article title.'
      );
      return;
    }
    setErrorMessage(null);
    const article: CmsArticle = {
      id: `art-cms-${Date.now()}`,
      slug: `bai-viet-${Date.now()}`,
      categoryVi: newCategory.trim() || 'Toán Tư Duy',
      categoryEn: 'Math Pedagogy',
      titleVi: newTitle.trim(),
      titleEn: newTitle.trim(),
      excerptVi: newExcerpt.trim() || newBody.trim().slice(0, 180),
      excerptEn: newExcerpt.trim() || newBody.trim().slice(0, 180),
      bodyVi: newBody
        .split('\n')
        .map((p) => p.trim())
        .filter(Boolean),
      bodyEn: newBody
        .split('\n')
        .map((p) => p.trim())
        .filter(Boolean),
      readMinutes: 4,
      publishedDate: new Date().toISOString().slice(0, 10),
      source: 'editorial',
    };
    setDraft({
      ...draft,
      articles: [article, ...draft.articles],
    });
    setNewTitle('');
    setNewExcerpt('');
    setNewBody('');
    setStatusMessage(
      lang === 'vi'
        ? 'Đã thêm bài viết vào bản nháp. Nhấn "Lưu & Xuất bản ngay" để cập nhật lên trang chủ.'
        : 'Added article to draft. Click "Save & Publish Live" to publish.'
    );
  }

  function handleDeleteArticle(id: string) {
    setDraft({
      ...draft,
      articles: draft.articles.filter((a) => a.id !== id),
    });
  }

  async function handleSave() {
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/cms', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(draft),
      });
      const data = (await res.json()) as CmsData & { error?: string };
      if (!res.ok || !data.courses) {
        throw new Error(data.error || 'Không thể lưu nội dung CMS.');
      }
      onUpdated(data);
      setStatusMessage(
        lang === 'vi'
          ? 'Đã cập nhật nội dung trực tiếp lên trang chủ.'
          : 'Live content updated across the website.'
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Lỗi lưu nội dung.');
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    setSaving(true);
    setStatusMessage(null);
    setErrorMessage(null);
    try {
      const res = await fetch('/api/cms/reset', { method: 'POST' });
      const data = (await res.json()) as CmsData;
      if (!res.ok) throw new Error('Không thể khôi phục mặc định.');
      onUpdated(data);
      setDraft(data);
      setStatusMessage(
        lang === 'vi' ? 'Đã khôi phục toàn bộ nội dung mặc định.' : 'Restored default CMS content.'
      );
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : 'Lỗi khôi phục.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0F2D52]/55 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cms-drawer-title"
    >
      <div className="w-full max-w-xl bg-white h-full flex flex-col border-l border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500">
              {lang === 'vi' ? 'Quản trị bài viết & nội dung trực tiếp' : 'Live Content & Article CMS'}
            </p>
            <h2 id="cms-drawer-title" className="text-lg font-bold text-[#0F2D52]">
              {lang === 'vi' ? 'Quản trị CMS · Toán Học Khai Sáng' : 'CMS Manager · Toán Học Khai Sáng'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'vi' ? 'Đóng trình quản trị' : 'Close CMS'}
            className="w-10 h-10 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-[#0F2D52] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-6 py-3 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-2 overflow-x-auto">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                { id: 'articles', vi: 'Bài viết', en: 'Articles' },
                { id: 'hero', vi: 'Thông điệp', en: 'Hero' },
                { id: 'courses', vi: 'Học phí', en: 'Courses' },
                { id: 'faqs', vi: 'FAQ', en: 'FAQs' },
                { id: 'sheets', vi: 'Google Sheets', en: 'Sheets Sync' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setErrorMessage(null);
                  setStatusMessage(null);
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-[#0F2D52] shadow-sm'
                    : 'text-slate-600 hover:text-[#0F2D52]'
                }`}
              >
                {lang === 'vi' ? tab.vi : tab.en}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAutopilot();
            }}
            className="text-xs font-semibold text-[#C8102E] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'vi' ? 'Mở AI Auto-Pilot →' : 'AI Auto-Pilot →'}
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {statusMessage && (
            <div className="p-3 rounded-lg bg-slate-100 border border-slate-300 text-xs text-[#0F2D52] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0F2D52] shrink-0" aria-hidden="true" />
              <span>{statusMessage}</span>
            </div>
          )}
          {errorMessage && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {activeTab === 'articles' && (
            <div className="space-y-5">
              {/* Create Article Box */}
              <div className="p-4 border border-slate-200 rounded-lg bg-[#F8FAFC] space-y-3">
                <p className="text-xs font-bold text-[#0F2D52]">
                  {lang === 'vi' ? 'Thêm bài viết chuyên môn mới' : 'Create New Editorial Article'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    maxLength={140}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder={lang === 'vi' ? 'Tiêu đề bài viết...' : 'Article title...'}
                    className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-[#0F2D52]"
                  />
                  <input
                    type="text"
                    maxLength={48}
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder={lang === 'vi' ? 'Chuyên mục...' : 'Category...'}
                    className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-[#0F2D52]"
                  />
                </div>
                <input
                  type="text"
                  maxLength={240}
                  value={newExcerpt}
                  onChange={(e) => setNewExcerpt(e.target.value)}
                  placeholder={lang === 'vi' ? 'Đoạn sapo tóm tắt ngắn...' : 'Short excerpt...'}
                  className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-[#0F2D52]"
                />
                <textarea
                  rows={3}
                  maxLength={1500}
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder={
                    lang === 'vi'
                      ? 'Nội dung bài viết (xuống dòng để tách đoạn)...'
                      : 'Article paragraphs (new line per paragraph)...'
                  }
                  className="w-full p-2.5 rounded-md border border-slate-300 bg-white text-xs text-[#0F2D52] resize-none"
                />
                <button
                  type="button"
                  onClick={handleAddArticle}
                  className="h-9 px-3.5 rounded-md bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Thêm vào danh sách bài' : 'Add Article'}</span>
                </button>
              </div>

              {/* Existing Articles List */}
              <div className="space-y-3">
                <p className="text-xs font-semibold text-slate-500">
                  {lang === 'vi'
                    ? `Danh sách bài đang hiển thị (${draft.articles.length})`
                    : `Published Articles (${draft.articles.length})`}
                </p>
                {draft.articles.map((art, idx) => (
                  <div
                    key={art.id}
                    className="p-3.5 border border-slate-200 rounded-lg bg-white space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                      <span>
                        {art.categoryVi} · {art.publishedDate} ·{' '}
                        {art.source === 'ai-autopilot' ? 'AI Auto-Pilot' : 'Editorial'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteArticle(art.id)}
                        aria-label="Delete article"
                        className="text-slate-400 hover:text-[#C8102E] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      maxLength={140}
                      value={art.titleVi}
                      onChange={(e) => {
                        const updated = [...draft.articles];
                        updated[idx] = { ...art, titleVi: e.target.value };
                        setDraft({ ...draft, articles: updated });
                      }}
                      className="w-full h-9 px-2.5 rounded border border-slate-300 text-xs font-semibold text-[#0F2D52]"
                    />
                    <textarea
                      rows={2}
                      maxLength={260}
                      value={art.excerptVi}
                      onChange={(e) => {
                        const updated = [...draft.articles];
                        updated[idx] = { ...art, excerptVi: e.target.value };
                        setDraft({ ...draft, articles: updated });
                      }}
                      className="w-full p-2 rounded border border-slate-300 text-xs text-slate-700 resize-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'hero' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                  {lang === 'vi' ? 'Thông báo tuyển sinh (Tiếng Việt)' : 'Announcement Banner (VI)'}
                </label>
                <input
                  type="text"
                  maxLength={220}
                  value={draft.announcementVi}
                  onChange={(e) => setDraft({ ...draft, announcementVi: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                  {lang === 'vi' ? 'Tiêu đề chính Hero (Tiếng Việt)' : 'Hero Headline (VI)'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.heroHeadlineVi}
                  onChange={(e) => setDraft({ ...draft, heroHeadlineVi: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                  {lang === 'vi' ? 'Mô tả Hero (Tiếng Việt)' : 'Hero Subheading (VI)'}
                </label>
                <textarea
                  rows={4}
                  maxLength={360}
                  value={draft.heroSubheadVi}
                  onChange={(e) => setDraft({ ...draft, heroSubheadVi: e.target.value })}
                  className="w-full p-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52] resize-none"
                />
              </div>
              <div className="pt-3 border-t border-slate-200">
                <label className="block text-xs font-semibold text-[#0F2D52] mb-1.5">
                  Hero Headline (English)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.heroHeadlineEn}
                  onChange={(e) => setDraft({ ...draft, heroHeadlineEn: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                />
              </div>
            </div>
          )}

          {activeTab === 'courses' && (
            <div className="space-y-5">
              {draft.courses.map((course, idx) => (
                <div key={course.id} className="p-4 border border-slate-200 rounded-lg space-y-3 bg-[#F8FAFC]">
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                    <span>
                      {course.index}. {course.gradeRange}
                    </span>
                    <span>{course.classSize}</span>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                      {lang === 'vi' ? 'Tên chương trình' : 'Course Title (VI)'}
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={course.titleVi}
                      onChange={(e) => {
                        const updated = [...draft.courses];
                        updated[idx] = { ...course, titleVi: e.target.value };
                        setDraft({ ...draft, courses: updated });
                      }}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0F2D52]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                        {lang === 'vi' ? 'Học phí' : 'Tuition'}
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        value={course.tuitionVnd}
                        onChange={(e) => {
                          const updated = [...draft.courses];
                          updated[idx] = { ...course, tuitionVnd: e.target.value };
                          setDraft({ ...draft, courses: updated });
                        }}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0F2D52]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                        {lang === 'vi' ? 'Sĩ số lớp' : 'Class Size'}
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        value={course.classSize}
                        onChange={(e) => {
                          const updated = [...draft.courses];
                          updated[idx] = { ...course, classSize: e.target.value };
                          setDraft({ ...draft, courses: updated });
                        }}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0F2D52]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                      {lang === 'vi' ? 'Tóm tắt nội dung' : 'Summary (VI)'}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={280}
                      value={course.summaryVi}
                      onChange={(e) => {
                        const updated = [...draft.courses];
                        updated[idx] = { ...course, summaryVi: e.target.value };
                        setDraft({ ...draft, courses: updated });
                      }}
                      className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52] resize-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'faqs' && (
            <div className="space-y-4">
              {draft.faqs.map((faq, idx) => (
                <div key={faq.id} className="p-4 border border-slate-200 rounded-lg space-y-2.5 bg-[#F8FAFC]">
                  <div>
                    <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                      {lang === 'vi' ? `Câu hỏi ${idx + 1}` : `Question ${idx + 1} (VI)`}
                    </label>
                    <input
                      type="text"
                      maxLength={180}
                      value={faq.questionVi}
                      onChange={(e) => {
                        const updated = [...draft.faqs];
                        updated[idx] = { ...faq, questionVi: e.target.value };
                        setDraft({ ...draft, faqs: updated });
                      }}
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0F2D52]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0F2D52] mb-1">
                      {lang === 'vi' ? 'Nội dung giải đáp' : 'Answer (VI)'}
                    </label>
                    <textarea
                      rows={3}
                      maxLength={450}
                      value={faq.answerVi}
                      onChange={(e) => {
                        const updated = [...draft.faqs];
                        updated[idx] = { ...faq, answerVi: e.target.value };
                        setDraft({ ...draft, faqs: updated });
                      }}
                      className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52] resize-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'sheets' && (
            <div className="space-y-5">
              {/* Live Server Sync Summary */}
              <div className="p-4 border border-slate-200 rounded-lg bg-[#F8FAFC] space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <FileSpreadsheet
                      className="w-5 h-5 text-[#0F2D52] shrink-0 mt-0.5"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <div>
                      <h3 className="text-sm font-bold text-[#0F2D52]">
                        {lang === 'vi'
                          ? 'Đồng bộ Đặt lịch → Google Form / Sheets'
                          : 'Booking → Google Form / Sheets Sync'}
                      </h3>
                      <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                        {lang === 'vi'
                          ? 'Gửi trực tiếp từ máy chủ sang Google Form đã liên kết Google Sheets — không lỗi CORS, phụ huynh không cần đăng nhập Google.'
                          : 'Submitted server-side to your linked Google Form — zero CORS issues and no Google sign-in required for parents.'}
                      </p>
                    </div>
                  </div>
                </div>

                <dl className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-200 text-xs">
                  <div>
                    <dt className="text-slate-500">
                      {lang === 'vi' ? 'Trạng thái' : 'Status'}
                    </dt>
                    <dd className="font-semibold text-[#0F2D52] mt-0.5">
                      {sheetsStatus?.configured
                        ? sheetsStatus.source === 'env'
                          ? lang === 'vi'
                            ? 'Đang bật (.env)'
                            : 'Active (.env)'
                          : lang === 'vi'
                            ? 'Đang bật (Thử nghiệm)'
                            : 'Active (Runtime)'
                        : lang === 'vi'
                          ? 'Chưa kết nối'
                          : 'Not configured'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">
                      {lang === 'vi' ? 'Trường đã ghép' : 'Mapped Fields'}
                    </dt>
                    <dd className="font-mono font-semibold text-[#0F2D52] tabular-nums mt-0.5">
                      {sheetsStatus?.mappedFieldsCount ?? 0}/7
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">
                      {lang === 'vi' ? 'Đã đồng bộ' : 'Rows Synced'}
                    </dt>
                    <dd className="font-mono font-semibold text-[#C8102E] tabular-nums mt-0.5">
                      {sheetsStatus?.totalSynced ?? 0}
                    </dd>
                  </div>
                </dl>

                {sheetsStatus?.maskedFormId && (
                  <p className="text-[11px] font-mono text-slate-500 pt-1">
                    Form ID: {sheetsStatus.maskedFormId}
                    {sheetsStatus.lastSyncAt
                      ? ` · ${lang === 'vi' ? 'Lần cuối' : 'Last sync'}: ${new Date(
                          sheetsStatus.lastSyncAt
                        ).toLocaleTimeString('vi-VN')}`
                      : ''}
                  </p>
                )}
              </div>

              {/* 3-Step Quick Guide */}
              <div className="p-4 border border-slate-200 rounded-lg bg-white space-y-2">
                <p className="text-xs font-bold text-[#0F2D52]">
                  {lang === 'vi'
                    ? 'Cách lấy link cấu hình trong 60 giây'
                    : '60-second setup guide'}
                </p>
                <ol className="text-xs text-slate-600 space-y-1.5 list-decimal pl-4 leading-relaxed">
                  <li>
                    {lang === 'vi'
                      ? 'Tạo Google Form gồm 7 câu Trả lời ngắn (Mã hồ sơ, Họ tên, SĐT/Zalo, Khối lớp, Chương trình, Khung giờ, Ghi chú), bật "Liên kết với Trang tính" và tắt giới hạn đăng nhập.'
                      : 'Create a Google Form with 7 Short Answer questions, click "Link to Sheets", and disable Google sign-in restrictions.'}
                  </li>
                  <li>
                    {lang === 'vi'
                      ? 'Bấm dấu ⋮ → "Nhận đường liên kết được điền sẵn", nhập lần lượt TICKET, NAME, PHONE, GRADE, PACKAGE, SLOT, NOTE → nhấn "Lấy đường liên kết".'
                      : 'Open ⋮ → "Get pre-filled link", enter TICKET, NAME, PHONE, GRADE, PACKAGE, SLOT, NOTE → click "Get link".'}
                  </li>
                  <li>
                    {lang === 'vi'
                      ? 'Dán đường link vừa sao chép vào ô bên dưới để tự động tách toàn bộ mã trường entry.*.'
                      : 'Paste the link below to auto-extract the /formResponse endpoint and all 7 entry.* field keys.'}
                  </li>
                </ol>
              </div>

              {/* Pre-filled Link Auto-Parser */}
              <div className="space-y-2">
                <label
                  htmlFor="gf-prefilled-url"
                  className="block text-xs font-semibold text-[#0F2D52]"
                >
                  {lang === 'vi'
                    ? '1. Dán đường liên kết điền sẵn (Pre-filled link) của Google Form'
                    : '1. Paste Google Form Pre-filled Link'}
                </label>
                <textarea
                  id="gf-prefilled-url"
                  rows={3}
                  value={prefilledUrlInput}
                  onChange={(e) => setPrefilledUrlInput(e.target.value)}
                  placeholder="https://docs.google.com/forms/d/e/1FAIpQL.../viewform?usp=pp_url&entry.111=TICKET&entry.222=NAME..."
                  className="w-full p-2.5 rounded-lg border border-slate-300 bg-white font-mono text-[11px] text-[#0F2D52] placeholder:text-slate-400 resize-none focus:border-[#0F2D52] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleParsePrefilledUrl}
                  className="h-9 px-3.5 rounded-lg border border-[#0F2D52] bg-white hover:bg-slate-50 text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'vi'
                      ? 'Tự động tách URL & 7 mã entry.*'
                      : 'Auto-extract URL & 7 entry.* keys'}
                  </span>
                </button>
              </div>

              {/* Action URL + 7 Field Mappings */}
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <div>
                  <label
                    htmlFor="gf-action-url"
                    className="block text-xs font-semibold text-[#0F2D52] mb-1"
                  >
                    {lang === 'vi'
                      ? '2. Đường dẫn gửi dữ liệu (GOOGLE_FORM_ACTION_URL)'
                      : '2. Submission Endpoint (GOOGLE_FORM_ACTION_URL)'}
                  </label>
                  <input
                    id="gf-action-url"
                    type="url"
                    value={formActionUrl}
                    onChange={(e) => setFormActionUrl(e.target.value)}
                    placeholder="https://docs.google.com/forms/d/e/.../formResponse"
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono text-xs text-[#0F2D52] focus:border-[#0F2D52] focus:outline-none"
                  />
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold text-[#0F2D52]">
                    {lang === 'vi'
                      ? '3. Bảng ánh xạ 7 cột Google Sheets'
                      : '3. 7-Column Google Sheets Field Mapping'}
                  </p>
                  <div className="grid grid-cols-1 gap-2">
                    {FIELD_ORDER.map((item) => (
                      <div
                        key={item.key}
                        className="grid grid-cols-12 items-center gap-2 p-2 rounded-lg border border-slate-200 bg-[#F8FAFC]"
                      >
                        <div className="col-span-7">
                          <p className="text-xs font-medium text-[#0F2D52]">
                            {lang === 'vi' ? item.labelVi : item.labelEn}
                          </p>
                          <p className="text-[10px] font-mono text-slate-500">{item.envName}</p>
                        </div>
                        <div className="col-span-5">
                          <input
                            type="text"
                            value={fieldMap[item.key]}
                            onChange={(e) =>
                              setFieldMap({ ...fieldMap, [item.key]: e.target.value })
                            }
                            placeholder="entry.123456789"
                            aria-label={item.envName}
                            className="w-full h-8 px-2.5 rounded border border-slate-300 bg-white font-mono text-xs text-[#0F2D52] focus:border-[#0F2D52] focus:outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Action Buttons for Sheets Tab */}
              <div className="space-y-2.5 pt-2 border-t border-slate-200">
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={sheetsBusy}
                    onClick={handleActivateSheetsSync}
                    className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {sheetsBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {lang === 'vi' ? 'Kích hoạt đồng bộ ngay' : 'Activate Live Sync'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={testingSync || !sheetsStatus?.configured}
                    onClick={handleSendTestRow}
                    className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {testingSync ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {lang === 'vi' ? 'Gửi dòng kiểm thử' : 'Send Test Row'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyEnvSnippet}
                    className="min-h-[40px] px-3.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {copiedEnv ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#0F2D52]" aria-hidden="true" />
                        <span>{lang === 'vi' ? 'Đã sao chép .env' : 'Copied .env'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{lang === 'vi' ? 'Sao chép biến .env' : 'Copy .env Config'}</span>
                      </>
                    )}
                  </button>
                </div>

                {sheetsStatus?.source === 'runtime' && (
                  <button
                    type="button"
                    disabled={sheetsBusy}
                    onClick={handleClearRuntimeSheetsSync}
                    className="text-xs text-slate-500 hover:text-[#C8102E] underline cursor-pointer"
                  >
                    {lang === 'vi'
                      ? 'Ngắt cấu hình đồng bộ thử nghiệm'
                      : 'Disconnect runtime test configuration'}
                  </button>
                )}

                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {lang === 'vi'
                    ? 'Để giữ kết nối bền vững sau mỗi lần khởi động lại máy chủ, hãy dán 8 dòng vừa sao chép vào phần Settings → Secrets.'
                    : 'To persist this connection across server restarts, paste the copied 8 lines into Settings → Secrets.'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {activeTab !== 'sheets' && (
          <div className="px-6 py-4 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-3">
            <button
              type="button"
              disabled={saving}
              onClick={handleReset}
              className="min-h-[42px] px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'vi' ? 'Khôi phục mặc định' : 'Reset Defaults'}</span>
            </button>

            <button
              type="button"
              disabled={saving}
              onClick={handleSave}
              className="min-h-[42px] px-5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{lang === 'vi' ? 'Lưu & Xuất bản ngay' : 'Save & Publish Live'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
