import { useState } from 'react';
import {
  BookOpen,
  Bot,
  CalendarCheck,
  CheckCircle2,
  ClipboardList,
  Copy,
  FileSpreadsheet,
  Plus,
  Sparkles,
} from 'lucide-react';
import type {
  ErpProductItem,
  TeacherDailyWorkLog,
  TeacherLessonPlanItem,
} from '../types/erpPosSystem';

interface ErpTeacherProSuitePanelProps {
  saasProducts: ErpProductItem[];
  lessonPlans: TeacherLessonPlanItem[];
  workLogs: TeacherDailyWorkLog[];
  onRefresh: () => Promise<void>;
  onOpenAiAgentManager: () => void;
  onOpenLibraryStudio?: () => void;
}

const WORK_CAT_LABELS: Record<TeacherDailyWorkLog['category'], string> = {
  teaching: 'Giảng dạy lớp ZPD',
  grading: 'Chấm bài kiểm tra Online',
  parent_report: 'Báo cáo & Trao đổi Phụ huynh',
  lesson_prep: 'Soạn giáo án / Thư viện đề AI',
  admin_meeting: 'Họp chuyên môn & Kế hoạch',
};

export function ErpTeacherProSuitePanel({
  saasProducts,
  lessonPlans,
  workLogs,
  onRefresh,
  onOpenAiAgentManager,
  onOpenLibraryStudio,
}: ErpTeacherProSuitePanelProps) {
  const [subTab, setSubTab] = useState<'daily_work' | 'lesson_plans' | 'saas_catalog'>('daily_work');
  const [newLogOpen, setNewLogOpen] = useState(false);
  const [logForm, setLogForm] = useState({
    teacherName: 'ThS. Nguyễn Minh Khôi',
    category: 'teaching' as TeacherDailyWorkLog['category'],
    classGroup: 'Nhóm Đa Cấp ZPD Tối Thứ 5 (Lớp 8)',
    title: '',
    summary: '',
    studentsImpacted: '14',
    durationMinutes: '90',
    status: 'done' as TeacherDailyWorkLog['status'],
  });

  const [newPlanOpen, setNewPlanOpen] = useState(false);
  const [planForm, setPlanForm] = useState({
    teacherName: 'ThS. Nguyễn Minh Khôi',
    title: '',
    grade: 'Lớp 9',
    topic: 'Ôn thi Vào 10 GDPT 2018',
    zpdFocus: '',
    sessionsCount: '4',
    linkedExamTitle: '',
    status: 'teaching' as TeacherLessonPlanItem['status'],
  });

  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  const totalMinutesDone = workLogs
    .filter((w) => w.status === 'done')
    .reduce((a, b) => a + b.durationMinutes, 0);
  const totalStudentsImpacted = workLogs
    .filter((w) => w.status === 'done')
    .reduce((a, b) => a + b.studentsImpacted, 0);

  async function handleCreateWorkLog() {
    const res = await fetch('/api/erp/teacher-work/logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...logForm,
        studentsImpacted: Number(logForm.studentsImpacted),
        durationMinutes: Number(logForm.durationMinutes),
      }),
    });
    if (res.ok) {
      setNewLogOpen(false);
      setLogForm({
        teacherName: 'ThS. Nguyễn Minh Khôi',
        category: 'teaching',
        classGroup: 'Nhóm Đa Cấp ZPD Tối Thứ 5 (Lớp 8)',
        title: '',
        summary: '',
        studentsImpacted: '14',
        durationMinutes: '90',
        status: 'done',
      });
      setBannerMsg('Đã lưu báo cáo công việc thường ngày & gửi thông báo về Trung tâm.');
      await onRefresh();
    }
  }

  async function handleToggleLogStatus(log: TeacherDailyWorkLog) {
    const next: TeacherDailyWorkLog['status'] =
      log.status === 'planned' ? 'in_progress' : log.status === 'in_progress' ? 'done' : 'planned';
    await fetch(`/api/erp/teacher-work/logs/${encodeURIComponent(log.id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: next }),
    });
    await onRefresh();
  }

  async function handleCreateLessonPlan() {
    const res = await fetch('/api/erp/teacher-work/plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...planForm,
        sessionsCount: Number(planForm.sessionsCount),
      }),
    });
    if (res.ok) {
      setNewPlanOpen(false);
      setPlanForm({
        teacherName: 'ThS. Nguyễn Minh Khôi',
        title: '',
        grade: 'Lớp 9',
        topic: 'Ôn thi Vào 10 GDPT 2018',
        zpdFocus: '',
        sessionsCount: '4',
        linkedExamTitle: '',
        status: 'teaching',
      });
      setBannerMsg('Đã lưu giáo án riêng vào Thư viện Giáo án Giáo viên Pro.');
      await onRefresh();
    }
  }

  function handleCopyDailySummary() {
    const lines = [
      `BÁO CÁO CÔNG VIỆC GIÁO VIÊN ONLINE · TOÁN HỌC KHAI SÁNG`,
      `Tổng đầu việc đã hoàn tất: ${workLogs.filter((w) => w.status === 'done').length}/${workLogs.length} · Thời lượng: ${(totalMinutesDone / 60).toFixed(1)} giờ · Lượt HS hỗ trợ: ${totalStudentsImpacted}`,
      '',
      ...workLogs.map(
        (w, i) =>
          `${i + 1}. [${w.workDate}] ${w.teacherName} — ${w.title} (${w.classGroup}): ${w.summary}`
      ),
    ];
    navigator.clipboard?.writeText(lines.join('\n')).catch(() => {});
    setBannerMsg('Đã sao chép bản tổng hợp Báo cáo Công việc Giáo viên để gửi Ban Giám Hiệu / Zalo!');
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F2D52]">
            Dịch Vụ Giáo Viên Nâng Cao (SaaS Pro · Giáo Án · Nhật Ký & Báo Cáo Online)
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Bộ công cụ SaaS dành cho giáo viên đứng lớp: AI Agent soạn thư viện đề & giáo án riêng, chấm bài kiểm tra online và báo cáo công việc thường ngày.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenAiAgentManager}
            className="h-9 px-3 rounded-lg border border-slate-300 hover:border-[#0F2D52] bg-white text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Bot className="w-3.5 h-3.5 text-[#C8102E]" />
            <span>Quản trị Quota AI Agent & Mẫu Bộ GD&ĐT</span>
          </button>
          {onOpenLibraryStudio && (
            <button
              type="button"
              onClick={onOpenLibraryStudio}
              className="h-9 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Mở Trình Soạn Đề & Sổ Điểm Online</span>
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Giáo Án Riêng Trong Kho</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0F2D52] mt-1">
            {lessonPlans.length} giáo án
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {lessonPlans.filter((l) => l.linkedExamTitle).length} giáo án đã gắn đề kiểm tra online
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Đầu Việc Thường Ngày Hoàn Tất</p>
          <p className="font-mono tabular-nums text-xl font-bold text-emerald-700 mt-1">
            {workLogs.filter((w) => w.status === 'done').length} / {workLogs.length}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono tabular-nums">
            Tổng {(totalMinutesDone / 60).toFixed(1)} giờ giảng dạy & chấm bài
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Lượt Học Sinh Được Chăm Sóc</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#0F2D52] mt-1">
            {totalStudentsImpacted} lượt
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Ghi nhận qua nhật ký công việc online</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-[11px] font-semibold text-slate-500">Gói SaaS Giáo Viên Đang Bán</p>
          <p className="font-mono tabular-nums text-xl font-bold text-[#C8102E] mt-1">
            {saasProducts.length} gói
          </p>
          <p className="text-[11px] text-slate-500 mt-1">Từ 149.000đ/tháng · Biên lãi gộp ~78%</p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
        {[
          { id: 'daily_work' as const, label: `Nhật Ký & Báo Cáo Công Việc Ngày (${workLogs.length})` },
          { id: 'lesson_plans' as const, label: `Thư Viện Giáo Án Riêng (${lessonPlans.length})` },
          { id: 'saas_catalog' as const, label: `Bảng Giá Gói SaaS Giáo Viên (${saasProducts.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap ${
              subTab === t.id ? 'bg-white text-[#0F2D52] shadow-sm' : 'text-slate-600 hover:text-[#0F2D52]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {bannerMsg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{bannerMsg}</span>
        </div>
      )}

      {/* TAB 1: TEACHER DAILY WORK LOGS */}
      {subTab === 'daily_work' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <CalendarCheck className="w-4 h-4 text-[#0F2D52]" />
              <span>Theo dõi lịch dạy, chấm bài online, gửi báo cáo phụ huynh & tiến độ hàng ngày của thầy cô.</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyDailySummary}
                className="h-9 px-3 rounded-lg border border-slate-300 text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>Copy Báo Cáo Tuần</span>
              </button>
              <button
                type="button"
                onClick={() => setNewLogOpen((v) => !v)}
                className="h-9 px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Ghi Nhật Ký Công Việc</span>
              </button>
            </div>
          </div>

          {newLogOpen && (
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <input
                type="text"
                value={logForm.teacherName}
                onChange={(e) => setLogForm({ ...logForm, teacherName: e.target.value })}
                placeholder="Tên Giáo viên"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              />
              <select
                value={logForm.category}
                onChange={(e) =>
                  setLogForm({ ...logForm, category: e.target.value as TeacherDailyWorkLog['category'] })
                }
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              >
                {(Object.keys(WORK_CAT_LABELS) as TeacherDailyWorkLog['category'][]).map((k) => (
                  <option key={k} value={k}>
                    {WORK_CAT_LABELS[k]}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={logForm.classGroup}
                onChange={(e) => setLogForm({ ...logForm, classGroup: e.target.value })}
                placeholder="Nhóm lớp / Đơn vị"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                value={logForm.title}
                onChange={(e) => setLogForm({ ...logForm, title: e.target.value })}
                placeholder="Tiêu đề công việc thực hiện *"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white sm:col-span-2"
              />
              <input
                type="number"
                value={logForm.durationMinutes}
                onChange={(e) => setLogForm({ ...logForm, durationMinutes: e.target.value })}
                placeholder="Thời lượng (phút)"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white font-mono"
              />
              <textarea
                rows={2}
                value={logForm.summary}
                onChange={(e) => setLogForm({ ...logForm, summary: e.target.value })}
                placeholder="Kết quả chi tiết, điểm trung bình bài kiểm tra online, ghi chú phụ huynh..."
                className="p-2.5 rounded-lg border border-slate-300 bg-white sm:col-span-3"
              />
              <div className="sm:col-span-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewLogOpen(false)}
                  className="h-9 px-3 rounded-lg border border-slate-300 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => void handleCreateWorkLog()}
                  className="h-9 px-4 rounded-lg bg-[#0F2D52] text-white font-semibold cursor-pointer"
                >
                  Lưu Báo Cáo Ngày
                </button>
              </div>
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {workLogs.map((log) => (
              <div
                key={log.id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-mono">
                    <span className="font-semibold text-[#0F2D52]">{log.workDate}</span>
                    <span>·</span>
                    <span className="font-sans">{WORK_CAT_LABELS[log.category]}</span>
                    <span>·</span>
                    <span className="font-sans">{log.teacherName}</span>
                    <span>·</span>
                    <span className="font-sans">{log.classGroup}</span>
                  </div>
                  <p className="text-xs font-bold text-[#0F2D52]">{log.title}</p>
                  <p className="text-xs text-slate-600">{log.summary}</p>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono text-[11px] tabular-nums text-slate-500">
                    {log.durationMinutes}p · {log.studentsImpacted} HS
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleToggleLogStatus(log)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      log.status === 'done'
                        ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        : log.status === 'in_progress'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {log.status === 'done'
                      ? 'Hoàn tất'
                      : log.status === 'in_progress'
                      ? 'Đang làm'
                      : 'Dự kiến'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: PERSONAL LESSON PLANS */}
      {subTab === 'lesson_plans' && (
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <BookOpen className="w-4 h-4 text-[#0F2D52]" />
              <span>Kho giáo án ZPD cá nhân hóa theo khối lớp, liên kết trực tiếp với Đề kiểm tra Online & Sổ điểm.</span>
            </div>
            <button
              type="button"
              onClick={() => setNewPlanOpen((v) => !v)}
              className="h-9 px-3.5 rounded-lg bg-[#0F2D52] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Thêm Giáo Án Mới</span>
            </button>
          </div>

          {newPlanOpen && (
            <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <input
                type="text"
                value={planForm.title}
                onChange={(e) => setPlanForm({ ...planForm, title: e.target.value })}
                placeholder="Tiêu đề giáo án *"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white sm:col-span-2"
              />
              <input
                type="text"
                value={planForm.grade}
                onChange={(e) => setPlanForm({ ...planForm, grade: e.target.value })}
                placeholder="Khối lớp (VD: Lớp 9)"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                value={planForm.topic}
                onChange={(e) => setPlanForm({ ...planForm, topic: e.target.value })}
                placeholder="Chuyên đề"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                value={planForm.linkedExamTitle}
                onChange={(e) => setPlanForm({ ...planForm, linkedExamTitle: e.target.value })}
                placeholder="Đề kiểm tra Online đi kèm (tuỳ chọn)"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white sm:col-span-2"
              />
              <input
                type="text"
                value={planForm.zpdFocus}
                onChange={(e) => setPlanForm({ ...planForm, zpdFocus: e.target.value })}
                placeholder="Trọng tâm phân tầng ZPD (Vùng 1 → Vùng 2 → Vùng 3)"
                className="h-9 px-3 rounded-lg border border-slate-300 bg-white sm:col-span-3"
              />
              <div className="sm:col-span-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewPlanOpen(false)}
                  className="h-9 px-3 rounded-lg border border-slate-300 font-semibold cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  onClick={() => void handleCreateLessonPlan()}
                  className="h-9 px-4 rounded-lg bg-[#C8102E] text-white font-semibold cursor-pointer"
                >
                  Lưu Giáo Án
                </button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {lessonPlans.map((lp) => (
              <div
                key={lp.id}
                className="p-4 rounded-xl border border-slate-200 bg-[#F8FAFC] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                  <span>
                    {lp.grade} · {lp.sessionsCount} buổi · {lp.teacherName}
                  </span>
                  <span className="font-sans font-semibold text-emerald-700">
                    {lp.status === 'teaching'
                      ? 'Đang giảng dạy'
                      : lp.status === 'published'
                      ? 'Đã xuất bản'
                      : 'Bản nháp'}
                  </span>
                </div>
                <p className="text-sm font-bold text-[#0F2D52]">{lp.title}</p>
                <p className="text-xs text-slate-600">{lp.zpdFocus}</p>
                {lp.linkedExamTitle && (
                  <p className="text-[11px] text-[#0F2D52] font-semibold flex items-center gap-1.5 pt-1 border-t border-slate-200">
                    <ClipboardList className="w-3.5 h-3.5 text-[#C8102E]" />
                    <span>Đề Online: {lp.linkedExamTitle}</span>
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: TEACHER SAAS PACKAGES */}
      {subTab === 'saas_catalog' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {saasProducts.map((p) => {
            const effPrice =
              p.flashSaleActive && p.flashSalePriceVnd ? p.flashSalePriceVnd : p.retailPriceVnd;
            const margin =
              effPrice > 0 ? Math.round(((effPrice - p.wholesaleCostVnd) / effPrice) * 100) : 0;
            return (
              <div
                key={p.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-500">
                    <span>
                      {p.sku} · {p.unitLabel}
                    </span>
                    <span className="text-emerald-700 font-semibold">Biên lãi ~{margin}%</span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#0F2D52]">{p.name}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{p.shortDesc}</p>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-end justify-between font-mono tabular-nums">
                  <div>
                    <p className="text-[11px] text-slate-500">
                      Giá vốn API/Vận hành: {p.wholesaleCostVnd.toLocaleString('vi-VN')}đ
                    </p>
                    <p className="text-lg font-bold text-[#C8102E]">
                      {effPrice.toLocaleString('vi-VN')}đ
                      {p.flashSaleActive && p.flashSalePriceVnd && (
                        <span className="ml-2 text-xs text-slate-400 line-through font-normal">
                          {p.retailPriceVnd.toLocaleString('vi-VN')}đ
                        </span>
                      )}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                    <FileSpreadsheet className="w-3.5 h-3.5" />
                    VAT {p.vatRatePercent}%
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
