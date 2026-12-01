import { useState, useMemo } from 'react';
import { Box, RotateCcw, TrendingUp, Layers, Compass, BookOpen } from 'lucide-react';
import type { Lang } from '../types/app';
import {
  DEFAULT_SPATIAL_GEOMETRY_STATE,
  type SpatialGeometrySyncState,
} from '../types/spatialGeometry';
import { SPATIAL_LESSON_SCRIPTS } from '../data/interactiveMathScripts';
import { SpatialGeometry3DStudio } from './SpatialGeometry3DStudio';
import { DerivativeGraphLab } from './DerivativeGraphLab';
import { IntegralVolume3DLab } from './IntegralVolume3DLab';

interface MathVisualSimulatorProps {
  lang: Lang;
}

type SimMode = 'spatial3d' | 'derivative' | 'integral3d' | 'parabola' | 'triangle';
type GradeFilter = 'all' | 'thcs' | 'lop10' | 'lop11' | 'lop12';

interface QuickLabCard {
  id: string;
  gradeKey: Exclude<GradeFilter, 'all'>;
  gradeLabel: string;
  topicLabel: string;
  titleVi: string;
  simMode: SimMode;
  scriptId?: string;
}

const EDITORIAL_LAB_INDEX: QuickLabCard[] = [
  {
    id: 'idx-dihedral',
    gradeKey: 'lop11',
    gradeLabel: 'Lớp 11',
    topicLabel: 'Góc nhị diện 3D',
    titleVi: 'Chóp SA ⊥ (ABCD) · Kịch bản 4 bước',
    simMode: 'spatial3d',
    scriptId: 'script-sa-perp-dihedral',
  },
  {
    id: 'idx-section',
    gradeKey: 'lop11',
    gradeLabel: 'Lớp 11',
    topicLabel: 'Thiết diện hình chóp',
    titleVi: 'Cắt mặt phẳng (MNP) qua 3 điểm',
    simMode: 'spatial3d',
    scriptId: 'script-cross-section-mnp',
  },
  {
    id: 'idx-derivative',
    gradeKey: 'lop12',
    gradeLabel: 'Lớp 12',
    topicLabel: 'Đạo hàm & Cực trị',
    titleVi: 'Đọc đồ thị đôi f(x) ↔ f′(x) & Tiếp tuyến',
    simMode: 'derivative',
  },
  {
    id: 'idx-integral',
    gradeKey: 'lop12',
    gradeLabel: 'Lớp 12',
    topicLabel: 'Tích phân thể tích 3D',
    titleVi: 'Lát cắt thiết diện & Khối tròn xoay',
    simMode: 'integral3d',
  },
  {
    id: 'idx-cone',
    gradeKey: 'thcs',
    gradeLabel: 'Lớp 9 – 12',
    topicLabel: 'Mặt tròn xoay',
    titleVi: 'Hình nón: Nét đứt Depth-Buffer & Quạt phẳng',
    simMode: 'spatial3d',
    scriptId: 'script-cone-depth-unfold',
  },
  {
    id: 'idx-parabola',
    gradeKey: 'lop10',
    gradeLabel: 'Lớp 10',
    topicLabel: 'Hàm số bậc hai',
    titleVi: 'Parabol y = ax² + bx + c & Biện luận Δ',
    simMode: 'parabola',
  },
  {
    id: 'idx-triangle',
    gradeKey: 'thcs',
    gradeLabel: 'Lớp 8 – 9',
    topicLabel: 'Hình học phẳng',
    titleVi: 'Bất biến diện tích tam giác & Đường cao AH',
    simMode: 'triangle',
  },
];

export function MathVisualSimulator({ lang }: MathVisualSimulatorProps) {
  const [simMode, setSimMode] = useState<SimMode>('spatial3d');
  const [gradeFilter, setGradeFilter] = useState<GradeFilter>('all');
  const [showCatalogIndex, setShowCatalogIndex] = useState<boolean>(true);
  const [spatialState, setSpatialState] = useState<SpatialGeometrySyncState>(() => ({
    ...DEFAULT_SPATIAL_GEOMETRY_STATE,
    activeTab: 'lesson_script',
    activeScriptId: SPATIAL_LESSON_SCRIPTS[0].id,
    activeScriptStep: 0,
  }));

  // Quadratic y = a*x^2 + b*x + c
  const [a, setA] = useState<number>(1);
  const [b, setB] = useState<number>(-2);
  const [c, setC] = useState<number>(-3);

  // Triangle ABC with base BC along y=0 (x from -3 to 3) and movable apex A(ax, ay)
  const [apexX, setApexX] = useState<number>(1);
  const [apexY, setApexY] = useState<number>(4);
  const [baseHalf, setBaseHalf] = useState<number>(3);

  const visibleCatalog = useMemo(
    () =>
      gradeFilter === 'all'
        ? EDITORIAL_LAB_INDEX
        : EDITORIAL_LAB_INDEX.filter((item) => item.gradeKey === gradeFilter),
    [gradeFilter]
  );

  const launchCatalogItem = (item: QuickLabCard) => {
    setSimMode(item.simMode);
    if (item.simMode === 'spatial3d' && item.scriptId) {
      const sc =
        SPATIAL_LESSON_SCRIPTS.find((s) => s.id === item.scriptId) ||
        SPATIAL_LESSON_SCRIPTS[0];
      const cue = sc.steps[0].cue;
      setSpatialState((prev) => ({
        ...prev,
        activeTab: 'lesson_script',
        activeScriptId: sc.id,
        activeScriptStep: 0,
        solidKind: sc.solidKind,
        baseSize: sc.baseSize,
        height: sc.height,
        showAltitude: cue.showAltitude ?? true,
        xrayMode: cue.xrayMode ?? true,
        autoDashedHidden: cue.autoDashedHidden ?? true,
        angleVisual: cue.angleVisual ?? 'none',
        sectionEnabled: cue.sectionEnabled ?? false,
        unfoldProgress: cue.unfoldProgress ?? 0,
        cameraPreset: cue.cameraPreset ?? 'textbook_34',
        updatedAt: new Date().toISOString(),
      }));
    }
  };

  // Quadratic calculations
  const quadStats = useMemo(() => {
    const safeA = Math.abs(a) < 0.05 ? 0.5 : a;
    const vx = -b / (2 * safeA);
    const vy = safeA * vx * vx + b * vx + c;
    const delta = b * b - 4 * safeA * c;
    let roots: number[] = [];
    if (delta > 0.0001) {
      const sq = Math.sqrt(delta);
      roots = [(-b - sq) / (2 * safeA), (-b + sq) / (2 * safeA)].sort((x, y) => x - y);
    } else if (Math.abs(delta) <= 0.0001) {
      roots = [vx];
    }

    const toSvgX = (x: number) => ((x + 6) / 12) * 360;
    const toSvgY = (y: number) => ((6 - y) / 12) * 260;

    const points: string[] = [];
    for (let x = -6; x <= 6; x += 0.15) {
      const y = safeA * x * x + b * x + c;
      if (y >= -9 && y <= 9) {
        points.push(`${toSvgX(x).toFixed(1)},${toSvgY(y).toFixed(1)}`);
      }
    }

    return { safeA, vx, vy, delta, roots, points: points.join(' '), toSvgX, toSvgY };
  }, [a, b, c]);

  // Triangle calculations
  const triStats = useMemo(() => {
    const baseLen = baseHalf * 2;
    const area = 0.5 * baseLen * apexY;
    const ab = Math.hypot(apexX - -baseHalf, apexY);
    const ac = Math.hypot(apexX - baseHalf, apexY);
    const toSvgX = (x: number) => ((x + 6) / 12) * 360;
    const toSvgY = (y: number) => ((6 - y) / 8) * 240 + 10;
    return { baseLen, area, ab, ac, toSvgX, toSvgY };
  }, [apexX, apexY, baseHalf]);

  function handleReset() {
    if (simMode === 'parabola') {
      setA(1);
      setB(-2);
      setC(-3);
    } else {
      setApexX(1);
      setApexY(4);
      setBaseHalf(3);
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Primary Lab Switcher Bar */}
      <div className="px-4 sm:px-5 py-3 border-b border-white/10 bg-[#0D1E34] flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0F2D52] border border-white/10 rounded-lg">
          <button
            type="button"
            onClick={() => setSimMode('spatial3d')}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              simMode === 'spatial3d'
                ? 'bg-[#C8102E] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Box className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'vi' ? 'Hình 3D & Kịch bản' : '3D Spatial Scripts'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSimMode('derivative')}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              simMode === 'derivative'
                ? 'bg-[#C8102E] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'vi' ? 'Đồ thị f(x) ↔ f′(x)' : 'Derivative Lab'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSimMode('integral3d')}
            className={`px-2.5 py-1.5 text-xs font-semibold rounded-md transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              simMode === 'integral3d'
                ? 'bg-[#C8102E] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'vi' ? 'Tích phân 3D' : '3D Integral'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSimMode('parabola')}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              simMode === 'parabola'
                ? 'bg-[#C8102E] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {lang === 'vi' ? 'Parabol' : 'Parabola'}
          </button>

          <button
            type="button"
            onClick={() => setSimMode('triangle')}
            className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              simMode === 'triangle'
                ? 'bg-[#C8102E] text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            {lang === 'vi' ? 'Tam giác' : 'Triangle'}
          </button>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCatalogIndex((v) => !v)}
            className="h-8 px-2.5 rounded-md border border-white/15 text-xs text-slate-200 hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{showCatalogIndex ? 'Ẩn mục lục nhanh' : 'Sổ tra cứu bài minh họa'}</span>
          </button>

          {(simMode === 'parabola' || simMode === 'triangle') && (
            <button
              type="button"
              onClick={handleReset}
              className="h-8 px-2.5 rounded-md border border-white/15 text-xs text-slate-200 hover:bg-white/10 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'vi' ? 'Mặc định' : 'Reset'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Editorial Quick-Reference Catalog Strip (Inspired by Noctorium's Indexed Reference Book) */}
      {showCatalogIndex && (
        <div className="px-4 sm:px-5 py-3 bg-[#0B1B30] border-b border-white/10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Compass className="w-3.5 h-3.5 text-amber-400 shrink-0" aria-hidden="true" />
              <span className="font-semibold text-white">Sổ tra cứu kịch bản minh họa nhanh</span>
              <span aria-hidden="true" className="text-slate-500">·</span>
              <span className="text-slate-400">Chọn chuyên đề để mở ngay mô phỏng tương ứng</span>
            </div>

            <div className="inline-flex items-center gap-1 bg-[#0F2D52] p-0.5 rounded-md border border-white/10">
              {(
                [
                  { id: 'all', label: 'Tất cả' },
                  { id: 'thcs', label: 'THCS' },
                  { id: 'lop10', label: 'Lớp 10' },
                  { id: 'lop11', label: 'Lớp 11' },
                  { id: 'lop12', label: 'Lớp 12' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setGradeFilter(f.id)}
                  className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    gradeFilter === f.id
                      ? 'bg-white text-[#0F2D52] font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-2">
            {visibleCatalog.map((item) => {
              const isSelected =
                simMode === item.simMode &&
                (!item.scriptId || spatialState.activeScriptId === item.scriptId);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => launchCatalogItem(item)}
                  className={`text-left px-3 py-2 rounded-lg border transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#163B6B] border-amber-400/60 text-white'
                      : 'bg-[#0F2D52]/75 border-white/10 text-slate-200 hover:bg-[#163B6B]/70'
                  }`}
                >
                  <p className="text-[11px] text-slate-300">
                    <span className="font-semibold text-amber-300">{item.gradeLabel}</span>
                    <span aria-hidden="true" className="mx-1.5 text-slate-500">·</span>
                    <span>{item.topicLabel}</span>
                  </p>
                  <p className="text-xs font-semibold text-white mt-0.5 truncate">
                    {item.titleVi}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Simulation Viewport */}
      {simMode === 'spatial3d' && (
        <div className="p-3 sm:p-4 flex-1">
          <SpatialGeometry3DStudio
            lang={lang}
            syncedState={spatialState}
            onSyncedStateChange={setSpatialState}
            canvasHeight={340}
            compact
          />
        </div>
      )}

      {simMode === 'derivative' && (
        <div className="p-3 sm:p-4 flex-1">
          <DerivativeGraphLab lang={lang} />
        </div>
      )}

      {simMode === 'integral3d' && (
        <div className="p-3 sm:p-4 flex-1">
          <IntegralVolume3DLab lang={lang} height={330} />
        </div>
      )}

      {(simMode === 'parabola' || simMode === 'triangle') && (
        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            {/* Interactive SVG Coordinate Canvas (7 cols) */}
            <div className="md:col-span-7 bg-[#0F2D52] border border-white/12 rounded-lg p-3">
              {simMode === 'parabola' ? (
                <svg
                  viewBox="0 0 360 260"
                  className="w-full h-auto block"
                  role="img"
                  aria-label="Interactive quadratic parabola graph"
                >
                  {[-4, -2, 2, 4].map((v) => (
                    <g key={`grid-${v}`}>
                      <line
                        x1={quadStats.toSvgX(v)}
                        y1={0}
                        x2={quadStats.toSvgX(v)}
                        y2={260}
                        stroke="rgba(255,255,255,0.08)"
                        strokeWidth="1"
                      />
                      <line
                        x1={0}
                        y1={quadStats.toSvgY(v)}
                        x2={360}
                        y2={quadStats.toSvgY(v)}
                        stroke="rgba(255,255,255,0.08)"
                        strokeWidth="1"
                      />
                    </g>
                  ))}
                  <line x1={0} y1={130} x2={360} y2={130} stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
                  <line x1={180} y1={0} x2={180} y2={260} stroke="rgba(255,255,255,0.35)" strokeWidth="1.2" />
                  <text x={346} y={124} fill="#94A3B8" fontSize="10" fontFamily="JetBrains Mono">x</text>
                  <text x={186} y={14} fill="#94A3B8" fontSize="10" fontFamily="JetBrains Mono">y</text>

                  <line
                    x1={quadStats.toSvgX(quadStats.vx)}
                    y1={0}
                    x2={quadStats.toSvgX(quadStats.vx)}
                    y2={260}
                    stroke="#38BDF8"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                    opacity="0.7"
                  />

                  <polyline
                    fill="none"
                    stroke="#E8455E"
                    strokeWidth="2.4"
                    points={quadStats.points}
                  />

                  {quadStats.vy >= -6 && quadStats.vy <= 6 && (
                    <g>
                      <circle
                        cx={quadStats.toSvgX(quadStats.vx)}
                        cy={quadStats.toSvgY(quadStats.vy)}
                        r="4.5"
                        fill="#38BDF8"
                        stroke="#0F2D52"
                        strokeWidth="1.5"
                      />
                      <text
                        x={Math.min(285, Math.max(12, quadStats.toSvgX(quadStats.vx) + 8))}
                        y={Math.min(248, Math.max(18, quadStats.toSvgY(quadStats.vy) - 6))}
                        fill="#E2E8F0"
                        fontSize="10"
                        fontFamily="JetBrains Mono"
                      >
                        I({quadStats.vx.toFixed(1)}, {quadStats.vy.toFixed(1)})
                      </text>
                    </g>
                  )}

                  {quadStats.roots.map((r, i) =>
                    r >= -6 && r <= 6 ? (
                      <circle
                        key={`root-${i}`}
                        cx={quadStats.toSvgX(r)}
                        cy={130}
                        r="4"
                        fill="#FFFFFF"
                        stroke="#C8102E"
                        strokeWidth="1.8"
                      />
                    ) : null
                  )}
                </svg>
              ) : (
                <svg
                  viewBox="0 0 360 260"
                  className="w-full h-auto block"
                  role="img"
                  aria-label="Interactive triangle and altitude diagram"
                >
                  {[0, 2, 4].map((yVal) => (
                    <line
                      key={`h-${yVal}`}
                      x1={10}
                      y1={triStats.toSvgY(yVal)}
                      x2={350}
                      y2={triStats.toSvgY(yVal)}
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="1"
                    />
                  ))}

                  <line
                    x1={12}
                    y1={triStats.toSvgY(apexY)}
                    x2={348}
                    y2={triStats.toSvgY(apexY)}
                    stroke="#38BDF8"
                    strokeDasharray="4 4"
                    strokeWidth="1"
                    opacity="0.65"
                  />

                  <polygon
                    points={`${triStats.toSvgX(-baseHalf)},${triStats.toSvgY(0)} ${triStats.toSvgX(baseHalf)},${triStats.toSvgY(0)} ${triStats.toSvgX(apexX)},${triStats.toSvgY(apexY)}`}
                    fill="rgba(200, 16, 46, 0.16)"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />

                  <line
                    x1={triStats.toSvgX(apexX)}
                    y1={triStats.toSvgY(apexY)}
                    x2={triStats.toSvgX(apexX)}
                    y2={triStats.toSvgY(0)}
                    stroke="#E8455E"
                    strokeWidth="2"
                    strokeDasharray="3 3"
                  />

                  <rect
                    x={triStats.toSvgX(apexX)}
                    y={triStats.toSvgY(0) - 9}
                    width="9"
                    height="9"
                    fill="none"
                    stroke="#E8455E"
                    strokeWidth="1.2"
                  />

                  <circle cx={triStats.toSvgX(apexX)} cy={triStats.toSvgY(apexY)} r="4.5" fill="#E8455E" />
                  <circle cx={triStats.toSvgX(-baseHalf)} cy={triStats.toSvgY(0)} r="4" fill="#FFFFFF" />
                  <circle cx={triStats.toSvgX(baseHalf)} cy={triStats.toSvgY(0)} r="4" fill="#FFFFFF" />
                  <circle cx={triStats.toSvgX(apexX)} cy={triStats.toSvgY(0)} r="3.5" fill="#38BDF8" />

                  <text x={triStats.toSvgX(apexX) - 4} y={triStats.toSvgY(apexY) - 10} fill="#FFFFFF" fontSize="11" fontFamily="JetBrains Mono">A</text>
                  <text x={triStats.toSvgX(-baseHalf) - 12} y={triStats.toSvgY(0) + 16} fill="#FFFFFF" fontSize="11" fontFamily="JetBrains Mono">B</text>
                  <text x={triStats.toSvgX(baseHalf) + 6} y={triStats.toSvgY(0) + 16} fill="#FFFFFF" fontSize="11" fontFamily="JetBrains Mono">C</text>
                  <text x={triStats.toSvgX(apexX) - 4} y={triStats.toSvgY(0) + 16} fill="#38BDF8" fontSize="11" fontFamily="JetBrains Mono">H</text>
                </svg>
              )}
            </div>

            {/* Sliders & Live Readouts (5 cols) */}
            <div className="md:col-span-5 space-y-4">
              {simMode === 'parabola' ? (
                <>
                  <div className="p-3 bg-[#0F2D52] border border-white/10 rounded-lg font-mono text-xs space-y-1.5 tabular-nums">
                    <p className="text-white font-semibold">
                      y = {quadStats.safeA.toFixed(1)}x² {b >= 0 ? '+' : '-'} {Math.abs(b).toFixed(1)}x{' '}
                      {c >= 0 ? '+' : '-'} {Math.abs(c).toFixed(1)}
                    </p>
                    <p className="text-slate-300">
                      Δ = b² - 4ac = <span className="text-[#38BDF8] font-semibold">{quadStats.delta.toFixed(2)}</span>
                    </p>
                    <p className="text-slate-300">
                      {quadStats.roots.length === 2
                        ? `2 nghiệm: x₁=${quadStats.roots[0].toFixed(2)}, x₂=${quadStats.roots[1].toFixed(2)}`
                        : quadStats.roots.length === 1
                        ? `Nghiệm kép: x = ${quadStats.roots[0].toFixed(2)}`
                        : lang === 'vi'
                        ? 'Vô nghiệm thực (Δ < 0 · Đồ thị không cắt Ox)'
                        : 'No real roots (Δ < 0 · Does not cross Ox)'}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <label htmlFor="sim-a" className="text-slate-200">
                          {lang === 'vi' ? 'Hệ số bậc hai (a)' : 'Leading coeff (a)'}
                        </label>
                        <span className="font-mono text-[#E8455E] tabular-nums">{quadStats.safeA.toFixed(1)}</span>
                      </div>
                      <input
                        id="sim-a"
                        type="range"
                        min={-2}
                        max={2}
                        step={0.5}
                        value={a}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setA(v === 0 ? 0.5 : v);
                        }}
                        className="w-full accent-[#C8102E] cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <label htmlFor="sim-b" className="text-slate-200">
                          {lang === 'vi' ? 'Hệ số bậc nhất (b)' : 'Linear coeff (b)'}
                        </label>
                        <span className="font-mono text-[#38BDF8] tabular-nums">{b.toFixed(1)}</span>
                      </div>
                      <input
                        id="sim-b"
                        type="range"
                        min={-4}
                        max={4}
                        step={0.5}
                        value={b}
                        onChange={(e) => setB(Number(e.target.value))}
                        className="w-full accent-[#C8102E] cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <label htmlFor="sim-c" className="text-slate-200">
                          {lang === 'vi' ? 'Tung độ gốc (c)' : 'Y-intercept (c)'}
                        </label>
                        <span className="font-mono text-white tabular-nums">{c.toFixed(1)}</span>
                      </div>
                      <input
                        id="sim-c"
                        type="range"
                        min={-4}
                        max={4}
                        step={0.5}
                        value={c}
                        onChange={(e) => setC(Number(e.target.value))}
                        className="w-full accent-[#C8102E] cursor-pointer"
                      />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="p-3 bg-[#0F2D52] border border-white/10 rounded-lg font-mono text-xs space-y-1.5 tabular-nums">
                    <p className="text-white font-semibold">
                      S = ½ · BC · AH = <span className="text-[#E8455E]">{triStats.area.toFixed(2)}</span> đvdt
                    </p>
                    <p className="text-slate-300">
                      BC = {triStats.baseLen.toFixed(1)} · AH = {apexY.toFixed(1)}
                    </p>
                    <p className="text-slate-300">
                      AB = {triStats.ab.toFixed(2)} · AC = {triStats.ac.toFixed(2)}
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <label htmlFor="sim-ax" className="text-slate-200">
                          {lang === 'vi' ? 'Trượt đỉnh A ngang (xₐ)' : 'Slide apex A horizontally'}
                        </label>
                        <span className="font-mono text-[#38BDF8] tabular-nums">{apexX.toFixed(1)}</span>
                      </div>
                      <input
                        id="sim-ax"
                        type="range"
                        min={-4.5}
                        max={4.5}
                        step={0.5}
                        value={apexX}
                        onChange={(e) => setApexX(Number(e.target.value))}
                        className="w-full accent-[#C8102E] cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <label htmlFor="sim-ay" className="text-slate-200">
                          {lang === 'vi' ? 'Chiều cao AH' : 'Altitude AH'}
                        </label>
                        <span className="font-mono text-[#E8455E] tabular-nums">{apexY.toFixed(1)}</span>
                      </div>
                      <input
                        id="sim-ay"
                        type="range"
                        min={1.5}
                        max={5}
                        step={0.5}
                        value={apexY}
                        onChange={(e) => setApexY(Number(e.target.value))}
                        className="w-full accent-[#C8102E] cursor-pointer"
                      />
                    </div>

                    <div>
                      <div className="flex justify-between text-xs mb-1">
                        <label htmlFor="sim-bc" className="text-slate-200">
                          {lang === 'vi' ? 'Độ dài đáy BC' : 'Base length BC'}
                        </label>
                        <span className="font-mono text-white tabular-nums">{triStats.baseLen.toFixed(1)}</span>
                      </div>
                      <input
                        id="sim-bc"
                        type="range"
                        min={1.5}
                        max={4.5}
                        step={0.5}
                        value={baseHalf}
                        onChange={(e) => setBaseHalf(Number(e.target.value))}
                        className="w-full accent-[#C8102E] cursor-pointer"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-lg bg-[#0F2D52] border border-white/10 text-xs text-slate-200 leading-relaxed">
            <span className="font-semibold text-white">
              {lang === 'vi' ? 'Bản chất khai sáng: ' : 'Conceptual insight: '}
            </span>
            {simMode === 'parabola'
              ? lang === 'vi'
                ? 'Khi dịch c lên cao làm đỉnh Parabol vượt qua trục hoành (với a > 0), Δ chuyển sang âm — học sinh nhìn thấy ngay vì sao phương trình vô nghiệm thay vì chỉ thuộc lòng "Δ < 0 vô nghiệm".'
                : 'Raising c lifts the parabola above the x-axis (for a > 0), turning Δ negative—showing visually why no real roots exist.'
              : lang === 'vi'
              ? 'Hãy thử trượt đỉnh A ngang dọc đường song song xanh: cạnh AB và AC thay đổi liên tục nhưng diện tích S hoàn toàn bất biến! Đây là chìa khóa giải hàng loạt bài toán tỷ số diện tích THCS.'
              : 'Slide apex A horizontally along the dashed parallel line: sides AB and AC stretch, yet area S remains strictly invariant.'}
          </div>
        </div>
      )}
    </div>
  );
}
