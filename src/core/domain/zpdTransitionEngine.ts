/**
 * Pure Domain Engine: ZPD State Transition & Live Radar Classifier
 * 100% Pure Web-Standard TypeScript (0 LLM SDK imports, 0 Node built-ins, < 5ms).
 *
 * Runs identically on Cloudflare Durable Objects (source of truth) and Frontend preview.
 */

export type RadarStatus = 'RED' | 'GREEN' | 'BLUE' | 'OFFLINE';
export type ScaffoldLevel = 0 | 1 | 2 | 3; // 0: Tự chủ | 1: Chạm điểm tắc | 2: Gợi mở | 3: Dẫn hướng
export type TwinStatus = 'NONE' | 'PENDING' | 'PASSED';
export type SelfFeel = 'EASY' | 'JUST_RIGHT' | 'OVERLOADED' | null;
export type SkillMasteryState = 'LOCKED' | 'ASSISTED_YELLOW' | 'MASTERED_BLUE';

export interface ZpdThresholds {
  idleWarningSec: number;         // Mặc định 120s (hoặc clamp 60..180 theo 0.6 * targetStepDurationSec)
  maxConsecutiveErrors: number;   // Mặc định 3
  hintGamingWindowSec: number;    // Mặc định 15s giữa 2 lần bấm mở trợ lực không kèm chỉnh sửa nháp
  initialScaffoldLockSec: number; // Mặc định 20s khóa nút Trợ lực 1 đầu mỗi bài
  gracePeriodSec: number;         // Mặc định 60s ân hạn sau khi GV bấm "Đã hỗ trợ"
  offlineTimeoutSec: number;      // Mặc định 20s mất kết nối / 30s rời tab
}

export const DEFAULT_ZPD_THRESHOLDS: ZpdThresholds = {
  idleWarningSec: 120,
  maxConsecutiveErrors: 3,
  hintGamingWindowSec: 15,
  initialScaffoldLockSec: 20,
  gracePeriodSec: 60,
  offlineTimeoutSec: 20,
};

export interface StudentTelemetry {
  studentId: string;
  displayName: string;
  groupId: string;
  online: boolean;
  disconnectedSec: number;
  tabBlurredSec: number;

  currentProblemId: string;
  stepIndex: number;
  totalSteps: number;
  targetStepDurationSec: number;

  scaffoldLevel: ScaffoldLevel;
  hintsUsedInStep: number;
  lastHintAt: number | null;
  previousHintAt?: number | null;
  lastScratchpadEditAt: number | null;
  lastActiveAt: number;
  stepStartedAt: number;

  consecutiveErrors: number;
  selfFeel: SelfFeel;
  helpRequested: boolean;
  twinStatus: TwinStatus;
  completionRatioToTarget: number | null; // VD: 0.65 nghĩa là hoàn thành trong 65% thời gian chuẩn

  graceUntil: number | null;
  pairedPeerId: string | null;
  previousStatus?: RadarStatus | null;
  lastStepPassedAt?: number | null;
}

export type RadarReasonCode =
  | 'OFFLINE'
  | 'TAB_BLURRED'
  | 'HELP_REQUESTED'
  | 'OVERLOADED_SELF_REPORT'
  | 'STUCK_AT_TL3'
  | 'HINT_GAMING'
  | 'IDLE_TIMEOUT'
  | 'CONSECUTIVE_ERRORS'
  | 'GRACE_PERIOD'
  | 'FAST_MASTERY'
  | 'TWIN_PASSED'
  | 'TWIN_IN_PROGRESS'
  | 'ON_TRACK';

export interface RadarEvaluationResult {
  status: RadarStatus;
  recommendedZpdState: 'stuck' | 'in_zpd' | 'independent';
  reasonCode: RadarReasonCode;
  reasonLabelVi: string; // Nhãn ngắn 2-4 chữ hiển thị trên thẻ Radar GV
  priorityScore: number; // 0..100, chỉ > 0 khi status === 'RED'
  hintGamingFlag: boolean;
  scaffoldUnlockCountdownSec: number;
}

export interface StudentRadarSnapshotItem {
  studentId: string;
  displayName: string;
  groupId: string;
  stepIndex: number;
  totalSteps: number;
  scaffoldLevel: ScaffoldLevel;
  twinStatus: TwinStatus;
  consecutiveErrors: number;
  idleSec: number;
  graceUntil: number | null;
  pairedPeerId: string | null;
  selfFeel: SelfFeel;
  helpRequested: boolean;
  evaluation: RadarEvaluationResult;
}

export interface AntiStigmaStationInfo {
  stationNameVi: string;
  shortBadgeVi: string;
  encouragementVi: string;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, value));
}

/**
 * Ngưỡng đứng im thích ứng theo thời lượng chuẩn của bước:
 * clamp(0.6 * targetStepDurationSec, 60, 180)
 * Khi GV kéo thanh ngưỡng tắc trên Radar, ưu tiên lấy giá trị ngưỡng đã tinh chỉnh của GV nếu nó nhỏ hơn hoặc bằng,
 * hoặc lấy trực tiếp nếu targetStepDurationSec không hợp lệ.
 */
export function computeAdaptiveIdleThresholdSec(
  targetStepDurationSec: number,
  thresholds: ZpdThresholds = DEFAULT_ZPD_THRESHOLDS
): number {
  const teacherConfigured = clampNumber(thresholds.idleWarningSec, 60, 180);
  if (!Number.isFinite(targetStepDurationSec) || targetStepDurationSec <= 0) {
    return teacherConfigured;
  }
  const adaptive = clampNumber(Math.round(0.6 * targetStepDurationSec), 60, 180);
  // Khi giáo viên chủ động kéo thanh trượt lệch khỏi mặc định 120s, tôn trọng lựa chọn của giáo viên.
  if (teacherConfigured !== DEFAULT_ZPD_THRESHOLDS.idleWarningSec) {
    return teacherConfigured;
  }
  return adaptive;
}

/**
 * Phát hiện hành vi bấm liên tiếp mở Trợ lực (Hint Gaming) mà chưa thử nháp:
 * Mở >= 2 nấc trợ lực trong cùng bước với khoảng cách < hintGamingWindowSec giây
 * và không có chỉnh sửa nháp nào sau lần mở trợ lực gần nhất.
 */
export function detectHintGaming(
  telemetry: StudentTelemetry,
  nowMs: number,
  thresholds: ZpdThresholds = DEFAULT_ZPD_THRESHOLDS
): boolean {
  if (telemetry.hintsUsedInStep < 2 || telemetry.lastHintAt === null) {
    return false;
  }
  const hasScratchAfterHint =
    telemetry.lastScratchpadEditAt !== null && telemetry.lastScratchpadEditAt >= telemetry.lastHintAt;
  if (hasScratchAfterHint) {
    return false;
  }

  const windowMs = Math.max(5, thresholds.hintGamingWindowSec) * 1000;
  if (typeof telemetry.previousHintAt === 'number' && telemetry.previousHintAt > 0) {
    const gapBetweenHintsMs = telemetry.lastHintAt - telemetry.previousHintAt;
    return gapBetweenHintsMs >= 0 && gapBetweenHintsMs < windowMs;
  }

  const sinceLastHintMs = Math.max(0, nowMs - telemetry.lastHintAt);
  const sinceStepStartMs = Math.max(0, telemetry.lastHintAt - telemetry.stepStartedAt);
  return sinceLastHintMs <= windowMs * 2 && sinceStepStartMs < windowMs * Math.max(2, telemetry.hintsUsedInStep);
}

export function computeScaffoldUnlockCountdownSec(
  telemetry: StudentTelemetry,
  nowMs: number,
  thresholds: ZpdThresholds = DEFAULT_ZPD_THRESHOLDS
): number {
  if (telemetry.scaffoldLevel > 0 || telemetry.twinStatus === 'PENDING') {
    return 0;
  }
  const elapsedSec = Math.max(0, (nowMs - telemetry.stepStartedAt) / 1000);
  const remaining = Math.ceil(thresholds.initialScaffoldLockSec - elapsedSec);
  return Math.max(0, remaining);
}

/**
 * Bộ phân loại trạng thái Radar theo đúng thứ tự ưu tiên 1 → 5:
 * 1. OFFLINE (kỹ thuật)
 * 2. Ân hạn 60s (graceUntil > nowMs, trừ khi helpRequested === true)
 * 3. RED (Quá tải / Tắc cứng) + Hysteresis chống nhấp nháy
 * 4. BLUE (Tự chủ hoàn toàn)
 * 5. GREEN (Đúng vùng ZPD)
 */
export function evaluateStudentRadarStatus(
  telemetry: StudentTelemetry,
  nowMs: number = Date.now(),
  thresholdsInput?: Partial<ZpdThresholds>,
  previousStatusOverride?: RadarStatus | null
): RadarEvaluationResult {
  const thresholds: ZpdThresholds = {
    ...DEFAULT_ZPD_THRESHOLDS,
    ...thresholdsInput,
  };

  const prevStatus = previousStatusOverride ?? telemetry.previousStatus ?? null;
  const scaffoldUnlockCountdownSec = computeScaffoldUnlockCountdownSec(telemetry, nowMs, thresholds);
  const hintGamingFlag = detectHintGaming(telemetry, nowMs, thresholds);
  const idleSec = Math.max(0, Math.floor((nowMs - telemetry.lastActiveAt) / 1000));
  const adaptiveIdleThresholdSec = computeAdaptiveIdleThresholdSec(
    telemetry.targetStepDurationSec,
    thresholds
  );

  // 1. OFFLINE (Xám) — tách biệt sự cố kỹ thuật khỏi cảnh báo học thuật
  if (!telemetry.online && telemetry.disconnectedSec >= thresholds.offlineTimeoutSec) {
    return {
      status: 'OFFLINE',
      recommendedZpdState: 'in_zpd',
      reasonCode: 'OFFLINE',
      reasonLabelVi: `Mất kết nối ${Math.floor(telemetry.disconnectedSec)}s`,
      priorityScore: 0,
      hintGamingFlag: false,
      scaffoldUnlockCountdownSec,
    };
  }
  if (telemetry.tabBlurredSec >= 30) {
    return {
      status: 'OFFLINE',
      recommendedZpdState: 'in_zpd',
      reasonCode: 'TAB_BLURRED',
      reasonLabelVi: `Rời thẻ ${Math.floor(telemetry.tabBlurredSec)}s`,
      priorityScore: 0,
      hintGamingFlag: false,
      scaffoldUnlockCountdownSec,
    };
  }

  // 2. Kiểm tra Ân hạn 60s sau khi GV bấm "Đã hỗ trợ (+60s)"
  const inGracePeriod = telemetry.graceUntil !== null && telemetry.graceUntil > nowMs;
  if (inGracePeriod && !telemetry.helpRequested) {
    return {
      status: 'GREEN',
      recommendedZpdState: 'in_zpd',
      reasonCode: 'GRACE_PERIOD',
      reasonLabelVi: 'Đã hỗ trợ • Ân hạn',
      priorityScore: 0,
      hintGamingFlag: false,
      scaffoldUnlockCountdownSec,
    };
  }

  // 3. RED (Quá tải / Cần hỗ trợ ngay)
  const stuckAtTL3 = telemetry.scaffoldLevel === 3 && telemetry.consecutiveErrors >= 1;
  const idleTimedOut = idleSec >= adaptiveIdleThresholdSec;
  const tooManyErrors = telemetry.consecutiveErrors >= thresholds.maxConsecutiveErrors;
  const overloadedSelfReport = telemetry.selfFeel === 'OVERLOADED';

  const hasRedTrigger =
    telemetry.helpRequested ||
    overloadedSelfReport ||
    stuckAtTL3 ||
    hintGamingFlag ||
    idleTimedOut ||
    tooManyErrors;

  // Hysteresis: đang RED không tự chuyển GREEN chỉ vì di chuột;
  // chỉ thoát RED khi nộp đúng bước hiện tại (lastStepPassedAt >= stepStartedAt và consecutiveErrors === 0) hoặc có graceUntil.
  const passedStepAfterRed =
    telemetry.consecutiveErrors === 0 &&
    !telemetry.helpRequested &&
    telemetry.selfFeel !== 'OVERLOADED' &&
    ((telemetry.lastStepPassedAt !== null &&
      telemetry.lastStepPassedAt !== undefined &&
      telemetry.lastStepPassedAt >= telemetry.stepStartedAt) ||
      telemetry.twinStatus === 'PASSED');

  const keepRedByHysteresis = prevStatus === 'RED' && !passedStepAfterRed && !inGracePeriod;

  if (hasRedTrigger || keepRedByHysteresis) {
    const rawPriority =
      40 * (telemetry.helpRequested ? 1 : 0) +
      30 * (stuckAtTL3 ? 1 : 0) +
      20 * Math.min(idleSec / 180, 1) +
      10 * (hintGamingFlag ? 1 : 0);

    // Đảm bảo điểm ưu tiên luôn >= 10 cho mọi học sinh RED để đứng trên nhóm khác
    const bonusForErrorsOrOverload =
      rawPriority < 10
        ? (overloadedSelfReport ? 25 : 0) + (tooManyErrors ? 20 : 0) + (keepRedByHysteresis ? 12 : 0)
        : 0;

    const priorityScore = Math.round(clampNumber(rawPriority + bonusForErrorsOrOverload, 1, 100));

    let reasonCode: RadarReasonCode = 'IDLE_TIMEOUT';
    let reasonLabelVi = `Đứng im ${idleSec}s`;

    if (telemetry.helpRequested) {
      reasonCode = 'HELP_REQUESTED';
      reasonLabelVi = 'Bấm xin hỗ trợ';
    } else if (stuckAtTL3) {
      reasonCode = 'STUCK_AT_TL3';
      reasonLabelVi = 'Vướng ở nấc TL3';
    } else if (overloadedSelfReport) {
      reasonCode = 'OVERLOADED_SELF_REPORT';
      reasonLabelVi = 'Báo hơi rối';
    } else if (hintGamingFlag) {
      reasonCode = 'HINT_GAMING';
      reasonLabelVi = 'Bấm mở trợ lực nhanh';
    } else if (tooManyErrors) {
      reasonCode = 'CONSECUTIVE_ERRORS';
      reasonLabelVi = `Sai ${telemetry.consecutiveErrors} lần liên tiếp`;
    } else if (idleTimedOut) {
      reasonCode = 'IDLE_TIMEOUT';
      reasonLabelVi = `Đứng im ${idleSec}s`;
    } else {
      reasonCode = 'CONSECUTIVE_ERRORS';
      reasonLabelVi = 'Chờ chốt bước đúng';
    }

    return {
      status: 'RED',
      recommendedZpdState: 'stuck',
      reasonCode,
      reasonLabelVi,
      priorityScore,
      hintGamingFlag,
      scaffoldUnlockCountdownSec,
    };
  }

  // 4. BLUE (Vùng an toàn / Tự chủ hoàn toàn)
  const autonomousSolved =
    (telemetry.scaffoldLevel === 0 && telemetry.stepIndex >= telemetry.totalSteps) ||
    telemetry.twinStatus === 'PASSED';
  const fastOrEasy =
    (telemetry.completionRatioToTarget !== null && telemetry.completionRatioToTarget < 0.7) ||
    telemetry.selfFeel === 'EASY';

  if (autonomousSolved && fastOrEasy && telemetry.consecutiveErrors === 0) {
    return {
      status: 'BLUE',
      recommendedZpdState: 'independent',
      reasonCode: telemetry.twinStatus === 'PASSED' ? 'TWIN_PASSED' : 'FAST_MASTERY',
      reasonLabelVi: telemetry.twinStatus === 'PASSED' ? 'Vượt bài Song sinh' : 'Tự chủ TL0 nhanh',
      priorityScore: 0,
      hintGamingFlag: false,
      scaffoldUnlockCountdownSec,
    };
  }

  // 5. GREEN (Đúng vùng ZPD)
  if (telemetry.twinStatus === 'PENDING') {
    return {
      status: 'GREEN',
      recommendedZpdState: 'in_zpd',
      reasonCode: 'TWIN_IN_PROGRESS',
      reasonLabelVi: 'Đang làm Song sinh',
      priorityScore: 0,
      hintGamingFlag: false,
      scaffoldUnlockCountdownSec,
    };
  }

  return {
    status: 'GREEN',
    recommendedZpdState: 'in_zpd',
    reasonCode: 'ON_TRACK',
    reasonLabelVi: telemetry.scaffoldLevel > 0 ? `Đang bám sát TL${telemetry.scaffoldLevel}` : 'Đang tư duy ổn định',
    priorityScore: 0,
    hintGamingFlag: false,
    scaffoldUnlockCountdownSec,
  };
}

const STATUS_SORT_ORDER: Record<RadarStatus, number> = {
  RED: 0,
  GREEN: 1,
  BLUE: 2,
  OFFLINE: 3,
};

/**
 * Sắp xếp cố định cho Bản đồ Nhóm ZPD:
 * RED (giảm dần theo priorityScore) -> GREEN -> BLUE -> OFFLINE
 */
export function sortRadarSnapshotItems(items: StudentRadarSnapshotItem[]): StudentRadarSnapshotItem[] {
  return [...items].sort((a, b) => {
    const rankDiff = STATUS_SORT_ORDER[a.evaluation.status] - STATUS_SORT_ORDER[b.evaluation.status];
    if (rankDiff !== 0) return rankDiff;
    if (a.evaluation.status === 'RED' && b.evaluation.status === 'RED') {
      const scoreDiff = b.evaluation.priorityScore - a.evaluation.priorityScore;
      if (scoreDiff !== 0) return scoreDiff;
    }
    return a.displayName.localeCompare(b.displayName, 'vi');
  });
}

/**
 * Chính sách Chống Kỳ Thị (Anti-Stigma):
 * Ánh xạ trạng thái ZPD sang tên trạm tích cực hiển thị cho Học sinh & Phụ huynh.
 */
export function getAntiStigmaStationInfo(
  zpdState: 'stuck' | 'in_zpd' | 'independent' | 'bridge'
): AntiStigmaStationInfo {
  if (zpdState === 'stuck' || zpdState === 'bridge') {
    return {
      stationNameVi: 'Trạm Khởi động (Đường băng)',
      shortBadgeVi: 'Trạm Khởi động',
      encouragementVi: 'Đang làm ấm bước đệm trực quan để tăng tốc vững vàng cùng Thầy.',
    };
  }
  if (zpdState === 'independent') {
    return {
      stationNameVi: 'Trạm Thử thách',
      shortBadgeVi: 'Trạm Thử thách',
      encouragementVi: 'Bạn đã làm chủ ở mức tự lực TL0 — sẵn sàng chinh phục biến thể mở rộng.',
    };
  }
  return {
    stationNameVi: 'Trạm Chinh phục',
    shortBadgeVi: 'Trạm Chinh phục',
    encouragementVi: 'Đang ở đúng nhịp tư duy hiệu quả nhất — thử nháp trước rồi mới mở Trợ lực nhé.',
  };
}

export function getMasteryStateMeta(state: SkillMasteryState): {
  labelVi: string;
  shortLabelVi: string;
  colorTone: 'red' | 'amber' | 'blue';
} {
  if (state === 'MASTERED_BLUE') {
    return {
      labelVi: 'Đã tự chủ ở TL0',
      shortLabelVi: 'Xanh · Tự chủ',
      colorTone: 'blue',
    };
  }
  if (state === 'ASSISTED_YELLOW') {
    return {
      labelVi: 'Đã hiểu khi có trợ lực',
      shortLabelVi: 'Vàng · Có trợ lực',
      colorTone: 'amber',
    };
  }
  return {
    labelVi: 'Cần đệm nền',
    shortLabelVi: 'Đỏ · Đệm nền',
    colorTone: 'red',
  };
}
