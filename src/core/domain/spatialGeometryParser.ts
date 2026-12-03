/**
 * Pure Deterministic Spatial Geometry 3D Problem Parser & Analytical Engine
 * Zero-LLM, Pure Web-Standard TypeScript:
 *  - Multi-layer Vietnamese Regex (with & without diacritics) for 8 3D solids
 *  - Numeric parameter extraction (edge a, height h, angle 30°/45°/60°, ratio k)
 *  - Exact coordinate-geometry metrics (base area, volume, slant/lateral metrics)
 *  - 3-tier ZPD interactive scaffolding hints & calibrated 3D studio configuration
 */

export type SpatialSolidKind =
  | 'pyramid_square'
  | 'pyramid_perp'
  | 'tetrahedron'
  | 'prism_tri'
  | 'cube'
  | 'cone'
  | 'cylinder'
  | 'sphere';

export type SpatialAngleVisual = 'none' | 'line_base' | 'dihedral';

export interface SpatialAnalyticalMetrics {
  baseAreaFormula: string;
  volumeFormula: string;
  numericBaseEdge: number;
  numericHeight: number;
  numericVolumeUnit: number;
  detectedAngleDeg?: number;
  detectedSectionRatioK?: number;
}

export interface DeterministicSpatialPlan {
  title: string;
  summaryVi: string;
  solidKind: SpatialSolidKind;
  baseSize: number;
  height: number;
  angleVisual: SpatialAngleVisual;
  sectionEnabled: boolean;
  hintsZpd: string[];
  keyFormulaLatex: string;
  computedMetrics: SpatialAnalyticalMetrics;
  source: 'analytical-parser';
}

function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function extractMultiplier(text: string, regex: RegExp): number | null {
  const m = regex.exec(text);
  if (!m) return null;
  const raw = (m[1] || '').replace(/\s+/g, '').replace(',', '.').toLowerCase();
  if (!raw) return null;
  if (/a?sqrt\(3\)|a?√3|acan3/.test(raw)) return 1.732;
  if (/a?sqrt\(2\)|a?√2|acan2/.test(raw)) return 1.414;
  const numMatch = /(\d+(?:\.\d+)?)/.exec(raw);
  if (!numMatch) return 1;
  const val = Number.parseFloat(numMatch[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  if (/√3|sqrt\(3\)|can3/.test(raw)) return val * 1.732;
  if (/√2|sqrt\(2\)|can2/.test(raw)) return val * 1.414;
  return val;
}

export function parseSpatialGeometryDeterministic(problemText: string): DeterministicSpatialPlan {
  const raw = problemText.trim();
  const lower = raw.toLowerCase();
  const ascii = stripDiacritics(raw).toLowerCase();

  // 1) Identify Solid Kind via prioritized geometric signature rules
  let solidKind: SpatialSolidKind = 'pyramid_perp';
  let solidNameVi = 'Hình chóp S.ABCD có SA ⊥ (ABCD)';

  if (/lang tru|prism|abc\.a'b'c'/.test(ascii)) {
    solidKind = 'prism_tri';
    solidNameVi = "Lăng trụ đứng tam giác ABC.A'B'C'";
  } else if (/lap phuong|hinh hop|abcd\.a'b'c'd'/.test(ascii)) {
    solidKind = 'cube';
    solidNameVi = "Hình lập phương ABCD.A'B'C'D'";
  } else if (/hinh non|non tron xoay|khoi non/.test(ascii)) {
    solidKind = 'cone';
    solidNameVi = 'Hình nón tròn xoay';
  } else if (/hinh tru|tru tron xoay|khoi tru/.test(ascii)) {
    solidKind = 'cylinder';
    solidNameVi = 'Hình trụ tròn xoay';
  } else if (/mat cau|hinh cau|khoi cau/.test(ascii)) {
    solidKind = 'sphere';
    solidNameVi = 'Mặt cầu & Thiết diện tròn';
  } else if (/sa\s*(⊥|vuong goc)|\bsa\b.*vuong goc.*day/.test(ascii)) {
    solidKind = 'pyramid_perp';
    solidNameVi = 'Hình chóp S.ABCD có cạnh bên SA ⊥ đáy';
  } else if (/chop tu giac deu|chop deu/.test(ascii)) {
    solidKind = 'pyramid_square';
    solidNameVi = 'Hình chóp tứ giác đều S.ABCD';
  } else if (/tu dien|s\.abc(?![d\w])|chop tam giac/.test(ascii)) {
    solidKind = 'tetrahedron';
    solidNameVi = 'Hình chóp tam giác / Tứ diện S.ABC';
  } else if (/s\.abcd/.test(ascii)) {
    solidKind = 'pyramid_perp';
    solidNameVi = 'Hình chóp tứ giác S.ABCD';
  }

  // 2) Extract numeric edge / height / angle / section ratio k
  const edgeVal =
    extractMultiplier(raw, /(?:canh day|cạnh đáy|canh|cạnh|ban kinh|bán kính|r)\s*(?:bang|bằng|=)?\s*([0-9.,]+a?(?:\s*√[23])?|a\s*√[23]|a)/i) ??
    1;
  const heightVal =
    extractMultiplier(raw, /(?:chieu cao|chiều cao|sa|so|aa'|h)\s*(?:bang|bằng|=)\s*([0-9.,]+a?(?:\s*√[23])?|a\s*√[23]|a)/i) ??
    (solidKind === 'cube' ? edgeVal : 1.25 * edgeVal);

  const angleMatch = /(30|45|60|90)\s*(?:°|do|độ)/.exec(ascii);
  const detectedAngleDeg = angleMatch ? Number.parseInt(angleMatch[1], 10) : undefined;

  let detectedSectionRatioK: number | undefined;
  if (/trung diem/.test(ascii)) {
    detectedSectionRatioK = 0.5;
  } else {
    const ratioMatch = /(\d+)\s*\/\s*(\d+)/.exec(raw);
    if (ratioMatch) {
      const n = Number.parseInt(ratioMatch[1], 10);
      const d = Number.parseInt(ratioMatch[2], 10);
      if (d > 0 && n > 0 && n < d) detectedSectionRatioK = round2(n / d);
    }
  }

  // Compute proportional height if an angle was specified without explicit SA/h
  let effectiveHeightUnit = heightVal;
  if (detectedAngleDeg && !/(?:sa|so|aa'|h)\s*=/.test(ascii)) {
    if (detectedAngleDeg === 30) effectiveHeightUnit = round2(edgeVal * 0.577);
    if (detectedAngleDeg === 45) effectiveHeightUnit = round2(edgeVal * 1.0);
    if (detectedAngleDeg === 60) effectiveHeightUnit = round2(edgeVal * 1.732);
  }

  // Map to visual studio bounds [1.8, 5.2]
  const visualScale = 3.2 / Math.max(0.6, edgeVal);
  const baseSize = round2(clamp(edgeVal * visualScale, 2.2, 4.8));
  const height = round2(
    clamp(solidKind === 'cube' || solidKind === 'sphere' ? baseSize : effectiveHeightUnit * visualScale, 2.0, 5.0)
  );

  // 3) Detect cross-section & angle visualization mode
  const sectionEnabled =
    /thiet dien|giao tuyen|mat phang\s*\([mnpijk]|cat boi|song song voi day/.test(ascii) ||
    Boolean(detectedSectionRatioK);

  const angleVisual: SpatialAngleVisual =
    /nhi dien|goc giua hai mat phang|goc giua mat ben/.test(ascii)
      ? 'dihedral'
      : /goc giua.*day|goc giua.*mat phang|canh ben va day/.test(ascii)
        ? 'line_base'
        : solidKind === 'sphere'
          ? 'none'
          : 'dihedral';

  // 4) Exact analytical formulas & numeric volume (assuming unit a = 1)
  let baseAreaFormula = 'S_{\\text{đáy}} = a^2';
  let volumeFormula = 'V = \\frac{1}{3} S_{\\text{đáy}} \\cdot h';
  let numericVolumeUnit = round2((1 / 3) * edgeVal * edgeVal * effectiveHeightUnit);
  let hintsZpd: string[] = [];

  switch (solidKind) {
    case 'pyramid_perp':
      baseAreaFormula = 'S_{ABCD} = a^2';
      volumeFormula = 'V = \\frac{1}{3} S_{ABCD} \\cdot SA';
      numericVolumeUnit = round2((1 / 3) * edgeVal * edgeVal * effectiveHeightUnit);
      hintsZpd = [
        'Tầng 1 (Chân đường cao): Nhận diện ngay SA ⊥ (ABCD) nên A là chân đường cao; mọi mặt phẳng chứa SA đều vuông góc với đáy.',
        'Tầng 2 (Dựng đường phụ): Từ chân A kẻ vuông góc tới giao tuyến của mặt bên (VD: AB ⊥ BC ⇒ BC ⊥ (SAB), hoặc AO ⊥ BD) để dựng góc/khoảng cách.',
        `Tầng 3 (Tính toán): Áp dụng hệ thức lượng trong tam giác vuông và công thức V = (1/3)·S_đáy·SA (tỷ lệ mẫu ≈ ${numericVolumeUnit}a³).`,
      ];
      break;
    case 'pyramid_square':
      baseAreaFormula = 'S_{ABCD} = a^2';
      volumeFormula = 'V = \\frac{1}{3} a^2 \\cdot SO';
      numericVolumeUnit = round2((1 / 3) * edgeVal * edgeVal * effectiveHeightUnit);
      hintsZpd = [
        'Tầng 1 (Tính đối xứng): Tâm đáy O = AC ∩ BD là chân đường cao SO ⊥ (ABCD), bốn mặt bên là các tam giác cân bằng nhau.',
        'Tầng 2 (Góc & Trung đoạn): Gọi M là trung điểm CD ⇒ OM = a/2 và góc nhị diện [S, CD, O] chính là góc SMO.',
        `Tầng 3 (Tính toán): Dùng Py-ta-go trong △SO A hoặc △SOM tính SO, rồi thay vào V = (1/3)a²·SO (≈ ${numericVolumeUnit}a³).`,
      ];
      break;
    case 'tetrahedron':
      baseAreaFormula = 'S_{\\triangle ABC} = \\frac{a^2\\sqrt{3}}{4}';
      volumeFormula = 'V = \\frac{1}{3} S_{\\triangle ABC} \\cdot h';
      numericVolumeUnit = round2((1 / 3) * ((edgeVal * edgeVal * Math.sqrt(3)) / 4) * effectiveHeightUnit);
      hintsZpd = [
        'Tầng 1 (Quan sát): Xác định đáy △ABC và chân đường cao H (trọng tâm đáy nếu là tứ diện đều, hoặc đỉnh A nếu SA ⊥ đáy).',
        'Tầng 2 (Tỷ số thể tích): Nếu có mặt cắt (MNP) qua 3 điểm trên 3 cạnh bên, dùng ngay công thức Simson (SM/SA)·(SN/SB)·(SP/SC).',
        `Tầng 3 (Tính toán): Tính diện tích đáy bằng công thức Hê-rông hoặc tam giác đều, suy ra V ≈ ${numericVolumeUnit}a³.`,
      ];
      break;
    case 'prism_tri':
      baseAreaFormula = 'S_{\\triangle ABC} = \\frac{a^2\\sqrt{3}}{4}';
      volumeFormula = "V = S_{\\triangle ABC} \\cdot AA'";
      numericVolumeUnit = round2(((edgeVal * edgeVal * Math.sqrt(3)) / 4) * effectiveHeightUnit);
      hintsZpd = [
        "Tầng 1 (Nhận diện): Lăng trụ đứng có các cạnh bên AA', BB', CC' song song và vuông góc với hai mặt đáy.",
        'Tầng 2 (Quy đổi khoảng cách): Dùng tính chất đường song song với mặt để đưa khoảng cách/góc về chân đường cao tại đáy ABC.',
        `Tầng 3 (Tính toán): Thể tích lăng trụ KHÔNG có hệ số 1/3: V = S_đáy · h (≈ ${numericVolumeUnit}a³).`,
      ];
      break;
    case 'cube':
      baseAreaFormula = 'S_{\\text{đáy}} = a^2';
      volumeFormula = 'V = a^3,\\quad d_{\\text{chéo}} = a\\sqrt{3}';
      numericVolumeUnit = round2(edgeVal * edgeVal * edgeVal);
      hintsZpd = [
        'Tầng 1 (Tọa độ hóa Oxyz): Chọn gốc O ≡ A và 3 trục Ox, Oy, Oz dọc theo AB, AD, AA\' giúp giải cực nhanh mọi bài góc/khoảng cách.',
        'Tầng 2 (Đường chéo đặc trưng): Đường chéo mặt = a√2, đường chéo hình lập phương AC\' = a√3 và vuông góc với mặt phẳng (A\'BD).',
        `Tầng 3 (Tính toán): Thể tích V = a³ (≈ ${numericVolumeUnit}a³), bán kính mặt cầu ngoại tiếp R = (a√3)/2.`,
      ];
      break;
    case 'cone':
      baseAreaFormula = 'S_{\\text{đáy}} = \\pi r^2';
      volumeFormula = 'V = \\frac{1}{3}\\pi r^2 h,\\quad S_{xq} = \\pi r l';
      numericVolumeUnit = round2((1 / 3) * Math.PI * edgeVal * edgeVal * effectiveHeightUnit);
      hintsZpd = [
        'Tầng 1 (Tam giác trục): Cắt hình nón qua trục SO thu được tam giác cân SAB có đường sinh l = √(r² + h²).',
        'Tầng 2 (Khai triển mặt xung quanh): Mở hình nón thành hình quạt bán kính l, diện tích xung quanh S_xq = πrl.',
        `Tầng 3 (Tính toán): Kiểm tra kỹ đề cho bán kính r hay đường kính 2r; thể tích V = (1/3)πr²h (≈ ${numericVolumeUnit}).`,
      ];
      break;
    case 'cylinder':
      baseAreaFormula = 'S_{\\text{đáy}} = \\pi r^2';
      volumeFormula = 'V = \\pi r^2 h,\\quad S_{xq} = 2\\pi r h';
      numericVolumeUnit = round2(Math.PI * edgeVal * edgeVal * effectiveHeightUnit);
      hintsZpd = [
        'Tầng 1 (Thiết diện qua trục): Cắt hình trụ qua trục OO\' thu được hình chữ nhật có kích thước 2r × h.',
        'Tầng 2 (Thiết diện song song trục): Khoảng cách từ trục đến mặt cắt liên hệ với dây cung qua d² + (c/2)² = r².',
        `Tầng 3 (Tính toán): V = πr²h (≈ ${numericVolumeUnit}), diện tích toàn phần S_tp = 2πrh + 2πr².`,
      ];
      break;
    case 'sphere':
      baseAreaFormula = 'S_{\\text{cầu}} = 4\\pi R^2';
      volumeFormula = 'V = \\frac{4}{3}\\pi R^3,\\quad r_{\\text{cắt}} = \\sqrt{R^2 - d^2}';
      numericVolumeUnit = round2((4 / 3) * Math.PI * Math.pow(edgeVal, 3));
      hintsZpd = [
        'Tầng 1 (Tâm & Bán kính): Xác định tâm I và bán kính R của mặt cầu (hoặc trục đường tròn ngoại tiếp đáy nếu ngoại tiếp hình chóp).',
        'Tầng 2 (Mặt cắt thiết diện): Mặt phẳng cách tâm đoạn d < R cắt mặt cầu theo đường tròn bán kính r = √(R² − d²).',
        `Tầng 3 (Tính toán): Diện tích S = 4πR², thể tích V = (4/3)πR³ (≈ ${numericVolumeUnit}).`,
      ];
      break;
  }

  const ratioNote = detectedSectionRatioK
    ? ` · Thiết diện tỷ lệ k = ${detectedSectionRatioK}`
    : '';
  const angleNote = detectedAngleDeg ? ` · Góc giả thiết ${detectedAngleDeg}°` : '';

  return {
    title: `${solidNameVi}${angleNote}${ratioNote}`,
    summaryVi: `Động cơ Hình học Giải tích Thuần đã nhận diện ${solidNameVi.toLowerCase()} (cạnh chuẩn ≈ ${round2(edgeVal)}, cao ≈ ${round2(effectiveHeightUnit)}${angleNote}${ratioNote}) và dựng sẵn mô hình 3D tương tác.`,
    solidKind,
    baseSize,
    height,
    angleVisual,
    sectionEnabled,
    hintsZpd,
    keyFormulaLatex: volumeFormula,
    computedMetrics: {
      baseAreaFormula,
      volumeFormula,
      numericBaseEdge: round2(edgeVal),
      numericHeight: round2(effectiveHeightUnit),
      numericVolumeUnit,
      detectedAngleDeg,
      detectedSectionRatioK,
    },
    source: 'analytical-parser',
  };
}
