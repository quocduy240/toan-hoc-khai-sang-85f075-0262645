import type { CmsData, Lang } from '../types/app';

export const ASSET_IMAGES = {
  hero: '/src/assets/images/hero_math_enlightenment_1795450211239.jpg',
  mentoring: '/src/assets/images/method_socratic_mentoring_1795450213154.jpg',
  geometry: '/src/assets/images/geometry_visual_model_1795450210364.jpg',
  studentFocus: '/src/assets/images/student_study_focus_1795450212263.jpg',
} as const;

export const FALLBACK_CMS: CmsData = {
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

export interface ValueMetric {
  value: string;
  labelVi: string;
  labelEn: string;
  contextVi: string;
  contextEn: string;
}

export const VALUE_METRICS: ValueMetric[] = [
  {
    value: '+2.4 điểm',
    labelVi: 'Mức tăng điểm trung bình',
    labelEn: 'Average grade lift',
    contextVi: 'Sau 12 tuần theo đúng lộ trình cá nhân hóa',
    contextEn: 'Measured after 12 weeks on a guided plan',
  },
  {
    value: '24/7',
    labelVi: 'Gia sư AI Socratic',
    labelEn: 'Socratic AI support',
    contextVi: 'Gợi mở từng bước mọi khung giờ tự học tại nhà',
    contextEn: 'Step-by-step hints during every home study hour',
  },
  {
    value: '94%',
    labelVi: 'Tự lập dàn ý chứng minh',
    labelEn: 'Independent proof framing',
    contextVi: 'Học sinh chủ động giải bài mới không cần bài mẫu',
    contextEn: 'Students initiate proofs without template copying',
  },
  {
    value: '1 : 6',
    labelVi: 'Sĩ số lớp chuẩn',
    labelEn: 'Maximum cohort ratio',
    contextVi: 'Đảm bảo giáo viên kèm sát từng dòng suy luận',
    contextEn: 'Every line of student reasoning reviewed closely',
  },
];

export const PILLARS = [
  {
    number: '01',
    titleVi: 'Hiểu bản chất trước khi nhớ công thức',
    titleEn: 'Understand structure before memorizing formulas',
    descVi:
      'Mỗi định lý đều được dẫn dắt từ trực giác hình học hoặc bài toán thực tế. Khi học sinh tự chứng minh được một lần, kiến thức trở thành kỹ năng bền vững.',
    descEn:
      'Every theorem starts from geometric intuition or a concrete puzzle. Once a student derives a rule themselves, it stays permanently.',
  },
  {
    number: '02',
    titleVi: 'Kỹ năng phân rã bài toán phức tạp',
    titleEn: 'Decompose complex problems systematically',
    descVi:
      'Thay vì hoảng sợ trước đề dài, học sinh luyện quy trình 4 bước: đọc giả thiết, vẽ mô hình trực quan, đặt câu hỏi ngược từ kết luận và kiểm chứng giới hạn.',
    descEn:
      'Instead of freezing on unfamiliar exams, students apply a 4-step protocol: extract givens, sketch structure, backward-chain from the goal, and verify edge cases.',
  },
  {
    number: '03',
    titleVi: 'Đồng hành học tập 24/7 không đứt quãng',
    titleEn: 'Uninterrupted 24/7 home study accompaniment',
    descVi:
      'Nút thắt thường xuất hiện lúc 9 giờ tối khi con tự làm bài tập. Gia sư AI Socratic phản hồi tức thì bằng câu hỏi gợi mở để con tự vỡ òa mà không chép lời giải.',
    descEn:
      'Roadblocks happen at 9 PM during homework. Our Socratic AI responds immediately with targeted hints so students experience genuine breakthroughs.',
  },
];

export const OUTCOME_STORIES = [
  {
    id: 'story-1',
    student: 'Nguyễn Minh Khôi',
    contextVi: 'Học sinh lớp 9 · Trường THCS Lê Quý Đôn',
    contextEn: 'Grade 9 Student · Le Quy Don Secondary School',
    metricVi: 'Từ 6.2 lên 9.0 Toán trong 1 học kỳ',
    metricEn: '6.2 to 9.0 Math score in 1 semester',
    quoteVi:
      'Trước đây cứ gặp bài Hình học câu c là em bỏ trắng vì không biết kẻ thêm đường nào. Sau 10 tuần học kỹ thuật phân tích ngược và hỏi Gia sư AI mỗi tối, em đã tự chứng minh trọn vẹn đề thi thử vào lớp 10.',
    quoteEn:
      'I used to leave complex geometry proofs completely blank. After 10 weeks practicing backward analysis and using the 24/7 AI Tutor at night, I solved the full high-school entrance mock exam independently.',
  },
  {
    id: 'story-2',
    student: 'Chị Trần Thu Hà',
    contextVi: 'Phụ huynh bé Gia Hân (Lớp 6)',
    contextEn: 'Parent of Gia Han (Grade 6)',
    metricVi: 'Chủ động tự học 45 phút mỗi tối',
    metricEn: '45 minutes of self-directed study nightly',
    quoteVi:
      'Điều tôi hài lòng nhất không chỉ là điểm kiểm tra tăng, mà là con không còn khóc mỗi khi gặp bài lạ. Gia sư AI không cho đáp án sẵn nên con rèn được tính kiên nhẫn và rất tự hào khi tự tìm ra lời giải.',
    quoteEn:
      'What matters most to me is not only higher test scores, but that my daughter no longer panics on new problems. Because the AI guides without giving answers away, she built genuine patience.',
  },
  {
    id: 'story-3',
    student: 'Lê Hoàng Bách',
    contextVi: 'Học sinh lớp 12 · Mục tiêu Khối A00',
    contextEn: 'Grade 12 Student · STEM University Track',
    metricVi: 'Đạt 9.2 điểm thi thử THPT Quốc gia',
    metricEn: 'Scored 9.2 on National Mock Exam',
    quoteVi:
      'Nhờ hiểu rõ bản chất biến thiên hàm số và hình học không gian thay vì học thuộc 50 dạng bấm máy, em rút ngắn được 20 phút làm bài và đủ thời gian xử lý chắc chắn các câu vận dụng cao.',
    quoteEn:
      'Understanding calculus behavior visually instead of memorizing 50 calculator tricks cut 20 minutes off my exam time and gave me clarity for top-tier problems.',
  },
];

export const STUDIO_COMPANION_DATA = {
  rationales: [
    {
      index: '01',
      titleVi: 'Thẩm mỹ Tối giản Chuẩn Học thuật',
      titleEn: 'Academic Minimalist Authority',
      bodyVi:
        'Bảng màu Xanh Navy (#0B192C) kết hợp điểm nhấn Đỏ Son (#C8102E) và nền sáng sạch tạo cảm giác tin cậy ngay trong 3 giây đầu cho phụ huynh, loại bỏ hoàn toàn yếu tố gây nhiễu.',
      bodyEn:
        'Deep Navy (#0B192C) anchored on crisp alabaster with disciplined Crimson (#C8102E) CTAs builds immediate parental trust with zero visual clutter.',
    },
    {
      index: '02',
      titleVi: 'Tối ưu Tốc độ cho Zalo In-App Browser',
      titleEn: 'Zalo In-App Browser Speed & Legibility',
      bodyVi:
        'Typography Be Vietnam Pro chuẩn dấu tiếng Việt cỡ chữ 16px, bố cục một cột mượt trên di động và không phụ thuộc thư viện nặng, đảm bảo tải nhanh khi phụ huynh bấm link từ Zalo.',
      bodyEn:
        'Vietnamese-native Be Vietnam Pro typography at 16px base with lightweight modular bundle ensures instant loading inside Zalo and Messenger mobile browsers.',
    },
    {
      index: '03',
      titleVi: 'Chuyển đổi Thực qua Trải nghiệm AI 24/7',
      titleEn: 'Conversion Through Live 24/7 AI Utility',
      bodyVi:
        'Thay vì chỉ đọc giới thiệu tĩnh, phụ huynh và học sinh trải nghiệm trực tiếp Gia sư AI Socratic và nhận lộ trình học 4 tuần tự động trước khi đặt lịch đánh giá 1-1.',
      bodyEn:
        'Rather than static claims, families test the live Socratic AI Tutor and automated 4-week roadmap firsthand before booking a 1-on-1 diagnostic.',
    },
  ],
  roadmap: [
    {
      step: '01',
      phaseVi: 'Chốt nội dung & Thương hiệu',
      phaseEn: 'Content & Brand Sign-off',
      durationVi: 'Ngày 1 – 2',
      durationEn: 'Day 1 – 2',
      detailVi: 'Cập nhật học phí, hình ảnh lớp học thực tế và danh sách câu hỏi qua trình quản trị CMS tích hợp.',
      detailEn: 'Finalize tuition tiers, authentic classroom photography, and FAQ via the built-in CMS.',
    },
    {
      step: '02',
      phaseVi: 'Kết nối Zalo OA & Quy trình Lead',
      phaseEn: 'Zalo OA & Lead Routing',
      durationVi: 'Ngày 3 – 4',
      durationEn: 'Day 3 – 4',
      detailVi: 'Gắn kênh nhận thông báo đăng ký tự động về Zalo / Google Sheet của đội ngũ tư vấn.',
      detailEn: 'Connect booking submissions directly to Zalo OA notifications and admissions spreadsheets.',
    },
    {
      step: '03',
      phaseVi: 'Tinh chỉnh Giáo án Gia sư AI 24/7',
      phaseEn: '24/7 AI Tutor Pedagogy Tuning',
      durationVi: 'Ngày 5',
      durationEn: 'Day 5',
      detailVi: 'Nạp bộ ví dụ đặc thù theo khối lớp và quy tắc gợi mở Socratic riêng của Toán Học Khai Sáng.',
      detailEn: 'Tune grade-specific Socratic prompts and curriculum guardrails for Toán Học Khai Sáng.',
    },
    {
      step: '04',
      phaseVi: 'Bàn giao Tên miền & Mã nguồn',
      phaseEn: 'Domain Launch & Handover',
      durationVi: 'Ngày 6 – 7',
      durationEn: 'Day 6 – 7',
      detailVi: 'Kiểm thử tốc độ di động, gắn tên miền chính thức và bàn giao toàn quyền sở hữu.',
      detailEn: 'Verify mobile speed, bind production domain, and hand over full repository ownership.',
    },
  ],
  guarantees: [
    {
      titleVi: '100% Quyền sở hữu Mã nguồn & Dữ liệu',
      titleEn: '100% Source Code & Data Ownership',
      detailVi: 'Toàn bộ mã nguồn trên nhánh Git độc lập thuộc quyền sở hữu của khách hàng, không khóa nền tảng.',
      detailEn: 'Complete source repository and lead data belong solely to your organization with zero lock-in.',
    },
    {
      titleVi: 'Bảo mật Khóa API & Dữ liệu Phụ huynh',
      titleEn: 'Server-Side Security & Zero PII Leakage',
      detailVi: 'Khóa AI chạy hoàn toàn ở máy chủ, kiểm tra đầu vào chặt chẽ và không nhúng thông tin cá nhân vào mã nguồn giao diện.',
      detailEn: 'API credentials execute strictly server-side with validated inputs and zero raw PII in client bundles.',
    },
    {
      titleVi: 'Báo giá Minh bạch · Không ép thời gian',
      titleEn: 'Transparent Scope · Calm Decision Process',
      detailVi: 'Không sử dụng đồng hồ đếm ngược giả tạo. Bạn có thể gửi yêu cầu chỉnh sửa hoặc đề xuất triển khai bất kỳ lúc nào.',
      detailEn: 'No artificial urgency timers. Request revisions or a formal implementation proposal on your own timeline.',
    },
  ],
};

export function getUiText(lang: Lang) {
  return {
    nav: {
      method: lang === 'vi' ? 'Phương pháp' : 'Method',
      tutor: lang === 'vi' ? 'Gia sư AI 24/7' : '24/7 AI Tutor',
      programs: lang === 'vi' ? 'Chương trình' : 'Programs',
      faq: lang === 'vi' ? 'Hỏi đáp' : 'FAQ',
      booking: lang === 'vi' ? 'Đăng ký' : 'Book',
      cta: lang === 'vi' ? 'Đặt lịch đánh giá' : 'Book Assessment',
    },
    hero: {
      kicker:
        lang === 'vi'
          ? 'Toán Tư Duy Lớp 4–12 · Đồng hành AI 24/7'
          : 'Grades 4–12 Mathematical Thinking · 24/7 AI Support',
      primaryCta: lang === 'vi' ? 'Đặt lịch đánh giá năng lực 1-1' : 'Book 1-on-1 Diagnostic',
      secondaryCta: lang === 'vi' ? 'Thử Gia sư AI 24/7 ngay' : 'Try 24/7 AI Tutor',
      imageCaptionTitle:
        lang === 'vi'
          ? 'Từ trực giác hình học đến chứng minh chặt chẽ'
          : 'From geometric intuition to rigorous proof',
      imageCaptionMeta:
        lang === 'vi'
          ? 'Phương pháp Socratic · Đánh giá tư duy cá nhân hóa'
          : 'Socratic Pedagogy · Personalized Thinking Diagnostic',
      cmsBtn: lang === 'vi' ? 'Chỉnh sửa nội dung (CMS)' : 'Edit Content (CMS)',
      langLabel: lang === 'vi' ? 'Ngôn ngữ' : 'Language',
    },
    method: {
      kicker: lang === 'vi' ? 'Triết lý đào tạo' : 'Pedagogical Foundation',
      heading:
        lang === 'vi'
          ? 'Giải Toán không phải để thuộc dạng bài, mà để rèn trí tuệ sắc bén'
          : 'Mathematics is not rote pattern matching—it is a discipline of clear thought',
      subhead:
        lang === 'vi'
          ? 'Mỗi giờ học tại Toán Học Khai Sáng kết hợp trực tiếp giữa giáo viên dẫn dắt Socratic và hệ thống AI hỗ trợ học tập 24/7 giúp học sinh làm chủ quá trình tự tư duy.'
          : 'Each session combines live Socratic mentorship with 24/7 AI learning guidance so students take full ownership of how they reason.',
      mentoringCaption:
        lang === 'vi'
          ? 'Giáo viên hướng dẫn phân tích đề trực tiếp 1:6'
          : 'Direct 1:6 problem-analysis mentoring',
      geometryCaption:
        lang === 'vi'
          ? 'Trực quan hóa mô hình hình học và đại số'
          : 'Visualizing geometric and algebraic structure',
    },
    programs: {
      kicker: lang === 'vi' ? 'Chương trình & Học phí minh bạch' : 'Programs & Transparent Tuition',
      heading:
        lang === 'vi'
          ? 'Lộ trình theo từng giai đoạn phát triển tư duy'
          : 'Structured tracks for every stage of mathematical growth',
      subhead:
        lang === 'vi'
          ? 'Mọi chương trình đều bao gồm tài khoản Gia sư AI 24/7, báo cáo tiến độ tuần gửi Zalo phụ huynh và cam kết hoàn học phí trong 2 tuần đầu.'
          : 'Every track includes 24/7 AI Tutor access, weekly Zalo parent progress summaries, and a 2-week full tuition guarantee.',
      selectBtn: lang === 'vi' ? 'Chọn chương trình này' : 'Select this track',
      recommendedLabel: lang === 'vi' ? 'Phổ biến nhất' : 'Most selected',
    },
    proof: {
      kicker: lang === 'vi' ? 'Kết quả thực tế từ học sinh & phụ huynh' : 'Verified Student & Parent Outcomes',
      heading:
        lang === 'vi'
          ? 'Thay đổi rõ ràng từ cách đọc đề đến điểm số kiểm tra'
          : 'Measurable progress from problem framing to exam results',
      photoCaption:
        lang === 'vi'
          ? 'Thói quen tự học độc lập mỗi tối cùng Gia sư AI gợi mở'
          : 'Independent nightly study supported by Socratic AI guidance',
    },
    faq: {
      kicker: lang === 'vi' ? 'Câu hỏi thường gặp' : 'Frequently Asked Questions',
      heading:
        lang === 'vi'
          ? 'Giải đáp chi tiết trước khi đăng ký đánh giá'
          : 'Clear answers before scheduling your assessment',
    },
    footer: {
      mission:
        lang === 'vi'
          ? 'Dạy học, dạy kỹ năng, khai sáng trí tuệ thông qua việc giải Toán.'
          : 'Teaching concepts, building skills, and illuminating intellect through mathematics.',
      privacy:
        lang === 'vi'
          ? 'Cam kết bảo mật thông tin phụ huynh & học sinh · Không hiển thị dữ liệu cá nhân công khai.'
          : 'Family privacy protected · Zero raw personal data exposed in client code.',
      subdomainLabel: lang === 'vi' ? 'Cổng triển khai:' : 'Live deployment:',
      cmsLink: lang === 'vi' ? 'Mở trình quản trị CMS' : 'Open CMS Editor',
    },
  };
}
