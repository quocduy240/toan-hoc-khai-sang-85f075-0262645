import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Check,
  Edit3,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Ungroup,
  Volume2,
  X,
} from 'lucide-react';
import type { ZpdBoardConfig, ZpdClassroomStudent } from '../data/zpdClassroomData';
import type {
  AiClusterSuggestion,
  BaseBoardId,
  BoardCluster,
  BoardMetaOverride,
  SavedClusterPreset,
} from '../types/zpdWhiteboard';
import {
  BASE_BOARD_IDS,
  BOARD_SHORT_CODES,
  CLUSTER_TONE_STYLES,
  clustersToGroups,
  getGroupsSignature,
  getPartitionSignature,
} from '../utils/boardClusterUtils';

interface BoardClusterControlBarProps {
  boards: ZpdBoardConfig[];
  clusters: BoardCluster[];
  students: ZpdClassroomStudent[];
  selectedBoardIds: BaseBoardId[];
  savedPresets: SavedClusterPreset[];
  boardMetaOverrides: Record<string, BoardMetaOverride>;
  undoCount: number;
  aiSuggestion: AiClusterSuggestion | null;
  aiLoading: boolean;
  onToggleSelectBoard: (boardId: BaseBoardId) => void;
  onClearSelection: () => void;
  onMergeSelected: () => void;
  onApplyGroups: (groups: BaseBoardId[][], label?: string) => void;
  onResetFourBoards: () => void;
  onUndo: () => void;
  onSavePreset: (name: string, description?: string) => void;
  onDeletePreset: (presetId: string) => void;
  onSaveBoardMetaOverrides: (overrides: Record<string, BoardMetaOverride>) => void;
  onRequestAiSuggestion: () => void;
  onDismissAiSuggestion: () => void;
  activeAudioTarget?: string;
}

const QUICK_PRESETS: Array<{ id: string; label: string; groups: BaseBoardId[][] }> = [
  {
    id: '4-sep',
    label: '4 Rời',
    groups: [['board-1'], ['board-2'], ['board-3'], ['board-4']],
  },
  {
    id: '2-2',
    label: '2 + 2',
    groups: [
      ['board-1', 'board-2'],
      ['board-3', 'board-4'],
    ],
  },
  {
    id: '3-1',
    label: '3 + 1',
    groups: [['board-1', 'board-2', 'board-3'], ['board-4']],
  },
  {
    id: '4-1',
    label: '4 → 1',
    groups: [['board-1', 'board-2', 'board-3', 'board-4']],
  },
];

function formatGroupsShort(groups: BaseBoardId[][]): string {
  return groups
    .map((grp) => grp.map((id) => BOARD_SHORT_CODES[id]).join('+'))
    .join('  |  ');
}

export const BoardClusterControlBar: React.FC<BoardClusterControlBarProps> = ({
  boards,
  clusters,
  students,
  selectedBoardIds,
  savedPresets,
  boardMetaOverrides,
  undoCount,
  aiSuggestion,
  aiLoading,
  onToggleSelectBoard,
  onClearSelection,
  onMergeSelected,
  onApplyGroups,
  onResetFourBoards,
  onUndo,
  onSavePreset,
  onDeletePreset,
  onSaveBoardMetaOverrides,
  onRequestAiSuggestion,
  onDismissAiSuggestion,
  activeAudioTarget,
}) => {
  const [openDrawer, setOpenDrawer] = useState<'none' | 'presets' | 'labels'>('none');
  const [presetNameInput, setPresetNameInput] = useState('');
  const [presetDescInput, setPresetDescInput] = useState('');
  const [draftOverrides, setDraftOverrides] = useState<Record<string, BoardMetaOverride>>({});

  const currentSig = useMemo(() => getPartitionSignature(clusters), [clusters]);
  const hasMergedCluster = useMemo(
    () => clusters.some((c) => c.boardIds.length >= 2),
    [clusters]
  );

  const clusterByBoardId = useMemo(() => {
    const map = new Map<BaseBoardId, BoardCluster>();
    for (const c of clusters) {
      for (const bid of c.boardIds) {
        map.set(bid, c);
      }
    }
    return map;
  }, [clusters]);

  const openLabelsDrawer = () => {
    if (openDrawer === 'labels') {
      setOpenDrawer('none');
      return;
    }
    const seed: Record<string, BoardMetaOverride> = {};
    for (const b of boards) {
      seed[b.id] = {
        gradeLabel: boardMetaOverrides[b.id]?.gradeLabel ?? b.gradeLabel,
        topicVi: boardMetaOverrides[b.id]?.topicVi ?? b.topicVi,
      };
    }
    setDraftOverrides(seed);
    setOpenDrawer('labels');
  };

  const handleSaveNewPreset = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = presetNameInput.trim();
    if (!cleaned) return;
    onSavePreset(cleaned, presetDescInput.trim() || undefined);
    setPresetNameInput('');
    setPresetDescInput('');
  };

  const handleCommitBoardLabels = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveBoardMetaOverrides(draftOverrides);
    setOpenDrawer('none');
  };

  return (
    <section
      aria-label="Thanh điều phối gom tách cụm bảng"
      className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 space-y-3"
    >
      {/* Row 1: 1-Click Quick Partitions + Undo + Saved Presets + Rename Boards + AI Suggest */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F2D52] pr-1">
            <Layers className="w-4 h-4 text-[#C8102E] shrink-0" aria-hidden="true" />
            <span>Gom / Tách Cụm Bảng</span>
            <span className="font-mono text-[11px] font-semibold text-slate-500 tabular-nums">
              ({clusters.length} cụm)
            </span>
          </div>

          {/* 1-Touch Preset Segmented Strip */}
          <div
            role="group"
            aria-label="Mẫu chia bảng nhanh 1 chạm"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-[#F8FAFC] p-0.5"
          >
            {QUICK_PRESETS.map((preset) => {
              const isActive = currentSig === getGroupsSignature(preset.groups);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyGroups(preset.groups, preset.label)}
                  className={`min-h-[34px] px-2.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#0F2D52] text-white'
                      : 'text-slate-700 hover:bg-white hover:text-[#0F2D52]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Action Controls */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            disabled={undoCount === 0}
            onClick={onUndo}
            title="Hoàn tác bước gom/tách gần nhất"
            className="min-h-[36px] px-2.5 rounded-lg border border-slate-200 bg-white hover:border-[#0F2D52] disabled:opacity-40 text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Hoàn tác</span>
            {undoCount > 0 && (
              <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                ({undoCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setOpenDrawer((prev) => (prev === 'presets' ? 'none' : 'presets'))}
            className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              openDrawer === 'presets'
                ? 'border-[#0F2D52] bg-[#0F2D52] text-white'
                : 'border-slate-200 bg-white hover:border-[#0F2D52] text-[#0F2D52]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sơ đồ mẫu ({savedPresets.length})</span>
          </button>

          <button
            type="button"
            onClick={openLabelsDrawer}
            className={`min-h-[36px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              openDrawer === 'labels'
                ? 'border-[#0F2D52] bg-[#0F2D52] text-white'
                : 'border-slate-200 bg-white hover:border-[#0F2D52] text-[#0F2D52]'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Đổi lớp 4 bảng</span>
          </button>

          <button
            type="button"
            disabled={aiLoading}
            onClick={onRequestAiSuggestion}
            className="min-h-[36px] px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            {aiLoading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
            )}
            <span>AI Gợi ý gom</span>
          </button>
        </div>
      </div>

      {/* Row 2: Direct Multi-Select ANY 2, 3, or 4 Boards (Including Non-Adjacent like B1+B3) */}
      <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold text-slate-500">
            Tích chọn bảng bất kỳ:
          </span>
          {BASE_BOARD_IDS.map((bid) => {
            const board = boards.find((b) => b.id === bid);
            const cluster = clusterByBoardId.get(bid);
            const tone = cluster ? CLUSTER_TONE_STYLES[cluster.colorTone] : CLUSTER_TONE_STYLES.navy;
            const isSelected = selectedBoardIds.includes(bid);
            const isInMergedCluster = Boolean(cluster && cluster.boardIds.length >= 2);
            const stuckCount = students.filter(
              (s) => s.boardId === bid && s.zpdState === 'stuck'
            ).length;

            const isAudioTargeted =
              activeAudioTarget === 'all' ||
              activeAudioTarget === bid.replace('board-', 'cluster-') ||
              activeAudioTarget === bid;

            return (
              <button
                key={bid}
                type="button"
                onClick={() => onToggleSelectBoard(bid)}
                aria-pressed={isSelected}
                className={`min-h-[38px] px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 transition-all cursor-pointer ${
                  isSelected
                    ? 'border-[#C8102E] bg-red-50 text-[#C8102E]'
                    : isAudioTargeted
                      ? 'border-[#0F2D52] bg-sky-50/70 text-[#0F2D52] ring-1 ring-[#0F2D52]/25'
                      : 'border-slate-200 bg-[#F8FAFC] opacity-75 hover:opacity-100 hover:border-[#0F2D52] text-[#0F2D52]'
                }`}
              >
                <span
                  className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                    isSelected
                      ? 'border-[#C8102E] bg-[#C8102E] text-white'
                      : 'border-slate-300 bg-white'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3" aria-hidden="true" />}
                </span>
                <span className="font-mono font-bold">{BOARD_SHORT_CODES[bid]}</span>
                <span className="text-[11px] font-medium text-slate-600 max-w-[96px] truncate">
                  {board?.gradeLabel || bid}
                </span>
                {isAudioTargeted && (
                  <Volume2
                    className="w-3.5 h-3.5 text-[#0F2D52] shrink-0"
                    aria-label="Đang nhận âm thanh giảng trực tiếp"
                  />
                )}
                {isInMergedCluster && (
                  <span
                    title={`Đang nằm trong ${cluster?.name}`}
                    className={`w-2 h-2 rounded-full shrink-0 ${tone.dot}`}
                  />
                )}
                {stuckCount > 0 && (
                  <span
                    title={`${stuckCount} học sinh cần hỗ trợ Trạm Khởi động`}
                    className="font-mono text-[10px] font-bold text-[#C8102E] tabular-nums"
                  >
                    !{stuckCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {selectedBoardIds.length >= 2 ? (
            <>
              <button
                type="button"
                onClick={onMergeSelected}
                className="min-h-[38px] px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  Gom {selectedBoardIds.length} bảng (
                  {selectedBoardIds.map((id) => BOARD_SHORT_CODES[id]).join('+')})
                </span>
              </button>
              <button
                type="button"
                onClick={onClearSelection}
                className="min-h-[38px] px-2.5 rounded-lg border border-slate-200 hover:border-slate-400 text-xs font-semibold text-slate-600 cursor-pointer"
              >
                Bỏ chọn
              </button>
            </>
          ) : selectedBoardIds.length === 1 ? (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span>Chọn thêm 1–3 bảng nữa để gom thành 1 cụm chung</span>
              <button
                type="button"
                onClick={onClearSelection}
                className="text-[#0F2D52] font-semibold underline cursor-pointer"
              >
                Bỏ chọn
              </button>
            </div>
          ) : hasMergedCluster ? (
            <button
              type="button"
              onClick={onResetFourBoards}
              className="min-h-[36px] px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Ungroup className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tách toàn bộ về 4 bảng</span>
            </button>
          ) : (
            <span className="text-[11px] text-slate-500">
              Mẹo: Tích chọn bất kỳ 2–4 bảng (ví dụ B1 + B3) để dạy chung 1 bảng vẽ, giữ riêng tab đề từng lớp.
            </span>
          )}
        </div>
      </div>

      {/* Inline AI Smart Grouping Suggestion Strip */}
      {aiSuggestion && (
        <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#0F2D52]/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-[#0F2D52]">
                <Sparkles className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                <span>{aiSuggestion.title}</span>
              </span>
              <span className="font-mono text-[11px] font-bold text-[#C8102E] bg-red-50 border border-red-200 px-2 py-0.5 rounded">
                {formatGroupsShort(aiSuggestion.groups)}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">{aiSuggestion.rationale}</p>
            <p className="text-[11px] text-slate-500">
              Trọng tâm giảng chung: <strong className="text-[#0F2D52]">{aiSuggestion.focusTopic}</strong>
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                onApplyGroups(aiSuggestion.groups, aiSuggestion.title);
                onDismissAiSuggestion();
              }}
              className="min-h-[38px] px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
            >
              Áp dụng gợi ý
            </button>
            <button
              type="button"
              onClick={onDismissAiSuggestion}
              aria-label="Đóng gợi ý AI"
              className="min-h-[38px] w-9 rounded-lg border border-slate-200 hover:border-slate-400 text-slate-500 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Inline Saved Presets Drawer */}
      {openDrawer === 'presets' && (
        <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-[#0F2D52]">
                Thư viện Sơ đồ Gom Bảng (1 chạm gọi lại trong giờ dạy)
              </h4>
              <p className="text-[11px] text-slate-500">
                Sơ đồ hiện tại:{' '}
                <span className="font-mono font-bold text-[#0F2D52]">
                  {formatGroupsShort(clustersToGroups(clusters))}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpenDrawer('none')}
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-200 cursor-pointer"
              aria-label="Đóng thư viện sơ đồ"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <form onSubmit={handleSaveNewPreset} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
            <input
              type="text"
              value={presetNameInput}
              onChange={(e) => setPresetNameInput(e.target.value)}
              placeholder="Đặt tên sơ đồ hiện tại (vd: Cặp B1+B3 ôn Hàm số)..."
              maxLength={60}
              className="sm:col-span-5 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
            />
            <input
              type="text"
              value={presetDescInput}
              onChange={(e) => setPresetDescInput(e.target.value)}
              placeholder="Ghi chú nhanh (tuỳ chọn)..."
              maxLength={120}
              className="sm:col-span-4 h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
            />
            <button
              type="submit"
              disabled={!presetNameInput.trim()}
              className="sm:col-span-3 h-9 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-40 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Lưu sơ đồ hiện tại</span>
            </button>
          </form>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2">
            {savedPresets.map((preset) => {
              const isActive = currentSig === getGroupsSignature(preset.groups);
              const isBuiltIn = preset.id.startsWith('preset-');
              return (
                <div
                  key={preset.id}
                  className={`p-2.5 rounded-lg border bg-white flex flex-col justify-between gap-2 ${
                    isActive ? 'border-[#0F2D52]' : 'border-slate-200'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <p className="text-xs font-bold text-[#0F2D52] truncate">{preset.name}</p>
                      {!isBuiltIn && (
                        <button
                          type="button"
                          onClick={() => onDeletePreset(preset.id)}
                          title="Xoá sơ đồ đã lưu"
                          className="p-1 text-slate-400 hover:text-[#C8102E] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                    <p className="font-mono text-[11px] font-semibold text-[#C8102E]">
                      {formatGroupsShort(preset.groups)}
                    </p>
                    {preset.description && (
                      <p className="text-[11px] text-slate-500 line-clamp-2">
                        {preset.description}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onApplyGroups(preset.groups, preset.name);
                      setOpenDrawer('none');
                    }}
                    className={`h-8 px-2.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                      isActive
                        ? 'bg-[#0F2D52] text-white'
                        : 'bg-slate-100 hover:bg-[#0F2D52] text-[#0F2D52] hover:text-white'
                    }`}
                  >
                    {isActive ? 'Đang áp dụng' : 'Áp dụng sơ đồ này'}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Inline Board Grade / Class Customizer Drawer */}
      {openDrawer === 'labels' && (
        <form
          onSubmit={handleCommitBoardLabels}
          className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-[#0F2D52]">
                Tuỳ chỉnh Khối lớp & Chủ đề cho 4 Bảng (đồng bộ tức thì tới Học sinh)
              </h4>
              <p className="text-[11px] text-slate-500">
                Thầy có thể gắn bất kỳ lớp nào (vd: Lớp 6A, Lớp 7B, Ôn thi vào 10, Lớp 12) vào 4 bảng.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpenDrawer('none')}
              className="p-1.5 rounded-md text-slate-500 hover:bg-slate-200 cursor-pointer"
              aria-label="Đóng bảng tuỳ chỉnh lớp"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {BASE_BOARD_IDS.map((bid) => {
              const current = draftOverrides[bid] || {};
              return (
                <div
                  key={bid}
                  className="p-2.5 rounded-lg border border-slate-200 bg-white space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#C8102E]">
                      {BOARD_SHORT_CODES[bid]}
                    </span>
                    <input
                      type="text"
                      value={current.gradeLabel || ''}
                      onChange={(e) =>
                        setDraftOverrides((prev) => ({
                          ...prev,
                          [bid]: { ...prev[bid], gradeLabel: e.target.value },
                        }))
                      }
                      placeholder="Tên khối/lớp (vd: Lớp 7A)"
                      maxLength={36}
                      className="flex-1 h-8 px-2.5 rounded border border-slate-300 text-xs font-semibold text-[#0F2D52]"
                    />
                  </div>
                  <input
                    type="text"
                    value={current.topicVi || ''}
                    onChange={(e) =>
                      setDraftOverrides((prev) => ({
                        ...prev,
                        [bid]: { ...prev[bid], topicVi: e.target.value },
                      }))
                    }
                    placeholder="Chủ đề bài giảng..."
                    maxLength={96}
                    className="w-full h-8 px-2.5 rounded border border-slate-200 text-xs text-slate-700"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                onSaveBoardMetaOverrides({});
                setOpenDrawer('none');
              }}
              className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-semibold text-slate-600 cursor-pointer"
            >
              Khôi phục mặc định
            </button>
            <button
              type="submit"
              className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold cursor-pointer"
            >
              Lưu nhãn 4 bảng
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
