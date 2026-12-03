/**
 * Pure Deterministic Math Tutor & 3-Step ZPD Socratic Engine (Zero-LLM, Web-Standard)
 * Handles:
 *  - Exact Linear Equations (ax + b = cx + d)
 *  - Exact Quadratic Equations (ax² + bx + c = 0) with Δ, roots, Vieta, parabola vertex & Casio steps
 *  - Exact Polynomial Derivatives P'(x) & critical points
 *  - Safe Recursive-Descent Arithmetic & Scientific Expression Evaluator (no eval/Function)
 *  - Live 4-Board ZPD Classroom JSON State Inspector ([TKS_ZPD_CLASSROOM_JSON_STATE])
 *  - Vietnamese GDPT 2018 Topic Classifier + 3-Step ZPD Scaffolding (Step 1/2/3, Socratic/Verify/Concept)
 */

export interface DeterministicTutorMessage {
  role: 'user' | 'model';
  text: string;
}

export interface DeterministicTutorRequest {
  messages: DeterministicTutorMessage[];
  mode?: 'socratic' | 'verify' | 'concept';
  grade?: string;
  lang?: 'vi' | 'en';
  hintStep?: 1 | 2 | 3;
  hasImage?: boolean;
}

export interface DeterministicTutorResult {
  reply: string;
  detectedKind:
    | 'quadratic_equation'
    | 'linear_equation'
    | 'polynomial_derivative'
    | 'arithmetic_expression'
    | 'zpd_classroom_state'
    | 'topic_scaffolding';
  topicLabel: string;
}

function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function fmtNum(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const rounded = Math.abs(n) < 1e-10 ? 0 : n;
  if (Math.abs(rounded - Math.round(rounded)) < 1e-9) {
    return String(Math.round(rounded));
  }
  return Number(rounded.toFixed(4)).toString();
}

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

function formatFraction(num: number, den: number): string {
  if (den === 0) return 'không xác định';
  if (Number.isInteger(num) && Number.isInteger(den)) {
    const sign = num * den < 0 ? '-' : '';
    const n = Math.abs(num);
    const d = Math.abs(den);
    const g = gcd(n, d);
    const rn = n / g;
    const rd = d / g;
    if (rd === 1) return `${sign}${rn}`;
    return `${sign}${rn}/${rd}`;
  }
  return fmtNum(num / den);
}

/* -------------------------------------------------------------------------- */
/* 1. Safe Recursive-Descent Math Expression Parser (Zero eval / Function)    */
/* -------------------------------------------------------------------------- */

function evaluatePureMathExpression(raw: string): number | null {
  const cleaned = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/,/g, '.')
    .replace(/\s+/g, '')
    .toLowerCase();

  if (!cleaned || cleaned.length > 120) return null;
  if (!/^[0-9+\-*/^().a-z]+$/.test(cleaned)) return null;
  if (/[x-z]/.test(cleaned.replace(/sin|cos|tan|sqrt|abs|log|ln|pi/g, ''))) {
    return null;
  }

  let pos = 0;

  function peek(): string {
    return cleaned[pos] || '';
  }

  function parseExpression(): number {
    let val = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = cleaned[pos++];
      const rhs = parseTerm();
      val = op === '+' ? val + rhs : val - rhs;
    }
    return val;
  }

  function parseTerm(): number {
    let val = parsePower();
    while (peek() === '*' || peek() === '/') {
      const op = cleaned[pos++];
      const rhs = parsePower();
      if (op === '/' && Math.abs(rhs) < 1e-12) return Number.NaN;
      val = op === '*' ? val * rhs : val / rhs;
    }
    return val;
  }

  function parsePower(): number {
    let base = parseUnary();
    if (peek() === '^') {
      pos++;
      const exp = parsePower();
      base = Math.pow(base, exp);
    }
    return base;
  }

  function parseUnary(): number {
    if (peek() === '+') {
      pos++;
      return parseUnary();
    }
    if (peek() === '-') {
      pos++;
      return -parseUnary();
    }
    return parsePrimary();
  }

  function parsePrimary(): number {
    if (peek() === '(') {
      pos++;
      const val = parseExpression();
      if (peek() !== ')') return Number.NaN;
      pos++;
      return val;
    }

    const rest = cleaned.slice(pos);
    const fnMatch = /^(sqrt|sin|cos|tan|abs|log|ln)\(/.exec(rest);
    if (fnMatch) {
      const fn = fnMatch[1];
      pos += fn.length + 1;
      const arg = parseExpression();
      if (peek() !== ')') return Number.NaN;
      pos++;
      switch (fn) {
        case 'sqrt':
          return arg < 0 ? Number.NaN : Math.sqrt(arg);
        case 'sin':
          return Math.sin((arg * Math.PI) / 180);
        case 'cos':
          return Math.cos((arg * Math.PI) / 180);
        case 'tan':
          return Math.tan((arg * Math.PI) / 180);
        case 'abs':
          return Math.abs(arg);
        case 'log':
          return arg <= 0 ? Number.NaN : Math.log10(arg);
        case 'ln':
          return arg <= 0 ? Number.NaN : Math.log(arg);
        default:
          return Number.NaN;
      }
    }

    if (rest.startsWith('pi')) {
      pos += 2;
      return Math.PI;
    }

    const numMatch = /^\d+(?:\.\d+)?/.exec(rest);
    if (!numMatch) return Number.NaN;
    pos += numMatch[0].length;
    return Number.parseFloat(numMatch[0]);
  }

  const result = parseExpression();
  if (pos !== cleaned.length || !Number.isFinite(result)) return null;
  return result;
}

/* -------------------------------------------------------------------------- */
/* 2. Polynomial Coefficient Parser (deg <= 3) for Equations & Derivatives    */
/* -------------------------------------------------------------------------- */

interface Poly3 {
  c3: number;
  c2: number;
  c1: number;
  c0: number;
}

function normalizeMathString(raw: string): string {
  return raw
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .replace(/,/g, '.')
    .replace(/\s+/g, '');
}

function parsePolySide(sideRaw: string): Poly3 | null {
  const s = normalizeMathString(sideRaw).toLowerCase();
  if (!s) return null;
  // Must only contain digits, ., +, -, *, ^, x
  if (!/^[0-9.+\-*^x]+$/.test(s)) return null;
  const poly: Poly3 = { c3: 0, c2: 0, c1: 0, c0: 0 };
  const normalized = s.replace(/(?<!^)-/g, '+-');
  const terms = normalized.split('+').filter(Boolean);
  if (terms.length === 0) return null;

  for (const term of terms) {
    const cleanTerm = term.replace(/\*/g, '');
    const m3 = /^([+-]?\d*(?:\.\d+)?)x\^3$/.exec(cleanTerm);
    if (m3) {
      const k = m3[1] === '' || m3[1] === '+' ? 1 : m3[1] === '-' ? -1 : Number.parseFloat(m3[1]);
      if (!Number.isFinite(k)) return null;
      poly.c3 += k;
      continue;
    }
    const m2 = /^([+-]?\d*(?:\.\d+)?)x\^2$/.exec(cleanTerm);
    if (m2) {
      const k = m2[1] === '' || m2[1] === '+' ? 1 : m2[1] === '-' ? -1 : Number.parseFloat(m2[1]);
      if (!Number.isFinite(k)) return null;
      poly.c2 += k;
      continue;
    }
    const m1 = /^([+-]?\d*(?:\.\d+)?)x$/.exec(cleanTerm);
    if (m1) {
      const k = m1[1] === '' || m1[1] === '+' ? 1 : m1[1] === '-' ? -1 : Number.parseFloat(m1[1]);
      if (!Number.isFinite(k)) return null;
      poly.c1 += k;
      continue;
    }
    const m0 = /^([+-]?\d+(?:\.\d+)?)$/.exec(cleanTerm);
    if (m0) {
      const k = Number.parseFloat(m0[1]);
      if (!Number.isFinite(k)) return null;
      poly.c0 += k;
      continue;
    }
    return null;
  }
  return poly;
}

function extractEquationCandidate(text: string): { lhs: Poly3; rhs: Poly3; rawEq: string } | null {
  const eqRegex = /([0-9xX+\-−²³^.,*\s]{2,50})=([0-9xX+\-−²³^.,*\s]{1,40})/g;
  let match: RegExpExecArray | null;
  while ((match = eqRegex.exec(text)) !== null) {
    const rawLhs = match[1].trim();
    const rawRhs = match[2].trim();
    if (!/[xX]/.test(rawLhs + rawRhs)) continue;
    const lhs = parsePolySide(rawLhs);
    const rhs = parsePolySide(rawRhs);
    if (lhs && rhs) {
      return { lhs, rhs, rawEq: `${rawLhs} = ${rawRhs}` };
    }
  }
  return null;
}

function formatPolyString(p: Poly3): string {
  const parts: string[] = [];
  const pushTerm = (coef: number, suffix: string) => {
    if (Math.abs(coef) < 1e-10) return;
    const sign = coef < 0 ? (parts.length ? ' - ' : '-') : parts.length ? ' + ' : '';
    const abs = Math.abs(coef);
    const numStr = suffix && Math.abs(abs - 1) < 1e-10 ? '' : fmtNum(abs);
    parts.push(`${sign}${numStr}${suffix}`);
  };
  pushTerm(p.c3, 'x³');
  pushTerm(p.c2, 'x²');
  pushTerm(p.c1, 'x');
  pushTerm(p.c0, '');
  return parts.length ? parts.join('') : '0';
}

/* -------------------------------------------------------------------------- */
/* 3. Live 4-Board ZPD Classroom JSON State Inspector                         */
/* -------------------------------------------------------------------------- */

function tryAnalyzeZpdClassroomState(userText: string, lang: 'vi' | 'en'): DeterministicTutorResult | null {
  const marker = '[TKS_ZPD_CLASSROOM_JSON_STATE]';
  const idx = userText.indexOf(marker);
  if (idx === -1) return null;

  const afterMarker = userText.slice(idx + marker.length).trim();
  const jsonStart = afterMarker.indexOf('{');
  const jsonEnd = afterMarker.lastIndexOf('}');
  let parsed: Record<string, unknown> | null = null;
  if (jsonStart !== -1 && jsonEnd > jsonStart) {
    try {
      parsed = JSON.parse(afterMarker.slice(jsonStart, jsonEnd + 1)) as Record<string, unknown>;
    } catch {
      parsed = null;
    }
  }

  const boards = Array.isArray(parsed?.boards) ? (parsed?.boards as Array<Record<string, unknown>>) : [];
  const stuckBoards = boards.filter((b) => Boolean(b.stuck || b.needsHelp || b.status === 'stuck'));
  const boardSummary =
    boards.length > 0
      ? boards
          .slice(0, 4)
          .map(
            (b, i) =>
              `• Bảng ${i + 1} (${String(b.grade || b.label || `Cụm ${i + 1}`)}): ${String(b.topic || b.title || 'Đang luyện ZPD')}${
                b.stuck || b.needsHelp ? ' [Cần mở giàn giáo ZPD]' : ''
              }`
          )
          .join('\n')
      : '• Lớp học ZPD 4 Bảng đang đồng bộ đa khối theo thời gian thực.';

  const reply =
    lang === 'en'
      ? [
          'ZPD Multi-Board Classroom Diagnostic (Deterministic Engine):',
          boardSummary,
          stuckBoards.length > 0
            ? `1. Priority Intervention: ${stuckBoards.length} board(s) flagged as stuck. Switch audio route to that cluster and open Scaffolding Tier 1 (givens & domain check).`
            : '1. Class Pacing: All active boards are progressing within optimal ZPD flow.',
          '2. Cross-Grade Bridge: Highlight how the core invariant (symmetry, rate of change, or coordinate structure) connects Grades 8–9–12.',
          '3. Next Action: Assign a 3-minute self-check step and verify with Casio fx-580VN X before unlocking Tier 3.',
        ].join('\n')
      : [
          'Phân tích Trạng thái Lớp học ZPD 4 Bảng (Động cơ Thuật toán Thuần):',
          boardSummary,
          stuckBoards.length > 0
            ? `1. Ưu tiên mở giàn giáo: Có ${stuckBoards.length} cụm bảng đang khựng (stuck). Thầy chuyển luồng âm thanh về cụm đó và mở Gợi ý Nấc 1 (nhận diện dữ kiện & điều kiện xác định).`
            : '1. Nhịp độ lớp học: Các cụm bảng đang giữ nhịp tốt trong Vùng Phát Triển Gần mục tiêu.',
          '2. Cầu nối tri thức xuyên cấp: Chiếu song song mối liên hệ từ nền tảng THCS (hệ thức, trục đối xứng) lên THPT (đạo hàm, cực trị, tọa độ 3D).',
          '3. Bước chốt 3 phút: Cho học sinh tự đối chiếu bằng Casio fx-580VN X trước khi mở khóa Nấc 3/3.',
        ].join('\n');

  return {
    reply,
    detectedKind: 'zpd_classroom_state',
    topicLabel: 'Điều phối Lớp học ZPD 4 Bảng',
  };
}

/* -------------------------------------------------------------------------- */
/* 4. Main Deterministic Math Tutor Solver                                    */
/* -------------------------------------------------------------------------- */

export function runDeterministicMathTutor(req: DeterministicTutorRequest): DeterministicTutorResult {
  const lang = req.lang === 'en' ? 'en' : 'vi';
  const mode = req.mode === 'verify' || req.mode === 'concept' ? req.mode : 'socratic';
  const grade = (req.grade || 'Lớp 9').trim();
  const hintStep: 1 | 2 | 3 = req.hintStep === 2 || req.hintStep === 3 ? req.hintStep : 1;

  const lastUserMsg =
    [...req.messages].reverse().find((m) => m.role === 'user')?.text?.trim() ||
    req.messages[req.messages.length - 1]?.text?.trim() ||
    '';

  if (req.hasImage && lastUserMsg.length < 8) {
    return {
      reply:
        lang === 'en'
          ? 'Deterministic Math Engine is active (100% pure code). To analyze a photo directly, an administrator can enable the AI Tutor toggle in Backend, OR you can type the equation/problem text here for instant exact step-by-step solving.'
          : 'Hệ thống đang chạy ở chế độ 100% Code Thuần (tốc độ tức thì, không dùng LLM). Để đọc trực tiếp ảnh chụp đề bài, Thầy có thể bật công tắc AI Gia sư trong Backend — hoặc em hãy gõ đề bài/phương trình ngắn gọn vào ô chat để bộ giải toán thuần xử lý chính xác ngay lập tức.',
      detectedKind: 'topic_scaffolding',
      topicLabel: 'Nhận diện đề bài từ ảnh',
    };
  }

  // 1) Check ZPD Classroom Live State
  const classroomRes = tryAnalyzeZpdClassroomState(lastUserMsg, lang);
  if (classroomRes) return classroomRes;

  const lowerNorm = stripDiacritics(lastUserMsg).toLowerCase();

  // 2) Check Polynomial Derivative request (e.g., "đạo hàm của y = x^3 - 3x^2 + 2")
  if (/(dao ham|derivative|y'|f'\(x\)|cuc tri|dong bien|nghich bien)/.test(lowerNorm)) {
    const fnMatch = /(?:y|f\(x\)|p\(x\))\s*=\s*([0-9xX+\-−²³^.,*\s]+)/i.exec(lastUserMsg);
    const polyRaw = fnMatch ? fnMatch[1].trim() : '';
    const poly = polyRaw ? parsePolySide(polyRaw) : null;
    if (poly && (poly.c3 !== 0 || poly.c2 !== 0 || poly.c1 !== 0)) {
      const deriv: Poly3 = { c3: 0, c2: 3 * poly.c3, c1: 2 * poly.c2, c0: poly.c1 };
      const origStr = formatPolyString(poly);
      const derivStr = formatPolyString(deriv);

      let critSummaryVi = '';
      if (Math.abs(deriv.c2) > 1e-10) {
        const d = deriv.c1 * deriv.c1 - 4 * deriv.c2 * deriv.c0;
        if (d > 1e-10) {
          const r1 = (-deriv.c1 - Math.sqrt(d)) / (2 * deriv.c2);
          const r2 = (-deriv.c1 + Math.sqrt(d)) / (2 * deriv.c2);
          critSummaryVi = `Nghiệm y' = 0: x₁ = ${fmtNum(Math.min(r1, r2))} và x₂ = ${fmtNum(Math.max(r1, r2))} (Δ = ${fmtNum(d)} > 0 → hàm số có 2 điểm cực trị).`;
        } else if (Math.abs(d) <= 1e-10) {
          const r0 = -deriv.c1 / (2 * deriv.c2);
          critSummaryVi = `Nghiệm kép y' = 0 tại x = ${fmtNum(r0)} → y' không đổi dấu, hàm số không có cực trị.`;
        } else {
          critSummaryVi = `Δ = ${fmtNum(d)} < 0 → y' vô nghiệm, hàm số luôn đơn điệu trên ℝ.`;
        }
      } else if (Math.abs(deriv.c1) > 1e-10) {
        const r = formatFraction(-deriv.c0, deriv.c1);
        critSummaryVi = `Nghiệm y' = 0 tại đỉnh x = ${r} (đây là điểm cực trị duy nhất của Parabol).`;
      }

      const replyVi =
        hintStep === 1 && mode === 'socratic'
          ? [
              `[Nấc gợi ý 1/3 · Khảo sát hàm số ${grade}]`,
              `1. Nhận diện hàm đa thức: y = ${origStr} (tập xác định D = ℝ).`,
              `2. Công thức cốt lõi: (xⁿ)' = n·xⁿ⁻¹ và hằng số có đạo hàm bằng 0.`,
              `3. Câu hỏi mở ZPD: Em hãy thử tính riêng đạo hàm từng hạng tử trước, rồi gửi lại để thầy kiểm chứng nhé!`,
            ].join('\n')
          : hintStep === 2 && mode === 'socratic'
            ? [
                `[Nấc gợi ý 2/3 · Biến đổi đạo hàm]`,
                `1. Áp dụng quy tắc đạo hàm tổng cho y = ${origStr}, ta thu được: y' = ${derivStr}.`,
                `2. Chiến lược tiếp theo: Giải phương trình y' = 0 để tìm các điểm tới hạn và lập bảng xét dấu y'.`,
                `3. Tự kiểm chứng Casio: Dùng phím d/dx trên Casio fx-580VN X thử tại x = 1 để đối chiếu ngay giá trị y'(1).`,
              ].join('\n')
            : [
                `[Nấc 3/3 · Lời giải chuẩn & Kiểm chứng Đạo hàm]`,
                `1. Hàm số: y = ${origStr}, tập xác định D = ℝ.`,
                `2. Đạo hàm chính xác: y' = ${derivStr}.`,
                `3. Xét y' = 0: ${critSummaryVi || `Hàm bậc nhất có y' = ${derivStr} không đổi dấu.`}`,
                `4. Kiểm chứng Casio fx-580VN X: Bấm SHIFT + ∫ (d/dx) nhập (${origStr}) tại x = 2 để so khớp kết quả đạo hàm.`,
              ].join('\n');

      return {
        reply: replyVi,
        detectedKind: 'polynomial_derivative',
        topicLabel: 'Đạo hàm & Khảo sát hàm số',
      };
    }
  }

  // 3) Check Linear or Quadratic Equation (e.g. "x^2 - 5x + 6 = 0", "2x + 3 = 7")
  const eq = extractEquationCandidate(lastUserMsg);
  if (eq) {
    const net: Poly3 = {
      c3: eq.lhs.c3 - eq.rhs.c3,
      c2: eq.lhs.c2 - eq.rhs.c2,
      c1: eq.lhs.c1 - eq.rhs.c1,
      c0: eq.lhs.c0 - eq.rhs.c0,
    };

    // Quadratic equation
    if (Math.abs(net.c3) < 1e-10 && Math.abs(net.c2) > 1e-10) {
      const a = net.c2;
      const b = net.c1;
      const c = net.c0;
      const delta = b * b - 4 * a * c;
      const stdForm = `${formatPolyString(net)} = 0`;
      const vertexX = -b / (2 * a);
      const vertexY = -delta / (4 * a);

      let rootsLineVi = '';
      if (delta > 1e-10) {
        const sqrtD = Math.sqrt(delta);
        const x1 = (-b - sqrtD) / (2 * a);
        const x2 = (-b + sqrtD) / (2 * a);
        rootsLineVi = `Phương trình có 2 nghiệm phân biệt: x₁ = ${fmtNum(x1)}, x₂ = ${fmtNum(x2)} (Vi-ét: x₁ + x₂ = ${formatFraction(-b, a)}, x₁·x₂ = ${formatFraction(c, a)}).`;
      } else if (Math.abs(delta) <= 1e-10) {
        const x0 = formatFraction(-b, 2 * a);
        rootsLineVi = `Δ = 0 → Phương trình có nghiệm kép duy nhất: x₁ = x₂ = ${x0}.`;
      } else {
        rootsLineVi = `Δ = ${fmtNum(delta)} < 0 → Phương trình vô nghiệm trên tập số thực ℝ.`;
      }

      const reply =
        mode === 'socratic' && hintStep === 1
          ? [
              `[Nấc gợi ý 1/3 · Phân tích Phương trình bậc hai (${grade})]`,
              `1. Đưa về dạng chuẩn: ${stdForm} với hệ số a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c)}.`,
              `2. Bẫy hay gặp: Nhớ mang đúng dấu âm của hệ số b và c khi thay vào công thức biệt thức Δ = b² - 4ac.`,
              `3. Câu hỏi mở ZPD: Em hãy tính thử giá trị Δ trước — Δ dương, bằng 0 hay âm? (Bấm Nấc 2/3 nếu cần thầy gợi ý tiếp).`,
            ].join('\n')
          : mode === 'socratic' && hintStep === 2
            ? [
                `[Nấc gợi ý 2/3 · Biệt thức Δ & Hướng giải]`,
                `1. Với a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c)}, ta có: Δ = (${fmtNum(b)})² - 4·(${fmtNum(a)})·(${fmtNum(c)}) = ${fmtNum(delta)}.`,
                delta >= 0
                  ? `2. Vì Δ ${delta > 0 ? '> 0' : '= 0'}, em áp dụng công thức nghiệm x = (-b ± √Δ) / (2a) và kiểm tra lại bằng hệ thức Vi-ét S = -b/a = ${formatFraction(-b, a)}.`
                  : `2. Vì Δ = ${fmtNum(delta)} < 0, em hãy kết luận ngay về số nghiệm thực của phương trình và giải thích theo đồ thị Parabol đỉnh I(${fmtNum(vertexX)}; ${fmtNum(vertexY)}).`,
                `3. Gợi ý kiểm chứng Casio fx-580VN X: Bấm MENU → 9 → 2 → 2 rồi nhập lần lượt (${fmtNum(a)}, ${fmtNum(b)}, ${fmtNum(c)}).`,
              ].join('\n')
            : [
                `[Nấc 3/3 · Lời giải hoàn chỉnh & Kiểm chứng]`,
                `1. Dạng chuẩn: ${stdForm} (a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c)}).`,
                `2. Biệt thức: Δ = b² - 4ac = ${fmtNum(delta)}.`,
                `3. Kết luận nghiệm: ${rootsLineVi}`,
                `4. Góc nhìn hình học (Parabol): Trục đối xứng x = ${fmtNum(vertexX)}, đỉnh I(${fmtNum(vertexX)}; ${fmtNum(vertexY)}). Kiểm tra bằng Casio: MENU 9 → 2 → 2.`,
              ].join('\n');

      return {
        reply,
        detectedKind: 'quadratic_equation',
        topicLabel: 'Phương trình bậc hai & Định lý Vi-ét',
      };
    }

    // Linear equation
    if (Math.abs(net.c3) < 1e-10 && Math.abs(net.c2) < 1e-10 && Math.abs(net.c1) > 1e-10) {
      const a = net.c1;
      const b = net.c0;
      const solFrac = formatFraction(-b, a);
      const solDec = fmtNum(-b / a);
      const reply =
        mode === 'socratic' && hintStep === 1
          ? [
              `[Nấc gợi ý 1/3 · Phương trình bậc nhất (${grade})]`,
              `1. Chuyển toàn bộ ẩn x sang vế trái và hằng số sang vế phải (nhớ quy tắc chuyển vế đổi dấu).`,
              `2. Em hãy thu gọn phương trình ${eq.rawEq} về dạng a·x = m rồi gửi lại cho thầy kiểm tra nhé!`,
            ].join('\n')
          : mode === 'socratic' && hintStep === 2
            ? [
                `[Nấc gợi ý 2/3 · Thu gọn & Chia hai vế]`,
                `1. Sau khi chuyển vế đổi dấu, phương trình trở thành: ${fmtNum(a)}x = ${fmtNum(-b)}.`,
                `2. Bước cuối: Chia cả hai vế cho hệ số ${fmtNum(a)} ≠ 0 để tìm x, sau đó thế ngược vào đề gốc để kiểm tra.`,
              ].join('\n')
            : [
                `[Nấc 3/3 · Lời giải chuẩn Phương trình bậc nhất]`,
                `1. Đưa về dạng chuẩn: ${fmtNum(a)}x = ${fmtNum(-b)}.`,
                `2. Chia hai vế cho ${fmtNum(a)}: x = ${solFrac}${solFrac !== solDec ? ` ≈ ${solDec}` : ''}.`,
                `3. Tự kiểm chứng: Thay x = ${solFrac} trở lại hai vế của ${eq.rawEq} thấy VT = VP (đúng 100%).`,
              ].join('\n');

      return {
        reply,
        detectedKind: 'linear_equation',
        topicLabel: 'Phương trình bậc nhất một ẩn',
      };
    }
  }

  // 4) Pure Arithmetic / Numeric Expression Evaluation
  const exprCandidate = lastUserMsg
    .replace(/^(tinh|tính|gia tri|giá trị|ket qua|kết quả|calculate|compute|eval)\s*:?\s*/i, '')
    .replace(/\?$/, '')
    .trim();
  const numericResult = evaluatePureMathExpression(exprCandidate);
  if (numericResult !== null) {
    return {
      reply: [
        `[Động cơ Tính toán Thuần · Kết quả chính xác]`,
        `1. Biểu thức: ${exprCandidate}`,
        `2. Giá trị tính được: ${fmtNum(numericResult)}`,
        `3. Lưu ý sư phạm: Thực hiện theo đúng thứ tự ngoặc () → lũy thừa (^) → nhân/chia (×, ÷) → cộng/trừ (+, −); với hàm lượng giác sin/cos/tan kiểm tra đúng chế độ DEG trên Casio fx-580VN X.`,
      ].join('\n'),
      detectedKind: 'arithmetic_expression',
      topicLabel: 'Tính toán Biểu thức số học',
    };
  }

  // 5) Curriculum Topic Classifier + Structured 3-Step ZPD Scaffolding (GDPT 2018)
  const topicCatalog: Array<{
    regex: RegExp;
    label: string;
    formula: string;
    step1: string;
    step2: string;
    step3: string;
    casio: string;
  }> = [
    {
      regex: /(hinh chop|tu dien|lang tru|thiet dien|khoang cach|nhi dien|hinh non|hinh tru|mat cau|khong gian|3d)/,
      label: 'Hình học Không gian 3D',
      formula: 'V_chóp = (1/3)·S_đáy·h | V_lăng trụ = S_đáy·h | d(A, (P)) qua hình chiếu vuông góc',
      step1: 'Xác định rõ chân đường cao H của khối hình (ví dụ SA ⊥ đáy thì H ≡ A; chóp đều thì H là tâm đáy) và phân biệt nét liền / nét đứt.',
      step2: 'Từ chân đường cao H, kẻ đường phụ vuông góc tới giao tuyến của mặt bên hoặc chiếu thẳng vào tam giác vuông chứa góc cần tìm.',
      step3: 'Áp dụng định lý Py-ta-go, hệ thức lượng trong tam giác vuông (1/h² = 1/a² + 1/b²) hoặc gắn hệ trục tọa độ Oxyz để tính chính xác và đối chiếu.',
      casio: 'Dùng chế độ VECTOR (MENU 5) trên Casio fx-580VN X để kiểm tra tích có hướng và góc giữa 2 vectơ.',
    },
    {
      regex: /(tam giac|duong tron|tiep tuyen|tu giac noi tiep|pytago|talets|thales|dong dang|hinh hoc phang)/,
      label: 'Hình học Phẳng (THCS/THPT)',
      formula: 'a² + b² = c² | Tứ giác nội tiếp: tổng 2 góc đối = 180° | Góc nội tiếp = 1/2 góc ở tâm',
      step1: 'Vẽ hình đúng tỷ lệ, đánh dấu các cặp góc vuông, đoạn thẳng bằng nhau và kiểm tra giả thiết trung điểm / tiếp tuyến.',
      step2: 'Muốn chứng minh 4 điểm cùng thuộc đường tròn hoặc tam giác đồng dạng, hãy tìm góc chung hoặc cặp góc cùng chắn một cung.',
      step3: 'Trình bày mạch lạc theo chuỗi: Xét hình → Suy ra góc/tỷ số → Kết luận đẳng thức tích (AB·AC = AH·AD) rồi kiểm tra ngược lại.',
      casio: 'Dùng chế độ DEG và phím sin/cos/tan kiểm tra tỷ số lượng giác trong tam giác vuông.',
    },
    {
      regex: /(logarit|log|mu|luy thua|e\^x|ln)/,
      label: 'Hàm số Mũ & Lôgarit',
      formula: 'log_a(xy) = log_a(x) + log_a(y) | a^x = b ⇔ x = log_a(b) (a > 0, a ≠ 1, b > 0)',
      step1: 'Đặt ngay Điều kiện xác định (ĐKXĐ): biểu thức trong logarit phải lớn hơn 0, cơ số dương và khác 1.',
      step2: 'Đưa về cùng cơ số hoặc đặt ẩn phụ t = a^x (điều kiện t > 0) / t = log_a(x) để chuyển về phương trình đại số quen thuộc.',
      step3: 'Giải ẩn phụ, trả lại biến x, đối chiếu chặt với ĐKXĐ (đặc biệt khi bất phương trình có cơ số 0 < a < 1 phải ĐỔI CHIỀU).',
      casio: 'Bấm CALC nhập nghiệm tìm được trừ vế phải; nếu kết quả = 0 thì nghiệm chính xác.',
    },
    {
      regex: /(tich phan|nguyen ham|dien tich hinh phang|the tich tron xoay)/,
      label: 'Nguyên hàm & Tích phân',
      formula: '∫xⁿ dx = xⁿ⁺¹/(n+1) + C | S = ∫|f(x) - g(x)| dx | V = π∫[f(x)]² dx',
      step1: 'Xác định cận tích phân [a; b] và tách hàm dưới dấu tích phân về các hàm cơ bản trong bảng nguyên hàm.',
      step2: 'Chọn đúng kỹ thuật: biến đổi trực tiếp, đổi biến số (u = g(x) → du = g\'(x)dx, nhớ ĐỔI CẬN) hoặc từng phần.',
      step3: 'Thay cận trên trừ cận dưới (F(b) − F(a)), kiểm tra dấu diện tích luôn không âm.',
      casio: 'Dùng phím ∫ trên Casio fx-580VN X tính giá trị thập phân để so sánh trực tiếp với đáp số giải tích.',
    },
    {
      regex: /(xac suat|to hop|chinh hop|hoan vi|nhi thuc|thong ke|trung vi)/,
      label: 'Tổ hợp, Xác suất & Thống kê',
      formula: 'P(A) = n(A) / n(Ω) | C(n, k) = n! / [k!(n-k)!] | P(A) = 1 − P(Ā)',
      step1: 'Xác định rõ không gian mẫu n(Ω): việc chọn có tính THỨ TỰ (chỉnh hợp A) hay KHÔNG tính thứ tự (tổ hợp C)?',
      step2: 'Nếu biến cố A chứa từ "ít nhất 1", hãy ưu tiên dùng biến cố đối Ā (không có phần tử nào) để tránh đếm trùng.',
      step3: 'Tính tỷ số P(A) = n(A)/n(Ω), rút gọn phân số tối giản và kiểm tra điều kiện 0 ≤ P(A) ≤ 1.',
      casio: 'Dùng SHIFT + ÷ (nCr) và SHIFT + × (nPr) trên Casio fx-580VN X.',
    },
    {
      regex: /(bat dang thuc|cauchy|am-gm|gtln|gtnn|max|min|cuc tieu|cuc dai)/,
      label: 'Bất đẳng thức & Cực trị (GTLN/GTNN)',
      formula: 'AM-GM: a + b ≥ 2√(ab) (a, b ≥ 0) | Tách bình phương: A² + m ≥ m',
      step1: 'Xác định miền điều kiện của biến (x > 0, x ∈ [a; b]) và dự đoán điểm rơi dấu "=" xảy ra khi nào.',
      step2: 'Chọn kỹ thuật phù hợp: tách hằng đẳng thức (THCS), ghép cặp AM-GM đúng điểm rơi, hoặc lập bảng biến thiên bằng đạo hàm (THPT).',
      step3: 'Luôn chỉ rõ GIÁ TRỊ CỰC TRỊ kèm điều kiện ĐẠT DẤU BẰNG (nếu thiếu dấu "=" bài làm chưa trọn vẹn điểm).',
      casio: 'Dùng TABLE (MENU 8) quét khoảng biến thiên với Step nhỏ để ước lượng nhanh điểm rơi max/min.',
    },
  ];

  const matched = topicCatalog.find((t) => t.regex.test(lowerNorm)) || {
    label: `Tư duy Toán học ${grade} (GDPT 2018)`,
    formula: 'Tách giả thiết → Chọn định lý/công thức lõi → Biến đổi tương đương → Kiểm chứng nghiệm',
    step1: 'Đọc chậm đề bài, gạch chân toàn bộ dữ kiện đã cho, đại lượng cần tìm và viết ngay điều kiện xác định (mẫu ≠ 0, biểu thức trong căn ≥ 0).',
    step2: 'Liên hệ với dạng toán chuẩn đã học: tách phương trình, đặt ẩn phụ hoặc vẽ hình minh họa để thấy quan hệ giữa giả thiết và kết luận.',
    step3: 'Trình bày từng bước biến đổi tương đương, đối chiếu điều kiện xác định ở bước cuối và thử lại bằng một giá trị cụ thể.',
    casio: 'Ghi rõ phương trình/biểu thức (ví dụ: x^2 - 5x + 6 = 0 hoặc y = x^3 - 3x) để bộ giải toán thuần tính ra đáp số chính xác tức thì.',
  };

  const modeHeader =
    mode === 'verify'
      ? `[Chế độ Kiểm tra & Soi lỗi · ${matched.label}]`
      : mode === 'concept'
        ? `[Chế độ Khai sáng Bản chất · ${matched.label}]`
        : `[Gia sư ZPD Nấc ${hintStep}/3 · ${matched.label}]`;

  const bodyLines =
    mode === 'socratic' && hintStep === 1
      ? [
          modeHeader,
          `1. Dữ kiện & Điều kiện tiên quyết: ${matched.step1}`,
          `2. Khung công thức trọng tâm: ${matched.formula}`,
          `3. Câu hỏi gợi mở ZPD: Em hãy viết ra bước thiết lập đầu tiên (hoặc nhập trực tiếp phương trình dạng chuẩn) để thầy kiểm tra cùng em nhé!`,
        ]
      : mode === 'socratic' && hintStep === 2
        ? [
            modeHeader,
            `1. Chiến lược & Đường đi then chốt: ${matched.step2}`,
            `2. Công thức áp dụng: ${matched.formula}`,
            `3. Mẹo kiểm chứng nhanh: ${matched.casio}`,
          ]
        : [
            modeHeader,
            `1. Tầng 1 (Nền tảng): ${matched.step1}`,
            `2. Tầng 2 (Chiến lược ZPD): ${matched.step2}`,
            `3. Tầng 3 (Hoàn tất & Kiểm chứng): ${matched.step3}`,
            `4. Công thức & Casio: ${matched.formula} — ${matched.casio}`,
          ];

  return {
    reply: bodyLines.join('\n'),
    detectedKind: 'topic_scaffolding',
    topicLabel: matched.label,
  };
}
