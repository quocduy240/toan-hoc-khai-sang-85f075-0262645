import { useState, useEffect, useMemo, Suspense } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Menu,
  X,
  SlidersHorizontal,
  Globe,
  Check,
  Cpu,
  ShieldCheck,
  FileText,
  Award,
  Search,
  Download,
  Lock,
  Compass,
  Calendar,
  BookOpen,
  Zap,
  Share2,
  BookMarked,
  Gift,
  ArrowLeft,
} from 'lucide-react';
import {
  ASSET_IMAGES,
  BRAND_CONFIG,
  COMPARISON_ROWS,
  FACULTY_PROFILES,
  FALLBACK_CMS,
  OUTCOME_STORIES,
  PILLARS,
  VALUE_METRICS,
  ZALO_WEEKLY_REPORT_SAMPLE,
  getUiText,
  type OutcomeLevel,
} from './data/content';
import {
  DEFAULT_CMS_APPEARANCE,
  DEFAULT_CMS_CONTACT,
  type BookingReceipt,
  type CmsArticle,
  type CmsCourse,
  type CmsData,
  type Lang,
} from './types/app';
import { ResilientImage } from './components/ResilientImage';
import { MathTutorWorkspace } from './components/MathTutorWorkspace';
import { BookingWidget } from './components/BookingWidget';
import { CmsDrawer } from './components/CmsDrawer';
import { AiAutopilotDrawer } from './components/AiAutopilotDrawer';
import { StudioCompanionDock } from './components/StudioCompanionDock';
import { TuitionEstimator } from './components/TuitionEstimator';
import { CertificateVerificationModal } from './components/CertificateVerificationModal';
import type { BackendTab } from './components/BackendCmsPortal';
import { QuickJoinModal } from './components/QuickJoinModal';
import { SocialShareKitModal, type SocialSharePayload } from './components/SocialShareKitModal';
import { ContextualUpgradeProposalModal } from './components/ContextualUpgradeProposalModal';
import { UnifiedStorefrontModal } from './components/UnifiedStorefrontModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { GlobalCommandPalette } from './components/GlobalCommandPalette';
import { lazyWithRetry } from './utils/lazyWithRetry';

// Layer 4: Route-based code splitting with automatic stale-chunk recovery after deploys
const OperationsPortal = lazyWithRetry(() =>
  import('./components/OperationsPortal').then((m) => ({ default: m.OperationsPortal }))
);
const BackendCmsPortal = lazyWithRetry(() =>
  import('./components/BackendCmsPortal').then((m) => ({ default: m.BackendCmsPortal }))
);
const GoogleMeetAddonShell = lazyWithRetry(() =>
  import('./components/GoogleMeetAddonShell').then((m) => ({ default: m.GoogleMeetAddonShell }))
);
const PublicLiveWatchPage = lazyWithRetry(() =>
  import('./components/PublicLiveWatchPage').then((m) => ({ default: m.PublicLiveWatchPage }))
);
const ZpdMultiBoardClassroom = lazyWithRetry(() =>
  import('./components/ZpdMultiBoardClassroom').then((m) => ({ default: m.ZpdMultiBoardClassroom }))
);
const ZpdCleanStageView = lazyWithRetry(() =>
  import('./components/ZpdCleanStageView').then((m) => ({ default: m.ZpdCleanStageView }))
);
const ClassScheduleHub = lazyWithRetry(() =>
  import('./components/ClassScheduleHub').then((m) => ({ default: m.ClassScheduleHub }))
);
const ResourceLibraryHub = lazyWithRetry(() =>
  import('./components/ResourceLibraryHub').then((m) => ({ default: m.ResourceLibraryHub }))
);
const ClassRecordingsArchive = lazyWithRetry(() =>
  import('./components/ClassRecordingsArchive').then((m) => ({ default: m.ClassRecordingsArchive }))
);
const InteractiveZpdHandbook = lazyWithRetry(() =>
  import('./components/InteractiveZpdHandbook').then((m) => ({ default: m.InteractiveZpdHandbook }))
);
const PersonalLearningHub = lazyWithRetry(() =>
  import('./components/PersonalLearningHub').then((m) => ({ default: m.PersonalLearningHub }))
);
const StandaloneExamStudioPage = lazyWithRetry(() =>
  import('./components/StandaloneExamStudioPage').then((m) => ({
    default: m.StandaloneExamStudioPage,
  }))
);
import { downloadWeeklyReportPdf } from './utils/weeklyReportPdf';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from './firebase';
import type { ClassroomRole } from './types/zpdWhiteboard';
import type { ErpMarketingCampaign } from './types/erpPosSystem';
import {
  createEnrollmentAndAudit,
  ensureUserProfile,
  isBootstrappedAdminUser,
  isSuperAdminUser,
  subscribeSiteCms,
} from './services/operationsService';
import { trackReferralVisit } from './services/handbookAndUpgradesService';

type ActiveView =
  | 'public'
  | 'learning'
  | 'operations'
  | 'backend'
  | 'zpd'
  | 'zpd-stage'
  | 'schedule'
  | 'library'
  | 'exam-studio'
  | 'recordings'
  | 'handbook'
  | 'live';

function getInitialViewFromHash(): ActiveView {
  if (typeof window === 'undefined') return 'public';
  const pathname = window.location.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (pathname === '/admin' || pathname.startsWith('/admin/')) return 'backend';
  const params = new URLSearchParams(window.location.search);
  if (params.get('watch') === 'live') return 'live';
  const hash = window.location.hash.toLowerCase();
  if (hash.startsWith('#exam-studio') || hash.startsWith('#soan-de')) return 'exam-studio';
  if (hash.startsWith('#zpd-stage')) return 'zpd-stage';
  if (hash.startsWith('#live') || hash.startsWith('#xem-live')) return 'live';
  if (hash.startsWith('#hoc-tap') || hash.startsWith('#learning')) return 'learning';
  if (hash.startsWith('#backend') || hash.startsWith('#admin') || hash.startsWith('#cms')) return 'backend';
  if (hash.startsWith('#zpd') || hash.startsWith('#classroom')) return 'zpd';
  if (hash.startsWith('#schedule') || hash.startsWith('#lich-hoc')) return 'schedule';
  if (hash.startsWith('#library') || hash.startsWith('#thu-vien')) return 'library';
  if (hash.startsWith('#recordings') || hash.startsWith('#kho-video')) return 'recordings';
  if (hash.startsWith('#handbook') || hash.startsWith('#cam-nang')) return 'handbook';
  if (hash.startsWith('#operations') || hash.startsWith('#ops')) return 'operations';
  return 'public';
}

function getRoomIdFromLocation(fallback = 'tks-zpd-room-1'): string {
  if (typeof window === 'undefined') return fallback;
  const searchParams = new URLSearchParams(window.location.search);
  const fromSearch = searchParams.get('roomId') || searchParams.get('room');
  if (fromSearch && fromSearch.trim()) return fromSearch.trim().slice(0, 64);
  const hash = window.location.hash;
  const qIdx = hash.indexOf('?');
  if (qIdx !== -1) {
    const hashParams = new URLSearchParams(hash.slice(qIdx + 1));
    const fromHash = hashParams.get('roomId') || hashParams.get('room');
    if (fromHash && fromHash.trim()) return fromHash.trim().slice(0, 64);
  }
  return fallback;
}

function getInitialLibraryItemIdFromHash(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  const qIdx = hash.indexOf('?');
  if (qIdx === -1) return null;
  const params = new URLSearchParams(hash.slice(qIdx + 1));
  return params.get('item');
}

function getInitialGoogleMeetEmbedFromUrl(): 'sidepanel' | 'mainstage' | 'zpd_learning' | 'exam' | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  if (params.get('embed') === 'google-meet') {
    const v = params.get('view');
    if (v === 'exam') return 'exam';
    if (v === 'zpd_learning') return 'zpd_learning';
    return v === 'mainstage' ? 'mainstage' : 'sidepanel';
  }
  return null;
}

export default function App() {
  const [googleMeetEmbedView, setGoogleMeetEmbedView] = useState<
    'sidepanel' | 'mainstage' | 'zpd_learning' | 'exam' | null
  >(getInitialGoogleMeetEmbedFromUrl);
  const [activeView, setActiveView] = useState<ActiveView>(getInitialViewFromHash);
  const [lang, setLang] = useState<Lang>('vi');
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [cms, setCms] = useState<CmsData>(FALLBACK_CMS);
  const [cmsOpen, setCmsOpen] = useState(false);
  const [autopilotOpen, setAutopilotOpen] = useState(false);
  const isVerifiedAdmin = Boolean(
    authUser && authUser.emailVerified && (isSuperAdminUser(authUser) || isBootstrappedAdminUser(authUser))
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqId, setOpenFaqId] = useState<string | null>(FALLBACK_CMS.faqs[0]?.id ?? null);
  const [readingArticle, setReadingArticle] = useState<CmsArticle | null>(null);
  const [publicSharePayload, setPublicSharePayload] = useState<SocialSharePayload | null>(null);
  const [previewCertificateCourse, setPreviewCertificateCourse] = useState<CmsCourse | null>(null);
  const [certificateModalOpen, setCertificateModalOpen] = useState(false);
  const [certificateModalTab, setCertificateModalTab] = useState<'preview' | 'verify'>('preview');
  const [outcomeLevelFilter, setOutcomeLevelFilter] = useState<'all' | OutcomeLevel>('all');
  const [activeStoryId, setActiveStoryId] = useState<string>(OUTCOME_STORIES[0]?.id ?? 'story-1');
  const [articleSearch, setArticleSearch] = useState<string>('');
  const [articleCategoryFilter, setArticleCategoryFilter] = useState<string>('all');
  const [faqSearch, setFaqSearch] = useState<string>('');
  const [pdfExportState, setPdfExportState] = useState<'idle' | 'generating' | 'done' | 'error'>('idle');

  // Synced booking context from Curriculum Grid, Quick Test, or AI Roadmap
  const [selectedPackageId, setSelectedPackageId] = useState<string>('secondary-mastery');
  const [prefilledGrade, setPrefilledGrade] = useState<string>('Lớp 8');
  const [prefilledNote, setPrefilledNote] = useState<string>('');
  const [zpdLaunchRoomId, setZpdLaunchRoomId] = useState<string>(() =>
    getRoomIdFromLocation('tks-zpd-room-1')
  );
  const [zpdLaunchRole, setZpdLaunchRole] = useState<ClassroomRole>('teacher');
  const [quickJoinOpen, setQuickJoinOpen] = useState<boolean>(false);
  const [quickJoinBanner, setQuickJoinBanner] = useState<string | null>(null);
  const [libraryDeepLinkItemId, setLibraryDeepLinkItemId] = useState<string | null>(
    getInitialLibraryItemIdFromHash
  );
  const [backendInitialTab, setBackendInitialTab] = useState<BackendTab | undefined>(undefined);
  const [incomingRefCode, setIncomingRefCode] = useState<string | null>(null);
  const [handbookUpgradeCtx, setHandbookUpgradeCtx] = useState<string | null>(null);
  const [unifiedStoreOpen, setUnifiedStoreOpen] = useState(false);
  const [storeInitCode, setStoreInitCode] = useState('');
  const [activePromoBanner, setActivePromoBanner] = useState<ErpMarketingCampaign | null>(null);
  const [promoBannerDismissed, setPromoBannerDismissed] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);

  // Global Ctrl+K / Cmd+K Quick Search Shortcut across every view
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  function navigateView(nextView: ActiveView) {
    setActiveView(nextView);
    if (typeof window !== 'undefined') {
      if (nextView === 'backend') {
        if (window.location.pathname !== '/admin' || window.location.hash) {
          window.history.pushState(null, '', '/admin');
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const targetHash =
        nextView === 'learning'
          ? '#hoc-tap'
          : nextView === 'zpd'
          ? '#zpd'
          : nextView === 'zpd-stage'
          ? `#zpd-stage?roomId=${encodeURIComponent(zpdLaunchRoomId)}`
          : nextView === 'schedule'
          ? '#schedule'
          : nextView === 'library'
          ? '#library'
          : nextView === 'exam-studio'
          ? '#exam-studio'
          : nextView === 'recordings'
          ? '#recordings'
          : nextView === 'handbook'
          ? '#handbook'
          : nextView === 'live'
          ? '#live'
          : nextView === 'operations'
          ? '#operations'
          : '';

      const onAdminPath = window.location.pathname.toLowerCase().startsWith('/admin');
      const basePath = onAdminPath ? '/' : window.location.pathname;
      if (targetHash) {
        const nextUrl = `${basePath}${window.location.search}${targetHash}`;
        if (window.location.pathname + window.location.search + window.location.hash !== nextUrl) {
          window.history.pushState(null, '', nextUrl);
        }
      } else if (
        onAdminPath ||
        window.location.hash.startsWith('#hoc-tap') ||
        window.location.hash.startsWith('#learning') ||
        window.location.hash.startsWith('#backend') ||
        window.location.hash.startsWith('#admin') ||
        window.location.hash.startsWith('#zpd') ||
        window.location.hash.startsWith('#schedule') ||
        window.location.hash.startsWith('#lich-hoc') ||
        window.location.hash.startsWith('#library') ||
        window.location.hash.startsWith('#thu-vien') ||
        window.location.hash.startsWith('#exam-studio') ||
        window.location.hash.startsWith('#recordings') ||
        window.location.hash.startsWith('#kho-video') ||
        window.location.hash.startsWith('#handbook') ||
        window.location.hash.startsWith('#cam-nang') ||
        window.location.hash.startsWith('#live') ||
        window.location.hash.startsWith('#xem-live') ||
        window.location.hash.startsWith('#operations')
      ) {
        window.history.pushState(null, '', `${basePath}${window.location.search}`);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function launchZpdClassroom(roomId?: string, role?: ClassroomRole, bannerNote?: string) {
    if (roomId) setZpdLaunchRoomId(roomId);
    if (role) setZpdLaunchRole(role);
    setQuickJoinBanner(bannerNote || null);
    navigateView('zpd');
  }

  useEffect(() => {
    const syncViewFromLocation = () => {
      const next = getInitialViewFromHash();
      const deepItem = getInitialLibraryItemIdFromHash();
      if (deepItem) setLibraryDeepLinkItemId(deepItem);
      setActiveView(next);
    };
    // Normalize legacy /admin#backend or /#backend cleanly to /admin
    if (
      typeof window !== 'undefined' &&
      (window.location.pathname.toLowerCase() === '/admin' && window.location.hash) ||
      window.location.hash.toLowerCase().startsWith('#backend')
    ) {
      window.history.replaceState(null, '', '/admin');
    }
    window.addEventListener('hashchange', syncViewFromLocation);
    window.addEventListener('popstate', syncViewFromLocation);
    return () => {
      window.removeEventListener('hashchange', syncViewFromLocation);
      window.removeEventListener('popstate', syncViewFromLocation);
    };
  }, []);

  // Track Parent/Affiliate Referral Code (?ref=...) and Unified Store deep-link (?store=1&code=...)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const refRaw = (params.get('ref') || '').trim();
    const codeRaw = (params.get('code') || '').trim().toUpperCase();
    if (refRaw && /^[a-zA-Z0-9_-]{3,32}$/.test(refRaw)) {
      setIncomingRefCode(refRaw);
      void trackReferralVisit({
        refCode: refRaw,
        sourceChannel: 'social_card',
        landingPath: window.location.pathname + (window.location.hash || ''),
      }).catch(() => {});
    }
    if (codeRaw && /^[A-Z0-9_-]{3,32}$/.test(codeRaw)) {
      setStoreInitCode(codeRaw);
    }
    if (params.get('store') === '1') {
      setUnifiedStoreOpen(true);
    }
    // Load active slim promotional campaign banner from Backend ERP
    fetch('/api/erp/bootstrap')
      .then((r) => (r.ok ? r.json() : null))
      .then((raw) => {
        const data = raw && typeof raw === 'object' && 'data' in raw && raw.data && typeof raw.data === 'object'
          ? raw.data
          : raw;
        if (data && Array.isArray(data.campaigns)) {
          const pinned = (data.campaigns as ErpMarketingCampaign[]).find(
            (c) => c.active && c.bannerEnabled
          );
          if (pinned) setActivePromoBanner(pinned);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (u) => setAuthUser(u));
    return () => unsubAuth();
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/cms')
      .then((res) => (res.ok ? res.json() : null))
      .then((raw) => {
        const data = (raw && typeof raw === 'object' && 'data' in raw && raw.data && typeof raw.data === 'object'
          ? raw.data
          : raw) as CmsData | null;
        if (active && data && Array.isArray(data.courses)) {
          setCms((prev) => ({
            ...prev,
            ...data,
            faculty: data.faculty && data.faculty.length > 0 ? data.faculty : prev.faculty,
          }));
        }
      })
      .catch(() => {
        // Keep zero-latency FALLBACK_CMS if initial fetch is offline
      });

    // Live Firestore Phase 2 CMS subscription (SuperAdmin / Admin live publishing)
    const unsubscribeFirestoreCms = subscribeSiteCms((remoteCms) => {
      if (active && remoteCms && Array.isArray(remoteCms.courses)) {
        setCms((prev) => ({
          ...prev,
          ...remoteCms,
          faculty:
            remoteCms.faculty && remoteCms.faculty.length > 0
              ? remoteCms.faculty
              : prev.faculty,
        }));
      }
    });

    return () => {
      active = false;
      unsubscribeFirestoreCms();
    };
  }, []);

  const brandName = cms.brandName?.trim() || BRAND_CONFIG.name;
  const brandShortName = cms.brandShortName?.trim() || BRAND_CONFIG.shortName;
  const activeDomain = cms.domain?.trim() || BRAND_CONFIG.domain;
  const activeOrigin = activeDomain.startsWith('http') ? activeDomain : `https://${activeDomain}`;
  const activeSlogan =
    lang === 'vi'
      ? cms.sloganVi?.trim() || BRAND_CONFIG.sloganVi
      : cms.sloganEn?.trim() || BRAND_CONFIG.sloganEn;
  const activePhilosophy =
    lang === 'vi'
      ? cms.philosophyVi?.trim() || BRAND_CONFIG.philosophyVi
      : cms.philosophyEn?.trim() || BRAND_CONFIG.philosophyEn;
  const activeFaculty =
    cms.faculty && cms.faculty.length > 0 ? cms.faculty : FACULTY_PROFILES;
  const activeContact = { ...DEFAULT_CMS_CONTACT, ...(cms.contact || {}) };
  const activeAppearance = { ...DEFAULT_CMS_APPEARANCE, ...(cms.appearance || {}) };

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    root.style.setProperty('--color-navy-900', activeAppearance.primaryColor);
    root.style.setProperty('--color-crimson-600', activeAppearance.accentColor);
    root.style.setProperty('--color-surface', activeAppearance.surfaceColor);
  }, [activeAppearance.primaryColor, activeAppearance.accentColor, activeAppearance.surfaceColor]);

  // Sync live On-Page SEO Meta, OpenGraph, Canonical & Schema.org JSON-LD whenever CMS/AI Auto-Pilot updates SEO
  useEffect(() => {
    if (!cms.seo) return;
    document.title = cms.seo.metaTitle;
    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) el.setAttribute('content', content);
    };
    setMeta('meta[name="description"]', cms.seo.metaDescription);
    setMeta('meta[property="og:title"]', cms.seo.metaTitle);
    setMeta('meta[property="og:description"]', cms.seo.metaDescription);
    setMeta('meta[property="og:url"]', `${activeOrigin}/`);
    setMeta('meta[name="twitter:title"]', cms.seo.metaTitle);
    setMeta('meta[name="twitter:description"]', cms.seo.metaDescription);
    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl) {
      canonicalEl.setAttribute('href', `${activeOrigin}/`);
    }
    const ldScript = document.getElementById('khaisang-jsonld');
    if (ldScript) {
      const schemaObj = {
        '@context': 'https://schema.org',
        '@type': cms.seo.schemaType || 'EducationalOrganization',
        name: brandName,
        alternateName: brandShortName,
        url: activeOrigin,
        slogan: cms.sloganVi || BRAND_CONFIG.sloganVi,
        description: `${cms.seo.metaDescription} Triết lý ${brandShortName}: ${cms.philosophyVi || BRAND_CONFIG.philosophyVi}`,
        keywords: cms.seo.keywords.join(', '),
        educationalLevel: 'Grades 4-12',
        availableLanguage: ['vi', 'en'],
      };
      ldScript.textContent = JSON.stringify(schemaObj);
    }
  }, [cms.seo, cms.sloganVi, cms.philosophyVi, brandName, brandShortName, activeOrigin]);

  const ui = getUiText(lang);

  const filteredOutcomes = useMemo(
    () =>
      outcomeLevelFilter === 'all'
        ? OUTCOME_STORIES
        : OUTCOME_STORIES.filter((story) => story.level === outcomeLevelFilter),
    [outcomeLevelFilter]
  );

  const activeStoryIndex = Math.max(
    0,
    filteredOutcomes.findIndex((s) => s.id === activeStoryId)
  );
  const activeStory = filteredOutcomes[activeStoryIndex] ?? filteredOutcomes[0];

  const articleCategories = useMemo(() => {
    const seen = new Map<string, { key: string; labelVi: string; labelEn: string }>();
    for (const art of cms.articles) {
      if (!seen.has(art.categoryVi)) {
        seen.set(art.categoryVi, {
          key: art.categoryVi,
          labelVi: art.categoryVi,
          labelEn: art.categoryEn,
        });
      }
    }
    return Array.from(seen.values());
  }, [cms.articles]);

  const filteredArticles = useMemo(() => {
    const q = articleSearch.trim().toLowerCase();
    return cms.articles.filter((article) => {
      if (articleCategoryFilter !== 'all' && article.categoryVi !== articleCategoryFilter) {
        return false;
      }
      if (!q) return true;
      const haystack = [
        article.titleVi,
        article.titleEn,
        article.excerptVi,
        article.excerptEn,
        article.categoryVi,
        article.categoryEn,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [cms.articles, articleCategoryFilter, articleSearch]);

  const filteredFaqs = useMemo(() => {
    const normalize = (value: string) =>
      value
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd');

    const query = normalize(faqSearch.trim());
    if (!query) return cms.faqs;

    return cms.faqs.filter((faq) => {
      const haystack = normalize(
        `${faq.questionVi} ${faq.questionEn} ${faq.answerVi} ${faq.answerEn}`
      );
      return haystack.includes(query);
    });
  }, [cms.faqs, faqSearch]);

  function openCertificateModal(course: CmsCourse | null, tab: 'preview' | 'verify') {
    setPreviewCertificateCourse(course);
    setCertificateModalTab(tab);
    setCertificateModalOpen(true);
  }

  async function handleDownloadWeeklyPdf() {
    if (pdfExportState === 'generating') return;
    setPdfExportState('generating');
    try {
      await downloadWeeklyReportPdf(ZALO_WEEKLY_REPORT_SAMPLE, lang);
      setPdfExportState('done');
      window.setTimeout(() => setPdfExportState('idle'), 3000);
    } catch {
      setPdfExportState('error');
      window.setTimeout(() => setPdfExportState('idle'), 4000);
    }
  }

  function handleSelectOutcomeFilter(nextLevel: 'all' | OutcomeLevel) {
    setOutcomeLevelFilter(nextLevel);
    const nextList =
      nextLevel === 'all'
        ? OUTCOME_STORIES
        : OUTCOME_STORIES.filter((story) => story.level === nextLevel);
    if (nextList.length > 0 && !nextList.some((s) => s.id === activeStoryId)) {
      setActiveStoryId(nextList[0].id);
    }
  }

  function scrollToSection(id: string) {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }

  function handleSelectCourse(courseId: string) {
    setSelectedPackageId(courseId);
    scrollToSection('dang-ky');
  }

  function handleApplyDiagnosticOrRoadmap(packageId: string, grade: string, summaryNote: string) {
    const validId = cms.courses.some((c) => c.id === packageId) ? packageId : 'secondary-mastery';
    setSelectedPackageId(validId);
    setPrefilledGrade(grade);
    setPrefilledNote(summaryNote);
    scrollToSection('dang-ky');
  }

  function handleBookingMirrorToOps(receipt: BookingReceipt, rawNote: string) {
    const user = auth.currentUser;
    if (!user || !user.emailVerified) return;
    void ensureUserProfile(user)
      .then((profile) =>
        createEnrollmentAndAudit({
          actor: profile,
          ticketCode: receipt.ticketCode,
          studentName: receipt.fullName,
          grade: receipt.grade,
          packageId: selectedPackageId,
          packageTitle: receipt.packageTitle,
          scheduleSlot: receipt.scheduleSlot,
          phoneMasked: receipt.phoneMasked,
          note: rawNote || receipt.notePreview || '',
        })
      )
      .catch(() => {
        // Non-blocking mirror: public booking receipt already confirmed via /api/booking
      });
  }

  const quickJoinModalEl = (
    <>
      <QuickJoinModal
        open={quickJoinOpen}
        lang={lang}
        onClose={() => setQuickJoinOpen(false)}
        onEnterClassroom={(roomId, role, bannerNote) =>
          launchZpdClassroom(roomId, role, bannerNote)
        }
      />
      <GlobalCommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        lang={lang}
        courses={cms.courses}
        articles={cms.articles}
        isVerifiedAdmin={isVerifiedAdmin}
        onNavigateView={(nextView) => navigateView(nextView)}
        onOpenLibraryItem={(itemId) => {
          setLibraryDeepLinkItemId(itemId);
          navigateView('library');
        }}
        onOpenArticle={(article) => {
          navigateView('public');
          setReadingArticle(article);
        }}
        onSelectCourse={(course) => {
          navigateView('public');
          window.setTimeout(() => handleSelectCourse(course.id), 140);
        }}
        onOpenQuickJoin={() => setQuickJoinOpen(true)}
      />
    </>
  );

  const lazyFallback = (
    <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6 text-sm font-medium text-[#0F2D52]">
      {lang === 'vi' ? 'Đang tải phân hệ học tập Toán Học Khai Sáng...' : 'Loading workspace...'}
    </div>
  );

  if (googleMeetEmbedView) {
    return (
      <ErrorBoundary>
        <Suspense fallback={lazyFallback}>
          <GoogleMeetAddonShell
            initialView={googleMeetEmbedView}
            initialRoomId={zpdLaunchRoomId}
            initialRole={zpdLaunchRole}
            onExitEmbed={() => {
              setGoogleMeetEmbedView(null);
              if (typeof window !== 'undefined' && window.location.search.includes('embed=google-meet')) {
                window.history.replaceState(null, '', window.location.pathname + (window.location.hash || ''));
              }
            }}
          />
        </Suspense>
        <OfflineIndicator lang={lang} />
      </ErrorBoundary>
    );
  }

  if (activeView === 'learning') {
    return (
      <ErrorBoundary>
        <Suspense fallback={lazyFallback}>
          <PersonalLearningHub
            lang={lang}
            authUser={authUser}
            onBackToHome={() => navigateView('public')}
            onOpenZpdClassroom={(roomId, role) => launchZpdClassroom(roomId, role)}
            onOpenSchedule={() => navigateView('schedule')}
            onOpenLibrary={() => navigateView('library')}
            onOpenRecordings={() => navigateView('recordings')}
            onOpenQuickJoin={() => setQuickJoinOpen(true)}
            onOpenCommandSearch={() => setCommandPaletteOpen(true)}
          />
        </Suspense>
        {quickJoinModalEl}
        <OfflineIndicator lang={lang} />
      </ErrorBoundary>
    );
  }

  if (activeView === 'operations') {
    return (
      <ErrorBoundary>
        <Suspense fallback={lazyFallback}>
          <OperationsPortal
            lang={lang}
            courses={cms.courses}
            onToggleLang={setLang}
            onBackToHome={() => navigateView('public')}
          />
        </Suspense>
        {quickJoinModalEl}
        <OfflineIndicator lang={lang} />
      </ErrorBoundary>
    );
  }

  if (activeView === 'backend') {
    return (
      <ErrorBoundary>
        <Suspense fallback={lazyFallback}>
          <BackendCmsPortal
            lang={lang}
            cms={cms}
            onCmsUpdated={(next) => setCms(next)}
            onBackToHome={() => {
              setBackendInitialTab(undefined);
              navigateView('public');
            }}
            onOpenZpdClassroom={(roomId) => launchZpdClassroom(roomId, 'teacher')}
            onOpenOperationsPortal={() => navigateView('operations')}
            onOpenLibrary={() => navigateView('library')}
            onOpenRecordingsArchive={() => navigateView('recordings')}
            onOpenGoogleMeetPreview={(v) => setGoogleMeetEmbedView(v)}
            onOpenPublicLiveWatch={() => navigateView('live')}
            initialTab={backendInitialTab}
          />
        </Suspense>
        {quickJoinModalEl}
        <OfflineIndicator lang={lang} />
      </ErrorBoundary>
    );
  }

  if (activeView === 'schedule') {
    return (
      <ErrorBoundary>
        <Suspense fallback={lazyFallback}>
          <ClassScheduleHub
            lang={lang}
            onBackToHome={() => navigateView('public')}
            onJoinClassroom={(roomId, role) => launchZpdClassroom(roomId, role)}
            onOpenBackendCms={() => navigateView('backend')}
            onOpenQuickJoin={() => setQuickJoinOpen(true)}
            onOpenLibrary={() => navigateView('library')}
          />
        </Suspense>
        {quickJoinModalEl}
        <OfflineIndicator lang={lang} />
      </ErrorBoundary>
    );
  }

  if (activeView === 'exam-studio') {
    return (
      <ErrorBoundary>
        <Suspense fallback={lazyFallback}>
          <StandaloneExamStudioPage
            authUser={authUser}
            isVerifiedAdmin={isVerifiedAdmin}
            onBackToLibrary={() => navigateView('library')}
          />
        </Suspense>
        <OfflineIndicator lang={lang} />
      </ErrorBoundary>
    );
  }

  if (activeView === 'library') {
    return (
      <ErrorBoundary>
        <Suspense fallback={lazyFallback}>
          <ResourceLibraryHub
            lang={lang}
            initialItemId={libraryDeepLinkItemId}
            onBackToHome={() => navigateView('public')}
            onOpenZpdClassroom={() => launchZpdClassroom('tks-zpd-room-1', 'teacher')}
            onOpenQuickJoin={() => setQuickJoinOpen(true)}
            onOpenRecordingsArchive={() => navigateView('recordings')}
          />
        </Suspense>
        {quickJoinModalEl}
        <OfflineIndicator lang={lang} />
      </ErrorBoundary>
    );
  }

  if (activeView === 'recordings') {
    return (
      <ErrorBoundary>
        <Suspense fallback={lazyFallback}>
          <ClassRecordingsArchive
            onBackHome={() => navigateView('public')}
            onOpenLibraryItem={(resId) => {
              setLibraryDeepLinkItemId(resId);
              navigateView('library');
            }}
            onOpenCmsYoutubeConfig={
              isVerifiedAdmin
                ? () => {
                    setBackendInitialTab('youtube_archive');
                    navigateView('backend');
                  }
                : undefined
            }
            onOpenQuickJoin={() => setQuickJoinOpen(true)}
            currentUserEmail={authUser?.email || ''}
            currentUserName={authUser?.displayName || ''}
            currentUserRole={isVerifiedAdmin ? 'admin' : 'student'}
          />
        </Suspense>
        {quickJoinModalEl}
        <OfflineIndicator lang={lang} />
      </ErrorBoundary>
    );
  }

  if (activeView === 'handbook') {
    return (
      <ErrorBoundary>
        <div className="min-h-screen bg-[#F8FAFC] text-[#0F2D52] flex flex-col">
          <header className="sticky top-0 z-30 bg-[#0F2D52] text-white border-b border-white/10">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => navigateView('public')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Trang chủ TKS</span>
                </button>
                <span className="text-white/25">/</span>
                <p className="font-display text-sm sm:text-base font-bold truncate">
                  Cẩm nang Trực quan 3 Nấc ZPD · Toán Học Khai Sáng
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuickJoinOpen(true)}
                  className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Vào lớp nhanh</span>
                </button>
                <button
                  type="button"
                  onClick={() => launchZpdClassroom('tks-zpd-room-1', 'teacher')}
                  className="hidden sm:inline-flex h-9 px-3 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs font-semibold items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Phòng học #zpd</span>
                </button>
              </div>
            </div>
          </header>
          <main className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1">
            <Suspense fallback={lazyFallback}>
              <InteractiveZpdHandbook
                surface="frontend"
                mode="page"
                initialContextKey="zpd"
                userUid={auth.currentUser?.uid || 'guest-handbook'}
                userRoleLabel="Học sinh / Phụ huynh / Giáo viên"
                onQuickAction={(actionId) => {
                  if (actionId === 'open_zpd') launchZpdClassroom('tks-zpd-room-1', 'teacher');
                  else if (actionId === 'open_library') navigateView('library');
                  else if (actionId === 'open_schedule') navigateView('schedule');
                  else if (actionId === 'open_recordings') navigateView('recordings');
                  else if (actionId === 'open_quick_join') setQuickJoinOpen(true);
                  else if (actionId === 'open_live_watch') navigateView('live');
                  else if (actionId === 'open_meet_exam') setGoogleMeetEmbedView('exam');
                  else if (actionId === 'open_backend_cloudflare') {
                    setBackendInitialTab('cloudflare_edge');
                    navigateView('backend');
                  } else if (actionId === 'open_backend_erp') {
                    setBackendInitialTab('erp_overview');
                    navigateView('backend');
                  } else if (actionId === 'open_backend_roster') {
                    setBackendInitialTab('academy_roster');
                    navigateView('backend');
                  } else if (actionId === 'open_backend_youtube') {
                    setBackendInitialTab('youtube_archive');
                    navigateView('backend');
                  } else if (actionId === 'open_backend_inbox') {
                    setBackendInitialTab('upgrade_inbox');
                    navigateView('backend');
                  } else if (actionId === 'open_backend_platform') {
                    setBackendInitialTab('platform_controls');
                    navigateView('backend');
                  }
                }}
                onOpenUpgradeProposal={(contextModule) => setHandbookUpgradeCtx(contextModule)}
              />
            </Suspense>
          </main>
        </div>
        <ContextualUpgradeProposalModal
          isOpen={Boolean(handbookUpgradeCtx)}
          onClose={() => setHandbookUpgradeCtx(null)}
          contextSurface="frontend"
          contextModule={handbookUpgradeCtx || 'Cẩm nang Trực quan 3 Nấc ZPD'}
          submitterName={auth.currentUser?.displayName || 'Thành viên TKS'}
          submitterEmail={auth.currentUser?.email || ''}
          submitterUid={auth.currentUser?.uid || 'guest-handbook'}
          submitterRole="student"
        />
        {quickJoinModalEl}
        <OfflineIndicator lang={lang} />
      </ErrorBoundary>
    );
  }

  if (activeView === 'live') {
    return (
      <ErrorBoundary>
        <Suspense fallback={lazyFallback}>
          <PublicLiveWatchPage
            refCode={incomingRefCode}
            onBackToHome={() => navigateView('public')}
            onStartZpdTest={() => {
              navigateView('public');
              window.setTimeout(() => scrollToSection('phong-hoc-thong-minh'), 180);
            }}
          />
        </Suspense>
        {quickJoinModalEl}
        <OfflineIndicator lang={lang} />
      </ErrorBoundary>
    );
  }

  if (activeView === 'zpd-stage') {
    return (
      <ErrorBoundary>
        <Suspense fallback={lazyFallback}>
          <ZpdCleanStageView
            roomId={getRoomIdFromLocation(zpdLaunchRoomId)}
            onExitStage={() => navigateView('zpd')}
          />
        </Suspense>
      </ErrorBoundary>
    );
  }

  if (activeView === 'zpd') {
    return (
      <ErrorBoundary>
        <Suspense fallback={lazyFallback}>
          <ZpdMultiBoardClassroom
            lang={lang}
            initialRoomId={zpdLaunchRoomId}
            initialRole={zpdLaunchRole}
            quickJoinBanner={quickJoinBanner}
            onDismissQuickJoinBanner={() => setQuickJoinBanner(null)}
            onBackToHome={() => navigateView('public')}
            onOpenScheduleHub={() => navigateView('schedule')}
            onOpenLibrary={() => navigateView('library')}
            onOpenRecordingsArchive={() => navigateView('recordings')}
            onOpenGoogleMeetPreview={(v) => setGoogleMeetEmbedView(v)}
            onOpenPublicLiveWatch={() => navigateView('live')}
          />
        </Suspense>
        {quickJoinModalEl}
        <OfflineIndicator lang={lang} />
      </ErrorBoundary>
    );
  }

  const isNavyHeader = activeAppearance.headerStyle === 'navy';

  return (
    <ErrorBoundary>
      <div
        className="min-h-screen text-[#0F2D52] flex flex-col"
        style={{ backgroundColor: activeAppearance.surfaceColor }}
      >
      {/* Slim Dismissible Promotional Banner Controlled from Backend ERP (<= 38px) */}
      {activeAppearance.showPromoBar && activePromoBanner && !promoBannerDismissed && (
        <div
          className="text-white border-b border-white/10"
          style={{ backgroundColor: activeAppearance.primaryColor }}
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[36px] py-1 flex items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0 truncate">
              <Gift className="w-3.5 h-3.5 text-amber-300 shrink-0" aria-hidden="true" />
              <span className="font-semibold truncate">{activePromoBanner.title}</span>
              <span className="hidden sm:inline font-mono text-amber-300 shrink-0">
                Mã: {activePromoBanner.code} (-{activePromoBanner.discountPercent}%)
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setStoreInitCode(activePromoBanner.code);
                  setUnifiedStoreOpen(true);
                }}
                style={{ backgroundColor: activeAppearance.accentColor }}
                className="px-2.5 py-0.5 rounded hover:opacity-90 text-white text-[11px] font-bold whitespace-nowrap cursor-pointer"
              >
                Mở Cửa hàng TKS
              </button>
              <button
                type="button"
                onClick={() => setPromoBannerDismissed(true)}
                aria-label="Đóng thanh ưu đãi"
                className="text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* STRICT 3-ZONE TOP BAR CONTRACT */}
      <header
        className={`sticky top-0 z-30 backdrop-blur-sm border-b ${
          isNavyHeader
            ? 'text-white border-white/15'
            : 'bg-white/95 border-slate-200'
        }`}
        style={isNavyHeader ? { backgroundColor: activeAppearance.primaryColor } : undefined}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark + optional custom Admin Logo */}
          <a
            href="#top"
            className={`font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 inline-flex items-center gap-2.5 ${
              isNavyHeader ? 'text-white' : 'text-[#0F2D52]'
            }`}
          >
            {activeAppearance.logoDataUrl && (
              <img
                src={activeAppearance.logoDataUrl}
                alt={brandName}
                className="h-8 w-auto max-w-[110px] object-contain rounded"
              />
            )}
            <span>{brandName}</span>
          </a>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav
            aria-label={lang === 'vi' ? 'Điều hướng chính' : 'Primary navigation'}
            className={`hidden md:flex items-center gap-5 lg:gap-6 text-sm font-medium ${
              isNavyHeader ? 'text-slate-100' : 'text-[#1E4B85]'
            }`}
          >
            <button
              type="button"
              onClick={() => navigateView('learning')}
              className={`hover:text-[#C8102E] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isNavyHeader ? 'text-white' : 'text-[#0F2D52]'
              }`}
            >
              {lang === 'vi' ? 'Học tập' : 'Learning'}
            </button>
            <button
              type="button"
              onClick={() => launchZpdClassroom('tks-zpd-room-1', 'teacher')}
              className={`hover:text-[#C8102E] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isNavyHeader ? 'text-white' : 'text-[#0F2D52]'
              }`}
            >
              {lang === 'vi' ? 'Lớp học ZPD' : 'ZPD Class'}
            </button>
            <button
              type="button"
              onClick={() => navigateView('library')}
              className={`hover:text-[#C8102E] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isNavyHeader ? 'text-white' : 'text-[#0F2D52]'
              }`}
            >
              {lang === 'vi' ? 'Thư viện' : 'Library'}
            </button>
            <button
              type="button"
              onClick={() => navigateView('recordings')}
              className={`hover:text-[#C8102E] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isNavyHeader ? 'text-white' : 'text-[#0F2D52]'
              }`}
            >
              {lang === 'vi' ? 'Kho Video' : 'Videos'}
            </button>
            <button
              type="button"
              onClick={() => navigateView('schedule')}
              className={`hover:text-[#C8102E] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isNavyHeader ? 'text-white' : 'text-[#0F2D52]'
              }`}
            >
              {lang === 'vi' ? 'Lịch học' : 'Schedule'}
            </button>
          </nav>

          {/* Zone 3: Quick Search (Ctrl+K) + PWA Install + Quick-Join CTA + Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              aria-label={lang === 'vi' ? 'Tìm kiếm nhanh (Ctrl+K)' : 'Quick search (Ctrl+K)'}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] min-w-[40px] px-2.5 lg:px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[#0F2D52] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4 text-slate-600 shrink-0" aria-hidden="true" />
              <span className="hidden xl:inline">{lang === 'vi' ? 'Tìm nhanh' : 'Search'}</span>
              <kbd className="hidden lg:inline-block font-mono text-[10px] px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-500">
                Ctrl+K
              </kbd>
            </button>
            <PWAInstallButton lang={lang} />
            <button
              type="button"
              onClick={() => setQuickJoinOpen(true)}
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-3 sm:px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'vi' ? 'Vào lớp nhanh' : 'Quick Join'}</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('dang-ky')}
              className="hidden sm:inline-flex items-center justify-center min-h-[40px] px-4 py-2 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {ui.nav.cta}
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label={lang === 'vi' ? 'Mở menu' : 'Toggle menu'}
              className={`md:hidden w-11 h-11 rounded-lg border flex items-center justify-center cursor-pointer ${
                isNavyHeader
                  ? 'border-white/25 text-white hover:bg-white/10'
                  : 'border-slate-200 text-[#0F2D52]'
              }`}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Nav Drawer */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-t border-slate-200 px-4 py-4 space-y-2">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setCommandPaletteOpen(true);
              }}
              className="w-full min-h-[44px] flex items-center justify-between px-3 py-2.5 rounded-lg border border-slate-200 bg-slate-50 text-sm font-semibold text-[#0F2D52] hover:bg-slate-100 cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="w-4 h-4 text-slate-600" aria-hidden="true" />
                <span>{lang === 'vi' ? 'Tìm kiếm khóa học, tài liệu, video...' : 'Quick Search...'}</span>
              </span>
              <span className="font-mono text-[11px] text-slate-500">Ctrl+K</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigateView('learning');
              }}
              className="w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-sm font-bold text-[#0F2D52] bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              {lang === 'vi' ? 'Cổng Học Tập Cá Nhân & Phụ Huynh (#hoc-tap)' : 'Personal & Parent Learning Hub'}
            </button>
            {[
              { id: 'phuong-phap', label: ui.nav.method },
              { id: 'gia-su-ai', label: ui.nav.tutor },
              { id: 'chuong-trinh', label: ui.nav.programs },
              { id: 'bai-viet', label: ui.nav.articles },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-sm font-medium text-[#0F2D52] hover:bg-slate-100 cursor-pointer"
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setQuickJoinOpen(true);
              }}
              className="w-full min-h-[44px] text-left px-3 py-2.5 rounded-lg text-sm font-bold text-white bg-emerald-600 hover:bg-emerald-700 cursor-pointer"
            >
              {lang === 'vi' ? 'Vào lớp nhanh bằng Gmail (Không cần tìm lớp)' : 'One-Click Gmail Quick Join'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                setUnifiedStoreOpen(true);
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-bold text-white bg-[#0F2D52] hover:bg-[#163B6B] cursor-pointer"
            >
              {lang === 'vi'
                ? 'Cửa hàng TKS (Khóa học · Học liệu · Máy tính · Gói GV)'
                : 'TKS Store (Courses · Materials · Calculators · Teacher SaaS)'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigateView('library');
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0F2D52] hover:bg-slate-100 cursor-pointer"
            >
              {lang === 'vi' ? 'Thư viện Cá nhân & Thư viện Chung TKS' : 'Personal & Center Library'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigateView('recordings');
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0F2D52] hover:bg-slate-100 cursor-pointer"
            >
              {lang === 'vi' ? 'Kho Video Buổi Học & Tự động YouTube SEO' : 'Class Recordings Archive'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigateView('schedule');
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#C8102E] hover:bg-slate-100 cursor-pointer"
            >
              {lang === 'vi' ? 'Lịch học & Đăng nhập Gmail (Nhắc 10p)' : 'Class Schedule & Gmail Login'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                launchZpdClassroom('tks-zpd-room-1', 'teacher');
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0F2D52] hover:bg-slate-100 cursor-pointer"
            >
              {lang === 'vi' ? 'Lớp học Online Đa bảng ZPD (Vygotsky)' : 'ZPD Multi-Board Online Classroom'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                navigateView('handbook');
              }}
              className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0F2D52] hover:bg-slate-100 cursor-pointer"
            >
              {lang === 'vi' ? 'Cẩm nang Trực quan 3 Nấc ZPD (#handbook)' : 'Interactive 3-Level ZPD Handbook'}
            </button>
            {isVerifiedAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateView('operations');
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0F2D52] hover:bg-slate-100 cursor-pointer"
                >
                  {lang === 'vi' ? 'Cổng Vận Hành (5 Vai Trò)' : 'Operations Portal (5 Roles)'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    navigateView('backend');
                  }}
                  className="w-full text-left px-3 py-2.5 rounded-lg text-sm font-semibold text-[#0F2D52] bg-slate-50 border border-slate-200 hover:bg-slate-100 cursor-pointer"
                >
                  {lang === 'vi' ? 'Cổng Quản Trị Backend' : 'Backend Admin Portal'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => scrollToSection('dang-ky')}
              className="w-full min-h-[44px] mt-2 px-4 rounded-lg bg-[#C8102E] text-white text-sm font-semibold cursor-pointer"
            >
              {ui.nav.cta}
            </button>
          </div>
        )}
      </header>

      <main id="top" className="flex-1">
        {/* PARENT REFERRAL WELCOME BANNER (?ref=tks-...) */}
        {incomingRefCode && (
          <div className="bg-amber-50 border-b border-amber-200">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-amber-950">
                <Gift className="w-4 h-4 text-[#C8102E] shrink-0" />
                <span>
                  Chào mừng bạn qua lời mời từ gia đình TKS (mã <strong className="font-mono">{incomingRefCode}</strong>) — Bạn được tặng{' '}
                  <strong>1 suất Đánh giá năng lực Tư duy ZPD 1-1 miễn phí</strong>!
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setPrefilledNote(`Đăng ký nhận suất Đánh giá ZPD miễn phí qua mã giới thiệu: ${incomingRefCode}`);
                    scrollToSection('dang-ky');
                  }}
                  className="px-3 py-1 rounded bg-[#C8102E] hover:bg-[#A30D25] text-white font-bold whitespace-nowrap cursor-pointer"
                >
                  Nhận suất miễn phí ngay
                </button>
                <button
                  type="button"
                  onClick={() => setIncomingRefCode(null)}
                  className="px-2 py-1 rounded bg-white border border-amber-300 text-amber-900 font-semibold cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </div>
        )}

        {/* HERO SECTION — Asymmetric 2-Column Split (items-stretch) */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-16 lg:pb-20">
            {/* Quiet Editorial Notice & Workspace Controls Line (zero pills) */}
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pb-7 mb-8 lg:mb-12 border-b border-slate-200 text-xs text-slate-600">
              <p className="font-medium text-[#0F2D52]">
                {lang === 'vi' ? cms.announcementVi : cms.announcementEn}
              </p>

              {/* Workspace Utility Controls: Multilingual + Handbook + Backend CMS + Quick CMS + AI Auto-Pilot */}
              <div className="flex flex-wrap items-center gap-3.5 shrink-0">
                <div
                  className="inline-flex items-center gap-1.5"
                  role="group"
                  aria-label={ui.hero.langLabel}
                >
                  <Globe className="w-3.5 h-3.5 text-[#1E4B85]" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setLang('vi')}
                    className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                      lang === 'vi'
                        ? 'bg-[#0F2D52] text-white'
                        : 'text-[#1E4B85] hover:text-[#0F2D52]'
                    }`}
                  >
                    VI
                  </button>
                  <button
                    type="button"
                    onClick={() => setLang('en')}
                    className={`px-2 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
                      lang === 'en'
                        ? 'bg-[#0F2D52] text-white'
                        : 'text-[#1E4B85] hover:text-[#0F2D52]'
                    }`}
                  >
                    EN
                  </button>
                </div>

                <span aria-hidden="true" className="text-slate-300">
                  /
                </span>

                <button
                  type="button"
                  onClick={() => navigateView('handbook')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2D52] hover:text-[#C8102E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <BookMarked className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Cẩm nang ZPD' : 'ZPD Handbook'}</span>
                </button>

                {isVerifiedAdmin && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">
                      /
                    </span>

                    <button
                      type="button"
                      onClick={() => navigateView('backend')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F2D52] hover:text-[#C8102E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Lock className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                      <span>{lang === 'vi' ? 'Backend CMS' : 'Backend CMS'}</span>
                    </button>

                    <span aria-hidden="true" className="text-slate-300">
                      /
                    </span>

                    <button
                      type="button"
                      onClick={() => setCmsOpen(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1E4B85] hover:text-[#0F2D52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{ui.hero.cmsBtn}</span>
                    </button>

                    <span aria-hidden="true" className="text-slate-300">
                      /
                    </span>

                    <button
                      type="button"
                      onClick={() => setAutopilotOpen(true)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C8102E] hover:text-[#A30D25] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{ui.hero.autopilotBtn}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Hero Split Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
              {/* Left Narrative Column (6 cols) */}
              <div className="lg:col-span-6 flex flex-col justify-between py-1">
                <div>
                  <p className="text-xs font-semibold tracking-wide text-[#C8102E] mb-3">
                    {activeDomain} · {activeSlogan}
                  </p>
                  <h1 className="font-display text-3xl sm:text-5xl lg:text-[52px] font-bold tracking-tight text-[#0F2D52] leading-[1.12]">
                    {lang === 'vi' ? cms.heroHeadlineVi : cms.heroHeadlineEn}
                  </h1>
                  <p className="mt-4 text-sm sm:text-base font-semibold text-[#163B6B]">
                    {lang === 'vi'
                      ? `Triết lý ${brandShortName}: “${activePhilosophy}”`
                      : `${brandShortName} Philosophy: “${activePhilosophy}”`}
                  </p>
                  <p className="mt-4 text-base text-[#1E4B85]/90 leading-[1.7] max-w-[60ch]">
                    {lang === 'vi' ? cms.heroSubheadVi : cms.heroSubheadEn}
                  </p>
                </div>

                <div className="mt-9 pt-8 border-t border-slate-200 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setQuickJoinOpen(true)}
                    className="min-h-[48px] px-5 py-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Zap className="w-4 h-4" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'Vào lớp nhanh bằng Gmail' : 'Quick Join via Gmail'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => scrollToSection('dang-ky')}
                    className="min-h-[48px] px-5 py-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span>{ui.hero.primaryCta}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateView('library')}
                    className="min-h-[48px] px-5 py-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'Thư viện Cá nhân & Chung' : 'Digital Library'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigateView('schedule')}
                    className="min-h-[48px] px-4 py-3 rounded-lg border border-[#0F2D52]/25 hover:border-[#0F2D52] text-[#0F2D52] text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Calendar className="w-4 h-4" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'Lịch học (Nhắc 10p)' : 'Schedule'}</span>
                  </button>
                </div>
              </div>

              {/* Right Focal Editorial Visual (6 cols, stretched full height) */}
              <div className="lg:col-span-6 flex">
                <div className="relative w-full min-h-[300px] sm:min-h-[380px] lg:min-h-[440px] rounded-xl overflow-hidden border border-slate-200 bg-[#0F2D52]">
                  <ResilientImage
                    src={ASSET_IMAGES.hero}
                    alt={
                      lang === 'vi'
                        ? 'Bàn học Toán học Khai Sáng với vở vẽ hình học, compa đồng và ánh nắng tự nhiên'
                        : 'Toán Học Khai Sáng minimalist study desk with geometric compass constructions'
                    }
                    loading="eager"
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0F2D52]/90 via-[#0F2D52]/45 to-transparent p-6 pt-16 text-white">
                    <p className="text-sm sm:text-base font-semibold leading-snug">
                      {ui.hero.imageCaptionTitle}
                    </p>
                    <p className="text-xs text-slate-200 mt-1">{ui.hero.imageCaptionMeta}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* FULL-WIDTH 4-COLUMN VALUE PROPOSITION METRICS STRIP BELOW HERO SPLIT */}
          <div className="border-t border-slate-200 bg-[#F8FAFC]">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
                {VALUE_METRICS.map((m) => (
                  <div key={m.value} className="py-6 sm:px-6 first:pl-0 last:pr-0">
                    <p className="font-mono text-2xl sm:text-3xl font-semibold text-[#0F2D52] tabular-nums tracking-tight">
                      {m.value}
                    </p>
                    <p className="text-sm font-semibold text-[#0F2D52] mt-1.5">
                      {lang === 'vi' ? m.labelVi : m.labelEn}
                    </p>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {lang === 'vi' ? m.contextVi : m.contextEn}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: PEDAGOGICAL METHOD + ROTE VS ENLIGHTENED COMPARISON + FACULTY */}
        <section id="phuong-phap" className="py-16 lg:py-24 bg-[#F8FAFC]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16 lg:space-y-20">
            {/* Part A: 3 Pedagogical Pillars + Editorial Visuals */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              <div className="lg:col-span-6 space-y-8">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-3">{ui.method.kicker}</p>
                  <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0F2D52] leading-tight">
                    {ui.method.heading}
                  </h2>
                  <p className="mt-4 text-slate-600 text-base leading-relaxed">{ui.method.subhead}</p>
                </div>

                <div className="divide-y divide-slate-200 border-y border-slate-200">
                  {PILLARS.map((pillar) => (
                    <div key={pillar.number} className="py-5 flex items-start gap-4">
                      <span className="font-mono text-sm font-semibold text-[#C8102E] tabular-nums shrink-0 mt-0.5">
                        {pillar.number}.
                      </span>
                      <div>
                        <h3 className="text-base font-bold text-[#0F2D52]">
                          {lang === 'vi' ? pillar.titleVi : pillar.titleEn}
                        </h3>
                        <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                          {lang === 'vi' ? pillar.descVi : pillar.descEn}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-6">
                <figure className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                    <ResilientImage
                      src={ASSET_IMAGES.mentoring}
                      alt={ui.method.mentoringCaption}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="px-5 py-3.5 text-xs text-slate-600 flex items-center justify-between gap-2">
                    <span className="font-medium text-[#0F2D52]">{ui.method.mentoringCaption}</span>
                    <span className="font-mono text-slate-400">01 / 02</span>
                  </figcaption>
                </figure>

                <figure className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="aspect-[16/9] w-full overflow-hidden bg-[#0F2D52]">
                    <ResilientImage
                      src={ASSET_IMAGES.geometry}
                      alt={ui.method.geometryCaption}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <figcaption className="px-5 py-3.5 text-xs text-slate-600 flex items-center justify-between gap-2">
                    <span className="font-medium text-[#0F2D52]">{ui.method.geometryCaption}</span>
                    <span className="font-mono text-slate-400">02 / 02</span>
                  </figcaption>
                </figure>
              </div>
            </div>

            {/* Part B: Side-by-Side Comparison — Học vẹt vs Toán Học Khai Sáng */}
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    {lang === 'vi' ? 'Bảng đối chiếu phương pháp' : 'Pedagogy Comparison'}
                  </p>
                  <h3 className="text-xl font-bold text-[#0F2D52] mt-1">
                    {lang === 'vi'
                      ? 'Học vẹt công thức vs. Toán Học Khai Sáng'
                      : 'Rote Memorization vs. Toán Học Khai Sáng'}
                  </h3>
                </div>
                <p className="text-xs text-slate-500">
                  {lang === 'vi' ? 'Khác biệt rõ ràng ngay từ cách đọc đề' : 'Visible from the very first problem'}
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-[#F8FAFC] text-xs font-semibold text-[#0F2D52]">
                      <th className="py-3.5 px-6 w-[28%]">
                        {lang === 'vi' ? 'Tình huống thực tế' : 'Learning Scenario'}
                      </th>
                      <th className="py-3.5 px-6 w-[34%] text-slate-500">
                        {lang === 'vi' ? 'Cách học vẹt truyền thống' : 'Rote Template Drilling'}
                      </th>
                      <th className="py-3.5 px-6 w-[38%] text-[#C8102E]">
                        {lang === 'vi' ? 'Phương pháp Toán Học Khai Sáng' : 'Toán Học Khai Sáng Method'}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 text-sm">
                    {COMPARISON_ROWS.map((row, idx) => (
                      <tr key={idx}>
                        <td className="py-4 px-6 font-semibold text-[#0F2D52] align-top">
                          {lang === 'vi' ? row.dimensionVi : row.dimensionEn}
                        </td>
                        <td className="py-4 px-6 text-slate-500 align-top leading-relaxed">
                          {lang === 'vi' ? row.roteVi : row.roteEn}
                        </td>
                        <td className="py-4 px-6 text-[#0F2D52] font-medium align-top leading-relaxed bg-[#F8FAFC]/60">
                          {lang === 'vi' ? row.enlightenedVi : row.enlightenedEn}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Part B2: Vygotsky ZPD Multi-Board Classroom Spotlight */}
            <div className="bg-[#0F2D52] text-white rounded-xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="space-y-2.5 max-w-3xl">
                <p className="text-xs font-mono uppercase tracking-wide text-[#F87171]">
                  {lang === 'vi'
                    ? 'Ứng dụng Vùng Phát Triển Gần (ZPD — Lev Vygotsky) · Triết lý TKS'
                    : 'Vygotsky Zone of Proximal Development (ZPD) · TKS Philosophy'}
                </p>
                <h3 className="text-xl sm:text-2xl font-bold text-white leading-snug">
                  {lang === 'vi'
                    ? 'Lớp học Online Đa bảng ZPD: 1 Giáo viên dạy song song 4 cấp lớp & Cầu nối Tri thức Xuyên cấp'
                    : 'ZPD Multi-Board Online Classroom: 1 Versatile Teacher, 4 Parallel Grade Boards & Cross-Grade Bridges'}
                </h3>
                <p className="text-sm text-slate-200 leading-relaxed">
                  {lang === 'vi'
                    ? 'Tái hiện mô hình 4 bảng lớp học thực tế ngay trên nền tảng trực tuyến: giao bài tập phân tầng 3 vùng (Hiện tại · ZPD · Vượt ngưỡng), mở Giàn giáo 3 nấc, đồ thị tương tác Mafs, kiểm chứng đại số ComputeEngine và gom nhóm học sinh từ Lớp 5–11 vào chung 1 Bảng Liên Thông khi giải quyết điểm nghẽn tư duy.'
                    : 'Replicates 4 physical classroom boards online with 3-zone ZPD problem tiers, 3-step scaffolding, Mafs graphs, ComputeEngine algebraic verification, and instant cross-grade grouping.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigateView('zpd')}
                className="min-h-[48px] px-6 py-3 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-4 h-4" aria-hidden="true" />
                <span>
                  {lang === 'vi' ? 'Vào Phòng học Đa bảng ZPD' : 'Launch ZPD Classroom'}
                </span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Part C: Faculty & Mentor Profiles (CMS-Managed) */}
            <div>
              <div className="max-w-2xl mb-8">
                <p className="text-xs font-medium text-slate-500 mb-2">{ui.faculty.kicker}</p>
                <h3 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2D52]">
                  {ui.faculty.heading}
                </h3>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {activeFaculty.map((mentor) => (
                  <article
                    key={mentor.id}
                    className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between space-y-5"
                  >
                    <div>
                      <div className="flex items-center gap-3.5 pb-4 border-b border-slate-200">
                        <div className="w-11 h-11 rounded-lg bg-[#0F2D52] text-white font-mono text-sm font-semibold flex items-center justify-center shrink-0">
                          {mentor.initials ||
                            mentor.name
                              .split(/\s+/)
                              .filter(Boolean)
                              .slice(-2)
                              .map((part) => part[0])
                              .join('')
                              .toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-base font-bold text-[#0F2D52] truncate">{mentor.name}</h4>
                          <p className="text-xs text-slate-600 mt-0.5">
                            {lang === 'vi' ? mentor.roleVi : mentor.roleEn}
                          </p>
                        </div>
                      </div>
                      <p className="text-xs text-slate-500 mt-4 leading-relaxed">
                        {lang === 'vi' ? mentor.credentialsVi : mentor.credentialsEn}
                      </p>
                    </div>
                    <p className="text-sm text-[#0F2D52] leading-relaxed">
                      {lang === 'vi' ? mentor.philosophyVi : mentor.philosophyEn}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: INTERACTIVE 24/7 SMART MATH STUDIO (Photo AI Tutor + 3-Tier Hints + Simulator + 3-Q Test + 4-Wk Roadmap) */}
        {activeAppearance.showTutorSection && (
          <MathTutorWorkspace
            lang={lang}
            onApplyRecommendedPackage={handleApplyDiagnosticOrRoadmap}
          />
        )}

        {/* SECTION 4: PROGRAMS, TUITION, 2-WEEK GUARANTEE & WEEKLY ZALO PARENT REPORT PREVIEW */}
        <section id="chuong-trinh" className="py-16 lg:py-24 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-10">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-slate-500 mb-3">{ui.programs.kicker}</p>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0F2D52] leading-tight">
                  {ui.programs.heading}
                </h2>
                <p className="mt-4 text-slate-600 text-base leading-relaxed">{ui.programs.subhead}</p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto shrink-0">
                <button
                  type="button"
                  onClick={() => openCertificateModal(null, 'verify')}
                  className="min-h-[40px] px-4 rounded-lg border border-slate-300 hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5 text-[#C8102E]" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Tra cứu chứng chỉ' : 'Verify Credential'}</span>
                </button>
                {isVerifiedAdmin && (
                  <button
                    type="button"
                    onClick={() => setCmsOpen(true)}
                    className="min-h-[40px] px-4 rounded-lg border border-slate-300 hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{ui.hero.cmsBtn}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Active Term Promotion & 2-Week Refund Guarantee Strip */}
            {cms.promotion.active && (
              <div className="mb-10 p-5 sm:p-6 rounded-xl bg-[#F8FAFC] border border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <ShieldCheck className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-[#0F2D52]">
                      {lang === 'vi' ? cms.promotion.headlineVi : cms.promotion.headlineEn}
                    </p>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {lang === 'vi' ? cms.promotion.detailVi : cms.promotion.detailEn}
                    </p>
                  </div>
                </div>
                <p className="font-mono text-xs text-slate-500 whitespace-nowrap shrink-0 tabular-nums">
                  {lang === 'vi' ? 'Hiệu lực đến: ' : 'Valid until: '}
                  <span className="font-semibold text-[#0F2D52]">{cms.promotion.validUntil}</span>
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
              {cms.courses.map((course) => {
                const isSelected = selectedPackageId === course.id;
                const outcomes = lang === 'vi' ? course.outcomesVi : course.outcomesEn;
                return (
                  <article
                    key={course.id}
                    className={`flex flex-col justify-between rounded-xl border p-6 sm:p-8 transition-colors ${
                      course.featured
                        ? 'bg-[#0F2D52] text-white border-[#0F2D52]'
                        : 'bg-[#F8FAFC] text-[#0F2D52] border-slate-200'
                    }`}
                  >
                    <div>
                      <div
                        className={`flex flex-wrap items-center gap-2 text-xs font-mono ${
                          course.featured ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        <span className={course.featured ? 'text-[#FF6B81]' : 'text-[#C8102E]'}>
                          {course.index}.
                        </span>
                        <span>{course.gradeRange}</span>
                        <span aria-hidden="true">·</span>
                        <span>{course.classSize}</span>
                        {course.featured && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-white font-sans font-medium">
                              {ui.programs.recommendedLabel}
                            </span>
                          </>
                        )}
                      </div>

                      <h3
                        className={`mt-3 text-xl font-bold tracking-tight ${
                          course.featured ? 'text-white' : 'text-[#0F2D52]'
                        }`}
                      >
                        {lang === 'vi' ? course.titleVi : course.titleEn}
                      </h3>

                      <p
                        className={`mt-3 text-sm leading-relaxed ${
                          course.featured ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        {lang === 'vi' ? course.summaryVi : course.summaryEn}
                      </p>

                      <div
                        className={`mt-6 pt-5 border-t flex items-baseline gap-2 ${
                          course.featured ? 'border-white/15' : 'border-slate-200'
                        }`}
                      >
                        <span className="font-mono text-2xl font-semibold tabular-nums">
                          {course.tuitionVnd}
                        </span>
                        <span
                          className={`text-xs ${course.featured ? 'text-slate-300' : 'text-slate-500'}`}
                        >
                          {lang === 'vi' ? course.billingUnitVi : course.billingUnitEn}
                        </span>
                      </div>

                      <ul className="mt-5 space-y-2.5">
                        {outcomes.map((item, i) => (
                          <li key={i} className="flex items-start gap-2.5 text-sm">
                            <Check
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                course.featured ? 'text-[#FF6B81]' : 'text-[#C8102E]'
                              }`}
                              aria-hidden="true"
                            />
                            <span className={course.featured ? 'text-slate-200' : 'text-slate-700'}>
                              {item}
                            </span>
                          </li>
                        ))}
                      </ul>

                      {/* Course Completion Digital Badge / Certificate Strip */}
                      {course.certificate && (
                        <div
                          className={`mt-6 pt-4 border-t ${
                            course.featured ? 'border-white/15' : 'border-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-start gap-3 min-w-0">
                              <div
                                className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${
                                  course.featured
                                    ? 'bg-white/10 border-white/20 text-[#FF6B81]'
                                    : 'bg-white border-slate-200 text-[#C8102E]'
                                }`}
                                aria-hidden="true"
                              >
                                <Award className="w-4 h-4" strokeWidth={1.75} />
                              </div>
                              <div className="min-w-0">
                                <p
                                  className={`text-[11px] font-mono tabular-nums ${
                                    course.featured ? 'text-slate-300' : 'text-slate-500'
                                  }`}
                                >
                                  {lang === 'vi' ? 'Chứng chỉ số (Digital Badge)' : 'Verified Digital Badge'} ·{' '}
                                  {course.certificate.code}
                                </p>
                                <p
                                  className={`text-xs font-semibold mt-0.5 leading-snug ${
                                    course.featured ? 'text-white' : 'text-[#0F2D52]'
                                  }`}
                                >
                                  {lang === 'vi'
                                    ? course.certificate.titleVi
                                    : course.certificate.titleEn}
                                </p>
                                <p
                                  className={`text-[11px] mt-1 leading-relaxed ${
                                    course.featured ? 'text-slate-300' : 'text-slate-600'
                                  }`}
                                >
                                  {lang === 'vi'
                                    ? course.certificate.criteriaVi
                                    : course.certificate.criteriaEn}
                                </p>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => openCertificateModal(course, 'preview')}
                              className={`text-[11px] font-semibold underline underline-offset-4 whitespace-nowrap shrink-0 mt-1 cursor-pointer transition-colors ${
                                course.featured
                                  ? 'text-slate-200 hover:text-white'
                                  : 'text-[#0F2D52] hover:text-[#C8102E]'
                              }`}
                            >
                              {lang === 'vi' ? 'Xem mẫu' : 'Preview'}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="mt-8 pt-5 border-t border-current/10">
                      <button
                        type="button"
                        onClick={() => handleSelectCourse(course.id)}
                        className={`w-full min-h-[44px] px-5 rounded-lg text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer ${
                          course.featured
                            ? 'bg-[#C8102E] hover:bg-[#A30D25] text-white'
                            : isSelected
                            ? 'bg-[#0F2D52] text-white'
                            : 'bg-white border border-slate-300 hover:border-[#0F2D52] text-[#0F2D52]'
                        }`}
                      >
                        <span>{ui.programs.selectBtn}</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* INTERACTIVE TUITION & TRACK ESTIMATOR */}
            <TuitionEstimator
              lang={lang}
              courses={cms.courses}
              onApplyEstimate={handleApplyDiagnosticOrRoadmap}
              onPreviewCertificate={(course) => openCertificateModal(course, 'preview')}
            />

            {/* WEEKLY ZALO PARENT PROGRESS REPORT PREVIEW */}
            <div className="mt-12 rounded-xl border border-slate-200 bg-[#F8FAFC] p-6 sm:p-8">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-5 space-y-3">
                  <p className="text-xs font-medium text-slate-500">
                    {lang === 'vi'
                      ? 'Minh bạch tiến độ cho phụ huynh bận rộn'
                      : 'Weekly Transparency for Busy Parents'}
                  </p>
                  <h3 className="text-xl sm:text-2xl font-bold text-[#0F2D52]">
                    {lang === 'vi'
                      ? 'Bản xem trước Báo cáo tuần gửi tự động qua Zalo'
                      : 'Preview: Automated Weekly Parent Zalo Progress Digest'}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    {lang === 'vi'
                      ? 'Mỗi tối Chủ nhật, phụ huynh nhận đúng một bản tổng hợp gọn trong 1 màn hình điện thoại: con đã vững kỹ năng nào, còn vướng bước nào và bài tập nhẹ đã giao trên Gia sư AI 24/7.'
                      : 'Every Sunday evening, parents receive a single-screen mobile digest covering mastered habits, friction points, and next week’s 24/7 AI practice queue.'}
                  </p>
                </div>

                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 sm:p-6 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 pb-3.5 border-b border-slate-200">
                    <p className="text-xs font-bold text-[#0F2D52]">
                      {lang === 'vi'
                        ? ZALO_WEEKLY_REPORT_SAMPLE.studentLabelVi
                        : ZALO_WEEKLY_REPORT_SAMPLE.studentLabelEn}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {lang === 'vi'
                        ? ZALO_WEEKLY_REPORT_SAMPLE.weekLabelVi
                        : ZALO_WEEKLY_REPORT_SAMPLE.weekLabelEn}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-3">
                    {ZALO_WEEKLY_REPORT_SAMPLE.metrics.map((metric) => (
                      <div
                        key={metric.value}
                        className="p-3 bg-[#F8FAFC] border border-slate-200 rounded-lg"
                      >
                        <p className="text-[11px] text-slate-500">
                          {lang === 'vi' ? metric.labelVi : metric.labelEn}
                        </p>
                        <p className="font-mono text-base font-bold text-[#0F2D52] mt-1 tabular-nums">
                          {metric.value}
                        </p>
                        <p className="font-mono text-[11px] text-[#C8102E] mt-0.5">{metric.delta}</p>
                      </div>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 text-xs leading-relaxed">
                    <div>
                      <p className="font-semibold text-[#0F2D52] mb-1">
                        {lang === 'vi' ? 'Điểm sáng tuần này' : 'Weekly Breakthrough'}
                      </p>
                      <p className="text-slate-600">
                        {lang === 'vi'
                          ? ZALO_WEEKLY_REPORT_SAMPLE.strengthVi
                          : ZALO_WEEKLY_REPORT_SAMPLE.strengthEn}
                      </p>
                    </div>
                    <div>
                      <p className="font-semibold text-[#0F2D52] mb-1">
                        {lang === 'vi' ? 'Trọng tâm rèn tuần tới' : 'Next Week Focus'}
                      </p>
                      <p className="text-slate-600">
                        {lang === 'vi'
                          ? ZALO_WEEKLY_REPORT_SAMPLE.focusNextVi
                          : ZALO_WEEKLY_REPORT_SAMPLE.focusNextEn}
                      </p>
                    </div>
                  </div>

                  {/* PDF Export & Print-Ready Archive Bar */}
                  <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <p className="text-[11px] text-slate-500">
                      {pdfExportState === 'error'
                        ? lang === 'vi'
                          ? 'Không thể tạo tệp PDF lúc này. Vui lòng thử lại.'
                          : 'Unable to generate PDF right now. Please try again.'
                        : lang === 'vi'
                        ? 'Bản A4 chuẩn in ấn · Đầy đủ chỉ số, nhận xét & lịch sử kỹ năng'
                        : 'Print-ready A4 PDF · Includes metrics, notes & competency history'}
                    </p>

                    <button
                      type="button"
                      onClick={handleDownloadWeeklyPdf}
                      disabled={pdfExportState === 'generating'}
                      className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-60 text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      {pdfExportState === 'done' ? (
                        <Check className="w-3.5 h-3.5 text-[#FF6B81]" aria-hidden="true" />
                      ) : (
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {pdfExportState === 'generating'
                          ? lang === 'vi'
                            ? 'Đang tạo tệp PDF...'
                            : 'Generating PDF...'
                          : pdfExportState === 'done'
                          ? lang === 'vi'
                            ? 'Đã tải báo cáo PDF'
                            : 'PDF Report Downloaded'
                          : lang === 'vi'
                          ? 'Tải báo cáo PDF (Lưu / In)'
                          : 'Download PDF Summary'}
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 5: KẾT QUẢ HỌC TẬP THỰC TẾ — INTERACTIVE OUTCOME STORIES GRID */}
        {activeAppearance.showOutcomesSection && (
        <section
          id="ket-qua-hoc-tap"
          aria-labelledby="outcomes-heading"
          className="py-16 lg:py-24 bg-[#F8FAFC]"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-8">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-slate-500 mb-3">{ui.proof.kicker}</p>
                <h2
                  id="outcomes-heading"
                  className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0F2D52] leading-tight"
                >
                  {ui.proof.heading}
                </h2>
                <p className="mt-4 text-slate-600 text-base leading-relaxed">{ui.proof.subhead}</p>
              </div>

            </div>

            {/* Grade-Level Interactive Filter Controls */}
            <div
              className="mb-6 flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-200"
              role="group"
              aria-label={lang === 'vi' ? 'Lọc kết quả theo cấp học' : 'Filter outcomes by grade level'}
            >
              <div className="flex flex-wrap items-center gap-2">
                {(
                  [
                    {
                      id: 'all',
                      labelVi: `Tất cả (${OUTCOME_STORIES.length})`,
                      labelEn: `All Levels (${OUTCOME_STORIES.length})`,
                    },
                    { id: 'primary', labelVi: 'Tiểu học (Lớp 4–5)', labelEn: 'Primary (4–5)' },
                    { id: 'secondary', labelVi: 'THCS (Lớp 6–9)', labelEn: 'Secondary (6–9)' },
                    { id: 'highschool', labelVi: 'THPT (Lớp 10–12)', labelEn: 'High School (10–12)' },
                  ] as Array<{ id: 'all' | OutcomeLevel; labelVi: string; labelEn: string }>
                ).map((tab) => {
                  const active = outcomeLevelFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSelectOutcomeFilter(tab.id)}
                      aria-pressed={active}
                      className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#0F2D52] text-white'
                          : 'bg-white border border-slate-300 text-[#0F2D52] hover:border-[#0F2D52]'
                      }`}
                    >
                      {lang === 'vi' ? tab.labelVi : tab.labelEn}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <p className="font-mono text-xs text-slate-500 tabular-nums">
                  {lang === 'vi'
                    ? `Hiển thị ${filteredOutcomes.length} / ${OUTCOME_STORIES.length} hồ sơ tiêu biểu`
                    : `Showing ${filteredOutcomes.length} of ${OUTCOME_STORIES.length} stories`}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    setPublicSharePayload({
                      kind: 'center_activity',
                      title: `${activeStory.student} (${activeStory.grade}) — ${
                        lang === 'vi' ? activeStory.metricVi : activeStory.metricEn
                      }`,
                      subtitle: lang === 'vi' ? activeStory.quoteVi : activeStory.quoteEn,
                      highlightStat: `${activeStory.grade} · ${
                        lang === 'vi' ? activeStory.durationVi : activeStory.durationEn
                      } tại Toán Học Khai Sáng`,
                      studentOrAuthorName: activeStory.student,
                      gradeLabel: `${activeStory.grade} · Thành quả Toán Học Khai Sáng`,
                    })
                  }
                  className="h-8 px-3 rounded-lg bg-[#0F2D52] hover:bg-[#173d6b] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5 text-amber-300" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Chia sẻ Thành tích / Hoạt động TKS' : 'Share Highlight'}</span>
                </button>
              </div>
            </div>

            {/* Interactive Student Story Card Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredOutcomes.map((story) => {
                const isActive = story.id === activeStory.id;
                return (
                  <article
                    key={story.id}
                    onClick={() => setActiveStoryId(story.id)}
                    className={`flex flex-col justify-between rounded-xl border p-6 transition-colors duration-200 cursor-pointer ${
                      isActive
                        ? 'bg-white border-[#0F2D52] ring-1 ring-[#0F2D52]/15'
                        : 'bg-white border-slate-200 hover:border-slate-400'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-500 tabular-nums">
                        <span className="font-semibold text-[#C8102E]">{story.index}.</span>
                        <span>{story.grade}</span>
                        <span aria-hidden="true">·</span>
                        <span>{lang === 'vi' ? story.durationVi : story.durationEn}</span>
                      </div>

                      <p className="mt-3 font-mono text-base font-bold text-[#C8102E] tabular-nums leading-snug">
                        {lang === 'vi' ? story.metricVi : story.metricEn}
                      </p>

                      <div className="mt-4 pt-4 border-t border-slate-200 flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-[#0F2D52] text-white font-mono text-xs font-semibold flex items-center justify-center shrink-0">
                          {story.initials}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#0F2D52] truncate">
                            {story.student}
                          </h3>
                          <p className="text-xs text-slate-500 truncate">
                            {lang === 'vi' ? story.contextVi : story.contextEn}
                          </p>
                        </div>
                      </div>

                      <p className="mt-4 text-sm text-slate-700 leading-relaxed">
                        “{lang === 'vi' ? story.quoteVi : story.quoteEn}”
                      </p>

                      <div className="mt-5 pt-4 border-t border-slate-200 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-slate-500 shrink-0">
                            {lang === 'vi' ? 'Trước đó' : 'Before'}
                          </span>
                          <span className="text-right text-slate-600">
                            {lang === 'vi' ? story.beforeVi : story.beforeEn}
                          </span>
                        </div>
                        <div className="flex items-start justify-between gap-3">
                          <span className="font-semibold text-[#0F2D52] shrink-0">
                            {lang === 'vi' ? 'Kết quả' : 'Outcome'}
                          </span>
                          <span className="text-right font-semibold text-[#0F2D52]">
                            {lang === 'vi' ? story.afterVi : story.afterEn}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveStoryId(story.id);
                        }}
                        aria-pressed={isActive}
                        className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? 'bg-[#0F2D52] text-white'
                            : 'border border-slate-300 text-[#0F2D52] hover:border-[#0F2D52]'
                        }`}
                      >
                        {isActive && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        <span>
                          {isActive
                            ? lang === 'vi'
                              ? 'Đang xem hành trình'
                              : 'Viewing journey'
                            : lang === 'vi'
                            ? 'Xem hành trình chi tiết'
                            : 'Inspect journey'}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleSelectCourse(story.trackId);
                        }}
                        className="text-xs font-semibold text-[#C8102E] hover:text-[#A30D25] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        {lang === 'vi' ? 'Chọn lộ trình' : 'Select track'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Interactive Case-Study Breakdown Panel Linked to Selected Grid Card */}
            {activeStory && (
              <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                <div className="lg:col-span-5 flex">
                  <figure className="w-full bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
                    <div className="flex-1 min-h-[240px] overflow-hidden bg-slate-100">
                      <ResilientImage
                        src={ASSET_IMAGES.studentFocus}
                        alt={ui.proof.photoCaption}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <figcaption className="p-5 text-xs text-slate-600 border-t border-slate-200 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-semibold text-[#0F2D52]">{ui.proof.photoCaption}</p>
                        <p className="mt-1 text-slate-500">
                          {lang === 'vi' ? activeStory.trackTitleVi : activeStory.trackTitleEn}
                        </p>
                      </div>
                      <span className="font-mono text-[11px] font-semibold text-[#0F2D52] whitespace-nowrap shrink-0 tabular-nums">
                        {activeStory.certificateCode}
                      </span>
                    </figcaption>
                  </figure>
                </div>

                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 sm:p-8 flex flex-col justify-between">
                  <div>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-slate-200">
                      <div>
                        <p className="font-mono text-xs text-slate-500 tabular-nums">
                          {lang === 'vi' ? 'Phân tích hồ sơ' : 'Case Study Breakdown'} · 0
                          {activeStoryIndex + 1} / 0{filteredOutcomes.length}
                        </p>
                        <h3 className="text-lg sm:text-xl font-bold text-[#0F2D52] mt-1">
                          {activeStory.student} ·{' '}
                          <span className="font-normal text-slate-600">
                            {lang === 'vi' ? activeStory.contextVi : activeStory.contextEn}
                          </span>
                        </h3>
                      </div>

                      {filteredOutcomes.length > 1 && (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              const prev =
                                (activeStoryIndex - 1 + filteredOutcomes.length) %
                                filteredOutcomes.length;
                              setActiveStoryId(filteredOutcomes[prev].id);
                            }}
                            className="min-h-[36px] px-3 rounded-lg border border-slate-200 hover:border-[#0F2D52] text-xs font-medium text-[#0F2D52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {lang === 'vi' ? 'Trước' : 'Prev'}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const next = (activeStoryIndex + 1) % filteredOutcomes.length;
                              setActiveStoryId(filteredOutcomes[next].id);
                            }}
                            className="min-h-[36px] px-3 rounded-lg border border-slate-200 hover:border-[#0F2D52] text-xs font-medium text-[#0F2D52] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                          >
                            {lang === 'vi' ? 'Tiếp theo' : 'Next'}
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 py-5 border-b border-slate-200">
                      <div className="pb-4 sm:pb-0 sm:pr-5">
                        <p className="text-xs text-slate-500">
                          {lang === 'vi' ? 'Điểm xuất phát' : 'Starting Baseline'}
                        </p>
                        <p className="text-sm font-semibold text-[#0F2D52] mt-1 leading-snug">
                          {lang === 'vi' ? activeStory.beforeVi : activeStory.beforeEn}
                        </p>
                      </div>
                      <div className="py-4 sm:py-0 sm:px-5">
                        <p className="text-xs text-slate-500">
                          {lang === 'vi' ? 'Kết quả đạt được' : 'Verified Result'}
                        </p>
                        <p className="text-sm font-semibold text-[#C8102E] mt-1 leading-snug">
                          {lang === 'vi' ? activeStory.afterVi : activeStory.afterEn}
                        </p>
                      </div>
                      <div className="pt-4 sm:pt-0 sm:pl-5">
                        <p className="text-xs text-slate-500">
                          {lang === 'vi' ? 'Tần suất Gia sư AI 24/7' : '24/7 AI Tutor Cadence'}
                        </p>
                        <p className="font-mono text-sm font-semibold text-[#0F2D52] mt-1 tabular-nums">
                          {lang === 'vi' ? activeStory.aiSessionsVi : activeStory.aiSessionsEn}
                        </p>
                      </div>
                    </div>

                    <div className="py-5 space-y-2">
                      <p className="text-xs font-semibold text-[#0F2D52]">
                        {lang === 'vi'
                          ? 'Phương pháp Socratic & lộ trình đã áp dụng'
                          : 'Applied Socratic Routine & Track'}
                      </p>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        {lang === 'vi' ? activeStory.methodAppliedVi : activeStory.methodAppliedEn}
                      </p>
                    </div>
                  </div>

                  <div className="pt-5 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="text-xs text-slate-600">
                      <span className="text-slate-500">
                        {lang === 'vi' ? 'Chương trình tương ứng: ' : 'Matched track: '}
                      </span>
                      <span className="font-semibold text-[#0F2D52]">
                        {lang === 'vi' ? activeStory.trackTitleVi : activeStory.trackTitleEn}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        handleApplyDiagnosticOrRoadmap(
                          activeStory.trackId,
                          activeStory.grade,
                          lang === 'vi'
                            ? `Quan tâm lộ trình tương tự hồ sơ ${activeStory.student} (${activeStory.metricVi}).`
                            : `Interested in a similar learning track to ${activeStory.student} (${activeStory.metricEn}).`
                        )
                      }
                      className="min-h-[44px] px-5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>
                        {lang === 'vi'
                          ? 'Đăng ký lộ trình tương tự'
                          : 'Book a Similar Track'}
                      </span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
        )}

        {/* SECTION 6: EDITORIAL ARTICLES LIBRARY (LIVE CMS + AI AUTO-PILOT) */}
        {activeAppearance.showArticlesSection && (
        <section id="bai-viet" className="py-16 lg:py-24 bg-white border-t border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6 mb-10">
              <div className="max-w-2xl">
                <p className="text-xs font-medium text-slate-500 mb-3">{ui.articles.kicker}</p>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold tracking-tight text-[#0F2D52] leading-tight">
                  {ui.articles.heading}
                </h2>
              </div>

              {isVerifiedAdmin && (
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setCmsOpen(true)}
                    className="min-h-[40px] px-4 rounded-lg border border-slate-300 hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{ui.hero.cmsBtn}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAutopilotOpen(true)}
                    className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Cpu className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{ui.articles.aiWriteCta}</span>
                  </button>
                </div>
              )}
            </div>

            {/* Article Search & Topic Filter Toolbar */}
            <div className="mb-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-200">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setArticleCategoryFilter('all')}
                  aria-pressed={articleCategoryFilter === 'all'}
                  className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    articleCategoryFilter === 'all'
                      ? 'bg-[#0F2D52] text-white'
                      : 'bg-[#F8FAFC] border border-slate-200 text-[#0F2D52] hover:border-[#0F2D52]'
                  }`}
                >
                  {lang === 'vi'
                    ? `Tất cả chủ đề (${cms.articles.length})`
                    : `All Topics (${cms.articles.length})`}
                </button>
                {articleCategories.map((cat) => {
                  const active = articleCategoryFilter === cat.key;
                  return (
                    <button
                      key={cat.key}
                      type="button"
                      onClick={() => setArticleCategoryFilter(cat.key)}
                      aria-pressed={active}
                      className={`min-h-[40px] px-3.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-[#0F2D52] text-white'
                          : 'bg-[#F8FAFC] border border-slate-200 text-[#0F2D52] hover:border-[#0F2D52]'
                      }`}
                    >
                      {lang === 'vi' ? cat.labelVi : cat.labelEn}
                    </button>
                  );
                })}
              </div>

              <div className="relative w-full lg:w-72 shrink-0">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <label htmlFor="article-search-input" className="sr-only">
                  {lang === 'vi' ? 'Tìm kiếm bài viết' : 'Search articles'}
                </label>
                <input
                  id="article-search-input"
                  type="search"
                  value={articleSearch}
                  onChange={(e) => setArticleSearch(e.target.value)}
                  placeholder={
                    lang === 'vi'
                      ? 'Tìm theo phương pháp, hình học, sơ đồ...'
                      : 'Search geometry, bar models, Socratic...'
                  }
                  className="w-full min-h-[40px] pl-10 pr-4 rounded-lg bg-[#F8FAFC] border border-slate-300 text-xs text-[#0F2D52] focus:outline-none focus:border-[#0F2D52] focus:bg-white"
                />
              </div>
            </div>

            {filteredArticles.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-10 text-center space-y-3">
                <p className="text-sm font-semibold text-[#0F2D52]">
                  {lang === 'vi'
                    ? 'Không tìm thấy bài viết khớp với từ khóa hiện tại.'
                    : 'No articles matched your current search criteria.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setArticleSearch('');
                    setArticleCategoryFilter('all');
                  }}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] text-white text-xs font-semibold cursor-pointer"
                >
                  {lang === 'vi' ? 'Đặt lại bộ lọc bài viết' : 'Reset article filters'}
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {filteredArticles.slice(0, 6).map((article) => (
                  <article
                    key={article.id}
                    className="flex flex-col justify-between bg-[#F8FAFC] border border-slate-200 rounded-xl p-6 hover:border-slate-400 transition-colors"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span>{lang === 'vi' ? article.categoryVi : article.categoryEn}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {article.readMinutes} {lang === 'vi' ? 'phút đọc' : 'min read'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{article.publishedDate}</span>
                      </div>

                      <h3 className="mt-3 text-lg font-bold text-[#0F2D52] leading-snug">
                        {lang === 'vi' ? article.titleVi : article.titleEn}
                      </h3>

                      <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                        {lang === 'vi' ? article.excerptVi : article.excerptEn}
                      </p>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => setReadingArticle(article)}
                        className="text-xs font-semibold text-[#C8102E] hover:text-[#A30D25] inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <span>{ui.articles.readMore}</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
        )}

        {/* SECTION 7: INTERACTIVE BOOKING / INQUIRY WIDGET */}
        <BookingWidget
          lang={lang}
          courses={cms.courses}
          selectedPackageId={selectedPackageId}
          prefilledGrade={prefilledGrade}
          prefilledNote={prefilledNote}
          onSelectPackage={setSelectedPackageId}
          onBookingSuccess={handleBookingMirrorToOps}
        />

        {/* SECTION 8: FAQ ACCORDION */}
        {activeAppearance.showFaqSection && (
        <section
          id="hoi-dap"
          className="py-16 lg:py-24 bg-white border-t border-slate-200"
          aria-labelledby="faq-heading"
        >
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-8 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500 mb-3">{ui.faq.kicker}</p>
                <h2
                  id="faq-heading"
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F2D52]"
                >
                  {ui.faq.heading}
                </h2>
              </div>

              <p className="font-mono text-xs text-slate-500 tabular-nums shrink-0">
                {lang === 'vi'
                  ? `${filteredFaqs.length} / ${cms.faqs.length} câu hỏi`
                  : `${filteredFaqs.length} of ${cms.faqs.length} questions`}
              </p>
            </div>

            {/* FAQ Keyword Search Input */}
            <div className="mb-6">
              <label htmlFor="faq-search-input" className="sr-only">
                {lang === 'vi' ? 'Tìm kiếm câu hỏi thường gặp' : 'Search frequently asked questions'}
              </label>
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  id="faq-search-input"
                  type="text"
                  value={faqSearch}
                  onChange={(e) => setFaqSearch(e.target.value)}
                  placeholder={
                    lang === 'vi'
                      ? 'Tìm kiếm theo từ khóa: Gia sư AI, mất gốc, Zalo, hoàn học phí...'
                      : 'Filter questions by keyword: AI Tutor, gaps, Zalo, refund...'
                  }
                  className="w-full min-h-[44px] pl-11 pr-11 rounded-lg bg-[#F8FAFC] border border-slate-300 text-sm text-[#0F2D52] placeholder:text-slate-400 focus:outline-none focus:border-[#0F2D52] focus:bg-white transition-colors"
                />
                {faqSearch.trim().length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFaqSearch('')}
                    aria-label={lang === 'vi' ? 'Xóa từ khóa tìm kiếm' : 'Clear search'}
                    className="w-8 h-8 rounded-md hover:bg-slate-200/70 text-slate-500 hover:text-[#0F2D52] flex items-center justify-center absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer transition-colors"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {filteredFaqs.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-8 text-center space-y-3">
                <p className="text-sm font-semibold text-[#0F2D52]">
                  {lang === 'vi'
                    ? `Không tìm thấy câu hỏi nào khớp với “${faqSearch.trim()}”.`
                    : `No FAQ entries matched “${faqSearch.trim()}”.`}
                </p>
                <p className="text-xs text-slate-600">
                  {lang === 'vi'
                    ? 'Hãy thử từ khóa ngắn hơn hoặc đặt câu hỏi trực tiếp qua cửa sổ Hỗ trợ trực tuyến.'
                    : 'Try a shorter keyword or message an advisor in Live Support.'}
                </p>
                <button
                  type="button"
                  onClick={() => setFaqSearch('')}
                  className="min-h-[40px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold cursor-pointer transition-colors"
                >
                  {lang === 'vi' ? 'Hiển thị tất cả câu hỏi' : 'Show all questions'}
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border-y border-slate-200">
                {filteredFaqs.map((faq) => {
                  const isSearching = faqSearch.trim().length > 0;
                  const isOpen = isSearching || openFaqId === faq.id;
                  return (
                    <div key={faq.id}>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        onClick={() => {
                          if (isSearching) {
                            setFaqSearch('');
                            setOpenFaqId(faq.id);
                          } else {
                            setOpenFaqId(openFaqId === faq.id ? null : faq.id);
                          }
                        }}
                        className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                      >
                        <span className="text-base font-semibold text-[#0F2D52]">
                          {lang === 'vi' ? faq.questionVi : faq.questionEn}
                        </span>
                        <ChevronDown
                          className={`w-5 h-5 text-slate-500 shrink-0 transition-transform duration-200 ${
                            isOpen ? 'rotate-180 text-[#C8102E]' : ''
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                      {isOpen && (
                        <div className="pb-5 pr-8 text-sm text-slate-600 leading-relaxed">
                          {lang === 'vi' ? faq.answerVi : faq.answerEn}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
        )}
      </main>

      {/* QUIET EDITORIAL FOOTER */}
      <footer
        className="text-slate-200 border-t border-white/10 pb-20 sm:pb-14"
        style={{ backgroundColor: activeAppearance.primaryColor }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-white/10">
            <div className="md:col-span-5 space-y-3">
              <div>
                <p className="font-display text-lg font-bold text-white">
                  {brandName} ({brandShortName})
                </p>
                <p className="text-xs font-semibold tracking-wide text-[#F87171] mt-1">
                  {activeSlogan}
                </p>
                <p className="text-xs font-medium text-slate-200 mt-1">
                  {lang === 'vi' ? `Triết lý ${brandShortName}: ` : `${brandShortName} Philosophy: `}
                  “{activePhilosophy}”
                </p>
              </div>
              <p className="text-sm text-slate-300 leading-relaxed max-w-md">
                {(lang === 'vi' ? activeAppearance.footerNoteVi : activeAppearance.footerNoteEn) ||
                  ui.footer.mission}
              </p>
              <div className="space-y-1 text-xs text-slate-300 pt-1">
                <p>
                  {lang === 'vi' ? 'Hotline:' : 'Hotline:'}{' '}
                  <span className="font-mono text-white font-semibold">{activeContact.hotline}</span>{' '}
                  · Email:{' '}
                  <span className="font-mono text-white">{activeContact.email}</span>
                </p>
                <p>{lang === 'vi' ? activeContact.addressVi : activeContact.addressEn}</p>
                <p className="text-slate-400">{activeContact.workingHoursVi}</p>
              </div>
              <p className="text-xs text-slate-300">
                {ui.footer.subdomainLabel}{' '}
                <a
                  href={activeOrigin}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-white hover:underline underline-offset-2"
                >
                  {activeDomain}
                </a>
              </p>
            </div>

            <div className="md:col-span-4 space-y-2.5 text-sm">
              <p className="text-xs font-semibold text-white">
                {lang === 'vi' ? 'Danh mục nhanh' : 'Navigation'}
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <a href="#phuong-phap" className="hover:text-white transition-colors">
                  {ui.nav.method}
                </a>
                <a href="#gia-su-ai" className="hover:text-white transition-colors">
                  {ui.nav.tutor}
                </a>
                <a href="#chuong-trinh" className="hover:text-white transition-colors">
                  {ui.nav.programs}
                </a>
                <a href="#ket-qua-hoc-tap" className="hover:text-white transition-colors">
                  {lang === 'vi' ? 'Kết quả học tập' : 'Outcomes'}
                </a>
                <a href="#bai-viet" className="hover:text-white transition-colors">
                  {ui.nav.articles}
                </a>
                <a href="#dang-ky" className="hover:text-white transition-colors">
                  {ui.nav.booking}
                </a>
                <button
                  type="button"
                  onClick={() => navigateView('zpd')}
                  className="text-left text-white font-semibold hover:text-[#FF6B81] transition-colors cursor-pointer"
                >
                  {lang === 'vi' ? 'Phòng học Đa bảng ZPD' : 'ZPD Multi-Board Class'}
                </button>
                {isVerifiedAdmin && (
                  <button
                    type="button"
                    onClick={() => navigateView('operations')}
                    className="text-left text-white font-semibold hover:text-[#FF6B81] transition-colors cursor-pointer"
                  >
                    {lang === 'vi' ? 'Cổng Vận Hành 5 Vai Trò' : '5-Role Operations Portal'}
                  </button>
                )}
              </div>
            </div>

            <div className="md:col-span-3 space-y-3">
              <p className="text-xs font-semibold text-white">
                {lang === 'vi' ? 'Ngôn ngữ & Quản trị' : 'Language & Admin'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLang(lang === 'vi' ? 'en' : 'vi')}
                  className="px-3 py-1.5 rounded-md border border-white/20 hover:border-white/50 text-xs font-medium text-white transition-colors cursor-pointer"
                >
                  {lang === 'vi' ? 'English' : 'Tiếng Việt'}
                </button>
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    navigateView('backend');
                  }}
                  className="px-3 py-1.5 rounded-md bg-white text-[#0F2D52] hover:bg-slate-100 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center gap-1.5"
                >
                  <Lock className="w-3 h-3 text-[#C8102E]" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Quản trị (/admin)' : 'Admin (/admin)'}</span>
                </a>
                {isVerifiedAdmin && (
                  <>
                    <button
                      type="button"
                      onClick={() => setCmsOpen(true)}
                      className="px-3 py-1.5 rounded-md border border-white/20 hover:border-white/50 text-xs font-medium text-slate-200 hover:text-white transition-colors cursor-pointer"
                    >
                      {ui.footer.cmsLink}
                    </button>
                    <button
                      type="button"
                      onClick={() => setAutopilotOpen(true)}
                      style={{ backgroundColor: activeAppearance.accentColor }}
                      className="px-3 py-1.5 rounded-md hover:opacity-90 text-xs font-medium text-white transition-colors cursor-pointer"
                    >
                      {ui.footer.autopilotLink}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-300">
            <p>
              © {new Date().getFullYear()} {brandName} ({brandShortName}) · {activeDomain}
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <p>{ui.footer.privacy}</p>
              <button
                type="button"
                onClick={() => navigateView('backend')}
                className="text-slate-400 hover:text-white transition-colors cursor-pointer inline-flex items-center gap-1"
              >
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>{lang === 'vi' ? 'Quản trị' : 'Admin'}</span>
              </button>
            </div>
          </div>
        </div>
      </footer>

      {/* ARTICLE READER MODAL */}
      {readingArticle && (
        <div
          className="fixed inset-0 z-50 bg-[#0F2D52]/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="article-reader-title"
        >
          <div className="w-full max-w-2xl max-h-[85vh] bg-white rounded-xl border border-slate-200 flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 font-mono">
                  {lang === 'vi' ? readingArticle.categoryVi : readingArticle.categoryEn} ·{' '}
                  {readingArticle.readMinutes} {lang === 'vi' ? 'phút đọc' : 'min read'} ·{' '}
                  {readingArticle.publishedDate}
                </p>
                <h2
                  id="article-reader-title"
                  className="text-lg sm:text-xl font-bold text-[#0F2D52] mt-1 leading-snug"
                >
                  {lang === 'vi' ? readingArticle.titleVi : readingArticle.titleEn}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setReadingArticle(null)}
                aria-label="Close article"
                className="w-9 h-9 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-[#0F2D52] shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-4 text-sm text-slate-700 leading-[1.8]">
              {(lang === 'vi' ? readingArticle.bodyVi : readingArticle.bodyEn).map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-[#F8FAFC] flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                {lang === 'vi' ? 'Toán Học Khai Sáng · Học thuật & Sư phạm' : 'Toán Học Khai Sáng Editorial'}
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setPublicSharePayload({
                      kind: 'center_activity',
                      title: lang === 'vi' ? readingArticle.titleVi : readingArticle.titleEn,
                      subtitle: lang === 'vi' ? readingArticle.excerptVi : readingArticle.excerptEn,
                      highlightStat: 'Chuyên mục Học thuật & Sư phạm · Toán Học Khai Sáng',
                      gradeLabel: 'Tạp chí Giáo dục TKS',
                    })
                  }
                  className="min-h-[40px] px-3.5 rounded-lg bg-[#0F2D52] hover:bg-[#173d6b] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Chia sẻ bài viết (MXH)' : 'Share Article'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReadingArticle(null);
                    scrollToSection('dang-ky');
                  }}
                  className="min-h-[40px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold cursor-pointer"
                >
                  {lang === 'vi' ? 'Đặt lịch đánh giá năng lực 1-1' : 'Book 1-on-1 Diagnostic'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DIGITAL CERTIFICATE PREVIEW, DOWNLOAD & VERIFICATION MODAL */}
      <CertificateVerificationModal
        open={certificateModalOpen}
        initialTab={certificateModalTab}
        course={previewCertificateCourse}
        courses={cms.courses}
        lang={lang}
        onClose={() => setCertificateModalOpen(false)}
        onSelectCourse={handleSelectCourse}
      />

      {/* LIVE CMS & AI AUTO-PILOT DRAWERS (Verified Admin Only) */}
      {isVerifiedAdmin && (
        <>
          <CmsDrawer
            open={cmsOpen}
            lang={lang}
            cms={cms}
            onClose={() => setCmsOpen(false)}
            onUpdated={(next) => setCms(next)}
            onOpenAutopilot={() => setAutopilotOpen(true)}
          />
          <AiAutopilotDrawer
            open={autopilotOpen}
            lang={lang}
            cms={cms}
            onClose={() => setAutopilotOpen(false)}
            onCmsUpdated={(next) => setCms(next)}
          />
        </>
      )}

      {/* SUPPORT DOCK (Studio Companion hidden unless verified Admin) */}
      <StudioCompanionDock
        lang={lang}
        isAdmin={isVerifiedAdmin}
        onOpenCms={() => setCmsOpen(true)}
        onOpenAutopilot={() => setAutopilotOpen(true)}
        onJumpToBooking={() => scrollToSection('dang-ky')}
      />
      {quickJoinModalEl}
      <SocialShareKitModal
        isOpen={Boolean(publicSharePayload)}
        onClose={() => setPublicSharePayload(null)}
        payload={publicSharePayload}
      />
      <UnifiedStorefrontModal
        open={unifiedStoreOpen}
        onClose={() => setUnifiedStoreOpen(false)}
        initialCampaignCode={storeInitCode}
        initialAffiliateCode={incomingRefCode || ''}
        defaultBuyerName={authUser?.displayName || ''}
        defaultBuyerEmail={authUser?.email || ''}
      />
      <OfflineIndicator lang={lang} />
      </div>
    </ErrorBoundary>
  );
}
