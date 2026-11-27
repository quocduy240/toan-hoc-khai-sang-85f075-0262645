import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  FileCheck2,
  PlayCircle,
  Compass,
  Folder,
  FolderPlus,
  Search,
  LayoutGrid,
  List,
  Library,
  Pin,
  Star,
  Printer,
  Download,
  Share2,
  Plus,
  X,
  Check,
  Copy,
  Trash2,
  BookmarkPlus,
  Sparkles,
  LogIn,
  LogOut,
  FileText,
  Upload,
  ExternalLink,
  SlidersHorizontal,
  Edit3,
  Zap,
  Globe,
  Lock,
  Save,
  ChevronRight,
  Eye,
  Tag,
  Calculator,
  BookMarked,
} from 'lucide-react';
import { MoetCalculatorWidget } from './MoetCalculatorWidget';
import { SocialShareKitModal, type SocialSharePayload } from './SocialShareKitModal';
import { InteractiveZpdHandbook } from './InteractiveZpdHandbook';
import { ContextualUpgradeProposalModal } from './ContextualUpgradeProposalModal';
import { buildQrSvgDataUrl } from '../utils/qrSvgGenerator';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';
import type { Lang } from '../types/app';
import type {
  LibraryFolder,
  LibraryOwnerRole,
  LibraryResourceItem,
  LibraryResourceType,
  LibraryScope,
  LibraryViewMode,
  LibraryZpdZone,
  ReaderPaperTheme,
} from '../types/library';
import {
  LIBRARY_ACCENT_SWATCHES,
  LIBRARY_GRADE_OPTIONS,
  LIBRARY_TYPE_META,
  createInitialLibrarySnapshot,
} from '../types/library';
import {
  buildLibraryShareLink,
  buildLibraryShareMessage,
  createLibraryFolderApi,
  createLibraryResourceApi,
  deleteLibraryFolderApi,
  deleteLibraryResourceApi,
  deleteLibraryResourceFromFirestore,
  downloadOriginalAttachment,
  downloadResourceAsMarkdown,
  downloadResourceAsPrintableHtml,
  downloadResourceAsWordDoc,
  extractYouTubeEmbedUrl,
  fetchLibrarySnapshot,
  isDirectVideoFileUrl,
  mirrorLibraryFolderToFirestore,
  mirrorLibraryResourceToFirestore,
  sanitizeExternalUrl,
  subscribePersonalAndCenterLibraryFirestore,
  updateLibraryResourceApi,
} from '../services/libraryService';
import { isBootstrappedAdminUser } from '../services/operationsService';
import { MathFormula } from './MathFormula';
import type { ClassRecordingItem, RecordingChapter } from '../types/recordings';
import { buildYoutubeEmbedUrl, fetchRecordingsSnapshot } from '../services/recordingsService';
import { ThreeTierExplanationPanel } from './ThreeTierExplanationPanel';

interface ResourceLibraryHubProps {
  lang: Lang;
  initialItemId?: string | null;
  onBackToHome: () => void;
  onOpenZpdClassroom: () => void;
  onOpenQuickJoin: () => void;
  onOpenRecordingsArchive?: () => void;
}

type SpaceTab = 'center' | 'personal' | 'favorites';
type SortMode = 'pinned' | 'newest' | 'title' | 'popular';

interface ActiveProfile {
  uid: string;
  email: string;
  name: string;
  role: LibraryOwnerRole;
  isLiveGmail: boolean;
}

const DEMO_PROFILES: Record<'teacher' | 'student', ActiveProfile> = {
  teacher: {
    uid: 'demo-teacher-khoi',
    email: 'thaykhoi.tks@gmail.com',
    name: 'ThS. Nguyễn Minh Khôi',
    role: 'teacher',
    isLiveGmail: false,
  },
  student: {
    uid: 'demo-student-quan',
    email: 'minhquan.lop8@gmail.com',
    name: 'Trần Minh Quân (Lớp 8)',
    role: 'student',
    isLiveGmail: false,
  },
};

function getTypeIcon(type: LibraryResourceType) {
  switch (type) {
    case 'exam':
      return FileCheck2;
    case 'video':
      return PlayCircle;
    case 'resource':
      return Compass;
    default:
      return BookOpen;
  }
}

function zpdZoneLabel(zone: LibraryZpdZone): string {
  switch (zone) {
    case 'actual':
      return 'Vùng Hiện Tại';
    case 'zpd':
      return 'Vùng ZPD';
    case 'scaffold':
      return 'Giàn Giáo';
    default:
      return 'Đa vùng ZPD';
  }
}

export function ResourceLibraryHub({
  lang,
  initialItemId,
  onBackToHome,
  onOpenZpdClassroom,
  onOpenQuickJoin,
  onOpenRecordingsArchive,
}: ResourceLibraryHubProps) {
  const [authUser, setAuthUser] = useState<User | null>(() => auth.currentUser);
  const [demoRole, setDemoRole] = useState<'teacher' | 'student'>('teacher');
  const [resources, setResources] = useState<LibraryResourceItem[]>(
    () => createInitialLibrarySnapshot().resources
  );
  const [folders, setFolders] = useState<LibraryFolder[]>(
    () => createInitialLibrarySnapshot().folders
  );
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [recordingsList, setRecordingsList] = useState<ClassRecordingItem[]>([]);
  const [activeInlineClipKey, setActiveInlineClipKey] = useState<string | null>(null);

  // Navigation & Infinite Customization State
  const [spaceTab, setSpaceTab] = useState<SpaceTab>('center');
  const [viewMode, setViewMode] = useState<LibraryViewMode>('grid');
  const [compactCards, setCompactCards] = useState(false);
  const [selectedFolderId, setSelectedFolderId] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<'all' | LibraryResourceType>('all');
  const [selectedGrade, setSelectedGrade] = useState<string>('all');
  const [selectedZpd, setSelectedZpd] = useState<'all' | LibraryZpdZone>('all');
  const [selectedTag, setSelectedTag] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('pinned');
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Reader, Print & Share Modal State
  const [readingItemId, setReadingItemId] = useState<string | null>(initialItemId || null);
  const [readerTheme, setReaderTheme] = useState<ReaderPaperTheme>('light');
  const [readerFontSize, setReaderFontSize] = useState<number>(16);
  const [showReaderNotes, setShowReaderNotes] = useState(true);
  const [noteDraft, setNoteDraft] = useState('');
  const [shareCopied, setShareCopied] = useState<'link' | 'zalo' | null>(null);
  const [showReaderCalculator, setShowReaderCalculator] = useState(false);
  const [socialSharePayload, setSocialSharePayload] = useState<SocialSharePayload | null>(null);
  const [showLibraryHandbook, setShowLibraryHandbook] = useState(false);
  const [upgradeProposalCtx, setUpgradeProposalCtx] = useState<string | null>(null);

  // New Folder inline modal state
  const [creatingFolder, setCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderColor, setNewFolderColor] = useState<string>('#0F2D52');
  const [newFolderDesc, setNewFolderDesc] = useState('');

  // Create / Edit Resource Studio Modal State
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [formTitle, setFormTitle] = useState('');
  const [formType, setFormType] = useState<LibraryResourceType>('exam');
  const [formScope, setFormScope] = useState<LibraryScope>('personal');
  const [formGrade, setFormGrade] = useState<string>('Lớp 8');
  const [formTopic, setFormTopic] = useState('');
  const [formZpd, setFormZpd] = useState<LibraryZpdZone>('zpd');
  const [formFolderId, setFormFolderId] = useState('');
  const [formAccent, setFormAccent] = useState<string>('#0F2D52');
  const [formTagsInput, setFormTagsInput] = useState('');
  const [formSummary, setFormSummary] = useState('');
  const [formContent, setFormContent] = useState('');
  const [formLatexInput, setFormLatexInput] = useState('');
  const [formVideoUrl, setFormVideoUrl] = useState('');
  const [formExternalUrl, setFormExternalUrl] = useState('');
  const [formPersonalNote, setFormPersonalNote] = useState('');
  const [formAttachmentName, setFormAttachmentName] = useState('');
  const [formAttachmentMime, setFormAttachmentMime] = useState('');
  const [formAttachmentDataUrl, setFormAttachmentDataUrl] = useState<string | undefined>(undefined);
  const [savingForm, setSavingForm] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeProfile: ActiveProfile = useMemo(() => {
    if (authUser && authUser.email) {
      const email = authUser.email.toLowerCase();
      const isAdmin = isBootstrappedAdminUser(authUser);
      const isTeacher = isAdmin || email.includes('thay') || email.includes('teacher') || email.includes('gv');
      return {
        uid: authUser.uid,
        email,
        name: authUser.displayName || email.split('@')[0],
        role: isAdmin ? 'admin' : isTeacher ? 'teacher' : 'student',
        isLiveGmail: true,
      };
    }
    return DEMO_PROFILES[demoRole];
  }, [authUser, demoRole]);

  const canPublishToCenter = activeProfile.role === 'teacher' || activeProfile.role === 'admin';

  function showToast(msg: string) {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3400);
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => setAuthUser(u));
    return () => unsub();
  }, []);

  // Load library from Express API + live Firestore mirror when signed in
  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchLibrarySnapshot()
      .then((snap) => {
        if (!active) return;
        if (Array.isArray(snap.resources) && snap.resources.length > 0) {
          setResources(snap.resources);
        }
        if (Array.isArray(snap.folders) && snap.folders.length > 0) {
          setFolders(snap.folders);
        }
      })
      .catch(() => {
        // Keep seeded library snapshot smoothly
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    let unsubFs: (() => void) | null = null;
    if (authUser?.uid && authUser.emailVerified) {
      unsubFs = subscribePersonalAndCenterLibraryFirestore(authUser.uid, (fsItems) => {
        if (!active || fsItems.length === 0) return;
        setResources((prev) => {
          const map = new Map<string, LibraryResourceItem>();
          prev.forEach((item) => map.set(item.id, item));
          fsItems.forEach((item) => {
            const existing = map.get(item.id);
            map.set(item.id, {
              ...item,
              attachmentDataUrl: existing?.attachmentDataUrl,
            });
          });
          return Array.from(map.values());
        });
      });
    }

    return () => {
      active = false;
      unsubFs?.();
    };
  }, [authUser?.uid, authUser?.emailVerified]);

  // Open deep-linked item if present
  useEffect(() => {
    if (initialItemId) {
      setReadingItemId(initialItemId);
    }
  }, [initialItemId]);

  const readingItem = useMemo(
    () => resources.find((r) => r.id === readingItemId) || null,
    [resources, readingItemId]
  );

  useEffect(() => {
    let mounted = true;
    fetchRecordingsSnapshot()
      .then((snap) => {
        if (mounted) setRecordingsList(snap.recordings || []);
      })
      .catch(() => {});
    return () => {
      mounted = false;
    };
  }, []);

  const linkedRecordingChapters = useMemo(() => {
    if (!readingItem) return [] as Array<{ recording: ClassRecordingItem; chapter: RecordingChapter }>;
    const matches: Array<{ recording: ClassRecordingItem; chapter: RecordingChapter }> = [];
    for (const rec of recordingsList) {
      for (const ch of rec.chapters || []) {
        if (ch.linkedResourceId === readingItem.id) {
          matches.push({ recording: rec, chapter: ch });
        }
      }
    }
    return matches;
  }, [recordingsList, readingItem]);

  useEffect(() => {
    if (readingItem) {
      setNoteDraft(readingItem.personalNote || '');
      setActiveInlineClipKey(null);
    }
  }, [readingItem?.id]);

  // Helper: check ownership of personal resource/folder
  const isMyItem = (item: { ownerUid: string; ownerEmail: string; scope: LibraryScope }) =>
    item.ownerUid === activeProfile.uid ||
    item.ownerEmail.toLowerCase() === activeProfile.email.toLowerCase();

  // Visible folders for active space
  const visibleFolders = useMemo(() => {
    if (spaceTab === 'center') {
      return folders.filter((f) => f.scope === 'center_shared');
    }
    if (spaceTab === 'personal') {
      return folders.filter((f) => f.scope === 'personal' && isMyItem(f));
    }
    return folders.filter((f) => f.scope === 'center_shared' || isMyItem(f));
  }, [folders, spaceTab, activeProfile.uid, activeProfile.email]);

  // Items visible in current space before granular filters
  const spaceResources = useMemo(() => {
    if (spaceTab === 'center') {
      return resources.filter((r) => r.scope === 'center_shared');
    }
    if (spaceTab === 'personal') {
      return resources.filter((r) => r.scope === 'personal' && isMyItem(r));
    }
    // Favorites & pinned across accessible items
    return resources.filter(
      (r) => (r.scope === 'center_shared' || isMyItem(r)) && (r.isFavorite || r.isPinned)
    );
  }, [resources, spaceTab, activeProfile.uid, activeProfile.email]);

  // Collect tags from current space
  const availableTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const r of spaceResources) {
      for (const t of r.tags) {
        counts.set(t, (counts.get(t) || 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 14);
  }, [spaceResources]);

  // Filtered & sorted items
  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = spaceResources.filter((r) => {
      if (selectedFolderId !== 'all' && r.folderId !== selectedFolderId) return false;
      if (selectedType !== 'all' && r.type !== selectedType) return false;
      if (selectedGrade !== 'all' && r.grade !== selectedGrade) return false;
      if (selectedZpd !== 'all' && r.zpdZone !== selectedZpd) return false;
      if (selectedTag !== 'all' && !r.tags.includes(selectedTag)) return false;
      if (!q) return true;
      const hay = [
        r.title,
        r.summary,
        r.subjectTopic,
        r.grade,
        r.ownerName,
        r.contentMarkdown,
        ...r.tags,
      ]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'pinned') {
        if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }
      if (sortMode === 'title') {
        return a.title.localeCompare(b.title, 'vi');
      }
      if (sortMode === 'popular') {
        return b.downloadsCount + b.viewsCount - (a.downloadsCount + a.viewsCount);
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [
    spaceResources,
    selectedFolderId,
    selectedType,
    selectedGrade,
    selectedZpd,
    selectedTag,
    searchQuery,
    sortMode,
  ]);

  // Bookshelf groupings for 'shelf' view mode
  const shelfGroups = useMemo(() => {
    const folderMap = new Map<string, LibraryFolder>();
    folders.forEach((f) => folderMap.set(f.id, f));
    const grouped = new Map<string, { folder: LibraryFolder | null; items: LibraryResourceItem[] }>();

    for (const item of filteredResources) {
      const key = item.folderId && folderMap.has(item.folderId) ? item.folderId : '__unfiled__';
      const entry = grouped.get(key) || {
        folder: key === '__unfiled__' ? null : folderMap.get(key) || null,
        items: [],
      };
      entry.items.push(item);
      grouped.set(key, entry);
    }
    return Array.from(grouped.values());
  }, [filteredResources, folders]);

  // =========================================================================
  // Actions: Auth, Clone to Personal, Pin/Favorite, Create/Edit/Delete, Folder
  // =========================================================================

  async function handleGoogleLogin() {
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Đã đăng nhập Gmail! Thư viện Cá nhân của bạn được đồng bộ trực tiếp.');
    } catch {
      showToast('Chưa hoàn tất đăng nhập Gmail. Bạn vẫn có thể dùng chế độ xem thử bên dưới.');
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    showToast('Đã đăng xuất tài khoản Gmail.');
  }

  async function handlePatchItem(item: LibraryResourceItem, patch: Partial<LibraryResourceItem>, msg?: string) {
    const optimistic: LibraryResourceItem = {
      ...item,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
    setResources((prev) => prev.map((r) => (r.id === item.id ? optimistic : r)));
    try {
      const saved = await updateLibraryResourceApi(item.id, patch);
      setResources((prev) => prev.map((r) => (r.id === item.id ? saved : r)));
      if (isMyItem(saved) || canPublishToCenter) {
        void mirrorLibraryResourceToFirestore(saved, false);
      }
      if (msg) showToast(msg);
    } catch {
      if (msg) showToast(msg);
    }
  }

  async function handleCloneToPersonal(item: LibraryResourceItem) {
    const personalFolders = folders.filter((f) => f.scope === 'personal' && isMyItem(f));
    const payload = {
      title: `${item.title} (Bản cá nhân)`,
      type: item.type,
      scope: 'personal' as const,
      ownerUid: activeProfile.uid,
      ownerEmail: activeProfile.email,
      ownerName: activeProfile.name,
      ownerRole: activeProfile.role,
      grade: item.grade,
      subjectTopic: item.subjectTopic,
      zpdZone: item.zpdZone,
      folderId: personalFolders[0]?.id || '',
      tags: Array.from(new Set([...item.tags.slice(0, 10), 'Đã lưu từ TKS'])),
      accentColor: item.accentColor,
      summary: item.summary,
      contentMarkdown: item.contentMarkdown,
      latexSnippets: item.latexSnippets,
      videoUrl: item.videoUrl,
      externalUrl: item.externalUrl,
      attachmentName: item.attachmentName,
      attachmentMime: item.attachmentMime,
      attachmentDataUrl: item.attachmentDataUrl,
      isPinned: false,
      isFavorite: true,
      personalNote: `Lưu từ Thư viện Chung TKS (${item.ownerName}). Ghi chú tự học của tôi: `,
      clonedFromId: item.id,
    };
    try {
      const created = await createLibraryResourceApi(payload);
      setResources((prev) => [created, ...prev]);
      void mirrorLibraryResourceToFirestore(created, true);
      showToast('Đã lưu bản sao về Thư viện Cá nhân! Bạn có thể tự ghi chú & tùy biến thoải mái.');
    } catch {
      showToast('Không thể lưu bản sao lúc này.');
    }
  }

  async function handleCreateFolder() {
    const name = newFolderName.trim();
    if (!name) return;
    const scope: LibraryScope =
      spaceTab === 'center' && canPublishToCenter ? 'center_shared' : 'personal';
    try {
      const created = await createLibraryFolderApi({
        name,
        color: newFolderColor,
        iconName: 'Folder',
        scope,
        ownerUid: activeProfile.uid,
        ownerEmail: activeProfile.email,
        description: newFolderDesc.trim(),
      });
      setFolders((prev) => [...prev, created]);
      void mirrorLibraryFolderToFirestore(created);
      setNewFolderName('');
      setNewFolderDesc('');
      setCreatingFolder(false);
      setSelectedFolderId(created.id);
      showToast(`Đã tạo thư mục "${created.name}".`);
    } catch {
      showToast('Không thể tạo thư mục mới.');
    }
  }

  async function handleDeleteFolder(folder: LibraryFolder) {
    setFolders((prev) => prev.filter((f) => f.id !== folder.id));
    setResources((prev) => prev.map((r) => (r.folderId === folder.id ? { ...r, folderId: '' } : r)));
    if (selectedFolderId === folder.id) setSelectedFolderId('all');
    try {
      await deleteLibraryFolderApi(folder.id);
      showToast(`Đã xóa thư mục "${folder.name}".`);
    } catch {
      // Keep local state updated
    }
  }

  function openCreateModal(defaultType?: LibraryResourceType) {
    setEditingItemId(null);
    setFormTitle('');
    setFormType(defaultType || (selectedType !== 'all' ? selectedType : 'exam'));
    setFormScope(spaceTab === 'center' && canPublishToCenter ? 'center_shared' : 'personal');
    setFormGrade('Lớp 8');
    setFormTopic('');
    setFormZpd('zpd');
    setFormFolderId(selectedFolderId !== 'all' ? selectedFolderId : visibleFolders[0]?.id || '');
    setFormAccent(LIBRARY_TYPE_META[defaultType || 'exam'].defaultAccent);
    setFormTagsInput('');
    setFormSummary('');
    setFormContent('');
    setFormLatexInput('');
    setFormVideoUrl('');
    setFormExternalUrl('');
    setFormPersonalNote('');
    setFormAttachmentName('');
    setFormAttachmentMime('');
    setFormAttachmentDataUrl(undefined);
    setEditorOpen(true);
  }

  function openEditModal(item: LibraryResourceItem) {
    setEditingItemId(item.id);
    setFormTitle(item.title);
    setFormType(item.type);
    setFormScope(item.scope);
    setFormGrade(item.grade);
    setFormTopic(item.subjectTopic);
    setFormZpd(item.zpdZone);
    setFormFolderId(item.folderId);
    setFormAccent(item.accentColor);
    setFormTagsInput(item.tags.join(', '));
    setFormSummary(item.summary);
    setFormContent(item.contentMarkdown);
    setFormLatexInput(item.latexSnippets.join('\n'));
    setFormVideoUrl(item.videoUrl);
    setFormExternalUrl(item.externalUrl);
    setFormPersonalNote(item.personalNote);
    setFormAttachmentName(item.attachmentName);
    setFormAttachmentMime(item.attachmentMime);
    setFormAttachmentDataUrl(item.attachmentDataUrl);
    setEditorOpen(true);
  }

  function handleFileSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_750_000) {
      showToast('Tệp vượt quá 1.7MB. Vui lòng chọn tệp nhẹ hơn hoặc dán link Google Drive/YouTube.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setFormAttachmentName(file.name);
        setFormAttachmentMime(file.type || 'application/octet-stream');
        setFormAttachmentDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmitResourceForm(e: React.FormEvent) {
    e.preventDefault();
    if (formTitle.trim().length < 2) {
      showToast('Vui lòng nhập tiêu đề ít nhất 2 ký tự.');
      return;
    }
    setSavingForm(true);
    const parsedTags = formTagsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);
    const parsedLatex = formLatexInput
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 12);
    const effectiveScope: LibraryScope =
      formScope === 'center_shared' && canPublishToCenter ? 'center_shared' : 'personal';

    try {
      if (editingItemId) {
        const target = resources.find((r) => r.id === editingItemId);
        if (target) {
          await handlePatchItem(
            target,
            {
              title: formTitle.trim(),
              type: formType,
              scope: effectiveScope,
              grade: formGrade,
              subjectTopic: formTopic.trim() || 'Toán Tư Duy Khai Sáng',
              zpdZone: formZpd,
              folderId: formFolderId,
              tags: parsedTags,
              accentColor: formAccent,
              summary: formSummary.trim(),
              contentMarkdown: formContent,
              latexSnippets: parsedLatex,
              videoUrl: sanitizeExternalUrl(formVideoUrl),
              externalUrl: sanitizeExternalUrl(formExternalUrl),
              personalNote: formPersonalNote,
            },
            'Đã cập nhật tài liệu thành công!'
          );
        }
      } else {
        const created = await createLibraryResourceApi({
          title: formTitle.trim(),
          type: formType,
          scope: effectiveScope,
          ownerUid: activeProfile.uid,
          ownerEmail: activeProfile.email,
          ownerName: activeProfile.name,
          ownerRole: activeProfile.role,
          grade: formGrade,
          subjectTopic: formTopic.trim() || 'Toán Tư Duy Khai Sáng',
          zpdZone: formZpd,
          folderId: formFolderId,
          tags: parsedTags,
          accentColor: formAccent,
          summary: formSummary.trim(),
          contentMarkdown: formContent,
          latexSnippets: parsedLatex,
          videoUrl: sanitizeExternalUrl(formVideoUrl),
          externalUrl: sanitizeExternalUrl(formExternalUrl),
          attachmentName: formAttachmentName,
          attachmentMime: formAttachmentMime,
          attachmentDataUrl: formAttachmentDataUrl,
          isPinned: false,
          isFavorite: false,
          personalNote: formPersonalNote,
          clonedFromId: '',
        });
        setResources((prev) => [created, ...prev]);
        void mirrorLibraryResourceToFirestore(created, true);
        setSpaceTab(effectiveScope === 'center_shared' ? 'center' : 'personal');
        showToast(
          effectiveScope === 'center_shared'
            ? 'Đã xuất bản lên Thư viện Chung Trung tâm TKS!'
            : 'Đã lưu vào Thư viện Cá nhân của bạn!'
        );
      }
      setEditorOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Không thể lưu tài liệu.');
    } finally {
      setSavingForm(false);
    }
  }

  async function handleDeleteItem(item: LibraryResourceItem) {
    setResources((prev) => prev.filter((r) => r.id !== item.id));
    if (readingItemId === item.id) setReadingItemId(null);
    try {
      await deleteLibraryResourceApi(item.id);
      void deleteLibraryResourceFromFirestore(item.id);
      showToast('Đã xóa tài liệu khỏi thư viện.');
    } catch {
      showToast('Đã gỡ tài liệu khỏi chế độ xem hiện tại.');
    }
  }

  function handleOpenReader(item: LibraryResourceItem) {
    setReadingItemId(item.id);
    setShareCopied(null);
    void handlePatchItem(item, { viewsCount: (item.viewsCount || 0) + 1 });
  }

  function handlePrintA4(item: LibraryResourceItem) {
    setReadingItemId(item.id);
    window.setTimeout(() => {
      window.print();
    }, 120);
  }

  function handleDownloadHtml(item: LibraryResourceItem) {
    downloadResourceAsPrintableHtml(item);
    void handlePatchItem(item, { downloadsCount: (item.downloadsCount || 0) + 1 });
    showToast('Đã tải bản in A4 chuẩn (.HTML)!');
  }

  function handleDownloadDoc(item: LibraryResourceItem) {
    downloadResourceAsWordDoc(item);
    void handlePatchItem(item, { downloadsCount: (item.downloadsCount || 0) + 1 });
    showToast('Đã tải bản Word (.DOC) — mở chỉnh sửa ngay bằng Microsoft Word / Google Docs!');
  }

  function handleDownloadMd(item: LibraryResourceItem) {
    downloadResourceAsMarkdown(item);
    void handlePatchItem(item, { downloadsCount: (item.downloadsCount || 0) + 1 });
    showToast('Đã tải bản Markdown (.MD)!');
  }

  function handleCopyShare(item: LibraryResourceItem, mode: 'link' | 'zalo') {
    const text = mode === 'link' ? buildLibraryShareLink(item) : buildLibraryShareMessage(item);
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text);
    }
    setShareCopied(mode);
    showToast(
      mode === 'link'
        ? 'Đã sao chép đường link chia sẻ trực tiếp!'
        : 'Đã sao chép mẫu tin nhắn đẹp để dán vào Zalo / Email lớp!'
    );
    window.setTimeout(() => setShareCopied(null), 2600);
  }

  const readerThemeClasses: Record<ReaderPaperTheme, string> = {
    light: 'bg-white text-[#0F2D52]',
    sepia: 'bg-[#FBF6EB] text-[#2C1E0F]',
    contrast: 'bg-[#0B172A] text-slate-100',
  };

  function renderResourceCard(item: LibraryResourceItem) {
    const Icon = getTypeIcon(item.type);
    const typeMeta = LIBRARY_TYPE_META[item.type];
    const folder = folders.find((f) => f.id === item.folderId);
    const owned = isMyItem(item);
    const hasVideo = Boolean(extractYouTubeEmbedUrl(item.videoUrl) || isDirectVideoFileUrl(item.videoUrl));

    if (viewMode === 'list') {
      return (
        <div
          key={item.id}
          className="bg-white border border-slate-200 hover:border-[#0F2D52]/40 rounded-lg px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-start gap-3 min-w-0 flex-1">
            <div
              className="w-10 h-10 rounded-lg text-white flex items-center justify-center shrink-0 mt-0.5"
              style={{ backgroundColor: item.accentColor || typeMeta.defaultAccent }}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleOpenReader(item)}
                  className="text-sm font-bold text-[#0F2D52] hover:text-[#C8102E] text-left cursor-pointer"
                >
                  {item.title}
                </button>
                {item.isPinned && (
                  <Pin className="w-3.5 h-3.5 text-[#C8102E] shrink-0" aria-label="Đã ghim" />
                )}
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-xs text-slate-500">
                <span className="font-semibold text-[#163B6B]">{typeMeta.shortVi}</span>
                <span>·</span>
                <span>{item.grade}</span>
                <span>·</span>
                <span>{item.subjectTopic}</span>
                {folder && (
                  <>
                    <span>·</span>
                    <span className="font-medium text-[#0F2D52]">{folder.name}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => handleOpenReader(item)}
              className="h-8 px-3 rounded-md bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>{hasVideo ? 'Xem Video' : 'Đọc ngay'}</span>
            </button>
            <button
              type="button"
              onClick={() => handlePrintA4(item)}
              title="In A4 ngay"
              className="h-8 w-8 rounded-md border border-slate-200 hover:border-[#0F2D52] inline-flex items-center justify-center text-[#0F2D52] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleDownloadHtml(item)}
              title="Tải bản in A4 (.HTML)"
              className="h-8 w-8 rounded-md border border-slate-200 hover:border-[#0F2D52] inline-flex items-center justify-center text-[#0F2D52] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleCopyShare(item, 'link')}
              title="Sao chép link chia sẻ"
              className="h-8 w-8 rounded-md border border-slate-200 hover:border-[#0F2D52] inline-flex items-center justify-center text-[#0F2D52] cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
            {item.scope === 'center_shared' && (
              <button
                type="button"
                onClick={() => void handleCloneToPersonal(item)}
                title="Lưu bản sao về Thư viện Cá nhân"
                className="h-8 px-2.5 rounded-md border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span>Lưu cá nhân</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                void handlePatchItem(item, { isFavorite: !item.isFavorite })
              }
              title="Yêu thích"
              className={`h-8 w-8 rounded-md border inline-flex items-center justify-center cursor-pointer ${
                item.isFavorite
                  ? 'border-amber-300 bg-amber-50 text-amber-600'
                  : 'border-slate-200 text-slate-400 hover:text-amber-600'
              }`}
            >
              <Star className="w-3.5 h-3.5" fill={item.isFavorite ? 'currentColor' : 'none'} />
            </button>
            {owned && (
              <button
                type="button"
                onClick={() => openEditModal(item)}
                title="Chỉnh sửa"
                className="h-8 w-8 rounded-md border border-slate-200 hover:border-[#0F2D52] inline-flex items-center justify-center text-slate-600 cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      );
    }

    // Visual Grid Card (or Bookshelf Card)
    return (
      <article
        key={item.id}
        className="bg-white border border-slate-200 hover:border-[#0F2D52]/40 rounded-xl overflow-hidden flex flex-col justify-between transition-all shadow-2xs hover:shadow-sm"
      >
        <div>
          {/* Clean Top Visual Cover Strip */}
          <div
            className="h-2 w-full"
            style={{ backgroundColor: item.accentColor || typeMeta.defaultAccent }}
          />
          <div className={compactCards ? 'p-3.5 space-y-2' : 'p-4 space-y-3'}>
            {/* Meta Header */}
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div
                  className="w-8 h-8 rounded-lg text-white flex items-center justify-center shrink-0"
                  style={{ backgroundColor: item.accentColor || typeMeta.defaultAccent }}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500 truncate">
                    {typeMeta.shortVi} · {item.grade}
                  </p>
                  <p className="text-[11px] font-medium text-[#1E4B85] truncate">
                    {zpdZoneLabel(item.zpdZone)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => void handlePatchItem(item, { isPinned: !item.isPinned })}
                  title={item.isPinned ? 'Bỏ ghim' : 'Ghim lên đầu'}
                  className={`w-7 h-7 rounded-md inline-flex items-center justify-center cursor-pointer ${
                    item.isPinned
                      ? 'bg-red-50 text-[#C8102E]'
                      : 'text-slate-400 hover:bg-slate-100 hover:text-[#0F2D52]'
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => void handlePatchItem(item, { isFavorite: !item.isFavorite })}
                  title="Yêu thích"
                  className={`w-7 h-7 rounded-md inline-flex items-center justify-center cursor-pointer ${
                    item.isFavorite
                      ? 'bg-amber-50 text-amber-600'
                      : 'text-slate-400 hover:bg-slate-100 hover:text-amber-600'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" fill={item.isFavorite ? 'currentColor' : 'none'} />
                </button>
              </div>
            </div>

            {/* Title & Summary */}
            <div>
              <button
                type="button"
                onClick={() => handleOpenReader(item)}
                className="text-left font-display text-sm sm:text-[15px] font-bold text-[#0F2D52] hover:text-[#C8102E] leading-snug line-clamp-2 cursor-pointer"
              >
                {item.title}
              </button>
              {!compactCards && item.summary && (
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed line-clamp-3">
                  {item.summary}
                </p>
              )}
            </div>

            {/* LaTeX / Video / Attachment Micro-Preview */}
            {!compactCards && item.latexSnippets.length > 0 && (
              <div className="bg-[#F8FAFC] border border-slate-200 rounded-lg px-2.5 py-1.5 overflow-x-auto text-xs">
                <MathFormula latex={item.latexSnippets[0]} />
              </div>
            )}

            {/* Folder & Tags */}
            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {folder && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-[11px] font-medium text-[#0F2D52]">
                  <Folder className="w-3 h-3" style={{ color: folder.color }} />
                  <span className="truncate max-w-[140px]">{folder.name}</span>
                </span>
              )}
              {item.tags.slice(0, compactCards ? 2 : 3).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setSelectedTag(selectedTag === tag ? 'all' : tag)}
                  className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:border-[#0F2D52] text-[11px] text-slate-600 cursor-pointer"
                >
                  #{tag}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer Action Bar */}
        <div className="px-4 py-2.5 bg-[#F8FAFC] border-t border-slate-200 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleOpenReader(item)}
              className="h-8 px-3 rounded-md bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {hasVideo ? <PlayCircle className="w-3.5 h-3.5" /> : <BookOpen className="w-3.5 h-3.5" />}
              <span>{hasVideo ? 'Xem bài giảng' : 'Mở đọc'}</span>
            </button>
            {item.scope === 'center_shared' && (
              <button
                type="button"
                onClick={() => void handleCloneToPersonal(item)}
                title="Lưu bản sao về Thư viện Cá nhân để tùy biến"
                className="h-8 px-2.5 rounded-md border border-emerald-300 bg-white hover:bg-emerald-50 text-emerald-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Lưu tủ riêng</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => handlePrintA4(item)}
              title="In A4 đẹp"
              className="w-8 h-8 rounded-md border border-slate-200 bg-white hover:border-[#0F2D52] inline-flex items-center justify-center text-[#0F2D52] cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleDownloadHtml(item)}
              title="Tải về bản in (.HTML)"
              className="w-8 h-8 rounded-md border border-slate-200 bg-white hover:border-[#0F2D52] inline-flex items-center justify-center text-[#0F2D52] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleCopyShare(item, 'link')}
              title="Chia sẻ link"
              className="w-8 h-8 rounded-md border border-slate-200 bg-white hover:border-[#0F2D52] inline-flex items-center justify-center text-[#0F2D52] cursor-pointer"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </article>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F2D52] flex flex-col">
      {/* Screen UI wrapper (hidden during clean A4 window.print()) */}
      <div className="tks-no-print flex-1 flex flex-col">
        {/* TOP HEADER */}
        <header className="sticky top-0 z-30 bg-[#0F2D52] text-white border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={onBackToHome}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Trang chủ</span>
              </button>
              <span className="text-white/25" aria-hidden="true">
                /
              </span>
              <div className="min-w-0">
                <h1 className="font-display text-sm sm:text-base font-bold text-white truncate">
                  {lang === 'vi'
                    ? 'Thư Viện Số TKS · Cá Nhân & Trung Tâm'
                    : 'TKS Digital Library · Personal & Center'}
                </h1>
                <p className="text-[11px] text-slate-300 truncate">
                  Đề thi · Tài liệu · Video bài giảng · Tùy biến vô biên · In A4 & Tải 1 chạm
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenQuickJoin}
                className="h-9 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Vào lớp nhanh</span>
              </button>
              {onOpenRecordingsArchive && (
                <button
                  type="button"
                  onClick={onOpenRecordingsArchive}
                  className="hidden sm:inline-flex h-9 px-3 rounded-lg border border-amber-300/50 bg-amber-400/15 hover:bg-amber-400/25 text-amber-200 text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  <span>Kho Video Buổi Học</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowLibraryHandbook(true)}
                className="hidden sm:inline-flex h-9 px-3 rounded-lg border border-sky-300/40 bg-sky-400/15 hover:bg-sky-400/25 text-sky-100 text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookMarked className="w-3.5 h-3.5" />
                <span>Cẩm nang Thư viện</span>
              </button>
              <button
                type="button"
                onClick={onOpenZpdClassroom}
                className="hidden md:inline-flex h-9 px-3 rounded-lg border border-white/25 hover:bg-white/10 text-white text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Phòng học ZPD</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateModal()}
                className="h-9 px-3.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Thêm tài liệu</span>
              </button>
              {authUser ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  title={`Đăng xuất (${authUser.email})`}
                  className="h-9 w-9 rounded-lg border border-white/20 hover:bg-white/10 inline-flex items-center justify-center text-slate-200 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleGoogleLogin()}
                  className="h-9 px-3 rounded-lg bg-white text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Đăng nhập Gmail</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* SPACE SWITCHER & IDENTITY BAR */}
        <div className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* 3 Primary Library Spaces */}
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  {
                    id: 'center' as SpaceTab,
                    label: 'Thư viện Chung Trung tâm',
                    icon: Globe,
                    count: resources.filter((r) => r.scope === 'center_shared').length,
                  },
                  {
                    id: 'personal' as SpaceTab,
                    label: 'Thư viện Cá nhân của tôi',
                    icon: Lock,
                    count: resources.filter((r) => r.scope === 'personal' && isMyItem(r)).length,
                  },
                  {
                    id: 'favorites' as SpaceTab,
                    label: 'Đã ghim & Yêu thích',
                    icon: Star,
                    count: resources.filter(
                      (r) =>
                        (r.scope === 'center_shared' || isMyItem(r)) &&
                        (r.isFavorite || r.isPinned)
                    ).length,
                  },
                ] as const
              ).map((tab) => {
                const TabIcon = tab.icon;
                const active = spaceTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setSpaceTab(tab.id);
                      setSelectedFolderId('all');
                      setSelectedTag('all');
                    }}
                    className={`h-10 px-4 rounded-lg text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#0F2D52] text-white'
                        : 'bg-[#F8FAFC] border border-slate-200 text-[#0F2D52] hover:border-[#0F2D52]'
                    }`}
                  >
                    <TabIcon className="w-4 h-4" />
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded ${
                        active ? 'bg-white/15 text-white' : 'bg-white border border-slate-200 text-slate-600'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Owner Identity or Demo Teacher/Student Switcher */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {activeProfile.isLiveGmail ? (
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                  <span className="font-semibold">{activeProfile.name}</span>
                  <span className="font-mono text-[11px] text-emerald-700">
                    ({activeProfile.email})
                  </span>
                </div>
              ) : (
                <div className="inline-flex items-center gap-1.5 bg-[#F8FAFC] border border-slate-200 rounded-lg p-1">
                  <span className="text-[11px] text-slate-500 px-2">Tủ cá nhân xem thử:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDemoRole('teacher');
                      setSelectedFolderId('all');
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      demoRole === 'teacher'
                        ? 'bg-[#0F2D52] text-white'
                        : 'text-[#0F2D52] hover:bg-slate-200/70'
                    }`}
                  >
                    Giáo viên (Thầy Khôi)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDemoRole('student');
                      setSelectedFolderId('all');
                    }}
                    className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      demoRole === 'student'
                        ? 'bg-[#0F2D52] text-white'
                        : 'text-[#0F2D52] hover:bg-slate-200/70'
                    }`}
                  >
                    Học sinh (Minh Quân)
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Toast Notification */}
        {toast && (
          <div className="fixed bottom-5 right-5 z-50 bg-[#0F2D52] text-white text-xs font-medium px-4 py-3 rounded-lg shadow-xl border border-white/15 flex items-center gap-2 max-w-md">
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* MAIN 2-PANE LIBRARY WORKSPACE */}
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex-1 flex flex-col lg:flex-row gap-6">
          {/* LEFT CUSTOMIZABLE SIDEBAR */}
          {sidebarOpen && (
            <aside className="w-full lg:w-68 shrink-0 space-y-5">
              {/* Custom Bookshelf Folders */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wide text-[#0F2D52]">
                    Kệ sách & Thư mục
                  </h2>
                  <button
                    type="button"
                    onClick={() => setCreatingFolder((v) => !v)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#C8102E] hover:text-[#A30D25] cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>Tạo mới</span>
                  </button>
                </div>

                {creatingFolder && (
                  <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-2.5">
                    <input
                      type="text"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="Tên thư mục (vd: Đề thi HK1)"
                      className="w-full h-9 px-2.5 rounded-md border border-slate-300 bg-white text-xs text-[#0F2D52]"
                    />
                    <input
                      type="text"
                      value={newFolderDesc}
                      onChange={(e) => setNewFolderDesc(e.target.value)}
                      placeholder="Mô tả ngắn (tuỳ chọn)"
                      className="w-full h-8 px-2.5 rounded-md border border-slate-300 bg-white text-xs text-[#0F2D52]"
                    />
                    <div className="flex items-center gap-1.5">
                      {LIBRARY_ACCENT_SWATCHES.map((sw) => (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => setNewFolderColor(sw.hex)}
                          title={sw.label}
                          className={`w-5 h-5 rounded cursor-pointer border-2 ${
                            newFolderColor === sw.hex ? 'border-slate-900 scale-110' : 'border-transparent'
                          }`}
                          style={{ backgroundColor: sw.hex }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCreateFolder()}
                        className="flex-1 h-8 rounded-md bg-[#0F2D52] text-white text-xs font-semibold cursor-pointer"
                      >
                        Lưu thư mục
                      </button>
                      <button
                        type="button"
                        onClick={() => setCreatingFolder(false)}
                        className="h-8 px-2.5 rounded-md border border-slate-300 text-xs text-slate-600 cursor-pointer"
                      >
                        Hủy
                      </button>
                    </div>
                  </div>
                )}

                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setSelectedFolderId('all')}
                    className={`w-full px-2.5 py-2 rounded-lg text-xs font-semibold flex items-center justify-between cursor-pointer ${
                      selectedFolderId === 'all'
                        ? 'bg-[#0F2D52] text-white'
                        : 'text-[#0F2D52] hover:bg-slate-100'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Library className="w-3.5 h-3.5" />
                      <span>Tất cả thư mục</span>
                    </span>
                    <span className="font-mono text-[11px] tabular-nums">{spaceResources.length}</span>
                  </button>

                  {visibleFolders.map((folder) => {
                    const count = spaceResources.filter((r) => r.folderId === folder.id).length;
                    const active = selectedFolderId === folder.id;
                    const canDelete = folder.scope === 'personal' && isMyItem(folder);
                    return (
                      <div key={folder.id} className="group flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedFolderId(folder.id)}
                          className={`flex-1 min-w-0 px-2.5 py-2 rounded-lg text-xs font-medium flex items-center justify-between gap-2 cursor-pointer ${
                            active
                              ? 'bg-[#0F2D52] text-white'
                              : 'text-[#0F2D52] hover:bg-slate-100'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2 min-w-0">
                            <Folder
                              className="w-3.5 h-3.5 shrink-0"
                              style={{ color: active ? '#FFFFFF' : folder.color }}
                            />
                            <span className="truncate">{folder.name}</span>
                          </span>
                          <span className="font-mono text-[11px] tabular-nums shrink-0">{count}</span>
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => void handleDeleteFolder(folder)}
                            title="Xóa thư mục"
                            className="opacity-0 group-hover:opacity-100 w-7 h-7 rounded hover:bg-red-50 text-slate-400 hover:text-[#C8102E] inline-flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Resource Type Filter */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#0F2D52]">
                  Loại học liệu
                </h2>
                <div className="space-y-1">
                  {(
                    [
                      { id: 'all', label: 'Tất cả định dạng', icon: LayoutGrid },
                      { id: 'exam', label: 'Đề thi & Phiếu bài tập', icon: FileCheck2 },
                      { id: 'document', label: 'Tài liệu & Giáo án', icon: BookOpen },
                      { id: 'video', label: 'Video bài giảng', icon: PlayCircle },
                      { id: 'resource', label: 'Tài nguyên & Công thức', icon: Compass },
                    ] as const
                  ).map((opt) => {
                    const OptIcon = opt.icon;
                    const active = selectedType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setSelectedType(opt.id)}
                        className={`w-full px-2.5 py-2 rounded-lg text-xs font-medium flex items-center gap-2 cursor-pointer ${
                          active
                            ? 'bg-[#C8102E] text-white font-semibold'
                            : 'text-[#0F2D52] hover:bg-slate-100'
                        }`}
                      >
                        <OptIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Grade & ZPD Filters */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wide text-[#0F2D52]">
                  Lọc theo Khối & ZPD
                </h2>
                <div className="space-y-2">
                  <label className="block">
                    <span className="text-[11px] font-medium text-slate-500">Khối lớp</span>
                    <select
                      value={selectedGrade}
                      onChange={(e) => setSelectedGrade(e.target.value)}
                      className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                    >
                      <option value="all">Tất cả khối lớp</option>
                      {LIBRARY_GRADE_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label className="block">
                    <span className="text-[11px] font-medium text-slate-500">Vùng ZPD Vygotsky</span>
                    <select
                      value={selectedZpd}
                      onChange={(e) => setSelectedZpd(e.target.value as 'all' | LibraryZpdZone)}
                      className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                    >
                      <option value="all">Mọi vùng ZPD</option>
                      <option value="actual">Vùng Hiện Tại (Tự làm)</option>
                      <option value="zpd">Vùng Phát Triển Gần (ZPD)</option>
                      <option value="scaffold">Vùng Giàn Giáo (Gợi mở)</option>
                    </select>
                  </label>
                </div>

                {/* Quick Tag Cloud */}
                {availableTags.length > 0 && (
                  <div className="pt-2 border-t border-slate-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium text-slate-500 inline-flex items-center gap-1">
                        <Tag className="w-3 h-3" />
                        <span>Nhãn tùy biến</span>
                      </span>
                      {selectedTag !== 'all' && (
                        <button
                          type="button"
                          onClick={() => setSelectedTag('all')}
                          className="text-[11px] font-semibold text-[#C8102E] cursor-pointer"
                        >
                          Xóa lọc
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {availableTags.map(([tag, count]) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => setSelectedTag(selectedTag === tag ? 'all' : tag)}
                          className={`px-2 py-1 rounded text-[11px] font-medium cursor-pointer ${
                            selectedTag === tag
                              ? 'bg-[#0F2D52] text-white'
                              : 'bg-[#F8FAFC] border border-slate-200 text-slate-700 hover:border-[#0F2D52]'
                          }`}
                        >
                          #{tag} ({count})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </aside>
          )}

          {/* RIGHT MAIN VISUAL CANVAS */}
          <main className="flex-1 min-w-0 space-y-5">
            {/* Search, Sort, View Mode & Customization Toolbar */}
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <button
                  type="button"
                  onClick={() => setSidebarOpen((v) => !v)}
                  title="Ẩn/hiện thanh lọc & kệ sách"
                  className="h-10 w-10 rounded-lg border border-slate-200 hover:border-[#0F2D52] inline-flex items-center justify-center text-[#0F2D52] shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
                <div className="relative flex-1 min-w-0">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Tìm nhanh đề thi, tài liệu, video, công thức, thẻ #tag..."
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 bg-[#F8FAFC] focus:bg-white text-xs sm:text-sm text-[#0F2D52] focus:border-[#0F2D52] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  aria-label="Sắp xếp"
                  className="h-10 px-2.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-[#0F2D52]"
                >
                  <option value="pinned">Ghim lên đầu</option>
                  <option value="newest">Mới cập nhật</option>
                  <option value="popular">Xem & tải nhiều</option>
                  <option value="title">Tên A → Z</option>
                </select>

                {/* 3 Visual Layouts */}
                <div className="inline-flex items-center rounded-lg border border-slate-200 bg-[#F8FAFC] p-1">
                  {(
                    [
                      { id: 'grid' as LibraryViewMode, label: 'Lưới', icon: LayoutGrid },
                      { id: 'list' as LibraryViewMode, label: 'Danh sách', icon: List },
                      { id: 'shelf' as LibraryViewMode, label: 'Kệ sách', icon: Library },
                    ] as const
                  ).map((m) => {
                    const MIcon = m.icon;
                    const active = viewMode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setViewMode(m.id)}
                        className={`h-8 px-2.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                          active ? 'bg-[#0F2D52] text-white' : 'text-slate-600 hover:text-[#0F2D52]'
                        }`}
                      >
                        <MIcon className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">{m.label}</span>
                      </button>
                    );
                  })}
                </div>

                {viewMode !== 'list' && (
                  <button
                    type="button"
                    onClick={() => setCompactCards((v) => !v)}
                    className={`h-10 px-3 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      compactCards
                        ? 'border-[#0F2D52] bg-[#0F2D52] text-white'
                        : 'border-slate-200 bg-white text-[#0F2D52] hover:border-[#0F2D52]'
                    }`}
                  >
                    {compactCards ? 'Thẻ gọn' : 'Thẻ chi tiết'}
                  </button>
                )}
              </div>
            </div>

            {/* Quick Add Shortcuts Bar */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  { type: 'exam' as LibraryResourceType, label: '+ Thêm Đề thi / Phiếu bài', color: '#C8102E' },
                  { type: 'document' as LibraryResourceType, label: '+ Thêm Tài liệu / Giáo án', color: '#0F2D52' },
                  { type: 'video' as LibraryResourceType, label: '+ Thêm Video bài giảng', color: '#0F766E' },
                  { type: 'resource' as LibraryResourceType, label: '+ Thêm Công thức / File', color: '#3730A3' },
                ] as const
              ).map((act) => (
                <button
                  key={act.type}
                  type="button"
                  onClick={() => openCreateModal(act.type)}
                  className="bg-white border border-slate-200 hover:border-[#0F2D52] rounded-lg px-3 py-2.5 text-left transition-colors flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="text-xs font-semibold text-[#0F2D52] truncate">{act.label}</span>
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: act.color }}
                  />
                </button>
              ))}
            </div>

            {/* Content Area */}
            {loading ? (
              <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
                Đang đồng bộ Thư viện Số Toán Học Khai Sáng...
              </div>
            ) : filteredResources.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                <p className="text-base font-bold text-[#0F2D52]">
                  {spaceTab === 'personal'
                    ? 'Tủ sách Cá nhân của bạn đang chờ tài liệu đầu tiên'
                    : 'Không tìm thấy tài liệu khớp với bộ lọc hiện tại'}
                </p>
                <p className="text-xs text-slate-600 max-w-md mx-auto">
                  {spaceTab === 'personal'
                    ? 'Bạn có thể tạo mới tài liệu riêng, tải lên PDF/ảnh/Word, dán link Video hoặc sang "Thư viện Chung Trung tâm" bấm "Lưu tủ riêng" để mang về tự ghi chú!'
                    : 'Hãy xóa bớt từ khóa tìm kiếm hoặc chuyển sang chế độ xem "Tất cả thư mục".'}
                </p>
                <div className="flex flex-wrap justify-center gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={() => openCreateModal()}
                    className="h-10 px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Tạo tài liệu mới ngay</span>
                  </button>
                  {spaceTab === 'personal' && (
                    <button
                      type="button"
                      onClick={() => setSpaceTab('center')}
                      className="h-10 px-4 rounded-lg border border-slate-300 text-xs font-semibold text-[#0F2D52] hover:bg-slate-50 cursor-pointer"
                    >
                      Khám phá Thư viện Chung TKS
                    </button>
                  )}
                </div>
              </div>
            ) : viewMode === 'shelf' ? (
              <div className="space-y-6">
                {shelfGroups.map((group) => (
                  <section
                    key={group.folder?.id || '__unfiled__'}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden"
                  >
                    <div className="px-4 py-3 bg-[#F8FAFC] border-b border-slate-200 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-3 h-7 rounded-sm shrink-0"
                          style={{ backgroundColor: group.folder?.color || '#64748B' }}
                        />
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#0F2D52] truncate">
                            {group.folder ? group.folder.name : 'Chưa xếp vào thư mục'}
                          </h3>
                          {group.folder?.description && (
                            <p className="text-xs text-slate-500 truncate">{group.folder.description}</p>
                          )}
                        </div>
                      </div>
                      <span className="font-mono text-xs font-semibold text-slate-600 tabular-nums shrink-0">
                        {group.items.length} mục
                      </span>
                    </div>
                    <div className="p-4 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                      {group.items.map((item) => renderResourceCard(item))}
                    </div>
                  </section>
                ))}
              </div>
            ) : viewMode === 'list' ? (
              <div className="space-y-2.5">{filteredResources.map((item) => renderResourceCard(item))}</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {filteredResources.map((item) => renderResourceCard(item))}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* VISUAL READER, VIDEO PLAYER, CUSTOMIZER, PRINT A4 & SHARE MODAL       */}
      {/* ===================================================================== */}
      {readingItem && (
        <div
          className="tks-no-print fixed inset-0 z-50 bg-[#0A203B]/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reader-doc-title"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-5xl max-h-[94vh] flex flex-col overflow-hidden">
            {/* Reader Action & Customization Bar */}
            <div className="bg-[#0F2D52] text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3 h-7 rounded-sm shrink-0"
                  style={{ backgroundColor: readingItem.accentColor }}
                />
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-300 truncate">
                    {LIBRARY_TYPE_META[readingItem.type].labelVi} · {readingItem.grade} ·{' '}
                    {readingItem.ownerName}
                  </p>
                  <h2 id="reader-doc-title" className="font-display text-sm font-bold text-white truncate">
                    {readingItem.title}
                  </h2>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handlePrintA4(readingItem)}
                  className="h-8 px-3 rounded-md bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>In A4 ngay</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadHtml(readingItem)}
                  className="h-8 px-2.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>HTML A4</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadDoc(readingItem)}
                  className="h-8 px-2.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Word (.doc)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadMd(readingItem)}
                  className="hidden sm:inline-flex h-8 px-2.5 rounded-md bg-white/15 hover:bg-white/25 text-white text-xs font-semibold items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>.MD</span>
                </button>
                {readingItem.attachmentDataUrl && (
                  <button
                    type="button"
                    onClick={() => {
                      downloadOriginalAttachment(readingItem);
                      showToast(`Đã tải tệp đính kèm ${readingItem.attachmentName}`);
                    }}
                    className="h-8 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Tệp gốc</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowReaderCalculator(true)}
                  title="Mở máy tính cầm tay chuẩn Bộ GD&ĐT khi làm đề / tự ôn"
                  className="h-8 px-2.5 rounded-md bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Calculator className="w-3.5 h-3.5" />
                  <span>Máy tính GD&ĐT</span>
                </button>
                {readingItem.allowPublicShare !== false && (
                  <button
                    type="button"
                    onClick={() =>
                      setSocialSharePayload({
                        kind: 'resource',
                        title: readingItem.title,
                        subtitle: readingItem.summary,
                        highlightStat: `${LIBRARY_TYPE_META[readingItem.type].labelVi} · ${readingItem.grade} · Miễn phí tại Toán Học Khai Sáng`,
                        studentOrAuthorName: readingItem.ownerName,
                        gradeLabel: `${readingItem.grade} · Thư viện TKS`,
                        shareUrl: buildLibraryShareLink(readingItem),
                      })
                    }
                    className="h-8 px-2.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Chia sẻ MXH</span>
                  </button>
                )}
                {canPublishToCenter && (
                  <button
                    type="button"
                    onClick={async () => {
                      const nextAllowed = readingItem.allowPublicShare === false;
                      const updated: LibraryResourceItem = {
                        ...readingItem,
                        allowPublicShare: nextAllowed,
                        updatedAt: new Date().toISOString(),
                      };
                      setResources((prev) =>
                        prev.map((r) => (r.id === updated.id ? updated : r))
                      );
                      try {
                        await updateLibraryResourceApi(readingItem.id, {
                          allowPublicShare: nextAllowed,
                        });
                      } catch {
                        // Local state updated cleanly
                      }
                      showToast(
                        nextAllowed
                          ? 'Đã bật cho phép học sinh/phụ huynh chia sẻ tài liệu này lên MXH.'
                          : 'Đã tắt quyền chia sẻ công khai MXH cho tài liệu này.'
                      );
                    }}
                    className="h-8 px-2.5 rounded-md bg-white/15 hover:bg-white/25 text-amber-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    title="Quản trị viên bật/tắt quyền chia sẻ MXH cho tài liệu này"
                  >
                    {readingItem.allowPublicShare !== false ? (
                      <Globe className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                    <span>{readingItem.allowPublicShare !== false ? 'Cho phép MXH' : 'Khóa MXH'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setReadingItemId(null)}
                  aria-label="Đóng trình đọc"
                  className="h-8 px-3 rounded-md bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-extrabold shadow-md inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <span>Đóng</span>
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Reading Appearance & Share Sub-Bar */}
            <div className="bg-[#F8FAFC] border-b border-slate-200 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-1">
                  <span className="text-[11px] font-medium text-slate-500">Nền đọc:</span>
                  {(
                    [
                      { id: 'light' as ReaderPaperTheme, label: 'Trắng sáng' },
                      { id: 'sepia' as ReaderPaperTheme, label: 'Giấy kem' },
                      { id: 'contrast' as ReaderPaperTheme, label: 'Tối dịu mắt' },
                    ] as const
                  ).map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => setReaderTheme(th.id)}
                      className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                        readerTheme === th.id
                          ? 'bg-[#0F2D52] text-white'
                          : 'bg-white border border-slate-200 text-slate-700'
                      }`}
                    >
                      {th.label}
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-1.5">
                  <span className="text-[11px] font-medium text-slate-500">Cỡ chữ:</span>
                  <input
                    type="range"
                    min={14}
                    max={22}
                    value={readerFontSize}
                    onChange={(e) => setReaderFontSize(Number(e.target.value))}
                    className="w-20 accent-[#C8102E]"
                  />
                  <span className="font-mono text-[11px] tabular-nums text-[#0F2D52]">
                    {readerFontSize}px
                  </span>
                </label>

                <button
                  type="button"
                  onClick={() => setShowReaderNotes((v) => !v)}
                  className="px-2.5 py-1 rounded border border-slate-200 bg-white text-[11px] font-semibold text-[#0F2D52] cursor-pointer"
                >
                  {showReaderNotes ? 'Ẩn sổ ghi chú' : 'Hiện sổ ghi chú'}
                </button>
              </div>

              {/* Share & Organize Quick Actions */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleCopyShare(readingItem, 'link')}
                  className="h-7 px-2.5 rounded border border-slate-300 bg-white hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer"
                >
                  {shareCopied === 'link' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>Copy Link</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleCopyShare(readingItem, 'zalo')}
                  className="h-7 px-2.5 rounded border border-slate-300 bg-white hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer"
                >
                  {shareCopied === 'zalo' ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Share2 className="w-3.5 h-3.5" />
                  )}
                  <span>Chia sẻ Zalo/Email</span>
                </button>
                {readingItem.scope === 'center_shared' && (
                  <button
                    type="button"
                    onClick={() => void handleCloneToPersonal(readingItem)}
                    className="h-7 px-2.5 rounded border border-emerald-300 bg-emerald-50 text-emerald-800 text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <BookmarkPlus className="w-3.5 h-3.5" />
                    <span>Lưu về Tủ Cá nhân</span>
                  </button>
                )}
                {readingItem.scope === 'personal' && canPublishToCenter && (
                  <button
                    type="button"
                    onClick={() =>
                      void handlePatchItem(
                        readingItem,
                        { scope: 'center_shared' },
                        'Đã xuất bản tài liệu này lên Thư viện Chung Trung tâm TKS!'
                      )
                    }
                    className="h-7 px-2.5 rounded bg-[#0F2D52] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Chia sẻ lên Thư viện Chung</span>
                  </button>
                )}
                {(isMyItem(readingItem) || canPublishToCenter) && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setReadingItemId(null);
                        openEditModal(readingItem);
                      }}
                      className="h-7 px-2.5 rounded border border-slate-300 bg-white text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteItem(readingItem)}
                      className="h-7 px-2 rounded border border-red-200 bg-red-50 text-[11px] font-semibold text-[#C8102E] inline-flex items-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Reader Main Split Body */}
            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              {/* Primary Document / Video Reading Canvas */}
              <div
                className={`${
                  showReaderNotes ? 'lg:col-span-8' : 'lg:col-span-12'
                } p-5 sm:p-8 space-y-6 ${readerThemeClasses[readerTheme]}`}
                style={{ fontSize: `${readerFontSize}px` }}
              >
                {/* Embedded Video Lecture Player (YouTube / Vimeo / Direct MP4) */}
                {readingItem.videoUrl && (
                  <div className="space-y-2">
                    {extractYouTubeEmbedUrl(readingItem.videoUrl) ? (
                      <div className="aspect-video w-full rounded-xl overflow-hidden border border-slate-300 bg-black">
                        <iframe
                          src={extractYouTubeEmbedUrl(readingItem.videoUrl) || ''}
                          title={readingItem.title}
                          className="w-full h-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : isDirectVideoFileUrl(readingItem.videoUrl) ? (
                      <video
                        src={readingItem.videoUrl}
                        controls
                        className="w-full rounded-xl border border-slate-300 bg-black max-h-[420px]"
                      />
                    ) : (
                      <a
                        href={readingItem.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0F766E] text-white text-xs font-semibold"
                      >
                        <PlayCircle className="w-4 h-4" />
                        <span>Mở liên kết Video bài giảng</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                )}

                {/* Inline Uploaded Image / PDF Preview */}
                {readingItem.attachmentDataUrl && readingItem.attachmentMime.startsWith('image/') && (
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                    <img
                      src={readingItem.attachmentDataUrl}
                      alt={readingItem.attachmentName || readingItem.title}
                      className="w-full max-h-[460px] object-contain mx-auto"
                    />
                  </div>
                )}
                {readingItem.attachmentDataUrl && readingItem.attachmentMime === 'application/pdf' && (
                  <iframe
                    src={readingItem.attachmentDataUrl}
                    title={readingItem.attachmentName || readingItem.title}
                    className="w-full h-[460px] rounded-xl border border-slate-300 bg-white"
                  />
                )}

                {/* Summary Box */}
                {readingItem.summary && (
                  <div
                    className={`p-4 rounded-lg border text-sm leading-relaxed ${
                      readerTheme === 'contrast'
                        ? 'bg-slate-800/80 border-slate-700 text-slate-200'
                        : 'bg-slate-50/90 border-slate-200 text-slate-700'
                    }`}
                  >
                    {readingItem.summary}
                  </div>
                )}

                {/* Smart Video-to-Document Timeline Overview Strip */}
                {linkedRecordingChapters.length > 0 && (
                  <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/50 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#0F2D52] flex items-center gap-1.5">
                        <PlayCircle className="w-4 h-4 text-[#C8102E]" />
                        Video Buổi Học Thực Tế Nhúng Thông Minh theo Từng Bài Toán ({linkedRecordingChapters.length} đoạn)
                      </p>
                      {onOpenRecordingsArchive && (
                        <button
                          type="button"
                          onClick={() => {
                            setReadingItemId(null);
                            onOpenRecordingsArchive();
                          }}
                          className="text-[11px] font-bold text-[#0F2D52] underline cursor-pointer"
                        >
                          Mở toàn bộ Kho Video Buổi học →
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {linkedRecordingChapters.map(({ recording, chapter }) => {
                        const clipKey = `${recording.id}:${chapter.id}`;
                        const isOpen = activeInlineClipKey === clipKey;
                        return (
                          <button
                            key={clipKey}
                            type="button"
                            onClick={() =>
                              setActiveInlineClipKey(isOpen ? null : clipKey)
                            }
                            className={`px-2.5 py-1.5 rounded-md text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                              isOpen
                                ? 'bg-[#C8102E] text-white border-[#C8102E]'
                                : 'bg-white text-[#0F2D52] border-emerald-300 hover:bg-[#0F2D52] hover:text-white'
                            }`}
                          >
                            <PlayCircle className="w-3.5 h-3.5 shrink-0" />
                            <span className="font-mono tabular-nums">{chapter.timeLabel}</span>
                            <span className="truncate max-w-[240px]">{chapter.topicTitle}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Structured Formatted Content + Inline Section Video Embeds */}
                <div className="space-y-3 leading-[1.75]">
                  {readingItem.contentMarkdown.split(/\r?\n/).map((rawLine, idx) => {
                    const line = rawLine.trim();
                    if (!line) return <div key={idx} className="h-2" />;
                    if (line.startsWith('## ')) {
                      const headingText = line.slice(3).trim();
                      const headingLower = headingText.toLowerCase();
                      const sectionClips = linkedRecordingChapters.filter(({ chapter }) => {
                        const target = (chapter.linkedSectionHeading || '').trim().toLowerCase();
                        return (
                          target &&
                          (headingLower.includes(target) || target.includes(headingLower))
                        );
                      });

                      return (
                        <div key={idx} className="space-y-2.5 pt-3">
                          <h3
                            className={`font-display font-bold pb-1 border-b ${
                              readerTheme === 'contrast'
                                ? 'text-white border-slate-700'
                                : 'text-[#0F2D52] border-slate-200'
                            }`}
                            style={{ fontSize: `${readerFontSize + 2}px` }}
                          >
                            {headingText}
                          </h3>
                          {sectionClips.map(({ recording, chapter }) => {
                            const clipKey = `${recording.id}:${chapter.id}`;
                            const isOpen = activeInlineClipKey === clipKey;
                            const embedUrl = buildYoutubeEmbedUrl(
                              recording.youtubeUrl || recording.videoUrl,
                              chapter.seconds
                            );
                            return (
                              <div
                                key={clipKey}
                                className="rounded-lg border border-blue-200 bg-blue-50/50 p-3 space-y-2.5 text-slate-900"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-bold uppercase tracking-wide text-[#C8102E]">
                                      Video Giảng Đúng Phần Này · {recording.teacherName} ({recording.classGroupName})
                                    </p>
                                    <p className="text-xs font-bold text-[#0F2D52] mt-0.5">
                                      [{chapter.timeLabel}] {chapter.topicTitle}
                                    </p>
                                    <p className="text-xs text-slate-600 mt-0.5">
                                      {chapter.summaryVi}
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActiveInlineClipKey(isOpen ? null : clipKey)
                                    }
                                    className="px-3 py-1.5 rounded-md bg-[#C8102E] hover:bg-[#A60D26] text-white text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
                                  >
                                    <PlayCircle className="w-3.5 h-3.5" />
                                    {isOpen ? 'Thu gọn Video' : `Xem ngay từ ${chapter.timeLabel}`}
                                  </button>
                                </div>
                                {isOpen && embedUrl && (
                                  <div className="aspect-video w-full rounded-md overflow-hidden border border-slate-300 bg-black">
                                    <iframe
                                      src={embedUrl}
                                      title={`${recording.title} - ${chapter.topicTitle}`}
                                      className="w-full h-full"
                                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                      allowFullScreen
                                    />
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      );
                    }
                    if (line.startsWith('### ')) {
                      return (
                        <h4
                          key={idx}
                          className={`font-bold pt-2 ${
                            readerTheme === 'contrast' ? 'text-slate-100' : 'text-[#163B6B]'
                          }`}
                        >
                          {line.slice(4)}
                        </h4>
                      );
                    }
                    if (line.startsWith('- ')) {
                      return (
                        <p key={idx} className="pl-4 flex items-start gap-2">
                          <ChevronRight className="w-4 h-4 shrink-0 mt-1 text-[#C8102E]" />
                          <span>{line.slice(2)}</span>
                        </p>
                      );
                    }
                    return <p key={idx}>{line}</p>;
                  })}
                </div>

                {/* Standalone Expanded Player for any top-bar linked clip not matched to a ## heading */}
                {activeInlineClipKey &&
                  linkedRecordingChapters.some(
                    ({ recording, chapter }) =>
                      `${recording.id}:${chapter.id}` === activeInlineClipKey &&
                      !readingItem.contentMarkdown
                        .toLowerCase()
                        .includes((chapter.linkedSectionHeading || '___').toLowerCase())
                  ) &&
                  (() => {
                    const hit = linkedRecordingChapters.find(
                      ({ recording, chapter }) =>
                        `${recording.id}:${chapter.id}` === activeInlineClipKey
                    );
                    if (!hit) return null;
                    const embedUrl = buildYoutubeEmbedUrl(
                      hit.recording.youtubeUrl || hit.recording.videoUrl,
                      hit.chapter.seconds
                    );
                    if (!embedUrl) return null;
                    return (
                      <div className="p-3 rounded-lg border border-blue-200 bg-blue-50/40 space-y-2">
                        <p className="text-xs font-bold text-[#0F2D52]">
                          Đang phát đoạn [{hit.chapter.timeLabel}] {hit.chapter.topicTitle} —{' '}
                          {hit.recording.teacherName}
                        </p>
                        <div className="aspect-video w-full rounded-md overflow-hidden bg-black">
                          <iframe
                            src={embedUrl}
                            title={hit.chapter.topicTitle}
                            className="w-full h-full"
                            allowFullScreen
                          />
                        </div>
                      </div>
                    );
                  })()}

                {/* Crisp KaTeX Formula Box */}
                {readingItem.latexSnippets.length > 0 && (
                  <div
                    className={`p-4 rounded-xl border space-y-2.5 ${
                      readerTheme === 'contrast'
                        ? 'bg-slate-900 border-slate-700'
                        : 'bg-[#F8FAFC] border-slate-200'
                    }`}
                  >
                    <p className="text-xs font-bold uppercase tracking-wide text-[#C8102E]">
                      Công thức Toán học (LaTeX / KaTeX)
                    </p>
                    <div className="space-y-2 bg-white rounded-lg p-3 border border-slate-200">
                      {readingItem.latexSnippets.map((tex, i) => (
                        <MathFormula key={i} latex={tex} block />
                      ))}
                    </div>
                  </div>
                )}

                {readingItem.externalUrl && (
                  <a
                    href={readingItem.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#C8102E] hover:underline"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Mở liên kết tài nguyên gốc: {readingItem.externalUrl}</span>
                  </a>
                )}

                {/* 3-TIER ESCALATING EXPLANATION & REVIEW ENGINE ON EVERY DOCUMENT / EXAM / VIDEO */}
                <ThreeTierExplanationPanel
                  targetType="library"
                  targetId={readingItem.id}
                  targetTitle={readingItem.title}
                  contextExcerpt={`${readingItem.summary}\n${readingItem.contentMarkdown}`}
                  defaultSectionOrTimestamp={readingItem.subjectTopic || 'Toàn bài'}
                  currentUserName={activeProfile.name}
                  currentUserEmail={activeProfile.email}
                  currentUserRole={activeProfile.role === 'student' ? 'student' : 'teacher'}
                />
              </div>

              {/* Right Personal Notes & Instant Customization Sidebar */}
              {showReaderNotes && (
                <aside className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-slate-200 bg-[#F8FAFC] p-4 sm:p-5 space-y-5">
                  {/* Personal Margin Notes */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F2D52]">
                        Sổ Ghi Chú Riêng
                      </h3>
                      <button
                        type="button"
                        onClick={() =>
                          void handlePatchItem(
                            readingItem,
                            { personalNote: noteDraft },
                            'Đã lưu ghi chú riêng!'
                          )
                        }
                        className="h-7 px-2.5 rounded bg-[#0F2D52] hover:bg-[#163B6B] text-white text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Save className="w-3 h-3" />
                        <span>Lưu ghi chú</span>
                      </button>
                    </div>
                    <textarea
                      rows={5}
                      value={noteDraft}
                      onChange={(e) => setNoteDraft(e.target.value)}
                      placeholder="Ghi lại lỗi hay nhầm, mẹo giải nhanh hoặc câu hỏi cần hỏi Thầy trên lớp..."
                      className="w-full p-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52] leading-relaxed focus:border-[#0F2D52] focus:outline-none"
                    />
                  </div>

                  {/* Quick Folder & Accent Customization */}
                  <div className="space-y-3 pt-3 border-t border-slate-200">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F2D52]">
                      Tùy biến Thư mục & Màu bìa
                    </h3>
                    <label className="block">
                      <span className="text-[11px] text-slate-500">Chuyển sang thư mục</span>
                      <select
                        value={readingItem.folderId}
                        onChange={(e) =>
                          void handlePatchItem(
                            readingItem,
                            { folderId: e.target.value },
                            'Đã chuyển thư mục!'
                          )
                        }
                        className="mt-1 w-full h-9 px-2.5 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                      >
                        <option value="">(Chưa xếp thư mục)</option>
                        {folders
                          .filter((f) => f.scope === readingItem.scope || isMyItem(f))
                          .map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.name}
                            </option>
                          ))}
                      </select>
                    </label>

                    <div>
                      <span className="text-[11px] text-slate-500 block mb-1.5">Màu nhấn bìa thẻ</span>
                      <div className="flex items-center gap-2">
                        {LIBRARY_ACCENT_SWATCHES.map((sw) => (
                          <button
                            key={sw.id}
                            type="button"
                            onClick={() =>
                              void handlePatchItem(
                                readingItem,
                                { accentColor: sw.hex },
                                `Đã đổi màu bìa: ${sw.label}`
                              )
                            }
                            title={sw.label}
                            className={`w-6 h-6 rounded cursor-pointer border-2 ${
                              readingItem.accentColor === sw.hex
                                ? 'border-slate-900 scale-110'
                                : 'border-transparent'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Stats & Quick Classroom Jump */}
                  <div className="pt-3 border-t border-slate-200 space-y-2.5 text-xs">
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                        <p className="text-[11px] text-slate-500">Lượt xem</p>
                        <p className="font-mono text-base font-bold text-[#0F2D52] tabular-nums">
                          {readingItem.viewsCount}
                        </p>
                      </div>
                      <div className="bg-white border border-slate-200 rounded-lg p-2.5">
                        <p className="text-[11px] text-slate-500">Lượt tải & in</p>
                        <p className="font-mono text-base font-bold text-[#0F2D52] tabular-nums">
                          {readingItem.downloadsCount}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setReadingItemId(null);
                        onOpenZpdClassroom();
                      }}
                      className="w-full h-10 rounded-lg border border-[#0F2D52] text-[#0F2D52] hover:bg-[#0F2D52] hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Compass className="w-4 h-4" />
                      <span>Mở Phòng học ZPD để giảng / hỏi bài</span>
                    </button>
                  </div>
                </aside>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* CREATE / UPLOAD / EDIT RESOURCE MODAL                                 */}
      {/* ===================================================================== */}
      {editorOpen && (
        <div
          className="tks-no-print fixed inset-0 z-50 bg-[#0A203B]/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="library-editor-title"
        >
          <form
            onSubmit={(e) => void handleSubmitResourceForm(e)}
            className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
          >
            <div className="bg-[#0F2D52] text-white px-5 py-3.5 flex items-center justify-between">
              <h2 id="library-editor-title" className="font-display text-base font-bold text-white">
                {editingItemId ? 'Chỉnh sửa Học liệu Thư viện' : 'Thêm Học liệu / Đề thi / Video mới'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-white/15 inline-flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="sm:col-span-2 block">
                  <span className="font-semibold text-[#0F2D52]">Tiêu đề tài liệu *</span>
                  <input
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="VD: Đề kiểm tra giữa kỳ 1 Toán 8 (Chuẩn ZPD có đáp án)"
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-sm text-[#0F2D52]"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Loại học liệu</span>
                  <select
                    value={formType}
                    onChange={(e) => {
                      const next = e.target.value as LibraryResourceType;
                      setFormType(next);
                      setFormAccent(LIBRARY_TYPE_META[next].defaultAccent);
                    }}
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                  >
                    <option value="exam">Đề thi & Phiếu bài tập</option>
                    <option value="document">Tài liệu & Giáo án</option>
                    <option value="video">Video bài giảng</option>
                    <option value="resource">Tài nguyên & Công thức</option>
                  </select>
                </label>

                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Không gian lưu trữ</span>
                  <select
                    value={formScope}
                    onChange={(e) => setFormScope(e.target.value as LibraryScope)}
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                  >
                    <option value="personal">Thư viện Cá nhân của tôi (Riêng tư)</option>
                    {canPublishToCenter && (
                      <option value="center_shared">Thư viện Chung Trung tâm TKS (Tất cả cùng xem)</option>
                    )}
                  </select>
                </label>

                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Khối lớp</span>
                  <select
                    value={formGrade}
                    onChange={(e) => setFormGrade(e.target.value)}
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                  >
                    {LIBRARY_GRADE_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Chuyên đề / Chủ đề</span>
                  <input
                    type="text"
                    value={formTopic}
                    onChange={(e) => setFormTopic(e.target.value)}
                    placeholder="VD: Hệ thức Vi-ét, Đạo hàm, Hình học 9..."
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </label>

                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Vùng ZPD</span>
                  <select
                    value={formZpd}
                    onChange={(e) => setFormZpd(e.target.value as LibraryZpdZone)}
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                  >
                    <option value="all">Đa vùng ZPD</option>
                    <option value="actual">Vùng Hiện Tại (Tự làm)</option>
                    <option value="zpd">Vùng Phát Triển Gần (ZPD)</option>
                    <option value="scaffold">Vùng Giàn Giáo (Gợi mở)</option>
                  </select>
                </label>

                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Xếp vào Thư mục</span>
                  <select
                    value={formFolderId}
                    onChange={(e) => setFormFolderId(e.target.value)}
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs text-[#0F2D52]"
                  >
                    <option value="">(Chưa xếp thư mục)</option>
                    {folders
                      .filter((f) => f.scope === formScope || isMyItem(f))
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                  </select>
                </label>
              </div>

              {/* Color Swatches + Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <span className="font-semibold text-[#0F2D52] block mb-1.5">Màu bìa trực quan</span>
                  <div className="flex items-center gap-2">
                    {LIBRARY_ACCENT_SWATCHES.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        onClick={() => setFormAccent(sw.hex)}
                        title={sw.label}
                        className={`w-7 h-7 rounded cursor-pointer border-2 ${
                          formAccent === sw.hex ? 'border-slate-900 scale-110' : 'border-transparent'
                        }`}
                        style={{ backgroundColor: sw.hex }}
                      />
                    ))}
                  </div>
                </div>
                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Nhãn #tag (cách nhau dấu phẩy)</span>
                  <input
                    type="text"
                    value={formTagsInput}
                    onChange={(e) => setFormTagsInput(e.target.value)}
                    placeholder="Đề thi ZPD, In A4, Có đáp án"
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="font-semibold text-[#0F2D52]">Tóm tắt ngắn</span>
                <input
                  type="text"
                  value={formSummary}
                  onChange={(e) => setFormSummary(e.target.value)}
                  placeholder="Mô tả 1–2 câu giúp dễ tìm và dễ chọn trên kệ sách..."
                  className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-[#0F2D52]">
                  Nội dung Đề bài / Giáo án / Bài giảng (Hỗ trợ tiêu đề ## và gạch đầu dòng -)
                </span>
                <textarea
                  rows={6}
                  value={formContent}
                  onChange={(e) => setFormContent(e.target.value)}
                  placeholder={'## PHẦN I · CÂU HỎI\n- Câu 1: Giải phương trình...\n## HƯỚNG DẪN GIẢI\n- Bước 1:...'}
                  className="mt-1 w-full p-3 rounded-lg border border-slate-300 font-sans text-xs text-[#0F2D52] leading-relaxed"
                />
              </label>

              <label className="block">
                <span className="font-semibold text-[#0F2D52]">
                  Công thức Toán LaTeX (Mỗi dòng 1 công thức — tự động hiển thị sắc nét bằng KaTeX)
                </span>
                <textarea
                  rows={2}
                  value={formLatexInput}
                  onChange={(e) => setFormLatexInput(e.target.value)}
                  placeholder={'\\Delta = b^2 - 4ac\nx = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}'}
                  className="mt-1 w-full p-2.5 rounded-lg border border-slate-300 font-mono text-xs text-[#0F2D52]"
                />
              </label>

              {/* Video URL + External Link + File Upload */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Link Video bài giảng (YouTube / Vimeo / MP4)</span>
                  <input
                    type="url"
                    value={formVideoUrl}
                    onChange={(e) => setFormVideoUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </label>
                <label className="block">
                  <span className="font-semibold text-[#0F2D52]">Link tài nguyên ngoài (Drive / GeoGebra...)</span>
                  <input
                    type="url"
                    value={formExternalUrl}
                    onChange={(e) => setFormExternalUrl(e.target.value)}
                    placeholder="https://..."
                    className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                  />
                </label>
              </div>

              {/* File Upload */}
              <div className="p-3.5 rounded-lg bg-[#F8FAFC] border border-dashed border-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-[#0F2D52]">
                    Đính kèm tệp trực tiếp (PDF, Ảnh bài chụp, Word, TXT ≤ 1.7MB)
                  </p>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {formAttachmentName
                      ? `Đã chọn tệp: ${formAttachmentName}`
                      : 'Chưa đính kèm tệp gốc — có thể để trống nếu đã nhập nội dung ở trên.'}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.txt,.md"
                    onChange={handleFileSelected}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="h-9 px-3 rounded-lg border border-slate-300 bg-white hover:border-[#0F2D52] text-xs font-semibold text-[#0F2D52] inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Chọn tệp</span>
                  </button>
                  {formAttachmentName && (
                    <button
                      type="button"
                      onClick={() => {
                        setFormAttachmentName('');
                        setFormAttachmentMime('');
                        setFormAttachmentDataUrl(undefined);
                      }}
                      className="h-9 px-2.5 rounded-lg border border-red-200 text-[#C8102E] text-xs cursor-pointer"
                    >
                      Gỡ
                    </button>
                  )}
                </div>
              </div>

              <label className="block">
                <span className="font-semibold text-[#0F2D52]">Ghi chú riêng ban đầu</span>
                <input
                  type="text"
                  value={formPersonalNote}
                  onChange={(e) => setFormPersonalNote(e.target.value)}
                  placeholder="Nhắc nhở sử dụng cho buổi dạy hoặc lưu ý tự ôn tập..."
                  className="mt-1 w-full h-10 px-3 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </label>
            </div>

            <div className="px-5 py-3.5 bg-[#F8FAFC] border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="h-10 px-4 rounded-lg border border-slate-300 text-xs font-semibold text-[#0F2D52] hover:bg-slate-100 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={savingForm}
                className="h-10 px-5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{editingItemId ? 'Lưu cập nhật' : 'Lưu vào Thư viện'}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ===================================================================== */}
      {/* CLEAN A4 PRINT-ONLY SHEET (VISIBLE ONLY DURING window.print())        */}
      {/* ===================================================================== */}
      {readingItem && (
        <div className="tks-print-only p-8 bg-white text-[#0F2D52]">
          <div className="flex items-start justify-between border-b-2 border-[#0F2D52] pb-3 mb-5">
            <div>
              <p className="font-display text-base font-bold text-[#0F2D52]">
                TOÁN HỌC KHAI SÁNG (TKS)
              </p>
              <p className="text-xs font-semibold text-[#C8102E]">
                Trao Trí Thức - Gửi Yêu Thương · toankhaisang.app
              </p>
            </div>
            <div className="text-right text-xs text-slate-600">
              <p className="font-semibold text-[#0F2D52]">
                {LIBRARY_TYPE_META[readingItem.type].labelVi} · {readingItem.grade}
              </p>
              <p>{readingItem.subjectTopic}</p>
              <p>Tác giả: {readingItem.ownerName}</p>
            </div>
          </div>

          <h1 className="font-display text-xl font-bold text-[#0F2D52] mb-2">
            {readingItem.title}
          </h1>
          {readingItem.summary && (
            <p className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded p-3 mb-4">
              {readingItem.summary}
            </p>
          )}

          <div className="space-y-2 text-sm leading-relaxed">
            {readingItem.contentMarkdown.split(/\r?\n/).map((line, i) => {
              const t = line.trim();
              if (!t) return <div key={i} className="h-2" />;
              if (t.startsWith('## ')) {
                return (
                  <h2 key={i} className="font-bold text-base text-[#0F2D52] border-b border-slate-300 pt-3 pb-1">
                    {t.slice(3)}
                  </h2>
                );
              }
              return <p key={i}>{t}</p>;
            })}
          </div>

          {readingItem.latexSnippets.length > 0 && (
            <div className="mt-5 p-3 border border-slate-300 rounded">
              <p className="text-xs font-bold uppercase mb-2">Công thức trọng tâm</p>
              {readingItem.latexSnippets.map((tex, i) => (
                <MathFormula key={i} latex={tex} block />
              ))}
            </div>
          )}

          {readingItem.personalNote && (
            <div className="mt-5 p-3 border border-amber-300 bg-amber-50 rounded text-xs">
              <p className="font-bold text-amber-900 mb-1">Ghi chú cá nhân:</p>
              <p className="text-amber-950">{readingItem.personalNote}</p>
            </div>
          )}

          <div className="mt-8 pt-3 border-t border-slate-300 flex items-center justify-between gap-4 text-[11px] text-slate-600">
            <div>
              <p className="font-bold text-[#0F2D52]">
                Triết lý TKS: “Khai sáng cho trẻ - Hạnh phúc của thầy.”
              </p>
              <p className="mt-0.5 text-slate-500">
                Mã học liệu: {readingItem.id} · {buildLibraryShareLink(readingItem)}
              </p>
            </div>
            <div className="flex items-center gap-2.5 border border-slate-300 rounded p-2 bg-slate-50 shrink-0">
              <img
                src={buildQrSvgDataUrl(buildLibraryShareLink(readingItem))}
                alt="QR ôn tập & Giải thích 3 tầng TKS"
                className="w-16 h-16"
              />
              <div className="max-w-[150px] leading-snug">
                <p className="font-bold text-[#0F2D52]">Quét QR ôn tập</p>
                <p className="text-[10px] text-slate-600">
                  Mở Video bài giảng & Giải thích 3 tầng ZPD
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MOET SCIENTIFIC CALCULATOR FOR EXAM / SELF-STUDY WORKSPACE */}
      <MoetCalculatorWidget
        isOpen={showReaderCalculator}
        onClose={() => setShowReaderCalculator(false)}
        examMode={readingItem?.type === 'exam'}
        contextLabel={
          readingItem
            ? `Đang làm đề / đọc: ${readingItem.title.slice(0, 42)}`
            : 'Thư viện Học liệu & Đề thi TKS'
        }
      />

      {/* CONTROLLED SOCIAL SHARE KIT MODAL (ADMIN-APPROVED RESOURCES) */}
      <SocialShareKitModal
        isOpen={Boolean(socialSharePayload)}
        onClose={() => setSocialSharePayload(null)}
        payload={socialSharePayload}
      />

      {/* CONTEXTUAL 3-LEVEL ZPD HANDBOOK DRAWER */}
      <InteractiveZpdHandbook
        surface="frontend"
        mode="drawer"
        isOpen={showLibraryHandbook}
        onClose={() => setShowLibraryHandbook(false)}
        initialContextKey="library"
        userUid={activeProfile.uid}
        userRoleLabel={activeProfile.role}
        onOpenUpgradeProposal={(contextModule) => setUpgradeProposalCtx(contextModule)}
      />

      {/* CONTEXTUAL UPGRADE PROPOSAL MODAL */}
      <ContextualUpgradeProposalModal
        isOpen={Boolean(upgradeProposalCtx)}
        onClose={() => setUpgradeProposalCtx(null)}
        contextSurface="frontend"
        contextModule={upgradeProposalCtx || 'Thư viện Số TKS'}
        submitterName={activeProfile.name}
        submitterEmail={activeProfile.email}
        submitterUid={activeProfile.uid}
        submitterRole={activeProfile.role}
      />
    </div>
  );
}
