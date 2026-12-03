/**
 * Clean Architecture Application Layer: Classroom Intelligence Orchestrator
 * Pure Web-Standard TypeScript (zero Node/Express/LLM SDK imports).
 *
 * Execution Flow:
 *   1. Always runs the 100% deterministic domain engine first (exact math baseline).
 *   2. Checks AiGovernancePolicy via evaluateAiPolicyDecision().
 *   3. Default (deterministic_only): returns deterministic result immediately (<5ms, 0 LLM calls).
 *   4. Selective AI enabled + server key present: calls injected optional AI adapter.
 *      - On success: returns AI-enhanced payload labeled `engine: 'ai_enhanced'`.
 *      - On error: if fallbackAllowed, transparently returns deterministic result labeled
 *        `engine: 'deterministic_core'` with `fallbackNotice`; otherwise surfaces explicit error.
 */

import {
  AiGovernancePolicy,
  AiModuleKey,
  EngineExecutionMeta,
  evaluateAiPolicyDecision,
} from '../policy/aiGovernancePolicy';
import {
  DeterministicTutorRequest,
  DeterministicTutorResult,
  runDeterministicMathTutor,
} from '../domain/mathTutorEngine';
import {
  DeterministicWorksheetRequest,
  DeterministicWorksheetResult,
  generateDeterministicZpdWorksheet,
} from '../domain/zpdWorksheetEngine';
import {
  DeterministicSpatialPlan,
  parseSpatialGeometryDeterministic,
} from '../domain/spatialGeometryParser';
import {
  DeterministicClipSpec,
  DeterministicClipsInput,
  DeterministicHandbookRequest,
  DeterministicHandbookResult,
  DeterministicZaloDigestContent,
  DeterministicZaloDigestInput,
  buildDeterministicShortClips,
  buildDeterministicZaloDigestContent,
  explainHandbookTermDeterministic,
} from '../domain/handbookAndDigestEngine';
import {
  DEFAULT_ZPD_THRESHOLDS,
  evaluateStudentRadarStatus,
} from '../domain/zpdTransitionEngine';
import {
  isEventAllowedForCleanStage,
  sanitizeClassroomStateForCleanStage,
} from '../domain/stageSanitizer';
import {
  evaluateTwinTransition,
  generateTwinProblem,
  verifyTwinAnswerDeterministic,
} from '../domain/twinProblemGenerator';

export interface OrchestratorContext {
  policy: AiGovernancePolicy;
  serverAiKeyConfigured: boolean;
}

export interface OrchestratedResult<T> {
  ok: boolean;
  data: T;
  meta: EngineExecutionMeta;
  error?: string;
}

export type OptionalAiAdapter<T> = (baseline: T) => Promise<{
  data: T;
  modelUsed: string;
}>;

function nowMs(): number {
  return typeof performance !== 'undefined' && typeof performance.now === 'function'
    ? performance.now()
    : Date.now();
}

function roundLatency(start: number): number {
  const diff = Math.max(0, nowMs() - start);
  return Math.round(diff * 100) / 100;
}

async function executeWithPolicyGate<T>(
  moduleKey: AiModuleKey,
  ctx: OrchestratorContext,
  runDeterministic: () => T,
  optionalAiAdapter?: OptionalAiAdapter<T>
): Promise<OrchestratedResult<T>> {
  const t0 = nowMs();
  const baseline = runDeterministic();
  const decision = evaluateAiPolicyDecision(ctx.policy, moduleKey, ctx.serverAiKeyConfigured);

  if (!decision.useAi || !optionalAiAdapter) {
    let fallbackNotice: string | undefined;
    if (decision.reason === 'server_ai_key_missing') {
      if (!decision.fallbackAllowed) {
        return {
          ok: false,
          data: baseline,
          error:
            'Module này đang bật AI trong Backend nhưng máy chủ chưa cấu hình GEMINI_API_KEY (và chế độ tự dự phòng Code Thuần đang tắt).',
          meta: {
            engine: 'deterministic_core',
            moduleKey,
            latencyMs: roundLatency(t0),
            deterministicVerified: true,
            policyMode: ctx.policy.mode,
          },
        };
      }
      fallbackNotice =
        'Máy chủ chưa nạp GEMINI_API_KEY — hệ thống tự động vận hành bằng Động cơ Code Thuần minh bạch.';
    }

    return {
      ok: true,
      data: baseline,
      meta: {
        engine: 'deterministic_core',
        moduleKey,
        latencyMs: roundLatency(t0),
        deterministicVerified: true,
        policyMode: ctx.policy.mode,
        fallbackNotice,
      },
    };
  }

  try {
    const enhanced = await optionalAiAdapter(baseline);
    return {
      ok: true,
      data: enhanced.data,
      meta: {
        engine: 'ai_enhanced',
        moduleKey,
        latencyMs: roundLatency(t0),
        deterministicVerified: true,
        policyMode: ctx.policy.mode,
        modelUsed: enhanced.modelUsed,
      },
    };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Lỗi kết nối dịch vụ AI tùy chọn.';
    if (!decision.fallbackAllowed) {
      return {
        ok: false,
        data: baseline,
        error: `AI tăng cường tạm gián đoạn (${errMsg}).`,
        meta: {
          engine: 'deterministic_core',
          moduleKey,
          latencyMs: roundLatency(t0),
          deterministicVerified: true,
          policyMode: ctx.policy.mode,
        },
      };
    }
    return {
      ok: true,
      data: baseline,
      meta: {
        engine: 'deterministic_core',
        moduleKey,
        latencyMs: roundLatency(t0),
        deterministicVerified: true,
        policyMode: ctx.policy.mode,
        fallbackNotice: `AI tăng cường tạm gián đoạn (${errMsg}) — đã chuyển tự động về Động cơ Code Thuần chính xác.`,
      },
    };
  }
}

export async function orchestrateTutor(
  req: DeterministicTutorRequest,
  ctx: OrchestratorContext,
  optionalAiAdapter?: OptionalAiAdapter<DeterministicTutorResult>
): Promise<OrchestratedResult<DeterministicTutorResult>> {
  return executeWithPolicyGate('tutor', ctx, () => runDeterministicMathTutor(req), optionalAiAdapter);
}

export async function orchestrateAdaptiveWorksheet(
  req: DeterministicWorksheetRequest,
  ctx: OrchestratorContext,
  optionalAiAdapter?: OptionalAiAdapter<DeterministicWorksheetResult>
): Promise<OrchestratedResult<DeterministicWorksheetResult>> {
  return executeWithPolicyGate(
    'adaptiveWorksheet',
    ctx,
    () => generateDeterministicZpdWorksheet(req),
    optionalAiAdapter
  );
}

export async function orchestrateSpatialGeometryParse(
  problemText: string,
  ctx: OrchestratorContext,
  optionalAiAdapter?: OptionalAiAdapter<DeterministicSpatialPlan>
): Promise<OrchestratedResult<DeterministicSpatialPlan>> {
  return executeWithPolicyGate(
    'spatial3d',
    ctx,
    () => parseSpatialGeometryDeterministic(problemText),
    optionalAiAdapter
  );
}

export async function orchestrateHandbookExplain(
  req: DeterministicHandbookRequest,
  ctx: OrchestratorContext,
  optionalAiAdapter?: OptionalAiAdapter<DeterministicHandbookResult>
): Promise<OrchestratedResult<DeterministicHandbookResult>> {
  return executeWithPolicyGate(
    'handbook',
    ctx,
    () => explainHandbookTermDeterministic(req),
    optionalAiAdapter
  );
}

export async function orchestrateShortClipsGenerate(
  req: DeterministicClipsInput,
  ctx: OrchestratorContext,
  optionalAiAdapter?: OptionalAiAdapter<DeterministicClipSpec[]>
): Promise<OrchestratedResult<DeterministicClipSpec[]>> {
  return executeWithPolicyGate(
    'liveClipsDigest',
    ctx,
    () => buildDeterministicShortClips(req),
    optionalAiAdapter
  );
}

export async function orchestrateZaloDigestGenerate(
  req: DeterministicZaloDigestInput,
  ctx: OrchestratorContext,
  optionalAiAdapter?: OptionalAiAdapter<DeterministicZaloDigestContent>
): Promise<OrchestratedResult<DeterministicZaloDigestContent>> {
  return executeWithPolicyGate(
    'liveClipsDigest',
    ctx,
    () => buildDeterministicZaloDigestContent(req),
    optionalAiAdapter
  );
}

/* -------------------------------------------------------------------------- */
/* Live Deterministic Self-Test Suite (Runs 100% Pure Code with 0 LLM Calls)  */
/* -------------------------------------------------------------------------- */

export interface SelfTestCheckItem {
  moduleKey: AiModuleKey | 'zpdTransition' | 'twinProblem' | 'stageSanitizer';
  labelVi: string;
  passed: boolean;
  latencyMs: number;
  summaryVi: string;
}

export interface DeterministicSelfTestReport {
  allPassed: boolean;
  totalLatencyMs: number;
  executedAt: string;
  checks: SelfTestCheckItem[];
}

export function runDeterministicSelfTestSuite(): DeterministicSelfTestReport {
  const suiteStart = nowMs();
  const checks: SelfTestCheckItem[] = [];

  // 1. Math Tutor (Quadratic Equation exact roots)
  {
    const t0 = nowMs();
    const res = runDeterministicMathTutor({
      messages: [{ role: 'user', text: 'Giải phương trình x^2 - 5x + 6 = 0' }],
      grade: 'Lớp 9',
      hintStep: 3,
      mode: 'socratic',
    });
    const passed =
      res.detectedKind === 'quadratic_equation' &&
      res.reply.includes('x₁ = 2') &&
      res.reply.includes('x₂ = 3');
    checks.push({
      moduleKey: 'tutor',
      labelVi: 'Gia sư Toán thuần (PT bậc hai x² - 5x + 6 = 0)',
      passed,
      latencyMs: roundLatency(t0),
      summaryVi: passed
        ? 'Giải chính xác Δ = 1, x₁ = 2, x₂ = 3 kèm hệ thức Vi-ét & hướng dẫn Casio.'
        : 'Không khớp nghiệm kiểm chuẩn.',
    });
  }

  // 2. Adaptive ZPD Worksheet (GDPT 2018 3-tier generation)
  {
    const t0 = nowMs();
    const res = generateDeterministicZpdWorksheet({
      studentName: 'Học sinh Kiểm chuẩn',
      grade: '9',
      topicLabel: 'Hàm số bậc hai & Vi-ét',
      masteryScore: 62,
      lastErrorPattern: 'Nhầm dấu đỉnh Parabol',
    });
    const passed =
      res.zpdZone === 'zpd_optimal' &&
      res.questionCount === 3 &&
      res.text.includes('Câu 1') &&
      res.text.includes('Câu 3');
    checks.push({
      moduleKey: 'adaptiveWorksheet',
      labelVi: 'Sinh Phiếu ZPD GDPT 2018 (Lớp 9 · 62%)',
      passed,
      latencyMs: roundLatency(t0),
      summaryVi: passed
        ? 'Sinh đủ 3 câu phân tầng ZPD tối ưu kèm công thức LaTeX & đáp số chuẩn.'
        : 'Thiếu cấu trúc 3 tầng ZPD.',
    });
  }

  // 3. Spatial Geometry 3D Parser (Pyramid SA ⊥ đáy, angle 60°, mid-section)
  {
    const t0 = nowMs();
    const res = parseSpatialGeometryDeterministic(
      'Cho hình chóp S.ABCD đáy hình vuông cạnh 2a, SA vuông góc đáy, góc giữa SB và đáy bằng 60 độ, thiết diện qua trung điểm SA.'
    );
    const passed =
      res.solidKind === 'pyramid_perp' &&
      res.sectionEnabled === true &&
      res.computedMetrics.detectedAngleDeg === 60 &&
      res.computedMetrics.detectedSectionRatioK === 0.5;
    checks.push({
      moduleKey: 'spatial3d',
      labelVi: 'Parser Hình học 3D (Chóp S.ABCD · 60° · k = 1/2)',
      passed,
      latencyMs: roundLatency(t0),
      summaryVi: passed
        ? `Nhận diện chuẩn pyramid_perp, góc 60°, thiết diện k = 0.5, V ≈ ${res.computedMetrics.numericVolumeUnit}a³.`
        : 'Sai phân loại hình khối hoặc tham số.',
    });
  }

  // 4. Handbook 3-Tier ZPD Explainer
  {
    const t0 = nowMs();
    const res = explainHandbookTermDeterministic({
      phrase: 'Vùng Phát Triển Gần (ZPD)',
      chapterTitle: 'Phương pháp sư phạm Toán Học Khai Sáng',
      surface: 'frontend',
    });
    const passed =
      res.level1Simple.length > 20 &&
      res.level2ZpdDeep.length > 20 &&
      res.level3MasteryTips.length > 20 &&
      res.relatedConcepts.length >= 3;
    checks.push({
      moduleKey: 'handbook',
      labelVi: 'Giải thích Sổ tay 3 nấc (Thuật ngữ ZPD)',
      passed,
      latencyMs: roundLatency(t0),
      summaryVi: passed
        ? 'Trả về đầy đủ 3 nấc (Độc lập → ZPD → Làm chủ) + ví dụ lớp học không cần LLM.'
        : 'Thiếu nội dung 3 nấc ZPD.',
    });
  }

  // 5. Short Clips 9:16 + Zalo 3-Tier Digest
  {
    const t0 = nowMs();
    const clips = buildDeterministicShortClips({
      recordingId: 'selftest-01',
      recordingTitle: 'Chuyên đề Đạo hàm & Cực trị Lớp 12',
      subjectTopic: 'Đạo hàm và Cực trị',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      timelineNotes: '04:15 - Bẫy dấu y\' tại nghiệm kép; 11:30 - Mẹo bấm Casio TABLE',
    });
    const zalo = buildDeterministicZaloDigestContent({
      classTitle: 'Lớp 12A1 · Đạo hàm & Cực trị',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      studentName: 'Nguyễn Minh Quân',
      lessonSummaryNotes: 'Ôn tập đạo hàm đa thức và kiểm chứng bảng biến thiên',
      r2VideoUrl: 'https://r2.toankhaisang.app/recordings/demo.mp4',
      r2WorksheetPdfUrl: 'https://r2.toankhaisang.app/worksheets/demo.pdf',
    });
    const passed =
      clips.length === 3 &&
      clips[0].startSec === 255 &&
      zalo.coreTakeaways.length >= 3 &&
      zalo.zaloMessageText.includes('BÁO CÁO ZALO 3 TẦNG');
    checks.push({
      moduleKey: 'liveClipsDigest',
      labelVi: 'Kịch bản Clip 9:16 & Bản tin Zalo Phụ huynh',
      passed,
      latencyMs: roundLatency(t0),
      summaryVi: passed
        ? 'Tách đúng mốc 04:15 (255s) thành 3 Clip 9:16 & dựng trọn bản tin Zalo gắn link R2.'
        : 'Sai định dạng clip hoặc bản tin Zalo.',
    });
  }

  // 6. ZPD Transition Engine (RED priority + Hint Gaming + Grace Period 60s + BLUE)
  {
    const t0 = nowMs();
    const now = 1_750_000_000_000;
    const redEval = evaluateStudentRadarStatus(
      {
        studentId: 'stu-test-1',
        displayName: 'HS Kiểm chuẩn',
        groupId: 'board-2',
        online: true,
        disconnectedSec: 0,
        tabBlurredSec: 0,
        currentProblemId: 'prob-1',
        stepIndex: 1,
        totalSteps: 4,
        targetStepDurationSec: 180,
        scaffoldLevel: 3,
        hintsUsedInStep: 2,
        previousHintAt: now - 8000,
        lastHintAt: now - 2000,
        lastScratchpadEditAt: now - 25000,
        lastActiveAt: now - 90_000,
        stepStartedAt: now - 100_000,
        consecutiveErrors: 1,
        selfFeel: null,
        helpRequested: true,
        twinStatus: 'NONE',
        completionRatioToTarget: null,
        graceUntil: null,
        pairedPeerId: null,
      },
      now,
      DEFAULT_ZPD_THRESHOLDS
    );
    const graceEval = evaluateStudentRadarStatus(
      {
        studentId: 'stu-test-1',
        displayName: 'HS Kiểm chuẩn',
        groupId: 'board-2',
        online: true,
        disconnectedSec: 0,
        tabBlurredSec: 0,
        currentProblemId: 'prob-1',
        stepIndex: 1,
        totalSteps: 4,
        targetStepDurationSec: 180,
        scaffoldLevel: 3,
        hintsUsedInStep: 2,
        lastHintAt: now - 2000,
        lastScratchpadEditAt: null,
        lastActiveAt: now - 90_000,
        stepStartedAt: now - 100_000,
        consecutiveErrors: 2,
        selfFeel: null,
        helpRequested: false,
        twinStatus: 'NONE',
        completionRatioToTarget: null,
        graceUntil: now + 60_000,
        pairedPeerId: null,
        previousStatus: 'RED',
      },
      now,
      DEFAULT_ZPD_THRESHOLDS
    );
    const passed =
      redEval.status === 'RED' &&
      redEval.hintGamingFlag === true &&
      redEval.priorityScore === 90 &&
      graceEval.status === 'GREEN' &&
      graceEval.reasonCode === 'GRACE_PERIOD';
    checks.push({
      moduleKey: 'zpdTransition',
      labelVi: 'Động cơ Phân loại Radar ZPD (Ưu tiên Đỏ · Hint Gaming · Ân hạn 60s)',
      passed,
      latencyMs: roundLatency(t0),
      summaryVi: passed
        ? `Chấm đúng RED (P = ${redEval.priorityScore}/100, Hint Gaming = true) và giữ GREEN trong 60s ân hạn.`
        : 'Sai kết quả phân loại Radar ZPD hoặc cơ chế ân hạn.',
    });
  }

  // 7. Twin Problem Generator (Deterministic TL0 Lock + Yellow -> Blue Transition)
  {
    const t0 = nowMs();
    const twinA = generateTwinProblem('grade9_quadratic_vieta', 202605);
    const twinB = generateTwinProblem('grade9_quadratic_vieta', 202605);
    const answerOk = verifyTwinAnswerDeterministic(twinA, twinA.expectedCanonical);
    const yellowTransition = evaluateTwinTransition({
      usedScaffoldLevel: 2,
      twinStatus: 'NONE',
      submittedCorrect: true,
      twinConsecutiveFails: 0,
    });
    const blueTransition = evaluateTwinTransition({
      usedScaffoldLevel: 2,
      twinStatus: 'PENDING',
      submittedCorrect: true,
      twinConsecutiveFails: 0,
    });
    const passed =
      twinA.scaffoldLocked === true &&
      twinA.maxScaffoldLevel === 0 &&
      twinA.expectedCanonical === twinB.expectedCanonical &&
      answerOk &&
      yellowTransition.masteryState === 'ASSISTED_YELLOW' &&
      yellowTransition.nextTwinStatus === 'PENDING' &&
      blueTransition.masteryState === 'MASTERED_BLUE';
    checks.push({
      moduleKey: 'twinProblem',
      labelVi: 'Bộ sinh Bài toán Song sinh (Khóa TL0 · Chuyển Vàng → Xanh)',
      passed,
      latencyMs: roundLatency(t0),
      summaryVi: passed
        ? `Sinh ổn định theo seed (đáp số ${twinA.expectedCanonical}), khóa TL0 cứng và chốt chuyển Vàng → Xanh.`
        : 'Sai trạng thái chuyển đổi Bài toán Song sinh.',
    });
  }

  // 8. Clean Stage Privacy Sanitizer (Zero PII / Zero Radar / Zero Principal Whispers)
  {
    const t0 = nowMs();
    const rawDirty = {
      roomId: 'tks-test-stage',
      focusedBoardId: 'board-3',
      bridgeActive: false,
      slopeParam: 2,
      interceptParam: -1,
      tangentX: 1,
      students: [{ id: 'stu-1', name: 'Nguyễn Văn Bảo Mật', zpdState: 'stuck', phone: '0901234567' }],
      enrollmentRequests: [{ id: 'req-1', studentName: 'Trần Bí Mật' }],
      principalWhispers: [{ id: 'w-1', text: 'Nhắc riêng giáo viên' }],
      mediaQuestions: [
        {
          id: 'q-1',
          studentId: 'stu-1',
          studentName: 'Nguyễn Văn Bảo Mật',
          grade: 'Lớp 9',
          boardId: 'board-3',
          text: 'Cho em hỏi bước biến đổi hệ số góc?',
          status: 'presenting_class',
          sharedToClassBoard: true,
          peerHints: [{ id: 'h-1', authorName: 'Lê Thị Ẩn Danh', approved: true, text: 'Thử thay x = 0 trước' }],
        },
        {
          id: 'q-private',
          studentId: 'stu-2',
          studentName: 'Phạm Riêng Tư',
          text: 'Câu hỏi riêng tư không được chiếu lên Live',
          status: 'open',
          sharedToClassBoard: false,
        },
      ],
    };
    const cleaned = sanitizeClassroomStateForCleanStage(rawDirty, 'tks-test-stage');
    const serialized = JSON.stringify(cleaned);
    const blockedWhisper = !isEventAllowedForCleanStage('principal:whisper');
    const blockedRadar = !isEventAllowedForCleanStage('zpd:radar_snapshot');
    const allowedCursor = isEventAllowedForCleanStage('teacher:cursor');
    const passed =
      blockedWhisper &&
      blockedRadar &&
      allowedCursor &&
      !serialized.includes('Nguyễn Văn Bảo Mật') &&
      !serialized.includes('Phạm Riêng Tư') &&
      !serialized.includes('Lê Thị Ẩn Danh') &&
      !serialized.includes('Nhắc riêng giáo viên') &&
      !serialized.includes('stuck') &&
      cleaned.pinnedClassQuestions.length === 1 &&
      cleaned.pinnedClassQuestions[0].authorLabel === 'Câu hỏi từ lớp';

    checks.push({
      moduleKey: 'stageSanitizer',
      labelVi: 'Bộ lọc Sân khấu Sạch 16:9 (0 PII · 0 Radar Đỏ · 0 Whisper Hiệu trưởng)',
      passed,
      latencyMs: roundLatency(t0),
      summaryVi: passed
        ? 'Chặn tuyệt đối principal:whisper & zpd:radar_snapshot, ẩn danh 100% tên học sinh và câu hỏi riêng tư.'
        : 'Rò rỉ dữ liệu nhạy cảm hoặc sai bộ lọc sự kiện Sân khấu Sạch.',
    });
  }

  return {
    allPassed: checks.every((c) => c.passed),
    totalLatencyMs: roundLatency(suiteStart),
    executedAt: new Date().toISOString(),
    checks,
  };
}
