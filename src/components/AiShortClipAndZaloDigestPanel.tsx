import { useCallback, useEffect, useState } from 'react';
import katex from 'katex';
import {
  CheckCircle2,
  Clock,
  Cloud,
  Copy,
  Download,
  Film,
  Loader2,
  MessageCircle,
  Scissors,
  Send,
  Sparkles,
} from 'lucide-react';

interface AiShortClipItem {
  id: string;
  recordingId: string;
  recordingTitle: string;
  hookTitle: string;
  startSec: number;
  endSec: number;
  durationSec: number;
  aspectRatio: '9:16';
  mathLatexHighlight: string;
  verticalSubtitles: string[];
  socialCaption: string;
  hashtags: string[];
  estimatedRetentionPct: number;
  r2ObjectKey: string;
  r2PublicUrl: string;
  status: 'ready' | 'published';
  createdAt: string;
}

interface ZaloParentDigestRecord {
  id: string;
  recordingId: string;
  classTitle: string;
  teacherName: string;
  studentName: string;
  parentZaloPhone: string;
  parentEmail: string;
  r2VideoUrl: string;
  r2WorksheetPdfUrl: string;
  coreTakeaways: string[];
  commonPitfalls: string[];
  nextZpdAction: string;
  autonomyGrowthSummaryVi?: string;
  zaloMessageText: string;
  autoDispatchMinutesAfterClass: number;
  status: 'scheduled_10m' | 'sent_zalo' | 'copied';
  createdAt: string;
  sentAt?: string;
}

interface AiShortClipAndZaloDigestPanelProps {
  defaultRecordingId?: string;
  defaultRecordingTitle?: string;
  defaultSubjectTopic?: string;
  defaultTeacherName?: string;
  defaultTimelineNotes?: string;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function renderLatexSafe(latex: string): string {
  const bounded = String(latex || '').slice(0, 1500);
  try {
    return katex.renderToString(bounded, {
      throwOnError: false,
      displayMode: false,
      trust: false,
      strict: 'ignore',
      maxExpand: 500,
      maxSize: 50,
    });
  } catch {
    return bounded
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }
}

export function AiShortClipAndZaloDigestPanel({
  defaultRecordingId = 'rec-zpd-01',
  defaultRecordingTitle = 'Chuyên đề Hàm Số Bậc Hai & Đồ Thị ZPD 4 Bảng',
  defaultSubjectTopic = 'Đỉnh Parabol, Tương giao & Kiểm chứng Casio fx-580VN X',
  defaultTeacherName = 'ThS. Nguyễn Minh Khôi',
  defaultTimelineNotes = '03:00 Tách hằng đẳng thức tìm đỉnh Parabol · 11:30 Bấm EQN/TABLE soi lỗi dấu · 19:00 Gợi mở ZPD không nhắc bài hộ',
}: AiShortClipAndZaloDigestPanelProps) {
  const [subTab, setSubTab] = useState<'clips' | 'zalo_r2'>('clips');
  const [clips, setClips] = useState<AiShortClipItem[]>([]);
  const [digests, setDigests] = useState<ZaloParentDigestRecord[]>([]);
  const [loading, setLoading] = useState(true);

  // Clip generator inputs
  const [clipTitle, setClipTitle] = useState(defaultRecordingTitle);
  const [clipTopic, setClipTopic] = useState(defaultSubjectTopic);
  const [clipNotes, setClipNotes] = useState(defaultTimelineNotes);
  const [generatingClips, setGeneratingClips] = useState(false);

  // Zalo + R2 Digest inputs
  const [studentName, setStudentName] = useState('Nguyễn Minh Quân');
  const [parentPhone, setParentPhone] = useState('0908 662 419');
  const [parentEmail, setParentEmail] = useState('phuhuynh.minhquan@gmail.com');
  const [lessonSummary, setLessonSummary] = useState(defaultTimelineNotes);
  const [generatingDigest, setGeneratingDigest] = useState(false);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setClipTitle(defaultRecordingTitle);
    setClipTopic(defaultSubjectTopic);
    setClipNotes(defaultTimelineNotes);
    setLessonSummary(defaultTimelineNotes);
  }, [defaultRecordingTitle, defaultSubjectTopic, defaultTimelineNotes]);

  const loadState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/live-suite/state');
      if (res.ok) {
        const json = await res.json();
        setClips(Array.isArray(json.shortClips) ? json.shortClips : []);
        setDigests(Array.isArray(json.zaloDigests) ? json.zaloDigests : []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const handleGenerateClips = async () => {
    setGeneratingClips(true);
    setNotice(null);
    try {
      const res = await fetch('/api/live-suite/clips/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recordingId: defaultRecordingId,
          recordingTitle: clipTitle,
          subjectTopic: clipTopic,
          teacherName: defaultTeacherName,
          timelineNotes: clipNotes,
        }),
      });
      const json = await res.json();
      if (res.ok && Array.isArray(json.clips)) {
        setClips((prev) => [...json.clips, ...prev]);
        const engineLabel =
          json.engine === 'ai_enhanced'
            ? 'AI tăng cường'
            : 'Động cơ Code Thuần';
        const msTag =
          typeof json.latencyMs === 'number' ? ` (${json.latencyMs.toFixed(1)} ms)` : '';
        setNotice(
          `${engineLabel}${msTag} đã cắt xong ${json.clips.length} đoạn Video ngắn 9:16 (TikTok / Shorts / Reels) kèm phụ đề công thức & đường dẫn lưu trữ Cloudflare R2!`
        );
      }
    } finally {
      setGeneratingClips(false);
    }
  };

  const handleGenerateZaloDigest = async (sendImmediately: boolean) => {
    setGeneratingDigest(true);
    setNotice(null);
    try {
      const res = await fetch('/api/live-suite/zalo-digest/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recordingId: defaultRecordingId,
          classTitle: clipTitle,
          teacherName: defaultTeacherName,
          studentName,
          parentZaloPhone: parentPhone,
          parentEmail,
          lessonSummaryNotes: lessonSummary,
          sendImmediately,
        }),
      });
      const json = await res.json();
      if (res.ok && json.digest) {
        setDigests((prev) => [json.digest, ...prev]);
        const engineLabel =
          json.engine === 'ai_enhanced'
            ? 'AI tăng cường'
            : 'Động cơ Code Thuần';
        const msTag =
          typeof json.latencyMs === 'number' ? ` (${json.latencyMs.toFixed(1)} ms)` : '';
        setNotice(
          sendImmediately
            ? `[${engineLabel}${msTag}] Đã tạo & ghi nhận gửi Báo cáo Zalo 3 Tầng kèm link Video Cloudflare R2 (0đ băng thông) tới phụ huynh em ${studentName}.`
            : `[${engineLabel}${msTag}] Đã xếp lịch tự động gửi Báo cáo Zalo 3 Tầng sau 10 phút kết thúc buổi học cho phụ huynh em ${studentName}.`
        );
      }
    } finally {
      setGeneratingDigest(false);
    }
  };

  const handleCopy = (key: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1800);
    }
  };

  const downloadSrt = (clip: AiShortClipItem) => {
    const lines = clip.verticalSubtitles
      .map((sub, i) => {
        const s0 = i * 18;
        const s1 = Math.min(clip.durationSec, (i + 1) * 18);
        const fmt = (sec: number) =>
          `00:${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')},000`;
        return `${i + 1}\n${fmt(s0)} --> ${fmt(s1)}\n${sub}\n`;
      })
      .join('\n');
    const blob = new Blob([lines], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${clip.id}-subtitles.srt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const downloadVerticalCoverPng = (clip: AiShortClipItem) => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0F2D52';
    ctx.fillRect(0, 0, 1080, 1920);
    ctx.fillStyle = '#C8102E';
    ctx.fillRect(80, 120, 420, 68);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 30px monospace';
    ctx.fillText('TOÁN HỌC KHAI SÁNG · ZPD', 110, 166);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 64px Inter, sans-serif';
    const words = clip.hookTitle.split(' ');
    let line = '';
    let y = 320;
    for (const w of words) {
      const test = line ? `${line} ${w}` : w;
      if (ctx.measureText(test).width > 920) {
        ctx.fillText(line, 80, y);
        line = w;
        y += 84;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, 80, y);

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(80, 820, 920, 520);
    ctx.fillStyle = '#0F2D52';
    ctx.font = 'bold 38px Inter, sans-serif';
    ctx.fillText('Điểm sáng bản chất bài giảng:', 124, 900);
    ctx.fillStyle = '#334155';
    ctx.font = '32px Inter, sans-serif';
    clip.verticalSubtitles.slice(0, 3).forEach((sub, idx) => {
      ctx.fillText(sub.slice(0, 52), 124, 990 + idx * 96);
    });

    ctx.fillStyle = '#E2E8F0';
    ctx.font = 'bold 32px monospace';
    ctx.fillText(clip.hashtags.join(' '), 80, 1760);

    const a = document.createElement('a');
    a.href = canvas.toDataURL('image/png');
    a.download = `${clip.id}-9x16-cover.png`;
    a.click();
  };

  return (
    <div className="space-y-4">
      {/* Sub-tab Switcher */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSubTab('clips')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'clips'
                ? 'bg-[#0F2D52] text-white'
                : 'bg-slate-100 text-[#0F2D52] hover:bg-slate-200'
            }`}
          >
            <Scissors className="w-4 h-4" aria-hidden="true" />
            <span>Xưởng Cắt Clip Ngắn AI 9:16 ({clips.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('zalo_r2')}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
              subTab === 'zalo_r2'
                ? 'bg-[#C8102E] text-white'
                : 'bg-slate-100 text-[#0F2D52] hover:bg-slate-200'
            }`}
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Cloudflare R2 + Báo Cáo Zalo 10p ({digests.length})</span>
          </button>
        </div>

        <span className="text-[11px] font-mono text-emerald-800 inline-flex items-center gap-1">
          <Cloud className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
          <span>Lưu trữ Cloudflare R2 · 0đ phí băng thông xem lại</span>
        </span>
      </div>

      {notice && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-900 flex items-start gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{notice}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-6 text-xs text-slate-500 flex items-center gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-[#0F2D52]" aria-hidden="true" />
          <span>Đang tải dữ liệu Xưởng Clip AI & Báo cáo Zalo R2...</span>
        </div>
      ) : subTab === 'clips' ? (
        <div className="space-y-4">
          {/* AI Short-Clip Generator Form */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
                  <Film className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                  <span>AI Tự Động Cắt 3 Highlight Dọc 9:16 (TikTok · YouTube Shorts · Reels)</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Phân tích diễn tuyến bài giảng → đề xuất 3 đoạn 45–60s hút người xem nhất + công thức KaTeX + file phụ đề .SRT + đường dẫn R2 0đ.
                </p>
              </div>
              <button
                type="button"
                disabled={generatingClips}
                onClick={() => void handleGenerateClips()}
                className="min-h-[42px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                {generatingClips ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{generatingClips ? 'AI đang trích xuất...' : 'AI Cắt 3 Clip Ngắn 9:16'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">Tên buổi học nguồn</label>
                <input
                  type="text"
                  value={clipTitle}
                  onChange={(e) => setClipTitle(e.target.value)}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">Trọng tâm kiến thức</label>
                <input
                  type="text"
                  value={clipTopic}
                  onChange={(e) => setClipTopic(e.target.value)}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
              <div className="md:col-span-2 space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  Mốc diễn tuyến / Ý đắt giá trong buổi dạy
                </label>
                <textarea
                  rows={2}
                  value={clipNotes}
                  onChange={(e) => setClipNotes(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
            </div>
          </div>

          {/* 9:16 Clips Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {clips.map((clip) => (
              <article
                key={clip.id}
                className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {/* Simulated 9:16 Vertical Stage Header */}
                  <div className="bg-[#0F2D52] text-white p-4 space-y-2.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                      <span className="px-2 py-0.5 rounded bg-[#C8102E] font-bold">
                        9:16 · {clip.durationSec}s
                      </span>
                      <span className="text-emerald-300 font-bold tabular-nums">
                        Giữ chân ~{clip.estimatedRetentionPct}%
                      </span>
                    </div>
                    <h4 className="text-sm font-bold leading-snug">{clip.hookTitle}</h4>
                    <div
                      className="rounded-lg bg-white/10 px-3 py-2 text-xs text-amber-100 overflow-x-auto"
                      dangerouslySetInnerHTML={{ __html: renderLatexSafe(clip.mathLatexHighlight) }}
                    />
                    <p className="text-[11px] font-mono text-sky-200 tabular-nums">
                      Đoạn cắt: {formatClock(clip.startSec)} → {formatClock(clip.endSec)}
                    </p>
                  </div>

                  {/* Subtitles & Caption */}
                  <div className="p-3.5 space-y-2.5 text-xs">
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold text-slate-500 uppercase font-mono">
                        Phụ đề khung dọc 9:16
                      </p>
                      <ul className="space-y-1 text-slate-700">
                        {clip.verticalSubtitles.map((line, idx) => (
                          <li key={idx} className="leading-snug">
                            {line}
                          </li>
                        ))}
                      </ul>
                    </div>

                    <p className="text-slate-600 leading-relaxed border-t border-slate-100 pt-2">
                      {clip.socialCaption}
                    </p>
                    <p className="text-[11px] font-mono text-[#0F2D52] font-semibold">
                      {clip.hashtags.join(' ')}
                    </p>
                    <p className="text-[10px] font-mono text-slate-400 truncate">
                      R2: {clip.r2PublicUrl}
                    </p>
                  </div>
                </div>

                {/* Action Footer */}
                <div className="p-3 bg-[#F8FAFC] border-t border-slate-200 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => downloadVerticalCoverPng(clip)}
                    className="flex-1 min-h-[36px] px-2.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ảnh bìa 9:16</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSrt(clip)}
                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[#0F2D52] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>.SRT</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleCopy(
                        clip.id,
                        `${clip.hookTitle}\n\n${clip.socialCaption}\n${clip.hashtags.join(' ')}`
                      )
                    }
                    className="min-h-[36px] px-2.5 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[#0F2D52] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{copiedKey === clip.id ? 'Đã chép' : 'Copy bài'}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Cloudflare R2 + AI Zalo 10-Min Digest Composer */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div>
              <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
                <MessageCircle className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                <span>Lưu Video & PDF lên Cloudflare R2 (0đ) + AI Gửi Báo Cáo Zalo Sau 10 Phút</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                AI tự tổng hợp 3–5 ý trọng tâm, lỗi hay gặp và lộ trình tự luyện 15 phút gắn kèm link Video R2 không tốn băng thông tải lại.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">Tên học sinh</label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">Số Zalo Phụ huynh</label>
                <input
                  type="text"
                  value={parentPhone}
                  onChange={(e) => setParentPhone(e.target.value)}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">Email nhận bản sao</label>
                <input
                  type="email"
                  value={parentEmail}
                  onChange={(e) => setParentEmail(e.target.value)}
                  className="w-full min-h-[38px] px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
              <div className="sm:col-span-3 space-y-1">
                <label className="block text-[11px] font-bold text-slate-600">
                  Nhận xét & nội dung buổi học của con
                </label>
                <textarea
                  rows={2}
                  value={lessonSummary}
                  onChange={(e) => setLessonSummary(e.target.value)}
                  className="w-full p-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={generatingDigest}
                onClick={() => void handleGenerateZaloDigest(false)}
                className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Clock className="w-4 h-4" aria-hidden="true" />
                <span>
                  {generatingDigest ? 'AI đang soạn...' : 'Hẹn tự động gửi Zalo sau 10 phút'}
                </span>
              </button>
              <button
                type="button"
                disabled={generatingDigest}
                onClick={() => void handleGenerateZaloDigest(true)}
                className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>Tạo & Gửi Zalo Ngay</span>
              </button>
            </div>
          </div>

          {/* Generated Zalo Digests List */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {digests.map((d) => (
              <div
                key={d.id}
                className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                    <div>
                      <p className="text-xs font-bold text-[#0F2D52]">
                        {d.studentName} · Zalo: {d.parentZaloPhone}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{d.classTitle}</p>
                    </div>
                    <span
                      className={`text-[10px] font-mono font-bold uppercase ${
                        d.status === 'sent_zalo' ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {d.status === 'sent_zalo'
                        ? 'ĐÃ GỬI ZALO'
                        : `HẸN GỬI +${d.autoDispatchMinutesAfterClass}P`}
                    </span>
                  </div>

                  <div className="rounded-lg border border-sky-200 bg-sky-50/70 px-3 py-2 text-[11px] text-sky-950">
                    <span className="font-bold text-[#0F2D52]">Chỉ số Tăng trưởng Tự chủ: </span>
                    <span>
                      {d.autonomyGrowthSummaryVi ||
                        'Đầu buổi cần Trợ lực TL2 → Cuối buổi tự giải vững 2 bài ở mức Tự chủ TL0 (không cần gợi ý).'}
                    </span>
                  </div>

                  <pre className="whitespace-pre-wrap font-sans text-xs text-slate-700 bg-[#F8FAFC] border border-slate-200 rounded-lg p-3 leading-relaxed">
                    {d.zaloMessageText}
                  </pre>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="text-[10px] font-mono text-slate-400 truncate max-w-[220px]">
                    R2 Video: {d.r2VideoUrl}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleCopy(d.id, d.zaloMessageText)}
                      className="min-h-[34px] px-3 rounded-lg border border-[#0F2D52] text-[#0F2D52] hover:bg-[#0F2D52] hover:text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{copiedKey === d.id ? 'Đã chép Zalo' : 'Sao chép gửi Zalo'}</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
