import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ShieldCheck,
  Lock,
  LogIn,
  LogOut,
  Save,
  Plus,
  Trash2,
  Database,
  CheckCircle2,
  AlertTriangle,
  BookOpen,
  Users,
  FileText,
  HelpCircle,
  Search,
  Megaphone,
  Layers,
  Loader2,
  Crown,
  UserCog,
  Calendar,
  GraduationCap,
  Youtube,
  Bot,
  Calculator,
  BookMarked,
  Inbox,
  Lightbulb,
  ShoppingBag,
  Bell,
  LayoutDashboard,
  ShoppingCart,
  Wallet,
  Briefcase,
  PanelLeftClose,
  PanelLeftOpen,
  Copy,
  X,
  Menu,
  Globe,
  ArrowUpRight,
  Cloud,
  Palette,
  RotateCcw,
  Phone,
  Mail,
  MapPin,
  Upload,
} from 'lucide-react';
import { AdminAcademyManager } from './AdminAcademyManager';
import { AdminPlatformGovernancePanel } from './AdminPlatformGovernancePanel';
import { AdminSystemAuditPanel } from './AdminSystemAuditPanel';
import { AdminCommerceAndAiAgentPanel } from './AdminCommerceAndAiAgentPanel';
import { ErpExecutiveOverviewPanel } from './ErpExecutiveOverviewPanel';
import { ErpPosTerminalPanel } from './ErpPosTerminalPanel';
import { ErpAccountingTaxPanel } from './ErpAccountingTaxPanel';
import { ErpMarketingAffiliatePanel } from './ErpMarketingAffiliatePanel';
import { ErpTeacherProSuitePanel } from './ErpTeacherProSuitePanel';
import { CloudflareEdgeAndMeetPanel } from './CloudflareEdgeAndMeetPanel';
import { InteractiveZpdHandbook } from './InteractiveZpdHandbook';
import { SuperAdminUpgradeInbox } from './SuperAdminUpgradeInbox';
import { ContextualUpgradeProposalModal } from './ContextualUpgradeProposalModal';
import { EdgeGovernanceCenter } from './EdgeGovernanceCenter';
import { useToast } from './ToastProvider';
import type {
  ErpSystemState,
  ErpTaxRegime,
  ErpTaxReportSummary,
} from '../types/erpPosSystem';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import {
  DEFAULT_CMS_APPEARANCE,
  DEFAULT_CMS_CONTACT,
  type CmsArticle,
  type CmsCourse,
  type CmsData,
  type CmsFaculty,
  type CmsFaq,
  type Lang,
} from '../types/app';
import type { AuditLogRecord, OpsRole, UserProfileRecord } from '../types/operations';
import type { YoutubePublishConfig } from '../types/recordings';
import { createInitialYoutubeConfig } from '../types/recordings';
import {
  fetchRecordingsSnapshot,
  mirrorYoutubeConfigToFirestore,
  saveYoutubeConfigApi,
} from '../services/recordingsService';
import { BRAND_CONFIG, FALLBACK_CMS } from '../data/content';
import {
  OFFICIAL_ADMIN_EMAIL,
  SUPER_ADMIN_EMAIL,
  ensureUserProfile,
  isBootstrappedAdminUser,
  isSuperAdminUser,
  saveSiteCmsAndAudit,
  subscribeAuditLogs,
  subscribeUsers,
  updateUserRoleAndAudit,
} from '../services/operationsService';

interface BackendCmsPortalProps {
  lang: Lang;
  cms: CmsData;
  onCmsUpdated: (next: CmsData) => void;
  onBackToHome: () => void;
  onOpenZpdClassroom: (roomId?: string) => void;
  onOpenOperationsPortal: () => void;
  onOpenLibrary?: () => void;
  onOpenRecordingsArchive?: () => void;
  onOpenGoogleMeetPreview?: (view: 'sidepanel' | 'mainstage' | 'exam') => void;
  onOpenPublicLiveWatch?: () => void;
  initialTab?: BackendTab;
}

export type BackendTab =
  | 'erp_overview'
  | 'erp_pos'
  | 'erp_accounting'
  | 'erp_marketing'
  | 'erp_teacher_saas'
  | 'brand'
  | 'courses'
  | 'faculty'
  | 'articles'
  | 'faqs'
  | 'promo_seo'
  | 'academy_roster'
  | 'academy_schedule'
  | 'platform_controls'
  | 'pos_ai_commerce'
  | 'youtube_archive'
  | 'governance'
  | 'cloudflare_edge'
  | 'backend_handbook'
  | 'upgrade_inbox';

export function BackendCmsPortal({
  lang,
  cms,
  onCmsUpdated,
  onBackToHome,
  onOpenZpdClassroom,
  onOpenOperationsPortal,
  onOpenLibrary,
  onOpenRecordingsArchive,
  onOpenGoogleMeetPreview,
  onOpenPublicLiveWatch,
  initialTab,
}: BackendCmsPortalProps) {
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfileRecord | null>(null);
  const [serverAdminVerified, setServerAdminVerified] = useState<{
    verified: boolean;
    isSuperAdmin: boolean;
    email: string;
    verifiedAt: string;
  } | null>(null);
  const [verifyingServerAuth, setVerifyingServerAuth] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<BackendTab>(initialTab || 'erp_overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('tks-be-sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [roleLens, setRoleLens] = useState<'all' | 'commerce' | 'academy' | 'growth' | 'system'>('all');
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [erpData, setErpData] = useState<
    (ErpSystemState & { taxReport: ErpTaxReportSummary; unreadNotificationsCount: number }) | null
  >(null);
  const [erpLoading, setErpLoading] = useState(true);
  const [erpError, setErpError] = useState<string | null>(null);
  const [erpTaxRegime, setErpTaxRegime] = useState<ErpTaxRegime>('enterprise_vat_cit');
  const [erpTaxPeriod, setErpTaxPeriod] = useState<'all' | 'this_month' | 'this_quarter'>('all');
  const [erpSeeding, setErpSeeding] = useState(false);
  const [clearingSampleData, setClearingSampleData] = useState(false);
  const [sidebarConfirmClear, setSidebarConfirmClear] = useState(false);

  const [ytConfig, setYtConfig] = useState<YoutubePublishConfig>(createInitialYoutubeConfig);
  const [ytEmailsInput, setYtEmailsInput] = useState<string>(
    createInitialYoutubeConfig().reportRecipientEmails.join(', ')
  );
  const [savingYtConfig, setSavingYtConfig] = useState(false);
  const [draft, setDraft] = useState<CmsData>(() => ({
    ...FALLBACK_CMS,
    ...cms,
    contact: { ...DEFAULT_CMS_CONTACT, ...(cms.contact || {}) },
    appearance: { ...DEFAULT_CMS_APPEARANCE, ...(cms.appearance || {}) },
    faculty: cms.faculty && cms.faculty.length > 0 ? cms.faculty : FALLBACK_CMS.faculty || [],
  }));
  const [saving, setSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [conflictState, setConflictState] = useState<{
    serverUpdatedAt?: string;
    message: string;
    pendingSummary?: string;
    pendingOverride?: CmsData;
  } | null>(null);
  const [reloadingLatest, setReloadingLatest] = useState(false);
  const toast = useToast();

  // Governance data (for SuperAdmin / Admin)
  const [usersList, setUsersList] = useState<UserProfileRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogRecord[]>([]);
  const [busyRoleUid, setBusyRoleUid] = useState<string | null>(null);
  const [upgradeProposalCtx, setUpgradeProposalCtx] = useState<string | null>(null);

  const isSuperAdmin =
    Boolean(serverAdminVerified?.isSuperAdmin) || isSuperAdminUser(authUser);
  const isOfficialAdmin =
    Boolean(serverAdminVerified?.verified) ||
    isBootstrappedAdminUser(authUser) ||
    profile?.role === 'admin';
  const hasBackendAccess = Boolean(
    authUser && authUser.emailVerified && (serverAdminVerified?.verified || isSuperAdmin || isOfficialAdmin)
  );

  async function verifyAdminWithServer(user: User): Promise<boolean> {
    setVerifyingServerAuth(true);
    try {
      const idToken = await user.getIdToken(true);
      const res = await fetch('/api/auth/verify-admin', {
        headers: { Authorization: `Bearer ${idToken}` },
      });
      if (res.ok) {
        const data = (await res.json()) as {
          verified?: boolean;
          isSuperAdmin?: boolean;
          email?: string;
          verifiedAt?: string;
        };
        setServerAdminVerified({
          verified: Boolean(data.verified),
          isSuperAdmin: Boolean(data.isSuperAdmin),
          email: data.email || user.email || '',
          verifiedAt: data.verifiedAt || new Date().toISOString(),
        });
        return true;
      }
      setServerAdminVerified(null);
      return false;
    } catch {
      // Fallback to client verified admin check only if server is temporarily unreachable
      const clientAllowed = Boolean(
        user.emailVerified && (isSuperAdminUser(user) || isBootstrappedAdminUser(user))
      );
      if (clientAllowed) {
        setServerAdminVerified({
          verified: true,
          isSuperAdmin: isSuperAdminUser(user),
          email: user.email || '',
          verifiedAt: new Date().toISOString(),
        });
      }
      return clientAllowed;
    } finally {
      setVerifyingServerAuth(false);
    }
  }

  async function refreshErpBootstrap(
    nextRegime: ErpTaxRegime = erpTaxRegime,
    nextPeriod: 'all' | 'this_month' | 'this_quarter' = erpTaxPeriod
  ) {
    setErpLoading(true);
    setErpError(null);
    try {
      const res = await fetch(
        `/api/erp/bootstrap?regime=${encodeURIComponent(nextRegime)}&period=${encodeURIComponent(nextPeriod)}`
      );
      if (!res.ok) {
        throw new Error(`Không thể tải dữ liệu ERP (HTTP ${res.status}).`);
      }
      const raw = await res.json();
      const data = raw && typeof raw === 'object' && 'data' in raw && raw.data ? raw.data : raw;
      if (data && data.taxReport) {
        setErpData(data);
      } else {
        throw new Error('Dữ liệu báo cáo tài chính ERP chưa hợp lệ.');
      }
    } catch (err) {
      setErpError(err instanceof Error ? err.message : 'Không thể kết nối máy chủ ERP.');
    } finally {
      setErpLoading(false);
    }
  }

  async function handleResetFullErpSeed() {
    setErpSeeding(true);
    setSaveBanner(null);
    try {
      const res = await fetch('/api/system/seed-all', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Không thể nạp dữ liệu mẫu (HTTP ${res.status}).`);
      }
      if (data.erp && data.erp.taxReport) {
        setErpData(data.erp);
      } else {
        await refreshErpBootstrap();
      }
      const s = data.summary;
      const okMsg = s
        ? `Đã nạp đầy đủ Dữ Liệu Mẫu FE + BE (${s.backendErpAndGovernance.erpCatalogProducts} SP POS, ${s.backendErpAndGovernance.erpPosOrders} đơn 5 cổng VN, ${s.frontend.onlineAssignments} đề thi online / Meet, ${s.classroomAndRoles.students} học sinh ZPD). Thông tin & Giao diện Frontend của bạn được giữ nguyên 100%!`
        : 'Đã nạp toàn bộ Bộ Dữ Liệu Mẫu Chuẩn cho Frontend & Backend (giữ nguyên thông tin & giao diện Frontend)!';
      setSaveBanner({ type: 'ok', text: okMsg });
      toast.success(okMsg);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Lỗi khi nạp dữ liệu mẫu.';
      setSaveBanner({ type: 'err', text: errMsg });
      toast.error(errMsg);
    } finally {
      setErpSeeding(false);
    }
  }

  async function handleClearAllSampleData() {
    setClearingSampleData(true);
    setSaveBanner(null);
    try {
      const res = await fetch('/api/system/clear-sample-data', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error || `Không thể xoá dữ liệu mẫu (HTTP ${res.status}).`);
      }
      if (data.erp && data.erp.taxReport) {
        setErpData(data.erp);
      } else {
        await refreshErpBootstrap();
      }
      setSidebarConfirmClear(false);
      const okMsg =
        'Đã xoá toàn bộ dữ liệu mẫu và trả hệ thống về hiện trạng sạch ban đầu. Toàn bộ Thông tin, Thương hiệu & Giao diện Frontend của bạn vẫn được bảo toàn 100%!';
      setSaveBanner({ type: 'ok', text: okMsg });
      toast.success(okMsg);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Lỗi khi xoá dữ liệu mẫu.';
      setSaveBanner({ type: 'err', text: errMsg });
      toast.error(errMsg);
    } finally {
      setClearingSampleData(false);
    }
  }

  async function handleMarkNotificationsRead(id?: string, markAll = false) {
    const res = await fetch('/api/erp/notifications/read', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(markAll ? { markAll: true } : { id }),
    });
    if (res.ok) {
      const data = await res.json();
      setErpData((prev) =>
        prev
          ? {
              ...prev,
              notifications: data.notifications,
              unreadNotificationsCount: data.unreadNotificationsCount,
            }
          : prev
      );
    }
  }

  useEffect(() => {
    void refreshErpBootstrap(erpTaxRegime, erpTaxPeriod);
  }, [erpTaxRegime, erpTaxPeriod]);

  useEffect(() => {
    if (initialTab) setActiveTab(initialTab);
  }, [initialTab]);

  // Global Ctrl+K / Cmd+K Quick Command Palette shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setMobileMenuOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function toggleSidebarCollapsed() {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('tks-be-sidebar-collapsed', next ? '1' : '0');
      } catch {
        // Ignore
      }
      return next;
    });
  }

  useEffect(() => {
    let active = true;
    fetchRecordingsSnapshot()
      .then((snap) => {
        if (!active || !snap.config) return;
        setYtConfig(snap.config);
        setYtEmailsInput((snap.config.reportRecipientEmails || []).join(', '));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveYoutubeConfig() {
    setSavingYtConfig(true);
    setSaveBanner(null);
    try {
      const emails = ytEmailsInput
        .split(',')
        .map((e) => e.trim().toLowerCase())
        .filter(Boolean);
      const saved = await saveYoutubeConfigApi({
        ...ytConfig,
        reportRecipientEmails: emails,
      });
      setYtConfig(saved);
      setYtEmailsInput(saved.reportRecipientEmails.join(', '));
      await mirrorYoutubeConfigToFirestore(saved);
      setSaveBanner({
        type: 'ok',
        text: 'Đã lưu cấu hình Kênh YouTube, Chế độ AI Agent Kiểm duyệt & Email báo cáo thành công!',
      });
    } catch (err) {
      setSaveBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể lưu cấu hình YouTube.',
      });
    } finally {
      setSavingYtConfig(false);
    }
  }

  useEffect(() => {
    setDraft({
      ...FALLBACK_CMS,
      ...cms,
      contact: { ...DEFAULT_CMS_CONTACT, ...(cms.contact || {}) },
      appearance: { ...DEFAULT_CMS_APPEARANCE, ...(cms.appearance || {}) },
      faculty: cms.faculty && cms.faculty.length > 0 ? cms.faculty : FALLBACK_CMS.faculty || [],
    });
  }, [cms]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      setAuthError(null);
      if (user) {
        try {
          const [verified] = await Promise.all([
            verifyAdminWithServer(user),
            ensureUserProfile(user)
              .then((p) => setProfile(p))
              .catch(() => null),
          ]);
          if (!verified && !isSuperAdminUser(user) && !isBootstrappedAdminUser(user)) {
            setAuthError(
              `Tài khoản Google ${user.email || ''} chưa nằm trong danh sách Quản trị viên được xác thực (${SUPER_ADMIN_EMAIL}, ${OFFICIAL_ADMIN_EMAIL}).`
            );
          }
        } catch (err) {
          setAuthError(
            err instanceof Error ? err.message : 'Không thể xác thực tài khoản quản trị qua Google.'
          );
        }
      } else {
        setProfile(null);
        setServerAdminVerified(null);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authUser || !profile || !hasBackendAccess) return;
    const unsubUsers = subscribeUsers(
      profile.uid,
      true,
      (list) => setUsersList(list),
      () => {}
    );
    const unsubLogs = subscribeAuditLogs(
      profile.uid,
      true,
      (logs) => setAuditLogs(logs.slice(0, 20)),
      () => {}
    );
    return () => {
      unsubUsers();
      unsubLogs();
    };
  }, [authUser, profile, hasBackendAccess]);

  async function handleGoogleLogin() {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const [verified, p] = await Promise.all([
        verifyAdminWithServer(user),
        ensureUserProfile(user).catch(() => null),
      ]);
      if (p) setProfile(p);
      const allowed =
        verified ||
        (user.emailVerified &&
          (isSuperAdminUser(user) || isBootstrappedAdminUser(user) || p?.role === 'admin'));
      if (!allowed) {
        setAuthError(
          `Tài khoản Google ${user.email || ''} chưa được cấp quyền Quản trị tại /admin. Chỉ SuperAdmin (${SUPER_ADMIN_EMAIL}) hoặc Admin (${OFFICIAL_ADMIN_EMAIL}) mới có quyền truy cập.`
        );
      } else {
        toast.success(`Xác thực Google Admin thành công (${user.email}).`);
      }
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Đăng nhập Google thất bại. Vui lòng thử lại.'
      );
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    setProfile(null);
    setServerAdminVerified(null);
  }

  async function handleReloadLatestCms() {
    setReloadingLatest(true);
    try {
      const res = await fetch('/api/cms');
      if (!res.ok) {
        throw new Error(`Không thể tải bản CMS mới nhất (HTTP ${res.status}).`);
      }
      const raw = await res.json();
      const latest = (raw && typeof raw === 'object' && 'data' in raw && raw.data ? raw.data : raw) as CmsData;
      if (latest && Array.isArray(latest.courses)) {
        setDraft((prev) => ({
          ...prev,
          ...latest,
          faculty: latest.faculty && latest.faculty.length > 0 ? latest.faculty : prev.faculty,
        }));
        onCmsUpdated(latest);
        setConflictState(null);
        toast.info(
          lang === 'vi'
            ? 'Đã tải lại phiên bản CMS mới nhất từ máy chủ.'
            : 'Reloaded the latest CMS version from server.'
        );
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không thể tải lại bản mới nhất.');
    } finally {
      setReloadingLatest(false);
    }
  }

  async function handleSaveAll(
    customSummary?: string,
    overrideCms?: CmsData,
    options?: { forceOverwrite?: boolean }
  ) {
    const baseCms = overrideCms || draft;
    const expectedUpdatedAt = options?.forceOverwrite
      ? undefined
      : cms.updatedAt || baseCms.updatedAt || undefined;
    const payload: CmsData = {
      ...baseCms,
      updatedAt: new Date().toISOString(),
    };
    setSaving(true);
    setSaveBanner(null);
    setConflictState(null);

    try {
      // 1. Sync to Edge D1 / Express CMS API with optimistic-locking version check
      const cmsRes = await fetch('/api/cms', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          ...(expectedUpdatedAt ? { _expectedUpdatedAt: expectedUpdatedAt } : {}),
        }),
      }).catch(() => null);

      if (cmsRes && cmsRes.status === 409) {
        const conflictJson = (await cmsRes.json().catch(() => ({}))) as {
          error?: string;
          serverUpdatedAt?: string;
        };
        const msg =
          conflictJson.error ||
          'Dữ liệu CMS đã được một quản trị viên khác cập nhật trước đó. Vui lòng tải lại bản mới nhất hoặc xác nhận ghi đè.';
        setConflictState({
          serverUpdatedAt: conflictJson.serverUpdatedAt,
          message: msg,
          pendingSummary: customSummary,
          pendingOverride: overrideCms,
        });
        toast.warning(msg);
        return;
      }

      if (!cmsRes || !cmsRes.ok) {
        const errJson = (await cmsRes?.json().catch(() => ({}))) as { error?: string };
        throw new Error(
          errJson.error || `Không thể lưu lên máy chủ (HTTP ${cmsRes?.status || 'network'}).`
        );
      }

      const savedFromServer = (await cmsRes.json().catch(() => payload)) as CmsData;

      // 2. Also mirror permanently to Cloud Firestore + Audit Log when profile is available
      if (hasBackendAccess && profile) {
        await saveSiteCmsAndAudit({
          actor: profile,
          cms: savedFromServer,
          summary:
            customSummary ||
            `Cập nhật thông tin & giao diện Frontend ${savedFromServer.domain || BRAND_CONFIG.domain} qua /admin`,
        }).catch(() => {
          // Server atomic JSON persistence already succeeded
        });
      }

      setDraft({
        ...FALLBACK_CMS,
        ...savedFromServer,
        contact: { ...DEFAULT_CMS_CONTACT, ...(savedFromServer.contact || {}) },
        appearance: { ...DEFAULT_CMS_APPEARANCE, ...(savedFromServer.appearance || {}) },
        faculty:
          savedFromServer.faculty && savedFromServer.faculty.length > 0
            ? savedFromServer.faculty
            : baseCms.faculty || FALLBACK_CMS.faculty || [],
      });
      onCmsUpdated(savedFromServer);
      const okText =
        lang === 'vi'
          ? 'Đã lưu vĩnh viễn Thông tin & Giao diện Frontend và đồng bộ tức thì ra trang chủ!'
          : 'Published permanently and synced live to the frontend.';
      setSaveBanner({ type: 'ok', text: okText });
      toast.success(okText);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Không thể lưu cấu hình CMS.';
      setSaveBanner({ type: 'err', text: errMsg });
      toast.error(errMsg);
    } finally {
      setSaving(false);
    }
  }

  async function handleRoleUpdate(target: UserProfileRecord, nextRole: OpsRole) {
    if (!profile || !isSuperAdmin) return;
    setBusyRoleUid(target.uid);
    try {
      await updateUserRoleAndAudit({
        actor: profile,
        targetUser: target,
        nextRole,
        linkedStudentIds: target.linkedStudentIds || [],
      });
      setSaveBanner({
        type: 'ok',
        text: `Đã cập nhật vai trò của ${target.displayName} thành ${nextRole}.`,
      });
    } catch (err) {
      setSaveBanner({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể cập nhật phân quyền.',
      });
    } finally {
      setBusyRoleUid(null);
    }
  }

  // Course CRUD helpers
  function updateCourse(idx: number, patch: Partial<CmsCourse>) {
    setDraft((prev) => ({
      ...prev,
      courses: prev.courses.map((c, i) => (i === idx ? { ...c, ...patch } : c)),
    }));
  }

  function addCourse() {
    const nextIdx = String(draft.courses.length + 1).padStart(2, '0');
    const newCourse: CmsCourse = {
      id: `course-${Date.now()}`,
      index: nextIdx,
      titleVi: 'Chương trình Tư duy Toán học Mới',
      titleEn: 'New Mathematical Thinking Track',
      gradeRange: 'Lớp 6 – 9',
      classSize: 'Tối đa 6 HS',
      tuitionVnd: '2.900.000₫',
      billingUnitVi: '/ tháng (8 buổi)',
      billingUnitEn: '/ month (8 sessions)',
      summaryVi: 'Thiết kế theo phương pháp Vùng phát triển gần (ZPD) kết hợp lớp học đa bảng tương tác.',
      summaryEn: 'Designed around Vygotsky’s ZPD framework with interactive multi-board classes.',
      outcomesVi: ['Nắm vững bản chất tư duy', 'Tự giải quyết bài toán lạ theo Trợ lực — Hạ trợ lực ZPD'],
      outcomesEn: ['Master conceptual foundations', 'Solve unfamiliar problems via ZPD scaffolding'],
      featured: false,
    };
    setDraft((prev) => ({ ...prev, courses: [...prev.courses, newCourse] }));
  }

  function deleteCourse(idx: number) {
    setDraft((prev) => ({
      ...prev,
      courses: prev.courses.filter((_, i) => i !== idx),
    }));
  }

  // Faculty CRUD helpers
  const facultyList: CmsFaculty[] = draft.faculty || [];

  function updateFaculty(idx: number, patch: Partial<CmsFaculty>) {
    setDraft((prev) => ({
      ...prev,
      faculty: (prev.faculty || []).map((f, i) => (i === idx ? { ...f, ...patch } : f)),
    }));
  }

  function addFaculty() {
    const next: CmsFaculty = {
      id: `mentor-${Date.now()}`,
      name: 'Thầy/Cô Chuyên môn TKS',
      roleVi: 'Giáo viên Toán Tư duy ZPD',
      roleEn: 'ZPD Mathematics Mentor',
      credentialsVi: 'Cử nhân/Thạc sĩ Sư phạm Toán · Đào tạo đa cấp học',
      credentialsEn: 'M.Sc. Mathematics Education · Cross-Grade Mentor',
      focusVi: 'Số học, Đại số & Hình học trực quan',
      focusEn: 'Arithmetic, Algebra & Visual Geometry',
      philosophyVi: '“Khai sáng cho trẻ - Hạnh phúc của thầy.”',
      philosophyEn: '“Enlightening the child — The joy of the teacher.”',
    };
    setDraft((prev) => ({ ...prev, faculty: [...(prev.faculty || []), next] }));
  }

  function deleteFaculty(idx: number) {
    setDraft((prev) => ({
      ...prev,
      faculty: (prev.faculty || []).filter((_, i) => i !== idx),
    }));
  }

  // Article CRUD helpers
  function updateArticle(idx: number, patch: Partial<CmsArticle>) {
    setDraft((prev) => ({
      ...prev,
      articles: prev.articles.map((a, i) => (i === idx ? { ...a, ...patch } : a)),
    }));
  }

  function addArticle() {
    const next: CmsArticle = {
      id: `art-${Date.now()}`,
      slug: `bai-viet-tks-${Date.now()}`,
      categoryVi: 'Phương pháp ZPD',
      categoryEn: 'ZPD Pedagogy',
      titleVi: 'Ứng dụng Vùng phát triển gần (ZPD) trong lớp học Toán đa bảng TKS',
      titleEn: 'Applying ZPD in TKS Multi-Board Mathematics Classes',
      excerptVi:
        'Cách đặt bài toán vừa tầm với sự nâng đỡ đúng lúc giúp học sinh tự khai sáng tư duy Toán học.',
      excerptEn: 'How calibrated ZPD scaffolding helps students unlock independent math thinking.',
      bodyVi: [
        'Triết lý của Toán Học Khai Sáng (TKS) là "Khai sáng cho trẻ - Hạnh phúc của thầy". Mọi giờ học đều tập trung vào Vùng phát triển gần (ZPD) của từng học sinh.',
        'Nhờ lớp học đa bảng tương tác, một giáo viên đa năng có thể điều phối đồng thời 3–4 bảng lớp và gom tách nhóm xuyên cấp bất kỳ lúc nào.',
      ],
      bodyEn: [
        'TKS operates on the philosophy "Enlightening the child — The joy of the teacher", focusing every session inside each student’s Zone of Proximal Development.',
        'Through interactive multi-board classrooms, one mentor seamlessly orchestrates 3–4 grade boards and cross-grade bridges.',
      ],
      readMinutes: 5,
      publishedDate: new Date().toISOString().slice(0, 10),
      source: 'editorial',
    };
    setDraft((prev) => ({ ...prev, articles: [next, ...prev.articles] }));
  }

  function deleteArticle(idx: number) {
    setDraft((prev) => ({
      ...prev,
      articles: prev.articles.filter((_, i) => i !== idx),
    }));
  }

  // FAQ CRUD helpers
  function updateFaq(idx: number, patch: Partial<CmsFaq>) {
    setDraft((prev) => ({
      ...prev,
      faqs: prev.faqs.map((f, i) => (i === idx ? { ...f, ...patch } : f)),
    }));
  }

  function addFaq() {
    const next: CmsFaq = {
      id: `faq-${Date.now()}`,
      questionVi: 'Câu hỏi mới của phụ huynh về chương trình TKS?',
      questionEn: 'New parent question about TKS programs?',
      answerVi: 'Nhập nội dung giải đáp chuẩn sư phạm tại đây.',
      answerEn: 'Enter clear pedagogical answer here.',
    };
    setDraft((prev) => ({ ...prev, faqs: [...prev.faqs, next] }));
  }

  function deleteFaq(idx: number) {
    setDraft((prev) => ({
      ...prev,
      faqs: prev.faqs.filter((_, i) => i !== idx),
    }));
  }

  // =========================================================================
  // GOOGLE AUTHENTICATION VERIFICATION GATE (/admin)
  // =========================================================================
  if (!hasBackendAccess) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] text-[#0F2D52] flex flex-col">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-2 text-sm font-semibold text-[#0F2D52] hover:text-[#C8102E] cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Quay lại toankhaisang.app</span>
            </button>
            <span className="font-mono text-xs text-slate-500">
              /admin · Google Authentication Verification
            </span>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Left Authority Panel */}
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-7 sm:p-9 flex flex-col justify-between space-y-6">
              <div>
                <p className="font-mono text-xs font-semibold text-[#C8102E]">
                  CỔNG QUẢN TRỊ CHÍNH THỨC (/admin) · GOOGLE AUTH VERIFICATION
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#0F2D52] mt-2 leading-tight">
                  Quản trị toàn bộ nền tảng Toán Học Khai Sáng (TKS)
                </h1>
                <p className="text-sm text-slate-600 mt-3 leading-relaxed">
                  Đường dẫn quản trị chuẩn <strong className="font-mono text-[#0F2D52]">/admin</strong> yêu cầu xác thực trực tiếp qua{' '}
                  <strong>Google Authentication</strong> và kiểm tra chữ ký định danh trên máy chủ trước khi mở khóa bảng điều khiển ERP, Học vụ, Phòng thi và tuỳ chỉnh Giao diện Frontend.
                </p>
              </div>

              <div className="space-y-3 pt-4 border-t border-slate-200 text-xs">
                <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-start gap-3">
                  <Crown className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#0F2D52]">
                      SuperAdmin (Toàn quyền Hệ thống, Dữ liệu mẫu &amp; Giao diện Frontend)
                    </p>
                    <p className="font-mono text-slate-600 mt-0.5">{SUPER_ADMIN_EMAIL}</p>
                  </div>
                </div>
                <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-slate-200 flex items-start gap-3">
                  <ShieldCheck className="w-4 h-4 text-[#0F2D52] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#0F2D52]">
                      Admin Chính thức (Biên tập nội dung, POS, Học vụ &amp; Xuất bản)
                    </p>
                    <p className="font-mono text-slate-600 mt-0.5">{OFFICIAL_ADMIN_EMAIL}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Google Verification Box */}
            <div className="lg:col-span-5 bg-[#0F2D52] text-white rounded-xl p-7 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center">
                  <Lock className="w-5 h-5 text-white" aria-hidden="true" />
                </div>
                <h2 className="font-display text-xl font-bold text-white">
                  Xác thực Quản trị qua Google
                </h2>
                <p className="text-xs text-slate-200 leading-relaxed">
                  Nhấn đăng nhập bằng tài khoản Google đã được cấp quyền Admin để xác minh token trực tiếp với máy chủ và mở trang quản trị <span className="font-mono text-white">/admin</span>.
                </p>
              </div>

              {verifyingServerAuth && (
                <div className="p-3 rounded-lg bg-white/10 border border-white/20 text-xs text-slate-100 flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>Đang xác thực chữ ký Google ID Token với máy chủ...</span>
                </div>
              )}

              {authError && (
                <div className="p-3 rounded-lg bg-red-950/60 border border-red-400/40 text-xs text-red-100 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-red-300 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{authError}</span>
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  disabled={authLoading || !authReady || verifyingServerAuth}
                  onClick={() => void handleGoogleLogin()}
                  className="w-full min-h-[48px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  {authLoading || verifyingServerAuth ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>Đăng nhập Google (Admin Verification)</span>
                </button>

                {authUser && !hasBackendAccess && (
                  <button
                    type="button"
                    onClick={() => void handleSignOut()}
                    className="w-full min-h-[40px] px-3 rounded-lg border border-white/25 hover:bg-white/10 text-xs text-slate-200 hover:text-white cursor-pointer transition-colors"
                  >
                    Đăng xuất {authUser.email} để đổi tài khoản Google Admin
                  </button>
                )}

                <p className="text-[11px] text-slate-300 text-center pt-1">
                  Bảo vệ bởi Google Firebase Auth + Kiểm tra X.509 phía máy chủ
                </p>
              </div>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // =========================================================================
  // AUTHENTICATED / PREVIEW BACKEND ERP & CMS WORKSPACE (4-PILLAR CONSOLIDATED)
  // =========================================================================
  const CMS_SUB_TABS: Array<{ id: BackendTab; label: string; icon: typeof Layers }> = [
    { id: 'brand', label: 'Thông tin & Giao diện Frontend', icon: Palette },
    { id: 'courses', label: `Chương trình (${draft.courses.length})`, icon: BookOpen },
    { id: 'faculty', label: `Giảng viên (${facultyList.length})`, icon: Users },
    { id: 'articles', label: `Bài viết (${draft.articles.length})`, icon: FileText },
    { id: 'faqs', label: `FAQ (${draft.faqs.length})`, icon: HelpCircle },
    { id: 'promo_seo', label: 'Ưu đãi & SEO', icon: ShoppingBag },
  ];

  const ACADEMY_SUB_TABS: Array<{ id: BackendTab; label: string; icon: typeof Layers }> = [
    { id: 'academy_roster', label: 'Danh sách GV · HS · Phụ huynh', icon: GraduationCap },
    { id: 'academy_schedule', label: 'Lịch học & Nhắc 10p', icon: Calendar },
  ];

  const SAAS_SUB_TABS: Array<{ id: BackendTab; label: string; icon: typeof Layers }> = [
    { id: 'erp_teacher_saas', label: 'Giáo án & Báo cáo ngày GV', icon: Briefcase },
    { id: 'pos_ai_commerce', label: 'AI Agent · Mẫu đề Bộ GD&ĐT · Kho Máy tính', icon: Bot },
  ];

  const SYSTEM_SUB_TABS: Array<{ id: BackendTab; label: string; icon: typeof Layers }> = [
    { id: 'governance', label: 'Phân quyền 5 vai trò · Kiểm toán · VietQR · Cron', icon: UserCog },
    { id: 'cloudflare_edge', label: 'Cloudflare Edge & Google Meet', icon: Cloud },
    { id: 'upgrade_inbox', label: 'Hộp thư Đề xuất AI (.md)', icon: Inbox },
    { id: 'backend_handbook', label: 'Cẩm nang Quản trị 4 Cấp', icon: BookMarked },
  ];

  const navGroups: Array<{
    groupId: 'commerce' | 'academy' | 'growth' | 'system';
    groupTitle: string;
    items: Array<{
      id: BackendTab;
      matchTabs: BackendTab[];
      label: string;
      shortDesc: string;
      icon: typeof Layers;
    }>;
  }> = [
    {
      groupId: 'commerce',
      groupTitle: '1. Kinh doanh & Tài chính',
      items: [
        {
          id: 'erp_overview',
          matchTabs: ['erp_overview'],
          label: 'Tổng quan Điều hành',
          shortDesc: 'KPI doanh thu, dòng tiền, công nợ',
          icon: LayoutDashboard,
        },
        {
          id: 'erp_pos',
          matchTabs: ['erp_pos'],
          label: 'Quầy POS & Đơn hàng',
          shortDesc: 'Bán khóa học, máy tính, 5 cổng VN',
          icon: ShoppingCart,
        },
        {
          id: 'erp_accounting',
          matchTabs: ['erp_accounting'],
          label: 'Sổ Quỹ · Lãi Lỗ · Thuế VN',
          shortDesc: 'Thu chi, TT40, khấu trừ, HĐĐT',
          icon: Wallet,
        },
      ],
    },
    {
      groupId: 'academy',
      groupTitle: '2. Học vụ & Giáo viên',
      items: [
        {
          id: 'academy_roster',
          matchTabs: ['academy_roster', 'academy_schedule'],
          label: 'Học vụ · Nhân sự & Lịch',
          shortDesc: 'GV, HS, Phụ huynh & Nhắc lịch 10p',
          icon: GraduationCap,
        },
        {
          id: 'erp_teacher_saas',
          matchTabs: ['erp_teacher_saas', 'pos_ai_commerce'],
          label: 'SaaS GV · AI Agent · Đề Bộ',
          shortDesc: 'Giáo án, báo cáo ngày & gói AI',
          icon: Briefcase,
        },
        {
          id: 'youtube_archive',
          matchTabs: ['youtube_archive'],
          label: 'Video YouTube & AI Duyệt',
          shortDesc: 'Lưu trữ bài giảng & kiểm duyệt',
          icon: Youtube,
        },
      ],
    },
    {
      groupId: 'growth',
      groupTitle: '3. Tăng trưởng & Website',
      items: [
        {
          id: 'erp_marketing',
          matchTabs: ['erp_marketing'],
          label: 'Flash Sale · Lễ Tết · Affiliate',
          shortDesc: 'Khuyến mãi & hoa hồng giới thiệu',
          icon: Megaphone,
        },
        {
          id: 'brand',
          matchTabs: ['brand', 'courses', 'faculty', 'articles', 'faqs', 'promo_seo'],
          label: 'Quản trị Website CMS',
          shortDesc: 'Thương hiệu, Khóa học, Bài viết, SEO',
          icon: Globe,
        },
      ],
    },
    {
      groupId: 'system',
      groupTitle: '4. Hệ thống & Bảo mật',
      items: [
        {
          id: 'platform_controls',
          matchTabs: ['platform_controls'],
          label: 'Bảo mật Lớp · Máy tính · MXH',
          shortDesc: 'Chống chia sẻ IP, 2 PH dự giờ',
          icon: Calculator,
        },
        {
          id: 'governance',
          matchTabs: ['governance', 'cloudflare_edge', 'upgrade_inbox', 'backend_handbook'],
          label: 'Trung tâm Hệ thống & Cloudflare',
          shortDesc: 'Phân quyền, Cloudflare R2/D1, Meet',
          icon: UserCog,
        },
      ],
    },
  ];

  const visibleNavGroups =
    roleLens === 'all' ? navGroups : navGroups.filter((g) => g.groupId === roleLens);

  const allNavItems = navGroups.flatMap((g) => g.items);
  const activeGroup = navGroups.find((g) => g.items.some((i) => i.matchTabs.includes(activeTab)));
  const activeSubTabs = CMS_SUB_TABS.some((t) => t.id === activeTab)
    ? CMS_SUB_TABS
    : ACADEMY_SUB_TABS.some((t) => t.id === activeTab)
    ? ACADEMY_SUB_TABS
    : SAAS_SUB_TABS.some((t) => t.id === activeTab)
    ? SAAS_SUB_TABS
    : SYSTEM_SUB_TABS.some((t) => t.id === activeTab)
    ? SYSTEM_SUB_TABS
    : null;

  const activeTabLabel =
    activeSubTabs?.find((t) => t.id === activeTab)?.label ||
    allNavItems.find((item) => item.matchTabs.includes(activeTab))?.label ||
    'Tổng quan Điều hành';
  const unreadNotifCount = erpData?.unreadNotificationsCount || 0;

  // Quick Command Palette Search Results
  const normalizedCmd = cmdQuery.trim().toLowerCase();
  const cmdModuleHits = [
    ...allNavItems.map((i) => ({
      id: `nav-${i.id}`,
      title: i.label,
      subtitle: i.shortDesc,
      badge: 'Phân hệ ERP',
      onSelect: () => {
        setActiveTab(i.id);
        setCmdOpen(false);
      },
    })),
    ...CMS_SUB_TABS.map((t) => ({
      id: `cms-${t.id}`,
      title: `CMS · ${t.label}`,
      subtitle: 'Chỉnh sửa nội dung trang công khai',
      badge: 'Website CMS',
      onSelect: () => {
        setActiveTab(t.id);
        setCmdOpen(false);
      },
    })),
    {
      id: 'fe-zpd',
      title: 'Mở Lớp học Trực tuyến ZPD (Frontend)',
      subtitle: 'Chuyển nhanh sang không gian giảng dạy đa lớp',
      badge: 'Frontend',
      onSelect: () => {
        setCmdOpen(false);
        onOpenZpdClassroom();
      },
    },
    ...(onOpenLibrary
      ? [
          {
            id: 'fe-lib',
            title: 'Mở Thư viện Học liệu & Soạn đề Bộ GD&ĐT (Frontend)',
            subtitle: 'Soạn đề thi online, kho tài liệu, máy tính',
            badge: 'Frontend',
            onSelect: () => {
              setCmdOpen(false);
              onOpenLibrary();
            },
          },
        ]
      : []),
    ...(erpData?.orders || []).slice(0, 6).map((ord) => ({
      id: `ord-${ord.id}`,
      title: `Đơn ${ord.orderCode} · ${ord.buyerName}`,
      subtitle: `${ord.grandTotalVnd.toLocaleString('vi-VN')}đ · ${ord.paymentMethod.toUpperCase()}`,
      badge: 'Đơn POS',
      onSelect: () => {
        setActiveTab('erp_pos');
        setCmdOpen(false);
      },
    })),
  ].filter(
    (entry) =>
      !normalizedCmd ||
      entry.title.toLowerCase().includes(normalizedCmd) ||
      entry.subtitle.toLowerCase().includes(normalizedCmd) ||
      entry.badge.toLowerCase().includes(normalizedCmd)
  );

  const renderSidebarNav = (isMobileDrawer = false) => (
    <div className="space-y-3">
      {/* Role View Lens Selector */}
      {(!sidebarCollapsed || isMobileDrawer) && (
        <div className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-1.5">
          <p className="px-1 text-[10px] font-bold text-slate-500">Góc nhìn theo Vai trò</p>
          <div className="flex flex-wrap gap-1">
            {(
              [
                { id: 'all', label: 'Tất cả' },
                { id: 'commerce', label: 'Kinh doanh' },
                { id: 'academy', label: 'Học vụ' },
                { id: 'growth', label: 'Marketing' },
                { id: 'system', label: 'Hệ thống' },
              ] as const
            ).map((lens) => (
              <button
                key={lens.id}
                type="button"
                onClick={() => setRoleLens(lens.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  roleLens === lens.id
                    ? 'bg-[#0F2D52] text-white'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {lens.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 4-Pillar Consolidated Navigation */}
      <nav className="bg-white border border-slate-200 rounded-xl p-2.5 space-y-3.5">
        {visibleNavGroups.map((group) => (
          <div key={group.groupId} className="space-y-1">
            {(!sidebarCollapsed || isMobileDrawer) && (
              <p className="px-2.5 pt-1 text-[10px] font-bold tracking-wide text-slate-400">
                {group.groupTitle}
              </p>
            )}
            {group.items.map((item) => {
              const Icon = item.icon;
              const active = item.matchTabs.includes(activeTab);
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => {
                    setActiveTab(item.id);
                    if (isMobileDrawer) setMobileMenuOpen(false);
                  }}
                  className={`w-full min-h-[42px] sm:min-h-[38px] px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-2.5 transition-colors cursor-pointer text-left ${
                    active ? 'bg-[#0F2D52] text-white' : 'text-[#0F2D52] hover:bg-slate-100'
                  } ${sidebarCollapsed && !isMobileDrawer ? 'justify-center' : ''}`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {(!sidebarCollapsed || isMobileDrawer) && (
                    <span className="truncate">{item.label}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {(!sidebarCollapsed || isMobileDrawer) && (
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[#0F2D52]">Liên thông Frontend</span>
            <span className="font-mono text-[10px] text-emerald-700 font-semibold">
              {hasBackendAccess ? 'Firestore' : 'Mockdata'}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 leading-relaxed truncate">
            {hasBackendAccess
              ? `${isSuperAdmin ? 'SuperAdmin' : 'Admin'} · ${authUser?.email}`
              : 'Đang dùng chế độ thử nghiệm đầy đủ POS, Thuế & CMS.'}
          </p>
          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenZpdClassroom();
              }}
              className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-200 hover:border-[#0F2D52] text-[#0F2D52] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Mở Lớp học ZPD</span>
            </button>
            {onOpenLibrary && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenLibrary();
                }}
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-200 hover:border-[#0F2D52] text-[#0F2D52] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Thư viện & Soạn đề</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenOperationsPortal();
              }}
              className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-200 hover:border-[#0F2D52] text-[#0F2D52] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Cổng SLA 5 Vai trò</span>
            </button>
            <button
              type="button"
              disabled={erpSeeding || clearingSampleData}
              onClick={() => {
                setMobileMenuOpen(false);
                void handleResetFullErpSeed();
              }}
              className="w-full min-h-[38px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-[#0F2D52] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              <span>{erpSeeding ? 'Đang nạp...' : 'Nạp Dữ Liệu Mẫu FE + BE'}</span>
            </button>
            {!sidebarConfirmClear ? (
              <button
                type="button"
                disabled={erpSeeding || clearingSampleData}
                onClick={() => setSidebarConfirmClear(true)}
                className="w-full min-h-[38px] px-2.5 rounded-lg border border-rose-200 hover:bg-rose-50 text-[#C8102E] text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Xoá Dữ Liệu Mẫu</span>
              </button>
            ) : (
              <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 space-y-2 text-[11px]">
                <p className="font-semibold text-rose-900 leading-snug">
                  Xoá dữ liệu mẫu? (Giữ nguyên 100% Thông tin &amp; Giao diện Frontend)
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSidebarConfirmClear(false)}
                    className="flex-1 h-7 rounded bg-white border border-slate-300 text-slate-700 font-semibold cursor-pointer"
                  >
                    Huỷ
                  </button>
                  <button
                    type="button"
                    disabled={clearingSampleData}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void handleClearAllSampleData();
                    }}
                    className="flex-1 h-7 rounded bg-[#C8102E] text-white font-bold cursor-pointer disabled:opacity-50"
                  >
                    {clearingSampleData ? 'Đang xoá...' : 'Xoá ngay'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2D52] flex flex-col max-w-full overflow-x-clip">
      {/* Top Enterprise Header Bar (Mobile Drawer Trigger + Breadcrumb + Ctrl+K + Bell + Primary Action) */}
      <header className="sticky top-0 z-30 bg-[#0F2D52] text-white border-b border-white/10">
        <div className="max-w-[1480px] mx-auto px-3 sm:px-6 h-14 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            {/* Smartphone Menu Drawer Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Mở menu quản trị"
              className="lg:hidden inline-flex w-10 h-10 rounded-lg border border-white/20 hover:bg-white/10 items-center justify-center text-white shrink-0 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>

            {/* Desktop Sidebar Collapse Toggle */}
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              title={sidebarCollapsed ? 'Mở rộng menu trái' : 'Thu gọn menu trái thành thanh Icon'}
              className="hidden lg:inline-flex w-9 h-9 rounded-lg border border-white/15 hover:bg-white/10 items-center justify-center text-slate-200 shrink-0 cursor-pointer"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onBackToHome}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span className="hidden sm:inline">Trang chủ</span>
            </button>
            <span aria-hidden="true" className="text-white/25 hidden sm:inline">
              /
            </span>
            <div className="min-w-0 flex items-center gap-2 text-xs">
              <span className="hidden xl:inline text-slate-300 truncate">
                {activeGroup?.groupTitle || 'TKS ERP'}
              </span>
              <span className="hidden xl:inline text-white/25">/</span>
              <span className="font-display font-bold text-white truncate">{activeTabLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 relative">
            {/* Ctrl+K Quick Command Search Trigger */}
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              title="Tìm nhanh phân hệ, đơn hàng POS, hoặc nhảy sang Frontend (Ctrl+K)"
              className="h-10 sm:h-9 px-2.5 sm:px-3 rounded-lg bg-white/10 hover:bg-white/15 border border-white/20 text-xs font-medium text-slate-100 inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
              <span className="hidden md:inline">Tìm nhanh...</span>
              <kbd className="hidden lg:inline px-1.5 py-0.5 text-[10px] font-mono bg-white/15 rounded text-slate-200">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              disabled={erpSeeding}
              onClick={() => void handleResetFullErpSeed()}
              title="Nạp lại toàn bộ dữ liệu mẫu chuẩn cho cả Frontend và Backend"
              className="hidden xl:inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-white/20 hover:bg-white/10 text-xs font-semibold text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{erpSeeding ? 'Đang nạp...' : 'Nạp Mockdata FE + BE'}</span>
            </button>

            <button
              type="button"
              onClick={() => setUpgradeProposalCtx(`Backend ERP → ${activeTabLabel}`)}
              className="hidden md:inline-flex h-9 px-3 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-xs font-bold items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="Góp ý cải tiến ngay tại mục đang xem"
            >
              <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden lg:inline">Góp ý AI .md</span>
            </button>

            {/* Realtime Multi-Channel Notification Bell (Viewport-Safe on Smartphone) */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Trung tâm thông báo"
                className="relative h-10 sm:h-9 px-2.5 rounded-lg border border-white/20 hover:bg-white/10 inline-flex items-center gap-1.5 text-white text-xs font-semibold cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadNotifCount > 0 && (
                  <span className="font-mono text-[11px] font-bold bg-[#C8102E] text-white px-1.5 py-0.5 rounded leading-none">
                    {unreadNotifCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="fixed inset-x-3 top-16 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[370px] max-w-[calc(100vw-1.5rem)] bg-white text-[#0F2D52] rounded-xl border border-slate-200 shadow-2xl z-50 overflow-hidden">
                  <div className="px-4 py-3 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-display text-xs font-bold text-[#0F2D52] truncate">
                        Trung Tâm Thông Báo ({unreadNotifCount} mới)
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">
                        Đơn POS · Đối soát VietQR · Công nợ · Báo cáo GV
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {unreadNotifCount > 0 && (
                        <button
                          type="button"
                          onClick={() => void handleMarkNotificationsRead(undefined, true)}
                          className="text-[11px] font-semibold text-[#0F2D52] hover:text-[#C8102E] underline cursor-pointer"
                        >
                          Đọc hết
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        className="w-7 h-7 rounded bg-[#C8102E] text-white inline-flex items-center justify-center cursor-pointer"
                        aria-label="Đóng thông báo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  <div className="max-h-[65dvh] sm:max-h-96 overflow-y-auto divide-y divide-slate-100">
                    {(erpData?.notifications || []).map((n) => (
                      <div
                        key={n.id}
                        className={`p-3.5 text-xs space-y-1.5 ${
                          n.read ? 'bg-white' : 'bg-sky-50/60'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-bold text-[#0F2D52] leading-snug">{n.title}</p>
                          <span className="font-mono text-[10px] text-slate-400 shrink-0">
                            {n.createdAt.slice(5, 10)}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 leading-relaxed">{n.message}</p>
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => {
                              void handleMarkNotificationsRead(n.id);
                              setActiveTab(n.targetTab as BackendTab);
                              setNotifOpen(false);
                            }}
                            className="text-[11px] font-semibold text-[#0F2D52] hover:text-[#C8102E] underline cursor-pointer"
                          >
                            Mở xử lý ngay
                          </button>
                          {n.zaloTemplateText && (
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(n.zaloTemplateText || '').catch(() => {});
                                setSaveBanner({
                                  type: 'ok',
                                  text: 'Đã sao chép tin nhắn mẫu Zalo/Email từ thông báo để gửi ngay!',
                                });
                              }}
                              className="text-[11px] font-semibold text-emerald-700 inline-flex items-center gap-1 hover:underline cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              <span>Copy mẫu Zalo</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveAll()}
              className="h-10 sm:h-9 px-3 sm:px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-50 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {saving ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">Lưu Frontend</span>
            </button>

            {authUser ? (
              <button
                type="button"
                onClick={() => void handleSignOut()}
                title={`Đăng xuất (${authUser.email})`}
                className="h-10 w-10 sm:h-9 sm:w-9 rounded-lg border border-white/20 hover:bg-white/10 inline-flex items-center justify-center text-slate-200 cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void handleGoogleLogin()}
                className="h-10 sm:h-9 px-2.5 sm:px-3 rounded-lg bg-white text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Đăng nhập</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Smartphone Slide-Over Drawer for 4-Pillar Navigation (< lg) */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[#0F2D52]/55 backdrop-blur-[1px] flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu Quản trị Backend"
          onClick={(e) => {
            if (e.target === e.currentTarget) setMobileMenuOpen(false);
          }}
        >
          <div className="w-[86vw] max-w-[320px] h-full bg-[#F8FAFC] shadow-2xl flex flex-col overflow-hidden">
            <div className="px-4 py-3 bg-[#0F2D52] text-white flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <p className="font-display text-sm font-bold truncate">Toán Học Khai Sáng ERP</p>
                <p className="text-[11px] text-slate-300 truncate">4 Trụ cột Vận hành Hợp nhất</p>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Đóng menu"
                className="w-10 h-10 rounded-lg bg-[#C8102E] text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 tks-safe-bottom">
              {renderSidebarNav(true)}
            </div>
          </div>
        </div>
      )}

      {/* Main 4-Pillar Enterprise Workspace */}
      <div className="max-w-[1480px] w-full mx-auto px-3 sm:px-6 py-4 sm:py-5 flex flex-col lg:flex-row gap-5 flex-1 min-w-0">
        {/* Desktop Collapsible Left Sidebar (Hidden on Smartphone — uses Slide-Over Drawer instead) */}
        <aside
          className={`hidden lg:block shrink-0 transition-all ${
            sidebarCollapsed ? 'lg:w-[72px]' : 'lg:w-[260px]'
          }`}
        >
          {renderSidebarNav(false)}
        </aside>

        {/* Right Main Viewport */}
        <main className="flex-1 min-w-0 space-y-4">
          {/* Unified Horizontal Sub-Tab Bar for Consolidated Multi-View Pillars */}
          {activeSubTabs && (
            <div className="bg-white border border-slate-200 rounded-xl p-2 overflow-x-auto">
              <div className="inline-flex items-center gap-1 min-w-max">
                {activeSubTabs.map((sub) => {
                  const SubIcon = sub.icon;
                  const isActive = activeTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setActiveTab(sub.id)}
                      className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#0F2D52] text-white'
                          : 'text-[#0F2D52] hover:bg-slate-100'
                      }`}
                    >
                      <SubIcon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{sub.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {conflictState && (
            <div
              role="alert"
              className="p-4 rounded-xl border border-amber-300 bg-amber-50 text-amber-950 space-y-3"
            >
              <div className="flex items-start gap-2.5 text-xs">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-bold text-amber-950">
                    {lang === 'vi'
                      ? 'Phát hiện xung đột phiên bản dữ liệu (409 Conflict)'
                      : 'Version Conflict Detected (409 Conflict)'}
                  </p>
                  <p>{conflictState.message}</p>
                  {conflictState.serverUpdatedAt && (
                    <p className="font-mono text-[11px] text-amber-800 tabular-nums">
                      Phiên bản máy chủ mới nhất: {new Date(conflictState.serverUpdatedAt).toLocaleString('vi-VN')}
                    </p>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={reloadingLatest || saving}
                  onClick={() => void handleReloadLatestCms()}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#0F2D52] hover:bg-[#1E4B85] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  {reloadingLatest ? 'Đang tải bản mới...' : 'Tải lại bản mới nhất'}
                </button>
                <button
                  type="button"
                  disabled={saving || reloadingLatest}
                  onClick={() =>
                    void handleSaveAll(
                      conflictState.pendingSummary,
                      conflictState.pendingOverride,
                      { forceOverwrite: true }
                    )
                  }
                  className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-[#C8102E] bg-white hover:bg-rose-50 text-[#C8102E] text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Xác nhận ghi đè bằng bản đang sửa
                </button>
                <button
                  type="button"
                  onClick={() => setConflictState(null)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium text-amber-900 hover:bg-amber-100 cursor-pointer"
                >
                  Đóng thông báo
                </button>
              </div>
            </div>
          )}

          {saveBanner && (
            <div
              className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
                saveBanner.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              {saveBanner.type === 'ok' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{saveBanner.text}</span>
            </div>
          )}

          {/* TAB 1: FRONTEND BRAND, CONTACT INFO & VISUAL APPEARANCE (PRESERVED WHEN CLEARING SAMPLE DATA) */}
          {activeTab === 'brand' && (() => {
            const activeContact = { ...DEFAULT_CMS_CONTACT, ...(draft.contact || {}) };
            const activeAppearance = { ...DEFAULT_CMS_APPEARANCE, ...(draft.appearance || {}) };
            const THEME_PRESETS = [
              { id: 'tks_classic', name: 'Xanh Navy & Đỏ TKS (Mặc định)', primary: '#0F2D52', accent: '#C8102E', surface: '#F8FAFC' },
              { id: 'emerald_edu', name: 'Xanh Học Thuật & Lục Bảo', primary: '#0B3B2E', accent: '#D97706', surface: '#F7FAF8' },
              { id: 'indigo_stem', name: 'Chàm Hiện Đại & Cam Sáng', primary: '#1E1B4B', accent: '#E11D48', surface: '#F8FAFC' },
              { id: 'slate_pro', name: 'Đá Phiến Tối Giản & Xanh Lam', primary: '#1E293B', accent: '#0284C7', surface: '#F8FAFC' },
            ];
            return (
              <section className="space-y-5">
                {/* Protection notice */}
                <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-wrap items-center justify-between gap-3 text-xs text-emerald-950">
                  <div className="flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">
                        Cấu hình Thông tin &amp; Giao diện Frontend được lưu độc lập khỏi Dữ liệu mẫu
                      </p>
                      <p className="text-emerald-800 mt-0.5">
                        Mọi thay đổi thương hiệu, liên hệ, bảng màu, logo và bố cục trang chủ dưới đây sẽ được giữ nguyên 100% kể cả khi bấm <strong>Xoá Dữ Liệu Mẫu</strong> hoặc <strong>Nạp Dữ Liệu Mẫu</strong>.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSaveAll()}
                    className="h-9 px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white font-bold inline-flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{saving ? 'Đang lưu...' : 'Lưu & Áp dụng ngay'}</span>
                  </button>
                </div>

                {/* Card 1: Brand & Hero */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F2D52]">
                      1. Bản sắc Thương hiệu, Triết lý &amp; Nội dung Hero
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      Chỉnh sửa tên thương hiệu, viết tắt, tên miền, Slogan, Triết lý dạy học và tiêu đề mở đầu trang chủ.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#0F2D52]">Tên thương hiệu</span>
                      <input
                        type="text"
                        value={draft.brandName ?? BRAND_CONFIG.name}
                        onChange={(e) => setDraft({ ...draft, brandName: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                      />
                    </label>
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#0F2D52]">Tên viết tắt</span>
                      <input
                        type="text"
                        value={draft.brandShortName ?? BRAND_CONFIG.shortName}
                        onChange={(e) => setDraft({ ...draft, brandShortName: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-[#0F2D52]"
                      />
                    </label>
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#0F2D52]">Tên miền chính thức</span>
                      <input
                        type="text"
                        value={draft.domain ?? BRAND_CONFIG.domain}
                        onChange={(e) => setDraft({ ...draft, domain: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-[#0F2D52]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#0F2D52]">Slogan chính thức (Tiếng Việt)</span>
                      <input
                        type="text"
                        value={draft.sloganVi ?? BRAND_CONFIG.sloganVi}
                        onChange={(e) => setDraft({ ...draft, sloganVi: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                      />
                    </label>
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#0F2D52]">Triết lý dạy học TKS (Tiếng Việt)</span>
                      <input
                        type="text"
                        value={draft.philosophyVi ?? BRAND_CONFIG.philosophyVi}
                        onChange={(e) => setDraft({ ...draft, philosophyVi: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#0F2D52]">Thanh thông báo trên cùng (VI)</span>
                      <input
                        type="text"
                        value={draft.announcementVi}
                        onChange={(e) => setDraft({ ...draft, announcementVi: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                      />
                    </label>
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#0F2D52]">Thanh thông báo trên cùng (EN)</span>
                      <input
                        type="text"
                        value={draft.announcementEn}
                        onChange={(e) => setDraft({ ...draft, announcementEn: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#0F2D52]">Tiêu đề lớn Hero (VI)</span>
                      <input
                        type="text"
                        value={draft.heroHeadlineVi}
                        onChange={(e) => setDraft({ ...draft, heroHeadlineVi: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                      />
                    </label>
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#0F2D52]">Tiêu đề lớn Hero (EN)</span>
                      <input
                        type="text"
                        value={draft.heroHeadlineEn}
                        onChange={(e) => setDraft({ ...draft, heroHeadlineEn: e.target.value })}
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#0F2D52]">Đoạn giới thiệu Hero (VI)</span>
                      <textarea
                        rows={3}
                        value={draft.heroSubheadVi}
                        onChange={(e) => setDraft({ ...draft, heroSubheadVi: e.target.value })}
                        className="w-full p-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                      />
                    </label>
                    <label className="block space-y-1.5 text-xs">
                      <span className="font-semibold text-[#0F2D52]">Đoạn giới thiệu Hero (EN)</span>
                      <textarea
                        rows={3}
                        value={draft.heroSubheadEn}
                        onChange={(e) => setDraft({ ...draft, heroSubheadEn: e.target.value })}
                        className="w-full p-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                      />
                    </label>
                  </div>
                </div>

                {/* Card 2: Frontend Visual Theme, Logo & Layout Controls */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F2D52] flex items-center gap-2">
                      <Palette className="w-5 h-5 text-[#C8102E]" />
                      <span>2. Tuỳ chỉnh Giao diện, Bảng màu, Logo &amp; Khối hiển thị Frontend</span>
                    </h2>
                    <p className="text-xs text-slate-600 mt-1">
                      Thay đổi màu chủ đạo, màu nhấn, phong cách thanh điều hướng, logo thương hiệu và bật/tắt từng khu vực trên trang chủ công khai.
                    </p>
                  </div>

                  {/* Color Presets */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#0F2D52]">Chọn nhanh Bộ màu Giao diện</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                      {THEME_PRESETS.map((p) => {
                        const isSelected =
                          activeAppearance.primaryColor.toLowerCase() === p.primary.toLowerCase() &&
                          activeAppearance.accentColor.toLowerCase() === p.accent.toLowerCase();
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              setDraft({
                                ...draft,
                                appearance: {
                                  ...activeAppearance,
                                  primaryColor: p.primary,
                                  accentColor: p.accent,
                                  surfaceColor: p.surface,
                                },
                              })
                            }
                            className={`p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[#0F2D52] bg-slate-50 ring-1 ring-[#0F2D52]'
                                : 'border-slate-200 hover:border-slate-400 bg-white'
                            }`}
                          >
                            <div className="flex items-center gap-1.5 mb-1.5">
                              <span className="w-5 h-5 rounded border border-black/10" style={{ backgroundColor: p.primary }} />
                              <span className="w-5 h-5 rounded border border-black/10" style={{ backgroundColor: p.accent }} />
                              <span className="w-5 h-5 rounded border border-slate-300" style={{ backgroundColor: p.surface }} />
                            </div>
                            <p className="text-[11px] font-semibold text-[#0F2D52] leading-snug">{p.name}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Custom Hex Pickers + Header Style */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
                    <label className="space-y-1.5">
                      <span className="font-semibold text-[#0F2D52]">Màu chủ đạo (Primary)</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={activeAppearance.primaryColor}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              appearance: { ...activeAppearance, primaryColor: e.target.value },
                            })
                          }
                          className="w-10 h-10 rounded border border-slate-300 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={activeAppearance.primaryColor}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              appearance: { ...activeAppearance, primaryColor: e.target.value },
                            })
                          }
                          className="flex-1 h-10 px-2.5 rounded-lg border border-slate-300 font-mono text-xs text-[#0F2D52]"
                        />
                      </div>
                    </label>
                    <label className="space-y-1.5">
                      <span className="font-semibold text-[#0F2D52]">Màu nhấn nút CTA (Accent)</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={activeAppearance.accentColor}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              appearance: { ...activeAppearance, accentColor: e.target.value },
                            })
                          }
                          className="w-10 h-10 rounded border border-slate-300 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={activeAppearance.accentColor}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              appearance: { ...activeAppearance, accentColor: e.target.value },
                            })
                          }
                          className="flex-1 h-10 px-2.5 rounded-lg border border-slate-300 font-mono text-xs text-[#0F2D52]"
                        />
                      </div>
                    </label>
                    <label className="space-y-1.5">
                      <span className="font-semibold text-[#0F2D52]">Màu nền trang (Surface)</span>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={activeAppearance.surfaceColor}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              appearance: { ...activeAppearance, surfaceColor: e.target.value },
                            })
                          }
                          className="w-10 h-10 rounded border border-slate-300 cursor-pointer"
                        />
                        <input
                          type="text"
                          value={activeAppearance.surfaceColor}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              appearance: { ...activeAppearance, surfaceColor: e.target.value },
                            })
                          }
                          className="flex-1 h-10 px-2.5 rounded-lg border border-slate-300 font-mono text-xs text-[#0F2D52]"
                        />
                      </div>
                    </label>
                    <label className="space-y-1.5">
                      <span className="font-semibold text-[#0F2D52]">Kiểu Thanh Header</span>
                      <select
                        value={activeAppearance.headerStyle}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            appearance: {
                              ...activeAppearance,
                              headerStyle: e.target.value === 'navy' ? 'navy' : 'light',
                            },
                          })
                        }
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                      >
                        <option value="light">Nền Trắng sáng (Thanh lịch)</option>
                        <option value="navy">Nền Màu Chủ Đạo (Đậm nổi bật)</option>
                      </select>
                    </label>
                  </div>

                  {/* Logo Upload */}
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      {activeAppearance.logoDataUrl ? (
                        <img
                          src={activeAppearance.logoDataUrl}
                          alt="Logo Frontend"
                          className="h-11 w-auto max-w-[140px] object-contain rounded border border-slate-200 bg-white p-1"
                        />
                      ) : (
                        <div className="w-11 h-11 rounded-lg bg-white border border-dashed border-slate-300 flex items-center justify-center text-slate-400">
                          <Upload className="w-4 h-4" />
                        </div>
                      )}
                      <div>
                        <p className="font-bold text-[#0F2D52]">Logo hiển thị trên Header Frontend</p>
                        <p className="text-[11px] text-slate-500">
                          Tải ảnh PNG/SVG/JPG (&lt; 250KB) để hiển thị cạnh tên thương hiệu trên trang chủ.
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="h-9 px-3 rounded-lg bg-white border border-slate-300 hover:border-[#0F2D52] text-[#0F2D52] font-semibold inline-flex items-center gap-1.5 cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>Tải Logo lên</span>
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/svg+xml"
                          className="sr-only"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            if (file.size > 250 * 1024) {
                              toast.warning('Vui lòng chọn ảnh logo nhỏ hơn 250KB.');
                              return;
                            }
                            const reader = new FileReader();
                            reader.onload = () => {
                              if (typeof reader.result === 'string') {
                                setDraft({
                                  ...draft,
                                  appearance: { ...activeAppearance, logoDataUrl: reader.result },
                                });
                              }
                            };
                            reader.readAsDataURL(file);
                          }}
                        />
                      </label>
                      {activeAppearance.logoDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft({
                              ...draft,
                              appearance: { ...activeAppearance, logoDataUrl: '' },
                            })
                          }
                          className="h-9 px-3 rounded-lg border border-rose-200 text-[#C8102E] hover:bg-rose-50 font-semibold cursor-pointer"
                        >
                          Gỡ Logo
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Section Visibility Toggles */}
                  <div className="space-y-2 text-xs">
                    <p className="font-semibold text-[#0F2D52]">Bật / Tắt các khối nội dung trên Trang chủ</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {(
                        [
                          ['showPromoBar', 'Thanh Ưu đãi đầu trang'],
                          ['showTutorSection', 'Khu vực Gia sư Toán tương tác'],
                          ['showOutcomesSection', 'Khu vực Kết quả học tập học sinh'],
                          ['showArticlesSection', 'Khu vực Bài viết & Thư viện học thuật'],
                          ['showFaqSection', 'Khu vực Câu hỏi thường gặp (FAQ)'],
                        ] as const
                      ).map(([field, label]) => (
                        <label
                          key={field}
                          className="flex items-center gap-2 p-2.5 rounded-lg border border-slate-200 bg-white cursor-pointer hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={activeAppearance[field]}
                            onChange={(e) =>
                              setDraft({
                                ...draft,
                                appearance: { ...activeAppearance, [field]: e.target.checked },
                              })
                            }
                          />
                          <span className="font-medium text-[#0F2D52]">{label}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  <label className="block space-y-1.5 text-xs">
                    <span className="font-semibold text-[#0F2D52]">Ghi chú chân trang bổ sung (Footer Note · VI)</span>
                    <input
                      type="text"
                      placeholder="VD: Cơ sở đào tạo Toán tư duy ZPD chuẩn Chương trình GDPT 2018..."
                      value={activeAppearance.footerNoteVi ?? ''}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          appearance: { ...activeAppearance, footerNoteVi: e.target.value },
                        })
                      }
                      className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                    />
                  </label>
                </div>

                {/* Card 3: Contact Info */}
                <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F2D52]">
                      3. Thông tin Liên hệ Hiển thị trên Frontend
                    </h2>
                    <p className="text-slate-600 mt-1">
                      Hiển thị trực tiếp ở chân trang chủ và các khu vực tư vấn tuyển sinh.
                    </p>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <label className="space-y-1.5">
                      <span className="font-semibold text-[#0F2D52] inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-[#C8102E]" /> Hotline tư vấn
                      </span>
                      <input
                        type="text"
                        value={activeContact.hotline}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...activeContact, hotline: e.target.value },
                          })
                        }
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-[#0F2D52]"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="font-semibold text-[#0F2D52] inline-flex items-center gap-1">
                        <Mail className="w-3.5 h-3.5 text-[#C8102E]" /> Email liên hệ
                      </span>
                      <input
                        type="email"
                        value={activeContact.email}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...activeContact, email: e.target.value },
                          })
                        }
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-[#0F2D52]"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="font-semibold text-[#0F2D52]">Giờ làm việc</span>
                      <input
                        type="text"
                        value={activeContact.workingHoursVi}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...activeContact, workingHoursVi: e.target.value },
                          })
                        }
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="space-y-1.5">
                      <span className="font-semibold text-[#0F2D52] inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#C8102E]" /> Địa chỉ cơ sở (VI)
                      </span>
                      <input
                        type="text"
                        value={activeContact.addressVi}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...activeContact, addressVi: e.target.value },
                          })
                        }
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                      />
                    </label>
                    <label className="space-y-1.5">
                      <span className="font-semibold text-[#0F2D52]">Đường dẫn Zalo OA / Tư vấn</span>
                      <input
                        type="url"
                        value={activeContact.zaloUrl}
                        onChange={(e) =>
                          setDraft({
                            ...draft,
                            contact: { ...activeContact, zaloUrl: e.target.value },
                          })
                        }
                        className="w-full h-10 px-3 rounded-lg border border-slate-300 font-mono text-sm text-[#0F2D52]"
                      />
                    </label>
                  </div>
                </div>
              </section>
            );
          })()}

          {/* TAB 2: COURSES & TUITION */}
          {activeTab === 'courses' && (
            <section className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F2D52]">
                    Quản trị Chương trình học & Học phí
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Thêm mới, chỉnh sửa học phí, sĩ số, mô tả và chuẩn đầu ra cho từng lộ trình.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addCourse}
                  className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Thêm chương trình</span>
                </button>
              </div>

              {draft.courses.map((course, idx) => (
                <div
                  key={course.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                    <span className="font-mono text-xs font-bold text-[#C8102E]">
                      #{course.index} · {course.id}
                    </span>
                    <div className="flex items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F2D52] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={course.featured}
                          onChange={(e) => updateCourse(idx, { featured: e.target.checked })}
                        />
                        <span>Phổ biến nhất</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => deleteCourse(idx)}
                        className="text-xs text-[#C8102E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Xóa</span>
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="font-semibold text-[#0F2D52]">Tên chương trình (VI)</span>
                      <input
                        type="text"
                        value={course.titleVi}
                        onChange={(e) => updateCourse(idx, { titleVi: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-[#0F2D52]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-[#0F2D52]">Tên chương trình (EN)</span>
                      <input
                        type="text"
                        value={course.titleEn}
                        onChange={(e) => updateCourse(idx, { titleEn: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-[#0F2D52]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-[#0F2D52]">Khối lớp</span>
                      <input
                        type="text"
                        value={course.gradeRange}
                        onChange={(e) => updateCourse(idx, { gradeRange: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-[#0F2D52]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-[#0F2D52]">Học phí hiển thị</span>
                      <input
                        type="text"
                        value={course.tuitionVnd}
                        onChange={(e) => updateCourse(idx, { tuitionVnd: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 font-mono text-[#0F2D52]"
                      />
                    </label>
                  </div>

                  <label className="block space-y-1 text-xs">
                    <span className="font-semibold text-[#0F2D52]">Mô tả tóm tắt (VI)</span>
                    <textarea
                      rows={2}
                      value={course.summaryVi}
                      onChange={(e) => updateCourse(idx, { summaryVi: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-slate-300 text-[#0F2D52]"
                    />
                  </label>
                </div>
              ))}
            </section>
          )}

          {/* TAB 3: FACULTY */}
          {activeTab === 'faculty' && (
            <section className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F2D52]">
                    Quản trị Đội ngũ Giáo viên TKS
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Cập nhật hồ sơ giảng viên, học vị và tuyên ngôn sư phạm hiển thị trên trang chủ.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addFaculty}
                  className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Thêm giáo viên</span>
                </button>
              </div>

              {facultyList.map((member, idx) => (
                <div
                  key={member.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <span className="font-semibold text-sm text-[#0F2D52]">{member.name}</span>
                    <button
                      type="button"
                      onClick={() => deleteFaculty(idx)}
                      className="text-xs text-[#C8102E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Xóa</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <label className="space-y-1">
                      <span className="font-semibold text-[#0F2D52]">Họ tên & Học vị</span>
                      <input
                        type="text"
                        value={member.name}
                        onChange={(e) => updateFaculty(idx, { name: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-[#0F2D52]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-[#0F2D52]">Chức danh (VI)</span>
                      <input
                        type="text"
                        value={member.roleVi}
                        onChange={(e) => updateFaculty(idx, { roleVi: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-[#0F2D52]"
                      />
                    </label>
                    <label className="space-y-1 sm:col-span-2">
                      <span className="font-semibold text-[#0F2D52]">Kinh nghiệm & Thành tích (VI)</span>
                      <input
                        type="text"
                        value={member.credentialsVi}
                        onChange={(e) => updateFaculty(idx, { credentialsVi: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-[#0F2D52]"
                      />
                    </label>
                    <label className="space-y-1 sm:col-span-2">
                      <span className="font-semibold text-[#0F2D52]">Triết lý giảng dạy (VI)</span>
                      <textarea
                        rows={2}
                        value={member.philosophyVi}
                        onChange={(e) => updateFaculty(idx, { philosophyVi: e.target.value })}
                        className="w-full p-2.5 rounded-lg border border-slate-300 text-[#0F2D52]"
                      />
                    </label>
                  </div>
                </div>
              ))}
            </section>
          )}

          {/* TAB 4: ARTICLES */}
          {activeTab === 'articles' && (
            <section className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F2D52]">
                    Quản trị Bài viết & Thư viện Học thuật
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Xuất bản bài viết mới hoặc biên tập nội dung hiện có trên toankhaisang.app.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addArticle}
                  className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Tạo bài viết mới</span>
                </button>
              </div>

              {draft.articles.map((art, idx) => (
                <div
                  key={art.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                    <span className="font-mono text-slate-500">
                      {art.publishedDate} · {art.categoryVi}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteArticle(idx)}
                      className="text-[#C8102E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Xóa</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <label className="space-y-1 sm:col-span-2">
                      <span className="font-semibold text-[#0F2D52]">Tiêu đề bài viết (VI)</span>
                      <input
                        type="text"
                        value={art.titleVi}
                        onChange={(e) => updateArticle(idx, { titleVi: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-[#0F2D52]"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="font-semibold text-[#0F2D52]">Chuyên mục (VI)</span>
                      <input
                        type="text"
                        value={art.categoryVi}
                        onChange={(e) => updateArticle(idx, { categoryVi: e.target.value })}
                        className="w-full h-9 px-3 rounded-lg border border-slate-300 text-[#0F2D52]"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="font-semibold text-[#0F2D52]">Tóm tắt (VI)</span>
                    <textarea
                      rows={2}
                      value={art.excerptVi}
                      onChange={(e) => updateArticle(idx, { excerptVi: e.target.value })}
                      className="w-full p-2.5 rounded-lg border border-slate-300 text-[#0F2D52]"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="font-semibold text-[#0F2D52]">
                      Nội dung chính (mỗi dòng là 1 đoạn văn)
                    </span>
                    <textarea
                      rows={3}
                      value={art.bodyVi.join('\n')}
                      onChange={(e) =>
                        updateArticle(idx, {
                          bodyVi: e.target.value
                            .split('\n')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full p-2.5 rounded-lg border border-slate-300 text-[#0F2D52]"
                    />
                  </label>
                </div>
              ))}
            </section>
          )}

          {/* TAB 5: FAQS */}
          {activeTab === 'faqs' && (
            <section className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F2D52]">
                    Quản trị Câu hỏi thường gặp (FAQ)
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Cập nhật câu hỏi & giải đáp trực tiếp cho phụ huynh trước khi đăng ký đánh giá.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={addFaq}
                  className="h-9 px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Thêm câu hỏi</span>
                </button>
              </div>

              {draft.faqs.map((faq, idx) => (
                <div
                  key={faq.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-slate-500">FAQ #{idx + 1}</span>
                    <button
                      type="button"
                      onClick={() => deleteFaq(idx)}
                      className="text-[#C8102E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Xóa</span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={faq.questionVi}
                    onChange={(e) => updateFaq(idx, { questionVi: e.target.value })}
                    className="w-full h-9 px-3 rounded-lg border border-slate-300 font-semibold text-[#0F2D52]"
                  />
                  <textarea
                    rows={2}
                    value={faq.answerVi}
                    onChange={(e) => updateFaq(idx, { answerVi: e.target.value })}
                    className="w-full p-2.5 rounded-lg border border-slate-300 text-[#0F2D52]"
                  />
                </div>
              ))}
            </section>
          )}

          {/* TAB 6: PROMO & SEO */}
          {activeTab === 'promo_seo' && (
            <section className="space-y-5">
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-bold text-[#0F2D52]">
                    Ưu đãi Học kỳ (Promotion Banner)
                  </h2>
                  <label className="inline-flex items-center gap-2 font-semibold text-[#0F2D52] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draft.promotion.active}
                      onChange={(e) =>
                        setDraft({
                          ...draft,
                          promotion: { ...draft.promotion, active: e.target.checked },
                        })
                      }
                    />
                    <span>Hiển thị ưu đãi trên trang chủ</span>
                  </label>
                </div>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#0F2D52]">Tiêu đề ưu đãi (VI)</span>
                  <input
                    type="text"
                    value={draft.promotion.headlineVi}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        promotion: { ...draft.promotion, headlineVi: e.target.value },
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#0F2D52]">Chi tiết ưu đãi (VI)</span>
                  <textarea
                    rows={2}
                    value={draft.promotion.detailVi}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        promotion: { ...draft.promotion, detailVi: e.target.value },
                      })
                    }
                    className="w-full p-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                  />
                </label>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4 text-xs">
                <div className="flex items-center gap-2">
                  <Search className="w-4 h-4 text-[#C8102E]" aria-hidden="true" />
                  <h2 className="font-display text-base font-bold text-[#0F2D52]">
                    Cấu hình SEO On-Page & Schema.org ({draft.domain || BRAND_CONFIG.domain})
                  </h2>
                </div>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#0F2D52]">Meta Title</span>
                  <input
                    type="text"
                    value={draft.seo.metaTitle}
                    onChange={(e) =>
                      setDraft({ ...draft, seo: { ...draft.seo, metaTitle: e.target.value } })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#0F2D52]">Meta Description</span>
                  <textarea
                    rows={2}
                    value={draft.seo.metaDescription}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        seo: { ...draft.seo, metaDescription: e.target.value },
                      })
                    }
                    className="w-full p-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[#0F2D52]">
                    Từ khóa SEO (ngăn cách bởi dấu phẩy)
                  </span>
                  <input
                    type="text"
                    value={draft.seo.keywords.join(', ')}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        seo: {
                          ...draft.seo,
                          keywords: e.target.value
                            .split(',')
                            .map((k) => k.trim())
                            .filter(Boolean),
                        },
                      })
                    }
                    className="w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                  />
                </label>
              </div>
            </section>
          )}

          {/* TAB 7: GOVERNANCE & AUDIT */}
          {activeTab === 'governance' && (
            <section className="space-y-5">
              <EdgeGovernanceCenter />
              <AdminSystemAuditPanel />
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
                <h2 className="font-display text-lg font-bold text-[#0F2D52]">
                  Cơ cấu Phân quyền Quản trị TKS (SuperAdmin & Admin)
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1">
                    <p className="font-bold text-[#C8102E] flex items-center gap-1.5">
                      <Crown className="w-4 h-4" aria-hidden="true" />
                      <span>SuperAdmin (Chủ sở hữu hệ thống)</span>
                    </p>
                    <p className="font-mono text-sm font-semibold text-[#0F2D52]">
                      {SUPER_ADMIN_EMAIL}
                    </p>
                    <p className="text-slate-600">
                      Toàn quyền CMS, bổ nhiệm/thu hồi Admin, khởi tạo Mockdata & kiểm toán toàn hệ thống.
                    </p>
                  </div>
                  <div className="p-4 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-1">
                    <p className="font-bold text-[#0F2D52] flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                      <span>Admin Chính thức</span>
                    </p>
                    <p className="font-mono text-sm font-semibold text-[#0F2D52]">
                      {OFFICIAL_ADMIN_EMAIL}
                    </p>
                    <p className="text-slate-600">
                      Toàn quyền chỉnh sửa nội dung website, chương trình, giáo viên, bài viết, SEO & Cổng Vận Hành.
                    </p>
                  </div>
                </div>

                {usersList.length > 0 && (
                  <div className="pt-4 border-t border-slate-200 space-y-2.5">
                    <p className="text-xs font-semibold text-[#0F2D52]">
                      Danh sách Tài khoản đã đăng nhập ({usersList.length})
                    </p>
                    <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                      {usersList.map((u) => (
                        <div
                          key={u.uid}
                          className="px-4 py-2.5 bg-white flex flex-wrap items-center justify-between gap-3 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-[#0F2D52]">{u.displayName}</p>
                            <p className="font-mono text-[11px] text-slate-500">{u.email}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[11px] text-slate-600">
                              Vai trò: <strong>{u.role}</strong>
                            </span>
                            {isSuperAdmin && u.email.toLowerCase() !== SUPER_ADMIN_EMAIL && (
                              <select
                                disabled={busyRoleUid === u.uid}
                                value={u.role}
                                onChange={(e) =>
                                  void handleRoleUpdate(u, e.target.value as OpsRole)
                                }
                                className="h-8 px-2 rounded border border-slate-300 bg-white text-xs text-[#0F2D52]"
                              >
                                <option value="admin">admin</option>
                                <option value="teacher">teacher</option>
                                <option value="parent">parent</option>
                                <option value="student">student</option>
                                <option value="applicant">applicant</option>
                              </select>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {auditLogs.length > 0 && (
                  <div className="pt-4 border-t border-slate-200 space-y-2">
                    <p className="text-xs font-semibold text-[#0F2D52]">
                      Nhật ký thay đổi CMS & Hệ thống gần nhất
                    </p>
                    <div className="space-y-1.5 max-h-56 overflow-y-auto">
                      {auditLogs.map((log) => (
                        <div
                          key={log.id}
                          className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 text-[11px] flex flex-wrap items-center justify-between gap-2"
                        >
                          <span>
                            <strong className="text-[#0F2D52]">{log.actorName}</strong> ·{' '}
                            <span className="font-mono text-[#C8102E]">{log.actionType}</span> ·{' '}
                            {log.summary}
                          </span>
                          <span className="font-mono text-slate-400 tabular-nums">
                            {new Date(log.createdAtIso).toLocaleString('vi-VN')}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </section>
          )}
          {(activeTab === 'academy_roster' || activeTab === 'academy_schedule') && (
            <AdminAcademyManager
              initialSection={activeTab === 'academy_schedule' ? 'schedule' : 'roster'}
              hasFirestoreWriteAccess={hasBackendAccess}
              onOpenZpdClassroom={onOpenZpdClassroom}
            />
          )}
          {activeTab === 'youtube_archive' && (
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#C8102E]">
                    Cấu hình SuperAdmin · Kho Lưu Trữ Buổi Học & Tự Động YouTube
                  </p>
                  <h2 className="text-lg font-bold text-[#0F2D52] mt-0.5 flex items-center gap-2">
                    <Youtube className="w-5 h-5 text-[#C8102E]" />
                    Chỉ định Kênh YouTube Thư viện, AI Agent Kiểm duyệt & Báo cáo Email
                  </h2>
                </div>
                {onOpenRecordingsArchive && (
                  <button
                    type="button"
                    onClick={onOpenRecordingsArchive}
                    className="px-3.5 py-2 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Mở Kho Video Buổi Học →
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Tên Kênh YouTube Thư viện Trung tâm
                  </label>
                  <input
                    type="text"
                    value={ytConfig.channelName}
                    onChange={(e) => setYtConfig({ ...ytConfig, channelName: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Đường dẫn Kênh YouTube (Channel URL)
                  </label>
                  <input
                    type="url"
                    value={ytConfig.channelUrl}
                    onChange={(e) => setYtConfig({ ...ytConfig, channelUrl: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    URL YouTube Studio Upload (cho AI Browser Agent mở)
                  </label>
                  <input
                    type="url"
                    value={ytConfig.studioUploadUrl}
                    onChange={(e) => setYtConfig({ ...ytConfig, studioUploadUrl: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Chế độ hiển thị mặc định (bảo mật hình ảnh học sinh)
                  </label>
                  <select
                    value={ytConfig.defaultVisibility}
                    onChange={(e) =>
                      setYtConfig({
                        ...ytConfig,
                        defaultVisibility: e.target.value as YoutubePublishConfig['defaultVisibility'],
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="unlisted">Không công khai (Unlisted — Khuyên dùng cho buổi học lớp riêng)</option>
                    <option value="private">Riêng tư (Private)</option>
                    <option value="public">Công khai (Public — Chuyên đề mở rộng SEO)</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Cơ chế tự động Upload lên YouTube
                  </label>
                  <select
                    value={ytConfig.uploadEngine}
                    onChange={(e) =>
                      setYtConfig({
                        ...ytConfig,
                        uploadEngine: e.target.value as YoutubePublishConfig['uploadEngine'],
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="browser_agent_playwright">
                      AI Browser Agent (Playwright giả lập thao tác người thật trên YouTube Studio)
                    </option>
                    <option value="youtube_data_api">
                      YouTube Data API v3 (OAuth — khuyên dùng khi nâng cấp tự động 100%)
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Quy trình Duyệt & Phát hành (Publish Governance)
                  </label>
                  <select
                    value={ytConfig.approvalMode}
                    onChange={(e) =>
                      setYtConfig({
                        ...ytConfig,
                        approvalMode: e.target.value as YoutubePublishConfig['approvalMode'],
                      })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="manual_approval">
                      Người phụ trách duyệt thủ công trước khi Publish
                    </option>
                    <option value="delegated_reviewer">
                      Ủy quyền duyệt cho Trưởng bộ môn / Giáo vụ chỉ định
                    </option>
                    <option value="ai_auto_agent">
                      Ủy quyền AI Agent Chuyên biệt tự kiểm duyệt & Publish khi đạt ngưỡng điểm
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Tên người được ủy quyền duyệt
                  </label>
                  <input
                    type="text"
                    value={ytConfig.delegatedReviewerName}
                    onChange={(e) =>
                      setYtConfig({ ...ytConfig, delegatedReviewerName: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Gmail người được ủy quyền duyệt
                  </label>
                  <input
                    type="email"
                    value={ytConfig.delegatedReviewerEmail}
                    onChange={(e) =>
                      setYtConfig({ ...ytConfig, delegatedReviewerEmail: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    Email nhận Báo cáo tự động sau khi Upload YouTube (phân cách dấu phẩy)
                  </label>
                  <input
                    type="text"
                    value={ytEmailsInput}
                    onChange={(e) => setYtEmailsInput(e.target.value)}
                    placeholder="duyvothucduong@gmail.com, toankhaisang@gmail.com"
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                    <Bot className="w-3.5 h-3.5 text-indigo-700" />
                    Ngưỡng điểm tối thiểu để AI Agent tự duyệt (50–100)
                  </label>
                  <input
                    type="number"
                    min={50}
                    max={100}
                    value={ytConfig.aiMinPassScore}
                    onChange={(e) =>
                      setYtConfig({ ...ytConfig, aiMinPassScore: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>

                <div className="flex flex-col justify-center gap-2 pt-3">
                  <label className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={ytConfig.autoIncludeWebsiteBacklink}
                      onChange={(e) =>
                        setYtConfig({
                          ...ytConfig,
                          autoIncludeWebsiteBacklink: e.target.checked,
                        })
                      }
                    />
                    Tự động gắn Backlink tài liệu toankhaisang.app vào Mô tả YouTube (tối ưu SEO)
                  </label>
                  <label className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={ytConfig.autoNotifyOnUpload}
                      onChange={(e) =>
                        setYtConfig({ ...ytConfig, autoNotifyOnUpload: e.target.checked })
                      }
                    />
                    Tự động gửi email báo cáo cho Người phụ trách khi video mới lên YouTube
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={savingYtConfig}
                  onClick={() => void handleSaveYoutubeConfig()}
                  className="px-5 py-2.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:bg-slate-400 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  {savingYtConfig ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
                  )}
                  Lưu Cấu Hình Kênh YouTube & AI Duyệt
                </button>
              </div>
            </section>
          )}

          {(activeTab === 'erp_overview' ||
            activeTab === 'erp_pos' ||
            activeTab === 'erp_accounting' ||
            activeTab === 'erp_marketing' ||
            activeTab === 'erp_teacher_saas') &&
            !erpData && (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
                {erpLoading ? (
                  <>
                    <Loader2 className="w-6 h-6 animate-spin text-[#0F2D52] mx-auto" />
                    <p className="text-sm font-semibold text-[#0F2D52]">
                      Đang tải dữ liệu phân hệ điều hành ERP...
                    </p>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-6 h-6 text-[#C8102E] mx-auto" />
                    <p className="text-sm font-semibold text-[#0F2D52]">
                      {erpError || 'Không thể tải dữ liệu ERP lúc này.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => void refreshErpBootstrap()}
                      className="h-9 px-4 rounded-lg bg-[#0F2D52] text-white text-xs font-semibold cursor-pointer"
                    >
                      Thử tải lại
                    </button>
                  </>
                )}
              </div>
            )}

          {activeTab === 'erp_overview' && erpData && (
            <ErpExecutiveOverviewPanel
              taxReport={erpData.taxReport}
              orders={erpData.orders}
              campaigns={erpData.campaigns}
              workLogs={erpData.teacherWorkLogs}
              lastSeededAt={erpData.lastSeededAt}
              seeding={erpSeeding}
              clearingSampleData={clearingSampleData}
              onResetFullSeed={handleResetFullErpSeed}
              onClearSampleData={handleClearAllSampleData}
              onJumpTab={(t) => setActiveTab(t as BackendTab)}
            />
          )}

          {activeTab === 'erp_pos' && erpData && (
            <ErpPosTerminalPanel
              catalog={erpData.catalog}
              orders={erpData.orders}
              campaigns={erpData.campaigns}
              taxConfig={erpData.taxConfig}
              actorName={authUser?.displayName || profile?.displayName || 'Admin Quầy POS'}
              onRefresh={() => refreshErpBootstrap()}
            />
          )}

          {activeTab === 'erp_accounting' && erpData && (
            <ErpAccountingTaxPanel
              cashbook={erpData.cashbook}
              taxConfig={erpData.taxConfig}
              taxReport={erpData.taxReport}
              regime={erpTaxRegime}
              period={erpTaxPeriod}
              onChangeRegime={(next) => setErpTaxRegime(next)}
              onChangePeriod={(next) => setErpTaxPeriod(next)}
              onRefresh={() => refreshErpBootstrap()}
            />
          )}

          {activeTab === 'erp_marketing' && erpData && (
            <ErpMarketingAffiliatePanel
              campaigns={erpData.campaigns}
              affiliates={erpData.affiliates}
              onRefresh={() => refreshErpBootstrap()}
            />
          )}

          {activeTab === 'erp_teacher_saas' && erpData && (
            <ErpTeacherProSuitePanel
              saasProducts={erpData.catalog.filter((p) => p.category === 'teacher_saas')}
              lessonPlans={erpData.teacherLessonPlans}
              workLogs={erpData.teacherWorkLogs}
              onRefresh={() => refreshErpBootstrap()}
              onOpenAiAgentManager={() => setActiveTab('pos_ai_commerce')}
              onOpenLibraryStudio={onOpenLibrary}
            />
          )}

          {activeTab === 'platform_controls' && <AdminPlatformGovernancePanel />}

          {activeTab === 'pos_ai_commerce' && <AdminCommerceAndAiAgentPanel />}

          {activeTab === 'cloudflare_edge' && (
            <CloudflareEdgeAndMeetPanel
              onOpenGoogleMeetPreview={onOpenGoogleMeetPreview}
              onOpenPublicLiveWatch={onOpenPublicLiveWatch}
            />
          )}

          {activeTab === 'backend_handbook' && (
            <InteractiveZpdHandbook
              surface="backend"
              mode="page"
              initialContextKey={isSuperAdmin ? 'superadmin' : 'admin'}
              userUid={authUser?.uid || 'verified-admin'}
              userRoleLabel={isSuperAdmin ? 'SuperAdmin' : 'Admin / Giáo vụ'}
              onQuickAction={(actionId) => {
                if (actionId === 'open_backend_platform') setActiveTab('platform_controls');
                else if (actionId === 'open_backend_roster') setActiveTab('academy_roster');
                else if (actionId === 'open_backend_youtube') setActiveTab('youtube_archive');
                else if (actionId === 'open_backend_inbox') setActiveTab('upgrade_inbox');
                else if (actionId === 'open_backend_cloudflare') setActiveTab('cloudflare_edge');
                else if (actionId === 'open_backend_erp') setActiveTab('erp_overview');
                else if (actionId === 'open_live_watch') onOpenPublicLiveWatch?.();
                else if (actionId === 'open_meet_exam') onOpenGoogleMeetPreview?.('exam');
                else if (actionId === 'open_zpd') onOpenZpdClassroom();
                else if (actionId === 'open_library') onOpenLibrary?.();
                else if (actionId === 'open_recordings') onOpenRecordingsArchive?.();
              }}
              onOpenUpgradeProposal={(contextModule) => setUpgradeProposalCtx(contextModule)}
            />
          )}

          {activeTab === 'upgrade_inbox' && (
            <SuperAdminUpgradeInbox
              isSuperAdmin={isSuperAdmin}
              actorName={authUser?.displayName || profile?.displayName || 'SuperAdmin TKS'}
              actorEmail={authUser?.email || SUPER_ADMIN_EMAIL}
              actorRole={isSuperAdmin ? 'superadmin' : 'admin'}
              onOpenNewProposal={() =>
                setUpgradeProposalCtx('Hộp thư Đề xuất Nâng cấp (.md AI Studio)')
              }
            />
          )}
        </main>
      </div>

      {/* CONTEXTUAL UPGRADE PROPOSAL MODAL (AI TRANSLATES TO .MD FOR AI STUDIO) */}
      <ContextualUpgradeProposalModal
        isOpen={Boolean(upgradeProposalCtx)}
        onClose={() => setUpgradeProposalCtx(null)}
        contextSurface="backend"
        contextModule={upgradeProposalCtx || `Backend CMS → ${activeTabLabel}`}
        submitterName={authUser?.displayName || profile?.displayName || 'Quản trị viên TKS'}
        submitterEmail={authUser?.email || OFFICIAL_ADMIN_EMAIL}
        submitterUid={authUser?.uid || 'backend-preview'}
        submitterRole={isSuperAdmin ? 'superadmin' : 'admin'}
        onProposalCreated={() => {
          setSaveBanner({
            type: 'ok',
            text: 'Đã gửi Đề xuất nâng cấp & tạo đặc tả .md cho AI Studio. Xem ngay tại mục Hộp thư Đề xuất (.md AI)!',
          });
        }}
        onOpenInbox={() => {
          setUpgradeProposalCtx(null);
          setActiveTab('upgrade_inbox');
        }}
      />

      {/* CTRL+K QUICK COMMAND PALETTE (INSTANT NAVIGATION ACROSS BACKEND & FRONTEND) */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-[75] bg-[#0F2D52]/55 backdrop-blur-[1px] flex items-start justify-center p-3 sm:pt-20"
          role="dialog"
          aria-modal="true"
          aria-label="Tìm nhanh Backend & Frontend"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCmdOpen(false);
          }}
        >
          <div className="w-full max-w-xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[82dvh]">
            <div className="px-3.5 py-3 border-b border-slate-200 flex items-center gap-2.5">
              <Search className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              <input
                type="text"
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder="Tìm nhanh phân hệ (POS, Thuế, CMS, Học vụ...), mã đơn hoặc nhảy sang Frontend..."
                className="flex-1 min-w-0 text-sm text-[#0F2D52] placeholder:text-slate-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setCmdOpen(false)}
                aria-label="Đóng tìm nhanh"
                className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-500 inline-flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100 p-1.5">
              {cmdModuleHits.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">
                  Không tìm thấy kết quả phù hợp cho "{cmdQuery}".
                </p>
              ) : (
                cmdModuleHits.slice(0, 14).map((hit) => (
                  <button
                    key={hit.id}
                    type="button"
                    onClick={hit.onSelect}
                    className="w-full min-h-[46px] px-3 py-2.5 rounded-lg hover:bg-slate-50 flex items-center justify-between gap-3 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#0F2D52] truncate">{hit.title}</p>
                      <p className="text-[11px] text-slate-500 truncate">{hit.subtitle}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500 shrink-0">
                      <span>{hit.badge}</span>
                      <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
