/**
 * Pure TypeScript Tool Declarations & Row-Level Authorized Tool Executor
 * for Group C Multi-Step AI Agent (`zpd_study_planner_agent`).
 * 100% Web Standard — parameterized D1 SQL or Express store adapter, zero raw string interpolation.
 */

import { generateDeterministicZpdWorksheet } from '../../core/domain/zpdWorksheetEngine';

export interface AgentActorContext {
  authenticated: boolean;
  email: string;
  displayName: string;
  role: 'superadmin' | 'admin' | 'teacher' | 'student' | 'parent' | 'guest';
}

export interface AgentD1Like {
  prepare(query: string): {
    bind(...values: unknown[]): {
      first<T = Record<string, unknown>>(): Promise<T | null>;
      all<T = Record<string, unknown>>(): Promise<{ results?: T[]; success: boolean }>;
      run(): Promise<{ success: boolean }>;
    };
  };
}

export interface AgentToolDataAdapter {
  db?: AgentD1Like;
  readLocalZpdMastery?: (studentEmail: string) => Array<{
    studentEmail: string;
    studentName: string;
    grade: string;
    topicLabel: string;
    masteryScore: number;
    zpdZone: string;
  }>;
  searchLocalLibraryResources?: (
    grade: string,
    keyword: string
  ) => Array<{ id: string; title: string; grade: string; topic: string }>;
}

export interface ToolExecutionOutcome {
  ok: boolean;
  toolName: string;
  permissionDenied?: boolean;
  data: Record<string, unknown>;
}

export const AGENT_FUNCTION_DECLARATIONS = [
  {
    name: 'get_student_zpd_mastery',
    description:
      'Tra cứu lịch sử điểm làm chủ ZPD gần nhất của một học sinh theo email. Chỉ cho phép đọc dữ liệu đúng quyền hạn.',
    parameters: {
      type: 'OBJECT',
      properties: {
        studentEmail: {
          type: 'STRING',
          description: 'Email của học sinh cần tra cứu lộ trình ZPD.',
        },
      },
      required: ['studentEmail'],
    },
  },
  {
    name: 'search_library_resources',
    description: 'Tìm tối đa 5 học liệu / chuyên đề Toán GDPT 2018 phù hợp theo khối lớp và từ khóa chủ đề.',
    parameters: {
      type: 'OBJECT',
      properties: {
        grade: { type: 'STRING', description: 'Khối lớp, ví dụ: Lớp 9, Lớp 12 hoặc all' },
        topicKeyword: { type: 'STRING', description: 'Từ khóa chủ đề Toán học' },
      },
      required: ['topicKeyword'],
    },
  },
  {
    name: 'generate_adaptive_worksheet_tool',
    description: 'Sinh phiếu bài tập thích ứng 3 bậc (Code Thuần GDPT 2018) dựa trên mức làm chủ ZPD hiện tại.',
    parameters: {
      type: 'OBJECT',
      properties: {
        studentName: { type: 'STRING' },
        grade: { type: 'STRING' },
        topicLabel: { type: 'STRING' },
        masteryScore: { type: 'NUMBER' },
      },
      required: ['studentName', 'grade', 'topicLabel', 'masteryScore'],
    },
  },
];

function isStaffOrAdmin(role: AgentActorContext['role']): boolean {
  return role === 'superadmin' || role === 'admin' || role === 'teacher';
}

/**
 * Row-Level Authorization Check:
 * - Teachers, Admins, Superadmins can query any student in their center.
 * - Students / Parents can ONLY query records strictly matching their own authenticated email.
 * - Unauthenticated guests cannot read private student rows.
 */
export function verifyStudentRowAccess(
  actor: AgentActorContext,
  requestedStudentEmail: string
): { allowed: boolean; reason?: string } {
  const target = requestedStudentEmail.trim().toLowerCase();
  if (!target) {
    return { allowed: false, reason: 'Thiếu email học sinh mục tiêu.' };
  }
  if (isStaffOrAdmin(actor.role)) {
    return { allowed: true };
  }
  if (!actor.authenticated || !actor.email) {
    return { allowed: false, reason: 'Yêu cầu đăng nhập để tra cứu hồ sơ học tập cá nhân.' };
  }
  if (actor.email.trim().toLowerCase() !== target) {
    return {
      allowed: false,
      reason: 'Row-level Authorization: Không được phép đọc dữ liệu học tập của học sinh khác.',
    };
  }
  return { allowed: true };
}

export async function executeAuthorizedAgentTool(
  toolName: string,
  args: Record<string, unknown>,
  actor: AgentActorContext,
  adapter: AgentToolDataAdapter
): Promise<ToolExecutionOutcome> {
  if (toolName === 'get_student_zpd_mastery') {
    const requestedEmail = typeof args.studentEmail === 'string' ? args.studentEmail.trim().toLowerCase() : '';
    const authCheck = verifyStudentRowAccess(actor, requestedEmail);
    if (!authCheck.allowed) {
      return {
        ok: false,
        toolName,
        permissionDenied: true,
        data: { error: authCheck.reason || 'PERMISSION_DENIED' },
      };
    }

    if (adapter.db) {
      try {
        const res = await adapter.db
          .prepare(
            `SELECT student_email, student_name, grade, topic_label, mastery_score, zpd_zone, updated_at
             FROM tks_zpd_mastery
             WHERE lower(student_email) = ?
             ORDER BY updated_at DESC
             LIMIT 5`
          )
          .bind(requestedEmail)
          .all<Record<string, unknown>>();
        const rows = Array.isArray(res.results) ? res.results : [];
        return {
          ok: true,
          toolName,
          data: {
            studentEmail: requestedEmail,
            recordsCount: rows.length,
            records: rows.map((r) => ({
              studentName: String(r.student_name || ''),
              grade: String(r.grade || ''),
              topicLabel: String(r.topic_label || ''),
              masteryScore: Number(r.mastery_score ?? 65),
              zpdStation:
                Number(r.mastery_score ?? 65) >= 82
                  ? 'Trạm Thử thách'
                  : Number(r.mastery_score ?? 65) >= 48
                  ? 'Trạm Chinh phục'
                  : 'Trạm Khởi động',
            })),
          },
        };
      } catch {
        return { ok: true, toolName, data: { studentEmail: requestedEmail, recordsCount: 0, records: [] } };
      }
    }

    if (adapter.readLocalZpdMastery) {
      const localRows = adapter.readLocalZpdMastery(requestedEmail).slice(0, 5);
      return {
        ok: true,
        toolName,
        data: {
          studentEmail: requestedEmail,
          recordsCount: localRows.length,
          records: localRows.map((r) => ({
            studentName: r.studentName,
            grade: r.grade,
            topicLabel: r.topicLabel,
            masteryScore: r.masteryScore,
            zpdStation:
              r.masteryScore >= 82
                ? 'Trạm Thử thách'
                : r.masteryScore >= 48
                ? 'Trạm Chinh phục'
                : 'Trạm Khởi động',
          })),
        },
      };
    }

    return { ok: true, toolName, data: { studentEmail: requestedEmail, recordsCount: 0, records: [] } };
  }

  if (toolName === 'search_library_resources') {
    const grade = typeof args.grade === 'string' ? args.grade.trim().slice(0, 32) : 'all';
    const keyword = typeof args.topicKeyword === 'string' ? args.topicKeyword.trim().slice(0, 80) : '';
    const likePattern = `%${keyword.replace(/[%_]/g, '')}%`;

    if (adapter.db) {
      try {
        const res = await adapter.db
          .prepare(
            `SELECT id, title, grade, subject_topic
             FROM tks_library_resources
             WHERE is_published = 1
               AND (title LIKE ? OR subject_topic LIKE ?)
             ORDER BY updated_at DESC
             LIMIT 5`
          )
          .bind(likePattern, likePattern)
          .all<Record<string, unknown>>();
        const rows = Array.isArray(res.results) ? res.results : [];
        return {
          ok: true,
          toolName,
          data: {
            resources: rows.map((r) => ({
              id: String(r.id || ''),
              title: String(r.title || ''),
              grade: String(r.grade || grade),
              topic: String(r.subject_topic || keyword),
            })),
          },
        };
      } catch {
        return { ok: true, toolName, data: { resources: [] } };
      }
    }

    if (adapter.searchLocalLibraryResources) {
      const rows = adapter.searchLocalLibraryResources(grade, keyword).slice(0, 5);
      return { ok: true, toolName, data: { resources: rows } };
    }

    return { ok: true, toolName, data: { resources: [] } };
  }

  if (toolName === 'generate_adaptive_worksheet_tool') {
    const studentName = typeof args.studentName === 'string' ? args.studentName.trim().slice(0, 80) : 'Học sinh';
    const grade = typeof args.grade === 'string' ? args.grade.trim().slice(0, 32) : 'Lớp 9';
    const topicLabel = typeof args.topicLabel === 'string' ? args.topicLabel.trim().slice(0, 100) : 'Phương trình bậc hai';
    const masteryScore =
      typeof args.masteryScore === 'number' && Number.isFinite(args.masteryScore)
        ? Math.max(0, Math.min(100, Math.round(args.masteryScore)))
        : 65;

    const result = generateDeterministicZpdWorksheet({
      studentName,
      grade,
      topicLabel,
      masteryScore,
    });

    return {
      ok: true,
      toolName,
      data: {
        matchedTopicKey: result.matchedTopicKey,
        questionCount: result.questionCount,
        worksheetText: result.text.slice(0, 900),
      },
    };
  }

  return {
    ok: false,
    toolName,
    data: { error: `Unknown tool: ${toolName}` },
  };
}
