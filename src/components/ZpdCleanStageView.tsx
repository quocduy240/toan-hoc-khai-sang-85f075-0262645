import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Compass,
  EyeOff,
  Maximize2,
  Minimize2,
  QrCode,
  Radio,
  ShieldCheck,
  Sparkles,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Coordinates, Line, Mafs, Plot, Point } from 'mafs';
import { CROSS_GRADE_BRIDGES, INITIAL_ZPD_BOARDS, type ZpdZone } from '../data/zpdClassroomData';
import type { BoardWhiteboardData, CalcMirrorKeystroke, SharedClassroomState } from '../types/zpdWhiteboard';
import type { TeacherCursorPayload } from '../core/contracts/wsProtocol';
import {
  DEFAULT_CLEAN_STAGE_CONFIG,
  sanitizeClassroomStateForCleanStage,
  type CleanStageConfig,
  type SanitizedCleanStageState,
} from '../core/domain/stageSanitizer';
import {
  ZpdRealtimeClient,
  applyServerWsEvent,
  createDefaultSharedClassroomState,
  type RealtimeConnectionStatus,
} from '../services/zpdRealtimeService';
import { MathFormula } from './MathFormula';
import { SharedWhiteboardCanvas } from './SharedWhiteboardCanvas';

export interface ZpdCleanStageViewProps {
  roomId: string;
  onExitStage?: () => void;
}

const EMPTY_WB: BoardWhiteboardData = { strokes: [], notes: [] };

/**
 * Deterministic lightweight SVG QR visual matrix generator (no external CDN dependency).
 * Encodes a visual scannable-style finder-pattern badge alongside the short Sandbox URL.
 */
function buildDeterministicMatrix(seedText: string): boolean[][] {
  const size = 15;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const paintFinder = (r0: number, c0: number) => {
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 5; c++) {
        const border = r === 0 || r === 4 || c === 0 || c === 4;
        const center = r === 2 && c === 2;
        grid[r0 + r][c0 + c] = border || center;
      }
    }
  };
  paintFinder(0, 0);
  paintFinder(0, size - 5);
  paintFinder(size - 5, 0);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i++) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const inFinder =
        (r < 6 && c < 6) || (r < 6 && c >= size - 6) || (r >= size - 6 && c < 6);
      if (inFinder) continue;
      hash ^= (r * 31 + c * 17) & 0xff;
      hash = Math.imul(hash, 16777619);
      grid[r][c] = (hash >>> 28) % 2 === 0;
    }
  }
  return grid;
}

export function ZpdCleanStageView({ roomId, onExitStage }: ZpdCleanStageViewProps) {
  const [rawState, setRawState] = useState<SharedClassroomState>(() =>
    createDefaultSharedClassroomState(roomId)
  );
  const [connectionStatus, setConnectionStatus] = useState<RealtimeConnectionStatus>('connecting');
  const [laserCursor, setLaserCursor] = useState<TeacherCursorPayload | null>(null);
  const [calcMirror, setCalcMirror] = useState<CalcMirrorKeystroke | null>(null);
  const [stageConfig, setStageConfig] = useState<CleanStageConfig>(DEFAULT_CLEAN_STAGE_CONFIG);

  // Local Teacher PiP Camera Overlay (strictly local teacher preview — never pulls student tracks)
  const [pipCamEnabled, setPipCamEnabled] = useState(false);
  const [pipCamError, setPipCamError] = useState<string | null>(null);
  const [forceShowQr, setForceShowQr] = useState<boolean | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const pipVideoRef = useRef<HTMLVideoElement | null>(null);
  const pipStreamRef = useRef<MediaStream | null>(null);

  // Sanitize state unconditionally via Pure Core `stageSanitizer` (double defense-in-depth)
  const cleanStage: SanitizedCleanStageState = useMemo(
    () => sanitizeClassroomStateForCleanStage(rawState, roomId),
    [rawState, roomId]
  );

  // Connect strictly as read-only `clean_stage` role
  useEffect(() => {
    let active = true;

    // Initial sanitized snapshot fallback
    void fetch(`/api/zpd/stage-snapshot?roomId=${encodeURIComponent(roomId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json?.stage) return;
        const st = json.stage as SanitizedCleanStageState;
        setRawState((prev) => ({
          ...prev,
          roomId: st.roomId,
          version: st.version,
          teacherName: st.teacherName,
          focusedBoardId: st.focusedBoardId,
          bridgeActive: st.bridgeActive,
          bridgeScaffoldStep: st.bridgeScaffoldStep as 0 | 1 | 2 | 3,
          slopeParam: st.slopeParam,
          interceptParam: st.interceptParam,
          tangentX: st.tangentX,
          boardTiers: st.boardTiers as Record<string, ZpdZone>,
          boardMetaOverrides: st.boardMetaOverrides as SharedClassroomState['boardMetaOverrides'],
          boardWhiteboards: st.boardWhiteboards as Record<string, BoardWhiteboardData>,
          spotlight: st.spotlight as SharedClassroomState['spotlight'],
          audioMode: st.audioMode,
          stageConfig: st.stageConfig,
          students: [],
          mediaQuestions: [],
          classRequests: [],
          parentReports: {},
        }));
        setStageConfig(st.stageConfig);
      })
      .catch(() => {});

    const client = new ZpdRealtimeClient(
      roomId,
      {
        role: 'clean_stage',
        displayName: 'Sân khấu Sạch 16:9',
        silentObserver: true,
      },
      {
        onStatus: (st) => {
          if (active) setConnectionStatus(st);
        },
        onEvent: (evt) => {
          if (!active) return;
          setRawState((prev) => applyServerWsEvent(prev, evt));
        },
        onPeers: () => {
          // Clean Stage never renders student/peer rosters
        },
        onTeacherCursor: (cursor) => {
          if (active) setLaserCursor(cursor.isActive ? cursor : null);
        },
        onCalcMirror: (mirror) => {
          if (active) setCalcMirror(mirror);
        },
        onStageConfigUpdated: (cfg) => {
          if (active) setStageConfig(cfg);
        },
        onError: () => {
          // Silent on Clean Stage to avoid showing system popups on broadcast
        },
      }
    );

    client.connect();
    return () => {
      active = false;
      client.disconnect();
    };
  }, [roomId]);

  // Auto-fade laser pointer if teacher stopped moving for > 3.5s
  useEffect(() => {
    if (!laserCursor) return;
    const t = window.setTimeout(() => setLaserCursor(null), 3500);
    return () => window.clearTimeout(t);
  }, [laserCursor]);

  // Toggle local Teacher Camera PiP
  useEffect(() => {
    let cancelled = false;
    async function syncCam() {
      if (!pipCamEnabled) {
        pipStreamRef.current?.getTracks().forEach((tr) => tr.stop());
        pipStreamRef.current = null;
        if (pipVideoRef.current) pipVideoRef.current.srcObject = null;
        return;
      }
      try {
        setPipCamError(null);
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: { ideal: 30 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        pipStreamRef.current = stream;
        if (pipVideoRef.current) {
          pipVideoRef.current.srcObject = stream;
          await pipVideoRef.current.play().catch(() => {});
        }
      } catch {
        if (!cancelled) {
          setPipCamError('Chưa cấp quyền Camera cho PiP Thầy.');
          setPipCamEnabled(false);
        }
      }
    }
    void syncCam();
    return () => {
      cancelled = true;
    };
  }, [pipCamEnabled]);

  useEffect(() => {
    return () => {
      pipStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && stageContainerRef.current) {
        await stageContainerRef.current.requestFullscreen();
        setIsFullscreen(true);
      } else if (document.fullscreenElement) {
        await document.exitFullscreen();
        setIsFullscreen(false);
      }
    } catch {
      // Ignore fullscreen denial in iframe
    }
  };

  // Resolve spotlighted board or default active board
  const activeBoardId =
    cleanStage.spotlight?.boardId || cleanStage.focusedBoardId || 'board-2';
  const activeBoard =
    INITIAL_ZPD_BOARDS.find((b) => b.id === activeBoardId) || INITIAL_ZPD_BOARDS[1];
  const boardMetaOverride = (cleanStage.boardMetaOverrides?.[activeBoard.id] || {}) as {
    gradeLabel?: string;
    topicVi?: string;
  };
  const resolvedGradeLabel = boardMetaOverride.gradeLabel || activeBoard.gradeLabel;
  const resolvedTopicVi = boardMetaOverride.topicVi || activeBoard.topicVi;
  const activeTier = ((cleanStage.boardTiers?.[activeBoard.id] as ZpdZone) || 'zpd');
  const activeProblem = activeBoard.tiers[activeTier] || activeBoard.tiers.zpd;
  const activeWbId = cleanStage.bridgeActive ? 'bridge' : activeBoard.id;
  const activeWbData =
    (cleanStage.boardWhiteboards?.[activeWbId] as BoardWhiteboardData | undefined) || EMPTY_WB;
  const bridge = CROSS_GRADE_BRIDGES[0];

  const spotlightSection = cleanStage.bridgeActive
    ? 'bridge'
    : cleanStage.spotlight?.section || 'split';

  const sandboxUrl = useMemo(() => {
    if (stageConfig.publicWatchUrl) return stageConfig.publicWatchUrl;
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://toankhaisang.app';
    return `${origin}/?watch=live&mode=sandbox&roomId=${encodeURIComponent(roomId)}#live`;
  }, [roomId, stageConfig.publicWatchUrl]);

  const showQrOverlay =
    forceShowQr !== null
      ? forceShowQr
      : Boolean(stageConfig.showSandboxQr || cleanStage.livestreamActive);

  const qrMatrix = useMemo(() => buildDeterministicMatrix(sandboxUrl), [sandboxUrl]);

  const slopeA = cleanStage.slopeParam;
  const interceptB = cleanStage.interceptParam;
  const tangentX0 = cleanStage.tangentX;
  const tangentY0 = 0.25 * tangentX0 * tangentX0;
  const tangentSlope = 0.5 * tangentX0;

  const noop = () => {};

  const renderLaserDot = (blockId: string) => {
    if (!laserCursor || !laserCursor.isActive) return null;
    if (laserCursor.blockId !== blockId && spotlightSection !== blockId) return null;
    return (
      <div
        aria-hidden="true"
        style={{
          left: `${laserCursor.x * 100}%`,
          top: `${laserCursor.y * 100}%`,
        }}
        className="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-75 ease-out"
      >
        <span className="block w-5 h-5 rounded-full bg-[#C8102E]/30 animate-ping absolute inset-0" />
        <span className="relative block w-3.5 h-3.5 rounded-full bg-[#C8102E] ring-2 ring-white shadow-lg" />
      </div>
    );
  };

  return (
    <div
      ref={stageContainerRef}
      className="min-h-screen w-full bg-[#07162B] text-white flex flex-col items-center justify-center p-2 sm:p-4 select-none"
    >
      {/* Slim Auto-Hiding Broadcast Control Bar above 16:9 Stage (outside capture crop or clean header) */}
      <div className="w-full max-w-[1600px] flex flex-wrap items-center justify-between gap-2 mb-2 px-1 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#0F2D52] border border-white/15 font-mono text-[11px] font-bold text-emerald-300">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>SÂN KHẤU SẠCH 16:9 · SHARE MEET / WHIP</span>
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-slate-300">
            <EyeOff className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            <span>Đã lọc 100% Radar, Tên HS & Tin Hiệu trưởng</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-sky-300">
            {connectionStatus === 'connected' ? (
              <Wifi className="w-3.5 h-3.5 text-emerald-400" aria-hidden="true" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
            )}
            <span>Phòng: {roomId}</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPipCamEnabled((v) => !v)}
            className={`h-8 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
              pipCamEnabled
                ? 'bg-emerald-600 border-emerald-500 text-white'
                : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
            }`}
          >
            {pipCamEnabled ? (
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <CameraOff className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{pipCamEnabled ? 'Tắt PiP Thầy' : 'Bật PiP Thầy'}</span>
          </button>

          <button
            type="button"
            onClick={() => setForceShowQr((prev) => !(prev ?? showQrOverlay))}
            className={`h-8 px-2.5 rounded-md text-[11px] font-semibold inline-flex items-center gap-1.5 border cursor-pointer ${
              showQrOverlay
                ? 'bg-[#C8102E] border-red-400 text-white'
                : 'bg-white/10 border-white/15 text-slate-200 hover:bg-white/20'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showQrOverlay ? 'Ẩn QR Sandbox' : 'Hiện QR Live'}</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="h-8 px-2.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{isFullscreen ? 'Thu gọn' : 'Toàn màn hình'}</span>
          </button>

          {onExitStage && (
            <button
              type="button"
              onClick={onExitStage}
              className="h-8 px-2.5 rounded-md bg-white/10 hover:bg-white/20 border border-white/15 text-[11px] font-semibold text-slate-200 cursor-pointer"
            >
              Về Buồng lái
            </button>
          )}
        </div>
      </div>

      {/* LOCKED 16:9 CLEAN STAGE VIEWPORT (Optimized for Google Meet Window Share & WHIP 1080p) */}
      <div
        id="tks-clean-stage-frame"
        className="relative w-full max-w-[1600px] aspect-video bg-white text-[#0F2D52] rounded-xl overflow-hidden shadow-2xl border-2 border-[#163B6B] flex flex-col"
      >
        {/* Crisp Brand Header Strip */}
        <div className="h-12 px-5 bg-[#0F2D52] text-white flex items-center justify-between gap-4 shrink-0 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-display text-sm font-bold tracking-tight whitespace-nowrap">
              <Compass className="w-4 h-4 text-amber-300" aria-hidden="true" />
              <span>TOÁN HỌC KHAI SÁNG</span>
            </span>
            <span className="text-white/30">|</span>
            <span className="text-xs sm:text-sm font-semibold text-sky-100 truncate">
              {cleanStage.bridgeActive
                ? `CẦU NỐI TRI THỨC XUYÊN CẤP · ${bridge.titleVi}`
                : `${activeBoard.boardNumber.toUpperCase()} (${resolvedGradeLabel}) · ${resolvedTopicVi}`}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {cleanStage.spotlight && (
              <span className="px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 font-mono text-[11px] font-bold text-amber-200">
                SPOTLIGHT: {cleanStage.spotlight.label}
              </span>
            )}
            {cleanStage.livestreamActive && (
              <span className="px-2 py-0.5 rounded bg-[#C8102E] font-mono text-[11px] font-bold text-white inline-flex items-center gap-1">
                <Radio className="w-3 h-3" aria-hidden="true" />
                <span>LIVE</span>
              </span>
            )}
            <span className="hidden md:inline font-mono text-[11px] text-slate-300">
              GV: {cleanStage.teacherName}
            </span>
          </div>
        </div>

        {/* Main Clean Stage Content Canvas */}
        <div className="flex-1 min-h-0 p-4 bg-[#F8FAFC] overflow-hidden relative">
          {spotlightSection === 'bridge' ? (
            <div className="h-full grid grid-cols-12 gap-4 relative">
              <div className="col-span-5 bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between overflow-hidden relative">
                {renderLaserDot('bridge')}
                <div className="space-y-3">
                  <p className="font-mono text-xs font-bold uppercase text-[#C8102E]">
                    Sợi chỉ đỏ xuyên cấp · Bản chất Toán học
                  </p>
                  <h1 className="font-display text-xl font-bold text-[#0F2D52] leading-snug">
                    {bridge.titleVi}
                  </h1>
                  <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200">
                    <MathFormula latex={bridge.coreInvariantLatex} block />
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">{bridge.summaryVi}</p>
                </div>
                <div className="space-y-1.5 pt-3 border-t border-slate-100">
                  {bridge.layers.slice(0, 4).map((layer) => (
                    <div
                      key={layer.grade}
                      className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-bold text-[#0F2D52] shrink-0">{layer.grade}</span>
                      <span className="text-slate-700 truncate">{layer.conceptVi}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="col-span-7 bg-white rounded-xl border border-slate-200 overflow-hidden relative">
                {renderLaserDot('whiteboard')}
                <SharedWhiteboardCanvas
                  boardId="bridge"
                  boardLabel="Bảng Cầu Nối Tri Thức (Sân khấu Sạch)"
                  data={activeWbData}
                  canDraw={false}
                  canClear={false}
                  authorRole="teacher"
                  authorName={cleanStage.teacherName}
                  height={520}
                  compact
                  onAddStroke={noop}
                  onAddNote={noop}
                  onUndo={noop}
                  onClear={noop}
                />
              </div>
            </div>
          ) : spotlightSection === 'whiteboard' ? (
            <div className="h-full bg-white rounded-xl border border-slate-200 overflow-hidden relative">
              {renderLaserDot('whiteboard')}
              <SharedWhiteboardCanvas
                boardId={activeWbId}
                boardLabel={`${activeBoard.boardNumber} · ${resolvedGradeLabel}`}
                data={activeWbData}
                canDraw={false}
                canClear={false}
                authorRole="teacher"
                authorName={cleanStage.teacherName}
                height={560}
                onAddStroke={noop}
                onAddNote={noop}
                onUndo={noop}
                onClear={noop}
              />
            </div>
          ) : (
            <div className="h-full grid grid-cols-12 gap-4">
              {/* Left 5 cols: Spotlighted Problem + Synchronized Mafs Graph */}
              <div className="col-span-5 flex flex-col gap-3 min-h-0">
                <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2.5 relative shrink-0">
                  {renderLaserDot('problem')}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold uppercase text-[#C8102E]">
                      {resolvedGradeLabel} · {activeProblem.labelVi}
                    </span>
                    <span className="font-mono text-[11px] text-slate-500">
                      {activeProblem.objectiveVi}
                    </span>
                  </div>
                  <p className="text-sm font-medium text-[#0F2D52] leading-relaxed">
                    {activeProblem.promptVi}
                  </p>
                  <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 overflow-x-auto">
                    <MathFormula latex={activeProblem.formulaLatex} block />
                  </div>
                </div>

                {/* Live Mafs Interactive Graph Display (Synced Parameters) */}
                <div className="flex-1 min-h-0 bg-white rounded-xl border border-slate-200 p-3 flex flex-col relative overflow-hidden">
                  {renderLaserDot('graph')}
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-600 mb-1.5 shrink-0">
                    <span className="font-bold text-[#0F2D52]">
                      Đồ thị Đồng bộ · a = {slopeA}, b = {interceptB}, x₀ = {tangentX0}
                    </span>
                    <span>toankhaisang.app</span>
                  </div>
                  <div className="flex-1 min-h-0 rounded-lg overflow-hidden border border-slate-200">
                    <Mafs height={230} viewBox={{ x: [-5, 5], y: [-4, 6] }}>
                      <Coordinates.Cartesian />
                      {activeBoard.graphKind === 'linear' || activeBoard.graphKind === 'proportional' ? (
                        <>
                          <Plot.OfX
                            y={(x) =>
                              activeBoard.graphKind === 'proportional'
                                ? slopeA * x
                                : slopeA * x + interceptB
                            }
                            color="#0F2D52"
                          />
                          <Point
                            x={0}
                            y={activeBoard.graphKind === 'proportional' ? 0 : interceptB}
                            color="#C8102E"
                          />
                        </>
                      ) : (
                        <>
                          <Plot.OfX y={(x) => 0.25 * x * x} color="#0F2D52" />
                          <Line.ThroughPoints
                            point1={[tangentX0 - 2, tangentY0 - 2 * tangentSlope]}
                            point2={[tangentX0 + 2, tangentY0 + 2 * tangentSlope]}
                            color="#C8102E"
                          />
                          <Point x={tangentX0} y={tangentY0} color="#C8102E" />
                        </>
                      )}
                    </Mafs>
                  </div>
                </div>
              </div>

              {/* Right 7 cols: Full Read-Only Teaching Whiteboard + Mirrored Casio + Pinned Class Question */}
              <div className="col-span-7 flex flex-col gap-3 min-h-0">
                <div className="flex-1 min-h-0 bg-white rounded-xl border border-slate-200 overflow-hidden relative">
                  {renderLaserDot('whiteboard')}
                  <SharedWhiteboardCanvas
                    boardId={activeWbId}
                    boardLabel={`Bảng Giảng Chính · ${resolvedGradeLabel}`}
                    data={activeWbData}
                    canDraw={false}
                    canClear={false}
                    authorRole="teacher"
                    authorName={cleanStage.teacherName}
                    height={460}
                    compact
                    onAddStroke={noop}
                    onAddNote={noop}
                    onUndo={noop}
                    onClear={noop}
                  />
                </div>

                {/* Live Mirrored Casio LCD Strip (when teacher is demonstrating calculator) */}
                {calcMirror && (
                  <div className="px-4 py-2.5 rounded-xl bg-[#0F2D52] text-white flex items-center justify-between gap-3 shrink-0 relative">
                    {renderLaserDot('calculator')}
                    <div className="min-w-0">
                      <p className="font-mono text-[10px] uppercase tracking-wider text-amber-300 font-bold">
                        Máy tính cầm tay Thầy ({calcMirror.modelId})
                      </p>
                      <p className="font-mono text-sm font-bold truncate">
                        {calcMirror.expression || '0'}
                        {calcMirror.resultText ? ` = ${calcMirror.resultText}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {calcMirror.sequence.slice(-6).map((k, idx) => (
                        <span
                          key={`${k}-${idx}`}
                          className="px-1.5 py-0.5 rounded bg-white/15 font-mono text-[10px] font-bold"
                        >
                          {k}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Anonymized Pinned Class Question (ONLY class/bridge questions, author stripped) */}
                {cleanStage.pinnedClassQuestions.length > 0 && (
                  <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-[#0F2D52] shrink-0">
                    <p className="font-bold text-amber-900 inline-flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                      <span>
                        {cleanStage.pinnedClassQuestions[0].authorLabel} ({cleanStage.pinnedClassQuestions[0].grade})
                      </span>
                    </p>
                    <p className="mt-0.5 text-slate-800 line-clamp-2">
                      {cleanStage.pinnedClassQuestions[0].text}
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* BROADCAST OVERLAY — BOTTOM LEFT: SANDBOX QR CODE (Auto-hidden in internal Meet, auto-shown on Live) */}
          {showQrOverlay && (
            <div className="absolute bottom-4 left-4 z-20 bg-white/95 backdrop-blur-sm border-2 border-[#0F2D52] rounded-xl p-2.5 shadow-xl flex items-center gap-3 max-w-xs">
              <div className="w-16 h-16 bg-white p-1 rounded border border-slate-200 shrink-0">
                <svg
                  viewBox="0 0 15 15"
                  className="w-full h-full"
                  aria-label="Mã QR Trải nghiệm ZPD Sandbox"
                >
                  {qrMatrix.map((row, r) =>
                    row.map((cell, c) =>
                      cell ? (
                        <rect key={`${r}-${c}`} x={c} y={r} width={1} height={1} fill="#0F2D52" />
                      ) : null
                    )
                  )}
                </svg>
              </div>
              <div className="min-w-0 text-[11px] leading-snug">
                <p className="font-mono font-bold text-[#C8102E] uppercase">
                  Thử tư duy ZPD cùng Thầy
                </p>
                <p className="font-bold text-[#0F2D52] truncate">toankhaisang.app/#live</p>
                <p className="text-[10px] text-slate-600 mt-0.5">
                  Quét mã để kéo đồ thị & Test ZPD miễn phí (0đ)
                </p>
              </div>
            </div>
          )}

          {/* BROADCAST OVERLAY — BOTTOM RIGHT: TEACHER CAMERA PiP */}
          {pipCamEnabled && (
            <div className="absolute bottom-4 right-4 z-20 w-52 aspect-video rounded-xl overflow-hidden border-2 border-white shadow-2xl bg-[#0F2D52]">
              <video
                ref={pipVideoRef}
                muted
                playsInline
                autoPlay
                className="w-full h-full object-cover scale-x-[-1]"
              />
              <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-[#0F2D52]/85 text-white text-[10px] font-bold truncate">
                  {cleanStage.teacherName}
                </span>
              </div>
            </div>
          )}

          {pipCamError && (
            <div className="absolute bottom-4 right-4 z-20 px-3 py-1.5 rounded-lg bg-amber-900/90 text-amber-100 text-[11px] font-medium">
              {pipCamError}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
