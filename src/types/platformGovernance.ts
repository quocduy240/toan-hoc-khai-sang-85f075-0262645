/**
 * Platform Governance Types — Toán Học Khai Sáng (TKS)
 * Covers:
 * 1. MOET-Approved Scientific Calculators catalog, frontend availability toggles, & regulation upgrades
 * 2. Classroom Anti-Account-Sharing Student Login Security (1 concurrent session) & Parent Observer Concurrency (Max 2: Cha & Mẹ)
 * 3. Controlled Social Sharing & Viral Growth Engine
 */

export type MoetCalculatorEngineProfile =
  | 'casio_580vnx'
  | 'casio_880btg'
  | 'vinacal_680ex'
  | 'flexio_fx799vn'
  | 'custom_moet';

export interface MoetCalculatorModel {
  id: string;
  name: string;
  brand: string;
  engineProfile: MoetCalculatorEngineProfile;
  moetCircularRef: string;
  approvedForExams: string;
  enabledOnFrontend: boolean;
  allowedInExamMode: boolean;
  themeAccent: string;
  badgeLabel: string;
  features: string[];
  notes: string;
  versionTag: string;
  updatedAt: string;
}

export type StudentDuplicatePolicyAction = 'block_second' | 'kick_previous';

export interface ClassroomSecurityPolicy {
  studentMaxConcurrent: number; // Strictly 1 to stop account sharing
  parentMaxConcurrentPerStudent: number; // Default 2 (Cha & Mẹ at 2 different locations)
  studentDuplicateAction: StudentDuplicatePolicyAction;
  detectIpAndDeviceFingerprint: boolean;
  allowTeacherDeviceOverride: boolean;
  sessionHeartbeatTimeoutSec: number;
}

export interface SocialSharePolicy {
  enabled: boolean;
  allowResourceShare: boolean;
  allowAchievementCards: boolean;
  allowCenterActivitiesShare: boolean;
  defaultHashtags: string[];
  referralUtmSource: string;
  centerShareTagline: string;
}

export interface ClassroomControlPolicy {
  defaultWhiteboardMode: 'simple' | 'advanced';
  allowPersonalGoogleDrive: boolean;
  allowAiHandwritingToLatex: boolean;
  calculatorDefaultDockCorner: 'bottom-right' | 'bottom-left';
  masterMuteStudentsByDefault: boolean;
  emergencyMicEnabled: boolean;
  emergencyMicCooldownMinutes: number; // 0 = chỉ mở lượt tiếp khi Giáo viên cho phép; mặc định 5 phút (hoặc 10 phút)
  emergencyMicMaxDurationSec: number; // Mặc định 20 giây tự trả mic về Thầy
  allowTeacherOverrideMicPolicy: boolean;
}

export interface PlatformGovernanceConfig {
  moetRegulationRef: string;
  examModeLockEnabled: boolean;
  calculators: MoetCalculatorModel[];
  securityPolicy: ClassroomSecurityPolicy;
  socialSharePolicy: SocialSharePolicy;
  classroomControlPolicy: ClassroomControlPolicy;
  updatedAt: string;
}

export type ClassroomSessionRole = 'student' | 'parent' | 'teacher' | 'admin';

export interface ActiveClassroomSessionRecord {
  sessionId: string;
  roomId: string;
  role: ClassroomSessionRole;
  accountEmail: string;
  displayName: string;
  /** For parent observers: the student they are observing (enforces max 2 parents per student). */
  targetStudentEmail?: string;
  targetStudentName?: string;
  parentSlot?: 1 | 2;
  parentRelationshipLabel?: string;
  deviceFingerprint: string;
  deviceSummary: string;
  maskedIp: string;
  locationHint: string;
  status: 'active' | 'revoked';
  joinedAt: string;
  lastHeartbeatAt: string;
}

export type ClassroomSecurityAlertType =
  | 'student_duplicate_login'
  | 'parent_limit_exceeded'
  | 'teacher_device_override';

export interface ClassroomSecurityAlert {
  id: string;
  roomId: string;
  type: ClassroomSecurityAlertType;
  severity: 'high' | 'medium' | 'info';
  accountEmail: string;
  targetStudentEmail?: string;
  displayName: string;
  existingMaskedIp: string;
  existingDeviceSummary: string;
  incomingMaskedIp: string;
  incomingDeviceSummary: string;
  incomingDeviceFingerprint: string;
  actionTaken: string;
  messageVi: string;
  resolved: boolean;
  resolvedBy?: string;
  createdAt: string;
}

export interface SessionCheckinPayload {
  roomId: string;
  role: ClassroomSessionRole;
  accountEmail: string;
  displayName: string;
  deviceFingerprint: string;
  deviceSummary: string;
  targetStudentEmail?: string;
  targetStudentName?: string;
  parentRelationshipLabel?: string;
  /** Optional simulated location label for security verification / admin testing */
  simulatedLocationHint?: string;
  simulatedIpOverride?: string;
}

export interface SessionCheckinResponse {
  allowed: boolean;
  sessionId?: string;
  status:
    | 'ok'
    | 'parent_slot_assigned'
    | 'blocked_duplicate_student'
    | 'kicked_previous_student'
    | 'blocked_parent_limit';
  parentSlot?: 1 | 2;
  activeParentCount?: number;
  maxParentAllowed?: number;
  maskedIp: string;
  messageVi: string;
  conflictAlert?: ClassroomSecurityAlert;
}

export function createInitialPlatformGovernanceConfig(): PlatformGovernanceConfig {
  const now = new Date().toISOString();
  return {
    moetRegulationRef: 'Quy chế thi tốt nghiệp THPT & Tuyển sinh vào 10 — Bộ GD&ĐT Việt Nam (Cập nhật 2025–2026)',
    examModeLockEnabled: false,
    calculators: [
      {
        id: 'calc-casio-580vnx',
        name: 'Casio fx-580VN X (ClassWiz)',
        brand: 'Casio',
        engineProfile: 'casio_580vnx',
        moetCircularRef: 'Phụ lục Quy chế thi Bộ GD&ĐT — Nhóm Casio fx-580VN X',
        approvedForExams: 'Thi vào 10 & THPT Quốc gia',
        enabledOnFrontend: true,
        allowedInExamMode: true,
        themeAccent: '#0F2D52',
        badgeLabel: 'Phổ biến nhất',
        features: [
          'Hiển thị sách giáo khoa Natural-V.P.A.M (KaTeX)',
          'Chuyển đổi phân số chính xác S⇔D',
          'Giải PT bậc 2, bậc 3 & Hệ PT 2 ẩn',
          'Đạo hàm tại điểm d/dx & Tích phân xác định ∫',
          'Bảng giá trị hàm số TABLE f(x) & Tổ hợp nCr/nPr',
        ],
        notes: 'Mẫu chuẩn dùng trong đa số phòng thi THCS & THPT tại Việt Nam.',
        versionTag: 'v2.4-MOET',
        updatedAt: now,
      },
      {
        id: 'calc-casio-880btg',
        name: 'Casio fx-880BTG (Thế hệ mới)',
        brand: 'Casio',
        engineProfile: 'casio_880btg',
        moetCircularRef: 'Công văn Bộ GD&ĐT bổ sung Casio fx-880BTG (Chuẩn GDPT 2018)',
        approvedForExams: 'GDPT 2018 · Vào 10 & THPT',
        enabledOnFrontend: true,
        allowedInExamMode: true,
        themeAccent: '#1D4ED8',
        badgeLabel: 'GDPT 2018',
        features: [
          'Menu biểu tượng trực quan · Xác suất & Thống kê nhanh',
          'Chuyển đổi phân số S⇔D & Định dạng số chuẩn',
          'Giải phương trình, Hệ phương trình & Bảng giá trị f(x)',
          'Tính nhanh đạo hàm d/dx, tích phân ∫ & tổ hợp xác suất',
        ],
        notes: 'Tối ưu cho chương trình Toán GDPT 2018 với phần Thống kê & Xác suất trực quan.',
        versionTag: 'v2.4-MOET',
        updatedAt: now,
      },
      {
        id: 'calc-vinacal-680ex',
        name: 'Vinacal 680EX Plus',
        brand: 'Vinacal',
        engineProfile: 'vinacal_680ex',
        moetCircularRef: 'Danh mục máy tính cầm tay không có chức năng soạn thảo văn bản — Bộ GD&ĐT',
        approvedForExams: 'THCS · Thi vào 10 & THPT',
        enabledOnFrontend: true,
        allowedInExamMode: true,
        themeAccent: '#047857',
        badgeLabel: 'Có Lim & Đỉnh Parabol',
        features: [
          'Tính nhanh Giới hạn hàm số Lim (x → a) trực tiếp',
          'Tìm tọa độ Đỉnh Parabol y = ax² + bx + c tức thì',
          'Giải PT bậc 2/3, Hệ PT 2 ẩn & Phân số S⇔D',
          'Tích phân ∫, Đạo hàm d/dx & Bảng giá trị TABLE',
        ],
        notes: 'Được học sinh lớp 9–12 ưa chuộng nhờ phím tính nhanh Lim và Đỉnh Parabol.',
        versionTag: 'v2.1-MOET',
        updatedAt: now,
      },
      {
        id: 'calc-flexio-fx799vn',
        name: 'Thiên Long Flexio Fx799VN',
        brand: 'Thiên Long Flexio',
        engineProfile: 'flexio_fx799vn',
        moetCircularRef: 'Danh mục máy tính khoa học được phép mang vào phòng thi — Bộ GD&ĐT',
        approvedForExams: 'THCS & THPT (Hỗ trợ Oxyz)',
        enabledOnFrontend: true,
        allowedInExamMode: true,
        themeAccent: '#7C3AED',
        badgeLabel: 'Chuyên Hình Oxyz',
        features: [
          'Bộ công cụ Hình học không gian Oxyz (Tích vô hướng, Tích có hướng, Độ dài vector)',
          'Giải PT bậc 2/3, Hệ PT & Đạo hàm / Tích phân',
          'Hiển thị công thức sắc nét & Chuyển đổi phân số S⇔D',
          'Thương hiệu Việt chuẩn chương trình mới',
        ],
        notes: 'Rất mạnh cho lớp 12 chuyên đề Hình học tọa độ Oxyz và Xác suất.',
        versionTag: 'v1.9-MOET',
        updatedAt: now,
      },
    ],
    securityPolicy: {
      studentMaxConcurrent: 1,
      parentMaxConcurrentPerStudent: 2,
      studentDuplicateAction: 'block_second',
      detectIpAndDeviceFingerprint: true,
      allowTeacherDeviceOverride: true,
      sessionHeartbeatTimeoutSec: 90,
    },
    socialSharePolicy: {
      enabled: true,
      allowResourceShare: true,
      allowAchievementCards: true,
      allowCenterActivitiesShare: true,
      defaultHashtags: ['#ToanHocKhaiSang', '#TuDuyZPD', '#HocToanBanChat', '#ToanKhaiSangApp'],
      referralUtmSource: 'tks_community_share',
      centerShareTagline: 'Hiểu bản chất Toán học · Không học vẹt · Đồng hành cùng Vygotsky ZPD',
    },
    classroomControlPolicy: {
      defaultWhiteboardMode: 'simple',
      allowPersonalGoogleDrive: true,
      allowAiHandwritingToLatex: true,
      calculatorDefaultDockCorner: 'bottom-right',
      masterMuteStudentsByDefault: true,
      emergencyMicEnabled: true,
      emergencyMicCooldownMinutes: 5,
      emergencyMicMaxDurationSec: 20,
      allowTeacherOverrideMicPolicy: true,
    },
    updatedAt: now,
  };
}
