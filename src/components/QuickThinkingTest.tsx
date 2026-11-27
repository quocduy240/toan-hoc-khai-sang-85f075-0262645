import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Calculator,
  CheckCircle2,
  Loader2,
  RotateCcw,
  Share2,
  Sparkles,
} from 'lucide-react';
import type { Lang } from '../types/app';
import type {
  ExamCalcDiagnosticResult,
  ExamCalcKeyLogEntry,
} from '../types/handbookAndUpgrades';
import { diagnoseExamCalculatorKeyLog } from '../services/handbookAndUpgradesService';
import { MoetCalculatorWidget } from './MoetCalculatorWidget';
import { SocialShareKitModal, type SocialSharePayload } from './SocialShareKitModal';

interface QuickThinkingTestProps {
  lang: Lang;
  onSendDiagnosticToBooking: (packageId: string, grade: string, summaryNote: string) => void;
}

type TrackLevel = 'primary' | 'secondary' | 'highschool';

interface QuizQuestion {
  id: string;
  skillVi: string;
  skillEn: string;
  promptVi: string;
  promptEn: string;
  options: Array<{
    id: string;
    labelVi: string;
    labelEn: string;
    isOptimal: boolean;
    feedbackVi: string;
    feedbackEn: string;
  }>;
}

const QUIZ_BY_LEVEL: Record<
  TrackLevel,
  {
    labelVi: string;
    labelEn: string;
    defaultGrade: string;
    packageId: string;
    questions: QuizQuestion[];
  }
> = {
  primary: {
    labelVi: 'Tiểu học (Lớp 4–5)',
    labelEn: 'Primary (Grades 4–5)',
    defaultGrade: 'Lớp 5',
    packageId: 'foundation-number',
    questions: [
      {
        id: 'p1',
        skillVi: 'Trực giác sơ đồ',
        skillEn: 'Visual Modeling',
        promptVi:
          'An có nhiều hơn Bình 10 viên bi. Nếu An cho Bình 3 viên thì An còn nhiều hơn Bình bao nhiêu viên?',
        promptEn:
          'An has 10 more marbles than Binh. After An gives Binh 3 marbles, how many more does An still have?',
        options: [
          {
            id: 'a',
            labelVi: '7 viên (lấy 10 - 3)',
            labelEn: '7 marbles (10 - 3)',
            isOptimal: false,
            feedbackVi: 'Bẫy phổ biến: quên rằng Bình cũng tăng thêm 3 viên cùng lúc An giảm 3 viên.',
            feedbackEn: 'Common trap: forgets Binh also gains 3 while An loses 3.',
          },
          {
            id: 'b',
            labelVi: '4 viên (hiệu giảm đi 2 lần số bi cho: 10 - 3×2)',
            labelEn: '4 marbles (difference shrinks by 2×3 = 6)',
            isOptimal: true,
            feedbackVi: 'Chính xác! Nắm vững bản chất dịch chuyển hai đại lượng trên sơ đồ đoạn thẳng.',
            feedbackEn: 'Exact! Strong visual intuition for simultaneous transfer.',
          },
          {
            id: 'c',
            labelVi: '13 viên (lấy 10 + 3)',
            labelEn: '13 marbles (10 + 3)',
            isOptimal: false,
            feedbackVi: 'Cần vẽ đoạn thẳng để xác định đại lượng nào tăng, đại lượng nào giảm.',
            feedbackEn: 'Sketching bar models clarifies which quantity grows vs shrinks.',
          },
        ],
      },
      {
        id: 'p2',
        skillVi: 'Kiểm soát tỉ số',
        skillEn: 'Ratio Sense',
        promptVi:
          'Khi nhân cả tử số và mẫu số của phân số 3/5 với 4, giá trị phân số thay đổi thế nào?',
        promptEn:
          'Multiplying both numerator and denominator of 3/5 by 4 changes its value how?',
        options: [
          {
            id: 'a',
            labelVi: 'Không đổi, vì ta chỉ chia nhỏ mỗi phần thành 4 phần bằng nhau',
            labelEn: 'Unchanged—each slice is simply subdivided into 4 equal parts',
            isOptimal: true,
            feedbackVi: 'Tuyệt vời! Hiểu đúng bản chất hình học của phân số bằng nhau.',
            feedbackEn: 'Great! Genuine conceptual grasp of equivalent fractions.',
          },
          {
            id: 'b',
            labelVi: 'Tăng lên gấp 4 lần',
            labelEn: 'Becomes 4 times larger',
            isOptimal: false,
            feedbackVi: 'Học sinh đang nhầm giữa phép nhân phân số với số tự nhiên và quy đồng.',
            feedbackEn: 'Confuses scaling a fraction by 4 with equivalent scaling.',
          },
        ],
      },
      {
        id: 'p3',
        skillVi: 'Suy luận logic',
        skillEn: 'Logical Deduction',
        promptVi:
          'Một hình vuông có chu vi tăng gấp đôi. Diện tích hình vuông đó thay đổi ra sao?',
        promptEn:
          'A square’s perimeter doubles. How does its area change?',
        options: [
          {
            id: 'a',
            labelVi: 'Tăng gấp 2 lần theo chu vi',
            labelEn: 'Doubles along with perimeter',
            isOptimal: false,
            feedbackVi: 'Nhầm lẫn giữa đại lượng 1 chiều (độ dài) và 2 chiều (diện tích).',
            feedbackEn: 'Mixes 1D linear scaling with 2D area scaling.',
          },
          {
            id: 'b',
            labelVi: 'Tăng gấp 4 lần vì cả chiều dài và chiều rộng đều gấp đôi',
            labelEn: 'Quadruples because both dimensions double (2 × 2)',
            isOptimal: true,
            feedbackVi: 'Xuất sắc! Có trực giác không gian và tỷ lệ rất tốt.',
            feedbackEn: 'Excellent spatial and proportional intuition.',
          },
        ],
      },
    ],
  },
  secondary: {
    labelVi: 'THCS (Lớp 6–9)',
    labelEn: 'Secondary (Grades 6–9)',
    defaultGrade: 'Lớp 8',
    packageId: 'secondary-mastery',
    questions: [
      {
        id: 's1',
        skillVi: 'Kiểm soát điều kiện',
        skillEn: 'Domain Control',
        promptVi:
          'Khi giải phương trình x(x - 2) = 3(x - 2), bước làm nào dưới đây KHÔNG bị mất nghiệm?',
        promptEn:
          'When solving x(x - 2) = 3(x - 2), which first step preserves ALL solutions?',
        options: [
          {
            id: 'a',
            labelVi: 'Chia cả hai vế cho (x - 2) để còn x = 3',
            labelEn: 'Divide both sides by (x - 2) to get x = 3',
            isOptimal: false,
            feedbackVi: 'Lỗi kinh điển: chia cho (x - 2) đã vô tình loại mất nghiệm x = 2.',
            feedbackEn: 'Classic error: dividing by (x - 2) silently drops x = 2.',
          },
          {
            id: 'b',
            labelVi: 'Chuyển vế đặt nhân tử chung (x - 2)(x - 3) = 0',
            labelEn: 'Move terms & factor: (x - 2)(x - 3) = 0',
            isOptimal: true,
            feedbackVi: 'Chuẩn xác! Giữ trọn tập nghiệm và tránh phép chia cho 0.',
            feedbackEn: 'Spot-on! Preserves both roots and avoids division by zero.',
          },
        ],
      },
      {
        id: 's2',
        skillVi: 'Phân tích ngược Hình học',
        skillEn: 'Backward Geometry Proof',
        promptVi:
          'Muốn chứng minh 3 điểm A, B, C thẳng hàng khi hình vẽ khá rối, chiến lược tư duy tốt nhất là gì?',
        promptEn:
          'To prove three points A, B, C are collinear in a crowded diagram, what is the strongest first move?',
        options: [
          {
            id: 'a',
            labelVi: 'Hỏi ngược: cần chứng minh ∠ABC = 180° hay cùng thuộc 1 đường đặc biệt (tiên đề Ơ-clit)?',
            labelEn: 'Work backward: prove ∠ABC = 180° or a unique parallel/perpendicular line?',
            isOptimal: true,
            feedbackVi: 'Tư duy đúng chuẩn Khai Sáng: neo từ kết luận để khoanh vùng giả thiết.',
            feedbackEn: 'True backward-chaining mastery: anchor at the target theorem.',
          },
          {
            id: 'b',
            labelVi: 'Tính hết mọi góc có trong hình xem có số nào đẹp không',
            labelEn: 'Compute every angle in the diagram hoping something matches',
            isOptimal: false,
            feedbackVi: 'Cách làm mò theo chiều xuôi rất dễ hết giờ trong bài thi vào lớp 10.',
            feedbackEn: 'Forward trial-and-error drains time on entrance exams.',
          },
        ],
      },
      {
        id: 's3',
        skillVi: 'Bản chất đại số',
        skillEn: 'Algebraic Structure',
        promptVi:
          'Biểu thức A = x² - 4x + 7 luôn nhận giá trị dương với mọi x vì sao?',
        promptEn:
          'Why is A = x² - 4x + 7 strictly positive for all real x?',
        options: [
          {
            id: 'a',
            labelVi: 'Vì thay x = 0, 1, 2 đều thấy A > 0',
            labelEn: 'Because plugging in x = 0, 1, 2 gives positive numbers',
            isOptimal: false,
            feedbackVi: 'Thử vài giá trị riêng lẻ không phải là chứng minh cho mọi x ∈ ℝ.',
            feedbackEn: 'Testing specific values never proves a universal statement.',
          },
          {
            id: 'b',
            labelVi: 'Vì viết lại được thành (x - 2)² + 3 ≥ 3 > 0 với mọi x',
            labelEn: 'Completing the square gives (x - 2)² + 3 ≥ 3 > 0 for all x',
            isOptimal: true,
            feedbackVi: 'Xuất sắc! Biến đổi về bình phương cộng hằng số dương là kỹ năng cốt lõi THCS.',
            feedbackEn: 'Excellent! Completing the square reveals structural positivity.',
          },
        ],
      },
    ],
  },
  highschool: {
    labelVi: 'THPT (Lớp 10–12)',
    labelEn: 'High School (Grades 10–12)',
    defaultGrade: 'Lớp 12',
    packageId: 'highschool-calculus',
    questions: [
      {
        id: 'h1',
        skillVi: 'Điều kiện xác định Logarit',
        skillEn: 'Logarithm Domain Rigor',
        promptVi:
          'Giải bất phương trình log₂(x - 1) < 3, kết luận nào dưới đây mới đầy đủ?',
        promptEn:
          'Solving log₂(x - 1) < 3, which solution set is complete?',
        options: [
          {
            id: 'a',
            labelVi: 'x < 9 (vì x - 1 < 2³ = 8)',
            labelEn: 'x < 9 (since x - 1 < 8)',
            isOptimal: false,
            feedbackVi: 'Bẫy mất điểm kinh điển THPT: bỏ quên điều kiện xác định x - 1 > 0.',
            feedbackEn: 'Classic exam trap: omits the domain condition x - 1 > 0.',
          },
          {
            id: 'b',
            labelVi: '1 < x < 9 (kết hợp điều kiện x > 1 và x - 1 < 8)',
            labelEn: '1 < x < 9 (combines domain x > 1 with x - 1 < 8)',
            isOptimal: true,
            feedbackVi: 'Chuẩn xác! Luôn khóa tập xác định ngay dòng đầu tiên.',
            feedbackEn: 'Rigorous! Always lock the domain on line one.',
          },
        ],
      },
      {
        id: 'h2',
        skillVi: 'Trực giác Đạo hàm',
        skillEn: 'Calculus Intuition',
        promptVi:
          'Nếu f\'(x₀) = 0 thì điểm x₀ có chắc chắn là điểm cực trị của hàm số f(x) không?',
        promptEn:
          'If f\'(x₀) = 0, is x₀ guaranteed to be a local extremum of f(x)?',
        options: [
          {
            id: 'a',
            labelVi: 'Chưa chắc — cần f\'(x) đổi dấu khi qua x₀ (ví dụ y = x³ tại x = 0)',
            labelEn: 'Not necessarily—f\'(x) must change sign across x₀ (e.g., y = x³ at 0)',
            isOptimal: true,
            feedbackVi: 'Hiểu sâu bản chất đồ thị! Không bị lừa bởi các câu trắc nghiệm lý thuyết.',
            feedbackEn: 'Deep conceptual clarity—immune to theory trap questions.',
          },
          {
            id: 'b',
            labelVi: 'Chắc chắn có vì đạo hàm bằng 0 là cực trị',
            labelEn: 'Yes, derivative zero always implies an extremum',
            isOptimal: false,
            feedbackVi: 'Cần phân biệt điều kiện cần và điều kiện đủ của cực trị.',
            feedbackEn: 'Must distinguish necessary vs sufficient conditions.',
          },
        ],
      },
      {
        id: 'h3',
        skillVi: 'Tư duy Tổ hợp / Xác suất',
        skillEn: 'Combinatorial Clarity',
        promptVi:
          'Sự khác nhau bản chất giữa Chỉnh hợp A(n, k) và Tổ hợp C(n, k) nằm ở đâu?',
        promptEn:
          'What is the core difference between Permutations P(n, k) and Combinations C(n, k)?',
        options: [
          {
            id: 'a',
            labelVi: 'Chỉnh hợp có tính thứ tự sắp xếp, còn Tổ hợp chỉ quan tâm tập phần tử được chọn',
            labelEn: 'Permutations care about order; Combinations only care about group membership',
            isOptimal: true,
            feedbackVi: 'Chính xác! Nắm vững tiêu chí "đổi chỗ 2 phần tử có tạo kết quả mới không?".',
            feedbackEn: 'Exact! The swap test immediately separates order vs grouping.',
          },
          {
            id: 'b',
            labelVi: 'Tổ hợp dùng khi k nhỏ, chỉnh hợp dùng khi k lớn',
            labelEn: 'Combinations for small k, permutations for large k',
            isOptimal: false,
            feedbackVi: 'Cần kiểm tra bằng câu hỏi trực quan: đổi vị trí có tạo ra phương án mới không.',
            feedbackEn: 'Always test whether swapping two items creates a distinct outcome.',
          },
        ],
      },
    ],
  },
};

export function QuickThinkingTest({ lang, onSendDiagnosticToBooking }: QuickThinkingTestProps) {
  const [level, setLevel] = useState<TrackLevel>('secondary');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [showCalc, setShowCalc] = useState(false);
  const [sharePayload, setSharePayload] = useState<SocialSharePayload | null>(null);
  const [examCalcLog, setExamCalcLog] = useState<ExamCalcKeyLogEntry[]>([]);
  const [calcDiagLoading, setCalcDiagLoading] = useState(false);
  const [calcDiagError, setCalcDiagError] = useState('');
  const [calcDiagResult, setCalcDiagResult] = useState<ExamCalcDiagnosticResult | null>(null);

  const config = QUIZ_BY_LEVEL[level];
  const answeredCount = config.questions.filter((q) => Boolean(answers[q.id])).length;
  const completed = answeredCount === config.questions.length;

  const optimalCount = config.questions.reduce((acc, q) => {
    const picked = q.options.find((o) => o.id === answers[q.id]);
    return acc + (picked?.isOptimal ? 1 : 0);
  }, 0);

  const weakestSkills = config.questions
    .filter((q) => {
      const picked = q.options.find((o) => o.id === answers[q.id]);
      return picked && !picked.isOptimal;
    })
    .map((q) => (lang === 'vi' ? q.skillVi : q.skillEn));

  function handleSwitchLevel(nextLevel: TrackLevel) {
    setLevel(nextLevel);
    setAnswers({});
    setExamCalcLog([]);
    setCalcDiagResult(null);
    setCalcDiagError('');
  }

  async function handleRunCalcDiagnostic() {
    setCalcDiagLoading(true);
    setCalcDiagError('');
    try {
      const diag = await diagnoseExamCalculatorKeyLog({
        trackLabel: config.labelVi,
        scoreSummary: `${optimalCount}/3 câu chuẩn bản chất`,
        entries: examCalcLog,
      });
      setCalcDiagResult(diag);
    } catch (err) {
      setCalcDiagError(
        err instanceof Error ? err.message : 'Không thể phân tích nhật ký bấm máy lúc này.'
      );
    } finally {
      setCalcDiagLoading(false);
    }
  }

  return (
    <div className="flex flex-col h-full">
      {/* Level Selector Bar */}
      <div className="px-4 sm:px-5 py-3 border-b border-white/10 bg-[#0D1E34] flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-[#0F2D52] border border-white/10 rounded-lg">
          {(['primary', 'secondary', 'highschool'] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => handleSwitchLevel(lvl)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                level === lvl ? 'bg-[#C8102E] text-white' : 'text-slate-300 hover:text-white'
              }`}
            >
              {lang === 'vi' ? QUIZ_BY_LEVEL[lvl].labelVi : QUIZ_BY_LEVEL[lvl].labelEn}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCalc(true)}
            className="h-8 px-2.5 rounded-md bg-blue-600 hover:bg-blue-700 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Calculator className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'vi' ? 'Máy tính GD&ĐT' : 'MOET Calc'}</span>
          </button>
          <button
            type="button"
            onClick={() => setAnswers({})}
            className="h-8 px-2.5 rounded-md border border-white/15 text-xs text-slate-200 hover:bg-white/10 inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{lang === 'vi' ? 'Làm lại' : 'Restart'}</span>
          </button>
        </div>
      </div>

      {/* Questions List */}
      <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 max-h-[460px]">
        {config.questions.map((q, idx) => {
          const pickedId = answers[q.id];
          const pickedOption = q.options.find((o) => o.id === pickedId);
          return (
            <div key={q.id} className="p-4 rounded-lg bg-[#0F2D52] border border-white/10 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                <span className="font-mono text-[#E8455E]">0{idx + 1} / 03</span>
                <span>{lang === 'vi' ? q.skillVi : q.skillEn}</span>
              </div>

              <p className="text-sm font-medium text-white leading-relaxed">
                {lang === 'vi' ? q.promptVi : q.promptEn}
              </p>

              <div className="space-y-2">
                {q.options.map((opt) => {
                  const selected = pickedId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.id }))}
                      className={`w-full text-left px-3.5 py-2.5 rounded-lg border text-xs leading-relaxed transition-colors cursor-pointer ${
                        selected
                          ? opt.isOptimal
                            ? 'bg-white text-[#0F2D52] border-white font-semibold'
                            : 'bg-[#C8102E]/20 text-white border-[#C8102E] font-medium'
                          : 'bg-[#10233C] text-slate-200 border-white/12 hover:border-white/35'
                      }`}
                    >
                      {lang === 'vi' ? opt.labelVi : opt.labelEn}
                    </button>
                  );
                })}
              </div>

              {pickedOption && (
                <p className="text-xs text-slate-300 pt-1 leading-relaxed">
                  {lang === 'vi' ? pickedOption.feedbackVi : pickedOption.feedbackEn}
                </p>
              )}
            </div>
          );
        })}

        {/* Diagnostic Result Summary Card */}
        {completed && (
          <div className="p-4 rounded-lg bg-white text-[#0F2D52] border border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#C8102E]" aria-hidden="true" />
                <h4 className="text-sm font-bold">
                  {lang === 'vi' ? 'Kết quả chẩn đoán tư duy nhanh' : 'Quick Reasoning Profile'}
                </h4>
              </div>
              <span className="font-mono text-sm font-bold text-[#C8102E] tabular-nums">
                {optimalCount} / 3
              </span>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">
              {optimalCount === 3
                ? lang === 'vi'
                  ? 'Nền tảng tư duy bản chất rất tốt! Học sinh phù hợp tăng tốc luyện bài vận dụng cao và kỹ thuật chứng minh tối ưu.'
                  : 'Strong structural foundation! Ready to accelerate into advanced problem solving and proof optimization.'
                : lang === 'vi'
                ? `Học sinh nên tập trung củng cố nhóm kỹ năng: ${weakestSkills.join(', ')}. Buổi đánh giá 1-1 sẽ đo sâu hơn để lập lộ trình lấp lỗ hổng dứt điểm.`
                : `Recommended focus skills: ${weakestSkills.join(', ')}. A 1-on-1 diagnostic will map a tailored recovery plan.`}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() =>
                  onSendDiagnosticToBooking(
                    optimalCount <= 1 ? 'mentoring-1on1' : config.packageId,
                    config.defaultGrade,
                    lang === 'vi'
                      ? `Test tư duy nhanh (${config.labelVi}): ${optimalCount}/3 câu chuẩn bản chất.${weakestSkills.length ? ` Cần củng cố: ${weakestSkills.join(', ')}.` : ''}`
                      : `Quick Diagnostic (${config.labelEn}): ${optimalCount}/3 optimal.${weakestSkills.length ? ` Focus: ${weakestSkills.join(', ')}.` : ''}`
                  )
                }
                className="min-h-[42px] px-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span>
                  {lang === 'vi' ? 'Đặt lịch 1-1 miễn phí' : 'Free 1-on-1 Diagnostic'}
                </span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() =>
                  setSharePayload({
                    kind: 'achievement',
                    title: `Hoàn thành Test Tư duy Toán bản chất (${config.labelVi})`,
                    subtitle:
                      optimalCount === 3
                        ? 'Đạt tuyệt đối 3/3 câu tư duy chuẩn bản chất không học vẹt tại Toán Học Khai Sáng!'
                        : `Đạt ${optimalCount}/3 câu tư duy bản chất và nhận lộ trình tối ưu ZPD tại Toán Học Khai Sáng.`,
                    highlightStat: `Điểm tư duy bản chất: ${optimalCount}/3 · ${config.labelVi}`,
                    gradeLabel: `${config.labelVi} · Chẩn đoán Tư duy TKS`,
                    refCode: `tks-${level}-2026`,
                  })
                }
                className="min-h-[42px] px-3 rounded-lg bg-[#0F2D52] hover:bg-[#173d6b] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'vi' ? 'Chia sẻ Thành tích' : 'Share Result'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSharePayload({
                    kind: 'weekend_honor',
                    title: `Vinh Danh Cuối Tuần · Tư duy Bản chất (${config.labelVi})`,
                    subtitle: `Hoàn thành xuất sắc bài chẩn đoán ZPD (${optimalCount}/3 chuẩn bản chất) — tinh thần chủ động khai sáng tri thức!`,
                    highlightStat: `Điểm ZPD: ${optimalCount}/3 · Đủ điều kiện nhận lộ trình 1-1 chuyên sâu`,
                    gradeLabel: `THẺ VINH DANH CUỐI TUẦN · ${config.labelVi}`,
                    praiseBadges:
                      optimalCount === 3
                        ? ['Tư duy Độc lập 3/3', 'Không học vẹt', 'Khóa chắc điều kiện']
                        : ['Nỗ lực bền bỉ', 'Sẵn sàng bứt phá ZPD'],
                    refCode: `tks-ph-${level}`,
                  })
                }
                className="min-h-[42px] px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Award className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'vi' ? 'Thẻ Vinh Danh Cuối Tuần' : 'Weekend Honor Card'}</span>
              </button>
            </div>

            {/* Exam Calculator Key Log & AI Mistake Diagnostic */}
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-blue-700" />
                  <span>
                    Nhật ký Bấm máy trong bài thi ({examCalcLog.length} phép tính)
                  </span>
                </div>
                <button
                  type="button"
                  disabled={examCalcLog.length === 0 || calcDiagLoading}
                  onClick={() => void handleRunCalcDiagnostic()}
                  className="px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 disabled:opacity-50 text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {calcDiagLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>AI Soi lỗi bấm máy (DEG/RAD · Dấu ngoặc)</span>
                </button>
              </div>
              {examCalcLog.length === 0 ? (
                <p className="text-[11px] text-slate-500">
                  Mở nút <strong>Máy tính GD&ĐT</strong> ở góc trên và thử bấm vài phép tính (như sin(30), sqrt(...)) để hệ thống lưu nhật ký bấm máy và nhờ AI soi lỗi DEG/RAD hoặc thiếu dấu ngoặc.
                </p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {examCalcLog.slice(-6).map((item) => (
                    <span
                      key={item.id}
                      className={`px-2 py-0.5 rounded border text-[11px] font-mono ${
                        !item.ok
                          ? 'bg-red-50 border-red-300 text-[#C8102E]'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      [{item.angleMode}] {item.expression} = {item.resultText}
                    </span>
                  ))}
                </div>
              )}

              {calcDiagError && (
                <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-[#C8102E] flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>{calcDiagError}</span>
                </div>
              )}

              {calcDiagResult && (
                <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 space-y-2 text-xs">
                  <p className="font-bold text-[#0F2D52]">{calcDiagResult.summary}</p>
                  {calcDiagResult.detectedIssues.length > 0 && (
                    <div className="space-y-1.5">
                      {calcDiagResult.detectedIssues.map((iss, idx) => (
                        <div
                          key={`${iss.expression}-${idx}`}
                          className="p-2 rounded bg-white border border-indigo-200 space-y-0.5"
                        >
                          <p className="font-mono font-bold text-[#C8102E]">
                            {iss.issueType}: {iss.expression}
                          </p>
                          <p className="text-slate-700">{iss.explanation}</p>
                          <p className="text-emerald-800 font-semibold">
                            Cách bấm đúng: {iss.fixSuggestion}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-indigo-900 italic">{calcDiagResult.encouragement}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <MoetCalculatorWidget
        isOpen={showCalc}
        onClose={() => setShowCalc(false)}
        examMode={true}
        contextLabel={`Môi trường làm bài kiểm tra (${config.labelVi})`}
        onLogExamEntry={(entry) =>
          setExamCalcLog((prev) => [...prev.slice(-19), entry])
        }
      />

      <SocialShareKitModal
        isOpen={Boolean(sharePayload)}
        onClose={() => setSharePayload(null)}
        payload={sharePayload}
      />
    </div>
  );
}
