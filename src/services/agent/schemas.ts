/**
 * Strict JSON Schemas & Runtime Validators for Group B (Single-Call JSON)
 * and Group C (Multi-Step Tool-Calling Agent) tasks.
 * 100% Web Standard TypeScript — zero Node.js built-ins.
 */

import type { AiModuleKey } from '../../core/policy/aiGovernancePolicy';

export type AgentTaskGroup = 'group_b_single_call' | 'group_c_agent';

export type AgentTaskType =
  | 'classify_upgrade_proposal'
  | 'extract_math_problem_structure'
  | 'generate_zalo_parent_summary'
  | 'score_essay_rubric_draft'
  | 'zpd_study_planner_agent';

export interface AgentTaskDescriptor {
  taskType: AgentTaskType;
  taskGroup: AgentTaskGroup;
  mappedPolicyModule: AiModuleKey;
  labelVi: string;
  cacheTtlSec: number;
  requiresStaffRole: boolean;
  systemInstruction: string;
  responseSchema: Record<string, unknown>;
}

export interface ClassifyUpgradeProposalOutput {
  category: 'pedagogy_zpd' | 'classroom_realtime' | 'exam_studio' | 'erp_finance' | 'ui_ux' | 'infrastructure';
  priority: 'low' | 'medium' | 'high' | 'critical';
  estimatedEffort: 'small' | 'medium' | 'large';
  summaryVi: string;
  actionChecklist: string[];
}

export interface ExtractMathProblemOutput {
  gradeLevel: string;
  topicLabelVi: string;
  problemKind: 'algebra' | 'geometry_3d' | 'calculus' | 'probability' | 'arithmetic';
  solidKind?: string;
  detectedParameters: string[];
  scaffoldStepsVi: [string, string, string];
  keyFormulaLatex: string;
}

export interface ZaloParentSummaryOutput {
  headlineVi: string;
  progressHighlightsVi: string[];
  zpdStationLabelVi: 'Trạm Khởi động' | 'Trạm Chinh phục' | 'Trạm Thử thách';
  homeSupportTipVi: string;
  zaloMessageText: string;
}

export interface ScoreEssayRubricOutput {
  suggestedScore: number;
  maxScore: number;
  teacherReviewRequired: true;
  rubricBreakdown: Array<{
    criterionVi: string;
    points: number;
    maxPoints: number;
    commentVi: string;
  }>;
  constructiveFeedbackVi: string;
}

export interface ZpdStudyPlanAgentOutput {
  studentDisplayName: string;
  zpdStationLabelVi: 'Trạm Khởi động' | 'Trạm Chinh phục' | 'Trạm Thử thách';
  focusTopicVi: string;
  summaryVi: string;
  recommendedResources: Array<{ title: string; grade: string; reasonVi: string }>;
  practicePlanStepsVi: string[];
  worksheetPreviewVi: string;
  toolsUsed: string[];
}

export type AgentOutputByTask = {
  classify_upgrade_proposal: ClassifyUpgradeProposalOutput;
  extract_math_problem_structure: ExtractMathProblemOutput;
  generate_zalo_parent_summary: ZaloParentSummaryOutput;
  score_essay_rubric_draft: ScoreEssayRubricOutput;
  zpd_study_planner_agent: ZpdStudyPlanAgentOutput;
};

export const AGENT_TASK_DESCRIPTORS: Record<AgentTaskType, AgentTaskDescriptor> = {
  classify_upgrade_proposal: {
    taskType: 'classify_upgrade_proposal',
    taskGroup: 'group_b_single_call',
    mappedPolicyModule: 'handbook',
    labelVi: 'Phân loại Đề xuất Nâng cấp (JSON Schema)',
    cacheTtlSec: 900,
    requiresStaffRole: false,
    systemInstruction:
      'Bạn là kiến trúc sư hệ thống Toán Học Khai Sáng. Phân loại đề xuất nâng cấp của giáo viên/học sinh thành JSON chuẩn theo schema. Không bao giờ dùng từ "Giàn giáo" (dùng "Trợ lực — Hạ trợ lực"). Chỉ trả về JSON hợp lệ.',
    responseSchema: {
      type: 'OBJECT',
      properties: {
        category: {
          type: 'STRING',
          enum: ['pedagogy_zpd', 'classroom_realtime', 'exam_studio', 'erp_finance', 'ui_ux', 'infrastructure'],
        },
        priority: { type: 'STRING', enum: ['low', 'medium', 'high', 'critical'] },
        estimatedEffort: { type: 'STRING', enum: ['small', 'medium', 'large'] },
        summaryVi: { type: 'STRING' },
        actionChecklist: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: ['category', 'priority', 'estimatedEffort', 'summaryVi', 'actionChecklist'],
    },
  },

  extract_math_problem_structure: {
    taskType: 'extract_math_problem_structure',
    taskGroup: 'group_b_single_call',
    mappedPolicyModule: 'spatial3d',
    labelVi: 'Trích xuất Cấu trúc Đề Toán & 3 nấc Trợ lực',
    cacheTtlSec: 1200,
    requiresStaffRole: false,
    systemInstruction:
      'Bạn là chuyên gia sư phạm Toán học GDPT 2018 theo ZPD (Lev Vygotsky). Trích xuất cấu trúc bài toán và tạo đúng 3 nấc Trợ lực — Hạ trợ lực (Nấc 1: Nhận diện dữ kiện, Nấc 2: Gợi chiến lược/đường phụ, Nấc 3: Chốt kiểm chứng). Tuyệt đối không dùng từ "Giàn giáo" hay nhãn kỳ thị. Chỉ trả về JSON.',
    responseSchema: {
      type: 'OBJECT',
      properties: {
        gradeLevel: { type: 'STRING' },
        topicLabelVi: { type: 'STRING' },
        problemKind: {
          type: 'STRING',
          enum: ['algebra', 'geometry_3d', 'calculus', 'probability', 'arithmetic'],
        },
        solidKind: { type: 'STRING' },
        detectedParameters: { type: 'ARRAY', items: { type: 'STRING' } },
        scaffoldStepsVi: { type: 'ARRAY', items: { type: 'STRING' } },
        keyFormulaLatex: { type: 'STRING' },
      },
      required: ['gradeLevel', 'topicLabelVi', 'problemKind', 'detectedParameters', 'scaffoldStepsVi', 'keyFormulaLatex'],
    },
  },

  generate_zalo_parent_summary: {
    taskType: 'generate_zalo_parent_summary',
    taskGroup: 'group_b_single_call',
    mappedPolicyModule: 'liveClipsDigest',
    labelVi: 'Soạn Bản tin Zalo Phụ huynh (Anti-Stigma)',
    cacheTtlSec: 600,
    requiresStaffRole: false,
    systemInstruction:
      'Bạn là cố vấn học thuật Toán Học Khai Sáng. Soạn bản tin Zalo ngắn gọn, ấm áp gửi phụ huynh. BẮT BUỘC dùng cặp thuật ngữ Trợ lực — Hạ trợ lực và tên trạm tích cực (Trạm Khởi động / Trạm Chinh phục / Trạm Thử thách). TUYỆT ĐỐI CẤM từ "Bế tắc", "Nhóm yếu", "Giàn giáo". Chỉ trả về JSON.',
    responseSchema: {
      type: 'OBJECT',
      properties: {
        headlineVi: { type: 'STRING' },
        progressHighlightsVi: { type: 'ARRAY', items: { type: 'STRING' } },
        zpdStationLabelVi: {
          type: 'STRING',
          enum: ['Trạm Khởi động', 'Trạm Chinh phục', 'Trạm Thử thách'],
        },
        homeSupportTipVi: { type: 'STRING' },
        zaloMessageText: { type: 'STRING' },
      },
      required: ['headlineVi', 'progressHighlightsVi', 'zpdStationLabelVi', 'homeSupportTipVi', 'zaloMessageText'],
    },
  },

  score_essay_rubric_draft: {
    taskType: 'score_essay_rubric_draft',
    taskGroup: 'group_b_single_call',
    mappedPolicyModule: 'tutor',
    labelVi: 'Gợi ý Chấm điểm Tự luận theo Rubric (Nháp)',
    cacheTtlSec: 300,
    requiresStaffRole: true,
    systemInstruction:
      'Bạn là trợ lý chấm bài nháp cho giáo viên Toán. Chấm gợi ý từng bước theo rubric minh bạch, luôn đặt teacherReviewRequired = true để giáo viên duyệt cuối cùng. Không dùng từ "Giàn giáo". Chỉ trả về JSON.',
    responseSchema: {
      type: 'OBJECT',
      properties: {
        suggestedScore: { type: 'NUMBER' },
        maxScore: { type: 'NUMBER' },
        teacherReviewRequired: { type: 'BOOLEAN' },
        rubricBreakdown: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              criterionVi: { type: 'STRING' },
              points: { type: 'NUMBER' },
              maxPoints: { type: 'NUMBER' },
              commentVi: { type: 'STRING' },
            },
            required: ['criterionVi', 'points', 'maxPoints', 'commentVi'],
          },
        },
        constructiveFeedbackVi: { type: 'STRING' },
      },
      required: ['suggestedScore', 'maxScore', 'teacherReviewRequired', 'rubricBreakdown', 'constructiveFeedbackVi'],
    },
  },

  zpd_study_planner_agent: {
    taskType: 'zpd_study_planner_agent',
    taskGroup: 'group_c_agent',
    mappedPolicyModule: 'adaptiveWorksheet',
    labelVi: 'AI Agent Lập Lộ trình ZPD Đa bước (Tool Calling)',
    cacheTtlSec: 300,
    requiresStaffRole: false,
    systemInstruction:
      'Bạn là AI Agent Sư phạm ZPD của Toán Học Khai Sáng. Hãy sử dụng các công cụ (tools) được cấp để tra cứu dữ liệu làm chủ ZPD của học sinh, tìm học liệu thư viện phù hợp và sinh phiếu bài tập thích ứng, sau đó tổng hợp lộ trình JSON chuẩn. Tuân thủ nghiêm ngặt thuật ngữ Trợ lực — Hạ trợ lực và tên trạm tích cực (Trạm Khởi động / Trạm Chinh phục / Trạm Thử thách).',
    responseSchema: {
      type: 'OBJECT',
      properties: {
        studentDisplayName: { type: 'STRING' },
        zpdStationLabelVi: {
          type: 'STRING',
          enum: ['Trạm Khởi động', 'Trạm Chinh phục', 'Trạm Thử thách'],
        },
        focusTopicVi: { type: 'STRING' },
        summaryVi: { type: 'STRING' },
        recommendedResources: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              title: { type: 'STRING' },
              grade: { type: 'STRING' },
              reasonVi: { type: 'STRING' },
            },
            required: ['title', 'grade', 'reasonVi'],
          },
        },
        practicePlanStepsVi: { type: 'ARRAY', items: { type: 'STRING' } },
        worksheetPreviewVi: { type: 'STRING' },
        toolsUsed: { type: 'ARRAY', items: { type: 'STRING' } },
      },
      required: [
        'studentDisplayName',
        'zpdStationLabelVi',
        'focusTopicVi',
        'summaryVi',
        'recommendedResources',
        'practicePlanStepsVi',
        'worksheetPreviewVi',
        'toolsUsed',
      ],
    },
  },
};

export function isValidAgentTaskType(raw: unknown): raw is AgentTaskType {
  return typeof raw === 'string' && Object.prototype.hasOwnProperty.call(AGENT_TASK_DESCRIPTORS, raw);
}

/**
 * Runtime structural validator for Gemini JSON output so malformed or hallucinated JSON
 * triggers Graceful Fallback immediately rather than leaking broken payloads to the client.
 */
export function validateAgentOutput(taskType: AgentTaskType, raw: unknown): boolean {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const obj = raw as Record<string, unknown>;

  switch (taskType) {
    case 'classify_upgrade_proposal':
      return (
        typeof obj.category === 'string' &&
        typeof obj.priority === 'string' &&
        typeof obj.estimatedEffort === 'string' &&
        typeof obj.summaryVi === 'string' &&
        Array.isArray(obj.actionChecklist) &&
        obj.actionChecklist.every((x) => typeof x === 'string')
      );

    case 'extract_math_problem_structure':
      return (
        typeof obj.gradeLevel === 'string' &&
        typeof obj.topicLabelVi === 'string' &&
        typeof obj.problemKind === 'string' &&
        Array.isArray(obj.detectedParameters) &&
        Array.isArray(obj.scaffoldStepsVi) &&
        obj.scaffoldStepsVi.length >= 3 &&
        typeof obj.keyFormulaLatex === 'string'
      );

    case 'generate_zalo_parent_summary':
      return (
        typeof obj.headlineVi === 'string' &&
        Array.isArray(obj.progressHighlightsVi) &&
        typeof obj.zpdStationLabelVi === 'string' &&
        typeof obj.homeSupportTipVi === 'string' &&
        typeof obj.zaloMessageText === 'string'
      );

    case 'score_essay_rubric_draft':
      return (
        typeof obj.suggestedScore === 'number' &&
        Number.isFinite(obj.suggestedScore) &&
        typeof obj.maxScore === 'number' &&
        Array.isArray(obj.rubricBreakdown) &&
        typeof obj.constructiveFeedbackVi === 'string'
      );

    case 'zpd_study_planner_agent':
      return (
        typeof obj.studentDisplayName === 'string' &&
        typeof obj.zpdStationLabelVi === 'string' &&
        typeof obj.focusTopicVi === 'string' &&
        typeof obj.summaryVi === 'string' &&
        Array.isArray(obj.recommendedResources) &&
        Array.isArray(obj.practicePlanStepsVi) &&
        typeof obj.worksheetPreviewVi === 'string' &&
        Array.isArray(obj.toolsUsed)
      );

    default:
      return false;
  }
}
