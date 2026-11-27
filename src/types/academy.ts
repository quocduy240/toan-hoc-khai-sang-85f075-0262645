import type { StudentZpdState } from '../data/zpdClassroomData';

export interface TeacherRosterItem {
  id: string;
  fullName: string;
  email: string; // Normalized lowercase Gmail
  phoneMasked: string;
  specialties: string;
  gradesTaught: string[];
  bio: string;
  /** Optional flexible backend CRM fields */
  zaloContact?: string;
  teachingHoursPerWeek?: number;
  customTags?: string[];
  status: 'active' | 'paused';
  createdAt: string;
  updatedAt: string;
}

export interface StudentRosterItem {
  id: string;
  fullName: string;
  studentEmail: string; // Normalized lowercase Gmail (student's or parent guardian's)
  emailOwnerType: 'student' | 'parent_guardian';
  grade: string;
  parentName: string;
  phoneMasked: string;
  zpdLevel: StudentZpdState;
  groupIds: string[];
  status: 'active' | 'trial' | 'paused';
  /** Flexible backend CRM fields for Student & Parent 2-observer link + Anti-sharing device lock */
  schoolName?: string;
  tuitionStatus?: 'paid' | 'due_soon' | 'trial' | 'scholarship';
  parent1Name?: string;
  parent1Email?: string;
  parent1Phone?: string;
  parent2Name?: string;
  parent2Email?: string;
  parent2Phone?: string;
  deviceLockEnabled?: boolean;
  customTags?: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type ParentRelationship = 'father' | 'mother' | 'guardian';

export interface ParentRosterItem {
  id: string;
  fullName: string;
  email: string; // Normalized lowercase Gmail for Parent Observer Quick-Join (max 2 concurrent per student)
  phoneMasked: string;
  relationship: ParentRelationship;
  linkedStudentIds: string[];
  linkedStudentEmails: string[];
  observerAllowed: boolean;
  zaloContact: string;
  notes: string;
  status: 'active' | 'paused';
  createdAt: string;
  updatedAt: string;
}

export type StudyGroupMode = 'multi_grade_zpd' | 'grade_cohort' | 'coaching_1on1';

export interface StudyGroupItem {
  id: string;
  name: string;
  mode: StudyGroupMode;
  grades: string[];
  teacherId: string;
  teacherName: string;
  teacherEmail: string;
  studentIds: string[];
  studentEmails: string[];
  roomId: string;
  weeklyPattern: string;
  status: 'active' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface ClassScheduleItem {
  id: string;
  groupId: string;
  groupName: string;
  title: string;
  roomId: string;
  teacherName: string;
  teacherEmail: string;
  participantEmails: string[];
  startAtIso: string;
  endAtIso: string;
  status: 'scheduled' | 'live' | 'completed' | 'cancelled';
  reminder10mSent: boolean;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export interface AcademySnapshot {
  teachers: TeacherRosterItem[];
  students: StudentRosterItem[];
  parents?: ParentRosterItem[];
  groups: StudyGroupItem[];
  schedules: ClassScheduleItem[];
  updatedAt: string;
}

export function createInitialAcademySnapshot(): AcademySnapshot {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  // Seed one upcoming session starting in 8 minutes so the 10-minute auto-reminder & countdown work live immediately!
  const in8MinStart = new Date(now + 8 * 60 * 1000).toISOString();
  const in8MinEnd = new Date(now + 98 * 60 * 1000).toISOString();
  const tomorrowStart = new Date(now + 24 * 60 * 60 * 1000).toISOString();
  const tomorrowEnd = new Date(now + 25.5 * 60 * 60 * 1000).toISOString();
  const in3DaysStart = new Date(now + 72 * 60 * 60 * 1000).toISOString();
  const in3DaysEnd = new Date(now + 73.5 * 60 * 60 * 1000).toISOString();

  const teachers: TeacherRosterItem[] = [
    {
      id: 'tch-khoi',
      fullName: 'ThS. Nguyễn Minh Khôi',
      email: 'toankhaisang@gmail.com',
      phoneMasked: '090****688',
      specialties: 'Toán đa cấp ZPD · Đại số, Hình học phẳng & Giải tích',
      gradesTaught: ['Lớp 5', 'Lớp 8', 'Lớp 9', 'Lớp 11'],
      bio: 'Giám đốc Học thuật TKS — phụ trách các ca liên thông xuyên cấp ZPD 4 bảng song song.',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tch-lan',
      fullName: 'Cô Trần Phương Lan',
      email: 'lan.toankhaisang@gmail.com',
      phoneMasked: '091****245',
      specialties: 'Toán Tiểu học · Sơ đồ đoạn thẳng & Chuyển cấp lớp 5→6',
      gradesTaught: ['Lớp 4', 'Lớp 5', 'Lớp 6'],
      bio: '10 năm thiết kế giáo trình trực quan giúp học sinh tiểu học yêu môn Toán tự nhiên.',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tch-duc',
      fullName: 'Thầy Hoàng Anh Đức',
      email: 'duc.toankhaisang@gmail.com',
      phoneMasked: '098****519',
      specialties: 'Giải tích trực quan · Luyện thi THPT Quốc gia & Oxyz',
      gradesTaught: ['Lớp 10', 'Lớp 11', 'Lớp 12'],
      bio: 'Chuyên gia trực quan hóa Hàm số, Đạo hàm và Tích phân mục tiêu 9.0+.',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const students: StudentRosterItem[] = [
    {
      id: 'st-minhan',
      fullName: 'Nguyễn Minh An',
      studentEmail: 'phuhuynh.minhan@gmail.com',
      emailOwnerType: 'parent_guardian',
      grade: 'Lớp 5',
      parentName: 'Chị Nguyễn Lan Anh',
      phoneMasked: '090****112',
      zpdLevel: 'in_zpd',
      groupIds: ['grp-zpd-multi-1'],
      status: 'active',
      schoolName: 'TH Thực nghiệm Nguyễn Bỉnh Khiêm',
      tuitionStatus: 'paid',
      parent1Name: 'Chị Nguyễn Lan Anh (Mẹ)',
      parent1Email: 'me.minhan@gmail.com',
      parent1Phone: '090****112',
      parent2Name: 'Anh Nguyễn Văn Hùng (Cha)',
      parent2Email: 'cha.minhan@gmail.com',
      parent2Phone: '090****889',
      deviceLockEnabled: true,
      customTags: ['Chuyển cấp 5→6', 'Chăm phát biểu'],
      notes: 'Phụ huynh cả Cha và Mẹ thường xuyên dự thính từ hai địa điểm khác nhau.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'st-minhquan',
      fullName: 'Trần Minh Quân',
      studentEmail: 'minhquan.tks8@gmail.com',
      emailOwnerType: 'student',
      grade: 'Lớp 8',
      parentName: 'Anh Trần Quốc Bảo',
      phoneMasked: '091****347',
      zpdLevel: 'stuck',
      groupIds: ['grp-zpd-multi-1', 'grp-lop8-chuyen'],
      status: 'active',
      schoolName: 'THCS Nguyễn Du',
      tuitionStatus: 'paid',
      parent1Name: 'Anh Trần Quốc Bảo (Cha)',
      parent1Email: 'cha.minhquan@gmail.com',
      parent1Phone: '091****347',
      parent2Name: 'Chị Lê Mỹ Duyên (Mẹ)',
      parent2Email: 'me.minhquan@gmail.com',
      parent2Phone: '091****612',
      deviceLockEnabled: true,
      customTags: ['Cần gỡ nút Hình 8', 'Dùng Casio 580VN X'],
      notes: 'Cần nhắc con cẩn thận dấu khi chuyển vế phương trình.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'st-khanhlinh',
      fullName: 'Phạm Khánh Linh',
      studentEmail: 'khanhlinh.tks9@gmail.com',
      emailOwnerType: 'student',
      grade: 'Lớp 9',
      parentName: 'Chị Phạm Thu Hà',
      phoneMasked: '098****821',
      zpdLevel: 'independent',
      groupIds: ['grp-zpd-multi-1'],
      status: 'active',
      schoolName: 'THCS Lê Quý Đôn',
      tuitionStatus: 'scholarship',
      parent1Name: 'Chị Phạm Thu Hà (Mẹ)',
      parent1Email: 'me.khanhlinh@gmail.com',
      parent1Phone: '098****821',
      deviceLockEnabled: true,
      customTags: ['Mục tiêu Chuyên Toán', 'Học bổng TKS'],
      notes: 'Tư duy tự chủ tốt, có thể làm học sinh trợ giảng đồng đẳng tầng 2.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'st-giahuy',
      fullName: 'Võ Gia Huy',
      studentEmail: 'giahuy.tks11@gmail.com',
      emailOwnerType: 'student',
      grade: 'Lớp 11',
      parentName: 'Anh Võ Thành Nam',
      phoneMasked: '093****604',
      zpdLevel: 'stuck',
      groupIds: ['grp-zpd-multi-1', 'grp-lop11-giaitich'],
      status: 'active',
      schoolName: 'THPT Gia Định',
      tuitionStatus: 'due_soon',
      parent1Name: 'Anh Võ Thành Nam (Cha)',
      parent1Email: 'cha.giahuy@gmail.com',
      parent1Phone: '093****604',
      parent2Name: 'Chị Đặng Thu Thủy (Mẹ)',
      parent2Email: 'me.giahuy@gmail.com',
      parent2Phone: '093****901',
      deviceLockEnabled: true,
      customTags: ['Ôn Giải tích 11', 'Cần Flexio Fx799VN'],
      notes: 'Đang bứt phá chuyên đề Đạo hàm & Tiếp tuyến.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const parents: ParentRosterItem[] = [
    {
      id: 'par-lananh',
      fullName: 'Chị Nguyễn Lan Anh',
      email: 'me.minhan@gmail.com',
      phoneMasked: '090****112',
      relationship: 'mother',
      linkedStudentIds: ['st-minhan'],
      linkedStudentEmails: ['phuhuynh.minhan@gmail.com'],
      observerAllowed: true,
      zaloContact: 'Zalo 090****112',
      notes: 'Dự thính tại nhà — rất thích xem lại video buổi học cuối tuần.',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'par-vanhung',
      fullName: 'Anh Nguyễn Văn Hùng',
      email: 'cha.minhan@gmail.com',
      phoneMasked: '090****889',
      relationship: 'father',
      linkedStudentIds: ['st-minhan'],
      linkedStudentEmails: ['phuhuynh.minhan@gmail.com'],
      observerAllowed: true,
      zaloContact: 'Zalo 090****889',
      notes: 'Hay đi công tác nên dự thính song song cùng mẹ từ khác IP/địa điểm.',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'par-quocbao',
      fullName: 'Anh Trần Quốc Bảo',
      email: 'cha.minhquan@gmail.com',
      phoneMasked: '091****347',
      relationship: 'father',
      linkedStudentIds: ['st-minhquan'],
      linkedStudentEmails: ['minhquan.tks8@gmail.com'],
      observerAllowed: true,
      zaloContact: 'Zalo 091****347',
      notes: 'Theo sát lộ trình Hình học 8 của Minh Quân.',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'par-myduyen',
      fullName: 'Chị Lê Mỹ Duyên',
      email: 'me.minhquan@gmail.com',
      phoneMasked: '091****612',
      relationship: 'mother',
      linkedStudentIds: ['st-minhquan'],
      linkedStudentEmails: ['minhquan.tks8@gmail.com'],
      observerAllowed: true,
      zaloContact: 'Zalo 091****612',
      notes: 'Nhận báo cáo tiến bộ ZPD qua Zalo & Gmail mỗi tối Thứ 5.',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'par-thuha',
      fullName: 'Chị Phạm Thu Hà',
      email: 'me.khanhlinh@gmail.com',
      phoneMasked: '098****821',
      relationship: 'mother',
      linkedStudentIds: ['st-khanhlinh'],
      linkedStudentEmails: ['khanhlinh.tks9@gmail.com'],
      observerAllowed: true,
      zaloContact: 'Zalo 098****821',
      notes: 'Phụ huynh Khánh Linh (Lớp 9 mục tiêu chuyên Toán).',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'par-thanhnam',
      fullName: 'Anh Võ Thành Nam',
      email: 'cha.giahuy@gmail.com',
      phoneMasked: '093****604',
      relationship: 'father',
      linkedStudentIds: ['st-giahuy'],
      linkedStudentEmails: ['giahuy.tks11@gmail.com'],
      observerAllowed: true,
      zaloContact: 'Zalo 093****604',
      notes: 'Nhờ thầy hỗ trợ thêm phần Giải tích 11.',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const groups: StudyGroupItem[] = [
    {
      id: 'grp-zpd-multi-1',
      name: 'Ca ZPD Đa Cấp Liên Thông (Lớp 5 · 8 · 9 · 11)',
      mode: 'multi_grade_zpd',
      grades: ['Lớp 5', 'Lớp 8', 'Lớp 9', 'Lớp 11'],
      teacherId: 'tch-khoi',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      teacherEmail: 'toankhaisang@gmail.com',
      studentIds: ['st-minhan', 'st-minhquan', 'st-khanhlinh', 'st-giahuy'],
      studentEmails: [
        'phuhuynh.minhan@gmail.com',
        'minhquan.tks8@gmail.com',
        'khanhlinh.tks9@gmail.com',
        'giahuy.tks11@gmail.com',
        'duyvothucduong@gmail.com',
      ],
      roomId: 'tks-zpd-room-1',
      weeklyPattern: 'Thứ 3 & Thứ 5 · 19:30 – 21:00',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'grp-lop8-chuyen',
      name: 'Nhóm Khối 8 — Đại số & Hình học Bản chất',
      mode: 'grade_cohort',
      grades: ['Lớp 8'],
      teacherId: 'tch-khoi',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      teacherEmail: 'toankhaisang@gmail.com',
      studentIds: ['st-minhquan'],
      studentEmails: ['minhquan.tks8@gmail.com', 'duyvothucduong@gmail.com'],
      roomId: 'tks-lop8-room',
      weeklyPattern: 'Thứ 4 & Chủ nhật · 18:00 – 19:30',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'grp-lop11-giaitich',
      name: 'Kèm Chuyên sâu Lớp 11 — Đạo hàm & Tiếp tuyến',
      mode: 'coaching_1on1',
      grades: ['Lớp 11'],
      teacherId: 'tch-duc',
      teacherName: 'Thầy Hoàng Anh Đức',
      teacherEmail: 'duc.toankhaisang@gmail.com',
      studentIds: ['st-giahuy'],
      studentEmails: ['giahuy.tks11@gmail.com', 'duyvothucduong@gmail.com'],
      roomId: 'tks-lop11-room',
      weeklyPattern: 'Thứ 7 · 09:00 – 10:30',
      status: 'active',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  const schedules: ClassScheduleItem[] = [
    {
      id: 'sch-zpd-live-now',
      groupId: 'grp-zpd-multi-1',
      groupName: 'Ca ZPD Đa Cấp Liên Thông (Lớp 5 · 8 · 9 · 11)',
      title: 'Buổi học Trực tuyến ZPD: Độ dốc · Hệ số góc · Đạo hàm Tiếp tuyến',
      roomId: 'tks-zpd-room-1',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      teacherEmail: 'toankhaisang@gmail.com',
      participantEmails: [
        'toankhaisang@gmail.com',
        'duyvothucduong@gmail.com',
        'phuhuynh.minhan@gmail.com',
        'minhquan.tks8@gmail.com',
        'khanhlinh.tks9@gmail.com',
        'giahuy.tks11@gmail.com',
      ],
      startAtIso: in8MinStart,
      endAtIso: in8MinEnd,
      status: 'scheduled',
      reminder10mSent: false,
      notes: 'Nhắc các em chuẩn bị vở nháp hoặc chụp sẵn câu hỏi cần thầy gỡ nút thắt lên bảng.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sch-lop8-next',
      groupId: 'grp-lop8-chuyen',
      groupName: 'Nhóm Khối 8 — Đại số & Hình học Bản chất',
      title: 'Phân tích ngược & Vẽ đường phụ trong Hình học phẳng Lớp 8',
      roomId: 'tks-lop8-room',
      teacherName: 'ThS. Nguyễn Minh Khôi',
      teacherEmail: 'toankhaisang@gmail.com',
      participantEmails: ['toankhaisang@gmail.com', 'minhquan.tks8@gmail.com', 'duyvothucduong@gmail.com'],
      startAtIso: tomorrowStart,
      endAtIso: tomorrowEnd,
      status: 'scheduled',
      reminder10mSent: false,
      notes: 'Thầy sẽ nhúng phiếu đề PDF 5 bài hình để cả nhóm vẽ trực tiếp trên bảng CAD.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sch-lop11-next',
      groupId: 'grp-lop11-giaitich',
      groupName: 'Kèm Chuyên sâu Lớp 11 — Đạo hàm & Tiếp tuyến',
      title: 'Ý nghĩa hình học của Đạo hàm & Tiếp tuyến Parabol',
      roomId: 'tks-lop11-room',
      teacherName: 'Thầy Hoàng Anh Đức',
      teacherEmail: 'duc.toankhaisang@gmail.com',
      participantEmails: ['duc.toankhaisang@gmail.com', 'giahuy.tks11@gmail.com', 'duyvothucduong@gmail.com'],
      startAtIso: in3DaysStart,
      endAtIso: in3DaysEnd,
      status: 'scheduled',
      reminder10mSent: false,
      notes: 'Mang theo 2 câu tiếp tuyến trong đề kiểm tra giữa kỳ để phân tích trên bảng đa phương tiện.',
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];

  return {
    teachers,
    students,
    parents,
    groups,
    schedules,
    updatedAt: nowIso,
  };
}
