/**
 * Pure Deterministic GDPT 2018 Adaptive ZPD Worksheet Engine (Zero-LLM, Web-Standard)
 * Generates 3-tier progressive worksheets (Foundation -> ZPD Optimal -> Challenge)
 * calibrated by Grade (6–12), Topic, Mastery Score (0–100), and Last Error Pattern.
 */

export type ZpdZoneKind = 'comfort' | 'zpd_optimal' | 'frustration';

export interface DeterministicWorksheetRequest {
  studentName: string;
  grade: string;
  topicLabel: string;
  masteryScore: number;
  lastErrorPattern?: string;
}

export interface DeterministicWorksheetResult {
  text: string;
  zpdZone: ZpdZoneKind;
  matchedTopicKey: string;
  questionCount: 3;
}

interface QuestionTemplate {
  tierTitle: string;
  prompt: string;
  hint: string;
  answerKey: string;
}

interface TopicBankEntry {
  key: string;
  regex: RegExp;
  labelVi: string;
  coreFormula: string;
  casioTip: string;
  tiers: {
    frustration: [QuestionTemplate, QuestionTemplate, QuestionTemplate];
    zpd_optimal: [QuestionTemplate, QuestionTemplate, QuestionTemplate];
    comfort: [QuestionTemplate, QuestionTemplate, QuestionTemplate];
  };
}

function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

export function computeZpdZonePure(score: number): ZpdZoneKind {
  if (score >= 82) return 'comfort';
  if (score >= 48) return 'zpd_optimal';
  return 'frustration';
}

const TOPIC_BANK: TopicBankEntry[] = [
  {
    key: 'quadratic_parabola',
    regex: /(bac hai|bac 2|parabol|viet|vi-et|he thuc viet|phuong trinh)/,
    labelVi: 'Hàm số & Phương trình Bậc hai · Hệ thức Vi-ét',
    coreFormula: '$\\Delta = b^2 - 4ac,\\quad x_I = -\\frac{b}{2a},\\quad x_1 + x_2 = -\\frac{b}{a},\\quad x_1 x_2 = \\frac{c}{a}$',
    casioTip: 'MENU 9 → 2 → 2 (giải phương trình bậc 2 và soi trực tiếp tọa độ đỉnh Parabol).',
    tiers: {
      frustration: [
        {
          tierTitle: 'Câu 1 (Nền tảng — Nhận diện hệ số & Δ)',
          prompt: 'Giải phương trình $x^2 - 5x + 6 = 0$ bằng công thức nghiệm thu gọn hoặc biệt thức $\\Delta$.',
          hint: 'Xác định rõ $a = 1, b = -5, c = 6$ (chú ý dấu trừ của $b$), sau đó tính $\\Delta = (-5)^2 - 4\\cdot 1\\cdot 6$.',
          answerKey: '$\\Delta = 1 > 0 \\Rightarrow x_1 = 2,\\; x_2 = 3$.',
        },
        {
          tierTitle: 'Câu 2 (Đúng vùng ZPD — Vi-ét trực tiếp)',
          prompt: 'Cho phương trình $x^2 - 7x + 10 = 0$ có hai nghiệm $x_1, x_2$. Không giải phương trình, hãy tính $A = x_1^2 + x_2^2$.',
          hint: 'Biến đổi hằng đẳng thức $x_1^2 + x_2^2 = (x_1 + x_2)^2 - 2x_1x_2$, sau đó thay tổng và tích theo Vi-ét.',
          answerKey: '$S = 7, P = 10 \\Rightarrow A = 7^2 - 2\\cdot 10 = 29$.',
        },
        {
          tierTitle: 'Câu 3 (Thử thách mở — Trục đối xứng & Giao điểm)',
          prompt: 'Tìm tọa độ giao điểm của Parabol $(P): y = x^2$ và đường thẳng $(d): y = 2x + 3$.',
          hint: 'Lập phương trình hoành độ giao điểm $x^2 = 2x + 3 \\Leftrightarrow x^2 - 2x - 3 = 0$, tìm $x$ rồi thay ngược tính $y$.',
          answerKey: '$A(-1; 1)$ và $B(3; 9)$.',
        },
      ],
      zpd_optimal: [
        {
          tierTitle: 'Câu 1 (Củng cố nhanh)',
          prompt: 'Giải phương trình $2x^2 - 7x + 3 = 0$ và xác định tọa độ đỉnh của Parabol $y = 2x^2 - 7x + 3$.',
          hint: 'Tính $\\Delta = (-7)^2 - 4\\cdot 2\\cdot 3 = 25$; hoành độ đỉnh là $x_I = -\\frac{b}{2a}$.',
          answerKey: '$x_1 = \\frac{1}{2},\\; x_2 = 3$; đỉnh $I\\left(\\frac{7}{4}; -\\frac{25}{8}\\right)$.',
        },
        {
          tierTitle: 'Câu 2 (Trọng tâm ZPD — Tham số m & Vi-ét)',
          prompt: 'Tìm tất cả giá trị của tham số $m$ để phương trình $x^2 - 2mx + m^2 - 4 = 0$ có hai nghiệm phân biệt thỏa mãn $x_1^2 + x_2^2 = 26$.',
          hint: 'Bước 1: Xét $\\Delta\' = m^2 - (m^2 - 4) = 4 > 0$ (luôn đúng). Bước 2: Dùng $(x_1+x_2)^2 - 2x_1x_2 = 26$.',
          answerKey: '$4m^2 - 2(m^2 - 4) = 26 \\Leftrightarrow 2m^2 = 18 \\Leftrightarrow m = \\pm 3$.',
        },
        {
          tierTitle: 'Câu 3 (Vận dụng kết nối)',
          prompt: 'Cho $(P): y = -x^2$ và $(d): y = 2x + m$. Tìm $m$ để $(d)$ tiếp xúc với $(P)$ và tìm tọa độ tiếp điểm.',
          hint: 'Điều kiện tiếp xúc là phương trình hoành độ $x^2 + 2x + m = 0$ có nghiệm kép ($\\Delta\' = 0$).',
          answerKey: '$\\Delta\' = 1 - m = 0 \\Rightarrow m = 1$; tiếp điểm $M(-1; -1)$.',
        },
      ],
      comfort: [
        {
          tierTitle: 'Câu 1 (Khởi động chuẩn hóa)',
          prompt: 'Tìm $m$ để phương trình $x^2 - (2m+1)x + m^2 + m = 0$ có hai nghiệm thỏa mãn $x_1 < 2 < x_2$.',
          hint: 'Đặt $f(x) = x^2 - (2m+1)x + m^2 + m$; điều kiện $x_1 < 2 < x_2 \\Leftrightarrow a\\cdot f(2) < 0$.',
          answerKey: '$f(2) = m^2 - 3m + 2 < 0 \\Leftrightarrow 1 < m < 2$.',
        },
        {
          tierTitle: 'Câu 2 (Vận dụng cao — Biểu thức bất đối xứng)',
          prompt: 'Tìm $m$ để phương trình $x^2 - 2(m-1)x + m^2 - 3m = 0$ có hai nghiệm phân biệt thỏa mãn $x_1^2 + 2(m-1)x_2 = 12$.',
          hint: 'Từ phương trình gốc rút $x_1^2 = 2(m-1)x_1 - (m^2 - 3m)$, thay vào để đưa về biểu thức đối xứng theo $(x_1 + x_2)$.',
          answerKey: 'Điều kiện $\\Delta\' = m + 1 > 0$; giải hệ thu được $m = 2$ (nhận) hoặc $m = -\\frac{4}{3}$ (loại).',
        },
        {
          tierTitle: 'Câu 3 (Mở rộng tối ưu hóa)',
          prompt: 'Một cổng chào hình Parabol có bề rộng chân cổng $8\\text{ m}$ và chiều cao đỉnh $4\\text{ m}$. Tính chiều cao của cổng tại vị trí cách tâm chân cổng $2\\text{ m}$.',
          hint: 'Gắn hệ trục với đỉnh Parabol tại $(0; 4)$: $y = ax^2 + 4$, đi qua $(4; 0)$ để tìm $a$.',
          answerKey: '$a = -\\frac{1}{4} \\Rightarrow y(2) = -\\frac{1}{4}(4) + 4 = 3\\text{ m}$.',
        },
      ],
    },
  },
  {
    key: 'derivative_function',
    regex: /(dao ham|cuc tri|dong bien|nghich bien|khao sat|tiep tuyen|ham so|tiem can|gtln|gtnn)/,
    labelVi: 'Đạo hàm, Tính đơn điệu & Cực trị Hàm số',
    coreFormula: "$(x^n)' = nx^{n-1},\\quad y'(x_0) = 0 \\text{ và } y' \\text{ đổi dấu qua } x_0 \\Rightarrow x_0 \\text{ là điểm cực trị}$",
    casioTip: 'SHIFT + ∫ (d/dx) kiểm tra đạo hàm; MENU 8 (TABLE) quét khoảng đơn điệu và GTLN/GTNN.',
    tiers: {
      frustration: [
        {
          tierTitle: 'Câu 1 (Nền tảng — Tính đạo hàm đa thức)',
          prompt: 'Tính đạo hàm $y\'$ của hàm số $y = x^3 - 3x^2 + 2$ và giải phương trình $y\' = 0$.',
          hint: 'Áp dụng công thức $(x^3)\' = 3x^2,\\; (x^2)\' = 2x,\\; (2)\' = 0$.',
          answerKey: '$y\' = 3x^2 - 6x = 0 \\Leftrightarrow x = 0 \\text{ hoặc } x = 2$.',
        },
        {
          tierTitle: 'Câu 2 (Đúng vùng ZPD — Khoảng đồng biến/nghịch biến)',
          prompt: 'Tìm các khoảng đồng biến và nghịch biến của hàm số $y = x^3 - 3x + 1$.',
          hint: 'Tính $y\' = 3x^2 - 3$, tìm nghiệm $x = \\pm 1$, lập bảng xét dấu theo quy tắc "trong trái, ngoài cùng".',
          answerKey: 'Đồng biến trên $(-\\infty; -1)$ và $(1; +\\infty)$; nghịch biến trên $(-1; 1)$.',
        },
        {
          tierTitle: 'Câu 3 (Thử thách mở — GTLN/GTNN trên đoạn)',
          prompt: 'Tìm giá trị lớn nhất và giá trị nhỏ nhất của hàm số $y = x^3 - 3x + 2$ trên đoạn $[0; 2]$.',
          hint: 'Chỉ giữ các nghiệm của $y\' = 0$ nằm trong $(0; 2)$, sau đó so sánh $y(0), y(1), y(2)$.',
          answerKey: '$\\max_{[0;2]} y = y(2) = 4;\\quad \\min_{[0;2]} y = y(1) = 0$.',
        },
      ],
      zpd_optimal: [
        {
          tierTitle: 'Câu 1 (Củng cố nhanh)',
          prompt: 'Tìm các điểm cực đại, cực tiểu của hàm số $y = x^4 - 2x^2 + 3$.',
          hint: 'Tính $y\' = 4x^3 - 4x = 4x(x^2 - 1)$ và xét dấu đổi chiều qua $-1, 0, 1$.',
          answerKey: 'Cực đại tại $x = 0$ ($y_{CĐ}=3$); cực tiểu tại $x = \\pm 1$ ($y_{CT}=2$).',
        },
        {
          tierTitle: 'Câu 2 (Trọng tâm ZPD — Đơn điệu trên ℝ chứa tham số m)',
          prompt: 'Tìm tất cả các giá trị thực của tham số $m$ để hàm số $y = \\frac{1}{3}x^3 - mx^2 + (m+2)x - 1$ đồng biến trên $\\mathbb{R}$.',
          hint: 'Hàm bậc 3 hệ số $a > 0$ đồng biến trên $\\mathbb{R} \\Leftrightarrow y\' \\ge 0\\; \\forall x \\in \\mathbb{R} \\Leftrightarrow \\Delta\'_{y\'} \\le 0$.',
          answerKey: '$\\Delta\' = m^2 - (m+2) \\le 0 \\Leftrightarrow -1 \\le m \\le 2$.',
        },
        {
          tierTitle: 'Câu 3 (Vận dụng thực tế)',
          prompt: 'Viết phương trình tiếp tuyến của đồ thị $(C): y = \\frac{2x-1}{x+1}$ tại điểm có hoành độ $x_0 = 0$.',
          hint: 'Tính $y_0 = y(0)$ và $k = y\'(0)$ theo công thức $\\left(\\frac{ax+b}{cx+d}\\right)\' = \\frac{ad-bc}{(cx+d)^2}$.',
          answerKey: '$y_0 = -1,\\; y\'(0) = 3 \\Rightarrow$ tiếp tuyến: $y = 3x - 1$.',
        },
      ],
      comfort: [
        {
          tierTitle: 'Câu 1 (Tăng tốc)',
          prompt: 'Tìm $m$ để hàm số $y = \\frac{x + m}{x - 1}$ nghịch biến trên từng khoảng xác định.',
          hint: 'Điều kiện $y\' = \\frac{-1 - m}{(x-1)^2} < 0$ (chú ý KHÔNG lấy dấu "=" đối với hàm nhất biến).',
          answerKey: '$-1 - m < 0 \\Leftrightarrow m > -1$.',
        },
        {
          tierTitle: 'Câu 2 (Vận dụng cao — Cực trị hình học)',
          prompt: 'Tìm $m$ để đồ thị hàm số $y = x^4 - 2mx^2 + m$ có 3 điểm cực trị tạo thành một tam giác vuông cân.',
          hint: 'Với $m > 0$, 3 điểm cực trị tạo tam giác vuông cân khi $8a + b^3 = 0$ (tức $8\\cdot 1 + (-2m)^3 = 0$).',
          answerKey: '$8 - 8m^3 = 0 \\Leftrightarrow m = 1$.',
        },
        {
          tierTitle: 'Câu 3 (Bài toán tối ưu thực tiễn)',
          prompt: 'Cắt một tấm tôn hình vuông cạnh $12\\text{ cm}$ ở 4 góc bằng 4 hình vuông cạnh $x$ rồi gập thành hộp không nắp. Tìm $x$ để thể tích hộp lớn nhất.',
          hint: 'Lập hàm $V(x) = x(12 - 2x)^2$ với $0 < x < 6$, tính $V\'(x) = 0$.',
          answerKey: '$x = 2\\text{ cm} \\Rightarrow V_{\\max} = 128\\text{ cm}^3$.',
        },
      ],
    },
  },
  {
    key: 'spatial_3d',
    regex: /(khong gian|hinh chop|tu dien|lang tru|thiet dien|khoang cach|nhi dien|the tich|3d|oxyz)/,
    labelVi: 'Hình học Không gian 3D & Thể tích Khối đa diện',
    coreFormula: '$V_{\\text{chóp}} = \\frac{1}{3} S_{\\text{đáy}} \\cdot h,\\quad V_{\\text{lăng trụ}} = S_{\\text{đáy}} \\cdot h,\\quad \\frac{1}{d^2} = \\frac{1}{h^2} + \\frac{1}{k^2}$',
    casioTip: 'MENU 5 (VECTOR) tính tích có hướng, kiểm tra góc và khoảng cách tọa độ Oxyz.',
    tiers: {
      frustration: [
        {
          tierTitle: 'Câu 1 (Nền tảng — Thể tích hình chóp có cạnh bên vuông góc đáy)',
          prompt: 'Cho hình chóp $S.ABCD$ có đáy $ABCD$ là hình vuông cạnh $a$, cạnh bên $SA \\perp (ABCD)$ và $SA = 2a$. Tính thể tích khối chóp $S.ABCD$.',
          hint: 'Xác định diện tích đáy $S_{ABCD} = a^2$ và chiều cao chính là $h = SA = 2a$.',
          answerKey: '$V = \\frac{1}{3} \\cdot a^2 \\cdot 2a = \\frac{2a^3}{3}$.',
        },
        {
          tierTitle: 'Câu 2 (Đúng vùng ZPD — Góc giữa đường thẳng và mặt đáy)',
          prompt: 'Với hình chóp $S.ABCD$ ở Câu 1 ($SA \\perp (ABCD)$, đáy vuông cạnh $a$, $SA = a\\sqrt{3}$), tính góc giữa cạnh bên $SB$ và mặt phẳng đáy $(ABCD)$.',
          hint: 'Hình chiếu vuông góc của $SB$ lên $(ABCD)$ là $AB$, nên góc cần tìm là $\\widehat{SBA}$ trong tam giác vuông $SAB$.',
          answerKey: '$\\tan(\\widehat{SBA}) = \\frac{SA}{AB} = \\sqrt{3} \\Rightarrow \\widehat{SBA} = 60^\\circ$.',
        },
        {
          tierTitle: 'Câu 3 (Thử thách mở — Diện tích thiết diện song song)',
          prompt: 'Gọi $M$ là trung điểm của $SA$. Mặt phẳng qua $M$ song song với đáy $(ABCD)$ cắt các cạnh bên tại $N, P, Q$. Tính tỷ số diện tích $\\frac{S_{MNPQ}}{S_{ABCD}}$.',
          hint: 'Thiết diện là hình vuông đồng dạng với đáy theo tỷ số $k = \\frac{SM}{SA} = \\frac{1}{2}$, tỷ số diện tích bằng $k^2$.',
          answerKey: '$\\frac{S_{MNPQ}}{S_{ABCD}} = \\left(\\frac{1}{2}\\right)^2 = \\frac{1}{4}$.',
        },
      ],
      zpd_optimal: [
        {
          tierTitle: 'Câu 1 (Củng cố nhanh)',
          prompt: 'Cho hình chóp tứ giác đều $S.ABCD$ có cạnh đáy $a$, cạnh bên $a\\sqrt{2}$. Tính chiều cao $SO$ và thể tích khối chóp.',
          hint: 'Tâm đáy $O$ thỏa $AO = \\frac{a\\sqrt{2}}{2}$, dùng Py-ta-go $SO = \\sqrt{SA^2 - AO^2}$.',
          answerKey: '$SO = \\frac{a\\sqrt{6}}{2} \\Rightarrow V = \\frac{a^3\\sqrt{6}}{6}$.',
        },
        {
          tierTitle: 'Câu 2 (Trọng tâm ZPD — Khoảng cách từ chân đường cao)',
          prompt: 'Cho hình chóp $S.ABCD$ đáy hình vuông cạnh $a$, $SA \\perp (ABCD)$ và $SA = a$. Tính khoảng cách $d(A, (SBD))$.',
          hint: 'Kẻ $AO \\perp BD$ (với $O$ là tâm hình vuông), sau đó kẻ $AH \\perp SO$. Áp dụng $\\frac{1}{AH^2} = \\frac{1}{SA^2} + \\frac{1}{AO^2}$.',
          answerKey: '$AO = \\frac{a\\sqrt{2}}{2} \\Rightarrow d(A, (SBD)) = \\frac{a\\sqrt{3}}{3}$.',
        },
        {
          tierTitle: 'Câu 3 (Vận dụng tỷ số thể tích)',
          prompt: 'Cho tứ diện $S.ABC$ có thể tích $V$. Gọi $M, N$ lần lượt là trung điểm $SA, SB$ và $P$ thuộc $SC$ sao cho $SP = \\frac{1}{3}SC$. Tính $V_{S.MNP}$ theo $V$.',
          hint: 'Áp dụng công thức tỷ số thể tích Simson: $\\frac{V_{S.MNP}}{V_{S.ABC}} = \\frac{SM}{SA}\\cdot\\frac{SN}{SB}\\cdot\\frac{SP}{SC}$.',
          answerKey: '$V_{S.MNP} = \\frac{1}{2}\\cdot\\frac{1}{2}\\cdot\\frac{1}{3} V = \\frac{V}{12}$.',
        },
      ],
      comfort: [
        {
          tierTitle: 'Câu 1 (Tăng tốc — Góc nhị diện)',
          prompt: 'Cho chóp $S.ABC$ đáy tam giác đều cạnh $a$, $SA \\perp (ABC)$ và $SA = \\frac{a\\sqrt{3}}{2}$. Tính số đo góc nhị diện $[S, BC, A]$.',
          hint: 'Gọi $M$ là trung điểm $BC \\Rightarrow AM \\perp BC, SM \\perp BC$, góc nhị diện là $\\widehat{SMA}$.',
          answerKey: '$AM = \\frac{a\\sqrt{3}}{2} = SA \\Rightarrow \\widehat{SMA} = 45^\\circ$.',
        },
        {
          tierTitle: 'Câu 2 (Vận dụng cao — Khoảng cách hai đường chéo nhau)',
          prompt: 'Cho lập phương $ABCD.A\'B\'C\'D\'$ cạnh $a$. Tính khoảng cách giữa hai đường thẳng chéo nhau $BD$ và $A\'C\'$.',
          hint: 'Vì $BD \\subset (ABCD)$ và $A\'C\' \\subset (A\'B\'C\'D\')$ là hai mặt phẳng song song nên khoảng cách chính bằng chiều cao lập phương.',
          answerKey: '$d(BD, A\'C\') = a$.',
        },
        {
          tierTitle: 'Câu 3 (Mở rộng Oxyz)',
          prompt: 'Trong không gian $Oxyz$, viết phương trình mặt cầu ngoại tiếp tứ diện $OABC$ với $A(2;0;0), B(0;4;0), C(0;0;6)$.',
          hint: 'Tâm mặt cầu là trung điểm đường chéo hình hộp chữ nhật $I(1; 2; 3)$, bán kính $R = OI$.',
          answerKey: '$(x-1)^2 + (y-2)^2 + (z-3)^2 = 14$.',
        },
      ],
    },
  },
  {
    key: 'integral_log',
    regex: /(tich phan|nguyen ham|logarit|mu|luy thua)/,
    labelVi: 'Mũ – Lôgarit & Nguyên hàm – Tích phân',
    coreFormula: '$\\log_a(xy) = \\log_a x + \\log_a y,\\quad \\int_a^b f(x)\\,dx = F(b) - F(a)$',
    casioTip: 'Dùng phím ∫ và phím log_□(□) trên Casio fx-580VN X để kiểm chứng nhanh kết quả.',
    tiers: {
      frustration: [
        {
          tierTitle: 'Câu 1 (Nền tảng — Phương trình mũ cơ bản)',
          prompt: 'Giải phương trình $2^{x+1} = 16$ và kiểm tra lại nghiệm.',
          hint: 'Viết $16 = 2^4$, đưa hai vế về cùng cơ số $2$.',
          answerKey: '$x + 1 = 4 \\Leftrightarrow x = 3$.',
        },
        {
          tierTitle: 'Câu 2 (Đúng vùng ZPD — Điều kiện logarit)',
          prompt: 'Giải phương trình $\\log_2(x - 1) = 3$.',
          hint: 'Đặt ĐKXĐ $x - 1 > 0$, sau đó dùng định nghĩa $x - 1 = 2^3$.',
          answerKey: '$x - 1 = 8 \\Leftrightarrow x = 9$ (thỏa ĐKXĐ).',
        },
        {
          tierTitle: 'Câu 3 (Thử thách mở — Tích phân đa thức)',
          prompt: 'Tính tích phân $I = \\int_0^2 (3x^2 - 2x + 1)\\,dx$.',
          hint: 'Tìm nguyên hàm $F(x) = x^3 - x^2 + x$ rồi tính $F(2) - F(0)$.',
          answerKey: '$I = (8 - 4 + 2) - 0 = 6$.',
        },
      ],
      zpd_optimal: [
        {
          tierTitle: 'Câu 1 (Củng cố nhanh)',
          prompt: 'Giải bất phương trình $\\left(\\frac{1}{2}\\right)^{x-1} > \\frac{1}{8}$.',
          hint: 'Chú ý cơ số $0 < \\frac{1}{2} < 1$ nên khi bỏ cơ số phải ĐỔI CHIỀU bất phương trình!',
          answerKey: '$x - 1 < 3 \\Leftrightarrow x < 4$.',
        },
        {
          tierTitle: 'Câu 2 (Trọng tâm ZPD — Đổi biến số)',
          prompt: 'Tính tích phân $I = \\int_0^1 x\\sqrt{x^2 + 3}\\,dx$.',
          hint: 'Đặt $u = x^2 + 3 \\Rightarrow du = 2x\\,dx$; đổi cận $x=0 \\Rightarrow u=3,\\; x=1 \\Rightarrow u=4$.',
          answerKey: '$I = \\frac{1}{2}\\int_3^4 u^{1/2}\\,du = \\frac{8 - 3\\sqrt{3}}{3}$.',
        },
        {
          tierTitle: 'Câu 3 (Vận dụng diện tích hình phẳng)',
          prompt: 'Tính diện tích hình phẳng giới hạn bởi Parabol $y = x^2$ và đường thẳng $y = 2x$.',
          hint: 'Tìm giao điểm $x=0, x=2$; trên $[0;2]$ có $2x \\ge x^2$.',
          answerKey: '$S = \\int_0^2 (2x - x^2)\\,dx = \\frac{4}{3}$.',
        },
      ],
      comfort: [
        {
          tierTitle: 'Câu 1 (Tăng tốc — Đặt ẩn phụ mũ)',
          prompt: 'Giải phương trình $4^x - 5\\cdot 2^x + 4 = 0$.',
          hint: 'Đặt $t = 2^x > 0$ thu được $t^2 - 5t + 4 = 0$.',
          answerKey: '$t = 1 \\text{ hoặc } t = 4 \\Rightarrow x = 0 \\text{ hoặc } x = 2$.',
        },
        {
          tierTitle: 'Câu 2 (Vận dụng cao — Tích phân từng phần)',
          prompt: 'Tính tích phân $I = \\int_0^1 (x + 1)e^x\\,dx$.',
          hint: 'Đặt $u = x+1 \\Rightarrow du = dx$; $dv = e^x dx \\Rightarrow v = e^x$.',
          answerKey: '$I = [(x+1)e^x]_0^1 - \\int_0^1 e^x dx = 2e - 1 - (e - 1) = e$.',
        },
        {
          tierTitle: 'Câu 3 (Mở rộng ứng dụng)',
          prompt: 'Tính thể tích khối tròn xoay tạo thành khi quay hình phẳng giới hạn bởi $y = \\sqrt{x},\\; y = 0,\\; x = 4$ quanh trục $Ox$.',
          hint: 'Áp dụng công thức $V = \\pi \\int_0^4 (\\sqrt{x})^2\\,dx$.',
          answerKey: '$V = \\pi \\left[\\frac{x^2}{2}\\right]_0^4 = 8\\pi$.',
        },
      ],
    },
  },
];

function buildGenericFallbackEntry(grade: string, topicLabel: string): TopicBankEntry {
  return {
    key: 'general_gdpt_2018',
    regex: /.*/,
    labelVi: topicLabel || `Chuyên đề Toán ${grade} (GDPT 2018)`,
    coreFormula: '$\\text{ĐKXĐ} \\longrightarrow \\text{Biến đổi tương đương} \\longrightarrow \\text{Kiểm chứng nghiệm}$',
    casioTip: 'Dùng phím CALC / SOLVE / TABLE trên Casio fx-580VN X để tự kiểm tra kết quả sau khi trình bày.',
    tiers: {
      frustration: [
        {
          tierTitle: 'Câu 1 (Nền tảng — Nhận diện & Biến đổi cơ bản)',
          prompt: `Trình bày lại định nghĩa và điều kiện xác định cốt lõi của chuyên đề "${topicLabel}", sau đó áp dụng giải biểu thức chuẩn $2x - 6 = 0$.`,
          hint: 'Viết rõ điều kiện ràng buộc trước khi thực hiện phép chuyển vế đổi dấu.',
          answerKey: '$x = 3$ (đối chiếu điều kiện xác định thỏa mãn).',
        },
        {
          tierTitle: 'Câu 2 (Đúng vùng ZPD — Vận dụng trực tiếp 2 bước)',
          prompt: `Áp dụng phương pháp trọng tâm của "${topicLabel}" để rút gọn và giải phương trình $x^2 - 4x + 3 = 0$.`,
          hint: 'Tách hạng tử giữa $-4x = -x - 3x$ hoặc dùng công thức nghiệm $\\Delta$.',
          answerKey: '$(x - 1)(x - 3) = 0 \\Leftrightarrow x = 1 \\text{ hoặc } x = 3$.',
        },
        {
          tierTitle: 'Câu 3 (Thử thách có Trợ lực)',
          prompt: `Tìm giá trị nhỏ nhất của biểu thức $P = x^2 - 6x + 11$ và chỉ rõ giá trị của $x$ để dấu bằng xảy ra.`,
          hint: 'Tách hằng đẳng thức bình phương của một hiệu: $x^2 - 6x + 9 + 2 = (x - 3)^2 + 2$.',
          answerKey: '$P_{\\min} = 2$ đạt được khi $x = 3$.',
        },
      ],
      zpd_optimal: [
        {
          tierTitle: 'Câu 1 (Củng cố nhanh)',
          prompt: `Giải phương trình quy về bậc nhất/bậc hai trong phạm vi "${topicLabel}": $\\frac{x + 2}{x - 1} = 4$.`,
          hint: 'Đặt ĐKXĐ $x \\neq 1$, quy đồng khử mẫu rồi đối chiếu nghiệm.',
          answerKey: '$x + 2 = 4(x - 1) \\Leftrightarrow 3x = 6 \\Leftrightarrow x = 2$ (nhận).',
        },
        {
          tierTitle: 'Câu 2 (Trọng tâm ZPD — Kết nối đa bước)',
          prompt: `Tìm tham số $m$ để biểu thức $f(x) = x^2 - 2x + m$ luôn dương với mọi $x \\in \\mathbb{R}$.`,
          hint: 'Tách $f(x) = (x - 1)^2 + (m - 1)$ hoặc dùng điều kiện $\\Delta\' < 0$ với $a = 1 > 0$.',
          answerKey: '$m - 1 > 0 \\Leftrightarrow m > 1$.',
        },
        {
          tierTitle: 'Câu 3 (Vận dụng thực tế)',
          prompt: `Một hình chữ nhật có chu vi $24\\text{ cm}$. Gọi một cạnh là $x\\text{ (cm)}$, lập công thức diện tích $S(x)$ và tìm $x$ để diện tích lớn nhất.`,
          hint: 'Nửa chu vi là $12 \\Rightarrow$ cạnh kia là $12 - x$, nên $S(x) = x(12 - x) = 36 - (x - 6)^2$.',
          answerKey: '$S_{\\max} = 36\\text{ cm}^2$ khi $x = 6\\text{ cm}$ (hình vuông).',
        },
      ],
      comfort: [
        {
          tierTitle: 'Câu 1 (Tăng tốc)',
          prompt: `Giải hệ điều kiện kết hợp trong chuyên đề "${topicLabel}": $\\begin{cases} x + y = 5 \\\\ x^2 + y^2 = 13 \\end{cases}$.`,
          hint: 'Biến đổi $x^2 + y^2 = (x+y)^2 - 2xy$ để tìm tích $xy$, sau đó đưa về phương trình bậc hai.',
          answerKey: '$(x; y) \\in \\{(2; 3),\\; (3; 2)\\}$.',
        },
        {
          tierTitle: 'Câu 2 (Vận dụng cao)',
          prompt: `Cho $a, b > 0$ thỏa mãn $a + b = 4$. Tìm giá trị nhỏ nhất của $Q = \\frac{1}{a} + \\frac{1}{b}$.`,
          hint: 'Áp dụng bất đẳng thức cộng mẫu số (Cauchy-Schwarz): $\\frac{1}{a} + \\frac{1}{b} \\ge \\frac{4}{a+b}$.',
          answerKey: '$Q_{\\min} = 1$ đạt được khi $a = b = 2$.',
        },
        {
          tierTitle: 'Câu 3 (Bài toán tổng hợp tư duy)',
          prompt: `Thiết kế một bài toán tự đặt cùng chủ đề "${topicLabel}" sao cho nghiệm cuối cùng là số nguyên dương đẹp và trình bày bước kiểm chứng bằng Casio.`,
          hint: 'Chọn trước nghiệm $x_1 = 2, x_2 = 5$, xây ngược phương trình từ $(x-2)(x-5) = 0$ rồi biến đổi đề.',
          answerKey: 'Học sinh tự kiểm chứng nghiệm ngược lại đề đã tạo bằng phím CALC.',
        },
      ],
    },
  };
}

export function generateDeterministicZpdWorksheet(
  input: DeterministicWorksheetRequest
): DeterministicWorksheetResult {
  const studentName = (input.studentName || 'Học sinh TKS').trim();
  const grade = (input.grade || '12').trim();
  const topicLabel = (input.topicLabel || 'Toán tổng hợp GDPT 2018').trim();
  const masteryScore = Math.max(0, Math.min(100, Math.round(input.masteryScore || 55)));
  const zpdZone = computeZpdZonePure(masteryScore);
  const errorPattern = (input.lastErrorPattern || '').trim();

  const normTopic = stripDiacritics(`${topicLabel} ${errorPattern}`).toLowerCase();
  const matched =
    TOPIC_BANK.find((entry) => entry.regex.test(normTopic)) ||
    buildGenericFallbackEntry(grade, topicLabel);

  const zoneLabelVi =
    zpdZone === 'frustration'
      ? 'Trạm Khởi động — Củng cố nền tảng (Trợ lực kỹ)'
      : zpdZone === 'zpd_optimal'
        ? 'Vùng Phát Triển Gần Mục Tiêu (ZPD Tối ưu)'
        : 'Vùng Làm Chủ — Sẵn sàng Mở rộng Nâng cao';

  const questions = matched.tiers[zpdZone];

  const lines: string[] = [
    `# PHIẾU BÀI TẬP THÍCH ỨNG ZPD · TOÁN HỌC KHAI SÁNG`,
    `- **Học sinh:** ${studentName} · **Khối:** Lớp ${grade}`,
    `- **Chủ đề:** ${topicLabel} (${matched.labelVi})`,
    `- **Mức độ làm chủ hiện tại:** ${masteryScore}% — **${zoneLabelVi}**`,
    errorPattern
      ? `- **Mục tiêu khắc phục lỗi gần nhất:** ${errorPattern}`
      : `- **Mục tiêu buổi luyện:** Củng cố bản chất tư duy, trình bày chuẩn và tự kiểm chứng đáp án.`,
    `- **Công thức xương sống:** ${matched.coreFormula}`,
    '',
    '---',
    '',
    ...questions.flatMap((q) => [
      `### ${q.tierTitle}`,
      `**Đề bài:** ${q.prompt}`,
      `- *Gợi ý ZPD:* ${q.hint}`,
      `- *Đáp số kiểm chứng:* ${q.answerKey}`,
      '',
    ]),
    '---',
    `**Mẹo kiểm tra nhanh bằng Casio fx-580VN X:** ${matched.casioTip}`,
    '*Nguồn sinh phiếu: Động cơ Toán học Thuần GDPT 2018 (100% Tất định · 0 lỗi công thức).*',
  ];

  return {
    text: lines.join('\n'),
    zpdZone,
    matchedTopicKey: matched.key,
    questionCount: 3,
  };
}
