import { useState, useEffect } from 'react';
import { X, Save, RotateCcw, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import type { CmsData, Lang } from '../types/app';

interface CmsDrawerProps {
  open: boolean;
  lang: Lang;
  cms: CmsData;
  onClose: () => void;
  onUpdated: (next: CmsData) => void;
}

export function CmsDrawer({ open, lang, cms, onClose, onUpdated }: CmsDrawerProps) {
  const [draft, setDraft] = useState<CmsData>(cms);
  const [activeTab, setActiveTab] = useState<'hero' | 'courses' | 'faqs'>('hero');
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setDraft(cms);
  }, [cms, open]);

  if (!open) return null;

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
              {lang === 'vi' ? 'Trình quản trị nội dung trực tiếp' : 'Live Content Management System'}
            </p>
            <h2 id="cms-drawer-title" className="text-lg font-bold text-[#0B192C]">
              {lang === 'vi' ? 'Quản trị CMS · Toán Học Khai Sáng' : 'CMS Editor · Toán Học Khai Sáng'}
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
        <div className="px-6 py-3 border-b border-slate-200 bg-[#F8FAFC]">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            {(
              [
                { id: 'hero', vi: 'Thông điệp chính', en: 'Hero & Notice' },
                { id: 'courses', vi: 'Chương trình & Học phí', en: 'Courses & Tuition' },
                { id: 'faqs', vi: 'Hỏi đáp (FAQ)', en: 'FAQ Entries' },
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

          {activeTab === 'hero' && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                  {lang === 'vi' ? 'Thông báo tuyển sinh (Tiếng Việt)' : 'Announcement Banner (VI)'}
                </label>
                <input
                  type="text"
                  maxLength={180}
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
