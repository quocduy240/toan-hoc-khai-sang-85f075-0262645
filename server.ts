import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Shared server-side Gemini client with required telemetry header
function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Helper for clean text sanitization (strip control characters, bound length)
function cleanText(input: unknown, maxLen: number): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

// Default CMS payload (bilingual support with Vietnamese primary)
interface CmsCourse {
  id: string;
  index: string;
  titleVi: string;
  titleEn: string;
  gradeRange: string;
  classSize: string;
  tuitionVnd: string;
  billingUnitVi: string;
  billingUnitEn: string;
  summaryVi: string;
  summaryEn: string;
  outcomesVi: string[];
  outcomesEn: string[];
  featured: boolean;
}

interface CmsFaq {
  id: string;
  questionVi: string;
  questionEn: string;
  answerVi: string;
  answerEn: string;
}

interface CmsData {
  announcementVi: string;
  announcementEn: string;
  heroHeadlineVi: string;
  heroHeadlineEn: string;
  heroSubheadVi: string;
  heroSubheadEn: string;
  courses: CmsCourse[];
  faqs: CmsFaq[];
  updatedAt: string;
}

function createDefaultCms(): CmsData {
  return {
    announcementVi: 'Khai giảng khóa Tư duy Toán học kỳ mới · Đánh giá năng lực đầu vào miễn phí 1-1',
    announcementEn: 'New Mathematical Thinking Term Open · Complimentary 1-on-1 Diagnostic Assessment',
    heroHeadlineVi: 'Khai sáng trí tuệ qua từng bước giải Toán',
    heroHeadlineEn: 'Awaken clear thinking through every mathematical proof',
    heroSubheadVi:
      'Không học vẹt công thức hay chép bài mẫu. Chúng tôi rèn phương pháp phân tích đề, tư duy phản biện và kỹ năng tự giải quyết vấn đề cho học sinh lớp 4–12, đồng hành cùng Gia sư AI Socratic 24/7.',
    heroSubheadEn:
      'No rote memorization or template copying. We train structured problem analysis, logical reasoning, and independent proof-building for grades 4–12, backed by a 24/7 Socratic AI Math Tutor.',
    courses: [
      {
        id: 'foundation-number',
        index: '01',
        titleVi: 'Nền tảng Tư duy Số học & Logic',
        titleEn: 'Number Sense & Logical Foundations',
        gradeRange: 'Lớp 4 – 5',
        classSize: 'Tối đa 6 HS',
        tuitionVnd: '2.400.000₫',
        billingUnitVi: '/ tháng (8 buổi)',
        billingUnitEn: '/ month (8 sessions)',
        summaryVi:
          'Xây dựng trực giác số học, biểu diễn bài toán bằng sơ đồ đoạn thẳng và thói quen lập luận chặt chẽ trước khi lên cấp THCS.',
        summaryEn:
          'Build numerical intuition, visual bar modeling, and clear deductive habits before transitioning into secondary mathematics.',
        outcomesVi: [
          'Tự phân tách bài toán có lời văn thành sơ đồ trực quan',
          'Hiểu bản chất phân số, tỉ số và suy luận quy nạp',
          'Tặng tài khoản Gia sư AI 24/7 chế độ gợi mở cho tiểu học',
        ],
        outcomesEn: [
          'Translate complex word problems into clean visual models',
          'Master fractions, ratios, and inductive reasoning',
          'Includes 24/7 Socratic AI Tutor tailored for upper primary',
        ],
        featured: false,
      },
      {
        id: 'secondary-mastery',
        index: '02',
        titleVi: 'Đại số Bản chất & Chứng minh Hình học',
        titleEn: 'Core Algebra & Geometric Proof Mastery',
        gradeRange: 'Lớp 6 – 9',
        classSize: 'Tối đa 6 HS',
        tuitionVnd: '3.200.000₫',
        billingUnitVi: '/ tháng (8 buổi)',
        billingUnitEn: '/ month (8 sessions)',
        summaryVi:
          'Xóa bỏ nỗi sợ hình học phẳng và phương trình biến đổi. Học sinh học cách đặt câu hỏi ngược từ kết luận để tự tìm ra đường phụ và hướng chứng minh.',
        summaryEn:
          'Eliminate anxiety around plane geometry and algebraic manipulation by learning backward-chaining proof strategies and auxiliary line intuition.',
        outcomesVi: [
          'Làm chủ 7 kỹ thuật vẽ đường phụ và phân tích ngược trong Hình học',
          'Giải thích được lý do đằng sau mọi phép biến đổi đại số',
          'Chữa bài chi tiết 24/7 qua Gia sư AI & báo cáo tiến độ hàng tuần cho phụ huynh',
        ],
        outcomesEn: [
          'Master 7 auxiliary-line and backward-analysis geometry techniques',
          'Explain the structural rationale behind every algebraic step',
          '24/7 AI error analysis plus weekly parent progress reports',
        ],
        featured: true,
      },
      {
        id: 'highschool-calculus',
        index: '03',
        titleVi: 'Tư duy Giải tích & Luyện thi THPT Quốc gia',
        titleEn: 'Calculus Thinking & National Exam Mastery',
        gradeRange: 'Lớp 10 – 12',
        classSize: 'Tối đa 8 HS',
        tuitionVnd: '3.800.000₫',
        billingUnitVi: '/ tháng (8 buổi)',
        billingUnitEn: '/ month (8 sessions)',
        summaryVi:
          'Hệ thống hóa Hàm số, Không gian Oxyz và Tích phân bằng tư duy trực quan đồ thị, rèn tốc độ xử lý bài vận dụng cao mà không lệ thuộc mẹo bấm máy.',
        summaryEn:
          'Systematize Functions, 3D Coordinate Geometry, and Integrals through visual graph intuition and high-application speed without calculator crutches.',
        outcomesVi: [
          'Lộ trình cá nhân hóa theo mục tiêu điểm 8.5+ đến 9.5+',
          'Phân tích sai lầm tư duy ngay sau mỗi đề thi thử chuẩn cấu trúc mới',
          'Kèm sát 24/7 mọi câu vận dụng cao cùng hệ thống AI & Mentor',
        ],
        outcomesEn: [
          'Personalized roadmap targeting 8.5+ to 9.5+ exam scores',
          'Immediate root-cause reasoning review after every mock exam',
          '24/7 AI + Mentor guidance on high-difficulty exam questions',
        ],
        featured: false,
      },
      {
        id: 'mentoring-1on1',
        index: '04',
        titleVi: 'Khai vấn 1-1 & Bồi dưỡng Học sinh Giỏi / Chuyên',
        titleEn: '1-on-1 Coaching & Olympiad / Specialized Prep',
        gradeRange: 'Lớp 6 – 12',
        classSize: '1 kèm 1',
        tuitionVnd: '5.600.000₫',
        billingUnitVi: '/ tháng (8 buổi)',
        billingUnitEn: '/ month (8 sessions)',
        summaryVi:
          'Thiết kế giáo án riêng theo năng lực từng em: lấy lại gốc cấp tốc trong 8 tuần hoặc luyện chuyên sâu Bất đẳng thức, Số học và Tổ hợp thi vào lớp 10 Chuyên.',
        summaryEn:
          'Fully tailored curriculum: rapid 8-week foundational recovery or deep Olympiad prep in Inequalities, Number Theory, and Combinatorics.',
        outcomesVi: [
          'Giáo án độc bản cập nhật sau từng buổi học',
          'Rèn kỹ năng trình bày chứng minh đạt điểm tuyệt đối kỳ thi tự luận',
          'Ưu tiên giải đáp chuyên sâu 24/7 và trao đổi trực tiếp phụ huynh – giáo viên',
        ],
        outcomesEn: [
          'Custom lesson plan recalibrated after every single session',
          'Full-credit proof writing discipline for selective entrance exams',
          'Priority 24/7 deep-dive support and direct teacher-parent sync',
        ],
        featured: false,
      },
    ],
    faqs: [
      {
        id: 'faq-socratic',
        questionVi: 'Gia sư AI 24/7 có làm học sinh ỷ lại và chép sẵn lời giải không?',
        questionEn: 'Will the 24/7 AI Tutor make students lazy by giving away final answers?',
        answerVi:
          'Hoàn toàn không. Gia sư AI của Toán Học Khai Sáng được thiết lập mặc định theo phương pháp Socratic: chỉ đặt câu hỏi gợi mở, tách bước trung gian và kiểm tra lập luận của học sinh thay vì đưa đáp án cuối ngay lập tức.',
        answerEn:
          'No. Our 24/7 AI Tutor defaults to Socratic guidance: it asks targeted probing questions, breaks problems into checkpoints, and checks the student’s own reasoning instead of handing over full solutions.',
      },
      {
        id: 'faq-lost-basics',
        questionVi: 'Con đang bị mất gốc Toán từ các lớp dưới có theo kịp chương trình không?',
        questionEn: 'Can a student with foundational gaps from earlier grades keep up?',
        answerVi:
          'Trước khi xếp lớp, mọi học sinh đều được làm bài đánh giá tư duy 1-1 kéo dài 45 phút để xác định chính xác lỗ hổng kiến thức. Trung tâm chỉ xếp lớp cùng trình độ hoặc xây dựng lộ trình lấp gốc 4–8 tuần để con lấy lại tự tin vững chắc.',
        answerEn:
          'Before enrollment, every student completes a 45-minute 1-on-1 diagnostic to pinpoint exact foundational gaps. We place students strictly by mastery level or launch a 4–8 week recovery plan.',
      },
      {
        id: 'faq-parent-tracking',
        questionVi: 'Phụ huynh theo dõi tiến độ học tập của con bằng cách nào?',
        questionEn: 'How do parents track weekly academic progress?',
        answerVi:
          'Sau mỗi tuần học, phụ huynh nhận bảng tổng hợp ngắn gọn qua Zalo gồm: điểm mạnh tư duy, dạng bài còn vướng, số câu tự giải thành công và khuyến nghị ôn tập cho tuần kế tiếp.',
        answerEn:
          'Each week, parents receive a concise Zalo summary detailing reasoning strengths, recurring friction areas, independent solve rate, and focus goals for the next week.',
      },
      {
        id: 'faq-trial-refund',
        questionVi: 'Chính sách học thử và bảo đảm học phí như thế nào?',
        questionEn: 'What is the trial class and tuition guarantee policy?',
        answerVi:
          'Học sinh được trải nghiệm buổi đánh giá năng lực 1-1 và nhận lộ trình học 4 tuần miễn phí. Nếu sau 2 tuần đầu tiên gia đình cảm thấy phương pháp chưa phù hợp, trung tâm hoàn trả 100% phần học phí còn lại không điều kiện rườm rà.',
        answerEn:
          'Students receive a complimentary 1-on-1 diagnostic and 4-week study plan. Within the first 2 weeks of enrollment, families may request a 100% refund of remaining tuition with zero friction.',
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

let cmsState: CmsData = createDefaultCms();

interface BookingRecord {
  ticketCode: string;
  fullName: string;
  phoneMasked: string;
  grade: string;
  packageId: string;
  scheduleSlot: string;
  createdAt: string;
}

const bookingStore: BookingRecord[] = [];
const studioRequestStore: Array<{ ticketCode: string; requestType: string; createdAt: string }> = [];

async function callGeminiWithRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, 400 * attempt));
      }
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({ limit: '64kb' }));

// Security headers suitable for AI Studio iframe preview
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// 1. Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'toan-hoc-khai-sang' });
});

// 2. CMS Content API
app.get('/api/cms', (_req: Request, res: Response) => {
  res.json(cmsState);
});

app.put('/api/cms', (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  if (!body || typeof body !== 'object') {
    res.status(400).json({ error: 'Dữ liệu cập nhật không hợp lệ.' });
    return;
  }

  const nextState: CmsData = {
    ...cmsState,
    announcementVi: cleanText(body.announcementVi, 180) || cmsState.announcementVi,
    announcementEn: cleanText(body.announcementEn, 180) || cmsState.announcementEn,
    heroHeadlineVi: cleanText(body.heroHeadlineVi, 120) || cmsState.heroHeadlineVi,
    heroHeadlineEn: cleanText(body.heroHeadlineEn, 120) || cmsState.heroHeadlineEn,
    heroSubheadVi: cleanText(body.heroSubheadVi, 360) || cmsState.heroSubheadVi,
    heroSubheadEn: cleanText(body.heroSubheadEn, 360) || cmsState.heroSubheadEn,
    updatedAt: new Date().toISOString(),
  };

  if (Array.isArray(body.courses) && body.courses.length > 0 && body.courses.length <= 8) {
    nextState.courses = body.courses.map((raw, idx) => {
      const c = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const fallback = cmsState.courses[idx] ?? cmsState.courses[0];
      return {
        id: cleanText(c.id, 40) || fallback.id,
        index: String(idx + 1).padStart(2, '0'),
        titleVi: cleanText(c.titleVi, 100) || fallback.titleVi,
        titleEn: cleanText(c.titleEn, 100) || fallback.titleEn,
        gradeRange: cleanText(c.gradeRange, 30) || fallback.gradeRange,
        classSize: cleanText(c.classSize, 30) || fallback.classSize,
        tuitionVnd: cleanText(c.tuitionVnd, 30) || fallback.tuitionVnd,
        billingUnitVi: cleanText(c.billingUnitVi, 40) || fallback.billingUnitVi,
        billingUnitEn: cleanText(c.billingUnitEn, 40) || fallback.billingUnitEn,
        summaryVi: cleanText(c.summaryVi, 280) || fallback.summaryVi,
        summaryEn: cleanText(c.summaryEn, 280) || fallback.summaryEn,
        outcomesVi: Array.isArray(c.outcomesVi)
          ? c.outcomesVi.slice(0, 5).map((o) => cleanText(o, 140)).filter(Boolean)
          : fallback.outcomesVi,
        outcomesEn: Array.isArray(c.outcomesEn)
          ? c.outcomesEn.slice(0, 5).map((o) => cleanText(o, 140)).filter(Boolean)
          : fallback.outcomesEn,
        featured: Boolean(c.featured),
      };
    });
  }

  if (Array.isArray(body.faqs) && body.faqs.length > 0 && body.faqs.length <= 10) {
    nextState.faqs = body.faqs.map((raw, idx) => {
      const f = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      const fallback = cmsState.faqs[idx] ?? cmsState.faqs[0];
      return {
        id: cleanText(f.id, 40) || `faq-${idx + 1}`,
        questionVi: cleanText(f.questionVi, 180) || fallback.questionVi,
        questionEn: cleanText(f.questionEn, 180) || fallback.questionEn,
        answerVi: cleanText(f.answerVi, 450) || fallback.answerVi,
        answerEn: cleanText(f.answerEn, 450) || fallback.answerEn,
      };
    });
  }

  cmsState = nextState;
  res.json(cmsState);
});

app.post('/api/cms/reset', (_req: Request, res: Response) => {
  cmsState = createDefaultCms();
  res.json(cmsState);
});

// 3. 24/7 Socratic AI Math Tutor (Server-side Gemini 4 Hydrogen)
app.post('/api/tutor', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'Dịch vụ Gia sư AI cần khóa GEMINI_API_KEY trong phần Settings > Secrets để hoạt động trực tiếp.',
    });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
  const mode = body?.mode === 'verify' || body?.mode === 'concept' ? body.mode : 'socratic';
  const grade = cleanText(body?.grade, 30) || 'Lớp 8';
  const lang = body?.lang === 'en' ? 'en' : 'vi';

  if (rawMessages.length === 0 || rawMessages.length > 20) {
    res.status(400).json({ error: 'Vui lòng nhập đề bài hoặc câu hỏi Toán học hợp lệ.' });
    return;
  }

  const sanitizedHistory = rawMessages
    .map((m) => {
      const item = (m && typeof m === 'object' ? m : {}) as Record<string, unknown>;
      const role = item.role === 'model' ? 'model' : 'user';
      const text = cleanText(item.text, 1800);
      return { role, text };
    })
    .filter((m) => m.text.length > 0);

  if (sanitizedHistory.length === 0) {
    res.status(400).json({ error: 'Nội dung câu hỏi không được để trống.' });
    return;
  }

  const modeDirective =
    mode === 'socratic'
      ? lang === 'vi'
        ? 'Chế độ GỢI MỞ SOCRATIC: Tuyệt đối KHÔNG giải trọn vẹn ra đáp án cuối ngay ở lượt đầu. Hãy: (1) Xác nhận dữ kiện chính & mục tiêu bài toán, (2) Gợi ý 1 bước tư duy đầu tiên thật rõ ràng, (3) Đặt 1 câu hỏi nhỏ để học sinh tự thử trả lời tiếp. Chỉ xác nhận đáp án đầy đủ khi học sinh đã tự làm các bước trung gian.'
        : 'SOCRATIC MODE: Do NOT hand over the full final answer immediately. (1) Clarify given facts and goal, (2) Offer one clear conceptual hint for the first step, (3) Ask one short guiding question for the student to try next.'
      : mode === 'verify'
      ? lang === 'vi'
        ? 'Chế độ PHÂN TÍCH LỖI SAI: Kiểm tra kỹ từng dòng biến đổi học sinh đưa ra, khen ngợi phần làm đúng, chỉ rõ dòng bắt đầu sai (nếu có) cùng nguyên nhân bản chất, rồi hướng dẫn cách tự sửa.'
        : 'ERROR ANALYSIS MODE: Inspect each line of the student work, validate correct steps, pinpoint the exact logical error if any, explain why it breaks, and guide the correction.'
      : lang === 'vi'
      ? 'Chế độ KHAI SÁNG BẢN CHẤT: Giải thích trực quan ý nghĩa sâu xa của định lý/công thức, đưa 1 ví dụ ngắn gần gũi đời thực và 1 bài tập nhỏ để tự kiểm tra.'
      : 'CONCEPT CLARITY MODE: Explain the intuitive meaning behind the theorem or formula, give one concrete example, and end with one quick self-check exercise.';

  const systemInstruction =
    lang === 'vi'
      ? `Bạn là Gia sư Toán học 24/7 của trung tâm "Toán Học Khai Sáng", đồng hành cùng học sinh ${grade}.
Triết lý: "Dạy học, dạy kỹ năng, khai sáng trí tuệ thông qua việc giải Toán".
${modeDirective}
Quy tắc trình bày:
- Ngôn ngữ tiếng Việt chuẩn mực, ấm áp, khuyến khích tư duy độc lập.
- Viết công thức rõ ràng bằng ký hiệu toán học dễ đọc (ví dụ: x², √x, Δ = b² - 4ac, ∠ABC, =>), KHÔNG dùng cú pháp LaTeX phức tạp có dấu $$ rối mắt.
- Ngắn gọn, chia mục 1, 2, 3 rành mạch (tối đa khoảng 180–240 từ mỗi lượt để học sinh đọc nhanh trên điện thoại).`
      : `You are the 24/7 Mathematics Tutor for "Toán Học Khai Sáng" supporting a ${grade} student.
Philosophy: Teach mathematical thinking, problem-solving skills, and intellectual clarity.
${modeDirective}
Formatting rules:
- Warm, concise, structured numbered steps (160–220 words max for easy mobile reading).
- Use clean Unicode math notation (x², √x, Δ = b² - 4ac, ∠ABC, =>) instead of raw LaTeX dollar signs.`;

  try {
    const contents = sanitizedHistory.map((m) => ({
      role: m.role,
      parts: [{ text: m.text }],
    }));

    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      })
    );

    const reply = response.text?.trim();
    if (!reply) {
      res.status(502).json({ error: 'Gia sư AI chưa thể tạo phản hồi. Vui lòng thử lại.' });
      return;
    }

    res.json({ reply, mode, grade });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi kết nối dịch vụ AI.';
    console.error('Gemini tutor error:', message);
    res.status(502).json({
      error:
        'Không thể kết nối tới Gia sư AI lúc này. Vui lòng kiểm tra GEMINI_API_KEY trong Settings > Secrets hoặc thử lại sau giây lát.',
    });
  }
});

// 4. AI Web Automation: Personalized 4-Week Study Roadmap Generator
app.post('/api/diagnostic', async (req: Request, res: Response) => {
  const ai = getAiClient();
  if (!ai) {
    res.status(503).json({
      error:
        'Tính năng lập lộ trình AI tự động cần GEMINI_API_KEY trong phần Settings > Secrets.',
    });
    return;
  }

  const body = req.body as Record<string, unknown>;
  const grade = cleanText(body?.grade, 40) || 'Lớp 8';
  const goal = cleanText(body?.goal, 80) || 'Bứt phá điểm 9+ và vững tư duy chứng minh';
  const weakTopic = cleanText(body?.weakTopic, 120) || 'Hình học chứng minh & biến đổi đại số';
  const hoursRaw = Number(body?.hoursPerWeek);
  const hoursPerWeek = Number.isFinite(hoursRaw) ? Math.min(20, Math.max(2, Math.round(hoursRaw))) : 5;
  const lang = body?.lang === 'en' ? 'en' : 'vi';

  const prompt =
    lang === 'vi'
      ? `Thiết kế lộ trình khai sáng tư duy Toán học 4 tuần cho học sinh ${grade}.
Mục tiêu: ${goal}.
Chủ đề cần ưu tiên cải thiện: ${weakTopic}.
Thời lượng tự học mỗi tuần: ${hoursPerWeek} giờ.
Hãy chọn 1 gói học phù hợp nhất trong các mã: "foundation-number" (Lớp 4-5), "secondary-mastery" (Lớp 6-9), "highschool-calculus" (Lớp 10-12), "mentoring-1on1" (kèm 1-1/mất gốc nặng/ôn chuyên). Trả về JSON chính xác theo schema, bằng tiếng Việt súc tích.`
      : `Design a 4-week mathematical thinking roadmap for a ${grade} student.
Goal: ${goal}.
Priority focus area: ${weakTopic}.
Weekly self-study budget: ${hoursPerWeek} hours.
Recommend one packageId from: "foundation-number", "secondary-mastery", "highschool-calculus", "mentoring-1on1". Return crisp English JSON matching the schema.`;

  try {
    const response = await callGeminiWithRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              summary: {
                type: Type.STRING,
                description: '2-sentence diagnostic assessment of the student starting point and strategy.',
              },
              recommendedPackageId: {
                type: Type.STRING,
                description: 'One of foundation-number, secondary-mastery, highschool-calculus, mentoring-1on1.',
              },
              expectedOutcome: {
                type: Type.STRING,
                description: 'Concrete measurable milestone after 4 weeks.',
              },
              weeks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    weekNumber: { type: Type.INTEGER },
                    focusTitle: { type: Type.STRING },
                    coreSkill: { type: Type.STRING },
                    practiceQuota: { type: Type.STRING },
                  },
                  required: ['weekNumber', 'focusTitle', 'coreSkill', 'practiceQuota'],
                },
              },
            },
            required: ['summary', 'recommendedPackageId', 'expectedOutcome', 'weeks'],
          },
        },
      })
    );

    const jsonText = (response.text ?? '').trim();
    const parsed = JSON.parse(jsonText);
    res.json(parsed);
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Lỗi tạo lộ trình.';
    console.error('Gemini diagnostic error:', message);
    res.status(502).json({
      error: 'Không thể tạo lộ trình tự động lúc này. Vui lòng thử lại sau giây lát.',
    });
  }
});

// 5. Contact & Assessment Booking API (strict validation, zero PII exposure)
app.post('/api/booking', (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const fullName = cleanText(body?.fullName, 80);
  const rawPhone = cleanText(body?.phone, 24).replace(/[\s.-]/g, '');
  const grade = cleanText(body?.grade, 40);
  const packageId = cleanText(body?.packageId, 40);
  const scheduleSlot = cleanText(body?.scheduleSlot, 60);
  const note = cleanText(body?.note, 400);

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Vui lòng nhập họ tên phụ huynh hoặc học sinh (tối thiểu 2 ký tự).' });
    return;
  }

  const vnPhoneRegex = /^(0|\+84)[35789][0-9]{8}$/;
  if (!vnPhoneRegex.test(rawPhone)) {
    res.status(400).json({
      error: 'Số điện thoại / Zalo chưa đúng định dạng Việt Nam (ví dụ: 0912345678).',
    });
    return;
  }

  if (!grade) {
    res.status(400).json({ error: 'Vui lòng chọn khối lớp của học sinh.' });
    return;
  }

  const randomDigits = crypto.randomInt(1000, 9999);
  const ticketCode = `KS-2026-${randomDigits}`;
  const phoneMasked = `${rawPhone.slice(0, 3)}****${rawPhone.slice(-3)}`;

  const record: BookingRecord = {
    ticketCode,
    fullName,
    phoneMasked,
    grade,
    packageId: packageId || 'secondary-mastery',
    scheduleSlot: scheduleSlot || 'Tối 19:00 – 21:00',
    createdAt: new Date().toISOString(),
  };

  bookingStore.push(record);
  if (bookingStore.length > 200) {
    bookingStore.shift();
  }

  const matchedCourse = cmsState.courses.find((c) => c.id === record.packageId);

  res.status(201).json({
    ticketCode: record.ticketCode,
    fullName: record.fullName,
    phoneMasked: record.phoneMasked,
    grade: record.grade,
    packageTitle: matchedCourse?.titleVi ?? 'Đánh giá năng lực Toán tư duy',
    scheduleSlot: record.scheduleSlot,
    notePreview: note ? `${note.slice(0, 120)}${note.length > 120 ? '…' : ''}` : '',
    createdAt: record.createdAt,
  });
});

// 6. Studio Companion Dock — Calm Proposal / Revision Request API
app.post('/api/studio-request', (req: Request, res: Response) => {
  const body = req.body as Record<string, unknown>;
  const requestType = body?.requestType === 'revision' ? 'revision' : 'proposal';
  const contactName = cleanText(body?.contactName, 80);
  const contactChannel = cleanText(body?.contactChannel, 80);
  const details = cleanText(body?.details, 500);

  if (contactName.length < 2 || contactChannel.length < 5) {
    res.status(400).json({ error: 'Vui lòng cung cấp tên liên hệ và Zalo / Email hợp lệ.' });
    return;
  }

  const ticketCode = `YTK-${requestType === 'proposal' ? 'PRO' : 'REV'}-${crypto.randomInt(1000, 9999)}`;
  studioRequestStore.push({
    ticketCode,
    requestType,
    createdAt: new Date().toISOString(),
  });

  res.status(201).json({
    ticketCode,
    requestType,
    contactName,
    detailsLength: details.length,
    createdAt: new Date().toISOString(),
  });
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Toán Học Khai Sáng server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
