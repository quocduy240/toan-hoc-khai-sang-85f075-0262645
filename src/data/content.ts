import type { CmsData, Lang } from '../types/app';

export const BRAND_CONFIG = {
  name: 'Toán Học Khai Sáng',
  shortName: 'TKS',
  domain: 'toankhaisang.app',
  origin: 'https://toankhaisang.app',
  sloganVi: 'Trao Trí Thức - Gửi Yêu Thương',
  sloganEn: 'Trao Trí Thức - Gửi Yêu Thương · Sharing Knowledge, Sending Love',
  philosophyVi: 'Khai sáng cho trẻ - Hạnh phúc của thầy.',
  philosophyEn: 'Enlightening the child — The joy of the teacher.',
} as const;

export const ASSET_IMAGES = {
  hero: '/src/assets/images/hero_math_enlightenment_1795450211239.jpg',
  mentoring: '/src/assets/images/method_socratic_mentoring_1795450213154.jpg',
  geometry: '/src/assets/images/geometry_visual_model_1795450210364.jpg',
  studentFocus: '/src/assets/images/student_study_focus_1795450212263.jpg',
} as const;

export const FALLBACK_CMS: CmsData = {
  brandName: BRAND_CONFIG.name,
  brandShortName: BRAND_CONFIG.shortName,
  domain: BRAND_CONFIG.domain,
  sloganVi: BRAND_CONFIG.sloganVi,
  sloganEn: BRAND_CONFIG.sloganEn,
  philosophyVi: BRAND_CONFIG.philosophyVi,
  philosophyEn: BRAND_CONFIG.philosophyEn,
  announcementVi: 'TKS · toankhaisang.app · Trao Trí Thức - Gửi Yêu Thương · Khai sáng cho trẻ - Hạnh phúc của thầy',
  announcementEn: 'TKS · toankhaisang.app · Sharing Knowledge, Sending Love · Enlightening the child — The joy of the teacher',
  heroHeadlineVi: 'Khai sáng trí tuệ qua từng bước giải Toán',
  heroHeadlineEn: 'Awaken clear thinking through every mathematical proof',
  heroSubheadVi:
    'Triết lý TKS: "Khai sáng cho trẻ - Hạnh phúc của thầy." Chúng tôi ứng dụng lý thuyết Vùng phát triển gần (ZPD) của Vygotsky cùng lớp học đa bảng tương tác và Gia sư AI Socratic 24/7 cho học sinh lớp 4–12.',
  heroSubheadEn:
    'TKS Philosophy: "Enlightening the child — The joy of the teacher." We apply Vygotsky’s Zone of Proximal Development (ZPD) with interactive multi-board classrooms and a 24/7 Socratic AI Math Tutor for grades 4–12.',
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
      certificate: {
        code: 'THKS-C01',
        titleVi: 'Chứng chỉ Tư duy Số học & Mô hình Trực quan',
        titleEn: 'Certificate in Number Sense & Visual Modeling',
        criteriaVi: 'Hoàn thành 80% chuyên đề Sơ đồ đoạn thẳng & bài đánh giá tư duy cuối khóa',
        criteriaEn: '80% bar-modeling mastery & end-of-term reasoning capstone',
      },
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
      certificate: {
        code: 'THKS-C02',
        titleVi: 'Chứng chỉ Chứng minh Hình học & Đại số Độc lập',
        titleEn: 'Certificate in Independent Proof & Core Algebra',
        criteriaVi: 'Tự lập dàn ý phân tích ngược 5 dạng Hình học phẳng & không mắc lỗi điều kiện',
        criteriaEn: 'Mastery of 5 backward-chaining proof patterns & zero domain omissions',
      },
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
      certificate: {
        code: 'THKS-C03',
        titleVi: 'Chứng chỉ Tư duy Giải tích & Vận dụng Cao',
        titleEn: 'Certificate in Visual Calculus & Advanced Solving',
        criteriaVi: 'Đạt chuẩn tốc độ 90 phút & giải trình bản chất đồ thị Hàm số · Oxyz · Tích phân',
        criteriaEn: '90-minute exam pacing & conceptual mastery across Calculus & 3D Geometry',
      },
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
      certificate: {
        code: 'THKS-C04',
        titleVi: 'Chứng chỉ Danh dự Tư duy Toán học Chuyên sâu',
        titleEn: 'Honors Credential in Advanced Mathematical Reasoning',
        criteriaVi: 'Hoàn thành hồ sơ tự chứng minh chuyên đề & bảo vệ lập luận trước Hội đồng học thuật',
        criteriaEn: 'Original proof portfolio defense with the Academic Mentoring Council',
      },
    },
  ],
  faqs: [
    {
      id: 'faq-socratic',
      questionVi: 'Gia sư AI 24/7 có làm học sinh ỷ lại và chép sẵn lời giải không?',
      questionEn: 'Will the 24/7 AI Tutor make students lazy by giving away final answers?',
      answerVi:
        'Hoàn toàn không. Gia sư AI của Toán Học Khai Sáng áp dụng thang gợi mở 3 nấc Socratic: Nấc 1 chỉ phân tích giả thiết, Nấc 2 gợi ý chiến lược hoặc đường phụ, và chỉ mở Nấc 3 kiểm chứng lời giải sau khi học sinh đã tự suy nghĩ.',
      answerEn:
        'No. Our 24/7 AI Tutor enforces a 3-tier Socratic ladder: Tier 1 extracts givens, Tier 2 hints at strategy or auxiliary lines, and Tier 3 confirms the full proof only after the student engages.',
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
  articles: [
    {
      id: 'art-backward-geometry',
      slug: 'ky-thuat-phan-tich-nguoc-trong-chung-minh-hinh-hoc-thcs',
      categoryVi: 'Phương pháp Hình học',
      categoryEn: 'Geometry Pedagogy',
      titleVi: 'Kỹ thuật phân tích ngược: Xóa bỏ nỗi sợ câu Hình học cuối đề',
      titleEn: 'Backward Chaining: Removing Anxiety from Complex Geometry Proofs',
      excerptVi:
        'Vì sao học sinh thường bế tắc khi nhìn hình vẽ quá nhiều đường? Cách đặt câu hỏi ngược từ điều phải chứng minh giúp tự phát hiện tam giác đồng dạng và đường phụ.',
      excerptEn:
        'Why students stall when diagrams look crowded—and how reasoning backward from the target theorem reveals hidden similar triangles and auxiliary lines.',
      bodyVi: [
        'Phần lớn học sinh THCS tiếp cận bài chứng minh Hình học theo chiều xuôi: đọc giả thiết rồi cố thử mọi tính chất rời rạc hy vọng chạm đúng kết luận. Cách làm này nhanh chóng gây quá tải trí nhớ khi hình có từ 4 đường thẳng giao nhau trở lên.',
        'Tại Toán Học Khai Sáng, học sinh rèn quy tắc phân tích ngược 3 tầng: (1) Viết rõ đích cần chứng minh ở đáy sơ đồ, (2) Liệt kê tối đa 2 tiêu chuẩn trực tiếp dẫn tới đích đó (ví dụ: hai góc bằng nhau hoặc tứ giác nội tiếp), (3) Đối chiếu ngược lên giả thiết để tìm mắt xích còn thiếu.',
        'Khi thực hành đều đặn 10 phút mỗi tối cùng Gia sư AI Socratic, học sinh dần hình thành phản xạ nhìn cấu trúc thay vì học thuộc bài giải mẫu.',
      ],
      bodyEn: [
        'Most secondary students attack geometry proofs forward from givens, trying unrelated facts and hoping to stumble onto the conclusion. That creates cognitive overload as soon as four or more lines intersect.',
        'At Toán Học Khai Sáng, students practice 3-layer backward chaining: state the goal at the base, list at most two direct conditions that imply it, and trace upward to locate the missing bridge from givens.',
        'Practicing 10 minutes nightly with our Socratic AI Tutor builds structural vision rather than rote memorization.',
      ],
      readMinutes: 4,
      publishedDate: '2026-11-20',
      source: 'editorial',
    },
    {
      id: 'art-socratic-vs-copy',
      slug: 'vi-sao-chep-loi-giai-mau-khien-hoc-sinh-mat-goc-toan',
      categoryVi: 'Tư duy Học tập',
      categoryEn: 'Learning Science',
      titleVi: 'Bẫy "ảo giác hiểu bài" khi xem lời giải mẫu quá sớm',
      titleEn: 'The Illusion of Competence: Why Peeking at Solutions Too Early Backfires',
      excerptVi:
        'Đọc lời giải sẵn mang lại cảm giác hiểu ngay lập tức, nhưng não bộ chưa từng thực hiện bước tự chọn hướng đi. Đây là nguyên nhân chính khiến con vào phòng thi bị trống rỗng.',
      excerptEn:
        'Reading a worked solution feels clear in the moment, yet the brain skips decision-making—explaining why students go blank during exams.',
      bodyVi: [
        'Trong khoa học nhận thức, hiện tượng đọc lời giải và gật gù "à, dễ mà" được gọi là ảo giác thành thạo (illusion of competence). Học sinh nhận diện được bước biến đổi đúng khi có sẵn trước mắt, nhưng không rèn được năng lực khởi tạo bước đầu tiên.',
        'Một gợi ý tốt chỉ nên mở khóa đúng 15% nút thắt: ví dụ hỏi "biểu thức dưới dấu căn cần điều kiện gì trước khi bình phương hai vế?". Chính khoảng dừng suy nghĩ 30 giây ấy tạo nên kết nối thần kinh bền vững.',
        'Đó là lý do Gia sư AI 24/7 của chúng tôi khóa tính năng đưa đáp án ngay ở lượt đầu, giữ nguyên niềm vui tự phát hiện của học sinh.',
      ],
      bodyEn: [
        'Cognitive science calls nodding along to a worked solution the illusion of competence: students recognize valid algebra passively without training the executive decision of where to start.',
        'An effective hint unlocks only the immediate bottleneck—such as asking what domain constraint must hold before squaring both sides. That 30-second struggle builds durable mastery.',
        'For this reason, our 24/7 Socratic AI refuses to dump full answers on turn one, preserving the joy of discovery.',
      ],
      readMinutes: 5,
      publishedDate: '2026-11-16',
      source: 'editorial',
    },
    {
      id: 'art-bar-model',
      slug: 'so-do-doan-thang-cau-noi-tu-so-hoc-len-dai-so',
      categoryVi: 'Toán Tiểu học & Chuyển cấp',
      categoryEn: 'Primary to Secondary Bridge',
      titleVi: 'Sơ đồ đoạn thẳng: Cầu nối trực quan từ Số học lớp 5 lên Đại số lớp 6',
      titleEn: 'Bar Modeling: The Visual Bridge from Grade 5 Arithmetic to Algebra',
      excerptVi:
        'Trước khi làm quen với ẩn số x, học sinh lớp 4–5 cần thấy được quan hệ đại lượng qua độ dài đoạn thẳng để không bị sốc khi bước vào phương trình bậc nhất.',
      excerptEn:
        'Before introducing abstract variable x, upper-primary students internalize quantitative balance through bar lengths so algebra feels natural.',
      bodyVi: [
        'Nhiều học sinh học tốt tính nhẩm ở tiểu học nhưng lại hụt hơi khi lên lớp 6 vì chuyển đột ngột sang ký hiệu chữ cái x, y trừu tượng.',
        'Sơ đồ đoạn thẳng biến những câu chữ phức tạp như "nhiều hơn 4 đơn vị sau khi chuyển 6 viên" thành các thanh dài ngắn có thể so sánh bằng mắt thường. Mỗi đoạn bằng nhau chính là tiền thân trực quan của ẩn số x trong Đại số.',
        'Chỉ cần 4 tuần rèn thói quen vẽ sơ đồ trước khi đặt phép tính, học sinh tự tin xử lý cả bài toán chuyển động lẫn tỉ số phần trăm.',
      ],
      bodyEn: [
        'Many strong primary mental-math students stumble in Grade 6 when abstract variables x and y appear abruptly.',
        'Bar models turn dense word problems into visual proportional segments—each equal bar serves as a concrete prototype for algebraic variable x.',
        'Four weeks of sketching bar models before calculating prepares students smoothly for equations, ratios, and rate problems.',
      ],
      readMinutes: 4,
      publishedDate: '2026-11-12',
      source: 'editorial',
    },
  ],
  faculty: [
    {
      id: 'mentor-1',
      name: 'ThS. Trần Minh Quân',
      roleVi: 'Giám đốc Học thuật · Chuyên gia Hình học & Sư phạm ZPD',
      roleEn: 'Academic Director · Geometry & ZPD Pedagogy Lead',
      credentialsVi: '12 năm bồi dưỡng HSG & luyện thi Chuyên Toán · Cựu giảng viên Toán ứng dụng',
      credentialsEn: '12 years Olympiad & specialized Math mentoring · Applied Math Lecturer',
      focusVi: 'Hình học phẳng THCS, Tư duy chứng minh phân tích ngược, Điều phối đa bảng ZPD',
      focusEn: 'Secondary Geometry, Backward-Chaining Proofs, Multi-Board ZPD Facilitation',
      philosophyVi:
        '“Khai sáng cho trẻ - Hạnh phúc của thầy. Một câu hỏi đặt đúng trong Vùng phát triển gần có giá trị gấp mười lần một trang lời giải chép sẵn.”',
      philosophyEn:
        '“Enlightening the child — The joy of the teacher. One well-timed ZPD question is worth ten pages of copied solutions.”',
    },
    {
      id: 'mentor-2',
      name: 'Cô Nguyễn Lan Hương',
      roleVi: 'Trưởng nhóm Nền tảng Tiểu học & Chuyển cấp (Lớp 4–7)',
      roleEn: 'Head of Primary & Transition Foundations (Grades 4–7)',
      credentialsVi: '9 năm đào tạo Toán tư duy Singapore & phương pháp Sơ đồ đoạn thẳng',
      credentialsEn: '9 years specializing in Visual Bar Modeling & Number Sense',
      focusVi: 'Số học tư duy, Sơ đồ đoạn thẳng, Cầu nối Số học – Đại số lớp 5–7',
      focusEn: 'Number Sense, Bar Modeling, Arithmetic-to-Algebra Bridge (Grades 5–7)',
      philosophyVi:
        '“Không có học sinh nào dốt Toán bẩm sinh; các con chỉ cần một chiếc cầu giàn giáo trực quan trước khi bước vào ký hiệu trừu tượng.”',
      philosophyEn:
        '“No child is born bad at math—they simply need a visual scaffold before stepping into abstract symbols.”',
    },
    {
      id: 'mentor-3',
      name: 'Thầy Phạm Đức Nghĩa',
      roleVi: 'Chuyên gia Giải tích & Luyện thi THPT Quốc gia (Lớp 10–12)',
      roleEn: 'Senior Calculus & National Exam Coach (Grades 10–12)',
      credentialsVi: '10 năm huấn luyện Khối A00/A01 · Tác giả bản đồ tư duy Hàm số & Oxyz',
      credentialsEn: '10 years STEM exam coaching · Author of Visual Calculus & 3D Geometry maps',
      focusVi: 'Hàm số – Đạo hàm, Hình học Oxyz, Liên thông kiến thức Đại số 9–12',
      focusEn: 'Functions & Derivatives, 3D Geometry, Cross-Grade Algebra Mastery',
      philosophyVi:
        '“Bấm máy tính giúp nhanh ở câu dễ, nhưng chỉ tư duy bản chất đồ thị và lập luận ZPD mới giúp học sinh chinh phục chắc chắn ngưỡng 9+.”',
      philosophyEn:
        '“Calculator shortcuts solve routine items, but structural graph intuition wins top-tier 9+ problems.”',
    },
  ],
  seo: {
    metaTitle: 'Toán Học Khai Sáng — Trao Trí Thức - Gửi Yêu Thương',
    metaDescription:
      'Toán Học Khai Sáng (toankhaisang.app) — Trao Trí Thức - Gửi Yêu Thương. Dạy Toán tư duy lớp 4–12, rèn kỹ năng tự giải quyết vấn đề cùng Gia sư AI 24/7.',
    keywords: [
      'toankhaisang.app',
      'toán học khai sáng',
      'trao trí thức gửi yêu thương',
      'dạy toán tư duy',
      'gia sư ai toán 24/7',
      'chứng minh hình học thcs',
    ],
    schemaType: 'EducationalOrganization',
    schemaSummary:
      'Structured JSON-LD chính thức tại https://toankhaisang.app cho tổ chức giáo dục Toán Học Khai Sáng (Trao Trí Thức - Gửi Yêu Thương).',
    lastOptimizedAt: '2026-11-23T08:30:00.000Z',
  },
  promotion: {
    active: true,
    headlineVi: 'Ưu đãi học kỳ mới: Tặng 100% buổi đánh giá tư duy 1-1 & 14 ngày trải nghiệm Gia sư AI 24/7',
    headlineEn: 'New Term Offer: Complimentary 1-on-1 Thinking Diagnostic & 14-Day 24/7 AI Tutor Pass',
    detailVi:
      'Áp dụng cho học sinh lớp 4–12 đăng ký đánh giá đầu vào trong tháng này. Cam kết hoàn 100% học phí còn lại trong 2 tuần đầu nếu chưa phù hợp.',
    detailEn:
      'Available for grades 4–12 booking an entry diagnostic this month, backed by our 2-week full tuition refund guarantee.',
    validUntil: '31/12/2026',
  },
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
    contextVi: 'Đọc ảnh đề bài & gợi mở 3 nấc mọi khung giờ',
    contextEn: 'Photo reading & 3-tier guided hints anytime',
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
    contextVi: 'Cam kết hoàn 100% học phí còn lại trong 2 tuần đầu',
    contextEn: 'Backed by a 2-week full tuition refund guarantee',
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
      'Nút thắt thường xuất hiện lúc 9 giờ tối khi con tự làm bài tập. Gia sư AI Socratic đọc được ảnh chụp đề bài và gợi mở theo thang 3 nấc để con tự vỡ òa.',
    descEn:
      'Roadblocks happen at 9 PM during homework. Our Socratic AI reads problem photos and guides via a 3-tier ladder so students achieve real breakthroughs.',
  },
];

export const COMPARISON_ROWS = [
  {
    dimensionVi: 'Khi gặp bài toán lạ trên phòng thi',
    dimensionEn: 'When facing an unfamiliar exam problem',
    roteVi: 'Hoảng sợ vì không khớp 1 trong 30 dạng bài mẫu đã học thuộc.',
    roteEn: 'Freezes because it does not match memorized template patterns.',
    enlightenedVi: 'Bình tĩnh tách giả thiết, đặt câu hỏi ngược từ đích và tự dựng lộ trình giải.',
    enlightenedEn: 'Calmly isolates givens, backward-chains from the goal, and builds a proof.',
  },
  {
    dimensionVi: 'Cách học công thức & định lý',
    dimensionEn: 'How formulas and theorems are learned',
    roteVi: 'Chép công thức đóng khung, thay số máy móc — quên sạch sau 2 tuần.',
    roteEn: 'Copies boxed formulas mechanically—forgets them within two weeks.',
    enlightenedVi: 'Trực quan hóa bằng đồ thị / hình vẽ để hiểu vì sao công thức đúng.',
    enlightenedEn: 'Visualizes graphs and geometry to understand why every formula holds.',
  },
  {
    dimensionVi: 'Lúc 9h tối bị vướng bài tập về nhà',
    dimensionEn: 'Stuck on homework at 9 PM',
    roteVi: 'Lên mạng tìm lời giải sẵn chép vào vở, tạo "ảo giác đã hiểu".',
    roteEn: 'Copies online answer keys, reinforcing the illusion of understanding.',
    enlightenedVi: 'Chụp ảnh bài gửi Gia sư AI 24/7 mở từng nấc gợi ý 1 → 2 → 3 để tự làm ra.',
    enlightenedEn: 'Uploads photo to 24/7 AI Tutor and unlocks Tier 1 → 2 → 3 hints independently.',
  },
  {
    dimensionVi: 'Phụ huynh theo sát sự tiến bộ của con',
    dimensionEn: 'Parental visibility into weekly growth',
    roteVi: 'Chỉ biết điểm số cuối kỳ khi lỗ hổng đã kéo dài nhiều tháng.',
    roteEn: 'Learns about gaps only after poor end-of-term grades arrive.',
    enlightenedVi: 'Nhận báo cáo tiến độ ngắn gọn mỗi tuần qua Zalo theo từng kỹ năng tư duy.',
    enlightenedEn: 'Receives structured weekly Zalo progress snapshots by reasoning skill.',
  },
];

export const FACULTY_PROFILES = [
  {
    id: 'mentor-1',
    initials: 'MQ',
    name: 'ThS. Trần Minh Quân',
    roleVi: 'Giám đốc Học thuật · Chuyên gia Hình học & Sư phạm Socratic',
    roleEn: 'Academic Director · Geometry & Socratic Pedagogy Lead',
    credentialsVi: '12 năm bồi dưỡng HSG & luyện thi Chuyên Toán · Cựu giảng viên Toán ứng dụng',
    credentialsEn: '12 years Olympiad & specialized Math mentoring · Applied Math Lecturer',
    philosophyVi:
      '“Một câu hỏi đặt đúng lúc có giá trị gấp mười lần một trang lời giải chép sẵn. Nhiệm vụ của người thầy là giữ cho học sinh khoảnh khắc tự vỡ òa.”',
    philosophyEn:
      '“One well-timed question is worth ten pages of copied solutions. A teacher’s role is to protect the student’s moment of discovery.”',
  },
  {
    id: 'mentor-2',
    initials: 'LH',
    name: 'Cô Nguyễn Lan Hương',
    roleVi: 'Trưởng nhóm Nền tảng Tiểu học & Chuyển cấp (Lớp 4–7)',
    roleEn: 'Head of Primary & Transition Foundations (Grades 4–7)',
    credentialsVi: '9 năm đào tạo Toán tư duy Singapore & phương pháp Sơ đồ đoạn thẳng',
    credentialsEn: '9 years specializing in Visual Bar Modeling & Number Sense',
    philosophyVi:
      '“Không có học sinh nào dốt Toán bẩm sinh; các con chỉ bị đẩy vào ký hiệu trừu tượng trước khi được nhìn thấy Toán bằng hình ảnh trực quan.”',
    philosophyEn:
      '“No child is born bad at math—they are simply pushed into abstract symbols before seeing mathematics visually.”',
  },
  {
    id: 'mentor-3',
    initials: 'ĐN',
    name: 'Thầy Phạm Đức Nghĩa',
    roleVi: 'Chuyên gia Giải tích & Luyện thi THPT Quốc gia (Lớp 10–12)',
    roleEn: 'Senior Calculus & National Exam Coach (Grades 10–12)',
    credentialsVi: '10 năm huấn luyện Khối A00/A01 · Tác giả hệ thống bản đồ tư duy Hàm số & Oxyz',
    credentialsEn: '10 years STEM exam coaching · Author of Visual Calculus & 3D Geometry maps',
    philosophyVi:
      '“Bấm máy tính giúp nhanh ở câu dễ, nhưng chỉ tư duy bản chất đồ thị và lập luận mới giúp học sinh chinh phục chắc chắn ngưỡng 9+.”',
    philosophyEn:
      '“Calculator shortcuts solve routine items, but only structural graph intuition wins top-tier 9+ problems.”',
  },
];

export const ZALO_WEEKLY_REPORT_SAMPLE = {
  weekLabelVi: 'Tuần 08 · Học kỳ I (Gửi tự động qua Zalo OA)',
  weekLabelEn: 'Week 08 · Term I (Automated Zalo OA Parent Digest)',
  studentLabelVi: 'Học sinh minh họa: Minh Khôi · Lớp 8A · Chương trình 02',
  studentLabelEn: 'Sample Student: Minh Khoi · Grade 8A · Track 02',
  metrics: [
    { labelVi: 'Tự lập dàn ý', labelEn: 'Proof framing', value: '88%', delta: '+14%' },
    { labelVi: 'Tự giải tại nhà (AI 24/7)', labelEn: 'Home AI practice', value: '14 bài', delta: 'Nấc 1–2' },
    { labelVi: 'Kiểm soát điều kiện', labelEn: 'Domain checks', value: '9 / 10', delta: 'Ổn định' },
  ],
  strengthVi:
    'Con đã chủ động vẽ ngược sơ đồ tìm tam giác đồng dạng trong 3/4 bài Hình học tuần này mà không cần thầy nhắc kẻ đường phụ.',
  strengthEn:
    'Independently sketched backward similarity diagrams on 3 out of 4 geometry proofs this week without prompting.',
  focusNextVi:
    'Cần rèn thêm bước kiểm tra điều kiện mẫu khác 0 trước khi khử mẫu ở phương trình chứa ẩn ở mẫu (đã giao 4 bài luyện nhẹ trên Gia sư AI).',
  focusNextEn:
    'Reinforce checking non-zero denominator constraints before clearing fractions (4 light drills queued in 24/7 AI Tutor).',
};

export type OutcomeLevel = 'primary' | 'secondary' | 'highschool';

export interface OutcomeStory {
  id: string;
  index: string;
  level: OutcomeLevel;
  initials: string;
  student: string;
  grade: string;
  contextVi: string;
  contextEn: string;
  metricVi: string;
  metricEn: string;
  durationVi: string;
  durationEn: string;
  beforeVi: string;
  beforeEn: string;
  afterVi: string;
  afterEn: string;
  methodAppliedVi: string;
  methodAppliedEn: string;
  aiSessionsVi: string;
  aiSessionsEn: string;
  trackId: string;
  trackTitleVi: string;
  trackTitleEn: string;
  certificateCode: string;
  quoteVi: string;
  quoteEn: string;
}

export const OUTCOME_STORIES: OutcomeStory[] = [
  {
    id: 'story-1',
    index: '01',
    level: 'secondary',
    initials: 'MK',
    student: 'Nguyễn Minh Khôi',
    grade: 'Lớp 9',
    contextVi: 'Học sinh lớp 9 · Trường THCS Lê Quý Đôn',
    contextEn: 'Grade 9 Student · Le Quy Don Secondary School',
    metricVi: 'Từ 6.2 lên 9.0 Toán trong 1 học kỳ',
    metricEn: '6.2 to 9.0 Math score in 1 semester',
    durationVi: '12 tuần theo lộ trình',
    durationEn: '12-week guided track',
    beforeVi: '6.2 điểm · Bỏ trắng câu Hình học cuối đề',
    beforeEn: '6.2 avg · Left final geometry proofs blank',
    afterVi: '9.0 điểm · Tự lập dàn ý phân tích ngược trọn vẹn',
    afterEn: '9.0 avg · Independent backward-chaining proofs',
    methodAppliedVi:
      'Luyện 7 kỹ thuật vẽ đường phụ trong lớp 1:6 kết hợp 10 phút gợi mở Nấc 1–2 mỗi tối cùng Gia sư AI 24/7.',
    methodAppliedEn:
      'Mastered 7 auxiliary-line techniques in 1:6 mentoring plus 10 nightly minutes on Tier 1–2 Socratic AI hints.',
    aiSessionsVi: '5 buổi / tuần',
    aiSessionsEn: '5 sessions / wk',
    trackId: 'secondary-mastery',
    trackTitleVi: 'Đại số Bản chất & Chứng minh Hình học',
    trackTitleEn: 'Core Algebra & Geometric Proof Mastery',
    certificateCode: 'THKS-C02',
    quoteVi:
      'Trước đây cứ gặp bài Hình học câu c là em bỏ trắng vì không biết kẻ thêm đường nào. Sau 10 tuần học kỹ thuật phân tích ngược và hỏi Gia sư AI mỗi tối, em đã tự chứng minh trọn vẹn đề thi thử vào lớp 10.',
    quoteEn:
      'I used to leave complex geometry proofs completely blank. After 10 weeks practicing backward analysis and using the 24/7 AI Tutor at night, I solved the full high-school entrance mock exam independently.',
  },
  {
    id: 'story-2',
    index: '02',
    level: 'secondary',
    initials: 'TH',
    student: 'Chị Trần Thu Hà',
    grade: 'Lớp 6',
    contextVi: 'Phụ huynh bé Gia Hân (Lớp 6)',
    contextEn: 'Parent of Gia Han (Grade 6)',
    metricVi: 'Chủ động tự học 45 phút mỗi tối',
    metricEn: '45 minutes of self-directed study nightly',
    durationVi: '8 tuần chuyển cấp',
    durationEn: '8-week transition',
    beforeVi: 'Sợ bài lời văn lạ · Dễ nản khi không có bài mẫu',
    beforeEn: 'Anxious on new word problems · Needed templates',
    afterVi: 'Tự học 45 phút/tối · Tự vẽ sơ đồ đoạn thẳng',
    afterEn: '45 min/night self-study · Independent bar models',
    methodAppliedVi:
      'Biểu diễn quan hệ đại lượng bằng sơ đồ trực quan và theo dõi tiến độ mỗi Chủ nhật qua báo cáo Zalo tự động.',
    methodAppliedEn:
      'Visualized word problems through bar modeling paired with automated Sunday parent progress digests via Zalo.',
    aiSessionsVi: '4 buổi / tuần',
    aiSessionsEn: '4 sessions / wk',
    trackId: 'foundation-number',
    trackTitleVi: 'Nền tảng Tư duy Số học & Logic',
    trackTitleEn: 'Number Sense & Logical Foundations',
    certificateCode: 'THKS-C01',
    quoteVi:
      'Điều tôi hài lòng nhất không chỉ là điểm kiểm tra tăng, mà là con không còn khóc mỗi khi gặp bài lạ. Gia sư AI không cho đáp án sẵn nên con rèn được tính kiên nhẫn và rất tự hào khi tự tìm ra lời giải.',
    quoteEn:
      'What matters most to me is not only higher test scores, but that my daughter no longer panics on new problems. Because the AI guides without giving answers away, she built genuine patience.',
  },
  {
    id: 'story-3',
    index: '03',
    level: 'highschool',
    initials: 'HB',
    student: 'Lê Hoàng Bách',
    grade: 'Lớp 12',
    contextVi: 'Học sinh lớp 12 · Mục tiêu Khối A00',
    contextEn: 'Grade 12 Student · STEM University Track',
    metricVi: 'Đạt 9.2 điểm thi thử THPT Quốc gia',
    metricEn: 'Scored 9.2 on National Mock Exam',
    durationVi: '14 tuần luyện bản chất',
    durationEn: '14-week conceptual sprint',
    beforeVi: '7.4 điểm · Phụ thuộc mẹo bấm máy, thiếu thời gian',
    beforeEn: '7.4 avg · Relied on calculator tricks, ran out of time',
    afterVi: '9.2 điểm thi thử · Rút ngắn 20 phút làm bài',
    afterEn: '9.2 mock score · Cut 20 minutes off exam pacing',
    methodAppliedVi:
      'Hệ thống hóa bản chất đồ thị Hàm số và Oxyz, kết hợp phân tích nguyên nhân sai lầm tư duy ngay sau từng đề thi thử.',
    methodAppliedEn:
      'Systematized visual Functions & 3D Geometry intuition with root-cause error analysis after every mock exam.',
    aiSessionsVi: '6 buổi / tuần',
    aiSessionsEn: '6 sessions / wk',
    trackId: 'highschool-calculus',
    trackTitleVi: 'Tư duy Giải tích & Luyện thi THPT Quốc gia',
    trackTitleEn: 'Calculus Thinking & National Exam Mastery',
    certificateCode: 'THKS-C03',
    quoteVi:
      'Nhờ hiểu rõ bản chất biến thiên hàm số và hình học không gian thay vì học thuộc 50 dạng bấm máy, em rút ngắn được 20 phút làm bài và đủ thời gian xử lý chắc chắn các câu vận dụng cao.',
    quoteEn:
      'Understanding calculus behavior visually instead of memorizing 50 calculator tricks cut 20 minutes off my exam time and gave me clarity for top-tier problems.',
  },
  {
    id: 'story-4',
    index: '04',
    level: 'primary',
    initials: 'BA',
    student: 'Phạm Bảo An',
    grade: 'Lớp 5',
    contextVi: 'Học sinh lớp 5 · Chuẩn bị chuyển cấp THCS',
    contextEn: 'Grade 5 Student · Secondary Transition Cohort',
    metricVi: 'Đạt 9.5 điểm Toán cuối kỳ · Hết sợ toán lời văn',
    metricEn: '9.5 term score · Confident on word problems',
    durationVi: '10 tuần nền tảng',
    durationEn: '10-week foundation track',
    beforeVi: '6.8 điểm · Hay nhầm phép tính ở bài toán tỉ số',
    beforeEn: '6.8 avg · Frequently confused ratio word problems',
    afterVi: '9.5 điểm · Tự tóm tắt đề bằng sơ đồ đoạn thẳng',
    afterEn: '9.5 avg · Independently models ratios with bars',
    methodAppliedVi:
      'Thực hành mô hình hóa trực quan Sơ đồ đoạn thẳng trước khi tính toán và luyện kiểm tra ngược đáp số cùng Gia sư AI.',
    methodAppliedEn:
      'Practiced visual Bar Modeling prior to arithmetic operations with nightly AI-guided answer verification.',
    aiSessionsVi: '4 buổi / tuần',
    aiSessionsEn: '4 sessions / wk',
    trackId: 'foundation-number',
    trackTitleVi: 'Nền tảng Tư duy Số học & Logic',
    trackTitleEn: 'Number Sense & Logical Foundations',
    certificateCode: 'THKS-C01',
    quoteVi:
      'Trước kia nhìn bài toán có hai đoạn văn là con rối không biết cộng hay trừ. Từ khi cô dạy vẽ thanh đoạn thẳng, con thấy rõ ngay phần bằng nhau và tự giải được cả bài chuyển động khó.',
    quoteEn:
      'I used to get lost reading two-paragraph word problems. Once my teacher showed me how to draw bar segments, the equal parts jumped right out and even motion problems became clear.',
  },
];

export const STUDIO_COMPANION_DATA = {
  rationales: [
    {
      index: '01',
      titleVi: 'Thẩm mỹ Tối giản Chuẩn Học thuật',
      titleEn: 'Academic Minimalist Authority',
      bodyVi:
        'Bảng màu Xanh Navy (#0F2D52) kết hợp điểm nhấn Đỏ Thẫm (#C8102E) và nền sáng sạch tạo cảm giác tin cậy ngay trong 3 giây đầu cho phụ huynh, loại bỏ hoàn toàn yếu tố gây nhiễu.',
      bodyEn:
        'Deep Navy (#0F2D52) anchored on crisp alabaster with disciplined Crimson (#C8102E) CTAs builds immediate parental trust with zero visual clutter.',
    },
    {
      index: '02',
      titleVi: 'Tối ưu Tốc độ cho Zalo In-App Browser',
      titleEn: 'Zalo In-App Browser Speed & Legibility',
      bodyVi:
        'Typography Be Vietnam Pro chuẩn dấu tiếng Việt cỡ chữ 16px, bố cục tối ưu di động và không phụ thuộc thư viện nặng, đảm bảo tải nhanh khi phụ huynh bấm link từ Zalo.',
      bodyEn:
        'Vietnamese-native Be Vietnam Pro typography at 16px base with lightweight modular bundle ensures instant loading inside Zalo and Messenger mobile browsers.',
    },
    {
      index: '03',
      titleVi: 'Chuyển đổi Thực qua Trải nghiệm Sư phạm',
      titleEn: 'Conversion Through Live Pedagogical Proof',
      bodyVi:
        'Thay vì chỉ quảng cáo tĩnh, phụ huynh và học sinh thử ngay Test tư duy 3 câu, tải ảnh đề bài cho Gia sư AI 24/7 và kéo mô phỏng đồ thị trước khi đặt lịch đánh giá 1-1.',
      bodyEn:
        'Instead of static claims, families try the 3-question diagnostic, photo-based 24/7 AI Tutor, and visual math simulator before booking a 1-on-1 assessment.',
    },
  ],
  roadmap: [
    {
      step: '01',
      phaseVi: 'Tuần 1 · Khóa nội dung & Thương hiệu',
      phaseEn: 'Week 1 · Content & Brand Lock',
      durationVi: 'Ngày 1 – 7',
      durationEn: 'Days 1 – 7',
      detailVi: 'Chốt học phí, hồ sơ giảng viên, hình ảnh lớp học thật và tư vấn đăng ký tên miền riêng (`.vn` / `.com`).',
      detailEn: 'Finalize tuition tiers, faculty bios, real classroom photography, and domain registration.',
    },
    {
      step: '02',
      phaseVi: 'Tuần 2 · Kết nối CMS, Zalo OA & Lead',
      phaseEn: 'Week 2 · CMS, Zalo OA & Lead Routing',
      durationVi: 'Ngày 8 – 14',
      durationEn: 'Days 8 – 14',
      detailVi: 'Đồng bộ đăng ký đặt lịch 1-1 tự động báo về Zalo OA / Google Sheet và hoàn thiện kho bài viết SEO nền tảng.',
      detailEn: 'Wire 1-on-1 booking notifications to Zalo OA / CRM sheets and publish foundational SEO articles.',
    },
    {
      step: '03',
      phaseVi: 'Tuần 3 · Tinh chỉnh Gia sư AI 24/7 & Auto-Pilot',
      phaseEn: 'Week 3 · 24/7 AI Tutor & Auto-Pilot Tuning',
      durationVi: 'Ngày 15 – 21',
      durationEn: 'Days 15 – 21',
      detailVi: 'Nạp quy tắc gợi mở Socratic 3 nấc, lịch tự viết bài ngành giáo dục và kiểm thử đọc ảnh đề bài Toán.',
      detailEn: 'Calibrate 3-tier Socratic guardrails, photo-problem recognition, and automated editorial publishing.',
    },
    {
      step: '04',
      phaseVi: 'Tuần 4 · Kiểm thử Zalo Mobile & Bàn giao',
      phaseEn: 'Week 4 · Zalo Mobile QA & Full Handover',
      durationVi: 'Ngày 22 – 28',
      durationEn: 'Days 22 – 28',
      detailVi: 'Kiểm thử tốc độ trên Zalo in-app browser, cấu hình Cloudflare tối ưu chi phí và bàn giao 100% mã nguồn.',
      detailEn: 'Audit Zalo mobile load speed, deploy on cost-efficient Cloudflare infrastructure, and transfer full ownership.',
    },
  ],
  budgetAndDomain: {
    budgetTierVi: 'Tên miền chính thức đang vận hành: toankhaisang.app',
    budgetTierEn: 'Active Official Production Domain: toankhaisang.app',
    suggestedDomains: [
      { domain: 'toankhaisang.app', noteVi: 'Tên miền chính thức · HTTPS/SSL & Canonical SEO', noteEn: 'Official production domain · HTTPS/SSL & Canonical SEO' },
      { domain: 'toanhockhaisang.vn', noteVi: 'Tên miền dự phòng bảo vệ thương hiệu tại Việt Nam', noteEn: 'Optional local brand-protection redirect' },
      { domain: 'toanhockhaisang.edu.vn', noteVi: 'Tên miền mở rộng chuẩn giáo dục chính quy', noteEn: 'Optional education namespace redirect' },
    ],
    annualOpsVi:
      'Hệ thống vận hành chính thức trên tên miền toankhaisang.app (HTTPS mặc định, Cloud Firestore thời gian thực & API AI bảo mật phía máy chủ).',
    annualOpsEn:
      'Running live on official domain toankhaisang.app (HTTPS enforced, real-time Cloud Firestore & server-side protected AI endpoints).',
  },
  guarantees: [
    {
      titleVi: '100% Quyền sở hữu Mã nguồn & Dữ liệu',
      titleEn: '100% Source Code & Data Ownership',
      detailVi: 'Toàn bộ mã nguồn và dữ liệu khách hàng thuộc quyền sở hữu của Toán Học Khai Sáng, không khóa nền tảng.',
      detailEn: 'Complete source repository and lead data belong solely to your organization with zero lock-in.',
    },
    {
      titleVi: 'Bảo mật Khóa API & Dữ liệu Phụ huynh',
      titleEn: 'Server-Side Security & Zero PII Leakage',
      detailVi: 'Khóa AI chạy hoàn toàn ở máy chủ, kiểm tra định dạng ảnh/SĐT chặt chẽ và báo cáo tổng hợp ẩn danh 100%.',
      detailEn: 'API keys execute strictly server-side with validated inputs and anonymized executive lead summaries.',
    },
    {
      titleVi: 'Triển khai Minh bạch · Không ép thời gian',
      titleEn: 'Transparent Scope · Calm Decision Process',
      detailVi: 'Không đồng hồ đếm ngược giả tạo. Bạn có thể gửi yêu cầu chỉnh sửa hoặc nhận đề xuất chi tiết bất kỳ lúc nào.',
      detailEn: 'No artificial urgency timers. Request revisions or a formal implementation proposal on your own timeline.',
    },
  ],
};

export function getUiText(lang: Lang) {
  return {
    nav: {
      method: lang === 'vi' ? 'Phương pháp' : 'Method',
      tutor: lang === 'vi' ? 'Phòng học AI 24/7' : '24/7 AI Studio',
      programs: lang === 'vi' ? 'Chương trình' : 'Programs',
      articles: lang === 'vi' ? 'Bài viết' : 'Articles',
      booking: lang === 'vi' ? 'Đăng ký' : 'Book',
      cta: lang === 'vi' ? 'Đặt lịch đánh giá' : 'Book Assessment',
    },
    hero: {
      kicker:
        lang === 'vi'
          ? 'Trao Trí Thức - Gửi Yêu Thương · Toán Tư Duy Lớp 4–12'
          : 'Trao Trí Thức - Gửi Yêu Thương · Grades 4–12 Mathematical Thinking',
      primaryCta: lang === 'vi' ? 'Đặt lịch đánh giá năng lực 1-1' : 'Book 1-on-1 Diagnostic',
      secondaryCta: lang === 'vi' ? 'Thử Phòng học AI 24/7' : 'Try 24/7 AI Studio',
      imageCaptionTitle:
        lang === 'vi'
          ? 'Từ trực giác hình học đến chứng minh chặt chẽ'
          : 'From geometric intuition to rigorous proof',
      imageCaptionMeta:
        lang === 'vi'
          ? 'Phương pháp Socratic · Đọc ảnh đề bài & Gợi mở 3 nấc'
          : 'Socratic Pedagogy · Photo Reading & 3-Tier Hints',
      cmsBtn: lang === 'vi' ? 'Quản trị CMS' : 'CMS Manager',
      autopilotBtn: lang === 'vi' ? 'AI Auto-Pilot' : 'AI Auto-Pilot',
      langLabel: lang === 'vi' ? 'Ngôn ngữ' : 'Language',
    },
    method: {
      kicker: lang === 'vi' ? 'Triết lý đào tạo & So sánh trực quan' : 'Pedagogical Foundation & Comparison',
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
    faculty: {
      kicker: lang === 'vi' ? 'Đội ngũ giảng viên & Triết lý sư phạm' : 'Faculty & Teaching Philosophy',
      heading:
        lang === 'vi'
          ? 'Người dẫn đường kiên nhẫn, đặt câu hỏi đúng lúc'
          : 'Patient mentors who ask the right question at the right moment',
    },
    programs: {
      kicker: lang === 'vi' ? 'Chương trình & Học phí minh bạch' : 'Programs & Transparent Tuition',
      heading:
        lang === 'vi'
          ? 'Lộ trình theo từng giai đoạn phát triển tư duy'
          : 'Structured tracks for every stage of mathematical growth',
      subhead:
        lang === 'vi'
          ? 'Mọi chương trình đều bao gồm tài khoản Gia sư AI 24/7, báo cáo tiến độ tuần gửi Zalo phụ huynh và cam kết hoàn 100% học phí còn lại trong 2 tuần đầu.'
          : 'Every track includes 24/7 AI Tutor access, weekly Zalo parent progress summaries, and a 2-week full tuition refund guarantee.',
      selectBtn: lang === 'vi' ? 'Chọn chương trình này' : 'Select this track',
      recommendedLabel: lang === 'vi' ? 'Phổ biến nhất' : 'Most selected',
    },
    articles: {
      kicker: lang === 'vi' ? 'Thư viện Bài viết · Quản trị CMS & AI Auto-Pilot' : 'Knowledge Library · CMS & AI Auto-Pilot',
      heading:
        lang === 'vi'
          ? 'Góc nhìn chuyên sâu về phương pháp học Toán tư duy'
          : 'Deep perspectives on mathematical thinking and pedagogy',
      readMore: lang === 'vi' ? 'Đọc bài viết' : 'Read article',
      aiWriteCta: lang === 'vi' ? 'AI Tự viết bài mới' : 'AI Auto-Write Article',
    },
    proof: {
      kicker: lang === 'vi' ? 'Câu chuyện học sinh & phụ huynh tiêu biểu' : 'Verified Student & Parent Stories',
      heading: lang === 'vi' ? 'Kết quả học tập thực tế' : 'Verified Learning Outcomes',
      subhead:
        lang === 'vi'
          ? 'Chọn từng hồ sơ học sinh bên dưới để xem chi tiết điểm xuất phát, phương pháp Socratic áp dụng và mức tiến bộ đo lường được sau một học kỳ.'
          : 'Select any student profile below to inspect their starting bottleneck, Socratic routine, and measurable progress over one term.',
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
      slogan:
        lang === 'vi'
          ? 'Trao Trí Thức - Gửi Yêu Thương'
          : 'Trao Trí Thức - Gửi Yêu Thương · Sharing Knowledge, Sending Love',
      mission:
        lang === 'vi'
          ? 'Triết lý TKS: Khai sáng cho trẻ - Hạnh phúc của thầy. Dạy học, dạy kỹ năng, khai sáng trí tuệ thông qua việc giải Toán.'
          : 'TKS Philosophy: Enlightening the child — The joy of the teacher. Teaching concepts, skills, and clarity through mathematics.',
      privacy:
        lang === 'vi'
          ? 'Cam kết bảo mật thông tin phụ huynh & học sinh · Không hiển thị dữ liệu cá nhân công khai.'
          : 'Family privacy protected · Zero raw personal data exposed in client code.',
      subdomainLabel: lang === 'vi' ? 'Tên miền chính thức:' : 'Official domain:',
      cmsLink: lang === 'vi' ? 'Quản trị CMS' : 'CMS Manager',
      autopilotLink: lang === 'vi' ? 'Mở AI Auto-Pilot' : 'Open AI Auto-Pilot',
    },
  };
}
