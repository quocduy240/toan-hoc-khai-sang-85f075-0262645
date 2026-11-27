export type RecordingPublishStatus =
  | 'draft'
  | 'uploading'
  | 'pending_review'
  | 'ai_approved'
  | 'published'
  | 'archived';

export type YoutubeVisibility = 'unlisted' | 'private' | 'public';

export type YoutubeUploadEngine = 'browser_agent_playwright' | 'youtube_data_api';

export type YoutubeApprovalMode = 'manual_approval' | 'delegated_reviewer' | 'ai_auto_agent';

export interface RecordingChapter {
  id: string;
  timeLabel: string; // e.g. "04:15"
  seconds: number;
  topicTitle: string;
  summaryVi: string;
  /** Optional smart link to a Library resource ID (e.g. lib-center-exam-01) */
  linkedResourceId: string;
  /** Optional heading or problem section inside that Library resource */
  linkedSectionHeading: string;
}

export interface RecordingFeedbackComment {
  id: string;
  authorName: string;
  authorRole: 'principal' | 'academic_lead' | 'teacher' | 'parent' | 'student';
  timeLabel: string;
  seconds: number;
  category: 'pedagogy' | 'praise' | 'student_care' | 'technical' | 'question';
  text: string;
  createdAt: string;
}

export interface AiModerationReport {
  score: number; // 0-100
  verdict: 'approve_ready' | 'needs_human_review' | 'revision_required';
  privacyPassed: boolean;
  pedagogyScore: number;
  seoScore: number;
  chapterScore: number;
  qualityScore: number;
  summaryVi: string;
  recommendations: string[];
  reviewedAt: string;
}

export interface ClassRecordingItem {
  id: string;
  title: string;
  classGroupId: string;
  classGroupName: string;
  grade: string;
  teacherEmail: string;
  teacherName: string;
  sessionDateIso: string;
  durationMinutes: number;
  subjectTopic: string;
  /** Allowed viewer emails for private class archive visibility */
  allowedEmails: string[];
  /** Optional recorded video source (YouTube URL, MP4 URL, or local recorded file hint) */
  videoUrl: string;
  localFileName: string;
  /** YouTube Studio input fields (populated manually or via Gemini SEO Agent) */
  youtubeUrl: string;
  youtubeTitle: string;
  youtubeDescription: string;
  youtubeTags: string[];
  youtubePlaylist: string;
  youtubeCategory: string;
  youtubeVisibility: YoutubeVisibility;
  madeForKids: boolean;
  /** Website SEO fields for toankhaisang.app */
  websiteSeoTitle: string;
  websiteSeoDescription: string;
  websiteSlug: string;
  /** Timeline chapters (also used for Smart Video-to-Document Embedding) */
  chapters: RecordingChapter[];
  /** Direct timestamped review feedback from Principal, Academic Lead, Parents, Teachers, Students */
  feedbackComments: RecordingFeedbackComment[];
  /** Workflow & Governance */
  publishStatus: RecordingPublishStatus;
  aiModeration: AiModerationReport | null;
  approvedByEmail: string;
  approvedByName: string;
  reportEmailSentAt: string;
  reportEmailNote: string;
  viewsCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface YoutubePublishConfig {
  id: string;
  channelName: string;
  channelUrl: string;
  studioUploadUrl: string;
  defaultVisibility: YoutubeVisibility;
  uploadEngine: YoutubeUploadEngine;
  approvalMode: YoutubeApprovalMode;
  delegatedReviewerName: string;
  delegatedReviewerEmail: string;
  reportRecipientEmails: string[];
  aiMinPassScore: number;
  autoIncludeWebsiteBacklink: boolean;
  autoNotifyOnUpload: boolean;
  updatedAt: string;
}

export interface RecordingsSnapshot {
  recordings: ClassRecordingItem[];
  config: YoutubePublishConfig;
  updatedAt: string;
}

export type ExplanationTargetType = 'library' | 'recording';

export interface PeerMentorCandidate {
  id: string;
  name: string;
  email: string;
  roleLabel: string;
  roleType: 'academic_lead' | 'teacher' | 'senior_student';
  gradeOrSpecialty: string;
  competencyBadge: string;
}

export interface ExplanationThread {
  id: string;
  targetType: ExplanationTargetType;
  targetId: string;
  targetTitle: string;
  sectionOrTimestamp: string;
  askerName: string;
  askerEmail: string;
  askerRole: 'student' | 'parent' | 'teacher';
  rating: number; // 1..5
  questionText: string;
  currentTier: 1 | 2 | 3;
  resolved: boolean;
  resolvedAtTier: 0 | 1 | 2 | 3;
  /** Tier 1: System AI (ZPD pedagogy + document/video context) */
  tier1AiReply: string;
  tier1RepliedAt: string;
  tier1FeedbackNote: string;
  /** Tier 2: Academic Lead / Teacher / High-ability Senior Peer */
  tier2AssigneeName: string;
  tier2AssigneeRole: string;
  tier2ProposedBySelf: boolean;
  tier2ReplyText: string;
  tier2AudioDataUrl: string;
  tier2SketchDataUrl: string;
  tier2RepliedAt: string;
  /** Tier 3: Expert High-Reasoning AI OR Master Teacher Interactive Voice + Board Drawing */
  tier3ExpertMode: 'ai_expert' | 'master_teacher';
  tier3AuthorName: string;
  tier3ReplyText: string;
  tier3AudioDataUrl: string;
  tier3SketchDataUrl: string;
  tier3RepliedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type WarmReactionKey = 'like' | 'love' | 'clap' | 'aha' | 'fire' | 'thank';

export interface ClassroomActivityLogEntry {
  id: string;
  timestampIso: string;
  timeLabel: string;
  category:
    | 'problem'
    | 'teacher_action'
    | 'student_activity'
    | 'resolved'
    | 'reaction'
    | 'focus_signal';
  actorName: string;
  actorRole: 'teacher' | 'student' | 'parent' | 'system';
  boardLabel: string;
  summary: string;
  detail?: string;
}

export interface ClassroomAiAnalyticsReport {
  overallScore: number;
  teacherPedagogy: {
    score: number;
    zpdCalibrationVi: string;
    pacingAndClarityVi: string;
    strengths: string[];
    improvements: string[];
  };
  studentExperience: {
    satisfactionScore: number;
    enjoymentScore: number;
    supportFulfillmentScore: number;
    unblockRateScore: number;
    summaryVi: string;
    highlightStudents: string[];
  };
  nextSessionProposals: string[];
  generatedAt: string;
}

export const PEER_MENTOR_POOL: PeerMentorCandidate[] = [
  {
    id: 'mentor-lead-khoi',
    name: 'ThS. Nguyễn Minh Khôi',
    email: 'toankhaisang@gmail.com',
    roleLabel: 'Phụ trách Chuyên môn',
    roleType: 'academic_lead',
    gradeOrSpecialty: 'Đại số, Hàm số & Giải tích Liên cấp',
    competencyBadge: 'Chuyên gia ZPD · 15+ năm',
  },
  {
    id: 'mentor-teacher-lan',
    name: 'Cô Trần Phương Lan',
    email: 'lan.toankhaisang@gmail.com',
    roleLabel: 'Giáo viên Nòng cốt',
    roleType: 'teacher',
    gradeOrSpecialty: 'Hình học trực quan & Luyện thi vào 10',
    competencyBadge: 'Giáo viên Giỏi TKS',
  },
  {
    id: 'mentor-peer-linh',
    name: 'Phạm Khánh Linh (Lớp 9 · Bứt phá)',
    email: 'khanhlinh.tks9@gmail.com',
    roleLabel: 'Học sinh Lớp trên Năng lực cao',
    roleType: 'senior_student',
    gradeOrSpecialty: 'Hỗ trợ Lớp 5–8 · Phương trình & Hình học',
    competencyBadge: 'Học sinh Khai Sáng 9.8/10',
  },
  {
    id: 'mentor-peer-huy',
    name: 'Lê Gia Huy (Lớp 11 · Đội tuyển)',
    email: 'giahuy.tks11@gmail.com',
    roleLabel: 'Học sinh Lớp trên Năng lực cao',
    roleType: 'senior_student',
    gradeOrSpecialty: 'Hỗ trợ Lớp 8–10 · Vi-ét, Hàm số & Đạo hàm',
    competencyBadge: 'Giải Nhất Toán Thành phố',
  },
];

export const RECORDING_STATUS_META: Record<
  RecordingPublishStatus,
  { labelVi: string; tone: string }
> = {
  draft: { labelVi: 'Bản ghi nháp', tone: 'bg-slate-100 text-slate-700 border-slate-200' },
  uploading: { labelVi: 'Đang đưa lên YouTube', tone: 'bg-amber-50 text-amber-800 border-amber-200' },
  pending_review: {
    labelVi: 'Chờ Phụ trách duyệt',
    tone: 'bg-blue-50 text-[#0F2D52] border-blue-200',
  },
  ai_approved: {
    labelVi: 'AI Agent đã duyệt',
    tone: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  published: {
    labelVi: 'Đã phát hành YouTube',
    tone: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  archived: { labelVi: 'Lưu trữ nội bộ', tone: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export function createInitialYoutubeConfig(): YoutubePublishConfig {
  const now = new Date().toISOString();
  return {
    id: 'main',
    channelName: 'Toán Học Khai Sáng — Kho Bài Giảng & Buổi Học',
    channelUrl: 'https://www.youtube.com/@ToanHocKhaiSang',
    studioUploadUrl: 'https://studio.youtube.com/',
    defaultVisibility: 'unlisted',
    uploadEngine: 'browser_agent_playwright',
    approvalMode: 'manual_approval',
    delegatedReviewerName: 'ThS. Nguyễn Minh Khôi',
    delegatedReviewerEmail: 'toankhaisang@gmail.com',
    reportRecipientEmails: ['duyvothucduong@gmail.com', 'toankhaisang@gmail.com'],
    aiMinPassScore: 85,
    autoIncludeWebsiteBacklink: true,
    autoNotifyOnUpload: true,
    updatedAt: now,
  };
}

export function createInitialRecordingsSnapshot(): RecordingsSnapshot {
  const now = new Date().toISOString();
  const twoDaysAgo = new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString();
  const fiveDaysAgo = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString();
  const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();

  const recordings: ClassRecordingItem[] = [
    {
      id: 'rec-tks-lop8-hamso-01',
      title: 'Buổi 12 · Lớp 8 ZPD: Tháo gỡ bản chất Phương trình & Hàm số tuyến tính y = ax + b',
      classGroupId: 'grp-tks-8a',
      classGroupName: 'Lớp 8A · Khai Sáng Nền Tảng',
      grade: 'Lớp 8',
      teacherEmail: 'toankhaisang@gmail.com',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      sessionDateIso: twoDaysAgo,
      durationMinutes: 58,
      subjectTopic: 'Phương trình bậc nhất & Hàm số tuyến tính',
      allowedEmails: [
        'toankhaisang@gmail.com',
        'minhquan.tks8@gmail.com',
        'phuhuynh.minhan@gmail.com',
        'duyvothucduong@gmail.com',
      ],
      videoUrl: 'https://www.youtube.com/watch?v=9vKqVkMQHKk',
      localFileName: 'TKS_Lop8A_Buoi12_PhuongTrinh_HamSo.mp4',
      youtubeUrl: 'https://www.youtube.com/watch?v=9vKqVkMQHKk',
      youtubeTitle:
        '[Toán 8 Khai Sáng] Bản chất Phương trình bậc nhất & Bài toán Bể nước Hàm số y = ax + b (Có Timeline)',
      youtubeDescription: `Buổi học trực tuyến Toán 8 theo phương pháp Vygotsky ZPD tại Toán Học Khai Sáng (toankhaisang.app).
Giáo viên phụ trách: ThS. Nguyễn Minh Khôi | Lớp 8A Khai Sáng Nền Tảng.

⏱ MỤC LỤC TIMELINE BÀI HỌC:
00:00 Khởi động & Chữa nhanh Câu 1: Ý nghĩa hình học của nghiệm phương trình 3x - 9 = 0
06:40 Chốt giao điểm đồ thị y = 2x - 4 với trục Ox, Oy (Câu 2)
14:20 Giải bài toán thực tế Bể nước 120 lít — Hiểu hệ số góc a = 15 là tốc độ chảy (Câu 3)
31:10 Vùng Bứt Phá: Tìm tham số m để hai đường thẳng cắt nhau có hoành độ dương (Câu 4)

📚 Tài liệu gốc & Phiếu đề A4 chuẩn ZPD tại: https://toankhaisang.app/#library?item=lib-center-exam-01`,
      youtubeTags: [
        'Toán 8',
        'Hàm số bậc nhất',
        'Phương trình bậc nhất',
        'Toán Học Khai Sáng',
        'Vygotsky ZPD',
        'bài toán thực tế hàm số',
      ],
      youtubePlaylist: 'Toán 8 · Khai Sáng Đại Số & Hàm Số',
      youtubeCategory: 'Education',
      youtubeVisibility: 'unlisted',
      madeForKids: false,
      websiteSeoTitle: 'Video Giảng Toán 8: Bản chất Phương trình & Hàm số Tuyến tính | Toán Học Khai Sáng',
      websiteSeoDescription:
        'Xem lại buổi học Lớp 8A phân tích trực quan phương trình bậc nhất, bài toán bể nước và tham số m tìm giao điểm hoành độ dương.',
      websiteSlug: 'video-toan-8-ban-chat-phuong-trinh-ham-so-tuyen-tinh',
      chapters: [
        {
          id: 'ch-rec1-1',
          timeLabel: '00:00',
          seconds: 0,
          topicTitle: 'Câu 1 · Ý nghĩa hình học của nghiệm phương trình 3x - 9 = 0',
          summaryVi:
            'Thầy Khôi hướng dẫn Minh Quân biểu diễn nghiệm ngay trên trục số và phân tích vì sao chuyển vế đổi dấu là bảo toàn thăng bằng.',
          linkedResourceId: 'lib-center-exam-01',
          linkedSectionHeading: 'PHẦN I · VÙNG HIỆN TẠI (Khởi động chắc gốc — 4,0 điểm)',
        },
        {
          id: 'ch-rec1-2',
          timeLabel: '06:40',
          seconds: 400,
          topicTitle: 'Câu 2 · Giao điểm đồ thị y = 2x - 4 với Ox, Oy',
          summaryVi:
            'Minh họa trực tiếp trên bảng tọa độ: cho y = 0 tìm giao Ox và cho x = 0 tìm giao Oy mà không cần học thuộc mẹo.',
          linkedResourceId: 'lib-center-exam-01',
          linkedSectionHeading: 'PHẦN I · VÙNG HIỆN TẠI (Khởi động chắc gốc — 4,0 điểm)',
        },
        {
          id: 'ch-rec1-3',
          timeLabel: '14:20',
          seconds: 860,
          topicTitle: 'Câu 3 · Mô hình hóa bài toán Bể nước V(t) = 15t + 120',
          summaryVi:
            'Tháo gỡ nút thắt đọc đề dài: liên hệ trực quan mức nước ban đầu b = 120 lít và tốc độ chảy a = 15 lít/phút.',
          linkedResourceId: 'lib-center-exam-01',
          linkedSectionHeading: 'PHẦN II · VÙNG PHÁT TRIỂN GẦN ZPD (Tư duy có giàn giáo — 4,0 điểm)',
        },
        {
          id: 'ch-rec1-4',
          timeLabel: '31:10',
          seconds: 1870,
          topicTitle: 'Câu 4 · Biện luận tham số m để hoành độ giao điểm dương',
          summaryVi:
            'Giải chi tiết điều kiện cắt nhau m ≠ 3 và bất phương trình -4/(m - 3) > 0 giúp học sinh hết sợ bài có tham số m.',
          linkedResourceId: 'lib-center-exam-01',
          linkedSectionHeading: 'PHẦN III · VÙNG BỨT PHÁ (Kết nối liên cấp — 2,0 điểm)',
        },
      ],
      feedbackComments: [
        {
          id: 'fb-rec1-1',
          authorName: 'Phụ huynh em Nguyễn Minh An',
          authorRole: 'parent',
          timeLabel: '14:20',
          seconds: 860,
          category: 'praise',
          text: 'Đoạn thầy ví dụ hệ số góc như tốc độ vòi nước chảy rất dễ hiểu, bé An xem lại 1 lần là tự giải được bài tương tự!',
          createdAt: twoDaysAgo,
        },
        {
          id: 'fb-rec1-2',
          authorName: 'Hiệu trưởng · Ban Chuyên môn',
          authorRole: 'principal',
          timeLabel: '31:10',
          seconds: 1870,
          category: 'pedagogy',
          text: 'Nhịp độ dừng chờ học sinh suy nghĩ ở phút 31 rất nhân văn. Đề xuất buổi tới tăng thêm 1 ví dụ hệ số góc âm để đối chiếu.',
          createdAt: now,
        },
      ],
      publishStatus: 'published',
      aiModeration: {
        score: 94,
        verdict: 'approve_ready',
        privacyPassed: true,
        pedagogyScore: 96,
        seoScore: 92,
        chapterScore: 95,
        qualityScore: 93,
        summaryVi:
          'Video tuân thủ bảo mật hình ảnh học sinh (chế độ Không công khai), phân tách Timeline khớp 100% với Đề Chẩn Đoán ZPD Lớp 8 và đạt chuẩn SEO YouTube.',
        recommendations: [
          'Bổ sung thêm 1 thẻ mô tả liên kết tới Cẩm nang Tỉ lệ thức xuyên cấp ở phút 14:20.',
        ],
        reviewedAt: twoDaysAgo,
      },
      approvedByEmail: 'duyvothucduong@gmail.com',
      approvedByName: 'Ban Điều hành TKS',
      reportEmailSentAt: twoDaysAgo,
      reportEmailNote: 'Đã gửi báo cáo tới ban chuyên môn.',
      viewsCount: 42,
      createdAt: twoDaysAgo,
      updatedAt: now,
    },
    {
      id: 'rec-tks-lop9-viet-02',
      title: 'Buổi 19 · Lớp 9 Chuyên sâu: Hệ thức Vi-ét không đối xứng & Tứ giác nội tiếp (Đề thi vào 10)',
      classGroupId: 'grp-tks-9b',
      classGroupName: 'Lớp 9B · Chinh Phục Vào 10',
      grade: 'Lớp 9',
      teacherEmail: 'lan.toankhaisang@gmail.com',
      teacherName: 'Cô Trần Phương Lan',
      sessionDateIso: fiveDaysAgo,
      durationMinutes: 64,
      subjectTopic: 'Phương trình bậc hai & Hình học đường tròn',
      allowedEmails: [
        'lan.toankhaisang@gmail.com',
        'toankhaisang@gmail.com',
        'khanhlinh.tks9@gmail.com',
        'duyvothucduong@gmail.com',
      ],
      videoUrl: 'https://www.youtube.com/watch?v=WUvTyaaNkzM',
      localFileName: 'TKS_Lop9B_Buoi19_Viet_TuGiacNoiTiep.mp4',
      youtubeUrl: '',
      youtubeTitle:
        '[Luyện thi vào 10] Xử lý gọn Hệ thức Vi-ét x1^2 + x2^2 = 20 & Chứng minh Tứ giác nội tiếp BEDC',
      youtubeDescription: `Buổi học Luyện thi vào 10 — Lớp 9B tại Toán Học Khai Sáng.
Giáo viên: Cô Trần Phương Lan.

⏱ TIMELINE CHỦ ĐỀ:
00:00 Điều kiện Delta phẩy > 0 và biến đổi x1^2 + x2^2 = (x1 + x2)^2 - 2x1x2
22:15 Kỹ thuật vẽ hình đường tròn (O) chuẩn không bị dính nét + Chứng minh BEDC nội tiếp
44:05 Kẻ đường kính AK chứng minh BHCK là hình bình hành

📚 Đề luyện thi đính kèm: https://toankhaisang.app/#library?item=lib-center-exam-02`,
      youtubeTags: [
        'Ôn thi vào 10',
        'Hệ thức Vi-ét',
        'Tứ giác nội tiếp',
        'Toán 9',
        'Toán Học Khai Sáng',
      ],
      youtubePlaylist: 'Luyện Thi Vào 10 · Chuyên Đề Trọng Tâm',
      youtubeCategory: 'Education',
      youtubeVisibility: 'unlisted',
      madeForKids: false,
      websiteSeoTitle: 'Luyện thi vào 10: Hệ thức Vi-ét & Tứ giác nội tiếp BEDC | Toán Học Khai Sáng',
      websiteSeoDescription:
        'Video buổi học lớp 9B giải chi tiết bài toán Vi-ét tham số m và chứng minh tứ giác nội tiếp, hình bình hành BHCK.',
      websiteSlug: 'luyen-thi-vao-10-he-thuc-viet-tu-giac-noi-tiep',
      chapters: [
        {
          id: 'ch-rec2-1',
          timeLabel: '00:00',
          seconds: 0,
          topicTitle: 'Bài 1 · Điều kiện có 2 nghiệm phân biệt & Biến đổi Vi-ét',
          summaryVi:
            'Phân tích lỗi hay mất điểm khi quên đối chiếu điều kiện m > 1/2 sau khi giải ra hai nghiệm m.',
          linkedResourceId: 'lib-center-exam-02',
          linkedSectionHeading: 'BÀI 1 · HỆ THỨC VI-ÉT KHÔNG ĐỐI XỨNG (2,5 điểm)',
        },
        {
          id: 'ch-rec2-2',
          timeLabel: '22:15',
          seconds: 1335,
          topicTitle: 'Bài 2 · Chứng minh tứ giác BEDC nội tiếp & đồng dạng AE·AB = AD·AC',
          summaryVi:
            'Vẽ màu trực tiếp hai góc vuông BEC = BDC = 90 độ cùng nhìn cạnh BC và tách cặp tam giác đồng dạng.',
          linkedResourceId: 'lib-center-exam-02',
          linkedSectionHeading: 'BÀI 2 · TỨ GIÁC NỘI TIẾP & ĐỒNG DẠNG (3,5 điểm)',
        },
      ],
      feedbackComments: [
        {
          id: 'fb-rec2-1',
          authorName: 'Phạm Khánh Linh (Học sinh Lớp 9B)',
          authorRole: 'student',
          timeLabel: '22:15',
          seconds: 1335,
          category: 'praise',
          text: 'Em xem lại đoạn cô kẻ đường kính AK vẽ nét đứt xanh xong nhìn ra ngay BH // CK luôn ạ!',
          createdAt: fiveDaysAgo,
        },
      ],
      publishStatus: 'pending_review',
      aiModeration: {
        score: 89,
        verdict: 'approve_ready',
        privacyPassed: true,
        pedagogyScore: 93,
        seoScore: 86,
        chapterScore: 88,
        qualityScore: 89,
        summaryVi:
          'Nội dung bài giảng sắc nét, có đầy đủ mốc thời gian gắn với Bộ đề vào 10. Đang chờ người phụ trách xác nhận link YouTube để phát hành.',
        recommendations: [
          'Chạy Browser Agent tải file MP4 lên YouTube Studio và dán link vào ô YouTube URL trước khi bấm Phát hành.',
        ],
        reviewedAt: fiveDaysAgo,
      },
      approvedByEmail: '',
      approvedByName: '',
      reportEmailSentAt: '',
      reportEmailNote: '',
      viewsCount: 19,
      createdAt: fiveDaysAgo,
      updatedAt: now,
    },
    {
      id: 'rec-tks-liencap-tile-03',
      title: 'Buổi Chuyên đề Liên cấp (Lớp 5 → Lớp 8): Một bản chất chung của Phân số, Tỉ lệ thức & Độ dốc y = kx',
      classGroupId: 'grp-tks-bridge',
      classGroupName: 'Lớp Liên Thông Xuyên Cấp · Cầu Nối Tư Duy',
      grade: 'Liên cấp (Lớp 4–12)',
      teacherEmail: 'toankhaisang@gmail.com',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      sessionDateIso: eightDaysAgo,
      durationMinutes: 46,
      subjectTopic: 'Cầu nối Tri thức Xuyên cấp · Số học & Đại số',
      allowedEmails: [
        'toankhaisang@gmail.com',
        'minhquan.tks8@gmail.com',
        'phuhuynh.minhan@gmail.com',
        'khanhlinh.tks9@gmail.com',
        'duyvothucduong@gmail.com',
      ],
      videoUrl: 'https://www.youtube.com/watch?v=fNk_zzaMoSs',
      localFileName: 'TKS_LienCap_PhanSo_TiLeThuc_HeSoGoc.mp4',
      youtubeUrl: 'https://www.youtube.com/watch?v=fNk_zzaMoSs',
      youtubeTitle:
        '[Tư Duy Xuyên Cấp] Tại sao Phân số Lớp 5, Tỉ lệ thức Lớp 7 và Hệ số góc Lớp 8 là CÙNG MỘT BẢN CHẤT?',
      youtubeDescription: `Chuyên đề Bảng Liên Thông tại Toán Học Khai Sáng giúp học sinh nhìn xuyên suốt mạch kiến thức từ Tiểu học lên THCS.

⏱ TIMELINE:
00:00 Vì sao học vẹt "nhân chéo chia ngang" khiến học sinh tắc khi lên lớp 8
11:30 Thí nghiệm 3 hình chữ nhật đồng dạng tỉ lệ 2/3 đặt tại gốc tọa độ O(0;0)

📚 Đọc Cẩm nang gốc: https://toankhaisang.app/#library?item=lib-center-doc-01`,
      youtubeTags: ['Tư duy xuyên cấp', 'Phân số', 'Tỉ lệ thức', 'Hệ số góc', 'Toán Học Khai Sáng'],
      youtubePlaylist: 'Chuyên Đề Cầu Nối Tri Thức Xuyên Cấp',
      youtubeCategory: 'Education',
      youtubeVisibility: 'public',
      madeForKids: false,
      websiteSeoTitle: 'Bản chất Phân số, Tỉ lệ thức và Hàm số y = kx xuyên cấp | Toán Học Khai Sáng',
      websiteSeoDescription:
        'Khám phá sợi dây kết nối trực quan giữa phân số lớp 5, tỉ lệ thức lớp 7 và đồ thị y = kx lớp 8.',
      websiteSlug: 'ban-chat-phan-so-ti-le-thuc-he-so-goc-xuyen-cap',
      chapters: [
        {
          id: 'ch-rec3-1',
          timeLabel: '11:30',
          seconds: 690,
          topicTitle: 'Thí nghiệm 3 hình chữ nhật đồng dạng tỉ số 2/3 trên hệ trục Oxy',
          summaryVi:
            'Chứng kiến tận mắt 3 đỉnh đối diện thẳng hàng trên đường thẳng y = (2/3)x — khoảnh khắc "À há!" xuyên cấp.',
          linkedResourceId: 'lib-center-doc-01',
          linkedSectionHeading: '2. SƠ ĐỒ BẢN CHẤT 3 TẦNG',
        },
      ],
      feedbackComments: [],
      publishStatus: 'published',
      aiModeration: {
        score: 96,
        verdict: 'approve_ready',
        privacyPassed: true,
        pedagogyScore: 98,
        seoScore: 95,
        chapterScore: 94,
        qualityScore: 96,
        summaryVi: 'Video chuyên đề chuẩn mực, phù hợp phát hành công khai kéo traffic SEO cho website.',
        recommendations: [],
        reviewedAt: eightDaysAgo,
      },
      approvedByEmail: 'toankhaisang@gmail.com',
      approvedByName: 'ThS. Nguyễn Minh Khôi',
      reportEmailSentAt: eightDaysAgo,
      reportEmailNote: 'Đã gửi báo cáo tới ban chuyên môn.',
      viewsCount: 87,
      createdAt: eightDaysAgo,
      updatedAt: now,
    },
  ];

  return {
    recordings,
    config: createInitialYoutubeConfig(),
    updatedAt: now,
  };
}

export function createInitialExplanationThreads(): ExplanationThread[] {
  const now = new Date().toISOString();
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  return [
    {
      id: 'exp-seed-01',
      targetType: 'library',
      targetId: 'lib-center-exam-01',
      targetTitle: 'Đề Chẩn Đoán ZPD Đa Cấp: Phương Trình & Hàm Số',
      sectionOrTimestamp: 'Câu 4 · Tham số m để hoành độ giao điểm dương',
      askerName: 'Trần Minh Quân (Lớp 8A)',
      askerEmail: 'minhquan.tks8@gmail.com',
      askerRole: 'student',
      rating: 5,
      questionText:
        'Em lập được x = -4/(m - 3) > 0 nhưng cứ hay đổi nhầm chiều bất phương trình thành m > 3. Nhờ giải thích theo bản chất dấu ạ!',
      currentTier: 1,
      resolved: true,
      resolvedAtTier: 1,
      tier1AiReply: `Chào Minh Quân! Rất khen em đã lập đúng biểu thức hoành độ giao điểm x = -4 / (m - 3).

Để không bao giờ nhầm chiều bất phương trình, hãy nhìn theo **bản chất chia dấu** (không cần học thuộc mẹo):
1. Tử số là **-4** (luôn là số ÂM).
2. Ta cần thương **(-4) / (m - 3) > 0** (số DƯƠNG).
3. Quy tắc dấu cơ bản: **Âm chia Âm mới ra Dương**!
   Vậy mẫu số bắt buộc phải **ÂM**: m - 3 < 0 ⇔ **m < 3**.
4. Kiểm chứng nhanh: Thử thay m = 1 (nhỏ hơn 3) → x = -4 / (1 - 3) = -4 / (-2) = +2 > 0 (Đúng!). Thử m = 5 → x = -4 / 2 = -2 < 0 (Sai!).`,
      tier1RepliedAt: yesterday,
      tier1FeedbackNote: 'Em hiểu ngay bản chất Âm chia Âm ra Dương rồi ạ! Cảm ơn hệ thống.',
      tier2AssigneeName: '',
      tier2AssigneeRole: '',
      tier2ProposedBySelf: false,
      tier2ReplyText: '',
      tier2AudioDataUrl: '',
      tier2SketchDataUrl: '',
      tier2RepliedAt: '',
      tier3ExpertMode: 'ai_expert',
      tier3AuthorName: '',
      tier3ReplyText: '',
      tier3AudioDataUrl: '',
      tier3SketchDataUrl: '',
      tier3RepliedAt: '',
      createdAt: yesterday,
      updatedAt: now,
    },
    {
      id: 'exp-seed-02',
      targetType: 'recording',
      targetId: 'rec-tks-lop9-viet-02',
      targetTitle: 'Buổi 19 · Lớp 9 Chuyên sâu: Hệ thức Vi-ét & Tứ giác nội tiếp',
      sectionOrTimestamp: '22:15 · Chứng minh tứ giác BEDC nội tiếp',
      askerName: 'Nguyễn Minh An (Học sinh Lớp 8 lên 9)',
      askerEmail: 'phuhuynh.minhan@gmail.com',
      askerRole: 'student',
      rating: 4,
      questionText:
        'Ở phút 22:15 em thấy 2 góc vuông nhưng vẫn hơi mơ hồ vì sao tâm đường tròn ngoại tiếp tứ giác BEDC lại đúng là trung điểm BC ạ?',
      currentTier: 2,
      resolved: false,
      resolvedAtTier: 0,
      tier1AiReply:
        'Gợi ý Tầng 1: Tam giác BEC vuông tại E và tam giác BDC vuông tại D có chung cạnh huyền BC. Theo tính chất đường trung tuyến ứng với cạnh huyền trong tam giác vuông, nếu gọi I là trung điểm BC thì IE = IB = IC và ID = IB = IC. Do đó 4 điểm B, E, D, C cách đều I một khoảng bằng BC/2.',
      tier1RepliedAt: yesterday,
      tier1FeedbackNote: 'Em muốn nghe thêm chị lớp trên hoặc thầy vẽ trực tiếp lên hình để nhớ sâu hơn ạ.',
      tier2AssigneeName: 'Phạm Khánh Linh (Lớp 9 · Bứt phá)',
      tier2AssigneeRole: 'Học sinh Lớp trên Năng lực cao',
      tier2ProposedBySelf: true,
      tier2ReplyText:
        'Chị Linh gợi ý cách nhìn siêu dễ nhé: Em lấy compa cắm kim đúng trung điểm I của đoạn BC rồi quay bán kính IB. Vì mọi góc nội tiếp chắn nửa đường tròn đều bằng 90°, nên bất kỳ đỉnh góc vuông nào nhìn đoạn BC (như E và D) đều PHẢI nằm đúng trên vòng tròn đường kính BC đó!',
      tier2AudioDataUrl: '',
      tier2SketchDataUrl: '',
      tier2RepliedAt: now,
      tier3ExpertMode: 'master_teacher',
      tier3AuthorName: '',
      tier3ReplyText: '',
      tier3AudioDataUrl: '',
      tier3SketchDataUrl: '',
      tier3RepliedAt: '',
      createdAt: yesterday,
      updatedAt: now,
    },
  ];
}
