/**
 * Mandatory Graceful Fallback Layer (Deterministic Rule-Based Engine)
 * Runs whenever Gemini API returns 429/5xx, exceeds 3000ms Timeout Guard,
 * returns invalid JSON, lacks GEMINI_API_KEY, or policy is `deterministic_only`.
 * Reuses pure zero-LLM engines from `src/core/domain/` (< 5ms latency).
 */

import {
  buildDeterministicZaloDigestContent,
} from '../../core/domain/handbookAndDigestEngine';
import { runDeterministicMathTutor } from '../../core/domain/mathTutorEngine';
import { parseSpatialGeometryDeterministic } from '../../core/domain/spatialGeometryParser';
import {
  computeZpdZonePure,
  generateDeterministicZpdWorksheet,
} from '../../core/domain/zpdWorksheetEngine';
import type {
  AgentOutputByTask,
  AgentTaskType,
  ClassifyUpgradeProposalOutput,
  ExtractMathProblemOutput,
  ScoreEssayRubricOutput,
  ZaloParentSummaryOutput,
  ZpdStudyPlanAgentOutput,
} from './schemas';
import { sanitizeOutputRecursive } from './sanitizer';

export interface DeterministicFallbackInput {
  taskType: AgentTaskType;
  prompt: string;
  context?: Record<string, unknown>;
  audienceRole: string;
  toolsUsed?: string[];
  toolResources?: Array<{ title: string; grade: string; topic?: string }>;
  toolMasteryScore?: number;
}

function readStr(ctx: Record<string, unknown> | undefined, key: string, fallback: string): string {
  const val = ctx?.[key];
  return typeof val === 'string' && val.trim() ? val.trim() : fallback;
}

function readNum(ctx: Record<string, unknown> | undefined, key: string, fallback: number): number {
  const val = ctx?.[key];
  const n = typeof val === 'number' ? val : Number(val);
  return Number.isFinite(n) ? n : fallback;
}

function mapScoreToStationLabel(score: number): 'Trạm Khởi động' | 'Trạm Chinh phục' | 'Trạm Thử thách' {
  const zone = computeZpdZonePure(score);
  if (zone === 'comfort') return 'Trạm Thử thách';
  if (zone === 'zpd_optimal') return 'Trạm Chinh phục';
  return 'Trạm Khởi động';
}

function fallbackClassifyProposal(prompt: string): ClassifyUpgradeProposalOutput {
  const lower = prompt.toLowerCase();
  let category: ClassifyUpgradeProposalOutput['category'] = 'pedagogy_zpd';
  if (/(bảng trắng|whiteboard|meet|livestream|sfu|mic|audio)/.test(lower)) {
    category = 'classroom_realtime';
  } else if (/(đề thi|exam|in ấn|pdf|word|katex|rubric)/.test(lower)) {
    category = 'exam_studio';
  } else if (/(vietqr|học phí|đơn hàng|thanh toán|erp|chấm công)/.test(lower)) {
    category = 'erp_finance';
  } else if (/(giao diện|màu sắc|mobile|responsive|nút|banner)/.test(lower)) {
    category = 'ui_ux';
  } else if (/(d1|kv|r2|cloudflare|worker|cache|tốc độ|bảo mật)/.test(lower)) {
    category = 'infrastructure';
  }

  let priority: ClassifyUpgradeProposalOutput['priority'] = 'medium';
  if (/(lỗi nghiêm trọng|treo|mất dữ liệu|bảo mật|khẩn|500)/.test(lower)) {
    priority = 'critical';
  } else if (/(lớp học|trực tiếp|học sinh|chấm bài|nhanh)/.test(lower)) {
    priority = 'high';
  } else if (/(ý tưởng|góp ý|tham khảo|nhỏ)/.test(lower)) {
    priority = 'low';
  }

  const estimatedEffort: ClassifyUpgradeProposalOutput['estimatedEffort'] =
    prompt.length > 260 ? 'large' : prompt.length > 100 ? 'medium' : 'small';

  return {
    category,
    priority,
    estimatedEffort,
    summaryVi: `Đề xuất thuộc nhóm ${category} (ưu tiên ${priority}): "${prompt.slice(0, 140)}${prompt.length > 140 ? '...' : ''}"`,
    actionChecklist: [
      'Rà soát phạm vi ảnh hưởng trên các tuyến API & trạng thái hiện có (Anti-Regression).',
      'Bổ sung kiểm thử Code Thuần trước khi mở rộng tính năng tăng cường.',
      'Cập nhật tài liệu vận hành và đối chiếu trên môi trường preview.',
    ],
  };
}

function fallbackExtractMathProblem(prompt: string, ctx?: Record<string, unknown>): ExtractMathProblemOutput {
  const gradeLevel = readStr(ctx, 'grade', 'Lớp 9–12');
  const lower = prompt.toLowerCase();
  const looks3D = /(hình chóp|tứ diện|lăng trụ|hình nón|hình trụ|hình cầu|lập phương|vuông góc với đáy|góc giữa)/.test(
    lower
  );

  if (looks3D) {
    const plan = parseSpatialGeometryDeterministic(prompt);
    const hints = plan.hintsZpd;
    return {
      gradeLevel,
      topicLabelVi: plan.title,
      problemKind: 'geometry_3d',
      solidKind: plan.solidKind,
      detectedParameters: [
        `Cạnh đáy chuẩn hóa: ${plan.computedMetrics.numericBaseEdge}`,
        `Chiều cao chuẩn hóa: ${plan.computedMetrics.numericHeight}`,
        ...(plan.computedMetrics.detectedAngleDeg
          ? [`Góc phát hiện: ${plan.computedMetrics.detectedAngleDeg}°`]
          : []),
      ],
      scaffoldStepsVi: [
        hints[0] || 'Nấc 1 (Trợ lực nền): Vẽ hình chuẩn và xác định chân đường cao vuông góc với mặt đáy.',
        hints[1] || 'Nấc 2 (Trợ lực chiến lược): Dựng tam giác vuông phụ chứa góc hoặc khoảng cách cần tìm.',
        hints[2] || 'Nấc 3 (Hạ trợ lực & kiểm chứng): Tính diện tích đáy, thể tích và kiểm chứng lại đơn vị.',
      ],
      keyFormulaLatex: plan.keyFormulaLatex,
    };
  }

  const tutor = runDeterministicMathTutor({
    messages: [{ role: 'user', text: prompt }],
    mode: 'socratic',
    grade: gradeLevel,
    hintStep: 1,
  });

  const problemKind: ExtractMathProblemOutput['problemKind'] =
    tutor.detectedKind === 'polynomial_derivative'
      ? 'calculus'
      : tutor.detectedKind === 'arithmetic_expression'
      ? 'arithmetic'
      : 'algebra';

  return {
    gradeLevel,
    topicLabelVi: tutor.topicLabel,
    problemKind,
    detectedParameters: [`Dạng nhận diện: ${tutor.detectedKind}`, `Độ dài đề: ${prompt.length} ký tự`],
    scaffoldStepsVi: [
      'Nấc 1 (Nhận diện dữ kiện): Liệt kê giả thiết, điều kiện xác định và ẩn số chính của bài toán.',
      'Nấc 2 (Trợ lực chiến lược): Chọn công thức hoặc phép biến đổi tương đương trọng tâm để rút gọn bước trung gian.',
      'Nấc 3 (Hạ trợ lực & kiểm chứng): Tự hoàn tất tính toán và thử lại nghiệm bằng phép thế trực tiếp hoặc máy tính Casio.',
    ],
    keyFormulaLatex:
      problemKind === 'calculus'
        ? "y' = 0 \\Rightarrow \\text{Lập bảng biến thiên}"
        : '\\Delta = b^2 - 4ac,\\quad x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}',
  };
}

function fallbackZaloParentSummary(prompt: string, ctx?: Record<string, unknown>): ZaloParentSummaryOutput {
  const studentName = readStr(ctx, 'studentName', 'Học sinh');
  const grade = readStr(ctx, 'grade', 'Lớp 9');
  const masteryScore = readNum(ctx, 'masteryScore', 72);
  const completedLessons = readNum(ctx, 'completedLessons', 4);
  const station = mapScoreToStationLabel(masteryScore);

  const digest = buildDeterministicZaloDigestContent({
    classTitle: `${readStr(ctx, 'topicLabel', prompt.slice(0, 80))} (${grade})`,
    teacherName: readStr(ctx, 'teacherName', 'Giáo viên Toán Khai Sáng'),
    studentName,
    lessonSummaryNotes: prompt.slice(0, 240),
    r2VideoUrl: readStr(ctx, 'r2VideoUrl', 'https://toankhaisang.app'),
    r2WorksheetPdfUrl: readStr(ctx, 'r2WorksheetPdfUrl', 'https://toankhaisang.app'),
    autonomyGrowth: {
      startAvgScaffold: 2.0,
      endAvgScaffold: masteryScore >= 82 ? 0.3 : 1.0,
      tl0SolvedCount: masteryScore >= 70 ? 2 : 1,
    },
  });

  return {
    headlineVi: `Bản tin tiến bộ ZPD — ${studentName} (${grade})`,
    progressHighlightsVi: [
      `Đang rèn luyện ổn định tại ${station} với điểm làm chủ hiện tại ${masteryScore}/100.`,
      `Đã hoàn thành ${completedLessons} chặng luyện tập theo nhịp Trợ lực — Hạ trợ lực.`,
    ],
    zpdStationLabelVi: station,
    homeSupportTipVi:
      'Phụ huynh chỉ cần động viên con tự giải lại 1 bài tương tự không mở gợi ý (15 phút/ngày) để chuyển sang tự chủ bền vững.',
    zaloMessageText: digest.zaloMessageText,
  };
}

function fallbackScoreEssayRubric(prompt: string, ctx?: Record<string, unknown>): ScoreEssayRubricOutput {
  const maxScore = Math.max(1, Math.min(100, readNum(ctx, 'maxScore', 10)));
  const wordCount = prompt.split(/\s+/).filter(Boolean).length;
  const hasSteps = /(suy ra|=>|vậy|ta có|điều kiện|kết luận|=)/.test(prompt.toLowerCase());
  const ratio = Math.min(0.85, Math.max(0.35, (wordCount >= 25 ? 0.55 : 0.4) + (hasSteps ? 0.25 : 0)));
  const suggestedScore = Math.round(maxScore * ratio * 4) / 4;

  const p1 = Math.round(suggestedScore * 0.35 * 4) / 4;
  const p2 = Math.round(suggestedScore * 0.45 * 4) / 4;
  const p3 = Math.max(0, Math.round((suggestedScore - p1 - p2) * 4) / 4);

  return {
    suggestedScore,
    maxScore,
    teacherReviewRequired: true,
    rubricBreakdown: [
      {
        criterionVi: 'Xác định đúng giả thiết & điều kiện bài toán',
        points: p1,
        maxPoints: Math.round(maxScore * 0.3 * 4) / 4,
        commentVi: hasSteps ? 'Có nêu bước lập luận đầu bài.' : 'Cần bổ sung rõ điều kiện xác định trước khi biến đổi.',
      },
      {
        criterionVi: 'Biến đổi đại số / lập luận hình học trung gian',
        points: p2,
        maxPoints: Math.round(maxScore * 0.5 * 4) / 4,
        commentVi: 'Điểm nháp sinh bởi bộ kiểm định quy tắc thuần; giáo viên rà soát lại bước biến đổi then chốt.',
      },
      {
        criterionVi: 'Kết luận & kiểm chứng kết quả cuối',
        points: p3,
        maxPoints: Math.max(0.5, Math.round(maxScore * 0.2 * 4) / 4),
        commentVi: 'Kiểm tra lại đơn vị và câu kết luận chốt nghiệm.',
      },
    ],
    constructiveFeedbackVi:
      'Bản chấm nháp tạo bằng động cơ Code Thuần để đảm bảo phản hồi tức thì. Giáo viên vui lòng kiểm tra chi tiết từng bước trình bày trước khi phê duyệt điểm chính thức.',
  };
}

function fallbackZpdStudyPlanner(input: DeterministicFallbackInput): ZpdStudyPlanAgentOutput {
  const studentDisplayName = readStr(input.context, 'studentName', 'Học sinh');
  const grade = readStr(input.context, 'grade', 'Lớp 9');
  const focusTopicVi = readStr(input.context, 'topicLabel', input.prompt.slice(0, 90) || 'Hàm số & Phương trình');
  const masteryScore =
    typeof input.toolMasteryScore === 'number'
      ? input.toolMasteryScore
      : readNum(input.context, 'masteryScore', 64);
  const station = mapScoreToStationLabel(masteryScore);

  const worksheet = generateDeterministicZpdWorksheet({
    studentName: studentDisplayName,
    grade,
    topicLabel: focusTopicVi,
    masteryScore,
    lastErrorPattern: readStr(input.context, 'lastErrorPattern', ''),
  });

  const resources =
    input.toolResources && input.toolResources.length > 0
      ? input.toolResources.slice(0, 3).map((r) => ({
          title: r.title,
          grade: r.grade || grade,
          reasonVi: `Học liệu khớp chuyên đề "${focusTopicVi}" trong thư viện hệ thống.`,
        }))
      : [
          {
            title: `Chuyên đề trọng tâm ${focusTopicVi} (${grade})`,
            grade,
            reasonVi: `Phù hợp cho ${station} nhằm củng cố kỹ năng nền tảng và hạ trợ lực.`,
          },
        ];

  return {
    studentDisplayName,
    zpdStationLabelVi: station,
    focusTopicVi,
    summaryVi: `Lộ trình ZPD 3 bước dành cho ${studentDisplayName} tại ${station} (mức làm chủ ${masteryScore}/100) cho chuyên đề ${focusTopicVi}.`,
    recommendedResources: resources,
    practicePlanStepsVi: [
      'Bước 1 (Khởi động 10 phút): Ôn nhanh công thức trọng tâm và tự giải Câu 1 mức nền tảng.',
      'Bước 2 (Đúng vùng ZPD 15 phút): Giải Câu 2 với tối đa Trợ lực Nấc 1 nếu cần định hướng.',
      'Bước 3 (Hạ trợ lực 10 phút): Tự giải 1 bài tương tự khóa gợi ý (TL0) để xác nhận làm chủ bền vững.',
    ],
    worksheetPreviewVi: worksheet.text.slice(0, 900),
    toolsUsed: input.toolsUsed && input.toolsUsed.length > 0 ? input.toolsUsed : ['generate_adaptive_worksheet_tool'],
  };
}

export function runDeterministicAgentFallback<T extends AgentTaskType>(
  input: DeterministicFallbackInput & { taskType: T }
): AgentOutputByTask[T] {
  let raw: unknown;
  switch (input.taskType) {
    case 'classify_upgrade_proposal':
      raw = fallbackClassifyProposal(input.prompt);
      break;
    case 'extract_math_problem_structure':
      raw = fallbackExtractMathProblem(input.prompt, input.context);
      break;
    case 'generate_zalo_parent_summary':
      raw = fallbackZaloParentSummary(input.prompt, input.context);
      break;
    case 'score_essay_rubric_draft':
      raw = fallbackScoreEssayRubric(input.prompt, input.context);
      break;
    case 'zpd_study_planner_agent':
      raw = fallbackZpdStudyPlanner(input);
      break;
    default:
      raw = fallbackClassifyProposal(input.prompt);
  }
  return sanitizeOutputRecursive(raw as AgentOutputByTask[T], input.audienceRole);
}
