import { useState, useEffect } from 'react';
import { X, Save, RotateCcw, CheckCircle2, AlertCircle, Loader2, Plus, Trash2 } from 'lucide-react';
import type { CmsArticle, CmsData, Lang } from '../types/app';

interface CmsDrawerProps {
  open: boolean;
  lang: Lang;
  cms: CmsData;
  onClose: () => void;
  onUpdated: (next: CmsData) => void;
  onOpenAutopilot: () => void;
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
  const [activeTab, setActiveTab] = useState<'hero' | 'articles' | 'courses' | 'faqs'>('articles');
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Quick New Article Form inside CMS
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Phương pháp Toán tư duy');
  const [newExcerpt, setNewExcerpt] = useState('');
  const [newBody, setNewBody] = useState('');

  useEffect(() => {
    setDraft(cms);
  }, [cms, open]);

  if (!open) return null;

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
      className="fixed inset-0 z-50 bg-[#0B192C]/55 flex justify-end"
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
            <h2 id="cms-drawer-title" className="text-lg font-bold text-[#0B192C]">
              {lang === 'vi' ? 'Quản trị CMS · Toán Học Khai Sáng' : 'CMS Manager · Toán Học Khai Sáng'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'vi' ? 'Đóng trình quản trị' : 'Close CMS'}
            className="w-10 h-10 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-[#0B192C] transition-colors cursor-pointer"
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
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-white text-[#0B192C] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B192C]'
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
            <div className="p-3 rounded-lg bg-slate-100 border border-slate-300 text-xs text-[#0B192C] flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#0B192C] shrink-0" aria-hidden="true" />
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
                <p className="text-xs font-bold text-[#0B192C]">
                  {lang === 'vi' ? 'Thêm bài viết chuyên môn mới' : 'Create New Editorial Article'}
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    maxLength={140}
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder={lang === 'vi' ? 'Tiêu đề bài viết...' : 'Article title...'}
                    className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-[#0B192C]"
                  />
                  <input
                    type="text"
                    maxLength={48}
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder={lang === 'vi' ? 'Chuyên mục...' : 'Category...'}
                    className="h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-[#0B192C]"
                  />
                </div>
                <input
                  type="text"
                  maxLength={240}
                  value={newExcerpt}
                  onChange={(e) => setNewExcerpt(e.target.value)}
                  placeholder={lang === 'vi' ? 'Đoạn sapo tóm tắt ngắn...' : 'Short excerpt...'}
                  className="w-full h-9 px-3 rounded-md border border-slate-300 bg-white text-xs text-[#0B192C]"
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
                  className="w-full p-2.5 rounded-md border border-slate-300 bg-white text-xs text-[#0B192C] resize-none"
                />
                <button
                  type="button"
                  onClick={handleAddArticle}
                  className="h-9 px-3.5 rounded-md bg-[#0B192C] hover:bg-[#132844] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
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
                      className="w-full h-9 px-2.5 rounded border border-slate-300 text-xs font-semibold text-[#0B192C]"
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
                <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                  {lang === 'vi' ? 'Thông báo tuyển sinh (Tiếng Việt)' : 'Announcement Banner (VI)'}
                </label>
                <input
                  type="text"
                  maxLength={220}
                  value={draft.announcementVi}
                  onChange={(e) => setDraft({ ...draft, announcementVi: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0B192C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                  {lang === 'vi' ? 'Tiêu đề chính Hero (Tiếng Việt)' : 'Hero Headline (VI)'}
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.heroHeadlineVi}
                  onChange={(e) => setDraft({ ...draft, heroHeadlineVi: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0B192C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                  {lang === 'vi' ? 'Mô tả Hero (Tiếng Việt)' : 'Hero Subheading (VI)'}
                </label>
                <textarea
                  rows={4}
                  maxLength={360}
                  value={draft.heroSubheadVi}
                  onChange={(e) => setDraft({ ...draft, heroSubheadVi: e.target.value })}
                  className="w-full p-3 rounded-lg border border-slate-300 text-sm text-[#0B192C] resize-none"
                />
              </div>
              <div className="pt-3 border-t border-slate-200">
                <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                  Hero Headline (English)
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.heroHeadlineEn}
                  onChange={(e) => setDraft({ ...draft, heroHeadlineEn: e.target.value })}
                  className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0B192C]"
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
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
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
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0B192C]"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#0B192C] mb-1">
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
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white font-mono text-sm text-[#0B192C]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#0B192C] mb-1">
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
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0B192C]"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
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
                      className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] resize-none"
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
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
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
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-[#0B192C]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#0B192C] mb-1">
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
                      className="w-full p-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0B192C] resize-none"
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Actions */}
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
            className="min-h-[42px] px-5 rounded-lg bg-[#0B192C] hover:bg-[#132844] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{lang === 'vi' ? 'Lưu & Xuất bản ngay' : 'Save & Publish Live'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
