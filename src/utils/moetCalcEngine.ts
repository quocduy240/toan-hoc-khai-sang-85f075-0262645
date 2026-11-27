/**
 * Safe, Zero-eval Scientific Calculator Engine for Vietnamese MOET-Approved Models
 * Supports:
 * - Recursive-descent parser (no eval / no new Function)
 * - Natural math functions (sin, cos, tan, asin, acos, atan, log, ln, sqrt, cbrt, abs, exp, !, ^, nCr, nPr)
 * - DEG / RAD angle mode, Ans & Memory variables (A, B, C, X)
 * - Exact rational fraction approximation (S⇔D) via continued fractions
 * - Equation Solvers: Quadratic (ax²+bx+c=0), Cubic (ax³+bx²+cx+d=0), 2x2 Linear System
 * - Calculus: Numerical Derivative d/dx & Composite Simpson Definite Integral ∫_a^b
 * - TABLE f(x) generator, Limit approximation (Vinacal 680EX Plus), Parabol Vertex, & Oxyz Vector Ops (Flexio Fx799VN)
 */

export type AngleMode = 'DEG' | 'RAD';

export interface CalcVariables {
  Ans: number;
  A: number;
  B: number;
  C: number;
  X: number;
}

export interface CalcEvalResult {
  ok: boolean;
  value?: number;
  decimalText: string;
  fractionText?: string;
  latexDisplay: string;
  error?: string;
}

interface Token {
  type: 'num' | 'id' | 'op' | 'lparen' | 'rparen' | 'comma';
  value: string;
}

const KNOWN_FUNCS = new Set([
  'sin',
  'cos',
  'tan',
  'asin',
  'acos',
  'atan',
  'log',
  'ln',
  'sqrt',
  'cbrt',
  'abs',
  'exp',
  'nCr',
  'nPr',
]);

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || Math.abs(n - Math.round(n)) > 1e-9) {
    throw new Error('Giai thừa chỉ nhận số nguyên không âm.');
  }
  const k = Math.round(n);
  if (k > 170) throw new Error('Kết quả vượt giới hạn tính toán (Math ERROR).');
  let res = 1;
  for (let i = 2; i <= k; i++) res *= i;
  return res;
}

function nCr(n: number, r: number): number {
  const ni = Math.round(n);
  const ri = Math.round(r);
  if (ni < 0 || ri < 0 || ri > ni || Math.abs(n - ni) > 1e-9 || Math.abs(r - ri) > 1e-9) {
    throw new Error('nCr yêu cầu 0 ≤ r ≤ n nguyên.');
  }
  const k = Math.min(ri, ni - ri);
  let result = 1;
  for (let i = 1; i <= k; i++) {
    result = (result * (ni - k + i)) / i;
  }
  return Math.round(result);
}

function nPr(n: number, r: number): number {
  const ni = Math.round(n);
  const ri = Math.round(r);
  if (ni < 0 || ri < 0 || ri > ni || Math.abs(n - ni) > 1e-9 || Math.abs(r - ri) > 1e-9) {
    throw new Error('nPr yêu cầu 0 ≤ r ≤ n nguyên.');
  }
  let result = 1;
  for (let i = 0; i < ri; i++) {
    result *= ni - i;
  }
  return result;
}

function tokenize(raw: string): Token[] {
  const s = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/\s+/g, '');

  const tokens: Token[] = [];
  let i = 0;

  while (i < s.length) {
    const ch = s[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      let dotCount = 0;
      while (i < s.length && ((s[i] >= '0' && s[i] <= '9') || s[i] === '.')) {
        if (s[i] === '.') dotCount++;
        if (dotCount > 1) throw new Error('Cú pháp số thập phân không hợp lệ.');
        numStr += s[i++];
      }
      tokens.push({ type: 'num', value: numStr });
      continue;
    }

    if ((ch >= 'a' && ch <= 'z') || (ch >= 'A' && ch <= 'Z')) {
      let id = '';
      while (i < s.length && ((s[i] >= 'a' && s[i] <= 'z') || (s[i] >= 'A' && s[i] <= 'Z'))) {
        id += s[i++];
      }
      tokens.push({ type: 'id', value: id });
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }
    if ('+-*/^!%'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error(`Ký tự không hợp lệ: "${ch}"`);
  }

  // Insert implicit multiplication e.g. 2pi, 3(4+1), 2sin(30), (2)(3), 2X
  const out: Token[] = [];
  for (let k = 0; k < tokens.length; k++) {
    const cur = tokens[k];
    const prev = out[out.length - 1];
    if (prev) {
      const prevEndsVal =
        prev.type === 'num' ||
        prev.type === 'rparen' ||
        (prev.type === 'id' && !KNOWN_FUNCS.has(prev.value)) ||
        (prev.type === 'op' && (prev.value === '!' || prev.value === '%'));
      const curStartsVal = cur.type === 'lparen' || cur.type === 'id' || cur.type === 'num';
      if (prevEndsVal && curStartsVal) {
        out.push({ type: 'op', value: '*' });
      }
    }
    out.push(cur);
  }

  return out;
}

export function evaluateMathExpression(
  expression: string,
  angleMode: AngleMode = 'DEG',
  vars: Partial<CalcVariables> = {}
): number {
  const tokens = tokenize(expression);
  if (tokens.length === 0) throw new Error('Chưa nhập biểu thức.');

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const toRad = (v: number) => (angleMode === 'DEG' ? (v * Math.PI) / 180 : v);
  const fromRad = (v: number) => (angleMode === 'DEG' ? (v * 180) / Math.PI : v);

  function parseExpression(): number {
    let left = parseTerm();
    while (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
      const op = consume().value;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm(): number {
    let left = parsePower();
    while (peek()?.type === 'op' && (peek()!.value === '*' || peek()!.value === '/')) {
      const op = consume().value;
      const right = parsePower();
      if (op === '/') {
        if (Math.abs(right) < 1e-15) throw new Error('Lỗi chia cho 0 (Math ERROR).');
        left /= right;
      } else {
        left *= right;
      }
    }
    return left;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek()?.type === 'op' && peek()!.value === '^') {
      consume();
      const exponent = parsePower();
      base = Math.pow(base, exponent);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek()?.type === 'op' && peek()!.value === '+') {
      consume();
      return parseUnary();
    }
    if (peek()?.type === 'op' && peek()!.value === '-') {
      consume();
      return -parseUnary();
    }
    return parsePostfix();
  }

  function parsePostfix(): number {
    let val = parsePrimary();
    while (peek()?.type === 'op' && (peek()!.value === '!' || peek()!.value === '%')) {
      const op = consume().value;
      val = op === '!' ? factorial(val) : val / 100;
    }
    return val;
  }

  function parsePrimary(): number {
    const tok = peek();
    if (!tok) throw new Error('Biểu thức chưa hoàn chỉnh (Syntax ERROR).');

    if (tok.type === 'num') {
      consume();
      const parsed = Number(tok.value);
      if (Number.isNaN(parsed)) throw new Error('Số không hợp lệ.');
      return parsed;
    }

    if (tok.type === 'lparen') {
      consume();
      const inner = parseExpression();
      if (peek()?.type !== 'rparen') throw new Error('Thiếu dấu ngoặc đóng ")".');
      consume();
      return inner;
    }

    if (tok.type === 'id') {
      consume();
      const name = tok.value;

      if (KNOWN_FUNCS.has(name)) {
        if (peek()?.type !== 'lparen') {
          throw new Error(`Hàm ${name} cần dấu ngoặc, ví dụ ${name}(...).`);
        }
        consume();
        const args: number[] = [parseExpression()];
        while (peek()?.type === 'comma') {
          consume();
          args.push(parseExpression());
        }
        if (peek()?.type !== 'rparen') throw new Error(`Thiếu dấu ngoặc đóng cho ${name}(...).`);
        consume();

        const x = args[0];
        switch (name) {
          case 'sin':
            return Math.sin(toRad(x));
          case 'cos':
            return Math.cos(toRad(x));
          case 'tan': {
            const c = Math.cos(toRad(x));
            if (Math.abs(c) < 1e-12) throw new Error('tan không xác định tại góc này.');
            return Math.tan(toRad(x));
          }
          case 'asin':
            if (x < -1 || x > 1) throw new Error('asin yêu cầu -1 ≤ x ≤ 1.');
            return fromRad(Math.asin(x));
          case 'acos':
            if (x < -1 || x > 1) throw new Error('acos yêu cầu -1 ≤ x ≤ 1.');
            return fromRad(Math.acos(x));
          case 'atan':
            return fromRad(Math.atan(x));
          case 'log':
            if (x <= 0) throw new Error('log10 yêu cầu x > 0.');
            return Math.log10(x);
          case 'ln':
            if (x <= 0) throw new Error('ln yêu cầu x > 0.');
            return Math.log(x);
          case 'sqrt':
            if (x < 0) throw new Error('Căn bậc hai không nhận số âm trong tập R.');
            return Math.sqrt(x);
          case 'cbrt':
            return Math.cbrt(x);
          case 'abs':
            return Math.abs(x);
          case 'exp':
            return Math.exp(x);
          case 'nCr':
            if (args.length < 2) throw new Error('nCr cần 2 đối số: nCr(n, r).');
            return nCr(args[0], args[1]);
          case 'nPr':
            if (args.length < 2) throw new Error('nPr cần 2 đối số: nPr(n, r).');
            return nPr(args[0], args[1]);
          default:
            throw new Error(`Hàm không hỗ trợ: ${name}`);
        }
      }

      const lower = name.toLowerCase();
      if (lower === 'pi') return Math.PI;
      if (lower === 'e') return Math.E;
      if (lower === 'ans') return vars.Ans ?? 0;
      if (name === 'A' || name === 'a') return vars.A ?? 0;
      if (name === 'B' || name === 'b') return vars.B ?? 0;
      if (name === 'C' || name === 'c') return vars.C ?? 0;
      if (name === 'X' || name === 'x') return vars.X ?? 0;

      throw new Error(`Biến hoặc hàm không nhận diện được: "${name}".`);
    }

    throw new Error('Cú pháp biểu thức không hợp lệ (Syntax ERROR).');
  }

  const result = parseExpression();
  if (pos < tokens.length) {
    throw new Error('Dư ký tự ở cuối biểu thức (Syntax ERROR).');
  }
  if (!Number.isFinite(result)) {
    throw new Error('Kết quả vượt giới hạn hoặc không xác định (Math ERROR).');
  }
  return Math.abs(result) < 1e-12 ? 0 : result;
}

/**
 * Exact rational approximation for S⇔D button using continued fractions (max denominator 10,000).
 */
export function numberToFractionText(value: number, maxDen = 10000): string | undefined {
  if (!Number.isFinite(value)) return undefined;
  const roundedInt = Math.round(value);
  if (Math.abs(value - roundedInt) < 1e-10) return undefined;

  const sign = value < 0 ? -1 : 1;
  let x = Math.abs(value);
  let h1 = 1;
  let h2 = 0;
  let k1 = 0;
  let k2 = 1;

  for (let i = 0; i < 20; i++) {
    const a = Math.floor(x);
    const h = a * h1 + h2;
    const k = a * k1 + k2;
    if (k > maxDen) break;
    h2 = h1;
    h1 = h;
    k2 = k1;
    k1 = k;
    const approx = h1 / k1;
    if (Math.abs(Math.abs(value) - approx) < 1e-9) {
      if (k1 === 1) return undefined;
      return `${sign < 0 ? '-' : ''}${h1}/${k1}`;
    }
    const frac = x - a;
    if (frac < 1e-12) break;
    x = 1 / frac;
  }

  if (k1 > 1 && Math.abs(Math.abs(value) - h1 / k1) < 1e-7) {
    return `${sign < 0 ? '-' : ''}${h1}/${k1}`;
  }
  return undefined;
}

export function formatNumberDisplay(val: number): string {
  if (!Number.isFinite(val)) return 'Math ERROR';
  if (Math.abs(val) < 1e-12) return '0';
  if (Math.abs(val) >= 1e10 || (Math.abs(val) > 0 && Math.abs(val) < 1e-6)) {
    return val.toExponential(6).replace(/\.?0+e/, 'e');
  }
  return Number(val.toPrecision(10)).toString();
}

export function expressionToLatex(expr: string): string {
  if (!expr.trim()) return '0';
  return expr
    .replace(/\*/g, '\\cdot ')
    .replace(/×/g, '\\times ')
    .replace(/÷/g, '\\div ')
    .replace(/pi/g, '\\pi ')
    .replace(/sqrt\(/g, '\\sqrt{')
    .replace(/\^(\d+)/g, '^{$1}');
}

export function runSafeCalculation(
  expr: string,
  angleMode: AngleMode,
  vars: CalcVariables
): CalcEvalResult {
  try {
    const value = evaluateMathExpression(expr, angleMode, vars);
    const decimalText = formatNumberDisplay(value);
    const fractionText = numberToFractionText(value);
    return {
      ok: true,
      value,
      decimalText,
      fractionText,
      latexDisplay: expressionToLatex(expr),
    };
  } catch (err) {
    return {
      ok: false,
      decimalText: 'Error',
      latexDisplay: expressionToLatex(expr),
      error: err instanceof Error ? err.message : 'Lỗi cú pháp tính toán.',
    };
  }
}

// ============================================================================
// EQUATION SOLVERS (CASIO 580VN X / 880BTG / VINACAL 680EX / FLEXIO 799VN)
// ============================================================================

export function solveQuadratic(a: number, b: number, c: number): {
  summary: string;
  roots: string[];
  vertex?: { x: number; y: number };
} {
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) < 1e-12) {
      return {
        summary: Math.abs(c) < 1e-12 ? 'Phương trình có vô số nghiệm.' : 'Phương trình vô nghiệm.',
        roots: [],
      };
    }
    const x = -c / b;
    return {
      summary: `Phương trình bậc nhất: x = ${formatNumberDisplay(x)}`,
      roots: [`x = ${formatNumberDisplay(x)}`],
    };
  }
  const delta = b * b - 4 * a * c;
  const vx = -b / (2 * a);
  const vy = a * vx * vx + b * vx + c;
  const vertex = { x: vx, y: vy };

  if (delta > 1e-12) {
    const sqrtD = Math.sqrt(delta);
    const x1 = (-b + sqrtD) / (2 * a);
    const x2 = (-b - sqrtD) / (2 * a);
    const f1 = numberToFractionText(x1);
    const f2 = numberToFractionText(x2);
    return {
      summary: `Δ = ${formatNumberDisplay(delta)} > 0 · Có 2 nghiệm thực phân biệt`,
      roots: [
        `x₁ = ${formatNumberDisplay(x1)}${f1 ? ` (${f1})` : ''}`,
        `x₂ = ${formatNumberDisplay(x2)}${f2 ? ` (${f2})` : ''}`,
      ],
      vertex,
    };
  }
  if (Math.abs(delta) <= 1e-12) {
    const x0 = -b / (2 * a);
    const f0 = numberToFractionText(x0);
    return {
      summary: 'Δ = 0 · Phương trình có nghiệm kép',
      roots: [`x₁ = x₂ = ${formatNumberDisplay(x0)}${f0 ? ` (${f0})` : ''}`],
      vertex,
    };
  }
  const realPart = -b / (2 * a);
  const imagPart = Math.sqrt(-delta) / (2 * Math.abs(a));
  return {
    summary: `Δ = ${formatNumberDisplay(delta)} < 0 · Vô nghiệm thực (2 nghiệm phức)`,
    roots: [
      `x₁ = ${formatNumberDisplay(realPart)} + ${formatNumberDisplay(imagPart)}i`,
      `x₂ = ${formatNumberDisplay(realPart)} - ${formatNumberDisplay(imagPart)}i`,
    ],
    vertex,
  };
}

export function solveLinearSystem2x2(
  a1: number,
  b1: number,
  c1: number,
  a2: number,
  b2: number,
  c2: number
): { summary: string; roots: string[] } {
  const D = a1 * b2 - a2 * b1;
  const Dx = c1 * b2 - c2 * b1;
  const Dy = a1 * c2 - a2 * c1;
  if (Math.abs(D) < 1e-12) {
    if (Math.abs(Dx) < 1e-12 && Math.abs(Dy) < 1e-12) {
      return { summary: 'Hệ phương trình có vô số nghiệm.', roots: [] };
    }
    return { summary: 'Hệ phương trình vô nghiệm.', roots: [] };
  }
  const x = Dx / D;
  const y = Dy / D;
  const fx = numberToFractionText(x);
  const fy = numberToFractionText(y);
  return {
    summary: `Định thức D = ${formatNumberDisplay(D)} ≠ 0 · Có nghiệm duy nhất`,
    roots: [
      `x = ${formatNumberDisplay(x)}${fx ? ` (${fx})` : ''}`,
      `y = ${formatNumberDisplay(y)}${fy ? ` (${fy})` : ''}`,
    ],
  };
}

export function solveCubicReal(a: number, b: number, c: number, d: number): {
  summary: string;
  roots: string[];
} {
  if (Math.abs(a) < 1e-12) return solveQuadratic(b, c, d);
  const p = (3 * a * c - b * b) / (3 * a * a);
  const q = (2 * b * b * b - 9 * a * b * c + 27 * a * a * d) / (27 * a * a * a);
  const shift = -b / (3 * a);
  const disc = (q * q) / 4 + (p * p * p) / 27;

  if (disc > 1e-10) {
    const sqrtDisc = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + sqrtDisc);
    const v = Math.cbrt(-q / 2 - sqrtDisc);
    const x1 = u + v + shift;
    return {
      summary: 'Phương trình bậc 3 có 1 nghiệm thực duy nhất',
      roots: [`x₁ = ${formatNumberDisplay(x1)}`],
    };
  }
  if (Math.abs(disc) <= 1e-10) {
    const u = Math.cbrt(-q / 2);
    const x1 = 2 * u + shift;
    const x2 = -u + shift;
    return {
      summary: 'Phương trình bậc 3 có nghiệm bội thực',
      roots: [`x₁ = ${formatNumberDisplay(x1)}`, `x₂ = x₃ = ${formatNumberDisplay(x2)}`],
    };
  }
  const r = Math.sqrt(-(p * p * p) / 27);
  const phi = Math.acos(Math.max(-1, Math.min(1, -q / (2 * r))));
  const m = 2 * Math.cbrt(r);
  const r1 = m * Math.cos(phi / 3) + shift;
  const r2 = m * Math.cos((phi + 2 * Math.PI) / 3) + shift;
  const r3 = m * Math.cos((phi + 4 * Math.PI) / 3) + shift;
  return {
    summary: 'Phương trình bậc 3 có 3 nghiệm thực phân biệt',
    roots: [
      `x₁ = ${formatNumberDisplay(r1)}`,
      `x₂ = ${formatNumberDisplay(r2)}`,
      `x₃ = ${formatNumberDisplay(r3)}`,
    ],
  };
}

// ============================================================================
// NUMERICAL CALCULUS, TABLE f(x), LIMIT (VINACAL) & OXYZ VECTORS (FLEXIO)
// ============================================================================

export function numericalDerivative(
  fxExpr: string,
  x0: number,
  angleMode: AngleMode
): number {
  const h = 1e-5;
  const fPlus = evaluateMathExpression(fxExpr, angleMode, { X: x0 + h });
  const fMinus = evaluateMathExpression(fxExpr, angleMode, { X: x0 - h });
  return (fPlus - fMinus) / (2 * h);
}

export function simpsonIntegral(
  fxExpr: string,
  a: number,
  b: number,
  angleMode: AngleMode,
  steps = 200
): number {
  const n = steps % 2 === 0 ? steps : steps + 1;
  const h = (b - a) / n;
  let sum =
    evaluateMathExpression(fxExpr, angleMode, { X: a }) +
    evaluateMathExpression(fxExpr, angleMode, { X: b });

  for (let i = 1; i < n; i++) {
    const x = a + i * h;
    const coeff = i % 2 === 0 ? 2 : 4;
    sum += coeff * evaluateMathExpression(fxExpr, angleMode, { X: x });
  }
  return (h / 3) * sum;
}

export function generateFunctionTable(
  fxExpr: string,
  start: number,
  end: number,
  step: number,
  angleMode: AngleMode
): Array<{ x: string; fx: string }> {
  if (step <= 0) throw new Error('Bước nhảy (Step) phải lớn hơn 0.');
  const rows: Array<{ x: string; fx: string }> = [];
  let count = 0;
  for (let x = start; x <= end + 1e-9 && count < 31; x += step) {
    try {
      const y = evaluateMathExpression(fxExpr, angleMode, { X: x });
      rows.push({ x: formatNumberDisplay(x), fx: formatNumberDisplay(y) });
    } catch {
      rows.push({ x: formatNumberDisplay(x), fx: 'ERROR' });
    }
    count++;
  }
  return rows;
}

export function numericalLimit(
  fxExpr: string,
  targetX: number,
  angleMode: AngleMode
): { left: string; right: string; limitText: string } {
  const eps = 1e-6;
  const leftVal = evaluateMathExpression(fxExpr, angleMode, { X: targetX - eps });
  const rightVal = evaluateMathExpression(fxExpr, angleMode, { X: targetX + eps });
  const avg = (leftVal + rightVal) / 2;
  const agrees = Math.abs(leftVal - rightVal) < 1e-2 * (1 + Math.abs(avg));
  return {
    left: formatNumberDisplay(leftVal),
    right: formatNumberDisplay(rightVal),
    limitText: agrees
      ? formatNumberDisplay(avg)
      : 'Giới hạn trái ≠ Giới hạn phải (Không tồn tại Lim)',
  };
}

export function computeOxyzVectors(
  u: [number, number, number],
  v: [number, number, number]
): {
  dot: number;
  cross: [number, number, number];
  magU: number;
  magV: number;
  angleDeg: number;
} {
  const dot = u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const cross: [number, number, number] = [
    u[1] * v[2] - u[2] * v[1],
    u[2] * v[0] - u[0] * v[2],
    u[0] * v[1] - u[1] * v[0],
  ];
  const magU = Math.hypot(u[0], u[1], u[2]);
  const magV = Math.hypot(v[0], v[1], v[2]);
  const cosTheta = magU > 0 && magV > 0 ? Math.max(-1, Math.min(1, dot / (magU * magV))) : 1;
  const angleDeg = (Math.acos(cosTheta) * 180) / Math.PI;
  return { dot, cross, magU, magV, angleDeg };
}
