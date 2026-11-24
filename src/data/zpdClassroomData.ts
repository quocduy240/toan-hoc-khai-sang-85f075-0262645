export type ZpdZone = 'current' | 'zpd' | 'stretch';
export type StudentZpdState = 'independent' | 'in_zpd' | 'stuck';

export interface ZpdTierProblem {
  tier: ZpdZone;
  labelVi: string;
  labelEn: string;
  objectiveVi: string;
  objectiveEn: string;
  promptVi: string;
  promptEn: string;
  formulaLatex: string;
  expectedLatex: string;
  expectedCanonical: string;
  scaffoldsVi: [string, string, string];
  scaffoldsEn: [string, string, string];
  intermediateStepsVi?: string[];
}

export interface ZpdBoardConfig {
  id: string;
  boardNumber: string;
  gradeLabel: string;
  topicVi: string;
  topicEn: string;
  knowledgeNodeId: string;
  bridgeThreadId: string;
  graphKind: 'proportional' | 'linear' | 'parabola' | 'tangent';
  defaultParams: { a: number; b: number; x0: number };
  tiers: Record<ZpdZone, ZpdTierProblem>;
}

export interface ZpdClassroomStudent {
  id: string;
  name: string;
  grade: string;
  boardId: string;
  zpdState: StudentZpdState;
  activeTier: ZpdZone;
  scaffoldLevel: 0 | 1 | 2 | 3;
  lastAttempt: string;
  stuckReasonVi: string;
  stuckReasonEn: string;
  inBridgeGroup: boolean;
}

export interface CrossGradeKnowledgeBridge {
  id: string;
  titleVi: string;
  titleEn: string;
  coreInvariantLatex: string;
  summaryVi: string;
  summaryEn: string;
  connectedBoardIds: string[];
  layers: Array<{
    grade: string;
    conceptVi: string;
    conceptEn: string;
    formulaLatex: string;
    bridgeNoteVi: string;
    bridgeNoteEn: string;
  }>;
  sharedScaffoldsVi: [string, string, string];
  sharedScaffoldsEn: [string, string, string];
}

export const CROSS_GRADE_BRIDGES: CrossGradeKnowledgeBridge[] = [
  {
    id: 'bridge-rate-of-change',
    titleVi: 'Sợi dây Xuyên cấp 01: Từ Tỉ số (Lớp 6) → Hệ số góc (Lớp 8–9) → Đạo hàm (Lớp 11)',
    titleEn: 'Cross-Grade Thread 01: Ratio (Gr. 6) → Linear Slope (Gr. 8–9) → Derivative (Gr. 11)',
    coreInvariantLatex: 'k = \\frac{y}{x} \\;\\longrightarrow\\; a = \\frac{\\Delta y}{\\Delta x} \\;\\longrightarrow\\; f\'(x_0) = \\lim_{\\Delta x \\to 0} \\frac{f(x_0 + \\Delta x) - f(x_0)}{\\Delta x}',
    summaryVi:
      'Một bản chất duy nhất: "Khi x thay đổi 1 đơn vị, y thay đổi bao nhiêu?". Giáo viên chỉ cần giảng 3 phút trên đồ thị chung để học sinh Lớp 6, Lớp 8, Lớp 9 và Lớp 11 cùng thấy mạch nguồn thống nhất của Giải tích.',
    summaryEn:
      'One unified invariant: "When x changes by 1 unit, how much does y change?" In 3 minutes on one shared graph, Grades 6, 8, 9, and 11 see the unbroken spine of mathematics.',
    connectedBoardIds: ['board-1', 'board-2', 'board-3', 'board-4'],
    layers: [
      {
        grade: 'Lớp 5–6',
        conceptVi: 'Đại lượng tỉ lệ thuận & Tỉ số không đổi',
        conceptEn: 'Direct proportion & constant ratio',
        formulaLatex: 'y = k \\cdot x',
        bridgeNoteVi: 'Đường thẳng đi qua gốc tọa độ O(0,0), tăng đều theo bậc thang.',
        bridgeNoteEn: 'Line through origin O(0,0) climbing in equal steps.',
      },
      {
        grade: 'Lớp 8',
        conceptVi: 'Hàm số bậc nhất & Hệ số góc a',
        conceptEn: 'Linear function & slope a',
        formulaLatex: 'y = a x + b',
        bridgeNoteVi: 'Dịch chuyển đường tỉ lệ thuận lên/xuống b đơn vị; độ dốc chính là tỉ số a.',
        bridgeNoteEn: 'Shifts the proportional line by b; steepness equals slope a.',
      },
      {
        grade: 'Lớp 9',
        conceptVi: 'Tương giao Đường thẳng & Parabol (Vi-ét)',
        conceptEn: 'Line-Parabola intersection & Vieta',
        formulaLatex: 'a x^2 = m x + n \\iff a x^2 - m x - n = 0',
        bridgeNoteVi: 'Khi đường thẳng trượt dần cho đến khi Δ = 0, hai giao điểm chập thành 1 tiếp điểm.',
        bridgeNoteEn: 'As the secant slides until Δ = 0, two intersections merge into one tangent point.',
      },
      {
        grade: 'Lớp 11',
        conceptVi: 'Đạo hàm & Phương trình Tiếp tuyến',
        conceptEn: 'Derivative & Tangent line equation',
        formulaLatex: 'y = f\'(x_0)(x - x_0) + f(x_0)',
        bridgeNoteVi: 'Hệ số góc tại đúng điểm chạm (Δ = 0 ở Lớp 9) chính là đạo hàm f\'(x₀).',
        bridgeNoteEn: 'The slope at the single contact point (Grade 9 Δ = 0) is exactly f\'(x₀).',
      },
    ],
    sharedScaffoldsVi: [
      'Nấc 1 (Quan sát hình học): Kéo điểm A trên đồ thị và đọc tỉ số Δy / Δx giữa hai điểm bất kỳ.',
      'Nấc 2 (Liên kết đại số): So sánh tỉ số Δy/Δx khi đường thẳng cố định (Lớp 6–8) với khi đường cong uốn lượn (Lớp 9–11).',
      'Nấc 3 (Chốt bản chất): Viết phương trình đi qua điểm đã biết với hệ số góc vừa tìm được rồi kiểm chứng bằng ComputeEngine.',
    ],
    sharedScaffoldsEn: [
      'Tier 1 (Visual observation): Drag point A on the graph and measure Δy / Δx between two points.',
      'Tier 2 (Algebraic bridge): Compare constant Δy/Δx on lines (Gr. 6–8) vs local slope on curves (Gr. 9–11).',
      'Tier 3 (Formalization): Write the equation through the known point using that slope and verify.',
    ],
  },
];

export const INITIAL_ZPD_BOARDS: ZpdBoardConfig[] = [
  {
    id: 'board-1',
    boardNumber: 'Bảng 01',
    gradeLabel: 'Lớp 5–6',
    topicVi: 'Tỉ lệ thuận & Mô hình hàm y = kx',
    topicEn: 'Direct Proportion & y = kx Model',
    knowledgeNodeId: 'kn-ratio-6',
    bridgeThreadId: 'bridge-rate-of-change',
    graphKind: 'proportional',
    defaultParams: { a: 2, b: 0, x0: 2 },
    tiers: {
      current: {
        tier: 'current',
        labelVi: 'Vùng hiện tại (Củng cố)',
        labelEn: 'Current Zone (Warm-up)',
        objectiveVi: 'Xác định nhanh hệ số tỉ lệ k từ 1 cặp giá trị.',
        objectiveEn: 'Identify constant k quickly from one coordinate pair.',
        promptVi: 'Một ô tô chạy đều với vận tốc không đổi: sau 2 giờ đi được 4 đơn vị quãng đường. Viết công thức biểu diễn quãng đường y theo thời gian x.',
        promptEn: 'A vehicle travels at constant speed: in 2 hours it covers 4 distance units. Express y in terms of x.',
        formulaLatex: 'y = k \\cdot x, \\quad \\text{biết } x = 2 \\Rightarrow y = 4',
        expectedLatex: '2x',
        expectedCanonical: '2*x',
        scaffoldsVi: [
          'Tìm hệ số k = y / x bằng cách lấy 4 chia 2.',
          'Thay giá trị k vừa tìm được vào công thức y = k·x.',
          'Nhập vế phải theo biến x (ví dụ dạng 2x).',
        ],
        scaffoldsEn: [
          'Find ratio k = y / x by dividing 4 by 2.',
          'Substitute k back into y = k·x.',
          'Enter the right-hand expression in x (e.g. 2x).',
        ],
      },
      zpd: {
        tier: 'zpd',
        labelVi: 'Vùng phát triển gần (ZPD)',
        labelEn: 'Zone of Proximal Development',
        objectiveVi: 'Chuyển từ bảng giá trị tỉ lệ thuận sang mô hình biểu thức tổng quát và dự báo.',
        objectiveEn: 'Transition from proportional tables to general algebraic prediction.',
        promptVi: 'Biết đại lượng y tỉ lệ thuận với x theo hệ số k = 2, và sau đó cộng thêm phụ phí cố định 0 (nhưng khi x tăng thêm 3 đơn vị, hỏi y tăng thêm bao nhiêu?). Nhập biểu thức tính y theo x khi biết điểm (3, 6).',
        promptEn: 'Given y is proportional to x passing through (3, 6), write the formula for y in terms of x.',
        formulaLatex: 'y = k x \\text{ đi qua } A(3; 6) \\Rightarrow y = \\;?',
        expectedLatex: '2x',
        expectedCanonical: '2*x',
        scaffoldsVi: [
          'Nấc 1: Trên đồ thị Mafs, quan sát hoành độ x = 3 tương ứng tung độ y = 6.',
          'Nấc 2: Vì đường thẳng qua gốc O(0;0), mỗi khi x tăng 1 đơn vị thì y tăng 6/3 = 2 đơn vị.',
          'Nấc 3: Vậy công thức liên hệ là y = 2x. Hãy nhập 2x vào ô kiểm chứng.',
        ],
        scaffoldsEn: [
          'Tier 1: On the Mafs graph, observe x = 3 corresponds to y = 6.',
          'Tier 2: Since the line passes through O(0,0), each +1 in x adds 6/3 = 2 to y.',
          'Tier 3: Therefore y = 2x. Enter 2x to verify.',
        ],
      },
      stretch: {
        tier: 'stretch',
        labelVi: 'Ngoài khả năng (Chia bước đệm)',
        labelEn: 'Beyond Zone (Decomposed Steps)',
        objectiveVi: 'Mở rộng sang tỉ lệ có mốc khởi điểm khác 0 (bước đệm lên Lớp 8).',
        objectiveEn: 'Bridge to non-zero intercept (preparation for Grade 8 linear functions).',
        promptVi: 'Một bể nước có sẵn 1 m³ nước, mỗi giờ vòi chảy thêm 2 m³. Viết biểu thức lượng nước y sau x giờ.',
        promptEn: 'A tank starts with 1 m³ of water and fills at 2 m³/hour. Express volume y after x hours.',
        formulaLatex: 'y = y_0 + k x \\quad (y_0 = 1,\\; k = 2)',
        expectedLatex: '2x + 1',
        expectedCanonical: '2*x + 1',
        scaffoldsVi: [
          'Bước đệm 1: Sau x giờ, lượng nước chảy thêm là 2x.',
          'Bước đệm 2: Cộng thêm lượng nước có sẵn ban đầu là 1 m³.',
          'Bước đệm 3: Ghép hai phần thành biểu thức 2x + 1.',
        ],
        scaffoldsEn: [
          'Bridge Step 1: After x hours, added water is 2x.',
          'Bridge Step 2: Add the initial 1 m³ already in the tank.',
          'Bridge Step 3: Combine into 2x + 1.',
        ],
        intermediateStepsVi: [
          'Tách thành phần cố định (tại x = 0 thì y = 1)',
          'Tách thành phần tăng đều theo thời gian (+2 mỗi giờ)',
          'Tổng hợp: y = 2x + 1',
        ],
      },
    },
  },
  {
    id: 'board-2',
    boardNumber: 'Bảng 02',
    gradeLabel: 'Lớp 8',
    topicVi: 'Hàm số bậc nhất & Hệ số góc y = ax + b',
    topicEn: 'Linear Functions & Slope y = ax + b',
    knowledgeNodeId: 'kn-linear-8',
    bridgeThreadId: 'bridge-rate-of-change',
    graphKind: 'linear',
    defaultParams: { a: 2, b: -1, x0: 1 },
    tiers: {
      current: {
        tier: 'current',
        labelVi: 'Vùng hiện tại (Củng cố)',
        labelEn: 'Current Zone (Warm-up)',
        objectiveVi: 'Tìm giao điểm trục tung và giá trị hàm số tại x = 2.',
        objectiveEn: 'Evaluate linear function and y-intercept.',
        promptVi: 'Cho hàm số y = 2x - 1. Tính tung độ y khi x = 3.',
        promptEn: 'Given y = 2x - 1, compute y when x = 3.',
        formulaLatex: 'y = 2x - 1, \\quad x = 3 \\Rightarrow y = \\;?',
        expectedLatex: '5',
        expectedCanonical: '5',
        scaffoldsVi: [
          'Thay trực tiếp x = 3 vào biểu thức 2x - 1.',
          'Tính 2 · 3 = 6, rồi trừ 1.',
          'Kết quả là 5.',
        ],
        scaffoldsEn: [
          'Substitute x = 3 into 2x - 1.',
          'Compute 2 · 3 = 6, then subtract 1.',
          'The result is 5.',
        ],
      },
      zpd: {
        tier: 'zpd',
        labelVi: 'Vùng phát triển gần (ZPD)',
        labelEn: 'Zone of Proximal Development',
        objectiveVi: 'Lập phương trình đường thẳng đi qua 2 điểm A(1; 1) và B(3; 5) bằng tỉ số biến thiên Δy/Δx.',
        objectiveEn: 'Derive the line through A(1, 1) and B(3, 5) via Δy/Δx.',
        promptVi: 'Lập biểu thức vế phải của đường thẳng d: y = ax + b đi qua hai điểm A(1; 1) và B(3; 5).',
        promptEn: 'Find the right-hand expression for line d: y = ax + b passing through A(1, 1) and B(3, 5).',
        formulaLatex: 'A(1; 1),\\; B(3; 5) \\in (d): y = ax + b',
        expectedLatex: '2x - 1',
        expectedCanonical: '2*x - 1',
        scaffoldsVi: [
          'Nấc 1 (Tư duy tỉ số từ Lớp 6): Tính hệ số góc a = (y_B - y_A)/(x_B - x_A) = (5 - 1)/(3 - 1).',
          'Nấc 2 (Khóa tung độ gốc): Thay a = 2 và điểm A(1; 1) vào 1 = 2·1 + b để giải b.',
          'Nấc 3 (Hoàn thiện): Có a = 2 và b = -1 → nhập biểu thức 2x - 1.',
        ],
        scaffoldsEn: [
          'Tier 1 (Ratio link): Compute slope a = (5 - 1)/(3 - 1).',
          'Tier 2 (Find intercept): Plug a = 2 and A(1, 1) into 1 = 2·1 + b to solve b.',
          'Tier 3 (Finish): With a = 2, b = -1 → enter 2x - 1.',
        ],
      },
      stretch: {
        tier: 'stretch',
        labelVi: 'Ngoài khả năng (Chia bước đệm)',
        labelEn: 'Beyond Zone (Decomposed Steps)',
        objectiveVi: 'Tìm đường thẳng song song với d: y = 2x - 1 và đi qua M(0; 3).',
        objectiveEn: 'Find parallel line to y = 2x - 1 passing through M(0, 3).',
        promptVi: 'Viết biểu thức đường thẳng d\' song song với y = 2x - 1 và đi qua M(0; 3).',
        promptEn: 'Write the expression for d\' parallel to y = 2x - 1 through M(0, 3).',
        formulaLatex: 'd\' \\parallel (y = 2x - 1),\\; M(0; 3) \\in d\'',
        expectedLatex: '2x + 3',
        expectedCanonical: '2*x + 3',
        scaffoldsVi: [
          'Bước đệm 1: Hai đường thẳng song song có cùng hệ số góc a = 2.',
          'Bước đệm 2: Đi qua M(0; 3) cho ngay tung độ gốc b = 3.',
          'Bước đệm 3: Ghép thành 2x + 3.',
        ],
        scaffoldsEn: [
          'Bridge Step 1: Parallel lines share slope a = 2.',
          'Bridge Step 2: Passing through M(0, 3) gives b = 3.',
          'Bridge Step 3: Write 2x + 3.',
        ],
        intermediateStepsVi: [
          'Điều kiện song song: a\' = a = 2 và b\' ≠ -1',
          'Thay tọa độ M(0; 3) tìm b\' = 3',
          'Kết luận biểu thức: 2x + 3',
        ],
      },
    },
  },
  {
    id: 'board-3',
    boardNumber: 'Bảng 03',
    gradeLabel: 'Lớp 9',
    topicVi: 'Tương giao Parabol y = x² & Đường thẳng (Vi-ét)',
    topicEn: 'Parabola y = x² & Line Intersection (Vieta)',
    knowledgeNodeId: 'kn-parabola-9',
    bridgeThreadId: 'bridge-rate-of-change',
    graphKind: 'parabola',
    defaultParams: { a: 1, b: 2, x0: 1 },
    tiers: {
      current: {
        tier: 'current',
        labelVi: 'Vùng hiện tại (Củng cố)',
        labelEn: 'Current Zone (Warm-up)',
        objectiveVi: 'Lập phương trình hoành độ giao điểm giữa (P) và (d).',
        objectiveEn: 'Form the intersection quadratic equation.',
        promptVi: 'Cho (P): y = x² và (d): y = 2x + 3. Tính tổng hai hoành độ giao điểm x₁ + x₂ theo định lý Vi-ét.',
        promptEn: 'For (P): y = x² and (d): y = 2x + 3, find x₁ + x₂ using Vieta’s theorem.',
        formulaLatex: 'x^2 - 2x - 3 = 0 \\Rightarrow x_1 + x_2 = \\;?',
        expectedLatex: '2',
        expectedCanonical: '2',
        scaffoldsVi: [
          'Chuyển vế phương trình hoành độ: x² - 2x - 3 = 0 (a = 1, b = -2, c = -3).',
          'Áp dụng định lý Vi-ét: x₁ + x₂ = -b/a.',
          'Thay vào: -(-2)/1 = 2.',
        ],
        scaffoldsEn: [
          'Rewrite as x² - 2x - 3 = 0 (a = 1, b = -2, c = -3).',
          'Apply Vieta: x₁ + x₂ = -b/a.',
          'Evaluate -(-2)/1 = 2.',
        ],
      },
      zpd: {
        tier: 'zpd',
        labelVi: 'Vùng phát triển gần (ZPD)',
        labelEn: 'Zone of Proximal Development',
        objectiveVi: 'Tìm tham số m để đường thẳng y = 2x + m tiếp xúc với Parabol (P): y = x² (cầu nối sang Đạo hàm Lớp 11).',
        objectiveEn: 'Find parameter m so y = 2x + m is tangent to y = x² (bridge to Grade 11 derivative).',
        promptVi: 'Tìm giá trị m để đường thẳng (d): y = 2x + m tiếp xúc với Parabol (P): y = x².',
        promptEn: 'Find m such that line (d): y = 2x + m is tangent to parabola (P): y = x².',
        formulaLatex: 'x^2 = 2x + m \\;\\text{ có nghiệm kép } \\iff \\Delta\' = 0',
        expectedLatex: '-1',
        expectedCanonical: '-1',
        scaffoldsVi: [
          'Nấc 1: Lập phương trình hoành độ giao điểm: x² - 2x - m = 0.',
          'Nấc 2: Điều kiện tiếp xúc là có nghiệm kép ⇔ Δ\' = (-1)² - 1·(-m) = 1 + m = 0.',
          'Nấc 3: Giải 1 + m = 0 ⇒ m = -1. Quan sát trên đồ thị Mafs: đường thẳng vừa chạm đúng 1 điểm (1; 1)!',
        ],
        scaffoldsEn: [
          'Tier 1: Set intersection equation x² - 2x - m = 0.',
          'Tier 2: Tangency requires a double root ⇔ Δ\' = 1 + m = 0.',
          'Tier 3: Solve m = -1 and observe single contact at (1, 1) on the Mafs plot.',
        ],
      },
      stretch: {
        tier: 'stretch',
        labelVi: 'Ngoài khả năng (Chia bước đệm)',
        labelEn: 'Beyond Zone (Decomposed Steps)',
        objectiveVi: 'Biểu diễn x₁² + x₂² theo tổng S và tích P (phân rã hằng đẳng thức).',
        objectiveEn: 'Express x₁² + x₂² using symmetric sums S and P.',
        promptVi: 'Với x² - 2x - 3 = 0 (có S = 2, P = -3), tính giá trị biểu thức A = x₁² + x₂².',
        promptEn: 'For x² - 2x - 3 = 0 (S = 2, P = -3), evaluate A = x₁² + x₂².',
        formulaLatex: 'A = x_1^2 + x_2^2 = (x_1 + x_2)^2 - 2 x_1 x_2',
        expectedLatex: '10',
        expectedCanonical: '10',
        scaffoldsVi: [
          'Bước đệm 1: Xác định S = x₁ + x₂ = 2 và P = x₁·x₂ = -3.',
          'Bước đệm 2: Biến đổi A = S² - 2P = 2² - 2·(-3).',
          'Bước đệm 3: Tính 4 + 6 = 10.',
        ],
        scaffoldsEn: [
          'Bridge Step 1: Identify S = 2 and P = -3.',
          'Bridge Step 2: Transform A = S² - 2P = 2² - 2(-3).',
          'Bridge Step 3: Evaluate 4 + 6 = 10.',
        ],
        intermediateStepsVi: [
          'Kiểm tra Δ > 0 để chắc chắn có 2 nghiệm thực',
          'Viết S = -b/a = 2 và P = c/a = -3',
          'Thay vào S² - 2P = 4 - (-6) = 10',
        ],
      },
    },
  },
  {
    id: 'board-4',
    boardNumber: 'Bảng 04',
    gradeLabel: 'Lớp 11',
    topicVi: 'Đạo hàm & Phương trình Tiếp tuyến đồ thị',
    topicEn: 'Derivatives & Tangent Line Equations',
    knowledgeNodeId: 'kn-derivative-11',
    bridgeThreadId: 'bridge-rate-of-change',
    graphKind: 'tangent',
    defaultParams: { a: 1, b: 0, x0: 1 },
    tiers: {
      current: {
        tier: 'current',
        labelVi: 'Vùng hiện tại (Củng cố)',
        labelEn: 'Current Zone (Warm-up)',
        objectiveVi: 'Tính nhanh đạo hàm hàm đa thức bậc hai.',
        objectiveEn: 'Compute derivative of quadratic polynomial.',
        promptVi: 'Cho hàm số f(x) = x². Tính đạo hàm f\'(x) tại điểm x₀ = 1.',
        promptEn: 'Given f(x) = x², find the derivative f\'(1).',
        formulaLatex: 'f(x) = x^2 \\Rightarrow f\'(1) = \\;?',
        expectedLatex: '2',
        expectedCanonical: '2',
        scaffoldsVi: [
          'Áp dụng công thức (xⁿ)\' = n·xⁿ⁻¹ cho n = 2 ⇒ f\'(x) = 2x.',
          'Thay x₀ = 1 vào f\'(x) = 2x.',
          'Ta được hệ số góc tiếp tuyến f\'(1) = 2.',
        ],
        scaffoldsEn: [
          'Use power rule (xⁿ)\' = n·xⁿ⁻¹ ⇒ f\'(x) = 2x.',
          'Substitute x₀ = 1 into 2x.',
          'Slope f\'(1) = 2.',
        ],
      },
      zpd: {
        tier: 'zpd',
        labelVi: 'Vùng phát triển gần (ZPD)',
        labelEn: 'Zone of Proximal Development',
        objectiveVi: 'Viết phương trình tiếp tuyến của (C): y = x² tại điểm M(1; 1) — thấy rõ trùng khớp 100% với Δ = 0 của Lớp 9!',
        objectiveEn: 'Write the tangent equation to y = x² at M(1, 1) — directly matching Grade 9 Δ = 0.',
        promptVi: 'Viết vế phải phương trình tiếp tuyến của đồ thị y = x² tại điểm M(1; 1).',
        promptEn: 'Write the right-hand side of the tangent line to y = x² at M(1, 1).',
        formulaLatex: 'y = f\'(1)(x - 1) + f(1), \\quad f(x) = x^2',
        expectedLatex: '2x - 1',
        expectedCanonical: '2*x - 1',
        scaffoldsVi: [
          'Nấc 1: Tính đạo hàm f\'(x) = 2x ⇒ hệ số góc k = f\'(1) = 2.',
          'Nấc 2: Thay vào công thức tiếp tuyến y = 2(x - 1) + 1.',
          'Nấc 3: Rút gọn vế phải thành 2x - 1 (trùng khớp tuyệt đối với Bảng 02 & Bảng 03!).',
        ],
        scaffoldsEn: [
          'Tier 1: Compute f\'(x) = 2x ⇒ slope k = f\'(1) = 2.',
          'Tier 2: Substitute into y = 2(x - 1) + 1.',
          'Tier 3: Simplify to 2x - 1 (identical to Board 02 & Board 03!).',
        ],
      },
      stretch: {
        tier: 'stretch',
        labelVi: 'Ngoài khả năng (Chia bước đệm)',
        labelEn: 'Beyond Zone (Decomposed Steps)',
        objectiveVi: 'Tìm phương trình tiếp tuyến của y = x² biết tiếp tuyến có hệ số góc k = 4.',
        objectiveEn: 'Find tangent to y = x² given slope k = 4.',
        promptVi: 'Viết biểu thức tiếp tuyến của (C): y = x² biết tiếp tuyến song song với đường thẳng y = 4x - 5.',
        promptEn: 'Find the tangent expression to y = x² parallel to y = 4x - 5.',
        formulaLatex: 'f\'(x_0) = 4 \\Rightarrow x_0 = 2,\\; y_0 = 4 \\Rightarrow y = \\;?',
        expectedLatex: '4x - 4',
        expectedCanonical: '4*x - 4',
        scaffoldsVi: [
          'Bước đệm 1: Song song với y = 4x - 5 ⇒ f\'(x₀) = 4 ⇒ 2x₀ = 4 ⇒ x₀ = 2.',
          'Bước đệm 2: Tính tung độ tiếp điểm y₀ = f(2) = 2² = 4.',
          'Bước đệm 3: Rút gọn y = 4(x - 2) + 4 = 4x - 4.',
        ],
        scaffoldsEn: [
          'Bridge Step 1: Parallel to y = 4x - 5 ⇒ f\'(x₀) = 4 ⇒ x₀ = 2.',
          'Bridge Step 2: Evaluate y₀ = f(2) = 4.',
          'Bridge Step 3: Simplify y = 4(x - 2) + 4 = 4x - 4.',
        ],
        intermediateStepsVi: [
          'Xác định hệ số góc k = 4 từ giả thiết song song',
          'Giải phương trình f\'(x₀) = 4 tìm tiếp điểm (2; 4)',
          'Viết & rút gọn: y = 4x - 4',
        ],
      },
    },
  },
];

export const INITIAL_ZPD_STUDENTS: ZpdClassroomStudent[] = [
  {
    id: 'stu-1',
    name: 'Nguyễn Minh Anh',
    grade: 'Lớp 6',
    boardId: 'board-1',
    zpdState: 'stuck',
    activeTier: 'zpd',
    scaffoldLevel: 1,
    lastAttempt: '3x',
    stuckReasonVi: 'Nhầm lấy hoành độ x = 3 làm hệ số k thay vì chia y/x = 6/3.',
    stuckReasonEn: 'Used x = 3 as k instead of dividing y/x = 6/3.',
    inBridgeGroup: false,
  },
  {
    id: 'stu-2',
    name: 'Trần Gia Huy',
    grade: 'Lớp 6',
    boardId: 'board-1',
    zpdState: 'independent',
    activeTier: 'current',
    scaffoldLevel: 0,
    lastAttempt: '2x',
    stuckReasonVi: 'Hoàn thành độc lập, sẵn sàng chuyển lên tầng ZPD.',
    stuckReasonEn: 'Completed independently, ready for ZPD tier.',
    inBridgeGroup: false,
  },
  {
    id: 'stu-3',
    name: 'Lê Hoàng Gia Bảo',
    grade: 'Lớp 8',
    boardId: 'board-2',
    zpdState: 'stuck',
    activeTier: 'zpd',
    scaffoldLevel: 1,
    lastAttempt: '2x + 1',
    stuckReasonVi: 'Tính đúng hệ số góc a = 2 nhưng chuyển vế tìm b bị sai dấu (+1 thay vì -1).',
    stuckReasonEn: 'Found slope a = 2 correctly but flipped sign when solving for b.',
    inBridgeGroup: false,
  },
  {
    id: 'stu-4',
    name: 'Phạm Khánh Linh',
    grade: 'Lớp 8',
    boardId: 'board-2',
    zpdState: 'in_zpd',
    activeTier: 'zpd',
    scaffoldLevel: 2,
    lastAttempt: '2x - 1',
    stuckReasonVi: 'Đang kiểm chứng lại bằng đồ thị Mafs sau gợi ý Nấc 2.',
    stuckReasonEn: 'Verifying visually on Mafs after Tier 2 scaffold.',
    inBridgeGroup: false,
  },
  {
    id: 'stu-5',
    name: 'Vũ Thảo Vy',
    grade: 'Lớp 9',
    boardId: 'board-3',
    zpdState: 'stuck',
    activeTier: 'zpd',
    scaffoldLevel: 1,
    lastAttempt: '1',
    stuckReasonVi: 'Chưa thấy vì sao tiếp xúc lại tương đương Δ\' = 0 và nhầm dấu c = -m.',
    stuckReasonEn: 'Unsure why tangency equals Δ\' = 0 and misread c = -m.',
    inBridgeGroup: false,
  },
  {
    id: 'stu-6',
    name: 'Đỗ Minh Khôi',
    grade: 'Lớp 9',
    boardId: 'board-3',
    zpdState: 'independent',
    activeTier: 'stretch',
    scaffoldLevel: 0,
    lastAttempt: '10',
    stuckReasonVi: 'Đã vững Vi-ét, đang làm tầng mở rộng chia bước.',
    stuckReasonEn: 'Solid on Vieta, tackling decomposed stretch tier.',
    inBridgeGroup: false,
  },
  {
    id: 'stu-7',
    name: 'Ngô Nhật Minh',
    grade: 'Lớp 11',
    boardId: 'board-4',
    zpdState: 'in_zpd',
    activeTier: 'zpd',
    scaffoldLevel: 1,
    lastAttempt: '2(x - 1) + 1',
    stuckReasonVi: 'Hiểu công thức tiếp tuyến nhưng chưa rút gọn và chưa liên hệ về hệ số góc Lớp 8–9.',
    stuckReasonEn: 'Wrote unsimplified tangent; connecting back to Gr. 8–9 slope.',
    inBridgeGroup: false,
  },
  {
    id: 'stu-8',
    name: 'Bùi Hải Đăng',
    grade: 'Lớp 11',
    boardId: 'board-4',
    zpdState: 'stuck',
    activeTier: 'stretch',
    scaffoldLevel: 2,
    lastAttempt: '4x - 2',
    stuckReasonVi: 'Tìm đúng x₀ = 2 nhưng thay nhầm y₀ = 2 thay vì 2² = 4.',
    stuckReasonEn: 'Found x₀ = 2 but plugged y₀ = 2 instead of 2² = 4.',
    inBridgeGroup: false,
  },
];
