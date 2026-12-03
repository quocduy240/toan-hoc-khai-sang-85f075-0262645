import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  GripVertical,
  Headphones,
  Layers,
  Radio,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  UserCheck,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import {
  DEFAULT_ZPD_THRESHOLDS,
  sortRadarSnapshotItems,
  type RadarStatus,
  type StudentRadarSnapshotItem,
  type ZpdThresholds,
} from '../core/domain/zpdTransitionEngine';
import type { ZpdTeacherActionPayload } from '../core/contracts/wsProtocol';

export interface ZpdLiveRadarDrawerProps {
  students: StudentRadarSnapshotItem[];
  thresholds: ZpdThresholds;
  activeAudioTarget?: string;
  onTeacherAction: (action: ZpdTeacherActionPayload) => void;
  onFocusStudentBoard: (studentId: string, groupId: string) => void;
  onClose?: () => void;
}

const GROUP_LABELS: Record<string, string> = {
  'board-1': 'Bảng 1 · Lớp 5–6',
  'board-2': 'Bảng 2 · Lớp 8',
  'board-3': 'Bảng 3 · Lớp 9–10',
  'board-4': 'Bảng 4 · Lớp 11–12',
  bridge: 'Trạm Khởi động (Cầu nối)',
};

const STATUS_META: Record<
  RadarStatus,
  {
    labelVi: string;
    cardBorder: string;
    cardBg: string;
    dotCls: string;
    textCls: string;
  }
> = {
  RED: {
    labelVi: 'Cần gỡ ngay',
    cardBorder: 'border-[#C8102E]',
    cardBg: 'bg-red-50/70 hover:bg-red-50',
    dotCls: 'bg-[#C8102E]',
    textCls: 'text-[#C8102E]',
  },
  GREEN: {
    labelVi: 'Đúng vùng ZPD',
    cardBorder: 'border-emerald-300',
    cardBg: 'bg-emerald-50/40 hover:bg-emerald-50/80',
    dotCls: 'bg-emerald-600',
    textCls: 'text-emerald-800',
  },
  BLUE: {
    labelVi: 'Tự chủ TL0',
    cardBorder: 'border-sky-300',
    cardBg: 'bg-sky-50/50 hover:bg-sky-50',
    dotCls: 'bg-sky-600',
    textCls: 'text-sky-800',
  },
  OFFLINE: {
    labelVi: 'Mất tín hiệu',
    cardBorder: 'border-slate-300',
    cardBg: 'bg-slate-50 hover:bg-slate-100/80',
    dotCls: 'bg-slate-400',
    textCls: 'text-slate-600',
  },
};

export const ZpdLiveRadarDrawer: React.FC<ZpdLiveRadarDrawerProps> = React.memo(
  ({ students, thresholds, activeAudioTarget, onTeacherAction, onFocusStudentBoard, onClose }) => {
    const [groupFilter, setGroupFilter] = useState<string>('all');
    const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
    const [drawerTab, setDrawerTab] = useState<'red_queue' | 'detail'>('red_queue');
    const [dragOverGroupId, setDragOverGroupId] = useState<string | null>(null);
    const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

    const safeThresholds: ZpdThresholds = {
      ...DEFAULT_ZPD_THRESHOLDS,
      ...thresholds,
    };

    const sortedAll = useMemo(() => sortRadarSnapshotItems(students), [students]);

    const counts = useMemo(() => {
      const c = { RED: 0, GREEN: 0, BLUE: 0, OFFLINE: 0 };
      for (const s of sortedAll) {
        c[s.evaluation.status] += 1;
      }
      return c;
    }, [sortedAll]);

    const total = Math.max(1, sortedAll.length);

    const redQueue = useMemo(
      () =>
        sortedAll
          .filter((s) => s.evaluation.status === 'RED')
          .sort((a, b) => b.evaluation.priorityScore - a.evaluation.priorityScore),
      [sortedAll]
    );

    const bluePeers = useMemo(
      () => sortedAll.filter((s) => s.evaluation.status === 'BLUE'),
      [sortedAll]
    );

    const groupKeys = useMemo(() => {
      const base = ['board-1', 'board-2', 'board-3', 'board-4', 'bridge'];
      const extra = Array.from(new Set(sortedAll.map((s) => s.groupId))).filter(
        (g) => !base.includes(g)
      );
      const allKeys = [...base, ...extra];
      return groupFilter === 'all' ? allKeys : allKeys.filter((g) => g === groupFilter);
    }, [sortedAll, groupFilter]);

    const selectedStudent = useMemo(() => {
      if (selectedStudentId) {
        const found = sortedAll.find((s) => s.studentId === selectedStudentId);
        if (found) return found;
      }
      return redQueue[0] || sortedAll[0] || null;
    }, [selectedStudentId, sortedAll, redQueue]);

    const showToast = (msg: string) => {
      setFeedbackBanner(msg);
      window.setTimeout(() => setFeedbackBanner((cur) => (cur === msg ? null : cur)), 3200);
    };

    const handleMarkHelped = (stu: StudentRadarSnapshotItem) => {
      onTeacherAction({
        action: 'MARK_HELPED',
        studentId: stu.studentId,
        graceDurationSec: 60,
      });
      showToast(`Đã xác nhận hỗ trợ ${stu.displayName} — giữ Xanh lá ân hạn +60 giây.`);
    };

    const handlePushRemedial = (stu: StudentRadarSnapshotItem) => {
      onTeacherAction({
        action: 'PUSH_REMEDIAL',
        studentId: stu.studentId,
        targetGroupId: 'bridge',
      });
      showToast(`Đã bơm bài đệm trực quan & chuyển ${stu.displayName} sang Trạm Khởi động.`);
    };

    const handlePairBluePeer = (stu: StudentRadarSnapshotItem) => {
      const candidate =
        bluePeers.find((p) => p.groupId === stu.groupId && p.studentId !== stu.studentId) ||
        bluePeers.find((p) => p.studentId !== stu.studentId);
      if (!candidate) {
        showToast('Chưa có học sinh Xanh dương (TL0) đang rảnh để ghép đôi — Thầy có thể vào bảng trực tiếp.');
        return;
      }
      onTeacherAction({
        action: 'PAIR_PEER',
        studentId: stu.studentId,
        peerStudentId: candidate.studentId,
      });
      showToast(`Đã ghép đôi ẩn danh ${stu.displayName} cùng bạn Xanh dương ${candidate.displayName}.`);
    };

    const handleDropOnGroup = (targetGroupId: string, e: React.DragEvent) => {
      e.preventDefault();
      setDragOverGroupId(null);
      const stuId = e.dataTransfer.getData('text/plain');
      if (!stuId) return;
      onTeacherAction({
        action: 'MOVE_GROUP',
        studentId: stuId,
        targetGroupId,
      });
      const stu = sortedAll.find((s) => s.studentId === stuId);
      showToast(
        `Đã chuyển ${stu?.displayName || stuId} sang ${GROUP_LABELS[targetGroupId] || targetGroupId}.`
      );
    };

    return (
      <section
        aria-label="Radar Điều phối ZPD Thời gian thực"
        className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm"
      >
        {/* ZONE 1: Top Class Rhythm Bar */}
        <div className="bg-[#0F2D52] text-white px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#FCA5A5]" aria-hidden="true" />
                <h3 className="text-sm font-bold tracking-tight">
                  Radar Điều phối ZPD Đa khối
                </h3>
              </div>

              {/* Dual-coded counts (color + text + tabular numerals) */}
              <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums">
                <span className="inline-flex items-center gap-1.5 text-red-200 font-bold">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444]" aria-hidden="true" />
                  Đỏ {counts.RED}
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-200 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" aria-hidden="true" />
                  Xanh lá {counts.GREEN}
                </span>
                <span className="inline-flex items-center gap-1.5 text-sky-200 font-semibold">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-400" aria-hidden="true" />
                  Xanh dương {counts.BLUE}
                </span>
                <span className="inline-flex items-center gap-1.5 text-slate-300">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400" aria-hidden="true" />
                  Xám {counts.OFFLINE}
                </span>
              </div>
            </div>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Thu gọn Radar ZPD"
                className="min-h-[34px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Thu gọn</span>
              </button>
            )}
          </div>

          {/* Horizontal Segmented Distribution Bar */}
          <div
            role="img"
            aria-label={`Tỷ lệ lớp: ${counts.RED} Đỏ, ${counts.GREEN} Xanh lá, ${counts.BLUE} Xanh dương, ${counts.OFFLINE} Xám`}
            className="w-full h-2 rounded-full bg-white/15 overflow-hidden flex"
          >
            {counts.RED > 0 && (
              <div
                style={{ width: `${(counts.RED / total) * 100}%` }}
                className="bg-[#EF4444] transition-all duration-300"
              />
            )}
            {counts.GREEN > 0 && (
              <div
                style={{ width: `${(counts.GREEN / total) * 100}%` }}
                className="bg-emerald-400 transition-all duration-300"
              />
            )}
            {counts.BLUE > 0 && (
              <div
                style={{ width: `${(counts.BLUE / total) * 100}%` }}
                className="bg-sky-400 transition-all duration-300"
              />
            )}
            {counts.OFFLINE > 0 && (
              <div
                style={{ width: `${(counts.OFFLINE / total) * 100}%` }}
                className="bg-slate-400 transition-all duration-300"
              />
            )}
          </div>

          {/* Filter + 2 Real-time Threshold Sliders */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/15 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-sky-200 font-semibold mr-1">Lọc nhóm:</span>
              {[
                { id: 'all', label: 'Tất cả' },
                { id: 'board-1', label: 'B1' },
                { id: 'board-2', label: 'B2' },
                { id: 'board-3', label: 'B3' },
                { id: 'board-4', label: 'B4' },
                { id: 'bridge', label: 'Cầu nối' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGroupFilter(opt.id)}
                  className={`min-h-[28px] px-2.5 rounded-md font-semibold cursor-pointer transition-colors ${
                    groupFilter === opt.id
                      ? 'bg-[#C8102E] text-white'
                      : 'bg-white/10 text-sky-100 hover:bg-white/20'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-2">
                <SlidersHorizontal className="w-3.5 h-3.5 text-sky-200" aria-hidden="true" />
                <span className="text-sky-100 whitespace-nowrap">
                  Ngưỡng tắc:{' '}
                  <strong className="font-mono text-white tabular-nums">
                    {safeThresholds.idleWarningSec}s
                  </strong>
                </span>
                <input
                  type="range"
                  min={60}
                  max={180}
                  step={10}
                  value={safeThresholds.idleWarningSec}
                  onChange={(e) =>
                    onTeacherAction({
                      action: 'UPDATE_THRESHOLDS',
                      thresholds: { idleWarningSec: Number(e.target.value) },
                    })
                  }
                  aria-label="Ngưỡng đứng im cảnh báo tắc (giây)"
                  className="w-24 accent-[#EF4444] cursor-pointer"
                />
              </label>

              <label className="inline-flex items-center gap-2">
                <span className="text-sky-100 whitespace-nowrap">
                  Số lần sai:{' '}
                  <strong className="font-mono text-white tabular-nums">
                    {safeThresholds.maxConsecutiveErrors}
                  </strong>
                </span>
                <input
                  type="range"
                  min={2}
                  max={4}
                  step={1}
                  value={safeThresholds.maxConsecutiveErrors}
                  onChange={(e) =>
                    onTeacherAction({
                      action: 'UPDATE_THRESHOLDS',
                      thresholds: { maxConsecutiveErrors: Number(e.target.value) },
                    })
                  }
                  aria-label="Số lần sai liên tiếp cảnh báo Đỏ"
                  className="w-20 accent-[#EF4444] cursor-pointer"
                />
              </label>
            </div>
          </div>
        </div>

        {feedbackBanner && (
          <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-xs font-medium text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
            <span>{feedbackBanner}</span>
          </div>
        )}

        {/* ZONES 2 (65%) & 3 (35%) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          {/* ZONE 2: ZPD Group Map (65% -> 8/12 cols) */}
          <div className="lg:col-span-8 p-3.5 bg-[#F8FAFC] space-y-3">
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
              <span className="font-semibold text-[#0F2D52]">
                Bản đồ Nhóm ZPD · Tự động nổi điểm Đỏ lên đầu · Kéo-thả thẻ để chuyển nhóm
              </span>
              <span className="font-mono tabular-nums">Tổng {sortedAll.length} HS</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {groupKeys.map((gId) => {
                const members = sortRadarSnapshotItems(
                  sortedAll.filter((s) => s.groupId === gId)
                );
                const redCount = members.filter((m) => m.evaluation.status === 'RED').length;
                const isDragOver = dragOverGroupId === gId;
                const matchesAudio =
                  activeAudioTarget === 'all' ||
                  activeAudioTarget === gId ||
                  (gId.startsWith('board-') && activeAudioTarget === gId.replace('board-', 'cluster-'));

                return (
                  <div
                    key={gId}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverGroupId(gId);
                    }}
                    onDragLeave={() => setDragOverGroupId((cur) => (cur === gId ? null : cur))}
                    onDrop={(e) => handleDropOnGroup(gId, e)}
                    className={`rounded-xl border bg-white p-3 space-y-2 transition-colors ${
                      isDragOver
                        ? 'border-[#C8102E] bg-red-50/40'
                        : matchesAudio
                          ? 'border-[#0F2D52]/50 shadow-xs'
                          : 'border-slate-200 opacity-90'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-slate-100">
                      <span className="text-xs font-bold text-[#0F2D52] truncate">
                        {GROUP_LABELS[gId] || gId}
                      </span>
                      <div className="flex items-center gap-2 text-[11px] font-mono tabular-nums shrink-0">
                        {redCount > 0 && (
                          <span className="font-bold text-[#C8102E]">Đỏ {redCount}</span>
                        )}
                        <span className="text-slate-500">{members.length} HS</span>
                      </div>
                    </div>

                    {members.length === 0 ? (
                      <p className="text-[11px] text-slate-400 italic py-3 text-center">
                        Thả thẻ học sinh vào đây để chuyển nhóm
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {members.map((stu) => {
                          const meta = STATUS_META[stu.evaluation.status];
                          const isSelected = selectedStudent?.studentId === stu.studentId;
                          const stageLabel =
                            stu.twinStatus === 'PENDING'
                              ? 'Song sinh'
                              : `B${stu.stepIndex}/${stu.totalSteps}`;

                          return (
                            <div
                              key={stu.studentId}
                              draggable
                              onDragStart={(e) => {
                                e.dataTransfer.setData('text/plain', stu.studentId);
                                e.dataTransfer.effectAllowed = 'move';
                              }}
                              onClick={() => {
                                setSelectedStudentId(stu.studentId);
                                setDrawerTab('detail');
                              }}
                              role="button"
                              tabIndex={0}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  setSelectedStudentId(stu.studentId);
                                  setDrawerTab('detail');
                                }
                              }}
                              className={`rounded-lg border px-2.5 py-2 cursor-pointer transition-colors ${meta.cardBorder} ${meta.cardBg} ${
                                isSelected ? 'ring-2 ring-[#0F2D52]' : ''
                              }`}
                            >
                              {/* Exactly 4 clean facts per card */}
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <GripVertical
                                    className="w-3.5 h-3.5 text-slate-400 shrink-0"
                                    aria-hidden="true"
                                  />
                                  <span
                                    className={`w-2 h-2 rounded-full shrink-0 ${meta.dotCls}`}
                                    aria-hidden="true"
                                  />
                                  <span className="text-xs font-bold text-[#0F2D52] truncate">
                                    {stu.displayName}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 font-mono text-[11px] tabular-nums shrink-0">
                                  <span className="font-semibold text-slate-700">{stageLabel}</span>
                                  <span className="font-bold text-[#0F2D52]">
                                    TL{stu.scaffoldLevel}
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center justify-between gap-2 mt-1 pl-5 text-[11px]">
                                <span className={`font-semibold truncate ${meta.textCls}`}>
                                  {stu.evaluation.reasonLabelVi}
                                </span>
                                {stu.evaluation.status === 'RED' && (
                                  <span className="font-mono font-bold text-[#C8102E] tabular-nums shrink-0">
                                    P={stu.evaluation.priorityScore}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* ZONE 3: 1-Click Action Drawer (35% -> 4/12 cols) */}
          <div className="lg:col-span-4 p-3.5 bg-white flex flex-col justify-between gap-3">
            <div className="space-y-3">
              {/* Tabs: Red Queue vs Selected Student Detail */}
              <div className="grid grid-cols-2 rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setDrawerTab('red_queue')}
                  className={`min-h-[34px] rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    drawerTab === 'red_queue'
                      ? 'bg-[#C8102E] text-white'
                      : 'text-slate-700 hover:text-[#0F2D52]'
                  }`}
                >
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Hàng đợi Đỏ ({redQueue.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerTab('detail')}
                  className={`min-h-[34px] rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    drawerTab === 'detail'
                      ? 'bg-[#0F2D52] text-white'
                      : 'text-slate-700 hover:text-[#0F2D52]'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Chi tiết & 4 nút</span>
                </button>
              </div>

              {drawerTab === 'red_queue' && (
                <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                  {redQueue.length === 0 ? (
                    <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                      <span>Không có học sinh quá tải — cả lớp đang bám sát vùng ZPD!</span>
                    </div>
                  ) : (
                    redQueue.map((stu, idx) => (
                      <button
                        key={stu.studentId}
                        type="button"
                        onClick={() => {
                          setSelectedStudentId(stu.studentId);
                          setDrawerTab('detail');
                        }}
                        className={`w-full text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${
                          selectedStudent?.studentId === stu.studentId
                            ? 'border-[#C8102E] bg-red-50'
                            : 'border-red-200 bg-white hover:bg-red-50/60'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F2D52] truncate">
                            #{idx + 1} · {stu.displayName}
                          </span>
                          <span className="font-mono text-[11px] font-bold text-[#C8102E] tabular-nums">
                            Ưu tiên {stu.evaluation.priorityScore}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-1 text-[11px] text-slate-600">
                          <span className="text-[#C8102E] font-medium">
                            {stu.evaluation.reasonLabelVi}
                          </span>
                          <span className="font-mono">
                            {GROUP_LABELS[stu.groupId]?.split(' · ')[0] || stu.groupId} · TL
                            {stu.scaffoldLevel}
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}

              {/* Selected Student 1-Click Intervention Panel */}
              {selectedStudent ? (
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${STATUS_META[selectedStudent.evaluation.status].dotCls}`}
                          aria-hidden="true"
                        />
                        <h4 className="text-sm font-bold text-[#0F2D52] truncate">
                          {selectedStudent.displayName}
                        </h4>
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5">
                        {GROUP_LABELS[selectedStudent.groupId] || selectedStudent.groupId} ·{' '}
                        <span className="font-mono font-semibold">
                          B{selectedStudent.stepIndex}/{selectedStudent.totalSteps} · TL
                          {selectedStudent.scaffoldLevel}
                        </span>
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold shrink-0 ${STATUS_META[selectedStudent.evaluation.status].textCls}`}
                    >
                      {STATUS_META[selectedStudent.evaluation.status].labelVi}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-center text-[11px] bg-white rounded-lg border border-slate-200 p-2 font-mono tabular-nums">
                    <div>
                      <div className="text-slate-400">Đứng im</div>
                      <div className="font-bold text-[#0F2D52]">{selectedStudent.idleSec}s</div>
                    </div>
                    <div>
                      <div className="text-slate-400">Sai liên tiếp</div>
                      <div className="font-bold text-[#C8102E]">
                        {selectedStudent.consecutiveErrors}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">Ưu tiên</div>
                      <div className="font-bold text-[#0F2D52]">
                        {selectedStudent.evaluation.priorityScore}
                      </div>
                    </div>
                  </div>

                  {selectedStudent.evaluation.status === 'OFFLINE' && (
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
                      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>Sự cố kết nối kỹ thuật — đã tách khỏi cảnh báo học thuật Đỏ.</span>
                    </div>
                  )}

                  {/* 4 One-Click Teacher Actions */}
                  <div className="grid grid-cols-1 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onFocusStudentBoard(selectedStudent.studentId, selectedStudent.groupId)
                      }
                      className="min-h-[38px] px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center justify-between cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>1. Vào bảng / mở kênh thoại riêng</span>
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePushRemedial(selectedStudent)}
                      className="min-h-[38px] px-3 rounded-lg border border-[#C8102E]/40 bg-red-50 hover:bg-red-100 text-[#C8102E] text-xs font-bold inline-flex items-center justify-between cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>2. Bơm bài đệm trực quan</span>
                      </span>
                      <span className="font-mono text-[10px]">Cầu nối</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handlePairBluePeer(selectedStudent)}
                      className="min-h-[38px] px-3 rounded-lg border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-900 text-xs font-bold inline-flex items-center justify-between cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Users className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>3. Ghép bạn Xanh dương (Micro-MKO)</span>
                      </span>
                      <span className="font-mono text-[10px]">{bluePeers.length} rảnh</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleMarkHelped(selectedStudent)}
                      className="min-h-[38px] px-3 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold inline-flex items-center justify-between cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>4. Đã hỗ trợ (+60s ân hạn)</span>
                      </span>
                      <span className="font-mono text-[10px]">+60s</span>
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-500 py-6 text-center">
                  Chọn 1 học sinh trên Bản đồ Nhóm để mở 4 nút can thiệp nhanh.
                </p>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }
);

ZpdLiveRadarDrawer.displayName = 'ZpdLiveRadarDrawer';
