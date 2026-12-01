import { useEffect, useMemo, useState } from 'react';
import { Play, Pause, RotateCcw, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import type { Lang } from '../types/app';
import { DERIVATIVE_LESSON_STEPS } from '../data/interactiveMathScripts';
import { MathFormula } from './MathFormula';

interface DerivativeGraphLabProps {
  lang?: Lang;
}

const PRESETS = [
  { id: 'cubic-standard', labelVi: 'Bậc 3 chuẩn (2 cực trị)', a: 1 / 3, b: 0, c: -1, d: 0 },
  { id: 'cubic-neg', labelVi: 'Hệ số a < 0 (Đảo chiều)', a: -1 / 3, b: 0, c: 1, d: 0.5 },
  { id: 'cubic-shifted', labelVi: 'Bậc 3 lệch tâm', a: 0.35, b: -0.6, c: -0.8, d: 0.5 },
  { id: 'cubic-mono', labelVi: 'Luôn đồng biến (Δ′ ≤ 0)', a: 0.3, b: 0, c: 0.6, d: 0 },
];

export function DerivativeGraphLab({ lang = 'vi' }: DerivativeGraphLabProps) {
  // f(x) = a*x^3 + b*x^2 + c*x + d
  const [a, setA] = useState<number>(1 / 3);
  const [b, setB] = useState<number>(0);
  const [c, setC] = useState<number>(-1);
  const [d, setD] = useState<number>(0);

  const [x0, setX0] = useState<number>(-1.0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [showTangent, setShowTangent] = useState<boolean>(true);
  const [showSignBands, setShowSignBands] = useState<boolean>(true);
  const [activeStepIdx, setActiveStepIdx] = useState<number>(0);

  // Smooth sweep animation for x0 when teacher clicks Play
  useEffect(() => {
    if (!isPlaying) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setX0((prev) => {
        const next = prev + dt * 1.15;
        return next > 2.8 ? -2.8 : next;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying]);

  const applyStep = (idx: number) => {
    const safeIdx = Math.max(0, Math.min(DERIVATIVE_LESSON_STEPS.length - 1, idx));
    const st = DERIVATIVE_LESSON_STEPS[safeIdx];
    setActiveStepIdx(safeIdx);
    setIsPlaying(false);
    // Ensure standard 2-extrema cubic when stepping through canonical proof
    if (safeIdx > 0 && Math.abs(a - 1 / 3) > 0.25 && Math.abs(c + 1) > 0.5) {
      setA(1 / 3);
      setB(0);
      setC(-1);
      setD(0);
    }
    setX0(st.targetX0);
    setShowTangent(st.showTangent);
    setShowSignBands(st.showSignBands);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setA(1 / 3);
    setB(0);
    setC(-1);
    setD(0);
    setX0(-1.0);
    setShowTangent(true);
    setShowSignBands(true);
    setActiveStepIdx(0);
  };

  const math = useMemo(() => {
    const f = (x: number) => a * x * x * x + b * x * x + c * x + d;
    const fp = (x: number) => 3 * a * x * x + 2 * b * x + c;

    // Critical points: 3a x^2 + 2b x + c = 0
    const qa = 3 * a;
    const qb = 2 * b;
    const qc = c;
    const disc = qb * qb - 4 * qa * qc;
    let critPoints: number[] = [];
    if (Math.abs(qa) > 1e-5) {
      if (disc > 1e-4) {
        const sq = Math.sqrt(disc);
        critPoints = [(-qb - sq) / (2 * qa), (-qb + sq) / (2 * qa)].sort((p, q) => p - q);
      } else if (Math.abs(disc) <= 1e-4) {
        critPoints = [-qb / (2 * qa)];
      }
    }

    const xMin = -3.2;
    const xMax = 3.2;
    const yMin = -4.2;
    const yMax = 4.2;
    const W = 420;
    const H1 = 205; // Top graph f(x)
    const H2 = 155; // Bottom graph f'(x)

    const toSvgX = (x: number) => ((x - xMin) / (xMax - xMin)) * W;
    const toSvgY1 = (y: number) => ((yMax - y) / (yMax - yMin)) * H1;
    const toSvgY2 = (y: number) => ((yMax - y) / (yMax - yMin)) * H2;

    const fxPts: string[] = [];
    const fpxPts: string[] = [];
    for (let x = xMin; x <= xMax; x += 0.06) {
      const y1 = f(x);
      if (y1 >= yMin - 2 && y1 <= yMax + 2) {
        fxPts.push(`${toSvgX(x).toFixed(1)},${toSvgY1(y1).toFixed(1)}`);
      }
      const y2 = fp(x);
      if (y2 >= yMin - 2 && y2 <= yMax + 2) {
        fpxPts.push(`${toSvgX(x).toFixed(1)},${toSvgY2(y2).toFixed(1)}`);
      }
    }

    // Build monotonicity intervals on [xMin, xMax]
    const bounds = [xMin, ...critPoints.filter((cp) => cp > xMin && cp < xMax), xMax];
    const intervals = [];
    for (let i = 0; i < bounds.length - 1; i++) {
      const left = bounds[i];
      const right = bounds[i + 1];
      const mid = (left + right) / 2;
      const sign = fp(mid) > 1e-4 ? '+' : fp(mid) < -1e-4 ? '-' : '0';
      intervals.push({ left, right, sign });
    }

    const y0 = f(x0);
    const slope = fp(x0);

    // Tangent segment centered at x0 with visual half-span dx = 1.05
    const tanDx = 1.05;
    const tx1 = x0 - tanDx;
    const ty1 = y0 + slope * (tx1 - x0);
    const tx2 = x0 + tanDx;
    const ty2 = y0 + slope * (tx2 - x0);

    // Build readable LaTeX for current polynomial
    const fmtCoef = (val: number, sym: string, first = false) => {
      if (Math.abs(val) < 0.01) return '';
      const sign = val < 0 ? ' - ' : first ? '' : ' + ';
      const absV = Math.abs(val);
      const numStr = Math.abs(absV - 1 / 3) < 0.02
        ? '\\frac{1}{3}'
        : Math.abs(absV - 1) < 0.02 && sym
          ? ''
          : absV.toFixed(2).replace(/\.00$/, '');
      return `${sign}${numStr}${sym}`;
    };
    const fxLatex = `f(x) = ${fmtCoef(a, 'x^3', true)}${fmtCoef(b, 'x^2')}${fmtCoef(c, 'x')}${fmtCoef(d, '') || (Math.abs(a) < 0.01 && Math.abs(b) < 0.01 && Math.abs(c) < 0.01 ? '0' : '')}`;
    const fpxLatex = `f'(x) = ${fmtCoef(3 * a, 'x^2', true)}${fmtCoef(2 * b, 'x')}${fmtCoef(c, '')}`;

    return {
      f,
      fp,
      critPoints,
      intervals,
      W,
      H1,
      H2,
      toSvgX,
      toSvgY1,
      toSvgY2,
      fxPts: fxPts.join(' '),
      fpxPts: fpxPts.join(' '),
      y0,
      slope,
      tx1,
      ty1,
      tx2,
      ty2,
      fxLatex,
      fpxLatex,
    };
  }, [a, b, c, d, x0]);

  const currentStep = DERIVATIVE_LESSON_STEPS[activeStepIdx];

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden text-slate-900">
      {/* Compact Editorial Header Bar */}
      <div className="px-4 py-2.5 bg-[#0F2D52] text-white flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold tracking-tight">
            {lang === 'vi'
              ? 'Đọc Đồ Thị Đạo Hàm f(x) ↔ f′(x) & Tiếp Tuyến Sống'
              : 'Synchronized f(x) ↔ f′(x) Derivative & Tangent Lab'}
          </p>
          <p className="text-[11px] text-slate-300">
            Lớp 12 · Chương 1 Ứng dụng Đạo hàm · Kéo x₀ hoặc bấm từng bước giảng
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setA(p.a);
                setB(p.b);
                setC(p.c);
                setD(p.d);
              }}
              className="px-2 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[11px] font-medium text-slate-100 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {p.labelVi}
            </button>
          ))}
          <button
            type="button"
            onClick={handleReset}
            className="px-2 py-1 rounded-md border border-white/20 text-[11px] text-slate-200 hover:bg-white/10 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" aria-hidden="true" />
            <span>Mặc định</span>
          </button>
        </div>
      </div>

      {/* Main Two-Zone Educational Layout: Left Twin-Graph Canvas (7 cols) + Right Script & Controls (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12">
        {/* LEFT: Synchronized Twin Graphs */}
        <div className="lg:col-span-7 p-4 bg-[#F8FAFC] border-b lg:border-b-0 lg:border-r border-slate-200 space-y-3">
          {/* Top Graph: y = f(x) */}
          <div className="bg-white border border-slate-200 rounded-lg p-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1.5 px-1">
              <span className="font-bold text-[#0F2D52]">1. Đồ thị hàm số y = f(x)</span>
              <span className="text-slate-500 font-mono tabular-nums">
                M({x0.toFixed(2)}; {math.y0.toFixed(2)}) · k = f′(x₀) ={' '}
                <strong className={math.slope >= 0 ? 'text-emerald-700' : 'text-[#C8102E]'}>
                  {math.slope.toFixed(2)}
                </strong>
              </span>
            </div>

            <svg
              viewBox={`0 0 ${math.W} ${math.H1}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Đồ thị hàm số f(x) và tiếp tuyến tại x0"
            >
              {/* Monotonicity vertical sign bands */}
              {showSignBands &&
                math.intervals.map((iv, idx) => (
                  <rect
                    key={`band-top-${idx}`}
                    x={math.toSvgX(iv.left)}
                    y={0}
                    width={Math.max(0, math.toSvgX(iv.right) - math.toSvgX(iv.left))}
                    height={math.H1}
                    fill={
                      iv.sign === '+'
                        ? 'rgba(5, 150, 105, 0.08)'
                        : iv.sign === '-'
                          ? 'rgba(200, 16, 46, 0.08)'
                          : 'transparent'
                    }
                  />
                ))}

              {/* Subtle grid */}
              {[-3, -2, -1, 1, 2, 3].map((gx) => (
                <line
                  key={`gx-${gx}`}
                  x1={math.toSvgX(gx)}
                  y1={0}
                  x2={math.toSvgX(gx)}
                  y2={math.H1}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
              ))}
              {[-3, -2, -1, 1, 2, 3].map((gy) => (
                <line
                  key={`gy-${gy}`}
                  x1={0}
                  y1={math.toSvgY1(gy)}
                  x2={math.W}
                  y2={math.toSvgY1(gy)}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
              ))}

              {/* Coordinate axes */}
              <line x1={0} y1={math.toSvgY1(0)} x2={math.W} y2={math.toSvgY1(0)} stroke="#64748B" strokeWidth="1.2" />
              <line x1={math.toSvgX(0)} y1={0} x2={math.toSvgX(0)} y2={math.H1} stroke="#64748B" strokeWidth="1.2" />
              <text x={math.W - 14} y={math.toSvgY1(0) - 5} fill="#475569" fontSize="10" fontFamily="JetBrains Mono">x</text>
              <text x={math.toSvgX(0) + 6} y={13} fill="#475569" fontSize="10" fontFamily="JetBrains Mono">y</text>

              {/* Vertical guide lines at critical points */}
              {math.critPoints.map((cp, idx) => (
                <line
                  key={`crit-top-${idx}`}
                  x1={math.toSvgX(cp)}
                  y1={0}
                  x2={math.toSvgX(cp)}
                  y2={math.H1}
                  stroke="#94A3B8"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              ))}

              {/* Main curve f(x) */}
              <polyline fill="none" stroke="#0F2D52" strokeWidth="2.5" points={math.fxPts} />

              {/* Extrema markers */}
              {math.critPoints.map((cp, idx) => {
                const cy = math.f(cp);
                if (cy < -4.5 || cy > 4.5) return null;
                return (
                  <g key={`ext-dot-${idx}`}>
                    <circle
                      cx={math.toSvgX(cp)}
                      cy={math.toSvgY1(cy)}
                      r="4"
                      fill="#FFFFFF"
                      stroke="#D97706"
                      strokeWidth="2"
                    />
                  </g>
                );
              })}

              {/* Vertical sync hairline for x0 */}
              <line
                x1={math.toSvgX(x0)}
                y1={0}
                x2={math.toSvgX(x0)}
                y2={math.H1}
                stroke="#C8102E"
                strokeDasharray="4 3"
                strokeWidth="1.2"
              />

              {/* Live Tangent Line at x0 */}
              {showTangent && math.y0 >= -5 && math.y0 <= 5 && (
                <line
                  x1={math.toSvgX(math.tx1)}
                  y1={math.toSvgY1(math.ty1)}
                  x2={math.toSvgX(math.tx2)}
                  y2={math.toSvgY1(math.ty2)}
                  stroke={math.slope >= 0 ? '#059669' : '#C8102E'}
                  strokeWidth="2.2"
                />
              )}

              {/* Active probe point M(x0, f(x0)) */}
              {math.y0 >= -4.8 && math.y0 <= 4.8 && (
                <circle
                  cx={math.toSvgX(x0)}
                  cy={math.toSvgY1(math.y0)}
                  r="5.5"
                  fill="#C8102E"
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
              )}
            </svg>
          </div>

          {/* Bottom Graph: y = f'(x) aligned on exact same X scale */}
          <div className="bg-white border border-slate-200 rounded-lg p-2.5">
            <div className="flex items-center justify-between text-[11px] mb-1.5 px-1">
              <span className="font-bold text-[#C8102E]">2. Đồ thị đạo hàm y = f′(x) (Cùng trục x)</span>
              <span className="text-slate-500 font-mono tabular-nums">
                {math.slope > 0.04
                  ? 'f′(x₀) > 0 · Hàm đồng biến ↗'
                  : math.slope < -0.04
                    ? 'f′(x₀) < 0 · Hàm nghịch biến ↘'
                    : 'f′(x₀) ≈ 0 · Tiếp tuyến nằm ngang →'}
              </span>
            </div>

            <svg
              viewBox={`0 0 ${math.W} ${math.H2}`}
              className="w-full h-auto block select-none"
              role="img"
              aria-label="Đồ thị đạo hàm f'(x)"
            >
              {/* Monotonicity vertical sign bands aligned */}
              {showSignBands &&
                math.intervals.map((iv, idx) => (
                  <rect
                    key={`band-bot-${idx}`}
                    x={math.toSvgX(iv.left)}
                    y={0}
                    width={Math.max(0, math.toSvgX(iv.right) - math.toSvgX(iv.left))}
                    height={math.H2}
                    fill={
                      iv.sign === '+'
                        ? 'rgba(5, 150, 105, 0.08)'
                        : iv.sign === '-'
                          ? 'rgba(200, 16, 46, 0.08)'
                          : 'transparent'
                    }
                  />
                ))}

              {[-3, -2, -1, 1, 2, 3].map((gx) => (
                <line
                  key={`bgx-${gx}`}
                  x1={math.toSvgX(gx)}
                  y1={0}
                  x2={math.toSvgX(gx)}
                  y2={math.H2}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                />
              ))}

              {/* Axes */}
              <line x1={0} y1={math.toSvgY2(0)} x2={math.W} y2={math.toSvgY2(0)} stroke="#475569" strokeWidth="1.3" />
              <line x1={math.toSvgX(0)} y1={0} x2={math.toSvgX(0)} y2={math.H2} stroke="#64748B" strokeWidth="1.1" />
              <text x={math.W - 14} y={math.toSvgY2(0) - 5} fill="#475569" fontSize="10" fontFamily="JetBrains Mono">x</text>
              <text x={math.toSvgX(0) + 6} y={13} fill="#C8102E" fontSize="10" fontFamily="JetBrains Mono">f′</text>

              {/* Critical point zeros on Ox */}
              {math.critPoints.map((cp, idx) => (
                <g key={`zero-${idx}`}>
                  <line
                    x1={math.toSvgX(cp)}
                    y1={0}
                    x2={math.toSvgX(cp)}
                    y2={math.H2}
                    stroke="#94A3B8"
                    strokeDasharray="3 3"
                    strokeWidth="1"
                  />
                  <circle
                    cx={math.toSvgX(cp)}
                    cy={math.toSvgY2(0)}
                    r="4.5"
                    fill="#D97706"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                </g>
              ))}

              {/* Parabola f'(x) */}
              <polyline fill="none" stroke="#C8102E" strokeWidth="2.3" points={math.fpxPts} />

              {/* Vertical sync hairline */}
              <line
                x1={math.toSvgX(x0)}
                y1={0}
                x2={math.toSvgX(x0)}
                y2={math.H2}
                stroke="#C8102E"
                strokeDasharray="4 3"
                strokeWidth="1.2"
              />

              {/* Signed height bar from Ox to f'(x0) */}
              {math.slope >= -4.5 && math.slope <= 4.5 && (
                <>
                  <line
                    x1={math.toSvgX(x0)}
                    y1={math.toSvgY2(0)}
                    x2={math.toSvgX(x0)}
                    y2={math.toSvgY2(math.slope)}
                    stroke={math.slope >= 0 ? '#059669' : '#C8102E'}
                    strokeWidth="3.5"
                  />
                  <circle
                    cx={math.toSvgX(x0)}
                    cy={math.toSvgY2(math.slope)}
                    r="5"
                    fill={math.slope >= 0 ? '#059669' : '#C8102E'}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </>
              )}
            </svg>
          </div>

          {/* Live Interactive x0 Scrubber + Play/Pause + Visual Toggles */}
          <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPlaying((p) => !p)}
                  className="px-3 py-1.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? 'Tạm dừng' : 'Quét x₀ tự động'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowTangent((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap cursor-pointer ${
                    showTangent
                      ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  Tiếp tuyến
                </button>

                <button
                  type="button"
                  onClick={() => setShowSignBands((v) => !v)}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1 whitespace-nowrap cursor-pointer ${
                    showSignBands
                      ? 'bg-emerald-50 text-emerald-900 border-emerald-300'
                      : 'bg-white text-slate-700 border-slate-300'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tô dấu f′(x)</span>
                </button>
              </div>

              <span className="font-mono text-xs font-bold text-[#0F2D52] tabular-nums">
                x₀ = {x0.toFixed(2)}
              </span>
            </div>

            <input
              type="range"
              aria-label="Vị trí hoành độ x0"
              min={-2.8}
              max={2.8}
              step={0.05}
              value={x0}
              onChange={(e) => {
                setIsPlaying(false);
                setX0(Number(e.target.value));
              }}
              className="w-full accent-[#C8102E] cursor-pointer"
            />

            {/* Live Mini Variation Table (Bảng biến thiên) */}
            <div className="pt-2 border-t border-slate-100">
              <p className="text-[11px] font-semibold text-slate-600 mb-1.5">
                Bảng xét dấu f′(x) & chiều biến thiên trực tiếp
              </p>
              <div className="overflow-x-auto">
                <table className="w-full text-center text-xs font-mono border border-slate-200 tabular-nums">
                  <tbody>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <td className="py-1 px-2 font-bold text-slate-700 border-r border-slate-200 w-12">x</td>
                      <td className="py-1 px-1 text-slate-500">−∞</td>
                      {math.critPoints.map((cp, idx) => (
                        <td key={`tbl-x-${idx}`} className="py-1 px-2 font-bold text-[#0F2D52]">
                          {cp.toFixed(2)}
                        </td>
                      ))}
                      <td className="py-1 px-1 text-slate-500">+∞</td>
                    </tr>
                    <tr className="border-b border-slate-200">
                      <td className="py-1 px-2 font-bold text-[#C8102E] border-r border-slate-200">f′(x)</td>
                      {math.intervals.map((iv, idx) => (
                        <td
                          key={`tbl-s-${idx}`}
                          colSpan={idx === 0 || idx === math.intervals.length - 1 ? 1 : 1}
                          className={`py-1 px-2 font-bold ${
                            iv.sign === '+'
                              ? 'text-emerald-700 bg-emerald-50/60'
                              : 'text-[#C8102E] bg-rose-50/60'
                          }`}
                        >
                          {iv.sign === '+' ? '+ (↗)' : '− (↘)'}
                        </td>
                      ))}
                      {math.critPoints.length > 0 && (
                        <td className="py-1 px-2 text-slate-500 text-[10px]">
                          {math.critPoints.length} điểm tới hạn
                        </td>
                      )}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT: Synchronized Teaching Script (bai.js pattern) + Parameter Sliders */}
        <div className="lg:col-span-5 p-4 bg-white flex flex-col justify-between gap-4">
          {/* Live Formulas */}
          <div className="space-y-3">
            <div className="p-3 bg-[#F8FAFC] border border-slate-200 rounded-lg space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500">Hàm số & Đạo hàm hiện hành</p>
              <div className="overflow-x-auto">
                <MathFormula latex={math.fxLatex} />
              </div>
              <div className="overflow-x-auto pt-0.5 text-[#C8102E]">
                <MathFormula latex={math.fpxLatex} />
              </div>
            </div>

            {/* Step-by-Step Proof Script Deck */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-[#0F2D52]">
                  Kịch bản giảng đồng bộ (4 bước)
                </h4>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    disabled={activeStepIdx === 0}
                    onClick={() => applyStep(activeStepIdx - 1)}
                    className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                    aria-label="Bước trước"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-[11px] font-mono text-slate-600 px-1 tabular-nums">
                    {activeStepIdx + 1}/{DERIVATIVE_LESSON_STEPS.length}
                  </span>
                  <button
                    type="button"
                    disabled={activeStepIdx === DERIVATIVE_LESSON_STEPS.length - 1}
                    onClick={() => applyStep(activeStepIdx + 1)}
                    className="p-1 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                    aria-label="Bước tiếp theo"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                {DERIVATIVE_LESSON_STEPS.map((st, idx) => {
                  const isActive = idx === activeStepIdx;
                  return (
                    <button
                      key={st.stepNumber}
                      type="button"
                      onClick={() => applyStep(idx)}
                      className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-baseline gap-2">
                        <span
                          className={`text-[11px] font-mono font-bold tabular-nums ${
                            isActive ? 'text-amber-300' : 'text-[#C8102E]'
                          }`}
                        >
                          0{st.stepNumber}.
                        </span>
                        <span className="text-xs font-semibold leading-snug">{st.titleVi}</span>
                      </div>
                      {isActive && (
                        <div className="mt-2 pt-2 border-t border-white/15 space-y-2">
                          <p className="text-[11px] text-slate-200 leading-relaxed">
                            {st.explanationVi}
                          </p>
                          <div className="bg-white/10 rounded px-2 py-1.5 overflow-x-auto text-white">
                            <MathFormula latex={st.formulaLatex} />
                          </div>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Fine Parameter Sliders (a, b, c) */}
          <div className="pt-3 border-t border-slate-200 space-y-2">
            <p className="text-[11px] font-semibold text-slate-600">
              Tự chỉnh hệ số hàm bậc 3 (quan sát cực trị dịch chuyển)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <label className="text-[11px] text-slate-600 space-y-1">
                <span className="flex justify-between font-mono tabular-nums">
                  <span>a</span>
                  <strong className="text-[#0F2D52]">{a.toFixed(2)}</strong>
                </span>
                <input
                  type="range"
                  min={-0.6}
                  max={0.6}
                  step={0.05}
                  value={a}
                  onChange={(e) => {
                    const v = Number(e.target.value);
                    setA(Math.abs(v) < 0.05 ? 0.1 : v);
                  }}
                  className="w-full accent-[#0F2D52] cursor-pointer"
                />
              </label>

              <label className="text-[11px] text-slate-600 space-y-1">
                <span className="flex justify-between font-mono tabular-nums">
                  <span>b</span>
                  <strong className="text-[#0F2D52]">{b.toFixed(2)}</strong>
                </span>
                <input
                  type="range"
                  min={-1.2}
                  max={1.2}
                  step={0.1}
                  value={b}
                  onChange={(e) => setB(Number(e.target.value))}
                  className="w-full accent-[#0F2D52] cursor-pointer"
                />
              </label>

              <label className="text-[11px] text-slate-600 space-y-1">
                <span className="flex justify-between font-mono tabular-nums">
                  <span>c</span>
                  <strong className="text-[#0F2D52]">{c.toFixed(2)}</strong>
                </span>
                <input
                  type="range"
                  min={-2}
                  max={1.5}
                  step={0.1}
                  value={c}
                  onChange={(e) => setC(Number(e.target.value))}
                  className="w-full accent-[#0F2D52] cursor-pointer"
                />
              </label>
            </div>
            <p className="text-[11px] text-slate-500">
              {currentStep.stepNumber === 4
                ? 'Mẹo thi THPT: Thử kéo c > 0 khi a > 0, phương trình f′(x) = 0 vô nghiệm và hàm mất cả 2 cực trị.'
                : 'Thay đổi a, b, c bất kỳ lúc nào — hai đồ thị f(x) và f′(x) luôn khóa trục hoành đồng bộ.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
