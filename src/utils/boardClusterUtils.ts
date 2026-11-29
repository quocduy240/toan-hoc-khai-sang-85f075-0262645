import type { ZpdBoardConfig, ZpdClassroomStudent } from '../data/zpdClassroomData';
import type {
  AiClusterSuggestion,
  BaseBoardId,
  BoardCluster,
  BoardClusterColorTone,
  BoardClusterId,
  BoardMetaOverride,
  MediaQuestionItem,
  SavedClusterPreset,
} from '../types/zpdWhiteboard';

export const BASE_BOARD_IDS: BaseBoardId[] = ['board-1', 'board-2', 'board-3', 'board-4'];
export const CLUSTER_IDS: BoardClusterId[] = ['cluster-1', 'cluster-2', 'cluster-3', 'cluster-4'];
export const CLUSTER_TONES: BoardClusterColorTone[] = ['navy', 'crimson', 'emerald', 'amber'];

const BASE_BOARD_SET = new Set<string>(BASE_BOARD_IDS);

export const BOARD_SHORT_CODES: Record<BaseBoardId, string> = {
  'board-1': 'B1',
  'board-2': 'B2',
  'board-3': 'B3',
  'board-4': 'B4',
};

export const CLUSTER_TONE_STYLES: Record<
  BoardClusterColorTone,
  {
    headerBg: string;
    border: string;
    badgeBg: string;
    badgeText: string;
    dot: string;
  }
> = {
  navy: {
    headerBg: 'bg-[#0F2D52] text-white',
    border: 'border-[#0F2D52]',
    badgeBg: 'bg-[#0F2D52]/10',
    badgeText: 'text-[#0F2D52]',
    dot: 'bg-[#0F2D52]',
  },
  crimson: {
    headerBg: 'bg-[#C8102E] text-white',
    border: 'border-[#C8102E]',
    badgeBg: 'bg-red-50',
    badgeText: 'text-[#C8102E]',
    dot: 'bg-[#C8102E]',
  },
  emerald: {
    headerBg: 'bg-emerald-800 text-white',
    border: 'border-emerald-700',
    badgeBg: 'bg-emerald-50',
    badgeText: 'text-emerald-800',
    dot: 'bg-emerald-700',
  },
  amber: {
    headerBg: 'bg-amber-800 text-white',
    border: 'border-amber-700',
    badgeBg: 'bg-amber-50',
    badgeText: 'text-amber-900',
    dot: 'bg-amber-700',
  },
};

export const DEFAULT_SAVED_CLUSTER_PRESETS: SavedClusterPreset[] = [
  {
    id: 'preset-4-separate',
    name: '4 Bảng rời (1+1+1+1)',
    description: 'Mỗi khối lớp chạy độc lập trên bảng riêng',
    groups: [['board-1'], ['board-2'], ['board-3'], ['board-4']],
    createdAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'preset-2-plus-2',
    name: 'Song song 2 + 2 (B1+B2 | B3+B4)',
    description: 'Gom THCS nền tảng & THCS–THPT nâng cao thành 2 cụm lớn',
    groups: [
      ['board-1', 'board-2'],
      ['board-3', 'board-4'],
    ],
    createdAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'preset-3-plus-1',
    name: 'Cụm 3 + 1 (B1+B2+B3 | B4)',
    description: 'Giảng chung mạch Hàm số – Parabol cho 3 bảng, giữ riêng B4',
    groups: [['board-1', 'board-2', 'board-3'], ['board-4']],
    createdAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'preset-cross-pair',
    name: 'Cặp chéo (B1+B3 | B2+B4)',
    description: 'Ghép chéo 2 cặp bảng không kề nhau cùng mạch tư duy',
    groups: [
      ['board-1', 'board-3'],
      ['board-2', 'board-4'],
    ],
    createdAt: '2026-11-28T00:00:00.000Z',
  },
  {
    id: 'preset-all-4-merged',
    name: 'Hợp nhất 4 → 1 Toàn lớp',
    description: '1 bảng vẽ & đồ thị chung toàn phòng, giữ đủ 4 tab đề từng lớp',
    groups: [['board-1', 'board-2', 'board-3', 'board-4']],
    createdAt: '2026-11-28T00:00:00.000Z',
  },
];

export function isBaseBoardId(value: unknown): value is BaseBoardId {
  return typeof value === 'string' && BASE_BOARD_SET.has(value);
}

export function getEffectiveBoards(
  baseBoards: ZpdBoardConfig[],
  overrides?: Record<string, BoardMetaOverride>
): ZpdBoardConfig[] {
  if (!overrides) return baseBoards;
  return baseBoards.map((board) => {
    const ov = overrides[board.id];
    if (!ov) return board;
    return {
      ...board,
      gradeLabel: ov.gradeLabel?.trim() ? ov.gradeLabel.trim() : board.gradeLabel,
      topicVi: ov.topicVi?.trim() ? ov.topicVi.trim() : board.topicVi,
    };
  });
}

export function buildAutoClusterName(
  boardIds: BaseBoardId[],
  boards?: ZpdBoardConfig[]
): string {
  if (boardIds.length === 1) {
    const b = boards?.find((item) => item.id === boardIds[0]);
    return b ? `${b.boardNumber} · ${b.gradeLabel}` : BOARD_SHORT_CODES[boardIds[0]];
  }
  const codes = boardIds.map((id) => BOARD_SHORT_CODES[id]).join(' + ');
  const grades = boardIds
    .map((id) => boards?.find((item) => item.id === id)?.gradeLabel)
    .filter((g): g is string => Boolean(g));
  if (grades.length > 0 && grades.length <= 2) {
    return `Cụm ${codes} (${grades.join(' & ')})`;
  }
  return `Cụm ${codes} (${boardIds.length} bảng)`;
}

export function createDefaultFourClusters(boards?: ZpdBoardConfig[]): BoardCluster[] {
  return BASE_BOARD_IDS.map((boardId, idx) => ({
    id: CLUSTER_IDS[idx],
    name: buildAutoClusterName([boardId], boards),
    boardIds: [boardId],
    activeProblemBoardId: boardId,
    colorTone: CLUSTER_TONES[idx],
  }));
}

/**
 * Guarantees partition invariant: every base board (board-1..board-4) appears in EXACTLY ONE cluster.
 */
export function sanitizeBoardClusters(
  rawClusters: unknown,
  boards?: ZpdBoardConfig[]
): BoardCluster[] {
  if (!Array.isArray(rawClusters) || rawClusters.length === 0) {
    return createDefaultFourClusters(boards);
  }

  const seenBoards = new Set<BaseBoardId>();
  const usedClusterIds = new Set<BoardClusterId>();
  const cleaned: BoardCluster[] = [];

  for (const item of rawClusters) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<BoardCluster>;
    const rawBoardIds = Array.isArray(candidate.boardIds) ? candidate.boardIds : [];
    const validBoards: BaseBoardId[] = [];
    for (const bid of rawBoardIds) {
      if (isBaseBoardId(bid) && !seenBoards.has(bid)) {
        seenBoards.add(bid);
        validBoards.push(bid);
      }
    }
    if (validBoards.length === 0) continue;

    // Sort boardIds canonically by board-1..board-4 order so cluster badges stay predictable
    validBoards.sort((a, b) => BASE_BOARD_IDS.indexOf(a) - BASE_BOARD_IDS.indexOf(b));

    let chosenId: BoardClusterId =
      typeof candidate.id === 'string' &&
      CLUSTER_IDS.includes(candidate.id as BoardClusterId) &&
      !usedClusterIds.has(candidate.id as BoardClusterId)
        ? (candidate.id as BoardClusterId)
        : CLUSTER_IDS.find((cid) => !usedClusterIds.has(cid)) || CLUSTER_IDS[cleaned.length % 4];
    usedClusterIds.add(chosenId);

    const activeProblemBoardId: BaseBoardId =
      isBaseBoardId(candidate.activeProblemBoardId) &&
      validBoards.includes(candidate.activeProblemBoardId)
        ? candidate.activeProblemBoardId
        : validBoards[0];

    const colorTone: BoardClusterColorTone =
      candidate.colorTone && CLUSTER_TONES.includes(candidate.colorTone)
        ? candidate.colorTone
        : CLUSTER_TONES[cleaned.length % CLUSTER_TONES.length];

    const name =
      typeof candidate.name === 'string' && candidate.name.trim().length > 0
        ? candidate.name.trim().slice(0, 72)
        : buildAutoClusterName(validBoards, boards);

    cleaned.push({
      id: chosenId,
      name,
      boardIds: validBoards,
      activeProblemBoardId,
      colorTone,
    });
  }

  // Append any missing base boards as standalone clusters
  for (const bid of BASE_BOARD_IDS) {
    if (!seenBoards.has(bid)) {
      const nextId =
        CLUSTER_IDS.find((cid) => !usedClusterIds.has(cid)) || CLUSTER_IDS[cleaned.length % 4];
      usedClusterIds.add(nextId);
      cleaned.push({
        id: nextId,
        name: buildAutoClusterName([bid], boards),
        boardIds: [bid],
        activeProblemBoardId: bid,
        colorTone: CLUSTER_TONES[cleaned.length % CLUSTER_TONES.length],
      });
    }
  }

  // Sort clusters by their lowest board index so the grid stays spatially stable
  cleaned.sort(
    (a, b) => BASE_BOARD_IDS.indexOf(a.boardIds[0]) - BASE_BOARD_IDS.indexOf(b.boardIds[0])
  );

  return cleaned;
}

export function getClusterWhiteboardId(cluster: BoardCluster): string {
  // Single-board cluster uses its original untouched board-x whiteboard.
  // Merged cluster (>=2 boards) uses its dedicated cluster-x shared whiteboard!
  return cluster.boardIds.length === 1 ? cluster.boardIds[0] : cluster.id;
}

export function getPartitionSignature(clusters: BoardCluster[]): string {
  return clusters
    .map((c) => [...c.boardIds].sort().join('+'))
    .sort()
    .join('|');
}

export function getGroupsSignature(groups: BaseBoardId[][]): string {
  return groups
    .filter((g) => g.length > 0)
    .map((g) => [...g].sort().join('+'))
    .sort()
    .join('|');
}

export function clustersToGroups(clusters: BoardCluster[]): BaseBoardId[][] {
  return clusters.map((c) => [...c.boardIds]);
}

export function applyGroupsToClusters(
  groups: BaseBoardId[][],
  boards?: ZpdBoardConfig[]
): BoardCluster[] {
  const raw: Partial<BoardCluster>[] = groups.map((group, idx) => {
    const sorted = [...group].filter(isBaseBoardId).sort(
      (a, b) => BASE_BOARD_IDS.indexOf(a) - BASE_BOARD_IDS.indexOf(b)
    );
    return {
      id: CLUSTER_IDS[idx % CLUSTER_IDS.length],
      name: buildAutoClusterName(sorted, boards),
      boardIds: sorted,
      activeProblemBoardId: sorted[0],
      colorTone: CLUSTER_TONES[idx % CLUSTER_TONES.length],
    };
  });
  return sanitizeBoardClusters(raw, boards);
}

/**
 * Merges ANY arbitrary selection of 2, 3, or 4 boards (adjacent or non-adjacent) into one cluster
 * while preserving the remaining boards in their existing clusters.
 */
export function mergeSelectedBoardsInClusters(
  currentClusters: BoardCluster[],
  selectedBoardIds: BaseBoardId[],
  boards?: ZpdBoardConfig[]
): BoardCluster[] {
  const uniqueSelected = Array.from(new Set(selectedBoardIds.filter(isBaseBoardId))).sort(
    (a, b) => BASE_BOARD_IDS.indexOf(a) - BASE_BOARD_IDS.indexOf(b)
  );
  if (uniqueSelected.length < 2) return currentClusters;

  const selectedSet = new Set<BaseBoardId>(uniqueSelected);
  const nextRaw: Partial<BoardCluster>[] = [];

  for (const cluster of currentClusters) {
    const remaining = cluster.boardIds.filter((bid) => !selectedSet.has(bid));
    if (remaining.length > 0) {
      nextRaw.push({
        id: cluster.id,
        name:
          remaining.length === cluster.boardIds.length
            ? cluster.name
            : buildAutoClusterName(remaining, boards),
        boardIds: remaining,
        activeProblemBoardId: remaining.includes(cluster.activeProblemBoardId)
          ? cluster.activeProblemBoardId
          : remaining[0],
        colorTone: cluster.colorTone,
      });
    }
  }

  // Pick a clean cluster ID for the newly merged cluster
  const usedIds = new Set(nextRaw.map((c) => c.id));
  const mergedClusterId = CLUSTER_IDS.find((cid) => !usedIds.has(cid)) || 'cluster-1';

  nextRaw.push({
    id: mergedClusterId,
    name: buildAutoClusterName(uniqueSelected, boards),
    boardIds: uniqueSelected,
    activeProblemBoardId: uniqueSelected[0],
    colorTone:
      uniqueSelected.length === 4
        ? 'crimson'
        : CLUSTER_TONES[nextRaw.length % CLUSTER_TONES.length],
  });

  return sanitizeBoardClusters(nextRaw, boards);
}

/**
 * Splits a single board out of a multi-board cluster into its own standalone board,
 * keeping the remaining members of that cluster together.
 */
export function splitSingleBoardFromCluster(
  currentClusters: BoardCluster[],
  boardIdToSplit: BaseBoardId,
  boards?: ZpdBoardConfig[]
): BoardCluster[] {
  const targetCluster = currentClusters.find((c) => c.boardIds.includes(boardIdToSplit));
  if (!targetCluster || targetCluster.boardIds.length <= 1) return currentClusters;

  const nextRaw: Partial<BoardCluster>[] = [];
  for (const cluster of currentClusters) {
    if (cluster.id !== targetCluster.id) {
      nextRaw.push(cluster);
      continue;
    }
    const remaining = cluster.boardIds.filter((bid) => bid !== boardIdToSplit);
    nextRaw.push({
      id: cluster.id,
      name: buildAutoClusterName(remaining, boards),
      boardIds: remaining,
      activeProblemBoardId: remaining.includes(cluster.activeProblemBoardId)
        ? cluster.activeProblemBoardId
        : remaining[0],
      colorTone: cluster.colorTone,
    });
    nextRaw.push({
      name: buildAutoClusterName([boardIdToSplit], boards),
      boardIds: [boardIdToSplit],
      activeProblemBoardId: boardIdToSplit,
    });
  }

  return sanitizeBoardClusters(nextRaw, boards);
}

/**
 * Splits ALL boards in a specific cluster back into standalone boards.
 */
export function splitEntireCluster(
  currentClusters: BoardCluster[],
  clusterId: BoardClusterId,
  boards?: ZpdBoardConfig[]
): BoardCluster[] {
  const target = currentClusters.find((c) => c.id === clusterId);
  if (!target || target.boardIds.length <= 1) return currentClusters;

  const nextRaw: Partial<BoardCluster>[] = [];
  for (const cluster of currentClusters) {
    if (cluster.id !== clusterId) {
      nextRaw.push(cluster);
    } else {
      for (const bid of cluster.boardIds) {
        nextRaw.push({
          name: buildAutoClusterName([bid], boards),
          boardIds: [bid],
          activeProblemBoardId: bid,
        });
      }
    }
  }
  return sanitizeBoardClusters(nextRaw, boards);
}

/**
 * Deterministic ZPD bottleneck detector for instant AI fallback or offline mode.
 */
export function computeLocalZpdClusterSuggestion(
  boards: ZpdBoardConfig[],
  students: ZpdClassroomStudent[],
  questions: MediaQuestionItem[]
): AiClusterSuggestion {
  const stuckBoards = BASE_BOARD_IDS.filter((bid) =>
    students.some((s) => s.boardId === bid && s.zpdState === 'stuck')
  );
  const pendingQuestionBoards = BASE_BOARD_IDS.filter((bid) =>
    questions.some((q) => q.boardId === bid && q.status !== 'resolved')
  );

  const hotspotSet = new Set<BaseBoardId>([...stuckBoards, ...pendingQuestionBoards]);
  const hotspots = BASE_BOARD_IDS.filter((bid) => hotspotSet.has(bid));

  let groups: BaseBoardId[][];
  let title: string;
  let rationale: string;
  let focusTopic: string;

  if (hotspots.length >= 2 && hotspots.length < 4) {
    const others = BASE_BOARD_IDS.filter((bid) => !hotspotSet.has(bid));
    groups = [hotspots, ...others.map((b) => [b])];
    const codes = hotspots.map((b) => BOARD_SHORT_CODES[b]).join(' + ');
    const grades = hotspots
      .map((b) => boards.find((item) => item.id === b)?.gradeLabel || b)
      .join(' & ');
    title = `Gom nhanh ${codes} để gỡ điểm nghẽn chung`;
    rationale = `Phát hiện học sinh bế tắc / câu hỏi chờ giải tập trung ở ${grades}. Gom thành 1 bảng vẽ chung giúp thầy giảng 1 lần bản chất tỉ số biến thiên (Δy/Δx) trong khi mỗi khối vẫn giữ tab đề riêng.`;
    focusTopic = 'Bản chất hệ số góc & tỉ số biến thiên Δy/Δx';
  } else if (hotspots.length === 4) {
    groups = [['board-1', 'board-2', 'board-3', 'board-4']];
    title = 'Gom toàn lớp 4 → 1 giảng mạch Cầu nối Xuyên cấp';
    rationale =
      'Cả 4 bảng đều có học sinh đang cần hỗ trợ ZPD. Gom 4 bảng về 1 sân khấu giảng chung 5 phút rồi tách lại bằng 1 chạm Hoàn tác.';
    focusTopic = 'Mạch xuyên cấp Tỉ lệ thuận → Hàm số → Parabol → Tiếp tuyến';
  } else {
    groups = [
      ['board-1', 'board-2'],
      ['board-3', 'board-4'],
    ];
    title = 'Gom song song 2 + 2 (Nền tảng & Nâng cao)';
    rationale =
      'Lớp đang vận hành ổn định. Gom cặp B1+B2 (Lớp 5–6 & Lớp 8) và cặp B3+B4 (Lớp 9 & Lớp 11) giúp phóng rộng gấp đôi diện tích bảng vẽ CAD & đồ thị Mafs cho thầy giảng trực quan hơn.';
    focusTopic = 'Liên kết đường thẳng y=ax+b và đường cong tiếp tuyến';
  }

  return {
    id: `sug-${Date.now()}`,
    title,
    rationale,
    focusTopic,
    groups,
    modelUsed: 'zpd-heuristic-fallback',
    generatedAt: new Date().toISOString(),
  };
}
