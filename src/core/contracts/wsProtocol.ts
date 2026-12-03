/**
 * Centralized Pure Web-Standard WebSocket Protocol Validator (/ws/zpd-whiteboard)
 * 0 LLM SDK imports, 0 Node built-ins, < 1ms validation at DO / server boundary.
 *
 * Maintains 100% backward compatibility with existing events while validating new v2.0 events:
 * - whiteboard:add_stroke_batch (plus legacy whiteboard:add_stroke / whiteboard:stroke_add)
 * - zpd:telemetry
 * - zpd:teacher_action (MARK_HELPED | PUSH_REMEDIAL | PAIR_PEER | MOVE_GROUP | UPDATE_THRESHOLDS)
 * - twin:assign / twin:submit
 * - question:peer_hint_approve
 * - principal:whisper (plus legacy principal:whisper_send)
 */

import type {
  RadarStatus,
  ScaffoldLevel,
  SelfFeel,
  TwinStatus,
  ZpdThresholds,
} from '../domain/zpdTransitionEngine';
import type { TwinTemplateId } from '../domain/twinProblemGenerator';

export type CalculatorGateMode = 'FREE' | 'AFTER_ALGEBRA_STEP' | 'LOCKED';
export type ClassroomPhase = 'warmup' | 'practice' | 'wrapup';
export type AudioMode = 'google_meet_only' | 'zpd_cluster_sfu';
export type TeacherCursorBlockId =
  | 'problem'
  | 'graph'
  | 'whiteboard'
  | 'geometry3d'
  | 'calculator'
  | 'bridge';

export interface TeacherCursorPayload {
  blockId: TeacherCursorBlockId;
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
  isActive: boolean;
  timestampMs: number;
}

export interface AudioModeSwitchPayload {
  audioMode: AudioMode;
  switchedBy?: string;
  timestampMs: number;
}

export interface StageSyncConfigPayload {
  showTeacherPiP: boolean;
  showSandboxQr: boolean;
  publicWatchUrl: string | null;
}

export type ZpdTeacherActionType =
  | 'MARK_HELPED'
  | 'PUSH_REMEDIAL'
  | 'PAIR_PEER'
  | 'MOVE_GROUP'
  | 'UPDATE_THRESHOLDS';

export interface ZpdTelemetryPayload {
  studentId: string;
  displayName?: string;
  groupId?: string;
  online?: boolean;
  disconnectedSec?: number;
  tabBlurredSec?: number;
  currentProblemId?: string;
  stepIndex?: number;
  totalSteps?: number;
  targetStepDurationSec?: number;
  scaffoldLevel?: ScaffoldLevel;
  hintsUsedInStep?: number;
  lastHintAt?: number | null;
  previousHintAt?: number | null;
  lastScratchpadEditAt?: number | null;
  lastActiveAt?: number;
  stepStartedAt?: number;
  consecutiveErrors?: number;
  selfFeel?: SelfFeel;
  helpRequested?: boolean;
  twinStatus?: TwinStatus;
  completionRatioToTarget?: number | null;
  lastStepPassedAt?: number | null;
  previousStatus?: RadarStatus | null;
}

export interface ZpdTeacherActionPayload {
  action: ZpdTeacherActionType;
  studentId?: string;
  targetGroupId?: string;
  peerStudentId?: string;
  graceDurationSec?: number;
  thresholds?: Partial<ZpdThresholds>;
}

export interface TwinAssignPayload {
  studentId: string;
  sourceTemplateId?: TwinTemplateId;
  boardId?: string;
  seed?: number;
}

export interface TwinSubmitPayload {
  studentId: string;
  problemId: string;
  answerLatex: string;
  verifiedByComputeEngine?: boolean;
  usedScaffoldLevel?: ScaffoldLevel;
}

export interface WsValidationSuccess {
  ok: true;
  type: string;
  payload: Record<string, unknown>;
}

export interface WsValidationFailure {
  ok: false;
  code:
    | 'INVALID_JSON'
    | 'INVALID_ENVELOPE'
    | 'UNKNOWN_EVENT'
    | 'INVALID_PAYLOAD'
    | 'PAYLOAD_TOO_LARGE';
  message: string;
}

export type WsValidationResult = WsValidationSuccess | WsValidationFailure;

const ALLOWED_WS_EVENT_TYPES = new Set<string>([
  'presence:identify',
  'session:hydrate',
  'classroom:patch',
  'distribution:update',
  'distribution:replace_all',
  'broadcast:update',
  'whiteboard:add_stroke',
  'whiteboard:stroke_add',
  'whiteboard:add_stroke_batch',
  'whiteboard:add_note',
  'whiteboard:note_add',
  'whiteboard:replace_board',
  'whiteboard:board_replace',
  'whiteboard:undo',
  'whiteboard:clear',
  'geometry3d:sync',
  'calc:keystroke',
  'audio:route',
  'sfu:track_announce',
  'sfu:track_remove',
  'hand:toggle',
  'mic:teacher_set_policy',
  'mic:teacher_mute_all',
  'mic:teacher_grant_student',
  'mic:teacher_revoke_student',
  'mic:teacher_reset_emergency',
  'mic:student_raise_hand',
  'mic:student_lower_hand',
  'mic:student_trigger_emergency',
  'question:submit',
  'question:route',
  'question:resolve',
  'question:mark_read',
  'question:upvote',
  'question:peer_hint',
  'question:peer_hint_approve',
  'enrollment:submit',
  'enrollment:approve',
  'report:update',
  'workspace:spotlight',
  'principal:whisper',
  'principal:whisper_send',
  'webrtc:signal',
  'ws:ping',
  'ping',
  // v2.0 ZPD Radar & Twin Problem namespace
  'zpd:telemetry',
  'zpd:teacher_action',
  'twin:assign',
  'twin:submit',
  // Clean Stage, Laser Pointer & Hybrid Audio Protocol namespace
  'teacher:cursor',
  'audio:mode_switch',
  'stage:sync_config',
]);

const ALLOWED_TEACHER_ACTIONS = new Set<ZpdTeacherActionType>([
  'MARK_HELPED',
  'PUSH_REMEDIAL',
  'PAIR_PEER',
  'MOVE_GROUP',
  'UPDATE_THRESHOLDS',
]);

const ALLOWED_SELF_FEEL = new Set<string>(['EASY', 'JUST_RIGHT', 'OVERLOADED']);
const ALLOWED_TWIN_STATUS = new Set<string>(['NONE', 'PENDING', 'PASSED']);
const ALLOWED_CALC_GATE = new Set<string>(['FREE', 'AFTER_ALGEBRA_STEP', 'LOCKED']);
const ALLOWED_PHASES = new Set<string>(['warmup', 'practice', 'wrapup']);
const ALLOWED_AUDIO_MODES = new Set<string>(['google_meet_only', 'zpd_cluster_sfu']);
const ALLOWED_CURSOR_BLOCKS = new Set<string>([
  'problem',
  'graph',
  'whiteboard',
  'geometry3d',
  'calculator',
  'bridge',
]);

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function isNonEmptyString(val: unknown, maxLen = 2000): val is string {
  return typeof val === 'string' && val.trim().length > 0 && val.length <= maxLen;
}

function isFiniteNum(val: unknown): val is number {
  return typeof val === 'number' && Number.isFinite(val);
}

function validateStrokeObject(raw: unknown): boolean {
  if (!isRecord(raw)) return false;
  if (!isNonEmptyString(raw.id, 128)) return false;
  if (!isNonEmptyString(raw.tool, 32)) return false;
  if (!Array.isArray(raw.points) || raw.points.length === 0 || raw.points.length > 4000) {
    return false;
  }
  const first = raw.points[0];
  if (!isRecord(first) || !isFiniteNum(first.x) || !isFiniteNum(first.y)) {
    return false;
  }
  return true;
}

export function validateClientWsMessage(rawInput: string | unknown): WsValidationResult {
  let parsed: unknown = rawInput;
  if (typeof rawInput === 'string') {
    if (rawInput.length > 512_000) {
      return {
        ok: false,
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Gói tin WebSocket vượt quá giới hạn 512KB.',
      };
    }
    try {
      parsed = JSON.parse(rawInput);
    } catch {
      return {
        ok: false,
        code: 'INVALID_JSON',
        message: 'Thông điệp WebSocket không phải JSON hợp lệ.',
      };
    }
  }

  if (!isRecord(parsed) || !isNonEmptyString(parsed.type, 80)) {
    return {
      ok: false,
      code: 'INVALID_ENVELOPE',
      message: 'Thiếu trường "type" hợp lệ trong gói tin WebSocket.',
    };
  }

  const eventType = parsed.type.trim();
  if (!ALLOWED_WS_EVENT_TYPES.has(eventType)) {
    return {
      ok: false,
      code: 'UNKNOWN_EVENT',
      message: `Sự kiện WebSocket "${eventType}" không được hỗ trợ.`,
    };
  }

  const payload: Record<string, unknown> = isRecord(parsed.payload) ? parsed.payload : {};

  switch (eventType) {
    case 'whiteboard:add_stroke':
    case 'whiteboard:stroke_add': {
      if (!isNonEmptyString(payload.boardId, 64) || !validateStrokeObject(payload.stroke)) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'Gói nét vẽ bảng trắng thiếu boardId hoặc cấu trúc stroke không hợp lệ.',
        };
      }
      break;
    }

    case 'whiteboard:add_stroke_batch': {
      if (
        !isNonEmptyString(payload.boardId, 64) ||
        !Array.isArray(payload.strokes) ||
        payload.strokes.length === 0 ||
        payload.strokes.length > 100
      ) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'Gói whiteboard:add_stroke_batch cần boardId và mảng 1..100 strokes hợp lệ.',
        };
      }
      for (const stroke of payload.strokes) {
        if (!validateStrokeObject(stroke)) {
          return {
            ok: false,
            code: 'INVALID_PAYLOAD',
            message: 'Một phần tử trong whiteboard:add_stroke_batch không đúng cấu trúc stroke.',
          };
        }
      }
      break;
    }

    case 'zpd:telemetry': {
      if (!isNonEmptyString(payload.studentId, 128)) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'Sự kiện zpd:telemetry bắt buộc có studentId.',
        };
      }
      if (
        payload.scaffoldLevel !== undefined &&
        (!isFiniteNum(payload.scaffoldLevel) ||
          payload.scaffoldLevel < 0 ||
          payload.scaffoldLevel > 3)
      ) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'scaffoldLevel phải nằm trong khoảng 0..3.',
        };
      }
      if (
        payload.selfFeel !== undefined &&
        payload.selfFeel !== null &&
        (typeof payload.selfFeel !== 'string' || !ALLOWED_SELF_FEEL.has(payload.selfFeel))
      ) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'selfFeel phải là EASY | JUST_RIGHT | OVERLOADED | null.',
        };
      }
      if (
        payload.twinStatus !== undefined &&
        (typeof payload.twinStatus !== 'string' || !ALLOWED_TWIN_STATUS.has(payload.twinStatus))
      ) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'twinStatus phải là NONE | PENDING | PASSED.',
        };
      }
      break;
    }

    case 'zpd:teacher_action': {
      const action = payload.action;
      if (typeof action !== 'string' || !ALLOWED_TEACHER_ACTIONS.has(action as ZpdTeacherActionType)) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'zpd:teacher_action yêu cầu action thuộc MARK_HELPED | PUSH_REMEDIAL | PAIR_PEER | MOVE_GROUP | UPDATE_THRESHOLDS.',
        };
      }
      if (action !== 'UPDATE_THRESHOLDS' && !isNonEmptyString(payload.studentId, 128)) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: `Hành động ${action} bắt buộc có studentId.`,
        };
      }
      break;
    }

    case 'twin:assign': {
      if (!isNonEmptyString(payload.studentId, 128)) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'twin:assign bắt buộc có studentId.',
        };
      }
      break;
    }

    case 'twin:submit': {
      if (
        !isNonEmptyString(payload.studentId, 128) ||
        !isNonEmptyString(payload.problemId, 128) ||
        typeof payload.answerLatex !== 'string'
      ) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'twin:submit bắt buộc có studentId, problemId và answerLatex.',
        };
      }
      break;
    }

    case 'principal:whisper':
    case 'principal:whisper_send': {
      if (!isNonEmptyString(payload.text, 1000)) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'Nội dung góp ý riêng của Ban Giám Hiệu không được để trống.',
        };
      }
      break;
    }

    case 'question:peer_hint_approve': {
      if (!isNonEmptyString(payload.questionId, 128) || !isNonEmptyString(payload.hintId, 128)) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'question:peer_hint_approve bắt buộc có questionId và hintId.',
        };
      }
      break;
    }

    case 'classroom:patch': {
      if (
        payload.calculatorGateMode !== undefined &&
        (typeof payload.calculatorGateMode !== 'string' ||
          !ALLOWED_CALC_GATE.has(payload.calculatorGateMode))
      ) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'calculatorGateMode phải là FREE | AFTER_ALGEBRA_STEP | LOCKED.',
        };
      }
      if (
        payload.classroomPhase !== undefined &&
        (typeof payload.classroomPhase !== 'string' || !ALLOWED_PHASES.has(payload.classroomPhase))
      ) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'classroomPhase phải là warmup | practice | wrapup.',
        };
      }
      break;
    }

    case 'teacher:cursor': {
      if (
        typeof payload.blockId !== 'string' ||
        !ALLOWED_CURSOR_BLOCKS.has(payload.blockId) ||
        !isFiniteNum(payload.x) ||
        !isFiniteNum(payload.y)
      ) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'teacher:cursor yêu cầu blockId hợp lệ và tọa độ x, y chuẩn hóa (0..1).',
        };
      }
      break;
    }

    case 'audio:mode_switch': {
      if (typeof payload.audioMode !== 'string' || !ALLOWED_AUDIO_MODES.has(payload.audioMode)) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'audio:mode_switch yêu cầu audioMode là google_meet_only hoặc zpd_cluster_sfu.',
        };
      }
      break;
    }

    case 'stage:sync_config': {
      if (
        payload.publicWatchUrl !== undefined &&
        payload.publicWatchUrl !== null &&
        typeof payload.publicWatchUrl !== 'string'
      ) {
        return {
          ok: false,
          code: 'INVALID_PAYLOAD',
          message: 'stage:sync_config yêu cầu publicWatchUrl hợp lệ hoặc null.',
        };
      }
      break;
    }

    default:
      break;
  }

  return {
    ok: true,
    type: eventType,
    payload,
  };
}
