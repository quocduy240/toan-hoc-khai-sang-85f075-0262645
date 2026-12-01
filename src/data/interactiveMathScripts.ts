import type {
  SpatialAngleVisualMode,
  SpatialCameraPreset,
  SpatialSectionAnchor,
  SpatialSolidKind,
  Vec3Tuple,
} from '../types/spatialGeometry';

/**
 * Zero-DOM Pedagogical Proof Scripts (Decoupled Script <-> Renderer Architecture)
 *
 * Inspired by clean separation between mathematical lesson data and interactive
 * 2D/3D renderers: each proof step carries both the Vietnamese pedagogical line,
 * KaTeX formula, and an explicit visual state cue so clicking any step immediately
 * animates camera angles, highlights, cross-sections, or tangent points in sync.
 */

export interface SpatialScriptStep {
  id: string;
  stepNumber: number;
  titleVi: string;
  explanationVi: string;
  formulaLatex: string;
  cue: {
    cameraPreset?: SpatialCameraPreset;
    showAltitude?: boolean;
    xrayMode?: boolean;
    autoDashedHidden?: boolean;
    angleVisual?: SpatialAngleVisualMode;
    sectionEnabled?: boolean;
    sectionMode?: 'three_points' | 'horizontal_slice';
    sectionHeightRatio?: number;
    sectionAnchors?: [SpatialSectionAnchor, SpatialSectionAnchor, SpatialSectionAnchor];
    unfoldProgress?: number;
    highlightVertexLabel?: string | null;
    customSegments?: Array<{
      id: string;
      fromLabel: string;
      toLabel: string;
      from: Vec3Tuple;
      to: Vec3Tuple;
      color: string;
      dashed?: boolean;
    }>;
  };
}

export interface SpatialLessonScript {
  id: string;
  grade: string;
  topicTag: string;
  titleVi: string;
  problemStatementVi: string;
  solidKind: SpatialSolidKind;
  baseSize: number;
  height: number;
  steps: SpatialScriptStep[];
}

export const SPATIAL_LESSON_SCRIPTS: SpatialLessonScript[] = [
  {
    id: 'script-sa-perp-dihedral',
    grade: 'Lớp 11',
    topicTag: 'Quan hệ vuông góc · Góc nhị diện',
    titleVi: 'Góc nhị diện [S, BC, A] trong hình chóp SA ⊥ (ABCD)',
    problemStatementVi:
      'Cho hình chóp S.ABCD có đáy ABCD là hình vuông cạnh a = 3.6, cạnh bên SA ⊥ (ABCD) với SA = 3.8. Xác định và tính số đo góc phẳng nhị diện [S, BC, A].',
    solidKind: 'pyramid_perp',
    baseSize: 3.6,
    height: 3.8,
    steps: [
      {
        id: 'step-1',
        stepNumber: 1,
        titleVi: 'Dựng hình chóp & xác định chân đường cao A',
        explanationVi:
          'Vì SA ⊥ (ABCD), hình chiếu vuông góc của đỉnh S lên mặt đáy chính là điểm A. Quan sát nét đứt tự động cho các cạnh bị khuất phía sau.',
        formulaLatex: 'SA \\perp (ABCD) \\Rightarrow H \\equiv A,\\; SA \\perp AB,\\; SA \\perp BC',
        cue: {
          cameraPreset: 'textbook_34',
          showAltitude: true,
          xrayMode: true,
          autoDashedHidden: true,
          angleVisual: 'none',
          sectionEnabled: false,
          unfoldProgress: 0,
          highlightVertexLabel: 'A',
        },
      },
      {
        id: 'step-2',
        stepNumber: 2,
        titleVi: 'Tìm giao tuyến cạnh chung BC và hai đường vuông góc',
        explanationVi:
          'Trong đáy hình vuông ABCD có AB ⊥ BC. Kết hợp SA ⊥ BC suy ra BC ⊥ (SAB), do đó BC ⊥ SB tại đúng điểm B trên giao tuyến.',
        formulaLatex: '\\begin{cases} BC \\perp AB \\\\ BC \\perp SA \\end{cases} \\Rightarrow BC \\perp (SAB) \\Rightarrow BC \\perp SB',
        cue: {
          cameraPreset: 'along_intersection',
          showAltitude: true,
          xrayMode: true,
          angleVisual: 'none',
          sectionEnabled: false,
          highlightVertexLabel: 'B',
        },
      },
      {
        id: 'step-3',
        stepNumber: 3,
        titleVi: 'Hiện góc phẳng nhị diện ∠SBA trên mô hình 3D',
        explanationVi:
          'Hai tia BA ⊂ (ABCD) và BS ⊂ (SBC) cùng vuông góc với giao tuyến BC tại B. Quạt màu hổ phách chỉ rõ góc phẳng nhị diện cần tìm.',
        formulaLatex: '[S, BC, A] = \\widehat{SBA},\\quad \\triangle SAB \\text{ vuông tại } A',
        cue: {
          cameraPreset: 'front_elev',
          showAltitude: true,
          xrayMode: true,
          angleVisual: 'dihedral',
          sectionEnabled: false,
          highlightVertexLabel: 'B',
        },
      },
      {
        id: 'step-4',
        stepNumber: 4,
        titleVi: 'Tính tỉ số lượng giác và kiểm chứng bằng kéo cạnh',
        explanationVi:
          'Trong tam giác vuông SAB tại A, ta tính trực tiếp tan(∠SBA) = SA / AB. Thử kéo thanh trượt chiều cao h để xem góc mở rộng ngay lập tức.',
        formulaLatex: '\\tan\\widehat{SBA} = \\frac{SA}{AB} = \\frac{h}{a} \\approx \\frac{3.8}{3.6} \\Rightarrow \\widehat{SBA} \\approx 46.5^\\circ',
        cue: {
          cameraPreset: 'textbook_34',
          showAltitude: true,
          xrayMode: true,
          angleVisual: 'dihedral',
          sectionEnabled: false,
          highlightVertexLabel: null,
        },
      },
    ],
  },
  {
    id: 'script-cross-section-mnp',
    grade: 'Lớp 11',
    topicTag: 'Giao tuyến & Thiết diện hình chóp',
    titleVi: 'Dựng thiết diện tứ giác MNPQ cắt hình chóp đều S.ABCD',
    problemStatementVi:
      'Cho hình chóp tứ giác đều S.ABCD. Gọi M, N, P lần lượt là các điểm trên cạnh bên SA, SB, SC. Tìm giao điểm Q của mặt phẳng (MNP) với cạnh SD và diện tích thiết diện.',
    solidKind: 'pyramid_square',
    baseSize: 3.6,
    height: 4.0,
    steps: [
      {
        id: 'sec-1',
        stepNumber: 1,
        titleVi: 'Quan sát khối chóp đều & tâm đáy O',
        explanationVi:
          'Chân đường cao O là giao điểm hai đường chéo AC và BD. Hai mặt phẳng chéo (SAC) và (SBD) cắt nhau theo đúng trục đối xứng SO.',
        formulaLatex: 'O = AC \\cap BD,\\quad (SAC) \\cap (SBD) = SO',
        cue: {
          cameraPreset: 'textbook_34',
          showAltitude: true,
          xrayMode: true,
          angleVisual: 'none',
          sectionEnabled: false,
          unfoldProgress: 0,
          highlightVertexLabel: 'O',
        },
      },
      {
        id: 'sec-2',
        stepNumber: 2,
        titleVi: 'Cắt mặt phẳng (MNP) đi qua 3 điểm trên cạnh bên',
        explanationVi:
          'Gọi I = MP ∩ SO trong mặt phẳng (SAC). Đường thẳng NI nằm trong (SBD) sẽ cắt cạnh SD tại điểm thứ tư Q tạo thành đa giác khép kín MNPQ.',
        formulaLatex: 'I = MP \\cap SO \\Rightarrow Q = NI \\cap SD \\in (MNP)',
        cue: {
          cameraPreset: 'textbook_34',
          showAltitude: true,
          xrayMode: true,
          sectionEnabled: true,
          sectionMode: 'three_points',
          sectionAnchors: [
            { edgeIndex: 4, ratio: 0.5, label: 'M' },
            { edgeIndex: 5, ratio: 0.42, label: 'N' },
            { edgeIndex: 6, ratio: 0.62, label: 'P' },
          ],
          highlightVertexLabel: null,
        },
      },
      {
        id: 'sec-3',
        stepNumber: 3,
        titleVi: 'Nhìn từ trên xuống (Chiếu bằng) kiểm tra tính lồi thiết diện',
        explanationVi:
          'Khi chuyển góc nhìn chiếu bằng, học sinh thấy ngay 4 đỉnh M, N, P, Q nằm trên 4 tia chiếu từ O ra 4 đỉnh đáy A, B, C, D.',
        formulaLatex: '(MNP) \\cap S.ABCD = \\text{Tứ giác lồi } MNPQ',
        cue: {
          cameraPreset: 'top_plan',
          showAltitude: true,
          xrayMode: true,
          sectionEnabled: true,
          sectionMode: 'three_points',
          highlightVertexLabel: null,
        },
      },
      {
        id: 'sec-4',
        stepNumber: 4,
        titleVi: 'Trường hợp đặc biệt: Mặt cắt song song đáy & tỉ số đồng dạng',
        explanationVi:
          'Khi mặt phẳng cắt song song đáy ở độ cao k·h, thiết diện đồng dạng với hình vuông đáy theo tỉ số (1 - k) và diện tích bằng (1 - k)²·Sđáy.',
        formulaLatex: '\\frac{S_{\\text{thiết diện}}}{S_{\\text{đáy}}} = \\left(1 - k\\right)^2',
        cue: {
          cameraPreset: 'textbook_34',
          showAltitude: true,
          xrayMode: true,
          sectionEnabled: true,
          sectionMode: 'horizontal_slice',
          sectionHeightRatio: 0.48,
          highlightVertexLabel: null,
        },
      },
    ],
  },
  {
    id: 'script-cone-depth-unfold',
    grade: 'Lớp 9 – 12',
    topicTag: 'Mặt tròn xoay · Nét đứt Depth Buffer',
    titleVi: 'Hình nón tròn xoay: Đường sinh, Nét khuất & Khai triển hình quạt',
    problemStatementVi:
      'Cho hình nón có bán kính đáy R = 1.9, chiều cao h = 3.8. Phân biệt nửa đường tròn đáy nhìn thấy (nét liền) và khuất (nét đứt), sau đó khai triển mặt xung quanh thành hình quạt.',
    solidKind: 'cone',
    baseSize: 3.8,
    height: 3.8,
    steps: [
      {
        id: 'cone-1',
        stepNumber: 1,
        titleVi: 'Nhận diện trục SO, bán kính R và đường sinh l',
        explanationVi:
          'Xoay hình 360° để thấy thuật toán Depth Buffer tự động vẽ nửa cung đáy phía trước bằng nét liền và nửa cung bị thân nón che bằng nét đứt.',
        formulaLatex: 'l = \\sqrt{R^2 + h^2} = \\sqrt{1.9^2 + 3.8^2} \\approx 4.25',
        cue: {
          cameraPreset: 'textbook_34',
          showAltitude: true,
          xrayMode: true,
          autoDashedHidden: true,
          unfoldProgress: 0,
          angleVisual: 'none',
          sectionEnabled: false,
        },
      },
      {
        id: 'cone-2',
        stepNumber: 2,
        titleVi: 'Thiết diện qua trục là tam giác cân SAB',
        explanationVi:
          'Chuyển sang góc nhìn chính diện: hai đường sinh biên và đường kính đáy tạo thành tam giác cân có đường cao chính bằng chiều cao h của nón.',
        formulaLatex: 'S_{\\text{td qua trục}} = \\frac{1}{2} \\cdot 2R \\cdot h = R \\cdot h',
        cue: {
          cameraPreset: 'front_elev',
          showAltitude: true,
          xrayMode: true,
          autoDashedHidden: true,
          unfoldProgress: 0,
        },
      },
      {
        id: 'cone-3',
        stepNumber: 3,
        titleVi: 'Cắt dọc một đường sinh và trải phẳng thành hình quạt',
        explanationVi:
          'Mặt xung quanh hình nón khi trải phẳng chính là hình quạt bán kính l có độ dài cung tròn bằng đúng chu vi đáy 2πR.',
        formulaLatex: 'S_{xq} = \\frac{1}{2} \\cdot \\text{Cung} \\cdot l = \\frac{1}{2}(2\\pi R)l = \\pi R l',
        cue: {
          cameraPreset: 'top_plan',
          showAltitude: false,
          xrayMode: false,
          unfoldProgress: 0.95,
        },
      },
      {
        id: 'cone-4',
        stepNumber: 4,
        titleVi: 'Gấp lại thành hình nón & chốt công thức thể tích',
        explanationVi:
          'Thể tích hình nón luôn bằng 1/3 thể tích hình trụ có cùng đáy và chiều cao.',
        formulaLatex: 'V = \\frac{1}{3}\\pi R^2 h,\\quad S_{tp} = \\pi R l + \\pi R^2',
        cue: {
          cameraPreset: 'textbook_34',
          showAltitude: true,
          xrayMode: true,
          autoDashedHidden: true,
          unfoldProgress: 0,
        },
      },
    ],
  },
  {
    id: 'script-sphere-section',
    grade: 'Lớp 12',
    topicTag: 'Mặt cầu · Giao tuyến đường tròn',
    titleVi: 'Mặt phẳng cắt mặt cầu & Định lý Pythagoras cho bán kính r',
    problemStatementVi:
      'Cho mặt cầu tâm O bán kính R. Mặt phẳng (P) cách tâm O một khoảng d < R cắt mặt cầu theo đường tròn giao tuyến bán kính r.',
    solidKind: 'sphere',
    baseSize: 3.8,
    height: 3.8,
    steps: [
      {
        id: 'sph-1',
        stepNumber: 1,
        titleVi: 'Quan sát đường tròn lớn (xích đạo) với nét đứt tự động',
        explanationVi:
          'Bất kỳ mặt phẳng nào đi qua tâm O đều cắt mặt cầu theo đường tròn lớn có bán kính bằng R. Phần cung nằm sau mặt cầu tự động vẽ nét đứt.',
        formulaLatex: 'd(O, (P)) = 0 \\Rightarrow r = R \\text{ (Đường tròn lớn)}',
        cue: {
          cameraPreset: 'textbook_34',
          xrayMode: true,
          autoDashedHidden: true,
          sectionEnabled: false,
          showAltitude: true,
        },
      },
      {
        id: 'sph-2',
        stepNumber: 2,
        titleVi: 'Dịch chuyển mặt phẳng cắt (P) ra xa tâm O',
        explanationVi:
          'Mặt phẳng màu hổ phách cắt mặt cầu theo đường tròn nhỏ bán kính r. Khi tăng khoảng cách d từ tâm đến (P), bán kính r thu hẹp dần.',
        formulaLatex: 'r = \\sqrt{R^2 - d^2} \\quad (0 \\le d < R)',
        cue: {
          cameraPreset: 'textbook_34',
          xrayMode: true,
          autoDashedHidden: true,
          sectionEnabled: true,
          sectionHeightRatio: 0.72,
          showAltitude: true,
        },
      },
      {
        id: 'sph-3',
        stepNumber: 3,
        titleVi: 'Nhìn chính diện để thấy tam giác vuông OIM',
        explanationVi:
          'Từ góc nhìn chính diện, khoảng cách d, bán kính giao tuyến r và bán kính mặt cầu R tạo thành tam giác vuông chuẩn Pythagoras.',
        formulaLatex: 'd^2 + r^2 = R^2 \\Rightarrow S_{\\text{giao tuyến}} = \\pi(R^2 - d^2)',
        cue: {
          cameraPreset: 'front_elev',
          xrayMode: true,
          autoDashedHidden: true,
          sectionEnabled: true,
          sectionHeightRatio: 0.72,
        },
      },
    ],
  },
];

export interface DerivativeLessonStep {
  stepNumber: number;
  titleVi: string;
  explanationVi: string;
  formulaLatex: string;
  targetX0: number;
  showTangent: boolean;
  showSignBands: boolean;
  showDerivativeCurve: boolean;
}

export const DERIVATIVE_LESSON_STEPS: DerivativeLessonStep[] = [
  {
    stepNumber: 1,
    titleVi: 'Hệ số góc tiếp tuyến chính là giá trị đạo hàm f′(x₀)',
    explanationVi:
      'Tại mỗi điểm M(x₀, f(x₀)), tiếp tuyến màu đỏ đi lên khi f′(x₀) > 0 và chúc xuống khi f′(x₀) < 0. Kéo x₀ để quan sát đường gióng thẳng nối hai đồ thị.',
    formulaLatex: 'k_{\\text{tiếp tuyến}} = f\'(x_0) = 3ax_0^2 + 2bx_0 + c',
    targetX0: -1.8,
    showTangent: true,
    showSignBands: false,
    showDerivativeCurve: true,
  },
  {
    stepNumber: 2,
    titleVi: 'Tại điểm cực đại: tiếp tuyến nằm ngang & f′(x) đổi dấu + sang −',
    explanationVi:
      'Khi x₀ đi qua nghiệm thứ nhất của f′(x) = 0, tiếp tuyến song song trục Ox (k = 0). Đồ thị f′(x) cắt trục hoành từ dương sang âm.',
    formulaLatex: 'f\'(x_{\\text{CĐ}}) = 0 \\text{ và } f\'(x) \\text{ đổi dấu } (+) \\to (-)',
    targetX0: -1.0,
    showTangent: true,
    showSignBands: true,
    showDerivativeCurve: true,
  },
  {
    stepNumber: 3,
    titleVi: 'Khoảng nghịch biến: f′(x) < 0 kéo đồ thị f(x) đi xuống',
    explanationVi:
      'Toàn bộ dải màu đỏ nhạt nằm giữa hai cực trị có f′(x) < 0 (parabol đạo hàm nằm dưới trục hoành), tương ứng nhánh đồ thị f(x) đi xuống.',
    formulaLatex: 'f\'(x) < 0,\\; \\forall x \\in (x_1; x_2) \\Rightarrow f(x) \\text{ nghịch biến trên } (x_1; x_2)',
    targetX0: 0.0,
    showTangent: true,
    showSignBands: true,
    showDerivativeCurve: true,
  },
  {
    stepNumber: 4,
    titleVi: 'Điểm cực tiểu & quy tắc đọc ngược từ đồ thị f′(x)',
    explanationVi:
      'Trong đề thi THPT Quốc gia, bài toán thường chỉ cho đồ thị f′(x): chỉ cần đếm số lần f′(x) cắt ngang trục Ox (đổi dấu) là tìm ngay số cực trị của f(x)!',
    formulaLatex: 'f\'(x_{\\text{CT}}) = 0 \\text{ và } f\'(x) \\text{ đổi dấu } (-) \\to (+)',
    targetX0: 1.0,
    showTangent: true,
    showSignBands: true,
    showDerivativeCurve: true,
  },
];

export type IntegralSolidType = 'parabola_square' | 'revolution_sqrt' | 'cylinder_wedge';

export interface IntegralVolumeStep {
  stepNumber: number;
  titleVi: string;
  explanationVi: string;
  formulaLatex: string;
  sliceCount: number;
  probeT: number; // 0..1 along [a, b]
  showEnvelope: boolean;
}

export interface IntegralSolidDefinition {
  id: IntegralSolidType;
  titleVi: string;
  subtitleVi: string;
  a: number;
  b: number;
  areaFormulaLatex: string;
  volumeFormulaLatex: string;
  exactVolume: number;
  /** Cross-sectional area S(x) */
  areaAt: (x: number) => number;
  steps: IntegralVolumeStep[];
}

export const INTEGRAL_SOLID_DEFS: IntegralSolidDefinition[] = [
  {
    id: 'parabola_square',
    titleVi: 'Vật thể có thiết diện hình vuông trên mái Parabol',
    subtitleVi: 'Mặt phẳng vuông góc Ox tại x ∈ [0; 4] cắt vật thể theo hình vuông cạnh d(x) = √(4x − x²)',
    a: 0,
    b: 4,
    areaFormulaLatex: 'S(x) = [d(x)]^2 = 4x - x^2',
    volumeFormulaLatex: 'V = \\int_0^4 (4x - x^2)\\,dx = \\left[2x^2 - \\frac{x^3}{3}\\right]_0^4 = \\frac{32}{3} \\approx 10.67',
    exactVolume: 32 / 3,
    areaAt: (x: number) => Math.max(0, 4 * x - x * x),
    steps: [
      {
        stepNumber: 1,
        titleVi: 'Xác định 1 lát cắt đại diện tại hoành độ x₀',
        explanationVi:
          'Cắt vật thể bởi mặt phẳng vuông góc với trục Ox tại vị trí x₀. Thiết diện màu hổ phách thu được là một hình vuông có cạnh bằng độ cao đường parabol đáy.',
        formulaLatex: 'd(x_0) = \\sqrt{4x_0 - x_0^2} \\Rightarrow S(x_0) = 4x_0 - x_0^2',
        sliceCount: 6,
        probeT: 0.45,
        showEnvelope: true,
      },
      {
        stepNumber: 2,
        titleVi: 'Xấp xỉ thể tích bằng tổng N lát hộp mỏng Δx',
        explanationVi:
          'Chia đoạn [0; 4] thành N phần bằng nhau có bề dày Δx = 4/N. Thể tích mỗi lát mỏng là S(xᵢ)·Δx.',
        formulaLatex: 'V_N = \\sum_{i=1}^{N} S(x_i)\\,\\Delta x',
        sliceCount: 12,
        probeT: 0.5,
        showEnvelope: true,
      },
      {
        stepNumber: 3,
        titleVi: 'Tăng số lát cắt N → 36: Tổng Riemann hội tụ về tích phân',
        explanationVi:
          'Khi chia thật mịn (N = 36), bậc thang của các lát hộp biến mất và ôm khít hoàn hảo vỏ cong bên ngoài — đây chính là bản chất hình học của tích phân!',
        formulaLatex: 'V = \\lim_{N \\to \\infty} \\sum_{i=1}^{N} S(x_i)\\Delta x = \\int_0^4 S(x)\\,dx = \\frac{32}{3}',
        sliceCount: 36,
        probeT: 0.65,
        showEnvelope: true,
      },
    ],
  },
  {
    id: 'revolution_sqrt',
    titleVi: 'Khối tròn xoay sinh bởi đường cong y = √x quanh trục Ox',
    subtitleVi: 'Quay hình phẳng giới hạn bởi y = √x, y = 0, x = 0, x = 4 quanh trục Ox (Thiết diện hình tròn)',
    a: 0,
    b: 4,
    areaFormulaLatex: 'S(x) = \\pi [f(x)]^2 = \\pi (\\sqrt{x})^2 = \\pi x',
    volumeFormulaLatex: 'V = \\pi \\int_0^4 x\\,dx = \\pi \\left[\\frac{x^2}{2}\\right]_0^4 = 8\\pi \\approx 25.13',
    exactVolume: 8 * Math.PI,
    areaAt: (x: number) => Math.PI * Math.max(0, x),
    steps: [
      {
        stepNumber: 1,
        titleVi: 'Quay từng điểm trên đường y = √x quanh trục Ox tạo đĩa tròn',
        explanationVi:
          'Tại hoành độ x₀, đoạn thẳng đứng có độ dài r = √x₀ quay trọn 360° quanh trục Ox tạo thành hình tròn bán kính r, có nét khuất tự động vẽ đứt.',
        formulaLatex: 'r(x_0) = \\sqrt{x_0} \\Rightarrow S(x_0) = \\pi r^2 = \\pi x_0',
        sliceCount: 6,
        probeT: 0.6,
        showEnvelope: true,
      },
      {
        stepNumber: 2,
        titleVi: 'Ghép 14 đĩa trụ mỏng dọc từ x = 0 đến x = 4',
        explanationVi:
          'Mỗi đĩa trụ mỏng có thể tích π·[f(xᵢ)]²·Δx. Đây là lý do công thức thể tích khối tròn xoay luôn có hệ số π và bình phương hàm số!',
        formulaLatex: 'V_N = \\sum_{i=1}^{N} \\pi [f(x_i)]^2 \\Delta x',
        sliceCount: 14,
        probeT: 0.55,
        showEnvelope: true,
      },
      {
        stepNumber: 3,
        titleVi: 'Hội tụ về công thức tích phân khối tròn xoay chuẩn Lớp 12',
        explanationVi:
          'Tăng lên 36 đĩa trụ: tổng Riemann tiệm cận sát 8π ≈ 25.13 đvtt, giúp học sinh nhớ công thức từ bản chất chứ không học vẹt.',
        formulaLatex: 'V = \\pi \\int_0^4 (\\sqrt{x})^2\\,dx = 8\\pi \\approx 25.13',
        sliceCount: 36,
        probeT: 0.75,
        showEnvelope: true,
      },
    ],
  },
  {
    id: 'cylinder_wedge',
    titleVi: 'Nêm cắt hình trụ (Bài toán thực tế thi THPT Quốc gia)',
    subtitleVi: 'Đáy là nửa hình tròn bán kính R = 2, mặt cắt vuông góc đường kính là tam giác vuông cân',
    a: -2,
    b: 2,
    areaFormulaLatex: 'S(x) = \\frac{1}{2} y^2 = \\frac{1}{2}(4 - x^2)',
    volumeFormulaLatex: 'V = \\int_{-2}^{2} \\frac{1}{2}(4 - x^2)\\,dx = \\frac{16}{3} \\approx 5.33',
    exactVolume: 16 / 3,
    areaAt: (x: number) => 0.5 * Math.max(0, 4 - x * x),
    steps: [
      {
        stepNumber: 1,
        titleVi: 'Đặt hệ trục tọa độ Ox dọc theo đường kính đáy',
        explanationVi:
          'Tại vị trí x ∈ [−2; 2], dây cung vuông góc đường kính có độ dài y = √(4 − x²). Chiều cao nêm tại đó cũng bằng y nên thiết diện là tam giác vuông cân.',
        formulaLatex: 'y = \\sqrt{R^2 - x^2} = \\sqrt{4 - x^2},\\quad S(x) = \\frac{1}{2}y^2',
        sliceCount: 7,
        probeT: 0.5,
        showEnvelope: true,
      },
      {
        stepNumber: 2,
        titleVi: 'Xếp chồng 16 lát lăng trụ tam giác mỏng',
        explanationVi:
          'Quan sát lát tam giác màu hổ phách trượt từ x = −2 sang x = +2: diện tích lớn nhất ở giữa (x = 0) và thu về 0 ở hai đầu mút.',
        formulaLatex: 'V_N = \\sum_{i=1}^{N} \\frac{1}{2}(4 - x_i^2)\\,\\Delta x',
        sliceCount: 16,
        probeT: 0.35,
        showEnvelope: true,
      },
      {
        stepNumber: 3,
        titleVi: 'Tích phân trên [−2; 2] cho kết quả chính xác V = 16/3',
        explanationVi:
          'Với N = 36 lát cắt, tổng Riemann khớp gần như tuyệt đối với kết quả giải tích 16/3 ≈ 5.333.',
        formulaLatex: 'V = \\frac{1}{2}\\int_{-2}^{2} (4 - x^2)\\,dx = \\frac{16}{3} \\approx 5.33',
        sliceCount: 36,
        probeT: 0.5,
        showEnvelope: true,
      },
    ],
  },
];
