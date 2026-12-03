/**
 * Pure Domain Engine: Deterministic Twin Problem Generator (Hạ Trợ Lực về TL0)
 * 100% Pure Web-Standard TypeScript (0 LLM SDK imports, 0 Node built-ins, < 5ms).
 *
 * Generates isomorphic twin math problems with scaffoldLocked: true (TL0)
 * so students prove true autonomy (ASSISTED_YELLOW -> MASTERED_BLUE) verified via @cortex-js/compute-engine.
 */

import type { ScaffoldLevel, SkillMasteryState, TwinStatus } from './zpdTransitionEngine';

export type TwinTemplateId =
  | 'grade5_proportional_ratio'
  | 'grade8_linear_two_points'
  | 'grade9_quadratic_vieta'
  | 'grade10_parabola_tangent'
  | 'grade11_derivative_tangent'
  | 'grade12_pyramid_volume_3d';

export interface TwinGenerationConstraints {
  minParam?: number;
  maxParam?: number;
  avoidZero?: boolean;
  requireIntegerRoots?: boolean;
}

export interface TwinProblemInstance {
  id: string;
  sourceTemplateId: TwinTemplateId;
  seed: number;
  gradeLabel: string;
  skillId: string;
  topicVi: string;
  titleVi: string;
  promptVi: string;
  promptLatex: string;
  inputPromptVi: string;
  expectedLatex: string;
  expectedCanonical: string;
  expectedNumericValue?: number;
  acceptedEquivalents: string[];
  scaffoldLocked: true;
  maxScaffoldLevel: 0;
  fallbackHintTL1Vi: string;
  requires3D: boolean;
  allowCalculator: boolean;
  targetDurationSec: number;
}

export interface TwinTransitionEvaluation {
  masteryState: SkillMasteryState;
  nextTwinStatus: TwinStatus;
  unlockFallbackTL1: boolean;
  alertTeacherRadar: boolean;
  autonomyScore: number; // 0..100
  studentFeedbackVi: string;
}

/**
 * Deterministic PRNG (Mulberry32) — 100% Web Standard, reproducible by seed.
 */
function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) >>> 0) || 1337;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickFrom<T>(rng: () => number, list: readonly T[]): T {
  const idx = Math.floor(rng() * list.length) % list.length;
  return list[idx];
}

function formatSignedTerm(coeff: number, variable = ''): string {
  if (coeff === 0) return '';
  const abs = Math.abs(coeff);
  const sign = coeff > 0 ? ' + ' : ' - ';
  if (variable) {
    return `${sign}${abs === 1 ? '' : abs}${variable}`;
  }
  return `${sign}${abs}`;
}

function formatLinearExpression(a: number, b: number): string {
  const aPart = a === 1 ? 'x' : a === -1 ? '-x' : `${a}x`;
  if (b === 0) return aPart;
  return `${aPart}${formatSignedTerm(b)}`;
}

function normalizeMathString(raw: string): string {
  return raw
    .replace(/\s+/g, '')
    .replace(/,/g, '.')
    .replace(/^y=/i, '')
    .replace(/^f\(x\)=/i, '')
    .replace(/^V=/i, '')
    .replace(/\\cdot/g, '*')
    .replace(/×/g, '*')
    .toLowerCase();
}

/**
 * Sinh Bài toán Song sinh (isomorphic variant) theo template và seed.
 * Mọi tham số được ràng buộc đảm bảo nghiệm đẹp, Δ >= 0, mẫu ≠ 0, hình khối hợp lệ.
 */
export function generateTwinProblem(
  sourceTemplateId: TwinTemplateId,
  seed: number = Date.now(),
  constraints?: TwinGenerationConstraints
): TwinProblemInstance {
  const normalizedSeed = Math.abs(Math.floor(seed)) || 2026;
  const rng = createSeededRng(normalizedSeed);
  const minP = constraints?.minParam ?? 1;
  const maxP = constraints?.maxParam ?? 6;

  switch (sourceTemplateId) {
    case 'grade5_proportional_ratio': {
      const kPool = [2, 3, 4, 5, 6].filter((v) => v >= minP && v <= maxP);
      const k = pickFrom(rng, kPool.length ? kPool : [3, 4, 5]);
      const x1 = pickFrom(rng, [2, 3, 4]);
      const y1 = k * x1;
      const x2 = pickFrom(rng, [5, 6, 7, 8]);
      const expected = k * x2;
      return {
        id: `twin-g5-${normalizedSeed}`,
        sourceTemplateId,
        seed: normalizedSeed,
        gradeLabel: 'Lớp 5',
        skillId: 'g5-proportional-ratio',
        topicVi: 'Tỉ lệ thuận & Rút về đơn vị',
        titleVi: 'Bài Song sinh (Tự chủ TL0) · Rút về đơn vị',
        promptVi: `Biết ${x1} hộp bút có ${y1} cây bút cùng loại. Hỏi ${x2} hộp bút như thế có bao nhiêu cây bút? (Không mở Trợ lực)`,
        promptLatex: `y = k \\cdot x,\\quad x_1 = ${x1} \\Rightarrow y_1 = ${y1}.\\; \\text{Tính } y_2 \\text{ khi } x_2 = ${x2}.`,
        inputPromptVi: 'Nhập số cây bút (ví dụ: 24)',
        expectedLatex: `${expected}`,
        expectedCanonical: `${expected}`,
        expectedNumericValue: expected,
        acceptedEquivalents: [`${expected}`, `y=${expected}`],
        scaffoldLocked: true,
        maxScaffoldLevel: 0,
        fallbackHintTL1Vi: `Bước chạm điểm tắc: Tìm số cây bút trong 1 hộp trước bằng phép chia ${y1} : ${x1}.`,
        requires3D: false,
        allowCalculator: false,
        targetDurationSec: 90,
      };
    }

    case 'grade8_linear_two_points': {
      const aPool = [2, 3, -2, -3, 4].filter((v) => Math.abs(v) <= Math.max(4, maxP));
      const a = pickFrom(rng, aPool.length ? aPool : [2, 3, -2]);
      const b = pickFrom(rng, [-3, -2, -1, 1, 2, 3, 4]);
      const x1 = pickFrom(rng, [1, 2]);
      const dx = pickFrom(rng, [2, 3]);
      const x2 = x1 + dx;
      const y1 = a * x1 + b;
      const y2 = a * x2 + b;
      const expr = formatLinearExpression(a, b);
      return {
        id: `twin-g8-${normalizedSeed}`,
        sourceTemplateId,
        seed: normalizedSeed,
        gradeLabel: 'Lớp 8',
        skillId: 'g8-linear-function-slope',
        topicVi: 'Hàm số bậc nhất y = ax + b',
        titleVi: 'Bài Song sinh (Tự chủ TL0) · Lập hàm số bậc nhất',
        promptVi: `Đường thẳng d: y = ax + b đi qua hai điểm A(${x1}; ${y1}) và B(${x2}; ${y2}). Hãy viết công thức hàm số y = ax + b (nhập vế phải theo biến x).`,
        promptLatex: `A(${x1}; ${y1}),\\; B(${x2}; ${y2}) \\in (d): y = ax + b`,
        inputPromptVi: 'Nhập biểu thức ax + b (ví dụ: 2x - 1)',
        expectedLatex: expr,
        expectedCanonical: expr.replace(/\s+/g, ''),
        acceptedEquivalents: [expr, `y=${expr}`],
        scaffoldLocked: true,
        maxScaffoldLevel: 0,
        fallbackHintTL1Vi: `Bước chạm điểm tắc: Tính hệ số góc a = (y₂ - y₁) / (x₂ - x₁) = (${y2} - ${y1}) / (${x2} - ${x1}), sau đó thay tọa độ điểm A để tìm b.`,
        requires3D: false,
        allowCalculator: false,
        targetDurationSec: 120,
      };
    }

    case 'grade9_quadratic_vieta': {
      // Bảo đảm nghiệm nguyên đẹp r1 != r2 => Δ = (r1 - r2)^2 > 0
      const r1 = pickFrom(rng, [-3, -2, -1, 1, 2, 3]);
      const deltaStep = pickFrom(rng, [1, 2, 3, 4]);
      const r2 = r1 + deltaStep;
      const sum = r1 + r2; // S = x1 + x2 = -b
      const prod = r1 * r2; // P = x1 * x2 = c
      const b = -sum;
      const c = prod;
      const eqLatex = `x^2${formatSignedTerm(b, 'x')}${formatSignedTerm(c)} = 0`;
      const sumSquares = sum * sum - 2 * prod; // x1^2 + x2^2
      return {
        id: `twin-g9-${normalizedSeed}`,
        sourceTemplateId,
        seed: normalizedSeed,
        gradeLabel: 'Lớp 9',
        skillId: 'g9-quadratic-vieta',
        topicVi: 'Phương trình bậc hai & Hệ thức Vi-ét',
        titleVi: 'Bài Song sinh (Tự chủ TL0) · Biểu thức đối xứng Vi-ét',
        promptVi: `Cho phương trình ${eqLatex} có hai nghiệm phân biệt x₁, x₂ (Δ = ${(r2 - r1) ** 2} > 0). Không giải trực tiếp, hãy tính giá trị biểu thức A = x₁² + x₂².`,
        promptLatex: `${eqLatex} \\quad \\Rightarrow \\quad A = x_1^2 + x_2^2 = ?`,
        inputPromptVi: 'Nhập giá trị số của A = x₁² + x₂²',
        expectedLatex: `${sumSquares}`,
        expectedCanonical: `${sumSquares}`,
        expectedNumericValue: sumSquares,
        acceptedEquivalents: [`${sumSquares}`, `A=${sumSquares}`],
        scaffoldLocked: true,
        maxScaffoldLevel: 0,
        fallbackHintTL1Vi: `Bước chạm điểm tắc: Biến đổi x₁² + x₂² = (x₁ + x₂)² - 2x₁x₂ rồi thay S = ${sum}, P = ${prod} từ định lý Vi-ét.`,
        requires3D: false,
        allowCalculator: true,
        targetDurationSec: 120,
      };
    }

    case 'grade10_parabola_tangent': {
      // Parabol y = x^2 tiếp xúc y = kx + m khi Δ = k^2 + 4m = 0 => m = -k^2/4 (chọn k chẵn để m nguyên đẹp)
      const k = pickFrom(rng, [2, 4, 6, -2, -4]);
      const m = -(k * k) / 4;
      return {
        id: `twin-g10-${normalizedSeed}`,
        sourceTemplateId,
        seed: normalizedSeed,
        gradeLabel: 'Lớp 10',
        skillId: 'g10-parabola-tangent-delta',
        topicVi: 'Tương giao Parabol & Điều kiện tiếp xúc Δ = 0',
        titleVi: 'Bài Song sinh (Tự chủ TL0) · Điều kiện tiếp xúc Parabol',
        promptVi: `Tìm tham số m để đường thẳng d: y = ${k}x + m tiếp xúc với parabol (P): y = x².`,
        promptLatex: `(P): y = x^2 \\text{ tiếp xúc } (d): y = ${k}x + m \\Rightarrow m = ?`,
        inputPromptVi: 'Nhập giá trị m (ví dụ: -4)',
        expectedLatex: `${m}`,
        expectedCanonical: `${m}`,
        expectedNumericValue: m,
        acceptedEquivalents: [`${m}`, `m=${m}`],
        scaffoldLocked: true,
        maxScaffoldLevel: 0,
        fallbackHintTL1Vi: `Bước chạm điểm tắc: Lập phương trình hoành độ giao điểm x² - (${k})x - m = 0 và đặt điều kiện tiếp xúc Δ = 0.`,
        requires3D: false,
        allowCalculator: false,
        targetDurationSec: 120,
      };
    }

    case 'grade11_derivative_tangent': {
      // f(x) = a*x^2 + c tại x0 => f'(x0) = 2*a*x0, y0 = a*x0^2 + c => y = slope*x + intercept
      const a = pickFrom(rng, [1, 2]);
      const x0 = pickFrom(rng, [1, 2, 3]);
      const c = pickFrom(rng, [-2, -1, 0, 1, 2]);
      const slope = 2 * a * x0;
      const y0 = a * x0 * x0 + c;
      const intercept = y0 - slope * x0;
      const fxLatex = `${a === 1 ? '' : a}x^2${formatSignedTerm(c)}`;
      const tangentExpr = formatLinearExpression(slope, intercept);
      return {
        id: `twin-g11-${normalizedSeed}`,
        sourceTemplateId,
        seed: normalizedSeed,
        gradeLabel: 'Lớp 11',
        skillId: 'g11-derivative-tangent',
        topicVi: 'Đạo hàm & Phương trình tiếp tuyến',
        titleVi: 'Bài Song sinh (Tự chủ TL0) · Tiếp tuyến đồ thị hàm số',
        promptVi: `Cho đồ thị (C): y = ${fxLatex}. Viết phương trình tiếp tuyến của (C) tại điểm có hoành độ x₀ = ${x0} (nhập vế phải theo biến x).`,
        promptLatex: `y = ${fxLatex},\\; x_0 = ${x0} \\Rightarrow y_{\\text{tt}} = ?`,
        inputPromptVi: 'Nhập vế phải tiếp tuyến (ví dụ: 4x - 4)',
        expectedLatex: tangentExpr,
        expectedCanonical: tangentExpr.replace(/\s+/g, ''),
        acceptedEquivalents: [tangentExpr, `y=${tangentExpr}`],
        scaffoldLocked: true,
        maxScaffoldLevel: 0,
        fallbackHintTL1Vi: `Bước chạm điểm tắc: Tính y' = ${2 * a}x tại x₀ = ${x0} để lấy hệ số góc k = ${slope}, rồi ráp vào y = k(x - x₀) + y₀.`,
        requires3D: false,
        allowCalculator: false,
        targetDurationSec: 135,
      };
    }

    case 'grade12_pyramid_volume_3d':
    default: {
      // Hình chóp S.ABCD đáy vuông cạnh a, SA ⊥ đáy, SA = h => V = (1/3) * a^2 * h
      const edge = pickFrom(rng, [3, 6]);
      const height = pickFrom(rng, [2, 4, 5]);
      const volume = (edge * edge * height) / 3;
      return {
        id: `twin-g12-${normalizedSeed}`,
        sourceTemplateId: 'grade12_pyramid_volume_3d',
        seed: normalizedSeed,
        gradeLabel: 'Lớp 12',
        skillId: 'g12-pyramid-volume-3d',
        topicVi: 'Thể tích khối chóp có cạnh bên vuông góc đáy',
        titleVi: 'Bài Song sinh (Tự chủ TL0) · Thể tích khối chóp S.ABCD',
        promptVi: `Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh ${edge}, cạnh bên SA vuông góc với đáy và SA = ${height}. Tính thể tích khối chóp S.ABCD.`,
        promptLatex: `V_{S.ABCD} = \\frac{1}{3} \\cdot S_{ABCD} \\cdot SA,\\quad AB = ${edge},\\; SA = ${height}`,
        inputPromptVi: 'Nhập giá trị thể tích V',
        expectedLatex: `${volume}`,
        expectedCanonical: `${volume}`,
        expectedNumericValue: volume,
        acceptedEquivalents: [`${volume}`, `V=${volume}`],
        scaffoldLocked: true,
        maxScaffoldLevel: 0,
        fallbackHintTL1Vi: `Bước chạm điểm tắc: Tính diện tích đáy vuông S = ${edge}² = ${edge * edge}, sau đó áp dụng công thức V = (1/3) · S · h.`,
        requires3D: true,
        allowCalculator: true,
        targetDurationSec: 120,
      };
    }
  }
}

export function pickTwinTemplateForBoard(boardId: string, gradeHint?: string): TwinTemplateId {
  const combined = `${boardId} ${gradeHint || ''}`.toLowerCase();
  if (combined.includes('board-1') || combined.includes('lớp 5') || combined.includes('lop 5')) {
    return 'grade5_proportional_ratio';
  }
  if (combined.includes('board-2') || combined.includes('lớp 8') || combined.includes('lop 8')) {
    return 'grade8_linear_two_points';
  }
  if (combined.includes('lớp 9') || combined.includes('lop 9')) {
    return 'grade9_quadratic_vieta';
  }
  if (combined.includes('board-3') || combined.includes('lớp 10') || combined.includes('lop 10')) {
    return 'grade10_parabola_tangent';
  }
  if (combined.includes('lớp 12') || combined.includes('lop 12') || combined.includes('3d')) {
    return 'grade12_pyramid_volume_3d';
  }
  return 'grade11_derivative_tangent';
}

/**
 * Kiểm tra nhanh đáp án thuần thuật toán (dùng trên Worker/DO và làm lớp fallback của ComputeEngine).
 */
export function verifyTwinAnswerDeterministic(
  problem: TwinProblemInstance,
  rawAnswer: string
): boolean {
  const cleaned = normalizeMathString(rawAnswer);
  if (!cleaned) return false;

  for (const candidate of [problem.expectedCanonical, ...problem.acceptedEquivalents]) {
    if (cleaned === normalizeMathString(candidate)) {
      return true;
    }
  }

  if (typeof problem.expectedNumericValue === 'number') {
    const num = Number(cleaned);
    if (Number.isFinite(num) && Math.abs(num - problem.expectedNumericValue) < 1e-6) {
      return true;
    }
  }

  return false;
}

/**
 * Chốt chuyển đổi trạng thái làm chủ kỹ năng khi nộp bài gốc / bài song sinh:
 * - Bài gốc hoàn thành với TL0 -> MASTERED_BLUE ngay.
 * - Bài gốc hoàn thành với TL >= 1 -> ASSISTED_YELLOW + mở Bài Song sinh khóa TL0.
 * - Bài song sinh vượt qua -> nâng cấp MASTERED_BLUE.
 * - Bài song sinh sai 2 lần liên tiếp -> không gán nhãn thất bại; mở lại Trợ lực mức 1 + báo Radar GV.
 */
export function evaluateTwinTransition(params: {
  usedScaffoldLevel: ScaffoldLevel;
  twinStatus: TwinStatus;
  submittedCorrect: boolean;
  twinConsecutiveFails: number;
}): TwinTransitionEvaluation {
  const { usedScaffoldLevel, twinStatus, submittedCorrect, twinConsecutiveFails } = params;

  if (twinStatus === 'PENDING') {
    if (submittedCorrect) {
      return {
        masteryState: 'MASTERED_BLUE',
        nextTwinStatus: 'PASSED',
        unlockFallbackTL1: false,
        alertTeacherRadar: false,
        autonomyScore: 95,
        studentFeedbackVi:
          'Tuyệt vời! Bạn đã tự giải bài Song sinh ở mức TL0 không cần trợ lực — kỹ năng chính thức chuyển Xanh Tự chủ.',
      };
    }

    const failsAfter = twinConsecutiveFails + 1;
    if (failsAfter >= 2) {
      return {
        masteryState: 'ASSISTED_YELLOW',
        nextTwinStatus: 'PENDING',
        unlockFallbackTL1: true,
        alertTeacherRadar: true,
        autonomyScore: 55,
        studentFeedbackVi:
          'Chưa khớp một chút ở bước biến đổi — hệ thống đã mở nhẹ Trợ lực 1 (chạm điểm tắc) và báo Thầy ghé hỗ trợ bạn ngay nhé.',
      };
    }

    return {
      masteryState: 'ASSISTED_YELLOW',
      nextTwinStatus: 'PENDING',
      unlockFallbackTL1: false,
      alertTeacherRadar: false,
      autonomyScore: 60,
      studentFeedbackVi:
        'Kết quả bài Song sinh chưa khớp — hãy kiểm tra lại dấu và phép tính trên giấy nháp rồi thử lại thêm 1 lần nữa nhé!',
    };
  }

  // Nộp bài gốc
  if (submittedCorrect && usedScaffoldLevel === 0) {
    return {
      masteryState: 'MASTERED_BLUE',
      nextTwinStatus: 'NONE',
      unlockFallbackTL1: false,
      alertTeacherRadar: false,
      autonomyScore: 100,
      studentFeedbackVi:
        'Xuất sắc! Bạn tự hoàn thành trọn vẹn ở mức TL0 — ghi nhận trạng thái Xanh Tự chủ.',
    };
  }

  if (submittedCorrect && usedScaffoldLevel >= 1) {
    return {
      masteryState: 'ASSISTED_YELLOW',
      nextTwinStatus: 'PENDING',
      unlockFallbackTL1: false,
      alertTeacherRadar: false,
      autonomyScore: usedScaffoldLevel === 1 ? 75 : usedScaffoldLevel === 2 ? 65 : 55,
      studentFeedbackVi:
        'Bạn đã hiểu bài khi có Trợ lực (Vàng)! Làm nhanh 1 Bài Song sinh không cần trợ lực để chốt Xanh Tự chủ nhé.',
    };
  }

  return {
    masteryState: 'LOCKED',
    nextTwinStatus: 'NONE',
    unlockFallbackTL1: false,
    alertTeacherRadar: false,
    autonomyScore: 30,
    studentFeedbackVi: 'Hãy rà soát lại bước trung gian trên bảng nháp rồi nộp lại nhé.',
  };
}
