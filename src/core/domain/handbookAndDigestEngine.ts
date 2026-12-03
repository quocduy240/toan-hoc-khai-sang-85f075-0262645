/**
 * Pure Deterministic Handbook 3-Tier ZPD Explainer + Short Clip 9:16 Builder + Zalo Parent Digest Engine
 * Zero-LLM, Pure Web-Standard TypeScript (works identically in Cloudflare Workers & Express).
 */

/* -------------------------------------------------------------------------- */
/* 1. Handbook 3-Tier ZPD Term Explainer (Offline Dictionary + Fuzzy Match)   */
/* -------------------------------------------------------------------------- */

export interface DeterministicHandbookRequest {
  phrase: string;
  chapterTitle?: string;
  surface?: 'frontend' | 'backend';
  userRole?: string;
  extraQuestion?: string;
}

export interface DeterministicHandbookResult {
  phrase: string;
  chapterTitle: string;
  level1Simple: string;
  level2ZpdDeep: string;
  level3MasteryTips: string;
  practicalExample: string;
  relatedConcepts: string[];
  modelUsed: string;
}

interface GlossaryEntry {
  keywords: string[];
  level1Simple: string;
  level2ZpdDeep: string;
  level3MasteryTips: string;
  practicalExample: string;
  relatedConcepts: string[];
}

function stripDiacritics(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D');
}

const HANDBOOK_GLOSSARY: GlossaryEntry[] = [
  {
    keywords: ['zpd', 'vung phat trien gan', 'vygotsky', 'tro luc', 'ha tro luc', 'scaffolding'],
    level1Simple:
      'Vùng Phát Triển Gần (ZPD) là khoảng cách giữa những gì học sinh tự làm được và những gì em làm được khi có Thầy gợi mở đúng lúc.',
    level2ZpdDeep:
      'Toán Học Khai Sáng thiết kế hệ thống 3 nấc Trợ lực — Hạ trợ lực (Nhận diện dữ kiện → Chiến lược & đường phụ → Tự chốt và kiểm chứng) giúp học sinh không bị quá dễ (chán) và không quá khó (nản).',
    level3MasteryTips:
      'Chỉ mở Trợ lực 2 sau khi học sinh đã tự viết được bước đầu tiên; khi học sinh đạt ≥ 82% mức làm chủ và vượt qua Bài tương tự TL0, hệ thống tự động hạ trợ lực để chuyển sang Vùng Tự chủ Xanh.',
    practicalExample:
      'Trong Lớp 4 Bảng ZPD, em học sinh Lớp 9 khựng ở bước tách bình phương đỉnh Parabol sẽ chỉ nhận 1 gợi ý trục đối xứng x = -b/(2a) thay vì lời giải sẵn.',
    relatedConcepts: ['Trợ lực — Hạ trợ lực 3 nấc', 'Bản đồ làm chủ ZPD', 'Bài tương tự TL0', 'Lớp học 4 Bảng'],
  },
  {
    keywords: ['dao ham', 'cuc tri', 'dong bien', 'nghich bien', 'khao sat ham so'],
    level1Simple:
      'Đạo hàm đo tốc độ thay đổi tức thời của hàm số — giống như đồng hồ tốc độ trên xe cho biết đồ thị đang đi lên hay đi xuống tại từng điểm.',
    level2ZpdDeep:
      'Dấu của y\' quyết định hoàn toàn chiều biến thiên (y\' > 0 là đồng biến, y\' < 0 là nghịch biến), còn điểm y\' đổi dấu chính là đỉnh cực đại hoặc đáy cực tiểu.',
    level3MasteryTips:
      'Luôn phân biệt hai lỗi kinh điển: hàm bậc 3 cần Δ\' ≤ 0 (có dấu bằng) để đơn điệu trên ℝ, nhưng hàm phân thức bậc nhất/bậc nhất tuyệt đối KHÔNG lấy dấu bằng ở tử số đạo hàm.',
    practicalExample:
      'Thầy chiếu đồng thời bảng biến thiên và đường tiếp tuyến trượt trên đồ thị để học sinh nhìn tận mắt hệ số góc đổi dấu từ dương sang âm tại điểm cực đại.',
    relatedConcepts: ['Bảng biến thiên', 'Tiếp tuyến đồ thị', 'GTLN & GTNN', 'Kiểm chứng Casio d/dx'],
  },
  {
    keywords: ['parabol', 'phuong trinh bac hai', 'bac 2', 'viet', 'vi-et', 'biet thuc', 'delta'],
    level1Simple:
      'Parabol là đồ thị hình chữ U (hoặc chữ U úp ngược) của hàm số bậc hai y = ax² + bx + c, luôn đối xứng hoàn hảo qua trục x = -b/(2a).',
    level2ZpdDeep:
      'Biệt thức Δ = b² - 4ac cho biết Parabol cắt trục hoành tại 2 điểm, tiếp xúc tại 1 điểm hay nằm hẳn về một phía; còn hệ thức Vi-ét kết nối trực tiếp hai nghiệm mà không cần giải căn thức.',
    level3MasteryTips:
      'Khi giải bài toán tham số m có Vi-ét, luôn viết điều kiện Δ ≥ 0 (hoặc Δ > 0) ngay dòng đầu tiên trước khi biến đổi biểu thức đối xứng.',
    practicalExample:
      'Học sinh Lớp 9 thử kéo thanh trượt a, b, c trên đồ thị tương tác và đối chiếu tọa độ đỉnh bằng chế độ MENU 9 → 2 → 2 trên Casio fx-580VN X.',
    relatedConcepts: ['Hệ thức Vi-ét', 'Trục đối xứng', 'Casio fx-580VN X', 'Tương giao đồ thị'],
  },
  {
    keywords: ['thiet dien', 'hinh chop', 'tu dien', 'lang tru', 'hinh hoc 3d', 'nhi dien', 'khong gian'],
    level1Simple:
      'Thiết diện là phần mặt cắt phẳng thu được khi dùng một mặt phẳng cắt xuyên qua khối hình 3D (như lát cắt dao đi qua khối rubik hoặc kim tự tháp).',
    level2ZpdDeep:
      'Để dựng đúng thiết diện và góc nhị diện trong 3D, cốt lõi là tìm giao tuyến trên các mặt chứa sẵn hai điểm chung hoặc mở rộng đường thẳng đồng phẳng trong mặt đáy.',
    level3MasteryTips:
      'Xoay góc nhìn 3/4 sách giáo khoa kết hợp chế độ X-Ray nét đứt giúp phát hiện ngay chân đường cao và cặp đường thẳng đồng phẳng cắt nhau.',
    practicalExample:
      'Trong Không gian Hình học 3D Studio, Thầy kéo tỷ lệ mặt cắt k = 1/2 để chiếu hình nét liền/nét đứt sang Bảng trắng 2D cho học sinh chép chuẩn.',
    relatedConcepts: ['Chân đường cao', 'Góc nhị diện', 'Tỷ số thể tích Simson', 'Hệ trục Oxyz'],
  },
  {
    keywords: ['casio', 'fx-580', 'may tinh', 'deg', 'rad', 'calc', 'table'],
    level1Simple:
      'Máy tính cầm tay chuẩn Bộ GD&ĐT (như Casio fx-580VN X) là công cụ kiểm chứng đáp số nhanh giúp học sinh phát hiện lỗi sai dấu trong 5 giây.',
    level2ZpdDeep:
      'Trong phương pháp Toán Học Khai Sáng, máy tính KHÔNG thay thế tư duy tự luận mà đóng vai trò "vòng kiểm chứng cuối" (phím CALC thử nghiệm, TABLE dò cực trị, VECTOR kiểm tra 3D).',
    level3MasteryTips:
      'Trước khi bấm lượng giác hoặc tích phân lượng giác, luôn nhìn biểu tượng chữ D (DEG) hay R (RAD) ở góc trên màn hình — sai chế độ góc là nguyên nhân mất điểm phổ biến nhất.',
    practicalExample:
      'Học sinh giải xong phương trình bậc hai trên bảng tự luận, sau đó bấm MENU 9 → 2 → 2 để tự xác nhận 100% trước khi nộp bài.',
    relatedConcepts: ['Chế độ DEG/RAD', 'Phím CALC kiểm nghiệm', 'Khóa phòng thi chuẩn Bộ GD&ĐT'],
  },
  {
    keywords: ['cloudflare', 'd1', 'r2', 'kv', 'durable object', 'worker', 'sfu', 'whip', 'simulcast', 'stream', 'turn'],
    level1Simple:
      'Hạ tầng Cloudflare Edge (Workers, D1, R2, Durable Objects, Realtime SFU & Stream) giúp toankhaisang.app chạy nhanh tức thì ở mọi nơi với chi phí băng thông tối ưu.',
    level2ZpdDeep:
      'Durable Objects đồng bộ nét vẽ Bảng trắng 4 khối theo thời gian thực; Realtime SFU & TURN truyền âm thanh/video mượt cho lớp học; Stream WHIP phát đồng thời lên YouTube, Facebook và tự lưu VOD vào R2 (0đ băng thông tải lại).',
    level3MasteryTips:
      'Mọi khóa bí mật (API Token, HMAC Secret, GEMINI_API_KEY) chỉ lưu trong Cloudflare Secrets phía máy chủ; giao diện Backend chỉ quản lý cấu hình định tuyến và công tắc chế độ.',
    practicalExample:
      'Thầy bật Live WHIP ngay trong Lớp ZPD 4 Bảng để phát song song lên YouTube/Facebook, trong khi học sinh xem lại bản ghi VOD qua Cloudflare R2 không tốn phí egress.',
    relatedConcepts: ['Cloudflare Realtime SFU', 'Stream Simulcast', 'Durable Objects ZPD', 'Cloudflare R2 Zero-Egress'],
  },
  {
    keywords: ['code thuan', 'deterministic', 'chinh sach ai', 'ai policy', 'rbac', 'audit', 'kiem toan', 'backend'],
    level1Simple:
      'Kiến trúc 100% Code Thuần (Deterministic-First) nghĩa là mọi công cụ học thuật cốt lõi chạy bằng thuật toán toán học và quy tắc chuẩn xác ngay trên máy chủ mà không phụ thuộc LLM.',
    level2ZpdDeep:
      'Tách biệt Clean Architecture giữa Tầng Lõi Thuần và Cổng Chính Sách AI giúp hệ thống phản hồi dưới 5ms, không tốn token, không ảo giác công thức và vẫn cho phép Thầy bật AI tăng cường cho từng module khi cần.',
    level3MasteryTips:
      'Mọi thao tác bật/tắt công tắc AI hoặc phân quyền RBAC trong #backend đều yêu cầu quyền Admin/SuperAdmin xác thực phía máy chủ và được ghi vết đầy đủ trong Nhật ký Kiểm toán.',
    practicalExample:
      'Trong giờ thi cao điểm, Thầy gạt chế độ tổng sang "100% Code Thuần" bằng một chạm để đảm bảo 100% học sinh nhận phản hồi tức thì, 0 lỗi quá tải API.',
    relatedConcepts: ['Clean Architecture', 'Quản trị AI theo Module', 'Phân quyền RBAC 5 cấp', 'Nhật ký kiểm toán'],
  },
];

export function explainHandbookTermDeterministic(
  req: DeterministicHandbookRequest
): DeterministicHandbookResult {
  const phrase = req.phrase.trim();
  const chapterTitle = (req.chapterTitle || 'Cẩm nang Toán Học Khai Sáng').trim();
  const surface = req.surface === 'backend' ? 'backend' : 'frontend';
  const normQuery = stripDiacritics(`${phrase} ${req.extraQuestion || ''}`).toLowerCase();
  const queryTokens = normQuery.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);

  let bestEntry: GlossaryEntry | null = null;
  let bestScore = 0;

  for (const entry of HANDBOOK_GLOSSARY) {
    let score = 0;
    for (const kw of entry.keywords) {
      if (normQuery.includes(kw)) {
        score += kw.length >= 6 ? 6 : 4;
      } else {
        for (const tok of queryTokens) {
          if (kw.includes(tok) || tok.includes(kw)) {
            score += 1.5;
          }
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestEntry = entry;
    }
  }

  if (bestEntry && bestScore >= 3) {
    const extraNote = req.extraQuestion
      ? ` (Liên hệ câu hỏi thêm: "${req.extraQuestion.slice(0, 120)}" — hãy đối chiếu ngay với nấc 2 và ví dụ thực tế bên dưới.)`
      : '';
    return {
      phrase,
      chapterTitle,
      level1Simple: `${bestEntry.level1Simple}${extraNote}`,
      level2ZpdDeep: bestEntry.level2ZpdDeep,
      level3MasteryTips: bestEntry.level3MasteryTips,
      practicalExample: bestEntry.practicalExample,
      relatedConcepts: bestEntry.relatedConcepts,
      modelUsed: 'deterministic-handbook-v1',
    };
  }

  // Structured domain-contextual deterministic synthesis for any custom phrase
  const contextLabel =
    surface === 'backend'
      ? 'phân hệ Quản trị & Vận hành Backend (#backend)'
      : 'không gian Học tập & Giảng dạy trực quan';

  return {
    phrase,
    chapterTitle,
    level1Simple: `"${phrase}" là một khái niệm/thao tác trọng tâm thuộc chương "${chapterTitle}" trong ${contextLabel} của Toán Học Khai Sáng, giúp chuẩn hóa bước hiểu nền trước khi thực hành.`,
    level2ZpdDeep: `Theo phương pháp Vùng Phát Triển Gần (ZPD), khi làm việc với "${phrase}", cần liên kết trực tiếp giữa định nghĩa lõi, điều kiện áp dụng và mục tiêu đầu ra để tránh học vẹt hoặc thao tác sai quy trình.`,
    level3MasteryTips:
      surface === 'backend'
        ? `Kiểm tra phân quyền vai trò (${req.userRole || 'Quản trị'}), rà soát dữ liệu đầu vào trước khi lưu và đối chiếu lại trong Nhật ký Kiểm toán để bảo đảm an toàn hệ thống.`
        : `Tự thử giải thích lại "${phrase}" bằng một ví dụ số cụ thể, kiểm chứng lại điều kiện xác định và đối chiếu trên đồ thị hoặc máy tính Casio fx-580VN X.`,
    practicalExample:
      surface === 'backend'
        ? `Ví dụ vận hành: Trước buổi học tối, Thầy rà soát mục "${phrase}" trong chương "${chapterTitle}" để đảm bảo lớp ZPD 4 Bảng và luồng lưu trữ đồng bộ trơn tru.`
        : `Ví dụ lớp học: Khi gặp bài tập liên quan tới "${phrase}", em tách rõ giả thiết ở Nấc 1, chọn công thức ở Nấc 2 rồi tự đối chiếu kết quả ở Nấc 3.`,
    relatedConcepts: ['Vùng Phát Triển Gần (ZPD)', chapterTitle, 'Kiểm chứng từng bước', 'Toán Học Khai Sáng'],
    modelUsed: 'deterministic-handbook-v1',
  };
}

/* -------------------------------------------------------------------------- */
/* 2. Deterministic Short Clip 9:16 Builder (Timeline & Math Highlight)       */
/* -------------------------------------------------------------------------- */

export interface DeterministicClipSpec {
  hookTitle: string;
  startSec: number;
  endSec: number;
  mathLatexHighlight: string;
  verticalSubtitles: string[];
  socialCaption: string;
  hashtags: string[];
  estimatedRetentionPct: number;
}

export interface DeterministicClipsInput {
  recordingId: string;
  recordingTitle: string;
  subjectTopic: string;
  teacherName: string;
  timelineNotes?: string;
}

function parseTimestampSec(raw: string): number | null {
  const m = /(\d{1,2}):(\d{2})/.exec(raw);
  if (!m) return null;
  const mins = Number.parseInt(m[1], 10);
  const secs = Number.parseInt(m[2], 10);
  if (!Number.isFinite(mins) || !Number.isFinite(secs)) return null;
  return mins * 60 + secs;
}

function detectMathHighlightLatex(text: string): string {
  const norm = stripDiacritics(text).toLowerCase();
  if (/parabol|bac hai|bac 2|viet/.test(norm)) {
    return 'x_I = -\\frac{b}{2a},\\quad \\Delta = b^2 - 4ac';
  }
  if (/dao ham|cuc tri|dong bien/.test(norm)) {
    return "y'(x_0) = 0 \\;\\wedge\\; y' \\text{ đổi dấu} \\Rightarrow \\text{Cực trị}";
  }
  if (/hinh chop|khong gian|3d|thiet dien|the tich/.test(norm)) {
    return 'V_{\\text{chóp}} = \\frac{1}{3} S_{\\text{đáy}} \\cdot h';
  }
  if (/tich phan|nguyen ham/.test(norm)) {
    return '\\int_a^b f(x)\\,dx = F(b) - F(a)';
  }
  if (/logarit|mu/.test(norm)) {
    return '\\log_a(xy) = \\log_a x + \\log_a y \\quad (a>0, a\\neq 1)';
  }
  return '\\text{Nền tảng} \\longrightarrow \\textbf{ZPD} \\longrightarrow \\text{Tự chủ}';
}

export function buildDeterministicShortClips(input: DeterministicClipsInput): DeterministicClipSpec[] {
  const topic = (input.subjectTopic || input.recordingTitle || 'Toán Tư duy ZPD').trim();
  const teacher = (input.teacherName || 'ThS. Nguyễn Minh Khôi').trim();
  const notes = (input.timelineNotes || '').trim();
  const latex = detectMathHighlightLatex(`${input.recordingTitle} ${topic} ${notes}`);

  // Parse explicit timeline lines if teacher provided them (e.g. "05:20 - Bẫy đổi dấu")
  const noteLines = notes
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter((l) => l.length >= 6);

  const parsedMoments = noteLines
    .map((line) => {
      const startSec = parseTimestampSec(line);
      const cleanDesc = line.replace(/\b\d{1,2}:\d{2}\b\s*[-–:]?\s*/g, '').trim();
      return { startSec, cleanDesc };
    })
    .filter((m) => m.cleanDesc.length >= 4);

  const m0 = parsedMoments[0];
  const m1 = parsedMoments[1];
  const m2 = parsedMoments[2];

  const start0 = m0?.startSec ?? 180;
  const start1 = m1?.startSec ?? start0 + 360;
  const start2 = m2?.startSec ?? start1 + 420;

  return [
    {
      hookTitle: m0
        ? `Bẫy mất điểm: ${m0.cleanDesc.slice(0, 68)}`
        : `Sai lầm 80% học sinh hay vướng trong "${topic.slice(0, 48)}"`,
      startSec: start0,
      endSec: start0 + 52,
      mathLatexHighlight: latex,
      verticalSubtitles: [
        `00:00 — Lỗi kinh điển khi làm nhanh bài ${topic.slice(0, 42)}.`,
        `00:18 — ${m0 ? m0.cleanDesc.slice(0, 82) : 'Soi lại điều kiện xác định và dấu hệ số chỉ trong 10 giây.'}`,
        '00:36 — Cách tự kiểm chứng đáp án chuẩn xác bằng Casio fx-580VN X.',
      ],
      socialCaption: `Chỉ 52 giây gỡ trọn nút thắt "${topic}" cùng ${teacher} theo phương pháp Vùng Phát Triển Gần (ZPD) — Toán Học Khai Sáng. Học thử miễn phí tại toankhaisang.app!`,
      hashtags: ['#ToanHocKhaiSang', '#ToanZPD', '#Casio580VNX', '#HocToanHieuBanChat', '#Shorts'],
      estimatedRetentionPct: 89,
    },
    {
      hookTitle: m1
        ? `Mẹo tư duy nhanh: ${m1.cleanDesc.slice(0, 64)}`
        : `3 nấc Trợ lực — Hạ trợ lực ZPD làm chủ "${topic.slice(0, 40)}" không học vẹt`,
      startSec: start1,
      endSec: start1 + 48,
      mathLatexHighlight: latex,
      verticalSubtitles: [
        '00:00 — Nấc 1: Tách đúng giả thiết lõi thay vì lao vào tính ngay.',
        `00:16 — Nấc 2: ${m1 ? m1.cleanDesc.slice(0, 78) : 'Dựng cầu nối công thức trực quan trên bảng 4 khối.'}`,
        '00:34 — Nấc 3: Chốt lời giải mạch lạc và tổng quát hóa thành kỹ năng.',
      ],
      socialCaption: `Học sinh tự bật ra cách giải chỉ sau 3 bước gợi mở ZPD — trích từ buổi giảng "${input.recordingTitle}". Lưu video để ôn tập ngay!`,
      hashtags: ['#VungPhatTrienGan', '#ToanHocKhaiSang', '#OnThiGDPT2018', '#Reels'],
      estimatedRetentionPct: 86,
    },
    {
      hookTitle: m2
        ? `Chốt điểm 9+: ${m2.cleanDesc.slice(0, 68)}`
        : `Một câu hỏi mở giúp con tự tin hẳn với chuyên đề ${topic.slice(0, 38)}`,
      startSec: start2,
      endSec: start2 + 45,
      mathLatexHighlight: '\\text{Hiểu bản chất} + \\text{Kiểm chứng} = \\text{Điểm tối đa}',
      verticalSubtitles: [
        '00:00 — Khoảnh khắc con khựng lại chính là lúc tư duy đang lớn lên.',
        `00:15 — ${m2 ? m2.cleanDesc.slice(0, 80) : 'Thầy chỉ mở 1 câu hỏi bản lề để con tự hoàn tất bước quyết định.'}`,
        '00:31 — Xem lại toàn bộ bài giảng mượt mà trên toankhaisang.app.',
      ],
      socialCaption: `Triết lý "Sẻ chia tri thức · Gửi trao yêu thương" tại Toán Học Khai Sáng — giúp con tự chủ tư duy Toán học bền vững.`,
      hashtags: ['#PhuHuynhThongThai', '#ToanHocKhaiSang', '#ToanTuDuy', '#TikTokHocTap'],
      estimatedRetentionPct: 84,
    },
  ];
}

/* -------------------------------------------------------------------------- */
/* 3. Deterministic Zalo 3-Tier Parent Digest Formatter                       */
/* -------------------------------------------------------------------------- */

export interface AutonomyGrowthMetrics {
  startAvgScaffold?: number;
  endAvgScaffold?: number;
  tl0SolvedCount?: number;
}

export interface DeterministicZaloDigestInput {
  classTitle: string;
  teacherName: string;
  studentName: string;
  lessonSummaryNotes?: string;
  r2VideoUrl: string;
  r2WorksheetPdfUrl: string;
  autonomyGrowth?: AutonomyGrowthMetrics;
}

export interface DeterministicZaloDigestContent {
  coreTakeaways: string[];
  commonPitfalls: string[];
  nextZpdAction: string;
  autonomyGrowthSummaryVi: string;
  zaloMessageText: string;
}

export function buildDeterministicZaloDigestContent(
  input: DeterministicZaloDigestInput
): DeterministicZaloDigestContent {
  const classTitle = (input.classTitle || 'Lớp Toán ZPD').trim();
  const teacherName = (input.teacherName || 'ThS. Nguyễn Minh Khôi').trim();
  const studentName = (input.studentName || 'Học sinh TKS').trim();
  const notes = (input.lessonSummaryNotes || '').trim();

  const startTl =
    typeof input.autonomyGrowth?.startAvgScaffold === 'number'
      ? Math.max(0, Math.min(3, Math.round(input.autonomyGrowth.startAvgScaffold * 10) / 10))
      : 2.0;
  const endTl =
    typeof input.autonomyGrowth?.endAvgScaffold === 'number'
      ? Math.max(0, Math.min(3, Math.round(input.autonomyGrowth.endAvgScaffold * 10) / 10))
      : 0.4;
  const tl0Solved =
    typeof input.autonomyGrowth?.tl0SolvedCount === 'number'
      ? Math.max(0, Math.round(input.autonomyGrowth.tl0SolvedCount))
      : 2;

  const autonomyGrowthSummaryVi = `Đầu buổi con cần Trợ lực TL${startTl} → Cuối buổi hạ xuống TL${endTl} và tự giải vững ${tl0Solved} bài ở mức Tự chủ TL0 (không cần gợi ý).`;

  // Extract explicit bullet lines from teacher's lesson notes if provided
  const rawNoteBullets = notes
    .split(/\n|;|•|- /)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10);

  const coreTakeaways: string[] =
    rawNoteBullets.length >= 2
      ? rawNoteBullets.slice(0, 4).map((line) => line.slice(0, 210))
      : [
          `Nắm vững bản chất kiến thức cốt lõi chuyên đề "${classTitle}" thông qua phương pháp Trợ lực — Hạ trợ lực ZPD.`,
          notes
            ? `Trọng tâm buổi học: ${notes.slice(0, 180)}`
            : 'Thực hành trực quan hóa đồ thị / hình khối và rèn cách trình bày mạch lạc chuẩn GDPT 2018.',
          'Biết cách tự kiểm chứng đáp án bằng máy tính Casio fx-580VN X sau khi hoàn thành bước biến đổi đại số.',
        ];

  const normText = stripDiacritics(`${classTitle} ${notes}`).toLowerCase();
  const commonPitfalls: string[] = [];
  if (/parabol|bac hai|viet/.test(normText)) {
    commonPitfalls.push('Cẩn thận dấu âm của hệ số b khi tính trục đối xứng x = -b/(2a) và tổng Vi-ét.');
    commonPitfalls.push('Luôn kiểm tra điều kiện Δ ≥ 0 trước khi kết luận tham số m.');
  } else if (/dao ham|cuc tri|ham so/.test(normText)) {
    commonPitfalls.push('Phân biệt rõ điều kiện đạo hàm đổi dấu qua điểm cực trị (không chỉ dừng ở y\' = 0).');
    commonPitfalls.push('Không quên tập xác định và dấu ngoặc khi viết khoảng đồng biến / nghịch biến.');
  } else if (/khong gian|3d|chop|thiet dien/.test(normText)) {
    commonPitfalls.push('Xác định đúng chân đường cao trước khi dựng góc hoặc tính khoảng cách.');
    commonPitfalls.push('Nhớ hệ số 1/3 cho thể tích khối chóp/nón (khác với lăng trụ/trụ).');
  } else {
    commonPitfalls.push('Cẩn thận lỗi chuyển vế đổi dấu ở bước biến đổi trung gian khi làm tốc độ cao.');
    commonPitfalls.push('Luôn đặt điều kiện xác định và kiểm tra chế độ DEG/RAD trên máy tính cầm tay.');
  }

  const nextZpdAction = `Con dành 15 phút làm trọn 3 câu trên Phiếu ZPD đính kèm (Trạm Khởi động → Trạm Chinh phục → Trạm Thử thách TL0) và xem lại đoạn highlight chính trong video R2 trước buổi học kế tiếp.`;

  const zaloMessageText = [
    `[TOÁN HỌC KHAI SÁNG · BÁO CÁO ZALO 3 TẦNG]`,
    `Kính gửi Quý Phụ huynh em ${studentName},`,
    `• Buổi học: ${classTitle} (${teacherName})`,
    `• Chỉ số Tăng trưởng Tự chủ: ${autonomyGrowthSummaryVi}`,
    `• Trọng tâm đã nắm vững:`,
    ...coreTakeaways.map((t, i) => `  ${i + 1}. ${t}`),
    `• Điểm cần lưu ý để tránh mất điểm:`,
    ...commonPitfalls.map((p) => `  - ${p}`),
    `• Lộ trình rèn tự chủ 15 phút tại nhà: ${nextZpdAction}`,
    `• Video xem lại tốc độ cao (Cloudflare R2 · 0đ lưu lượng): ${input.r2VideoUrl}`,
    `• Phiếu bài tập PDF: ${input.r2WorksheetPdfUrl}`,
  ].join('\n');

  return {
    coreTakeaways,
    commonPitfalls,
    nextZpdAction,
    autonomyGrowthSummaryVi,
    zaloMessageText,
  };
}
