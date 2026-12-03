/**
 * Sliced External Classroom Store (Zero-Dependency `useSyncExternalStore`)
 * Isolates high-frequency state slices so drawing strokes on Board A NEVER triggers
 * re-renders in `LiveMeetStage`, `ZpdLiveRadarDrawer`, or sibling boards B/C/D.
 */

import { useSyncExternalStore } from 'react';
import type {
  BoardWhiteboardData,
  ClassroomPeer,
  RaisedHandEntry,
  SfuPublishedTrackEntry,
  TeacherLiveBroadcastState,
  ZpdAudioRouteState,
} from '../types/zpdWhiteboard';
import {
  DEFAULT_ZPD_THRESHOLDS,
  type StudentRadarSnapshotItem,
  type ZpdThresholds,
} from '../core/domain/zpdTransitionEngine';
import type { CalculatorGateMode, ClassroomPhase } from '../core/contracts/wsProtocol';

type Listener = () => void;

class SliceChannel<T> {
  private value: T;
  private listeners = new Set<Listener>();

  constructor(initial: T) {
    this.value = initial;
  }

  get = (): T => this.value;

  set = (next: T | ((prev: T) => T)): void => {
    const resolved =
      typeof next === 'function' ? (next as (prev: T) => T)(this.value) : next;
    if (Object.is(resolved, this.value)) return;
    this.value = resolved;
    for (const listener of this.listeners) {
      listener();
    }
  };

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
}

export interface RadarSliceState {
  students: StudentRadarSnapshotItem[];
  thresholds: ZpdThresholds;
  counts: { RED: number; GREEN: number; BLUE: number; OFFLINE: number };
  updatedAt: string;
}

export interface ClusterAudioSliceState {
  audioRoute: ZpdAudioRouteState;
  classroomPhase: ClassroomPhase;
  pushToTalkActive: boolean;
}

export interface LiveMediaSliceState {
  peers: ClassroomPeer[];
  sfuTracks: SfuPublishedTrackEntry[];
  raisedHands: RaisedHandEntry[];
  liveBroadcast: TeacherLiveBroadcastState | null;
}

export interface ClassroomToolsSliceState {
  calculatorGateMode: CalculatorGateMode;
  algebraStepVerified: boolean;
}

const EMPTY_BOARD_SLICE: BoardWhiteboardData = {
  strokes: [],
  notes: [],
  activePageIndex: 0,
  gridStyle: 'dots',
};

class ZpdClassroomSlicedStore {
  readonly radar = new SliceChannel<RadarSliceState>({
    students: [],
    thresholds: { ...DEFAULT_ZPD_THRESHOLDS },
    counts: { RED: 0, GREEN: 0, BLUE: 0, OFFLINE: 0 },
    updatedAt: '',
  });

  readonly clusterAudio = new SliceChannel<ClusterAudioSliceState>({
    audioRoute: {
      target: 'all',
      label: 'Phát chung cả 4 khối',
      allowedSpeakerPeerIds: [],
      updatedBy: 'Hệ thống',
      updatedAt: '',
    },
    classroomPhase: 'practice',
    pushToTalkActive: false,
  });

  readonly liveMedia = new SliceChannel<LiveMediaSliceState>({
    peers: [],
    sfuTracks: [],
    raisedHands: [],
    liveBroadcast: null,
  });

  readonly tools = new SliceChannel<ClassroomToolsSliceState>({
    calculatorGateMode: 'FREE',
    algebraStepVerified: false,
  });

  private readonly boardChannels = new Map<string, SliceChannel<BoardWhiteboardData>>();

  getBoardChannel(boardId: string): SliceChannel<BoardWhiteboardData> {
    let ch = this.boardChannels.get(boardId);
    if (!ch) {
      ch = new SliceChannel<BoardWhiteboardData>(EMPTY_BOARD_SLICE);
      this.boardChannels.set(boardId, ch);
    }
    return ch;
  }

  syncWhiteboardBoard(boardId: string, board: BoardWhiteboardData): void {
    this.getBoardChannel(boardId).set(board);
  }

  syncAllWhiteboards(map: Record<string, BoardWhiteboardData>): void {
    for (const [boardId, board] of Object.entries(map)) {
      this.getBoardChannel(boardId).set(board);
    }
  }
}

export const zpdClassroomStore = new ZpdClassroomSlicedStore();

export function useRadarSlice(): RadarSliceState {
  return useSyncExternalStore(
    zpdClassroomStore.radar.subscribe,
    zpdClassroomStore.radar.get,
    zpdClassroomStore.radar.get
  );
}

export function useWhiteboardBoardSlice(boardId: string): BoardWhiteboardData {
  const ch = zpdClassroomStore.getBoardChannel(boardId);
  return useSyncExternalStore(ch.subscribe, ch.get, ch.get);
}

export function useClusterAudioSlice(): ClusterAudioSliceState {
  return useSyncExternalStore(
    zpdClassroomStore.clusterAudio.subscribe,
    zpdClassroomStore.clusterAudio.get,
    zpdClassroomStore.clusterAudio.get
  );
}

export function useLiveMediaSlice(): LiveMediaSliceState {
  return useSyncExternalStore(
    zpdClassroomStore.liveMedia.subscribe,
    zpdClassroomStore.liveMedia.get,
    zpdClassroomStore.liveMedia.get
  );
}

export function useClassroomToolsSlice(): ClassroomToolsSliceState {
  return useSyncExternalStore(
    zpdClassroomStore.tools.subscribe,
    zpdClassroomStore.tools.get,
    zpdClassroomStore.tools.get
  );
}
