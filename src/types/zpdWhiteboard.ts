import type { StudentZpdState, ZpdClassroomStudent, ZpdZone } from '../data/zpdClassroomData';

export type ClassroomRole = 'teacher' | 'student' | 'parent' | 'principal';

export type WhiteboardTool =
  | 'pen'
  | 'smart_pen'
  | 'highlighter'
  | 'line'
  | 'arrow'
  | 'rect'
  | 'circle'
  | 'triangle'
  | 'angle'
  | 'mindmap'
  | 'eraser';

export type WhiteboardGridStyle = 'dots' | 'grid' | 'axes' | 'blank';

export interface WhiteboardPoint {
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
}

export interface WhiteboardStroke {
  id: string;
  tool: WhiteboardTool;
  color: string;
  width: number;
  dashed?: boolean;
  points: WhiteboardPoint[];
  authorRole: 'teacher' | 'student';
  authorName: string;
  createdAt: number;
}

export interface WhiteboardNote {
  id: string;
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
  text: string;
  isFormula?: boolean;
  color: string;
  fontSize?: number;
  authorRole: 'teacher' | 'student';
  authorName: string;
  createdAt: number;
}

export interface WhiteboardMindmapNode {
  id: string;
  parentId: string | null;
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
  label: string;
  color: string;
  authorName: string;
  createdAt: number;
}

export interface WhiteboardPage {
  id: string;
  title: string;
  backgroundImageUrl?: string;
  driveSourceUrl?: string;
  gridStyle: WhiteboardGridStyle;
  strokes: WhiteboardStroke[];
  notes: WhiteboardNote[];
  mindmapNodes?: WhiteboardMindmapNode[];
}

export interface BoardWhiteboardData {
  strokes: WhiteboardStroke[];
  notes: WhiteboardNote[];
  mindmapNodes?: WhiteboardMindmapNode[];
  activePageIndex?: number;
  gridStyle?: WhiteboardGridStyle;
  backgroundImageUrl?: string;
  driveSourceUrl?: string;
  pages?: WhiteboardPage[];
}

export type DistributionTargetBoardId =
  | 'own'
  | 'board-1'
  | 'board-2'
  | 'board-3'
  | 'board-4'
  | 'bridge';

export interface ZpdDistributionRule {
  zpdLevel: StudentZpdState;
  targetBoardId: DistributionTargetBoardId;
  forcedTier: 'auto' | ZpdZone;
  minScaffoldLevel: 0 | 1 | 2 | 3;
  syncMode: 'follow-teacher' | 'independent';
  allowStudentDraw: boolean;
  broadcastNote: string;
}

export type ZpdDistributionMap = Record<StudentZpdState, ZpdDistributionRule>;

export type TeacherAudioTargetScope =
  | 'all'
  | 'board-1'
  | 'board-2'
  | 'board-3'
  | 'board-4'
  | 'bridge'
  | 'private';

export interface TeacherLiveBroadcastState {
  audioScope: TeacherAudioTargetScope;
  privateStudentId: string | null;
  cameraOn: boolean;
  micOn: boolean;
  screenSharing: boolean;
  pinnedQuestionId: string | null;
  pinnedBoardScope: 'private' | 'class' | 'bridge' | null;
}

export interface MediaQuestionItem {
  id: string;
  studentId: string;
  studentName: string;
  grade: string;
  boardId: string;
  text: string;
  imageDataUrl?: string;
  audioDataUrl?: string;
  status: 'pending' | 'presenting_private' | 'presenting_class' | 'presenting_shared' | 'resolved';
  readByTeacher?: boolean;
  teacherFeedback?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface ClassEnrollmentRequest {
  id: string;
  studentName: string;
  studentEmail?: string;
  grade: string;
  preferredTeacher: string;
  topicStuck: string;
  requestedSlot: string;
  assignedBoardId: 'board-1' | 'board-2' | 'board-3' | 'board-4';
  status: 'pending' | 'approved' | 'assigned_room';
  principalNote: string;
  createdAt: string;
}

export interface StudentSessionReport {
  studentId: string;
  studentName: string;
  grade: string;
  initialZpd: StudentZpdState;
  currentZpd: StudentZpdState;
  questionsAsked: number;
  questionsResolved: number;
  scaffoldUsed: number;
  computeEnginePassed: boolean;
  teacherWarmNote: string;
  nextPracticeSuggestion: string;
  boardSnapshotUrl?: string;
  boardSnapshotTitle?: string;
  updatedAt: string;
}

export interface ClassroomPeer {
  peerId: string;
  role: ClassroomRole;
  displayName: string;
  studentId?: string;
  zpdLevel?: StudentZpdState;
  mediaActive?: boolean;
  silentObserver?: boolean;
  joinedAt: string;
}

export interface CalcMirrorKeystroke {
  mirrorActive: boolean;
  teacherName: string;
  modelId: string;
  modelName: string;
  keyLabel: string;
  expression: string;
  resultText: string;
  angleMode: 'DEG' | 'RAD';
  sequence: string[];
  timestampMs: number;
}

export interface HandRaiseEntry {
  studentId: string;
  studentName: string;
  grade: string;
  boardId: string;
  raisedAtMs: number;
  reason?: string;
}

export interface ActiveEmergencySpeaker {
  studentId: string;
  studentName: string;
  grade: string;
  startedAtMs: number;
  expiresAtMs: number;
  reason?: string;
}

export interface MicGovernanceState {
  masterMuteStudents: boolean;
  allowedStudentIds: string[];
  handRaiseQueue: HandRaiseEntry[];
  emergencySpeaker: ActiveEmergencySpeaker | null;
  emergencyCooldownUntilByStudent: Record<string, number>;
  emergencyCooldownMinutes: number; // 0 = chỉ mở lại khi Giáo viên cấp phép
  emergencyMaxDurationSec: number; // Mặc định 20s tự trả mic về Thầy
  emergencyEnabled: boolean;
  lastEventNote: string;
}

export const DEFAULT_MIC_GOVERNANCE: MicGovernanceState = {
  masterMuteStudents: true,
  allowedStudentIds: [],
  handRaiseQueue: [],
  emergencySpeaker: null,
  emergencyCooldownUntilByStudent: {},
  emergencyCooldownMinutes: 5,
  emergencyMaxDurationSec: 20,
  emergencyEnabled: true,
  lastEventNote: 'Chế độ Trật tự: Học sinh giơ tay chờ Thầy cấp Mic (có 1 lượt Mic khẩn cấp).',
};

export interface SharedClassroomState {
  roomId: string;
  version: number;
  teacherName: string;
  focusedBoardId: string | null;
  bridgeActive: boolean;
  bridgeScaffoldStep: 0 | 1 | 2 | 3;
  slopeParam: number;
  interceptParam: number;
  tangentX: number;
  boardTiers: Record<string, ZpdZone>;
  zpdDistribution: ZpdDistributionMap;
  boardWhiteboards: Record<string, BoardWhiteboardData>;
  students: ZpdClassroomStudent[];
  liveBroadcast: TeacherLiveBroadcastState;
  micGovernance: MicGovernanceState;
  mediaQuestions: MediaQuestionItem[];
  classRequests: ClassEnrollmentRequest[];
  parentReports: Record<string, StudentSessionReport>;
  updatedAt: string;
}

export const DEFAULT_ZPD_DISTRIBUTION: ZpdDistributionMap = {
  independent: {
    zpdLevel: 'independent',
    targetBoardId: 'own',
    forcedTier: 'stretch',
    minScaffoldLevel: 0,
    syncMode: 'independent',
    allowStudentDraw: true,
    broadcastNote:
      'Nhóm Độc lập (Vùng hiện tại): Thử sức tầng Bước đệm mở rộng trên bảng lớp riêng và ghi lập luận lên bảng trắng.',
  },
  in_zpd: {
    zpdLevel: 'in_zpd',
    targetBoardId: 'own',
    forcedTier: 'zpd',
    minScaffoldLevel: 1,
    syncMode: 'follow-teacher',
    allowStudentDraw: true,
    broadcastNote:
      'Nhóm Vùng Phát Triển Gần (ZPD): Đồng bộ đồ thị & bảng viết cùng Giáo viên, mở sẵn Giàn giáo nấc 1/3.',
  },
  stuck: {
    zpdLevel: 'stuck',
    targetBoardId: 'bridge',
    forcedTier: 'zpd',
    minScaffoldLevel: 2,
    syncMode: 'follow-teacher',
    allowStudentDraw: false,
    broadcastNote:
      'Nhóm Đang bế tắc: Đã đồng bộ sang Bảng Cầu nối Tri thức Xuyên cấp — theo dõi nét giảng trực tiếp của Thầy/Cô.',
  },
};

export const DEFAULT_LIVE_BROADCAST: TeacherLiveBroadcastState = {
  audioScope: 'all',
  privateStudentId: null,
  cameraOn: false,
  micOn: false,
  screenSharing: false,
  pinnedQuestionId: null,
  pinnedBoardScope: null,
};

export const INITIAL_CLASS_REQUESTS: ClassEnrollmentRequest[] = [
  {
    id: 'req-zpd-1',
    studentName: 'Lê Hoàng Bách',
    grade: 'Lớp 8',
    preferredTeacher: 'ThS. Nguyễn Minh Khôi',
    topicStuck: 'Em chưa hiểu cách tìm hệ số góc a của đường thẳng đi qua 2 điểm và ý nghĩa hình học.',
    requestedSlot: 'Tối Thứ 3 & Thứ 5 (19:30 – 21:00)',
    assignedBoardId: 'board-2',
    status: 'pending',
    principalNote: '',
    createdAt: '2026-11-24T08:15:00.000Z',
  },
  {
    id: 'req-zpd-2',
    studentName: 'Phạm Thảo Vy',
    grade: 'Lớp 11',
    preferredTeacher: 'ThS. Nguyễn Minh Khôi',
    topicStuck: 'Em thường nhầm dấu khi lập phương trình tiếp tuyến tại điểm M(x₀; y₀) trên parabol.',
    requestedSlot: 'Tối Thứ 3 & Thứ 5 (19:30 – 21:00)',
    assignedBoardId: 'board-4',
    status: 'approved',
    principalNote: 'Hiệu trưởng duyệt ghép ca liên thông Lớp 5–11 cùng Thầy Khôi.',
    createdAt: '2026-11-24T09:00:00.000Z',
  },
];

export const INITIAL_MEDIA_QUESTIONS: MediaQuestionItem[] = [
  {
    id: 'mq-seed-1',
    studentId: 'stu-3',
    studentName: 'Trần Minh Quân',
    grade: 'Lớp 8',
    boardId: 'board-2',
    text: 'Thầy ơi, em tính độ dốc đường thẳng đi qua A(1;1) và B(3;5) ra 1/2 nhưng máy báo chưa khớp. Em chụp phần nháp bị chia ngược Δx/Δy ạ.',
    status: 'pending',
    createdAt: '2026-11-24T12:10:00.000Z',
  },
  {
    id: 'mq-seed-2',
    studentId: 'stu-7',
    studentName: 'Võ Gia Huy',
    grade: 'Lớp 11',
    boardId: 'board-4',
    text: 'Thầy giảng giúp em vì sao đạo hàm f\'(x₀) lại chính là hệ số góc tiếp tuyến? Em mới học thuộc công thức chứ chưa thấy hình ảnh trực quan.',
    status: 'pending',
    createdAt: '2026-11-24T12:14:00.000Z',
  },
];

export function createInitialParentReports(
  students: ZpdClassroomStudent[]
): Record<string, StudentSessionReport> {
  const reports: Record<string, StudentSessionReport> = {};
  for (const s of students) {
    reports[s.id] = {
      studentId: s.id,
      studentName: s.name,
      grade: s.grade,
      initialZpd: s.zpdState,
      currentZpd: s.zpdState,
      questionsAsked: s.zpdState === 'stuck' ? 1 : 0,
      questionsResolved: s.zpdState === 'independent' ? 1 : 0,
      scaffoldUsed: s.scaffoldLevel,
      computeEnginePassed: s.zpdState === 'independent',
      teacherWarmNote:
        s.zpdState === 'independent'
          ? `Con ${s.name} tiếp cận bài rất chủ động và tự tin lập luận. Thầy đã mở bài bước đệm nâng cao để khơi mở thêm niềm vui khám phá Toán cho con.`
          : s.zpdState === 'in_zpd'
            ? `Con ${s.name} đang tư duy rất tích cực trong Vùng Phát Triển Gần. Chỉ cần một câu gợi mở đúng lúc là con tự tìm ra hướng biến đổi — ba mẹ hãy động viên con nhé.`
            : `Hôm nay con ${s.name} có một nút thắt nhỏ ở phần "${s.stuckReasonVi}". Thầy đang kiên nhẫn đồng hành riêng và liên kết lại kiến thức gốc để con thấy Toán thật nhẹ nhàng, dễ hiểu.`,
      nextPracticeSuggestion:
        s.zpdState === 'stuck'
          ? 'Ôn lại 10 phút hình ảnh trực quan trên đồ thị cùng Gia sư AI Socratic (Nấc 1).'
          : 'Luyện thêm 2 bài tương tự trên Bàn học ZPD trong tuần để khắc sâu bản chất.',
      updatedAt: new Date().toISOString(),
    };
  }
  return reports;
}

export function createEmptyPage(index = 1, title?: string): WhiteboardPage {
  return {
    id: `pg-${index}-${Math.random().toString(36).slice(2, 6)}`,
    title: title || `Trang ${index}`,
    gridStyle: 'dots',
    strokes: [],
    notes: [],
  };
}

export function createEmptyWhiteboards(): Record<string, BoardWhiteboardData> {
  const mk = (): BoardWhiteboardData => ({
    strokes: [],
    notes: [],
    activePageIndex: 0,
    gridStyle: 'dots',
    pages: [{ id: 'pg-1', title: 'Trang 1 · Bảng chính', gridStyle: 'dots', strokes: [], notes: [] }],
  });
  return {
    'board-1': mk(),
    'board-2': mk(),
    'board-3': mk(),
    'board-4': mk(),
    bridge: mk(),
  };
}

export type WebRtcSignalPayload = {
  targetPeerId: string;
  signalType: 'offer' | 'answer' | 'ice';
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

export type ClientWsEvent =
  | {
      type: 'presence:identify';
      payload: {
        role: ClassroomRole;
        displayName: string;
        studentId?: string;
        zpdLevel?: StudentZpdState;
        mediaActive?: boolean;
        silentObserver?: boolean;
      };
    }
  | {
      type: 'distribution:update';
      payload: {
        zpdLevel: StudentZpdState;
        patch: Partial<ZpdDistributionRule>;
      };
    }
  | {
      type: 'distribution:replace_all';
      payload: {
        zpdDistribution: ZpdDistributionMap;
        bridgeActive?: boolean;
      };
    }
  | {
      type: 'classroom:patch';
      payload: Partial<
        Pick<
          SharedClassroomState,
          | 'focusedBoardId'
          | 'bridgeActive'
          | 'bridgeScaffoldStep'
          | 'slopeParam'
          | 'interceptParam'
          | 'tangentX'
          | 'boardTiers'
          | 'students'
        >
      >;
    }
  | {
      type: 'broadcast:update';
      payload: Partial<TeacherLiveBroadcastState>;
    }
  | {
      type: 'question:submit';
      payload: {
        question: Omit<MediaQuestionItem, 'status' | 'createdAt'>;
      };
    }
  | {
      type: 'question:route';
      payload: {
        questionId: string;
        mode: 'private' | 'class' | 'bridge';
      };
    }
  | {
      type: 'question:resolve';
      payload: {
        questionId: string;
        teacherFeedback: string;
      };
    }
  | {
      type: 'enrollment:submit';
      payload: {
        request: Omit<ClassEnrollmentRequest, 'id' | 'status' | 'principalNote' | 'createdAt'>;
      };
    }
  | {
      type: 'enrollment:approve';
      payload: {
        requestId: string;
        assignedBoardId: 'board-1' | 'board-2' | 'board-3' | 'board-4';
        principalNote: string;
        addToLiveRoom: boolean;
      };
    }
  | {
      type: 'report:update';
      payload: {
        studentId: string;
        teacherWarmNote: string;
        nextPracticeSuggestion: string;
        boardSnapshotUrl?: string;
        boardSnapshotTitle?: string;
      };
    }
  | {
      type: 'question:mark_read';
      payload: {
        questionId: string;
      };
    }
  | {
      type: 'whiteboard:replace_board';
      payload: {
        boardId: string;
        board: BoardWhiteboardData;
      };
    }
  | {
      type: 'webrtc:signal';
      payload: WebRtcSignalPayload;
    }
  | {
      type: 'whiteboard:add_stroke';
      payload: {
        boardId: string;
        stroke: WhiteboardStroke;
      };
    }
  | {
      type: 'whiteboard:add_note';
      payload: {
        boardId: string;
        note: WhiteboardNote;
      };
    }
  | {
      type: 'whiteboard:undo';
      payload: {
        boardId: string;
      };
    }
  | {
      type: 'whiteboard:clear';
      payload: {
        boardId: string;
      };
    }
  | {
      type: 'session:hydrate';
      payload: {
        state: SharedClassroomState;
      };
    }
  | {
      type: 'calc:keystroke';
      payload: Omit<CalcMirrorKeystroke, 'teacherName' | 'timestampMs'>;
    }
  | {
      type: 'mic:teacher_set_policy';
      payload: Partial<
        Pick<
          MicGovernanceState,
          | 'masterMuteStudents'
          | 'emergencyCooldownMinutes'
          | 'emergencyMaxDurationSec'
          | 'emergencyEnabled'
        >
      >;
    }
  | {
      type: 'mic:teacher_mute_all';
      payload?: Record<string, never>;
    }
  | {
      type: 'mic:teacher_grant_student';
      payload: {
        studentId: string;
        studentName?: string;
      };
    }
  | {
      type: 'mic:teacher_revoke_student';
      payload: {
        studentId: string;
      };
    }
  | {
      type: 'mic:teacher_reset_emergency';
      payload: {
        studentId: string;
      };
    }
  | {
      type: 'mic:student_raise_hand';
      payload: {
        studentId: string;
        studentName: string;
        grade: string;
        boardId: string;
        reason?: string;
      };
    }
  | {
      type: 'mic:student_lower_hand';
      payload: {
        studentId: string;
      };
    }
  | {
      type: 'mic:student_trigger_emergency';
      payload: {
        studentId: string;
        studentName: string;
        grade: string;
        reason?: string;
      };
    };

export type ServerWsEvent =
  | {
      type: 'session:init';
      payload: {
        peerId: string;
        state: SharedClassroomState;
        peers: ClassroomPeer[];
      };
    }
  | {
      type: 'presence:update';
      payload: {
        peers: ClassroomPeer[];
      };
    }
  | {
      type: 'distribution:updated';
      payload: {
        version: number;
        zpdDistribution: ZpdDistributionMap;
        bridgeActive: boolean;
        updatedAt: string;
      };
    }
  | {
      type: 'classroom:patched';
      payload: {
        version: number;
        patch: Partial<
          Pick<
            SharedClassroomState,
            | 'focusedBoardId'
            | 'bridgeActive'
            | 'bridgeScaffoldStep'
            | 'slopeParam'
            | 'interceptParam'
            | 'tangentX'
            | 'boardTiers'
            | 'students'
          >
        >;
        updatedAt: string;
      };
    }
  | {
      type: 'broadcast:updated';
      payload: {
        version: number;
        liveBroadcast: TeacherLiveBroadcastState;
        updatedAt: string;
      };
    }
  | {
      type: 'questions:updated';
      payload: {
        version: number;
        mediaQuestions: MediaQuestionItem[];
        liveBroadcast?: TeacherLiveBroadcastState;
        students?: ZpdClassroomStudent[];
        parentReports?: Record<string, StudentSessionReport>;
        bridgeActive?: boolean;
        updatedAt: string;
      };
    }
  | {
      type: 'enrollments:updated';
      payload: {
        version: number;
        classRequests: ClassEnrollmentRequest[];
        students?: ZpdClassroomStudent[];
        parentReports?: Record<string, StudentSessionReport>;
        updatedAt: string;
      };
    }
  | {
      type: 'reports:updated';
      payload: {
        version: number;
        parentReports: Record<string, StudentSessionReport>;
        updatedAt: string;
      };
    }
  | {
      type: 'webrtc:signal';
      payload: {
        fromPeerId: string;
        fromRole: ClassroomRole;
        fromName: string;
        signalType: 'offer' | 'answer' | 'ice';
        sdp?: RTCSessionDescriptionInit;
        candidate?: RTCIceCandidateInit;
      };
    }
  | {
      type: 'whiteboard:stroke_added';
      payload: {
        version: number;
        boardId: string;
        stroke: WhiteboardStroke;
        updatedAt: string;
      };
    }
  | {
      type: 'whiteboard:note_added';
      payload: {
        version: number;
        boardId: string;
        note: WhiteboardNote;
        updatedAt: string;
      };
    }
  | {
      type: 'whiteboard:board_replaced';
      payload: {
        version: number;
        boardId: string;
        board: BoardWhiteboardData;
        updatedAt: string;
      };
    }
  | {
      type: 'session:hydrated';
      payload: {
        state: SharedClassroomState;
      };
    }
  | {
      type: 'calc:keystroke';
      payload: CalcMirrorKeystroke;
    }
  | {
      type: 'mic:governance_updated';
      payload: {
        version: number;
        micGovernance: MicGovernanceState;
        updatedAt: string;
      };
    }
  | {
      type: 'error';
      payload: {
        message: string;
      };
    };
