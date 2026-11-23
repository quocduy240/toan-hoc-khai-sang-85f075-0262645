import { useState, useEffect } from 'react';
import {
  X,
  FileText,
  Search,
  BarChart3,
  CheckCircle2,
  AlertCircle,
  Loader2,
} from 'lucide-react';
import type {
  AutopilotPromoReport,
  CmsArticle,
  CmsData,
  CmsSeo,
  Lang,
  LeadAggregateSummary,
} from '../types/app';

interface AiAutopilotDrawerProps {
  open: boolean;
  lang: Lang;
  cms: CmsData;
  onClose: () => void;
  onCmsUpdated: (next: CmsData) => void;
}

type AutopilotTab = 'article' | 'seo' | 'promo';

const TOPIC_PRESETS = [
  'Bí quyết vẽ đường phụ Hình học phẳng lớp 8–9 không học vẹt',
  'Cách giúp học sinh lớp 6 hết sợ số âm và phương trình bậc nhất',
  'Tư duy đồ thị đạo hàm giúp chinh phục 9+ Toán THPT Quốc gia',
  'Hướng dẫn phụ huynh đồng hành tự học 30 phút mỗi tối cùng con',
];

export function AiAutopilotDrawer({
  open,
  lang,
  cms,
  onClose,
  onCmsUpdated,
}: AiAutopilotDrawerProps) {
  const [tab, setTab] = useState<AutopilotTab>('article');

  // Task 1: Auto-write & publish article
  const [topic, setTopic] = useState(TOPIC_PRESETS[0]);
  const [audience, setAudience] = useState('Phụ huynh & học sinh lớp 6–9');
  const [autoPublish, setAutoPublish] = useState(true);
  const [articleLoading, setArticleLoading] = useState(false);
  const [articleError, setArticleError] = useState<string | null>(null);
  const [generatedArticle, setGeneratedArticle] = useState<CmsArticle | null>(null);

  // Task 2: Auto-optimize SEO, Meta & Schema
  const [focusKeyword, setFocusKeyword] = useState('dạy toán tư duy & gia sư AI 24/7');
  const [seoLoading, setSeoLoading] = useState(false);
  const [seoError, setSeoError] = useState<string | null>(null);
  const [seoResult, setSeoResult] = useState<CmsSeo | null>(null);

  // Task 3: Auto-update promotion & summarize lead report
  const [campaignGoal, setCampaignGoal] = useState(
    'Tăng tỷ lệ phụ huynh đặt lịch đánh giá năng lực 1-1 học kỳ mới'
  );
  const [applyPromoLive, setApplyPromoLive] = useState(true);
  const [leadStats, setLeadStats] = useState<LeadAggregateSummary | null>(null);
  const [promoLoading, setPromoLoading] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [promoReport, setPromoReport] = useState<AutopilotPromoReport | null>(null);

  useEffect(() => {
    if (!open) return;
    fetch('/api/leads/summary')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LeadAggregateSummary | null) => {
        if (data) setLeadStats(data);
      })
      .catch(() => {
        // Ignore transient fetch errors
      });
  }, [open]);

  if (!open) return null;

  async function handleRunArticleAutopilot(e: React.FormEvent) {
    e.preventDefault();
    if (articleLoading) return;
    setArticleError(null);
    setArticleLoading(true);
    try {
      const res = await fetch('/api/autopilot/article', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topic, audience, autoPublish }),
      });
      const data = (await res.json()) as {
        article?: CmsArticle;
        cms?: CmsData;
        error?: string;
      };
      if (!res.ok || !data.article) {
        throw new Error(data.error || 'Không thể chạy AI viết bài.');
      }
      setGeneratedArticle(data.article);
      if (data.cms) onCmsUpdated(data.cms);
    } catch (err: unknown) {
      setArticleError(err instanceof Error ? err.message : 'Lỗi kết nối.');
    } finally {
      setArticleLoading(false);
    }
  }

  async function handleRunSeoAutopilot(e: React.FormEvent) {
    e.preventDefault();
    if (seoLoading) return;
    setSeoError(null);
    setSeoLoading(true);
    try {
      const res = await fetch('/api/autopilot/seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ focusKeyword, applyLive: true }),
      });
      const data = (await res.json()) as { seo?: CmsSeo; cms?: CmsData; error?: string };
      if (!res.ok || !data.seo) {
        throw new Error(data.error || 'Không thể tối ưu SEO.');
      }
      setSeoResult(data.seo);
      if (data.cms) onCmsUpdated(data.cms);
    } catch (err: unknown) {
      setSeoError(err instanceof Error ? err.message : 'Lỗi kết nối.');
    } finally {
      setSeoLoading(false);
    }
  }

  async function handleRunPromoReport(e: React.FormEvent) {
    e.preventDefault();
    if (promoLoading) return;
    setPromoError(null);
    setPromoLoading(true);
    try {
      const res = await fetch('/api/autopilot/promo-report', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ campaignGoal, applyPromoLive }),
      });
      const data = (await res.json()) as AutopilotPromoReport & {
        leadStats?: LeadAggregateSummary;
        cms?: CmsData;
        error?: string;
      };
      if (!res.ok || !data.promotion) {
        throw new Error(data.error || 'Không thể tạo báo cáo & khuyến mãi.');
      }
      setPromoReport({
        promotion: data.promotion,
        executiveSummary: data.executiveSummary,
        topDemandInsight: data.topDemandInsight,
        actionItems: data.actionItems,
      });
      if (data.leadStats) setLeadStats(data.leadStats);
      if (data.cms) onCmsUpdated(data.cms);
    } catch (err: unknown) {
      setPromoError(err instanceof Error ? err.message : 'Lỗi kết nối.');
    } finally {
      setPromoLoading(false);
    }
  }

  const activeSeo = seoResult ?? cms.seo;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0B192C]/55 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="autopilot-drawer-title"
    >
      <div className="w-full max-w-2xl bg-white h-full flex flex-col border-l border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0B192C] text-white flex items-center justify-between gap-4">
          <div>
            <p className="text-xs text-slate-300">
              {lang === 'vi'
                ? 'Tự động hóa quản lý Web · 3 Tác vụ thực thi trực tiếp'
                : 'AI Web Operations Auto-Pilot · 3 Live Tasks'}
            </p>
            <h2 id="autopilot-drawer-title" className="text-lg font-bold text-white">
              AI Auto-Pilot · Toán Học Khai Sáng
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Auto-Pilot"
            className="w-10 h-10 rounded-lg border border-white/15 hover:bg-white/10 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3 PRD Task Tabs */}
        <div className="px-6 py-3 border-b border-slate-200 bg-[#F8FAFC] overflow-x-auto">
          <div className="inline-flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
            <button
              type="button"
              onClick={() => setTab('article')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'article' ? 'bg-white text-[#0B192C] shadow-sm' : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <FileText className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'vi' ? '1. Tự viết & đăng bài' : '1. Auto-Write Article'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('seo')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'seo' ? 'bg-white text-[#0B192C] shadow-sm' : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <Search className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'vi' ? '2. Tối ưu SEO & Schema' : '2. SEO & Schema'}</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('promo')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                tab === 'promo' ? 'bg-white text-[#0B192C] shadow-sm' : 'text-slate-600 hover:text-[#0B192C]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'vi' ? '3. Ưu đãi & Báo cáo khách' : '3. Promo & Lead Report'}</span>
            </button>
          </div>
        </div>

        {/* Scrollable Task Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TASK 1: AUTO-WRITE & PUBLISH ARTICLE */}
          {tab === 'article' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-bold text-[#0B192C]">
                  {lang === 'vi'
                    ? 'Tự viết & đăng bài mới theo lịch ngành Giáo dục'
                    : 'Auto-Write & Publish Industry Articles'}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {lang === 'vi'
                    ? 'AI biên soạn bài viết chuyên môn song ngữ (Việt/Anh) chuẩn học thuật và xuất bản ngay lên mục Thư viện Bài viết trên trang chủ.'
                    : 'Generates bilingual pedagogical articles and publishes directly to the live Knowledge Library.'}
                </p>
              </div>

              <form onSubmit={handleRunArticleAutopilot} className="space-y-4">
                <div>
                  <label htmlFor="ap-topic" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                    {lang === 'vi' ? 'Chủ đề bài viết' : 'Article Topic'}
                  </label>
                  <input
                    id="ap-topic"
                    type="text"
                    maxLength={140}
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0B192C]"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {TOPIC_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setTopic(preset)}
                        className="px-2.5 py-1 text-[11px] bg-slate-100 hover:bg-slate-200 text-slate-700 rounded cursor-pointer text-left"
                      >
                        {preset.slice(0, 42)}…
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="ap-audience" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                    {lang === 'vi' ? 'Đối tượng độc giả' : 'Target Audience'}
                  </label>
                  <input
                    id="ap-audience"
                    type="text"
                    maxLength={60}
                    value={audience}
                    onChange={(e) => setAudience(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0B192C]"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoPublish}
                    onChange={(e) => setAutoPublish(e.target.checked)}
                    className="w-4 h-4 accent-[#C8102E]"
                  />
                  <span>
                    {lang === 'vi'
                      ? 'Xuất bản ngay lên Thư viện Bài viết trang chủ sau khi viết xong'
                      : 'Publish immediately to the homepage Knowledge Library'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={articleLoading}
                  className="min-h-[44px] px-5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {articleLoading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>
                    {articleLoading
                      ? lang === 'vi'
                        ? 'AI đang biên soạn bài viết...'
                        : 'Drafting article...'
                      : lang === 'vi'
                      ? 'Chạy AI Tự viết & Xuất bản ngay'
                      : 'Run AI Writer & Publish'}
                  </span>
                </button>
              </form>

              {articleError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{articleError}</span>
                </div>
              )}

              {generatedArticle && (
                <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#0B192C]">
                    <CheckCircle2 className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                    <span>
                      {lang === 'vi'
                        ? 'Đã xuất bản bài viết mới lên trang chủ'
                        : 'New article published live'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-mono">
                    {generatedArticle.categoryVi} · {generatedArticle.readMinutes} phút đọc ·{' '}
                    {generatedArticle.publishedDate}
                  </p>
                  <h4 className="text-sm font-bold text-[#0B192C]">{generatedArticle.titleVi}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{generatedArticle.excerptVi}</p>
                </div>
              )}
            </div>
          )}

          {/* TASK 2: SEO ON-PAGE, META & SCHEMA */}
          {tab === 'seo' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-bold text-[#0B192C]">
                  {lang === 'vi'
                    ? 'Tự tối ưu hóa SEO On-page, Meta & Schema JSON-LD'
                    : 'Auto-Optimize On-Page SEO, Meta & JSON-LD Schema'}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {lang === 'vi'
                    ? 'AI phân tích danh sách khóa học và bài viết hiện tại để tối ưu tiêu đề chuẩn 45–60 ký tự, mô tả 130–158 ký tự và cập nhật trực tiếp thẻ Schema.org trên trang.'
                    : 'Analyzes active courses and articles to update live document title, meta description, and Schema.org JSON-LD.'}
                </p>
              </div>

              <form onSubmit={handleRunSeoAutopilot} className="space-y-4">
                <div>
                  <label htmlFor="ap-kw" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                    {lang === 'vi' ? 'Từ khóa trọng tâm cần tối ưu' : 'Primary Target Keyword'}
                  </label>
                  <input
                    id="ap-kw"
                    type="text"
                    maxLength={80}
                    value={focusKeyword}
                    onChange={(e) => setFocusKeyword(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0B192C]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={seoLoading}
                  className="min-h-[44px] px-5 rounded-lg bg-[#0B192C] hover:bg-[#132844] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {seoLoading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>
                    {seoLoading
                      ? lang === 'vi'
                        ? 'Đang tối ưu Meta & Schema...'
                        : 'Optimizing Meta & Schema...'
                      : lang === 'vi'
                      ? 'Chạy tối ưu SEO & Áp dụng trực tiếp'
                      : 'Optimize & Apply Live SEO'}
                  </span>
                </button>
              </form>

              {seoError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{seoError}</span>
                </div>
              )}

              {/* Live SEO Preview Snippet */}
              <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-3">
                <p className="text-xs font-semibold text-slate-500">
                  {lang === 'vi' ? 'Mô phỏng hiển thị Google Search & JSON-LD hiện hành' : 'Active Search Snippet & Schema Preview'}
                </p>
                <div className="p-3.5 bg-white border border-slate-200 rounded-md space-y-1">
                  <p className="font-mono text-[11px] text-slate-500">https://demoweb-0262645.duyvo.win</p>
                  <p className="text-sm font-semibold text-[#0B192C]">{activeSeo.metaTitle}</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{activeSeo.metaDescription}</p>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs font-mono tabular-nums">
                  <div className="p-2.5 bg-white border border-slate-200 rounded">
                    <span className="text-slate-500 block text-[11px]">Title length</span>
                    <span className="font-semibold text-[#0B192C]">{activeSeo.metaTitle.length} chars</span>
                  </div>
                  <div className="p-2.5 bg-white border border-slate-200 rounded">
                    <span className="text-slate-500 block text-[11px]">Schema Type</span>
                    <span className="font-semibold text-[#0B192C]">{activeSeo.schemaType}</span>
                  </div>
                </div>
                <p className="text-xs text-slate-600">
                  <span className="font-semibold text-[#0B192C]">Keywords: </span>
                  {activeSeo.keywords.join(' · ')}
                </p>
              </div>
            </div>
          )}

          {/* TASK 3: PROMOTION AUTO-UPDATE & ANONYMIZED LEAD REPORT */}
          {tab === 'promo' && (
            <div className="space-y-5">
              <div>
                <h3 className="text-base font-bold text-[#0B192C]">
                  {lang === 'vi'
                    ? 'Tự cập nhật khuyến mãi & Tóm tắt báo cáo khách hàng'
                    : 'Auto-Update Promotions & Summarize Anonymized Leads'}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {lang === 'vi'
                    ? 'Phân tích số liệu đăng ký ẩn danh (không lộ SĐT/tên cá nhân) để tóm tắt xu hướng nhu cầu và đề xuất thông điệp ưu đãi giáo dục phù hợp.'
                    : 'Analyzes anonymized booking totals (zero raw PII) to summarize demand trends and update live term offers.'}
                </p>
              </div>

              {/* Live Anonymized Aggregate Stats */}
              {leadStats && (
                <div className="grid grid-cols-3 gap-3 p-3.5 bg-[#F8FAFC] border border-slate-200 rounded-lg text-xs">
                  <div>
                    <p className="text-slate-500">{lang === 'vi' ? 'Tổng hồ sơ' : 'Total Leads'}</p>
                    <p className="font-mono text-lg font-bold text-[#0B192C] tabular-nums mt-0.5">
                      {leadStats.totalBookings}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">{lang === 'vi' ? 'Khối quan tâm nhất' : 'Top Grade'}</p>
                    <p className="font-semibold text-[#0B192C] mt-1">
                      {leadStats.byGrade[0]?.grade ?? 'Lớp 8'}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">{lang === 'vi' ? 'Khung giờ cao điểm' : 'Peak Slot'}</p>
                    <p className="font-semibold text-[#0B192C] mt-1 truncate" title={leadStats.peakSlot}>
                      {leadStats.peakSlot.split('(')[0].trim()}
                    </p>
                  </div>
                </div>
              )}

              <form onSubmit={handleRunPromoReport} className="space-y-4">
                <div>
                  <label htmlFor="ap-goal" className="block text-xs font-semibold text-[#0B192C] mb-1.5">
                    {lang === 'vi' ? 'Mục tiêu đợt tuyển sinh' : 'Campaign Objective'}
                  </label>
                  <input
                    id="ap-goal"
                    type="text"
                    maxLength={120}
                    value={campaignGoal}
                    onChange={(e) => setCampaignGoal(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0B192C]"
                  />
                </div>

                <label className="flex items-center gap-2.5 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyPromoLive}
                    onChange={(e) => setApplyPromoLive(e.target.checked)}
                    className="w-4 h-4 accent-[#C8102E]"
                  />
                  <span>
                    {lang === 'vi'
                      ? 'Cập nhật ngay thanh thông báo & ưu đãi học kỳ mới lên trang chủ'
                      : 'Apply generated promotion live to the homepage announcement'}
                  </span>
                </label>

                <button
                  type="submit"
                  disabled={promoLoading}
                  className="min-h-[44px] px-5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  {promoLoading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>
                    {promoLoading
                      ? lang === 'vi'
                        ? 'Đang phân tích báo cáo & tạo ưu đãi...'
                        : 'Generating report & offer...'
                      : lang === 'vi'
                      ? 'Tóm tắt báo cáo khách & Cập nhật ưu đãi'
                      : 'Summarize Leads & Update Offer'}
                  </span>
                </button>
              </form>

              {promoError && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{promoError}</span>
                </div>
              )}

              {promoReport && (
                <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-3 text-xs">
                  <div>
                    <p className="font-semibold text-[#C8102E]">
                      {lang === 'vi' ? 'Thông điệp ưu đãi mới' : 'Updated Offer Headline'}
                    </p>
                    <p className="text-sm font-bold text-[#0B192C] mt-1">
                      {lang === 'vi' ? promoReport.promotion.headlineVi : promoReport.promotion.headlineEn}
                    </p>
                    <p className="text-slate-600 mt-1">
                      {lang === 'vi' ? promoReport.promotion.detailVi : promoReport.promotion.detailEn} (
                      {promoReport.promotion.validUntil})
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200">
                    <p className="font-semibold text-[#0B192C]">
                      {lang === 'vi' ? 'Tóm tắt báo cáo khách hàng' : 'Executive Lead Summary'}
                    </p>
                    <p className="text-slate-700 mt-1 leading-relaxed">{promoReport.executiveSummary}</p>
                    <p className="text-slate-600 mt-1.5 italic">{promoReport.topDemandInsight}</p>
                  </div>

                  <div className="pt-3 border-t border-slate-200">
                    <p className="font-semibold text-[#0B192C] mb-1.5">
                      {lang === 'vi' ? '3 Hành động đề xuất cho tư vấn tuyển sinh:' : '3 Recommended Actions:'}
                    </p>
                    <ul className="space-y-1.5 text-slate-700">
                      {promoReport.actionItems.map((item, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="font-mono text-[#C8102E]">0{idx + 1}.</span>
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
