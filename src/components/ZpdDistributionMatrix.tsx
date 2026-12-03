import { useState } from 'react';
import {
  Radio,
  Users,
  Layers,
  Lock,
  PenTool,
  Send,
  RotateCcw,
  GitMerge,
  Sparkles,
} from 'lucide-react';
import type { StudentZpdState, ZpdClassroomStudent, ZpdZone } from '../data/zpdClassroomData';
import {
  DEFAULT_ZPD_DISTRIBUTION,
  type DistributionTargetBoardId,
  type ZpdDistributionMap,
  type ZpdDistributionRule,
} from '../types/zpdWhiteboard';

interface ZpdDistributionMatrixProps {
  distribution: ZpdDistributionMap;
  students: ZpdClassroomStudent[];
  connectedPeersCount: number;
  onUpdateRule: (zpdLevel: StudentZpdState, patch: Partial<ZpdDistributionRule>) => void;
  onReplaceAll: (next: ZpdDistributionMap, bridgeActive?: boolean) => void;
}

const GROUP_META: Array<{
  level: StudentZpdState;
  titleVi: string;
  subtitleVi: string;
  accentBar: string;
  badgeCls: string;
}> = [
  {
    level: 'independent',
    titleVi: 'Trạm Thử thách · Tự chủ (TL0)',
    subtitleVi: 'Tự giải tốt, sẵn sàng thử thách bước mở rộng & hỗ trợ Micro-MKO',
    accentBar: 'bg-emerald-700',
    badgeCls: 'text-emerald-800 bg-emerald-50 border-emerald-200',
  },
  {
    level: 'in_zpd',
    titleVi: 'Trạm Chinh phục · Vùng Phát Triển Gần (ZPD)',
    subtitleVi: 'Trọng tâm ca học — dùng Trợ lực gợi mở vừa đủ rồi Hạ trợ lực về TL0',
    accentBar: 'bg-[#0F2D52]',
    badgeCls: 'text-[#0F2D52] bg-blue-50 border-blue-200',
  },
  {
    level: 'stuck',
    titleVi: 'Trạm Khởi động (Đường băng · Cầu nối)',
    subtitleVi: 'Cần bài đệm trực quan — ưu tiên đồng bộ Bảng Liên Thông cùng Thầy',
    accentBar: 'bg-[#C8102E]',
    badgeCls: 'text-[#C8102E] bg-red-50 border-red-200',
  },
];

const TARGET_BOARD_OPTIONS: Array<{ value: DistributionTargetBoardId; label: string }> = [
  { value: 'own', label: 'Bảng riêng từng lớp (Mặc định)' },
  { value: 'bridge', label: 'Bảng Cầu nối Tri thức Xuyên cấp' },
  { value: 'board-1', label: 'Bảng 1 · Lớp 5–6 (Tỉ lệ thuận)' },
  { value: 'board-2', label: 'Bảng 2 · Lớp 8 (Hàm số bậc nhất)' },
  { value: 'board-3', label: 'Bảng 3 · Lớp 9 (Parabol & Tiếp xúc)' },
  { value: 'board-4', label: 'Bảng 4 · Lớp 11 (Đạo hàm & Tiếp tuyến)' },
];

const TIER_OPTIONS: Array<{ value: 'auto' | ZpdZone; label: string }> = [
  { value: 'auto', label: 'Theo cấu hình bảng lớp' },
  { value: 'current', label: '1. Vùng hiện tại (Củng cố)' },
  { value: 'zpd', label: '2. Vùng ZPD (Trọng tâm)' },
  { value: 'stretch', label: '3. Chia bước đệm (Nâng cao)' },
];

export function ZpdDistributionMatrix({
  distribution,
  students,
  connectedPeersCount,
  onUpdateRule,
  onReplaceAll,
}: ZpdDistributionMatrixProps) {
  const [noteDrafts, setNoteDrafts] = useState<Partial<Record<StudentZpdState, string>>>({});

  function applyVygotskyPreset() {
    onReplaceAll(
      {
        independent: { ...DEFAULT_ZPD_DISTRIBUTION.independent },
        in_zpd: { ...DEFAULT_ZPD_DISTRIBUTION.in_zpd },
        stuck: { ...DEFAULT_ZPD_DISTRIBUTION.stuck },
      },
      true
    );
  }

  function applyAllToBridgePreset() {
    onReplaceAll(
      {
        independent: {
          ...distribution.independent,
          targetBoardId: 'bridge',
          forcedTier: 'stretch',
          syncMode: 'follow-teacher',
          allowStudentDraw: true,
          broadcastNote: 'Cả lớp cùng quan sát Bảng Cầu nối Tri thức — Nhóm Độc lập hỗ trợ phản biện ngang hàng.',
        },
        in_zpd: {
          ...distribution.in_zpd,
          targetBoardId: 'bridge',
          forcedTier: 'zpd',
          minScaffoldLevel: 1,
          syncMode: 'follow-teacher',
          allowStudentDraw: true,
          broadcastNote: 'Cả lớp cùng kết nối kiến thức xuyên cấp trên Bảng Liên Thông cùng Thầy/Cô.',
        },
        stuck: {
          ...distribution.stuck,
          targetBoardId: 'bridge',
          forcedTier: 'zpd',
          minScaffoldLevel: 2,
          syncMode: 'follow-teacher',
          allowStudentDraw: false,
          broadcastNote: 'Theo dõi trực tiếp nét vẽ & điểm kéo đồ thị của Thầy/Cô trên Bảng Liên Thông.',
        },
      },
      true
    );
  }

  function applyReturnOwnBoardsPreset() {
    onReplaceAll(
      {
        independent: {
          ...distribution.independent,
          targetBoardId: 'own',
          forcedTier: 'stretch',
          syncMode: 'independent',
          allowStudentDraw: true,
          broadcastNote: 'Đã trở về bảng lớp riêng — tự luyện bài mở rộng.',
        },
        in_zpd: {
          ...distribution.in_zpd,
          targetBoardId: 'own',
          forcedTier: 'zpd',
          syncMode: 'independent',
          allowStudentDraw: true,
          broadcastNote: 'Đã trở về bảng lớp riêng — tiếp tục hoàn thiện bài ZPD.',
        },
        stuck: {
          ...distribution.stuck,
          targetBoardId: 'own',
          forcedTier: 'current',
          minScaffoldLevel: 2,
          syncMode: 'follow-teacher',
          allowStudentDraw: true,
          broadcastNote: 'Đã trở về bảng lớp riêng với bài đệm trực quan & Trợ lực 2/3.',
        },
      },
      false
    );
  }

  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Section Header & 1-Click Presets */}
      <div className="px-5 py-4 bg-[#F8FAFC] border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0F2D52]">
            <Radio className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
            <span>Điều phối & Phân phối Góc nhìn Bảng Trắng theo Cấp độ ZPD (Thời gian thực)</span>
          </div>
          <p className="text-[11px] text-slate-600">
            Mọi thay đổi dưới đây đồng bộ tức thì qua WebSocket tới{' '}
            <strong className="font-mono text-[#0F2D52] tabular-nums">{connectedPeersCount}</strong>{' '}
            thiết bị trong phòng học — học sinh tự động chuyển bảng, tầng đề & quyền viết bảng theo đúng nhóm ZPD.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={applyVygotskyPreset}
            className="h-8 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Preset Chuẩn Vygotsky 3 Vùng</span>
          </button>
          <button
            type="button"
            onClick={applyAllToBridgePreset}
            className="h-8 px-3 rounded-lg border border-[#C8102E]/35 bg-red-50/70 hover:bg-red-100 text-[#C8102E] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <GitMerge className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Đồng bộ toàn lớp → Bảng Liên Thông</span>
          </button>
          <button
            type="button"
            onClick={applyReturnOwnBoardsPreset}
            className="h-8 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-[#0F2D52] text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Trả về Bảng riêng</span>
          </button>
        </div>
      </div>

      {/* 3-Column ZPD Group Distribution Cards */}
      <div className="p-4 grid grid-cols-1 lg:grid-cols-3 gap-4">
        {GROUP_META.map((group) => {
          const rule = distribution[group.level];
          const groupStudents = students.filter((s) => s.zpdState === group.level);
          const draftNote = noteDrafts[group.level] ?? rule.broadcastNote;

          return (
            <div
              key={group.level}
              className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col"
            >
              <div className={`h-1.5 w-full ${group.accentBar}`} />

              <div className="p-4 space-y-3.5 flex-1">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-bold text-[#0F2D52]">{group.titleVi}</h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">{group.subtitleVi}</p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded border font-mono text-[11px] font-semibold tabular-nums shrink-0 ${group.badgeCls}`}
                  >
                    {groupStudents.length} HS
                  </span>
                </div>

                {/* Members in this ZPD Group */}
                <div className="flex flex-wrap items-center gap-1.5 min-h-[24px]">
                  <Users className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  {groupStudents.length === 0 ? (
                    <span className="text-[11px] text-slate-400 italic">
                      Chưa có học sinh trong nhóm này
                    </span>
                  ) : (
                    groupStudents.map((s) => (
                      <span
                        key={s.id}
                        className="px-2 py-0.5 rounded bg-slate-100 text-[11px] font-medium text-[#0F2D52]"
                      >
                        {s.name} ({s.grade.replace('Lớp ', 'L')})
                      </span>
                    ))
                  )}
                </div>

                {/* Target Board View Selector */}
                <label className="block space-y-1 text-[11px]">
                  <span className="font-semibold text-[#0F2D52] inline-flex items-center gap-1">
                    <Layers className="w-3 h-3 text-[#C8102E]" aria-hidden="true" />
                    <span>Góc nhìn bảng phân phối:</span>
                  </span>
                  <select
                    value={rule.targetBoardId}
                    onChange={(e) =>
                      onUpdateRule(group.level, {
                        targetBoardId: e.target.value as DistributionTargetBoardId,
                      })
                    }
                    className="w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-[#F8FAFC] text-xs font-semibold text-[#0F2D52]"
                  >
                    {TARGET_BOARD_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                {/* Forced ZPD Tier + Minimum Scaffold Floor */}
                <div className="grid grid-cols-2 gap-2.5">
                  <label className="block space-y-1 text-[11px]">
                    <span className="font-semibold text-slate-600">Tầng bài toán:</span>
                    <select
                      value={rule.forcedTier}
                      onChange={(e) =>
                        onUpdateRule(group.level, {
                          forcedTier: e.target.value as 'auto' | ZpdZone,
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white text-[11px] font-medium text-[#0F2D52]"
                    >
                      {TIER_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block space-y-1 text-[11px]">
                    <span className="font-semibold text-slate-600">Trợ lực tối thiểu (TL):</span>
                    <select
                      value={rule.minScaffoldLevel}
                      onChange={(e) =>
                        onUpdateRule(group.level, {
                          minScaffoldLevel: Number(e.target.value) as 0 | 1 | 2 | 3,
                        })
                      }
                      className="w-full h-8 px-2 rounded-lg border border-slate-300 bg-white text-[11px] font-mono font-semibold text-[#0F2D52]"
                    >
                      <option value={0}>TL0 (Tự chủ hoàn toàn)</option>
                      <option value={1}>TL1 (Chạm điểm tắc)</option>
                      <option value={2}>TL2 (Gợi mở từng bước)</option>
                      <option value={3}>TL3 (Dẫn hướng trực quan)</option>
                    </select>
                  </label>
                </div>

                {/* Sync Mode & Whiteboard Draw Permission */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
                  <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-[#F8FAFC]">
                    <button
                      type="button"
                      onClick={() => onUpdateRule(group.level, { syncMode: 'follow-teacher' })}
                      className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        rule.syncMode === 'follow-teacher'
                          ? 'bg-[#0F2D52] text-white'
                          : 'text-slate-600 hover:text-[#0F2D52]'
                      }`}
                    >
                      Đồng bộ GV
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateRule(group.level, { syncMode: 'independent' })}
                      className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        rule.syncMode === 'independent'
                          ? 'bg-emerald-700 text-white'
                          : 'text-slate-600 hover:text-[#0F2D52]'
                      }`}
                    >
                      Độc lập
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateRule(group.level, { allowStudentDraw: !rule.allowStudentDraw })
                    }
                    className={`h-7 px-2.5 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                      rule.allowStudentDraw
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-slate-300 bg-slate-100 text-slate-600'
                    }`}
                  >
                    {rule.allowStudentDraw ? (
                      <>
                        <PenTool className="w-3 h-3" aria-hidden="true" />
                        <span>HS được vẽ bảng</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>Chỉ xem nét GV</span>
                      </>
                    )}
                  </button>
                </div>

                {/* Live Broadcast Instruction Note */}
                <div className="space-y-1 pt-1">
                  <span className="text-[11px] font-semibold text-slate-600">
                    Chỉ dẫn phát tới nhóm {groupStudents.length} HS:
                  </span>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={draftNote}
                      onChange={(e) =>
                        setNoteDrafts((prev) => ({ ...prev, [group.level]: e.target.value }))
                      }
                      className="flex-1 h-8 px-2.5 rounded-lg border border-slate-300 bg-white text-[11px] text-[#0F2D52]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateRule(group.level, { broadcastNote: draftNote.trim() })
                      }
                      title="Phát chỉ dẫn tức thì tới nhóm ZPD này"
                      className="h-8 px-2.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      <Send className="w-3 h-3" aria-hidden="true" />
                      <span>Phát</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
