import type { StudentZpdState } from '../data/zpdClassroomData';

export interface TeacherRosterItem {
  id: string;
  fullName: string;
  email: string; // Normalized lowercase Gmail
  phoneMasked: string;
  specialties: string;
  gradesTaught: string[];
  bio: string;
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
    groups,
    schedules,
    updatedAt: nowIso,
  };
}
