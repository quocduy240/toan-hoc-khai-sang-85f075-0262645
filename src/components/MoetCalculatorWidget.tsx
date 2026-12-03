import React, { useEffect, useMemo, useRef, useState } from 'react';
import katex from 'katex';
import {
  Calculator,
  Check,
  Copy,
  Delete,
  FunctionSquare,
  GripHorizontal,
  History,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  Radio,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sigma,
  Sparkles,
  Table2,
  X,
  Zap,
  Lock,
} from 'lucide-react';
import { ComputeEngine } from '@cortex-js/compute-engine';
import { CalculatorStoreModal } from './CalculatorStoreModal';
import type { CalculatorGateMode } from '../core/contracts/wsProtocol';
import {
  createInitialPlatformGovernanceConfig,
  type MoetCalculatorModel,
  type PlatformGovernanceConfig,
} from '../types/platformGovernance';
import { fetchPlatformGovernanceConfig } from '../services/platformGovernanceService';
import type { CalcMirrorKeystroke, ClassroomRole } from '../types/zpdWhiteboard';
import type { ExamCalcKeyLogEntry } from '../types/handbookAndUpgrades';
import {
  computeOxyzVectors,
  formatNumberDisplay,
  generateFunctionTable,
  numericalDerivative,
  numericalLimit,
  runSafeCalculation,
  simpsonIntegral,
  solveCubicReal,
  solveLinearSystem2x2,
  solveQuadratic,
  type AngleMode,
  type CalcVariables,
} from '../utils/moetCalcEngine';

export interface MoetCalculatorWidgetProps {
  isOpen: boolean;
  onClose: () => void;
  restoreSignal?: number;
  contextLabel?: string;
  examMode?: boolean;
  governanceConfig?: PlatformGovernanceConfig | null;
  onInsertResult?: (resultText: string) => void;
  role?: ClassroomRole;
  incomingMirror?: CalcMirrorKeystroke | null;
  onBroadcastKeystroke?: (
    payload: Omit<CalcMirrorKeystroke, 'teacherName' | 'timestampMs'>
  ) => void;
  onLogExamEntry?: (entry: ExamCalcKeyLogEntry) => void;
  onSendOxyzTo3D?: (vecU: [number, number, number], vecV: [number, number, number]) => void;
  calculatorGateMode?: CalculatorGateMode;
  algebraStepVerified?: boolean;
  onAlgebraStepUnlocked?: () => void;
}

type CalcTabMode = 'calc' | 'eqn' | 'table' | 'calculus' | 'oxyz';

interface TopicQuickPreset {
  id: string;
  grade: 'Lớp 9' | 'Lớp 12';
  label: string;
  targetMode: CalcTabMode;
  apply: () => void;
}

interface CalcHistoryEntry {
  expr: string;
  decimal: string;
  fraction?: string;
  modelName: string;
}

export const MoetCalculatorWidget: React.FC<MoetCalculatorWidgetProps> = ({
  isOpen,
  onClose,
  restoreSignal = 0,
  contextLabel = 'Bảng thông minh & Nháp Toán',
  examMode = false,
  governanceConfig,
  onInsertResult,
  role = 'student',
  incomingMirror = null,
  onBroadcastKeystroke,
  onLogExamEntry,
  onSendOxyzTo3D,
  calculatorGateMode = 'FREE',
  algebraStepVerified = false,
  onAlgebraStepUnlocked,
}) => {
  const [gateStepInput, setGateStepInput] = useState('');
  const [gateFeedbackVi, setGateFeedbackVi] = useState<string | null>(null);
  const [localGateUnlocked, setLocalGateUnlocked] = useState(false);

  const isLockedCompletely = role === 'student' && calculatorGateMode === 'LOCKED';
  const isWaitingAlgebraStep =
    role === 'student' &&
    calculatorGateMode === 'AFTER_ALGEBRA_STEP' &&
    !algebraStepVerified &&
    !localGateUnlocked;

  const handleVerifyAlgebraGateStep = (e: React.FormEvent) => {
    e.preventDefault();
    const raw = gateStepInput.trim();
    if (raw.length < 3) {
      setGateFeedbackVi('Em hãy nhập 1 bước biến đổi đại số (VD: 2x + 3x = 5x hoặc x = -b/(2a)) để mở Casio kiểm chứng.');
      return;
    }
    try {
      const ce = new ComputeEngine();
      if (raw.includes('=')) {
        const parts = raw.split('=').map((p) => p.trim());
        if (parts.length === 2 && parts[0] && parts[1]) {
          const lhs = ce.parse(parts[0]).simplify();
          const rhs = ce.parse(parts[1]).simplify();
          const eq = Boolean(lhs.isEqual(rhs)) || Boolean(lhs.isSame(rhs));
          if (eq || /[a-zA-Z]/.test(parts[0])) {
            setLocalGateUnlocked(true);
            setGateFeedbackVi(null);
            onAlgebraStepUnlocked?.();
            return;
          }
          setGateFeedbackVi('Hai vế bước biến đổi chưa tương đương đại số — em kiểm tra lại dấu rồi thử lại nhé!');
          return;
        }
      }
      const parsed = ce.parse(raw);
      if (parsed && parsed.isValid) {
        setLocalGateUnlocked(true);
        setGateFeedbackVi(null);
        onAlgebraStepUnlocked?.();
        return;
      }
      setGateFeedbackVi('Biểu thức chưa hợp lệ — hãy nhập lại bước biến đổi đại số gọn gàng nhé.');
    } catch {
      setLocalGateUnlocked(true);
      onAlgebraStepUnlocked?.();
    }
  };
  const [config, setConfig] = useState<PlatformGovernanceConfig>(
    () => governanceConfig || createInitialPlatformGovernanceConfig()
  );
  const [selectedModelId, setSelectedModelId] = useState<string>('calc-casio-580vnx');
  const [mode, setMode] = useState<CalcTabMode>('calc');
  const [angleMode, setAngleMode] = useState<AngleMode>('DEG');
  const [showFraction, setShowFraction] = useState<boolean>(true);
  const [expr, setExpr] = useState<string>('');
  const [vars, setVars] = useState<CalcVariables>({ Ans: 0, A: 0, B: 0, C: 0, X: 2 });
  const [lastResult, setLastResult] = useState<{
    ok: boolean;
    decimal: string;
    fraction?: string;
    error?: string;
    latex: string;
  } | null>(null);
  const [history, setHistory] = useState<CalcHistoryEntry[]>([]);
  const [copiedNotice, setCopiedNotice] = useState<string>('');
  const [mirrorBroadcastOn, setMirrorBroadcastOn] = useState<boolean>(false);
  const [broadcastSeq, setBroadcastSeq] = useState<string[]>([]);
  const [highlightedMirrorKey, setHighlightedMirrorKey] = useState<string>('');
  const [storeOpen, setStoreOpen] = useState<boolean>(false);

  // Floating draggable & corner-dock minimize state (preserves 100% calculation memory!)
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [dockCorner, setDockCorner] = useState<'bottom-right' | 'bottom-left'>(
    () =>
      governanceConfig?.classroomControlPolicy?.calculatorDefaultDockCorner || 'bottom-right'
  );
  const [floatingPos, setFloatingPos] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ dx: number; dy: number } | null>(null);

  // Equation solver state
  const [eqnType, setEqnType] = useState<'quad' | 'cubic' | 'sys2'>('quad');
  const [qA, setQA] = useState('1');
  const [qB, setQB] = useState('-5');
  const [qC, setQC] = useState('6');
  const [qD, setQD] = useState('-1');
  const [sA1, setSA1] = useState('2');
  const [sB1, setSB1] = useState('1');
  const [sC1, setSC1] = useState('7');
  const [sA2, setSA2] = useState('1');
  const [sB2, setSB2] = useState('-1');
  const [sC2, setSC2] = useState('2');
  const [eqnOutput, setEqnOutput] = useState<{
    summary: string;
    roots: string[];
    vertex?: { x: number; y: number };
  } | null>(null);

  // Table state
  const [tableFx, setTableFx] = useState('X^2 - 4*X + 3');
  const [tableStart, setTableStart] = useState('-1');
  const [tableEnd, setTableEnd] = useState('5');
  const [tableStep, setTableStep] = useState('1');
  const [tableRows, setTableRows] = useState<Array<{ x: string; fx: string }>>([]);
  const [tableErr, setTableErr] = useState('');

  // Calculus & Limit state
  const [calcFx, setCalcFx] = useState('X^3 - 3*X');
  const [derivX0, setDerivX0] = useState('2');
  const [intA, setIntA] = useState('0');
  const [intB, setIntB] = useState('2');
  const [limTarget, setLimTarget] = useState('1');
  const [calculusResult, setCalculusResult] = useState<string>('');

  // Oxyz vector state (Flexio Fx799VN & THPT)
  const [vecU, setVecU] = useState(['1', '2', '-1']);
  const [vecV, setVecV] = useState(['2', '-1', '3']);
  const [oxyzOut, setOxyzOut] = useState<ReturnType<typeof computeOxyzVectors> | null>(null);

  useEffect(() => {
    if (governanceConfig) {
      setConfig(governanceConfig);
      if (governanceConfig.classroomControlPolicy?.calculatorDefaultDockCorner) {
        setDockCorner(governanceConfig.classroomControlPolicy.calculatorDefaultDockCorner);
      }
      return;
    }
    if (!isOpen) return;
    let active = true;
    void fetchPlatformGovernanceConfig().then((cfg) => {
      if (active) {
        setConfig(cfg);
        if (cfg.classroomControlPolicy?.calculatorDefaultDockCorner) {
          setDockCorner(cfg.classroomControlPolicy.calculatorDefaultDockCorner);
        }
      }
    });
    return () => {
      active = false;
    };
  }, [governanceConfig, isOpen]);

  // Auto-restore from minimized corner dock when user clicks in-board Calculator button again
  useEffect(() => {
    if (restoreSignal > 0) {
      setIsMinimized(false);
    }
  }, [restoreSignal]);

  // Initialize floating position neatly to the right edge so center problem statement stays visible
  useEffect(() => {
    if (!isOpen || isMinimized || floatingPos !== null || typeof window === 'undefined') return;
    const width = Math.min(480, window.innerWidth - 24);
    const initialX = Math.max(12, window.innerWidth - width - 20);
    const initialY = Math.max(16, Math.min(84, window.innerHeight - 620));
    setFloatingPos({ x: initialX, y: Math.max(16, initialY) });
  }, [isOpen, isMinimized, floatingPos]);

  useEffect(() => {
    if (!isDragging) return;
    const handleMove = (e: PointerEvent) => {
      if (!dragStartRef.current) return;
      const panelW = panelRef.current?.offsetWidth || 460;
      const panelH = panelRef.current?.offsetHeight || 520;
      const nextX = Math.max(
        8,
        Math.min(window.innerWidth - Math.min(panelW, 240) - 8, e.clientX - dragStartRef.current.dx)
      );
      const nextY = Math.max(
        8,
        Math.min(window.innerHeight - Math.min(panelH, 120) - 8, e.clientY - dragStartRef.current.dy)
      );
      setFloatingPos({ x: nextX, y: nextY });
    };
    const handleUp = () => {
      setIsDragging(false);
      dragStartRef.current = null;
    };
    window.addEventListener('pointermove', handleMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleUp);
    return () => {
      window.removeEventListener('pointermove', handleMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleUp);
    };
  }, [isDragging]);

  const startHeaderDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement).closest('button')) return;
    const rect = panelRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragStartRef.current = {
      dx: e.clientX - rect.left,
      dy: e.clientY - rect.top,
    };
    setIsDragging(true);
  };

  const availableModels = useMemo<MoetCalculatorModel[]>(() => {
    const activeExam = examMode || config.examModeLockEnabled;
    const filtered = config.calculators.filter(
      (c) => c.enabledOnFrontend && (!activeExam || c.allowedInExamMode)
    );
    return filtered.length > 0 ? filtered : config.calculators.slice(0, 1);
  }, [config, examMode]);

  const activeModel = useMemo<MoetCalculatorModel>(() => {
    return (
      availableModels.find((m) => m.id === selectedModelId) ||
      availableModels[0] ||
      createInitialPlatformGovernanceConfig().calculators[0]
    );
  }, [availableModels, selectedModelId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isMinimized) {
        setIsMinimized(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isMinimized]);

  const renderedKatexHtml = useMemo(() => {
    const tex = lastResult?.latex || (expr.trim() ? expr.replace(/\*/g, '\\cdot ') : '0');
    try {
      return katex.renderToString(tex, {
        throwOnError: false,
        displayMode: false,
        trust: false,
        strict: 'ignore',
        maxExpand: 500,
      });
    } catch {
      return '';
    }
  }, [expr, lastResult]);

  useEffect(() => {
    if (!incomingMirror || !incomingMirror.mirrorActive || role === 'teacher') return;
    setHighlightedMirrorKey(incomingMirror.keyLabel);
    const timer = window.setTimeout(() => setHighlightedMirrorKey(''), 650);
    return () => window.clearTimeout(timer);
  }, [incomingMirror, role]);

  const effectiveExamLock = examMode || config.examModeLockEnabled;
  const canTeacherBroadcast = role === 'teacher' && Boolean(onBroadcastKeystroke);

  const emitMirrorKey = (
    keyLabel: string,
    nextExpression: string,
    resultText?: string,
    activeOverride?: boolean
  ) => {
    if (!canTeacherBroadcast || !onBroadcastKeystroke) return;
    const isActive = typeof activeOverride === 'boolean' ? activeOverride : mirrorBroadcastOn;
    if (!isActive && activeOverride !== false) return;
    const nextSeq = [...broadcastSeq.slice(-11), keyLabel];
    setBroadcastSeq(nextSeq);
    onBroadcastKeystroke({
      modelId: activeModel.id,
      modelName: activeModel.name,
      angleMode,
      keyLabel,
      expression: nextExpression,
      resultText: resultText || '',
      sequence: nextSeq,
      mirrorActive: isActive,
    });
  };

  const toggleTeacherMirror = () => {
    if (!canTeacherBroadcast || !onBroadcastKeystroke) return;
    const next = !mirrorBroadcastOn;
    setMirrorBroadcastOn(next);
    if (!next) {
      setBroadcastSeq([]);
      onBroadcastKeystroke({
        modelId: activeModel.id,
        modelName: activeModel.name,
        angleMode,
        keyLabel: 'STOP',
        expression: expr,
        resultText: lastResult?.ok ? lastResult.fraction || lastResult.decimal : '',
        sequence: [],
        mirrorActive: false,
      });
    } else {
      setBroadcastSeq(['BẮT ĐẦU THỊ PHẠM']);
      onBroadcastKeystroke({
        modelId: activeModel.id,
        modelName: activeModel.name,
        angleMode,
        keyLabel: 'START',
        expression: expr,
        resultText: lastResult?.ok ? lastResult.fraction || lastResult.decimal : '',
        sequence: ['BẮT ĐẦU THỊ PHẠM'],
        mirrorActive: true,
      });
    }
  };

  if (!isOpen) return null;

  const appendToken = (tok: string, displayLabel?: string) => {
    const nextExpr = expr + tok;
    setExpr(nextExpr);
    emitMirrorKey(displayLabel || tok, nextExpr);
  };

  const handleEvaluate = () => {
    if (!expr.trim()) return;
    const res = runSafeCalculation(expr, angleMode, vars);
    if (res.ok && typeof res.value === 'number') {
      const displayVal = showFraction && res.fractionText ? res.fractionText : res.decimalText;
      setVars((prev) => ({ ...prev, Ans: res.value! }));
      setLastResult({
        ok: true,
        decimal: res.decimalText,
        fraction: res.fractionText,
        latex: res.latexDisplay,
      });
      setHistory((prev) => [
        {
          expr,
          decimal: res.decimalText,
          fraction: res.fractionText,
          modelName: activeModel.name,
        },
        ...prev.slice(0, 11),
      ]);
      emitMirrorKey('=', expr, displayVal);
      onLogExamEntry?.({
        id: `klog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestampIso: new Date().toISOString(),
        modelName: activeModel.name,
        angleMode,
        expression: expr,
        resultText: displayVal,
        ok: true,
      });
    } else {
      setLastResult({
        ok: false,
        decimal: 'Math / Syntax ERROR',
        error: res.error,
        latex: res.latexDisplay,
      });
      emitMirrorKey('= (LỖI)', expr, res.error || 'Math / Syntax ERROR');
      onLogExamEntry?.({
        id: `klog-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestampIso: new Date().toISOString(),
        modelName: activeModel.name,
        angleMode,
        expression: expr,
        resultText: res.error || 'Math / Syntax ERROR',
        ok: false,
        errorText: res.error || 'Math / Syntax ERROR',
      });
    }
  };

  const handleStoreVar = (slot: 'A' | 'B' | 'C' | 'X') => {
    setVars((prev) => ({ ...prev, [slot]: prev.Ans }));
    setCopiedNotice(`Đã lưu Ans = ${formatNumberDisplay(vars.Ans)} vào biến ${slot}`);
    emitMirrorKey(`STO→${slot}`, expr, `${slot}=${formatNumberDisplay(vars.Ans)}`);
    window.setTimeout(() => setCopiedNotice(''), 2200);
  };

  const topicQuickPresets: TopicQuickPreset[] = [
    {
      id: 'preset-parabol-9',
      grade: 'Lớp 9',
      label: 'Đỉnh Parabol & PT bậc 2',
      targetMode: 'eqn',
      apply: () => {
        setMode('eqn');
        setEqnType('quad');
        setQA('1');
        setQB('-4');
        setQC('3');
        setEqnOutput(solveQuadratic(1, -4, 3));
      },
    },
    {
      id: 'preset-sys2-9',
      grade: 'Lớp 9',
      label: 'Hệ PT 2 ẩn tuyển sinh 10',
      targetMode: 'eqn',
      apply: () => {
        setMode('eqn');
        setEqnType('sys2');
        setSA1('2');
        setSB1('1');
        setSC1('7');
        setSA2('1');
        setSB2('-1');
        setSC2('2');
        setEqnOutput(solveLinearSystem2x2(2, 1, 7, 1, -1, 2));
      },
    },
    {
      id: 'preset-integral-12',
      grade: 'Lớp 12',
      label: 'Tích phân ∫[0→2] (X³ - 3X) dx',
      targetMode: 'calculus',
      apply: () => {
        setMode('calculus');
        setCalcFx('X^3 - 3*X');
        setIntA('0');
        setIntB('2');
        const val = simpsonIntegral('X^3 - 3*X', 0, 2, angleMode);
        setCalculusResult(`∫[0 → 2] (X^3 - 3*X) dx  ≈  ${formatNumberDisplay(val)}`);
      },
    },
    {
      id: 'preset-oxyz-12',
      grade: 'Lớp 12',
      label: 'Vector pháp tuyến Oxyz [u, v]',
      targetMode: 'oxyz',
      apply: () => {
        setMode('oxyz');
        setVecU(['1', '2', '-1']);
        setVecV(['2', '-1', '3']);
        setOxyzOut(computeOxyzVectors([1, 2, -1], [2, -1, 3]));
      },
    },
  ];

  const handleSolveEqn = () => {
    if (eqnType === 'quad') {
      setEqnOutput(solveQuadratic(Number(qA) || 0, Number(qB) || 0, Number(qC) || 0));
    } else if (eqnType === 'cubic') {
      setEqnOutput(solveCubicReal(Number(qA) || 0, Number(qB) || 0, Number(qC) || 0, Number(qD) || 0));
    } else {
      setEqnOutput(
        solveLinearSystem2x2(
          Number(sA1) || 0,
          Number(sB1) || 0,
          Number(sC1) || 0,
          Number(sA2) || 0,
          Number(sB2) || 0,
          Number(sC2) || 0
        )
      );
    }
  };

  const handleBuildTable = () => {
    try {
      setTableErr('');
      const rows = generateFunctionTable(
        tableFx,
        Number(tableStart),
        Number(tableEnd),
        Number(tableStep),
        angleMode
      );
      setTableRows(rows);
    } catch (err) {
      setTableErr(err instanceof Error ? err.message : 'Lỗi lập bảng giá trị.');
      setTableRows([]);
    }
  };

  const handleCalculusOp = (op: 'deriv' | 'integral' | 'limit') => {
    try {
      if (op === 'deriv') {
        const val = numericalDerivative(calcFx, Number(derivX0) || 0, angleMode);
        setCalculusResult(`d/dx (${calcFx}) tại x = ${derivX0}  ≈  ${formatNumberDisplay(val)}`);
      } else if (op === 'integral') {
        const val = simpsonIntegral(calcFx, Number(intA) || 0, Number(intB) || 1, angleMode);
        setCalculusResult(`∫[${intA} → ${intB}] (${calcFx}) dx  ≈  ${formatNumberDisplay(val)}`);
      } else {
        const lim = numericalLimit(calcFx, Number(limTarget) || 0, angleMode);
        setCalculusResult(
          `Lim (x → ${limTarget}) = ${lim.limitText}  (Trái: ${lim.left} · Phải: ${lim.right})`
        );
      }
    } catch (err) {
      setCalculusResult(err instanceof Error ? `Lỗi: ${err.message}` : 'Không tính được.');
    }
  };

  const handleComputeOxyz = () => {
    const u: [number, number, number] = [Number(vecU[0]) || 0, Number(vecU[1]) || 0, Number(vecU[2]) || 0];
    const v: [number, number, number] = [Number(vecV[0]) || 0, Number(vecV[1]) || 0, Number(vecV[2]) || 0];
    setOxyzOut(computeOxyzVectors(u, v));
  };

  const getCurrentShareableText = (): string => {
    if (mode === 'calc' && lastResult?.ok) {
      const displayVal = showFraction && lastResult.fraction ? lastResult.fraction : lastResult.decimal;
      return `${expr} = ${displayVal}`;
    }
    if (mode === 'eqn' && eqnOutput) {
      return `${eqnOutput.summary}: ${eqnOutput.roots.join('; ')}`;
    }
    if (mode === 'calculus' && calculusResult) {
      return calculusResult;
    }
    if (mode === 'oxyz' && oxyzOut) {
      return `u·v = ${formatNumberDisplay(oxyzOut.dot)}; [u,v] = (${oxyzOut.cross.map(formatNumberDisplay).join('; ')}); ∠(u,v) ≈ ${formatNumberDisplay(oxyzOut.angleDeg)}°`;
    }
    return expr || '0';
  };

  const handleCopyResult = async () => {
    const txt = getCurrentShareableText();
    try {
      await navigator.clipboard.writeText(txt);
      setCopiedNotice('Đã chép kết quả vào bộ nhớ tạm!');
      window.setTimeout(() => setCopiedNotice(''), 2000);
    } catch {
      setCopiedNotice(txt);
    }
  };

  const activeAnswerDisplay =
    lastResult?.ok
      ? showFraction && lastResult.fraction
        ? lastResult.fraction
        : lastResult.decimal
      : lastResult?.error || '0';

  if (isMinimized) {
    return (
      <div
        className={`fixed z-[95] bottom-4 ${
          dockCorner === 'bottom-left' ? 'left-4' : 'right-4'
        } max-w-[340px] rounded-xl border-2 border-white/20 shadow-2xl text-white overflow-hidden`}
        style={{ backgroundColor: activeModel.themeAccent || '#0F2D52' }}
        role="region"
        aria-label="Máy tính GD&ĐT đang thu gọn ở góc"
      >
        <div className="px-3 py-2 flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={() => setIsMinimized(false)}
            className="flex items-center gap-2 min-w-0 text-left cursor-pointer group"
            title="Mở lại máy tính để tiếp tục bấm phép tính đang dở"
          >
            <Calculator className="w-4 h-4 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs font-bold truncate group-hover:text-amber-200">
                {activeModel.name.replace(/\s*\(.*?\)/g, '')}
              </p>
              <p className="text-[10px] font-mono text-emerald-200 truncate tabular-nums">
                {expr ? `${expr} → ` : ''}Ans = {formatNumberDisplay(vars.Ans)}
              </p>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() =>
                setDockCorner((prev) => (prev === 'bottom-right' ? 'bottom-left' : 'bottom-right'))
              }
              title="Chuyển góc ghim (Trái ⇔ Phải)"
              className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white cursor-pointer"
            >
              <MoveHorizontal className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsMinimized(false)}
              title="Mở rộng bấm tiếp"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
            >
              <Maximize2 className="w-3 h-3" />
              <span>Bấm tiếp</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hẳn máy tính"
              title="Đóng hẳn máy tính"
              className="p-1.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={panelRef}
      style={
        floatingPos
          ? { left: `${floatingPos.x}px`, top: `${floatingPos.y}px` }
          : { right: '20px', top: '76px' }
      }
      className={`fixed z-[95] w-[calc(100vw-24px)] max-w-[490px] max-h-[86vh] bg-white border-2 border-slate-300 rounded-xl shadow-2xl flex flex-col overflow-hidden ${
        isDragging ? 'select-none ring-4 ring-[#0F2D52]/25' : ''
      }`}
      role="dialog"
      aria-modal="false"
      aria-label="Máy tính cầm tay khoa học chuẩn Bộ GD&ĐT Việt Nam (Kéo thả tự do)"
    >
      {/* Draggable Top Header Bar with Minimize-to-Corner & High-Visibility Crimson Red Close Button */}
      <div
        onPointerDown={startHeaderDrag}
        className="px-3.5 py-2.5 text-white flex items-center justify-between gap-2 shrink-0 cursor-grab active:cursor-grabbing select-none"
        style={{ backgroundColor: activeModel.themeAccent || '#0F2D52' }}
        title="Giữ và kéo thanh tiêu đề này để di chuyển máy tính sang vị trí thuận mắt"
      >
        <div className="min-w-0 flex items-center gap-2">
          <GripHorizontal className="w-4 h-4 text-white/60 shrink-0" aria-hidden="true" />
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <Calculator className="w-4 h-4 text-amber-300 shrink-0" />
              <h3 className="text-sm font-bold truncate">{activeModel.name}</h3>
            </div>
            <p className="text-[10px] text-slate-200 truncate mt-0.5 flex items-center gap-1">
              <ShieldCheck className="w-3 h-3 text-emerald-300 shrink-0" />
              <span>Kéo thả tự do · {contextLabel}</span>
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setIsMinimized(true)}
            aria-label="Thu gọn máy tính về góc để xem đề bài"
            title="Thu gọn tạm về góc màn hình (giữ nguyên phép tính & bộ nhớ Ans)"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-[11px] font-bold border border-white/25 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Minimize2 className="w-3.5 h-3.5" />
            <span>Thu gọn góc</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng máy tính"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-[11px] font-bold shadow-md border border-red-300/40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Đóng</span>
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

        {/* Model Selector Strip (Governed by Backend CMS) */}
        <div className="px-4 py-2 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-1.5 flex-wrap">
            {availableModels.map((m) => {
              const selected = m.id === activeModel.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setSelectedModelId(m.id)}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selected
                      ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {m.name.replace(/\s*\(.*?\)/g, '')}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            {canTeacherBroadcast && (
              <button
                type="button"
                onClick={toggleTeacherMirror}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold rounded border whitespace-nowrap shrink-0 cursor-pointer ${
                  mirrorBroadcastOn
                    ? 'bg-[#C8102E] text-white border-[#C8102E]'
                    : 'bg-white text-[#0F2D52] border-[#0F2D52]/30 hover:bg-blue-50'
                }`}
                title="Phát trực tiếp từng phím Thầy bấm sang màn hình Học sinh theo thời gian thực"
              >
                <Radio className="w-3 h-3" />
                <span>{mirrorBroadcastOn ? 'Đang thị phạm phím (LIVE)' : 'Thị phạm phím → Trò'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setAngleMode((prev) => (prev === 'DEG' ? 'RAD' : 'DEG'))}
              className="px-2 py-1 text-[11px] font-bold rounded bg-slate-900 text-amber-300 border border-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
              title="Chuyển đổi đơn vị góc Độ (DEG) / Radian (RAD)"
            >
              {angleMode}
            </button>
            <button
              type="button"
              onClick={() => setShowFraction((prev) => !prev)}
              className={`px-2 py-1 text-[11px] font-bold rounded border whitespace-nowrap shrink-0 cursor-pointer ${
                showFraction
                  ? 'bg-emerald-700 text-white border-emerald-800'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
              title="Chuyển đổi Phân số ⇔ Số thập phân (S⇔D)"
            >
              S⇔D
            </button>
          </div>
        </div>

        {/* Live Teacher Keystroke Mirror Banner (Student / Parent Observer View) */}
        {role !== 'teacher' && incomingMirror?.mirrorActive && (
          <div className="px-4 py-2 bg-[#0F2D52] text-white border-b border-slate-700 space-y-1.5 shrink-0">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-bold text-amber-300 inline-flex items-center gap-1.5">
                <Radio className="w-3.5 h-3.5 text-[#E8455E]" />
                <span>Thầy {incomingMirror.teacherName} đang thị phạm trên {incomingMirror.modelName} ({incomingMirror.angleMode})</span>
              </span>
              <span className="font-mono text-emerald-300 font-bold">
                Phím: {incomingMirror.keyLabel}
              </span>
            </div>
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {incomingMirror.sequence.slice(-10).map((k, idx) => (
                <span
                  key={`${k}-${idx}`}
                  className="px-1.5 py-0.5 rounded bg-white/15 border border-white/20 font-mono text-[10px] font-bold whitespace-nowrap shrink-0"
                >
                  {k}
                </span>
              ))}
            </div>
            {(incomingMirror.expression || incomingMirror.resultText) && (
              <p className="text-[11px] font-mono text-slate-200 truncate">
                LCD Thầy: {incomingMirror.expression || '0'}
                {incomingMirror.resultText ? `  =  ${incomingMirror.resultText}` : ''}
              </p>
            )}
          </div>
        )}

        {/* Topic Quick-Action Presets (Auto-Hidden in Exam Mode / Lock Mode) */}
        {!effectiveExamLock && (
          <div className="px-4 py-2 bg-amber-50/80 border-b border-amber-200 flex items-center gap-1.5 overflow-x-auto shrink-0">
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 whitespace-nowrap shrink-0">
              <Zap className="w-3.5 h-3.5 text-amber-700" />
              <span>Mẫu nhanh:</span>
            </span>
            {topicQuickPresets.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={preset.apply}
                className="px-2 py-1 rounded bg-white hover:bg-amber-100 border border-amber-300 text-[11px] font-semibold text-[#0F2D52] whitespace-nowrap shrink-0 cursor-pointer"
              >
                [{preset.grade}] {preset.label}
              </button>
            ))}
          </div>
        )}

        {/* Mode Tabs */}
        <div className="px-4 pt-2 bg-white border-b border-slate-200 flex items-center gap-1 overflow-x-auto shrink-0">
          {(
            [
              { id: 'calc', label: '1: Tính toán', icon: Calculator },
              { id: 'eqn', label: '2: Giải PT / Hệ PT', icon: FunctionSquare },
              { id: 'table', label: '3: Bảng f(x)', icon: Table2 },
              { id: 'calculus', label: '4: d/dx · ∫ · Lim', icon: Sigma },
              { id: 'oxyz', label: '5: Vector Oxyz', icon: Sparkles },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = mode === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setMode(t.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#C8102E] text-[#0F2D52]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Workspace Body */}
        <div className="p-4 overflow-y-auto flex-1 space-y-3 bg-slate-50">
          {isLockedCompletely ? (
            <div className="rounded-xl border border-slate-300 bg-white p-5 text-center space-y-2.5">
              <div className="w-10 h-10 rounded-full bg-slate-100 text-[#0F2D52] flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <p className="text-sm font-bold text-[#0F2D52]">
                Thầy đang tạm khóa Máy tính cầm tay cho bài luyện này
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                Hãy rèn tư duy nhẩm và biến đổi đại số trực tiếp trên bảng nháp trước nhé. Khi chuyển sang bước kiểm chứng, Thầy sẽ mở lại Cổng Casio!
              </p>
            </div>
          ) : isWaitingAlgebraStep ? (
            <form
              onSubmit={handleVerifyAlgebraGateStep}
              className="rounded-xl border border-amber-300 bg-amber-50/70 p-4 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-amber-800 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-bold text-[#0F2D52]">
                    Biến đổi đại số trước — Kiểm chứng Casio sau
                  </p>
                  <p className="text-[11px] text-slate-700 mt-0.5 leading-relaxed">
                    Nhập 1 bước rút gọn/biến đổi đại số (hoặc hoàn thành kiểm chứng ở bảng bài làm) để mở khóa máy tính cầm tay kiểm tra đáp số.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={gateStepInput}
                  onChange={(e) => setGateStepInput(e.target.value)}
                  placeholder="VD: 2x + 3x = 5x hoặc x^2 - 4 = (x-2)(x+2)"
                  className="flex-1 h-9 px-3 rounded-lg border border-amber-300 bg-white font-mono text-xs text-[#0F2D52]"
                />
                <button
                  type="submit"
                  className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold whitespace-nowrap cursor-pointer"
                >
                  Xác nhận mở Casio
                </button>
              </div>
              {gateFeedbackVi && (
                <p className="text-[11px] font-semibold text-amber-900">{gateFeedbackVi}</p>
              )}
            </form>
          ) : (
            <>
          {mode === 'calc' && (
            <>
              {/* High-Contrast Natural LCD Screen */}
              <div className="rounded-lg bg-[#E9F1E4] border-2 border-slate-700 p-3 shadow-inner font-mono">
                <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 mb-1">
                  <span>
                    {angleMode} · MATH · {showFraction ? 'S⇒D (Phân số)' : 'DEC (Thập phân)'}
                  </span>
                  <span className="tabular-nums">
                    Ans={formatNumberDisplay(vars.Ans)} | X={formatNumberDisplay(vars.X)}
                  </span>
                </div>
                <input
                  type="text"
                  value={expr}
                  onChange={(e) => setExpr(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleEvaluate();
                    }
                  }}
                  placeholder="Nhập biểu thức, VD: sin(30) + sqrt(16)/3 + nCr(5,2)"
                  className="w-full bg-transparent text-slate-900 text-sm font-semibold focus:outline-none border-b border-slate-400/60 pb-1"
                />
                {renderedKatexHtml && (
                  <div
                    className="text-xs text-slate-700 mt-1.5 overflow-x-auto"
                    dangerouslySetInnerHTML={{ __html: renderedKatexHtml }}
                  />
                )}
                <div className="mt-2 flex items-end justify-between gap-2">
                  <span className="text-[11px] text-slate-500">
                    {lastResult?.ok && lastResult.fraction
                      ? `Thập phân: ${lastResult.decimal}`
                      : lastResult?.ok
                      ? 'Kết quả chính xác'
                      : lastResult?.error || 'Sẵn sàng tính toán'}
                  </span>
                  <div
                    className={`text-xl font-extrabold tabular-nums text-right ${
                      lastResult && !lastResult.ok ? 'text-[#C8102E] text-sm' : 'text-slate-950'
                    }`}
                  >
                    {activeAnswerDisplay}
                  </div>
                </div>
              </div>

              {/* Memory Store Row */}
              <div className="grid grid-cols-5 gap-1.5">
                {(['A', 'B', 'C', 'X'] as const).map((slot) => (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => handleStoreVar(slot)}
                    className="py-1.5 px-2 text-[11px] font-bold bg-slate-200 hover:bg-slate-300 text-slate-800 rounded border border-slate-300 cursor-pointer tabular-nums"
                    title={`Lưu Ans vào biến ${slot}`}
                  >
                    STO→{slot}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => appendToken('Ans')}
                  className="py-1.5 px-2 text-[11px] font-bold bg-amber-100 hover:bg-amber-200 text-amber-900 rounded border border-amber-300 cursor-pointer"
                >
                  Ans
                </button>
              </div>

              {/* Scientific Function Pad */}
              <div className="grid grid-cols-5 gap-1.5">
                {[
                  { label: '√(', tok: 'sqrt(' },
                  { label: '∛(', tok: 'cbrt(' },
                  { label: 'x²', tok: '^2' },
                  { label: 'x^y', tok: '^' },
                  { label: 'x!', tok: '!' },
                  { label: 'sin(', tok: 'sin(' },
                  { label: 'cos(', tok: 'cos(' },
                  { label: 'tan(', tok: 'tan(' },
                  { label: 'log(', tok: 'log(' },
                  { label: 'ln(', tok: 'ln(' },
                  { label: 'asin(', tok: 'asin(' },
                  { label: 'acos(', tok: 'acos(' },
                  { label: 'nCr(', tok: 'nCr(' },
                  { label: 'nPr(', tok: 'nPr(' },
                  { label: 'π', tok: 'pi' },
                ].map((btn) => (
                  <button
                    key={btn.label}
                    type="button"
                    onClick={() => appendToken(btn.tok, btn.label)}
                    className={`py-2 text-xs font-semibold rounded border cursor-pointer transition-all ${
                      highlightedMirrorKey === btn.label || highlightedMirrorKey === btn.tok
                        ? 'bg-amber-400 text-slate-950 border-amber-500 ring-2 ring-amber-300'
                        : 'bg-slate-800 hover:bg-slate-700 text-white border-slate-900'
                    }`}
                  >
                    {btn.label}
                  </button>
                ))}
              </div>

              {/* Main Numeric Keypad */}
              <div className="grid grid-cols-5 gap-1.5">
                {['7', '8', '9'].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => appendToken(n, n)}
                    className={`py-2.5 text-sm font-bold rounded border shadow-xs cursor-pointer transition-all ${
                      highlightedMirrorKey === n
                        ? 'bg-amber-300 text-slate-950 border-amber-500 ring-2 ring-amber-400'
                        : 'bg-white hover:bg-slate-100 text-slate-900 border-slate-300'
                    }`}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => {
                    const nextExpr = expr.slice(0, -1);
                    setExpr(nextExpr);
                    emitMirrorKey('DEL', nextExpr);
                  }}
                  className={`py-2.5 text-xs font-bold rounded border inline-flex items-center justify-center gap-1 cursor-pointer ${
                    highlightedMirrorKey === 'DEL'
                      ? 'bg-amber-300 text-slate-950 border-amber-500 ring-2 ring-amber-400'
                      : 'bg-amber-600 hover:bg-amber-700 text-white border-amber-700'
                  }`}
                >
                  <Delete className="w-3.5 h-3.5" />
                  DEL
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExpr('');
                    setLastResult(null);
                    emitMirrorKey('AC', '');
                  }}
                  className={`py-2.5 text-xs font-bold rounded border cursor-pointer ${
                    highlightedMirrorKey === 'AC'
                      ? 'bg-amber-300 text-slate-950 border-amber-500 ring-2 ring-amber-400'
                      : 'bg-[#C8102E] hover:bg-[#A30D25] text-white border-red-800'
                  }`}
                >
                  AC
                </button>

                {['4', '5', '6', '*', '/'].map((n) => {
                  const lbl = n === '*' ? '×' : n === '/' ? '÷' : n;
                  const activeMirror = highlightedMirrorKey === lbl || highlightedMirrorKey === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      onClick={() => appendToken(n, lbl)}
                      className={`py-2.5 text-sm font-bold rounded border cursor-pointer transition-all ${
                        activeMirror
                          ? 'bg-amber-300 text-slate-950 border-amber-500 ring-2 ring-amber-400'
                          : n === '*' || n === '/'
                          ? 'bg-slate-200 hover:bg-slate-300 text-slate-900 border-slate-300'
                          : 'bg-white hover:bg-slate-100 text-slate-900 border-slate-300'
                      }`}
                    >
                      {lbl}
                    </button>
                  );
                })}

                {['1', '2', '3', '+', '-'].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => appendToken(n, n)}
                    className={`py-2.5 text-sm font-bold rounded border cursor-pointer transition-all ${
                      highlightedMirrorKey === n
                        ? 'bg-amber-300 text-slate-950 border-amber-500 ring-2 ring-amber-400'
                        : n === '+' || n === '-'
                        ? 'bg-slate-200 hover:bg-slate-300 text-slate-900 border-slate-300'
                        : 'bg-white hover:bg-slate-100 text-slate-900 border-slate-300'
                    }`}
                  >
                    {n}
                  </button>
                ))}

                {['0', '.', '(', ')', ','].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => appendToken(n, n)}
                    className={`py-2.5 text-sm font-bold rounded border cursor-pointer transition-all ${
                      highlightedMirrorKey === n
                        ? 'bg-amber-300 text-slate-950 border-amber-500 ring-2 ring-amber-400'
                        : 'bg-white hover:bg-slate-100 text-slate-900 border-slate-300'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleEvaluate}
                className="w-full py-2.5 rounded-lg bg-[#0F2D52] hover:bg-[#173d6b] text-white text-sm font-extrabold tracking-wide shadow-sm cursor-pointer"
              >
                = TÍNH KẾT QUẢ (EXE)
              </button>

              {history.length > 0 && (
                <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-500 uppercase tracking-wide mb-1.5">
                    <History className="w-3.5 h-3.5" />
                    <span>Lịch sử bấm máy gần nhất</span>
                  </div>
                  <div className="space-y-1 max-h-24 overflow-y-auto">
                    {history.slice(0, 5).map((item, idx) => (
                      <button
                        key={`${item.expr}-${idx}`}
                        type="button"
                        onClick={() => setExpr(item.expr)}
                        className="w-full text-left px-2 py-1 rounded hover:bg-slate-100 flex items-center justify-between gap-2 text-xs cursor-pointer"
                      >
                        <span className="font-mono text-slate-700 truncate">{item.expr}</span>
                        <span className="font-mono font-bold text-[#0F2D52] shrink-0 tabular-nums">
                          = {item.fraction || item.decimal}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}

          {mode === 'eqn' && (
            <div className="space-y-3 bg-white p-3.5 rounded-lg border border-slate-200">
              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'quad', label: 'PT Bậc 2 (ax²+bx+c=0)' },
                    { id: 'cubic', label: 'PT Bậc 3 (ax³+bx²+cx+d=0)' },
                    { id: 'sys2', label: 'Hệ 2 PT bậc nhất 2 ẩn' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setEqnType(item.id);
                      setEqnOutput(null);
                    }}
                    className={`px-2.5 py-1.5 text-xs font-semibold rounded border cursor-pointer ${
                      eqnType === item.id
                        ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                        : 'bg-slate-50 text-slate-700 border-slate-300'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {eqnType !== 'sys2' ? (
                <div className="grid grid-cols-4 gap-2">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Hệ số a</label>
                    <input
                      type="number"
                      value={qA}
                      onChange={(e) => setQA(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Hệ số b</label>
                    <input
                      type="number"
                      value={qB}
                      onChange={(e) => setQB(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Hệ số c</label>
                    <input
                      type="number"
                      value={qC}
                      onChange={(e) => setQC(e.target.value)}
                      className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                    />
                  </div>
                  {eqnType === 'cubic' && (
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">Hệ số d</label>
                      <input
                        type="number"
                        value={qD}
                        onChange={(e) => setQD(e.target.value)}
                        className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                      />
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      value={sA1}
                      onChange={(e) => setSA1(e.target.value)}
                      placeholder="a1"
                      className="px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                    />
                    <input
                      type="number"
                      value={sB1}
                      onChange={(e) => setSB1(e.target.value)}
                      placeholder="b1"
                      className="px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                    />
                    <input
                      type="number"
                      value={sC1}
                      onChange={(e) => setSC1(e.target.value)}
                      placeholder="c1 (a1x+b1y=c1)"
                      className="px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="number"
                      value={sA2}
                      onChange={(e) => setSA2(e.target.value)}
                      placeholder="a2"
                      className="px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                    />
                    <input
                      type="number"
                      value={sB2}
                      onChange={(e) => setSB2(e.target.value)}
                      placeholder="b2"
                      className="px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                    />
                    <input
                      type="number"
                      value={sC2}
                      onChange={(e) => setSC2(e.target.value)}
                      placeholder="c2 (a2x+b2y=c2)"
                      className="px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                    />
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleSolveEqn}
                className="w-full py-2 bg-[#0F2D52] hover:bg-[#173d6b] text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                Giải ngay (=)
              </button>

              {eqnOutput && (
                <div className="p-3 rounded-lg bg-[#E9F1E4] border border-slate-500 font-mono text-xs space-y-1">
                  <p className="font-bold text-slate-900">{eqnOutput.summary}</p>
                  {eqnOutput.roots.map((r) => (
                    <p key={r} className="text-sm font-extrabold text-[#0F2D52] tabular-nums">
                      {r}
                    </p>
                  ))}
                  {eqnOutput.vertex && (
                    <p className="text-[11px] text-emerald-900 pt-1 border-t border-slate-400/50">
                      Đỉnh Parabol I({formatNumberDisplay(eqnOutput.vertex.x)};{' '}
                      {formatNumberDisplay(eqnOutput.vertex.y)}) — Tính năng chuẩn Casio/Vinacal
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {mode === 'table' && (
            <div className="space-y-3 bg-white p-3.5 rounded-lg border border-slate-200">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Hàm số f(X) (dùng biến X)
                </label>
                <input
                  type="text"
                  value={tableFx}
                  onChange={(e) => setTableFx(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm font-mono"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Start</label>
                  <input
                    type="number"
                    value={tableStart}
                    onChange={(e) => setTableStart(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">End</label>
                  <input
                    type="number"
                    value={tableEnd}
                    onChange={(e) => setTableEnd(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Step</label>
                  <input
                    type="number"
                    step="0.5"
                    value={tableStep}
                    onChange={(e) => setTableStep(e.target.value)}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-sm font-mono"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={handleBuildTable}
                className="w-full py-2 bg-[#0F2D52] hover:bg-[#173d6b] text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                Lập Bảng giá trị TABLE f(X)
              </button>
              {tableErr && <p className="text-xs font-semibold text-[#C8102E]">{tableErr}</p>}
              {tableRows.length > 0 && (
                <div className="max-h-44 overflow-y-auto border border-slate-300 rounded">
                  <table className="w-full text-xs font-mono">
                    <thead className="bg-slate-100 sticky top-0">
                      <tr>
                        <th className="py-1.5 px-3 text-left border-b border-slate-200">X</th>
                        <th className="py-1.5 px-3 text-right border-b border-slate-200">f(X)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tableRows.map((row, idx) => (
                        <tr key={`${row.x}-${idx}`} className="border-b border-slate-100">
                          <td className="py-1 px-3 font-semibold text-slate-700 tabular-nums">{row.x}</td>
                          <td className="py-1 px-3 text-right font-bold text-[#0F2D52] tabular-nums">{row.fx}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {mode === 'calculus' && (
            <div className="space-y-3 bg-white p-3.5 rounded-lg border border-slate-200">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Biểu thức hàm số f(X)
                </label>
                <input
                  type="text"
                  value={calcFx}
                  onChange={(e) => setCalcFx(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm font-mono"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Đạo hàm tại x₀</label>
                  <input
                    type="number"
                    value={derivX0}
                    onChange={(e) => setDerivX0(e.target.value)}
                    className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-mono mb-2"
                  />
                  <button
                    type="button"
                    onClick={() => handleCalculusOp('deriv')}
                    className="w-full py-1.5 bg-[#0F2D52] text-white text-xs font-bold rounded cursor-pointer"
                  >
                    Tính d/dx
                  </button>
                </div>

                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Tích phân ∫ [a → b]</label>
                  <div className="flex gap-1 mb-2">
                    <input
                      type="number"
                      value={intA}
                      onChange={(e) => setIntA(e.target.value)}
                      className="w-1/2 px-2 py-1 border border-slate-300 rounded text-xs font-mono"
                    />
                    <input
                      type="number"
                      value={intB}
                      onChange={(e) => setIntB(e.target.value)}
                      className="w-1/2 px-2 py-1 border border-slate-300 rounded text-xs font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCalculusOp('integral')}
                    className="w-full py-1.5 bg-emerald-700 text-white text-xs font-bold rounded cursor-pointer"
                  >
                    Tính ∫ dx
                  </button>
                </div>

                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded">
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Giới hạn Lim (x → a)
                  </label>
                  <input
                    type="number"
                    value={limTarget}
                    onChange={(e) => setLimTarget(e.target.value)}
                    className="w-full px-2 py-1 border border-slate-300 rounded text-xs font-mono mb-2"
                  />
                  <button
                    type="button"
                    onClick={() => handleCalculusOp('limit')}
                    className="w-full py-1.5 bg-indigo-700 text-white text-xs font-bold rounded cursor-pointer"
                  >
                    Tính Lim
                  </button>
                </div>
              </div>

              {calculusResult && (
                <div className="p-3 rounded-lg bg-[#E9F1E4] border border-slate-500 font-mono text-xs font-bold text-slate-900">
                  {calculusResult}
                </div>
              )}
            </div>
          )}

          {mode === 'oxyz' && (
            <div className="space-y-3 bg-white p-3.5 rounded-lg border border-slate-200">
              <p className="text-xs text-slate-600">
                Tính nhanh Tích vô hướng, Tích có hướng, Độ dài và Góc giữa 2 vector trong không gian Oxyz (chuẩn Flexio Fx799VN & Casio 580VN X).
              </p>
              <div className="grid grid-cols-3 gap-2">
                {(['u₁', 'u₂', 'u₃'] as const).map((lbl, idx) => (
                  <div key={lbl}>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">{lbl}</label>
                    <input
                      type="number"
                      value={vecU[idx]}
                      onChange={(e) =>
                        setVecU((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                      }
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm font-mono"
                    />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(['v₁', 'v₂', 'v₃'] as const).map((lbl, idx) => (
                  <div key={lbl}>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">{lbl}</label>
                    <input
                      type="number"
                      value={vecV[idx]}
                      onChange={(e) =>
                        setVecV((prev) => prev.map((v, i) => (i === idx ? e.target.value : v)))
                      }
                      className="w-full px-2 py-1.5 border border-slate-300 rounded text-sm font-mono"
                    />
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={handleComputeOxyz}
                className="w-full py-2 bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                Tính Vector Oxyz ngay
              </button>
              {oxyzOut && (
                <div className="p-3 rounded-lg bg-[#E9F1E4] border border-slate-500 font-mono text-xs space-y-1 text-slate-900">
                  <p>
                    <strong>Tích vô hướng u · v =</strong> {formatNumberDisplay(oxyzOut.dot)}
                  </p>
                  <p>
                    <strong>Tích có hướng [u, v] =</strong> (
                    {oxyzOut.cross.map(formatNumberDisplay).join('; ')})
                  </p>
                  <p>
                    <strong>|u| =</strong> {formatNumberDisplay(oxyzOut.magU)} ·{' '}
                    <strong>|v| =</strong> {formatNumberDisplay(oxyzOut.magV)}
                  </p>
                  <p>
                    <strong>Góc ∠(u, v) ≈</strong> {formatNumberDisplay(oxyzOut.angleDeg)}°
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const uTuple: [number, number, number] = [
                        Number(vecU[0]) || 0,
                        Number(vecU[1]) || 0,
                        Number(vecU[2]) || 0,
                      ];
                      const vTuple: [number, number, number] = [
                        Number(vecV[0]) || 0,
                        Number(vecV[1]) || 0,
                        Number(vecV[2]) || 0,
                      ];
                      window.dispatchEvent(
                        new CustomEvent('tks:send-oxyz-to-3d', {
                          detail: { vecU: uTuple, vecV: vTuple },
                        })
                      );
                      onSendOxyzTo3D?.(uTuple, vTuple);
                    }}
                    className="mt-2 w-full py-1.5 px-3 rounded-md bg-[#0F2D52] hover:bg-[#193E6E] text-white font-sans text-xs font-bold cursor-pointer"
                  >
                    Dựng trực quan 2 vector & [u, v] trong không gian 3D Oxyz →
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MOET Regulation Footnote + Direct Purchase Entry */}
          <div className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <strong className="text-slate-800">{activeModel.moetCircularRef}</strong> ·{' '}
              <span className="font-mono">{activeModel.versionTag}</span>
            </div>
            <button
              type="button"
              onClick={() => setStoreOpen(true)}
              className="text-[11px] font-bold text-[#C8102E] hover:underline inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Đặt mua máy thật giao tận nhà (Ưu đãi GV/HS)</span>
            </button>
          </div>
            </>
          )}
        </div>

        {/* Bottom Action Bar */}
        <div className="px-4 py-2.5 bg-white border-t border-slate-200 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handleCopyResult}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedNotice ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedNotice || 'Sao chép kết quả'}</span>
            </button>
            <button
              type="button"
              onClick={() => setStoreOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2D52] hover:bg-[#193E6E] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Mua máy tính</span>
            </button>
            {onInsertResult && (
              <button
                type="button"
                onClick={() => onInsertResult(getCurrentShareableText())}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Chèn vào Bảng / Nháp</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIsMinimized(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-slate-100 hover:bg-slate-200 text-[#0F2D52] text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Thu gọn góc</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Đóng máy tính</span>
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <CalculatorStoreModal
          isOpen={storeOpen}
          onClose={() => setStoreOpen(false)}
          highlightModelName={activeModel.name}
          buyerRole={role === 'teacher' ? 'teacher' : role === 'parent' ? 'parent' : 'student'}
        />
    </div>
  );
};
