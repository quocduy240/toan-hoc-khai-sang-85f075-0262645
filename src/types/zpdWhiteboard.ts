import type { StudentZpdState, ZpdClassroomStudent, ZpdZone } from '../data/zpdClassroomData';

export type WhiteboardTool = 'pen' | 'highlighter' | 'arrow';

export interface WhiteboardPoint {
  x: number; // Normalized 0..1
  y: number; // Normalized 0..1
}

export interface WhiteboardStroke {
  id: string;
  tool: WhiteboardTool;
  color: string;
  width: number;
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
  color: string;
  authorRole: 'teacher' | 'student';
  authorName: string;
  createdAt: number;
}

export interface BoardWhiteboardData {
  strokes: WhiteboardStroke[];
  notes: WhiteboardNote[];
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

export interface ClassroomPeer {
  peerId: string;
  role: 'teacher' | 'student';
  displayName: string;
  studentId?: string;
  zpdLevel?: StudentZpdState;
  joinedAt: string;
}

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

export function createEmptyWhiteboards(): Record<string, BoardWhiteboardData> {
  return {
    'board-1': { strokes: [], notes: [] },
    'board-2': { strokes: [], notes: [] },
    'board-3': { strokes: [], notes: [] },
    'board-4': { strokes: [], notes: [] },
    bridge: { strokes: [], notes: [] },
  };
}

export type ClientWsEvent =
  | {
      type: 'presence:identify';
      payload: {
        role: 'teacher' | 'student';
        displayName: string;
        studentId?: string;
        zpdLevel?: StudentZpdState;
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
      type: 'error';
      payload: {
        message: string;
      };
    };
