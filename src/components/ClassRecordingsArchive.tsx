import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bot,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Film,
  Filter,
  Globe,
  Link2,
  Loader2,
  Mail,
  MessageSquarePlus,
  Play,
  Plus,
  Radio,
  Scissors,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Square,
  Upload,
  User,
  Video,
  Youtube,
} from 'lucide-react';
import {
  ClassRecordingItem,
  RECORDING_STATUS_META,
  RecordingChapter,
  RecordingFeedbackComment,
  RecordingPublishStatus,
  YoutubePublishConfig,
  createInitialYoutubeConfig,
} from '../types/recordings';
import { LibraryResourceItem } from '../types/library';
import { fetchLibrarySnapshot } from '../services/libraryService';
import {
  buildYoutubeEmbedUrl,
  createRecordingApi,
  fetchRecordingsSnapshot,
  formatSecondsToTimeLabel,
  generatePlaywrightYoutubeScript,
  mirrorClassRecordingToFirestore,
  notifyRecordingUploadedEmailApi,
  parseTimeLabelToSeconds,
  runAiModerationApi,
  runAiYoutubeSeoApi,
  updateRecordingApi,
} from '../services/recordingsService';
import { ThreeTierExplanationPanel } from './ThreeTierExplanationPanel';
import { AiShortClipAndZaloDigestPanel } from './AiShortClipAndZaloDigestPanel';

interface ClassRecordingsArchiveProps {
  onBackHome: () => void;
  onOpenLibraryItem?: (resourceId: string) => void;
  onOpenCmsYoutubeConfig?: () => void;
  onOpenQuickJoin?: () => void;
  currentUserEmail?: string;
  currentUserName?: string;
  currentUserRole?: 'student' | 'parent' | 'teacher' | 'admin';
}

export const ClassRecordingsArchive: React.FC<ClassRecordingsArchiveProps> = ({
  onBackHome,
  onOpenLibraryItem,
  onOpenCmsYoutubeConfig,
  onOpenQuickJoin,
  currentUserEmail = '',
  currentUserName = '',
  currentUserRole = 'student',
}) => {
  const isStaff = currentUserRole === 'teacher' || currentUserRole === 'admin';
  const isAdmin = currentUserRole === 'admin';
  const [recordings, setRecordings] = useState<ClassRecordingItem[]>([]);
  const [config, setConfig] = useState<YoutubePublishConfig>(createInitialYoutubeConfig());
  const [libraryResources, setLibraryResources] = useState<LibraryResourceItem[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters & chronological sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [filterClassGroup, setFilterClassGroup] = useState('ALL');
  const [filterGrade, setFilterGrade] = useState('ALL');
  const [filterTeacher, setFilterTeacher] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | RecordingPublishStatus>('ALL');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');
  const [onlyMyClass, setOnlyMyClass] = useState(false);

  // Selected recording & active seek timestamp
  const [selectedId, setSelectedId] = useState<string>('');
  const [activeStartSec, setActiveStartSec] = useState<number>(0);
  const [activeTab, setActiveTab] = useState<'watch' | 'youtube_studio' | 'feedback' | 'ai_clips_r2'>('watch');

  // Interactive states
  const [statusBanner, setStatusBanner] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [busySeo, setBusySeo] = useState(false);
  const [busyModerate, setBusyModerate] = useState(false);
  const [busyNotify, setBusyNotify] = useState(false);
  const [busySave, setBusySave] = useState(false);

  // Browser-agent step runner visual feedback
  const [agentStepIndex, setAgentStepIndex] = useState<number>(-1);

  // New recording modal + live screen/audio session recorder
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newClassGroup, setNewClassGroup] = useState('Lớp 8A · Khai Sáng Nền Tảng');
  const [newGrade, setNewGrade] = useState('Lớp 8');
  const [newTeacherName, setNewTeacherName] = useState(currentUserName || '');
  const [newTopic, setNewTopic] = useState('');
  const [newDuration, setNewDuration] = useState(50);
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newLocalFileName, setNewLocalFileName] = useState('');
  const [newSessionNotes, setNewSessionNotes] = useState('');

  // Browser MediaRecorder for recording class screen + audio directly
  const [isScreenRecording, setIsScreenRecording] = useState(false);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string>('');
  const screenRecorderRef = useRef<MediaRecorder | null>(null);
  const screenChunksRef = useRef<Blob[]>([]);

  // Feedback form
  const [fbAuthorName, setFbAuthorName] = useState(
    currentUserName || 'Hiệu trưởng / Phụ trách Chuyên môn'
  );
  const [fbAuthorRole, setFbAuthorRole] =
    useState<RecordingFeedbackComment['authorRole']>('academic_lead');
  const [fbCategory, setFbCategory] =
    useState<RecordingFeedbackComment['category']>('pedagogy');
  const [fbTimeLabel, setFbTimeLabel] = useState('00:00');
  const [fbText, setFbText] = useState('');

  // Editable YouTube fields for active recording
  const [editYtUrl, setEditYtUrl] = useState('');
  const [editYtTitle, setEditYtTitle] = useState('');
  const [editYtDesc, setEditYtDesc] = useState('');
  const [editYtTagsStr, setEditYtTagsStr] = useState('');
  const [editYtPlaylist, setEditYtPlaylist] = useState('');
  const [editYtVisibility, setEditYtVisibility] = useState<'unlisted' | 'private' | 'public'>(
    'unlisted'
  );
  const [editMadeForKids, setEditMadeForKids] = useState(false);
  const [editWebSeoTitle, setEditWebSeoTitle] = useState('');
  const [editWebSeoDesc, setEditWebSeoDesc] = useState('');
  const [editWebSlug, setEditWebSlug] = useState('');
  const [editChapters, setEditChapters] = useState<RecordingChapter[]>([]);
  const [aiNotesInput, setAiNotesInput] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([fetchRecordingsSnapshot(), fetchLibrarySnapshot()])
      .then(([recSnap, libSnap]) => {
        if (!active) return;
        setRecordings(recSnap.recordings);
        setConfig(recSnap.config);
        setLibraryResources(libSnap.resources);
        if (recSnap.recordings[0]) {
          setSelectedId(recSnap.recordings[0].id);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedRecording = useMemo(
    () => recordings.find((r) => r.id === selectedId) || recordings[0] || null,
    [recordings, selectedId]
  );

  useEffect(() => {
    if (!selectedRecording) return;
    setEditYtUrl(selectedRecording.youtubeUrl || '');
    setEditYtTitle(selectedRecording.youtubeTitle || selectedRecording.title);
    setEditYtDesc(selectedRecording.youtubeDescription || '');
    setEditYtTagsStr((selectedRecording.youtubeTags || []).join(', '));
    setEditYtPlaylist(selectedRecording.youtubePlaylist || '');
    setEditYtVisibility(selectedRecording.youtubeVisibility || 'unlisted');
    setEditMadeForKids(Boolean(selectedRecording.madeForKids));
    setEditWebSeoTitle(selectedRecording.websiteSeoTitle || '');
    setEditWebSeoDesc(selectedRecording.websiteSeoDescription || '');
    setEditWebSlug(selectedRecording.websiteSlug || '');
    setEditChapters(selectedRecording.chapters || []);
    setActiveStartSec(0);
    setFbTimeLabel('00:00');
  }, [selectedRecording?.id]);

  const classGroupOptions = useMemo(
    () => Array.from(new Set(recordings.map((r) => r.classGroupName))).filter(Boolean),
    [recordings]
  );
  const gradeOptions = useMemo(
    () => Array.from(new Set(recordings.map((r) => r.grade))).filter(Boolean),
    [recordings]
  );
  const teacherOptions = useMemo(
    () => Array.from(new Set(recordings.map((r) => r.teacherName))).filter(Boolean),
    [recordings]
  );

  const filteredRecordings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const myEmail = currentUserEmail.trim().toLowerCase();
    return recordings
      .filter((r) => {
        if (onlyMyClass && myEmail) {
          const allowed =
            r.teacherEmail.toLowerCase() === myEmail ||
            r.allowedEmails.some((e) => e.toLowerCase() === myEmail);
          if (!allowed) return false;
        }
        if (filterClassGroup !== 'ALL' && r.classGroupName !== filterClassGroup) return false;
        if (filterGrade !== 'ALL' && r.grade !== filterGrade) return false;
        if (filterTeacher !== 'ALL' && r.teacherName !== filterTeacher) return false;
        if (filterStatus !== 'ALL' && r.publishStatus !== filterStatus) return false;
        if (q) {
          const hay =
            `${r.title} ${r.classGroupName} ${r.teacherName} ${r.subjectTopic} ${r.youtubeTitle} ${r.youtubeTags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ta = new Date(a.sessionDateIso).getTime();
        const tb = new Date(b.sessionDateIso).getTime();
        return sortOrder === 'newest' ? tb - ta : ta - tb;
      });
  }, [
    recordings,
    onlyMyClass,
    currentUserEmail,
    filterClassGroup,
    filterGrade,
    filterTeacher,
    filterStatus,
    searchQuery,
    sortOrder,
  ]);

  const startLiveScreenRecording = async () => {
    setErrorBanner('');
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
      });
      const mr = new MediaRecorder(displayStream);
      screenChunksRef.current = [];
      mr.ondataavailable = (ev) => {
        if (ev.data.size > 0) screenChunksRef.current.push(ev.data);
      };
      mr.onstop = () => {
        const blob = new Blob(screenChunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        setRecordedBlobUrl(url);
        const fname = `TKS_BuoiHoc_${new Date().toISOString().slice(0, 10)}.webm`;
        setNewLocalFileName(fname);
        // Trigger local download so teacher has the video file ready for YouTube Studio Browser Agent
        const a = document.createElement('a');
        a.href = url;
        a.download = fname;
        a.click();
        displayStream.getTracks().forEach((t) => t.stop());
        setStatusBanner(
          `Đã ghi hình xong và tải file "${fname}" xuống máy tính. Hãy lưu buổi học để AI tạo SEO & script upload YouTube!`
        );
        setShowCreateModal(true);
      };
      screenRecorderRef.current = mr;
      mr.start();
      setIsScreenRecording(true);
    } catch {
      setErrorBanner('Không thể khởi động ghi màn hình (hãy cấp quyền chia sẻ màn hình/tab lớp học).');
    }
  };

  const stopLiveScreenRecording = () => {
    if (screenRecorderRef.current && screenRecorderRef.current.state !== 'inactive') {
      screenRecorderRef.current.stop();
    }
    setIsScreenRecording(false);
  };

  const handleCreateRecording = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setErrorBanner('');
    try {
      const created = await createRecordingApi({
        title: newTitle.trim(),
        classGroupName: newClassGroup.trim(),
        grade: newGrade,
        teacherName: newTeacherName.trim(),
        teacherEmail: currentUserEmail || 'toankhaisang@gmail.com',
        subjectTopic: newTopic.trim() || 'Chuyên đề Toán học Khai Sáng',
        durationMinutes: Number(newDuration) || 50,
        videoUrl: newVideoUrl.trim() || recordedBlobUrl,
        youtubeUrl: newVideoUrl.includes('youtu') ? newVideoUrl.trim() : '',
        localFileName: newLocalFileName.trim() || `TKS_${Date.now()}.mp4`,
        youtubeVisibility: config.defaultVisibility,
        publishStatus: 'draft',
      });
      mirrorClassRecordingToFirestore(created);
      setRecordings((prev) => [created, ...prev]);
      setSelectedId(created.id);
      setAiNotesInput(newSessionNotes);
      setShowCreateModal(false);
      setActiveTab('youtube_studio');
      setStatusBanner(
        'Đã lưu buổi học vào Kho Lưu trữ! Nhấn "AI Phân tích SEO & Timeline (Gemini)" để tự điền toàn bộ trường YouTube.'
      );
      setNewTitle('');
      setNewTopic('');
      setNewVideoUrl('');
      setNewSessionNotes('');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Không thể tạo bản ghi buổi học.');
    }
  };

  const handleSaveYoutubeFields = async (overrideStatus?: RecordingPublishStatus) => {
    if (!selectedRecording) return;
    setBusySave(true);
    setErrorBanner('');
    setStatusBanner('');
    try {
      const tags = editYtTagsStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const updated = await updateRecordingApi(selectedRecording.id, {
        youtubeUrl: editYtUrl.trim(),
        videoUrl: editYtUrl.trim() || selectedRecording.videoUrl,
        youtubeTitle: editYtTitle.trim(),
        youtubeDescription: editYtDesc,
        youtubeTags: tags,
        youtubePlaylist: editYtPlaylist.trim(),
        youtubeVisibility: editYtVisibility,
        madeForKids: editMadeForKids,
        websiteSeoTitle: editWebSeoTitle.trim(),
        websiteSeoDescription: editWebSeoDesc.trim(),
        websiteSlug: editWebSlug.trim(),
        chapters: editChapters,
        publishStatus: overrideStatus || selectedRecording.publishStatus,
        approvedByEmail:
          overrideStatus === 'published'
            ? currentUserEmail || config.delegatedReviewerEmail
            : selectedRecording.approvedByEmail,
        approvedByName:
          overrideStatus === 'published'
            ? currentUserName || config.delegatedReviewerName || 'Người phụ trách TKS'
            : selectedRecording.approvedByName,
      });
      mirrorClassRecordingToFirestore(updated);
      setRecordings((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setStatusBanner(
        overrideStatus === 'published'
          ? 'Đã duyệt và đánh dấu Phát hành video lên kênh YouTube + Kho lớp học!'
          : 'Đã lưu toàn bộ thông tin YouTube Studio, SEO Website & Timeline liên kết tài liệu.'
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Không thể lưu cập nhật.');
    } finally {
      setBusySave(false);
    }
  };

  const handleRunAiSeo = async () => {
    if (!selectedRecording) return;
    setBusySeo(true);
    setErrorBanner('');
    setStatusBanner('');
    try {
      const result = await runAiYoutubeSeoApi({
        recordingId: selectedRecording.id,
        title: selectedRecording.title,
        grade: selectedRecording.grade,
        classGroupName: selectedRecording.classGroupName,
        teacherName: selectedRecording.teacherName,
        subjectTopic: selectedRecording.subjectTopic,
        durationMinutes: selectedRecording.durationMinutes,
        notesOrTranscript: aiNotesInput || selectedRecording.youtubeDescription,
        availableResources: libraryResources.map((r) => ({
          id: r.id,
          title: r.title,
          grade: r.grade,
          subjectTopic: r.subjectTopic,
        })),
      });
      setEditYtTitle(result.youtubeTitle);
      setEditYtDesc(result.youtubeDescription);
      setEditYtTagsStr(result.youtubeTags.join(', '));
      setEditYtPlaylist(result.youtubePlaylist);
      setEditWebSeoTitle(result.websiteSeoTitle);
      setEditWebSeoDesc(result.websiteSeoDescription);
      setEditWebSlug(result.websiteSlug);
      setEditChapters(result.chapters);
      setStatusBanner(
        'Gemini AI đã hoàn tất phân tích SEO YouTube, SEO Website và tự động tạo Mục lục Timeline liên kết tới Tài liệu thư viện! Hãy kiểm tra và bấm Lưu.'
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Không thể chạy AI SEO.');
    } finally {
      setBusySeo(false);
    }
  };

  const handleRunAiModeration = async () => {
    if (!selectedRecording) return;
    setBusyModerate(true);
    setErrorBanner('');
    setStatusBanner('');
    try {
      // Save current edits first so AI audits the latest metadata
      await handleSaveYoutubeFields();
      const res = await runAiModerationApi({ recordingId: selectedRecording.id });
      mirrorClassRecordingToFirestore(res.recording);
      setRecordings((prev) => prev.map((r) => (r.id === res.recording.id ? res.recording : r)));
      setStatusBanner(
        res.autoPublished
          ? `AI Agent Kiểm duyệt đạt ${res.report.score}/100 (≥ ngưỡng ${config.aiMinPassScore}) và đã TỰ ĐỘNG DUYỆT theo cấu hình SuperAdmin!`
          : `AI Agent chấm ${res.report.score}/100 — đã chuyển trạng thái Chờ Người phụ trách xác nhận.`
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'AI Agent Kiểm duyệt gặp lỗi.');
    } finally {
      setBusyModerate(false);
    }
  };

  const handleDownloadPlaywrightAgent = () => {
    if (!selectedRecording) return;
    const draftForScript: ClassRecordingItem = {
      ...selectedRecording,
      youtubeTitle: editYtTitle,
      youtubeDescription: editYtDesc,
      youtubeTags: editYtTagsStr
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      youtubePlaylist: editYtPlaylist,
      youtubeVisibility: editYtVisibility,
      madeForKids: editMadeForKids,
    };
    const code = generatePlaywrightYoutubeScript(draftForScript, config);
    const blob = new Blob([code], { type: 'text/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `upload-to-youtube-${selectedRecording.id}.mjs`;
    a.click();
    URL.revokeObjectURL(url);

    // Run step-by-step preview animation
    setAgentStepIndex(0);
    [1, 2, 3, 4].forEach((step) => {
      setTimeout(() => setAgentStepIndex(step), step * 650);
    });
    setStatusBanner(
      `Đã tải xuống script AI Browser Agent "upload-to-youtube-${selectedRecording.id}.mjs". Chạy lệnh "node upload-to-youtube-${selectedRecording.id}.mjs" để trình duyệt tự mở kênh YouTube Studio, gõ từng trường giống người thật và tải video lên!`
    );
  };

  const handleSendUploadReportEmail = async () => {
    if (!selectedRecording) return;
    setBusyNotify(true);
    setErrorBanner('');
    try {
      const res = await notifyRecordingUploadedEmailApi(selectedRecording.id);
      mirrorClassRecordingToFirestore(res.recording);
      setRecordings((prev) => prev.map((r) => (r.id === res.recording.id ? res.recording : r)));
      setStatusBanner(res.notice);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Không thể gửi email báo cáo.');
    } finally {
      setBusyNotify(false);
    }
  };

  const handleAddFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRecording || !fbText.trim()) return;
    const comment: RecordingFeedbackComment = {
      id: `fb-${Date.now().toString(36)}`,
      authorName: fbAuthorName.trim() || 'Thành viên TKS',
      authorRole: fbAuthorRole,
      timeLabel: fbTimeLabel.trim() || '00:00',
      seconds: parseTimeLabelToSeconds(fbTimeLabel),
      category: fbCategory,
      text: fbText.trim(),
      createdAt: new Date().toISOString(),
    };
    try {
      const updated = await updateRecordingApi(selectedRecording.id, {
        feedbackComments: [comment, ...(selectedRecording.feedbackComments || [])],
      });
      mirrorClassRecordingToFirestore(updated);
      setRecordings((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      setFbText('');
      setStatusBanner('Đã lưu góp ý gắn mốc thời gian vào buổi học.');
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Không thể lưu góp ý.');
    }
  };

  const handleAddManualChapter = () => {
    const newCh: RecordingChapter = {
      id: `ch-${Date.now().toString(36)}`,
      timeLabel: formatSecondsToTimeLabel(activeStartSec),
      seconds: activeStartSec,
      topicTitle: 'Chủ đề / Bài toán mới',
      summaryVi: 'Tóm tắt trọng tâm cần học sinh xem lại.',
      linkedResourceId: '',
      linkedSectionHeading: '',
    };
    setEditChapters((prev) => [...prev, newCh]);
  };

  const activeEmbedUrl = selectedRecording
    ? buildYoutubeEmbedUrl(selectedRecording.youtubeUrl || selectedRecording.videoUrl, activeStartSec)
    : null;

  const browserAgentSteps = [
    'Mở trình duyệt Chrome hồ sơ bền vững (giữ đăng nhập Google / 2FA)',
    `Truy cập ${config.studioUploadUrl} (${config.channelName})`,
    `Tải file "${selectedRecording?.localFileName || 'session.mp4'}" & mô phỏng gõ Tiêu đề + Mô tả Timeline`,
    `Thiết lập Tags SEO, Made-for-Kids & Chế độ hiển thị (${editYtVisibility})`,
    'Xuất link YouTube → Dán về Kho TKS & gửi Email báo cáo Người phụ trách duyệt',
  ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-[#0F2D52] text-white border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackHome}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-md text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Trang chủ
            </button>
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-wider text-amber-300 font-bold truncate">
                Kho Lưu Trữ Buổi Học Riêng & Tự Động YouTube SEO
              </p>
              <h1 className="text-sm sm:text-base font-bold truncate">
                Thư Viện Video Buổi Học · Toán Học Khai Sáng
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isStaff && (
              <>
                {isScreenRecording ? (
                  <button
                    type="button"
                    onClick={stopLiveScreenRecording}
                    className="px-3 py-2 bg-[#C8102E] hover:bg-[#A60D26] text-white text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Square className="w-3.5 h-3.5" />
                    Dừng Ghi Hình Buổi Học
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startLiveScreenRecording}
                    className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  >
                    <Radio className="w-3.5 h-3.5 text-rose-300" />
                    Ghi Hình Màn Hình Lớp
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  className="px-3 py-2 bg-[#C8102E] hover:bg-[#A60D26] text-white text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Lưu Buổi Học Mới
                </button>
              </>
            )}
            {isAdmin && onOpenCmsYoutubeConfig && (
              <button
                type="button"
                onClick={onOpenCmsYoutubeConfig}
                className="hidden md:inline-flex px-3 py-2 bg-white text-[#0F2D52] hover:bg-slate-100 text-xs font-bold rounded-md items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Settings className="w-3.5 h-3.5" />
                Cấu hình Kênh YouTube (SuperAdmin)
              </button>
            )}
            {onOpenQuickJoin && (
              <button
                type="button"
                onClick={onOpenQuickJoin}
                className="hidden lg:inline-flex px-3 py-2 bg-amber-400 hover:bg-amber-300 text-[#0F2D52] text-xs font-bold rounded-md items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                Vào Lớp Nhanh
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Channel Governance Summary Bar (Staff / Backend Only — hides internal recipient emails & approval modes from public) */}
        {isStaff && (
          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-lg bg-rose-50 border border-rose-200 flex items-center justify-center shrink-0">
                <Youtube className="w-5 h-5 text-[#C8102E]" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#0F2D52] truncate">
                  Kênh đích: {config.channelName}
                </p>
                <p className="text-xs text-slate-600 truncate">
                  Chế độ duyệt:{' '}
                  <strong className="text-[#0F2D52]">
                    {config.approvalMode === 'ai_auto_agent'
                      ? `AI Agent Chuyên biệt tự duyệt (≥ ${config.aiMinPassScore} điểm)`
                      : config.approvalMode === 'delegated_reviewer'
                        ? `Ủy quyền duyệt: ${config.delegatedReviewerName || config.delegatedReviewerEmail}`
                        : 'Người phụ trách duyệt thủ công trước khi Publish'}
                  </strong>{' '}
                  · Báo cáo Email: {config.reportRecipientEmails.join(', ') || 'Chưa cấu hình'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2.5 py-1 bg-slate-100 border border-slate-200 rounded font-semibold text-slate-700 tabular-nums">
                {recordings.length} buổi học lưu trữ
              </span>
              <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded font-semibold text-emerald-800 tabular-nums">
                {recordings.reduce((sum, r) => sum + (r.chapters?.length || 0), 0)} mốc Timeline gắn tài liệu
              </span>
            </div>
          </div>
        )}

        {/* Status / Error Banners */}
        {statusBanner && (
          <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs sm:text-sm text-emerald-900 font-medium flex items-center justify-between gap-3">
            <span>{statusBanner}</span>
            <button
              type="button"
              onClick={() => setStatusBanner('')}
              className="text-emerald-700 hover:text-emerald-950 font-bold text-xs whitespace-nowrap"
            >
              Đóng
            </button>
          </div>
        )}
        {errorBanner && (
          <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-xs sm:text-sm text-rose-900 font-medium flex items-center justify-between gap-3">
            <span>{errorBanner}</span>
            <button
              type="button"
              onClick={() => setErrorBanner('')}
              className="text-rose-700 hover:text-rose-950 font-bold text-xs whitespace-nowrap"
            >
              Đóng
            </button>
          </div>
        )}

        {/* Filter Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-center">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm buổi học, chủ đề, giáo viên, từ khóa SEO..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#0F2D52]"
            />
          </div>

          <select
            value={filterClassGroup}
            onChange={(e) => setFilterClassGroup(e.target.value)}
            className="px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="ALL">Tất cả Lớp học</option>
            {classGroupOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <select
            value={filterTeacher}
            onChange={(e) => setFilterTeacher(e.target.value)}
            className="px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="ALL">Tất cả Giáo viên</option>
            {teacherOptions.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={filterGrade}
            onChange={(e) => setFilterGrade(e.target.value)}
            className="px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
          >
            <option value="ALL">Tất cả Khối</option>
            {gradeOptions.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
              className="flex-1 px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="newest">Thời gian: Mới nhất</option>
              <option value="oldest">Thời gian: Cũ nhất</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value as 'ALL' | RecordingPublishStatus)}
              className="flex-1 px-2.5 py-2 text-xs border border-slate-300 rounded-md bg-white"
            >
              <option value="ALL">Mọi trạng thái</option>
              <option value="published">Đã phát hành</option>
              <option value="pending_review">Chờ duyệt</option>
              <option value="ai_approved">AI đã duyệt</option>
              <option value="draft">Bản nháp</option>
            </select>
          </div>

          {currentUserEmail && (
            <label className="sm:col-span-2 lg:col-span-6 flex items-center gap-2 text-xs text-slate-700 pt-1">
              <input
                type="checkbox"
                checked={onlyMyClass}
                onChange={(e) => setOnlyMyClass(e.target.checked)}
                className="rounded border-slate-300"
              />
              Chỉ hiển thị buổi học thuộc lớp của tài khoản <strong>{currentUserEmail}</strong> (chế độ riêng tư theo lớp)
            </label>
          )}
        </div>

        {/* Main Split Layout: Chronological List (Left) + Player / YouTube Workbench / 3-Tier (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Video Archive List */}
          <aside className="lg:col-span-4 space-y-3">
            <div className="flex items-center justify-between text-xs font-bold text-slate-500 uppercase tracking-wider px-1">
              <span className="flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5" />
                Danh sách buổi học ({filteredRecordings.length})
              </span>
              <span>Trình tự thời gian</span>
            </div>

            {loading ? (
              <div className="p-8 bg-white border border-slate-200 rounded-xl text-center text-xs text-slate-500">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2" />
                Đang tải thư viện video buổi học...
              </div>
            ) : filteredRecordings.length === 0 ? (
              <div className="p-8 bg-white border border-slate-200 rounded-xl text-center text-xs text-slate-500">
                Không có buổi học nào khớp bộ lọc hiện tại.
              </div>
            ) : (
              filteredRecordings.map((rec) => {
                const isSelected = selectedRecording?.id === rec.id;
                const stMeta = RECORDING_STATUS_META[rec.publishStatus];
                return (
                  <button
                    key={rec.id}
                    type="button"
                    onClick={() => setSelectedId(rec.id)}
                    className={`w-full text-left p-4 rounded-xl border transition-colors space-y-2 ${
                      isSelected
                        ? 'bg-[#0F2D52] text-white border-[#0F2D52] shadow-sm'
                        : 'bg-white text-slate-900 border-slate-200 hover:border-[#0F2D52]/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={`px-2 py-0.5 rounded border font-bold ${
                          isSelected
                            ? 'bg-white/15 text-amber-200 border-white/20'
                            : stMeta.tone
                        }`}
                      >
                        {stMeta.labelVi}
                      </span>
                      <span
                        className={`tabular-nums flex items-center gap-1 ${
                          isSelected ? 'text-slate-300' : 'text-slate-500'
                        }`}
                      >
                        <Calendar className="w-3 h-3" />
                        {new Date(rec.sessionDateIso).toLocaleDateString('vi-VN')}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold leading-snug line-clamp-2">{rec.title}</h3>

                    <div
                      className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] ${
                        isSelected ? 'text-slate-200' : 'text-slate-600'
                      }`}
                    >
                      <span className="flex items-center gap-1">
                        <User className="w-3 h-3" />
                        {rec.teacherName}
                      </span>
                      <span className="flex items-center gap-1 tabular-nums">
                        <Clock className="w-3 h-3" />
                        {rec.durationMinutes} phút
                      </span>
                      <span>{rec.grade}</span>
                    </div>

                    <div
                      className={`text-[11px] pt-1 border-t flex items-center justify-between ${
                        isSelected
                          ? 'border-white/15 text-amber-200'
                          : 'border-slate-100 text-slate-500'
                      }`}
                    >
                      <span className="truncate">{rec.classGroupName}</span>
                      <span className="tabular-nums shrink-0 font-semibold">
                        {rec.chapters.length} mốc · {rec.feedbackComments.length} góp ý
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </aside>

          {/* Right Column: Selected Session Player, Smart Timeline, YouTube Automation & 3-Tier */}
          <section className="lg:col-span-8 space-y-5">
            {!selectedRecording ? (
              <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                Chọn một buổi học ở danh sách bên trái để xem lại, góp ý chuyên môn hoặc tự động hóa YouTube SEO.
              </div>
            ) : (
              <>
                {/* Detail Header & Sub-tabs */}
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="p-5 border-b border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="px-2.5 py-0.5 bg-[#0F2D52] text-white font-bold rounded">
                          {selectedRecording.grade}
                        </span>
                        <span className="px-2.5 py-0.5 bg-slate-100 text-slate-700 font-semibold rounded border border-slate-200">
                          {selectedRecording.classGroupName}
                        </span>
                        <span className="text-slate-500">
                          GV: <strong className="text-slate-800">{selectedRecording.teacherName}</strong>
                        </span>
                      </div>
                      <span
                        className={`px-2.5 py-1 text-xs font-bold rounded border ${
                          RECORDING_STATUS_META[selectedRecording.publishStatus].tone
                        }`}
                      >
                        {RECORDING_STATUS_META[selectedRecording.publishStatus].labelVi}
                      </span>
                    </div>

                    <h2 className="text-lg sm:text-xl font-bold text-[#0F2D52]">
                      {selectedRecording.title}
                    </h2>

                    {/* Navigation Tabs */}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setActiveTab('watch')}
                        className={`px-3.5 py-2 text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                          activeTab === 'watch'
                            ? 'bg-[#0F2D52] text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <Play className="w-3.5 h-3.5" />
                        Xem lại & Timeline Thông minh ({editChapters.length})
                      </button>
                      {isStaff && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('youtube_studio')}
                          className={`px-3.5 py-2 text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                            activeTab === 'youtube_studio'
                              ? 'bg-[#C8102E] text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          <Youtube className="w-3.5 h-3.5" />
                          Tự động YouTube SEO & AI Kiểm duyệt
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveTab('feedback')}
                        className={`px-3.5 py-2 text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                          activeTab === 'feedback'
                            ? 'bg-[#0F2D52] text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <MessageSquarePlus className="w-3.5 h-3.5" />
                        Góp ý Chuyên môn & Phụ huynh ({selectedRecording.feedbackComments.length})
                      </button>
                      {isStaff && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('ai_clips_r2')}
                          className={`px-3.5 py-2 text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
                            activeTab === 'ai_clips_r2'
                              ? 'bg-[#C8102E] text-white'
                              : 'bg-rose-50 text-[#C8102E] border border-rose-200 hover:bg-rose-100'
                          }`}
                        >
                          <Scissors className="w-3.5 h-3.5" />
                          Xưởng Clip 9:16 AI & Zalo R2 (0đ)
                        </button>
                      )}
                    </div>
                  </div>

                  {/* TAB 1: WATCH + SMART TIMELINE CHAPTERS */}
                  {activeTab === 'watch' && (
                    <div className="p-5 space-y-5">
                      {/* Video Player */}
                      <div className="aspect-video w-full bg-slate-950 rounded-lg overflow-hidden border border-slate-200">
                        {activeEmbedUrl ? (
                          <iframe
                            key={`${selectedRecording.id}-${activeStartSec}`}
                            src={activeEmbedUrl}
                            title={selectedRecording.title}
                            className="w-full h-full"
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                            allowFullScreen
                          />
                        ) : selectedRecording.videoUrl ? (
                          <video
                            src={selectedRecording.videoUrl}
                            controls
                            className="w-full h-full"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center text-slate-300 p-6 text-center space-y-2">
                            <Film className="w-10 h-10 text-slate-500" />
                            <p className="text-sm font-bold">
                              Chưa có link video YouTube — File nguồn: {selectedRecording.localFileName}
                            </p>
                            <button
                              type="button"
                              onClick={() => setActiveTab('youtube_studio')}
                              className="px-3.5 py-2 bg-[#C8102E] text-white text-xs font-bold rounded-md"
                            >
                              Mở Công cụ Upload YouTube & AI SEO
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Smart Timeline Chapters linked to Library Documents */}
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-[#0F2D52]">
                              Mục lục Timeline theo Vấn đề — Nhúng thông minh vào Tài liệu & Đề thi
                            </h3>
                            <p className="text-xs text-slate-500">
                              Bấm vào từng mốc để tua ngay đến bài toán tương ứng; các mốc đã gắn tài liệu sẽ tự động hiển thị ngay trong trang đọc Đề thi / Giáo trình!
                            </p>
                          </div>
                          <span className="text-xs font-bold text-[#0F2D52] tabular-nums bg-slate-100 px-2.5 py-1 rounded">
                            Đang phát từ: {formatSecondsToTimeLabel(activeStartSec)}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 gap-2.5">
                          {editChapters.map((ch) => {
                            const linkedRes = libraryResources.find(
                              (lr) => lr.id === ch.linkedResourceId
                            );
                            const isCurrent = activeStartSec === ch.seconds;
                            return (
                              <div
                                key={ch.id}
                                className={`p-3.5 rounded-lg border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                                  isCurrent
                                    ? 'bg-blue-50/70 border-[#0F2D52]'
                                    : 'bg-slate-50 border-slate-200 hover:bg-white'
                                }`}
                              >
                                <div className="space-y-1">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setActiveStartSec(ch.seconds);
                                        setFbTimeLabel(ch.timeLabel);
                                      }}
                                      className="px-2.5 py-1 bg-[#C8102E] hover:bg-[#A60D26] text-white text-xs font-bold rounded tabular-nums flex items-center gap-1 whitespace-nowrap shrink-0"
                                    >
                                      <Play className="w-3 h-3" />
                                      {ch.timeLabel}
                                    </button>
                                    <span className="text-sm font-bold text-[#0F2D52]">
                                      {ch.topicTitle}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-600">{ch.summaryVi}</p>
                                  {linkedRes && (
                                    <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px]">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded font-semibold">
                                        <Link2 className="w-3 h-3" />
                                        Đã nhúng vào tài liệu: {linkedRes.title}
                                      </span>
                                      {ch.linkedSectionHeading && (
                                        <span className="text-slate-500">
                                          Mục: {ch.linkedSectionHeading}
                                        </span>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {linkedRes && onOpenLibraryItem && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenLibraryItem(linkedRes.id)}
                                    className="px-3 py-1.5 bg-white border border-[#0F2D52] text-[#0F2D52] hover:bg-[#0F2D52] hover:text-white text-xs font-bold rounded flex items-center gap-1.5 whitespace-nowrap shrink-0 self-start sm:self-center"
                                  >
                                    <BookOpen className="w-3.5 h-3.5" />
                                    Mở Tài liệu Gốc
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 2: YOUTUBE STUDIO AUTOMATION + AI SEO + AI MODERATOR + EMAIL REPORT */}
                  {activeTab === 'youtube_studio' && (
                    <div className="p-5 space-y-5">
                      {/* Action Bar: Gemini AI SEO + AI Moderator + Browser Agent Download */}
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <h3 className="text-sm font-bold text-[#0F2D52] flex items-center gap-1.5">
                              <Sparkles className="w-4 h-4 text-[#C8102E]" />
                              Trạm Tự động hóa YouTube Studio & SEO (Gemini AI + Browser Agent)
                            </h3>
                            <p className="text-xs text-slate-600 mt-0.5">
                              Bước 1: AI phân tích điền toàn bộ trường YouTube & SEO → Bước 2: Chạy Browser Agent giả lập người thật mở kênh YouTube để upload → Bước 3: AI Agent kiểm duyệt & gửi Email báo cáo Người phụ trách.
                            </p>
                          </div>
                        </div>

                        <textarea
                          rows={2}
                          value={aiNotesInput}
                          onChange={(e) => setAiNotesInput(e.target.value)}
                          placeholder="Ghi chú nhanh diễn biến buổi học (các bài đã chữa, đoạn học sinh hay nhầm...) để Gemini AI tách mốc Timeline và tối ưu từ khóa SEO chính xác nhất..."
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                        />

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busySeo}
                            onClick={handleRunAiSeo}
                            className="px-3.5 py-2 bg-[#0F2D52] hover:bg-[#1A3F6E] disabled:bg-slate-400 text-white text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            {busySeo ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                            )}
                            1. AI Phân tích SEO & Timeline (Gemini)
                          </button>

                          <button
                            type="button"
                            onClick={handleDownloadPlaywrightAgent}
                            className="px-3.5 py-2 bg-[#C8102E] hover:bg-[#A60D26] text-white text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <Download className="w-3.5 h-3.5" />
                            2. Tải AI Browser Agent (.mjs) Upload YouTube
                          </button>

                          <button
                            type="button"
                            disabled={busyModerate}
                            onClick={handleRunAiModeration}
                            className="px-3.5 py-2 bg-indigo-700 hover:bg-indigo-800 disabled:bg-slate-400 text-white text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            {busyModerate ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Bot className="w-3.5 h-3.5" />
                            )}
                            3. AI Agent Kiểm duyệt (5 Tiêu chí)
                          </button>

                          <button
                            type="button"
                            disabled={busyNotify}
                            onClick={handleSendUploadReportEmail}
                            className="px-3.5 py-2 bg-white border border-[#0F2D52] text-[#0F2D52] hover:bg-slate-100 text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            {busyNotify ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Mail className="w-3.5 h-3.5" />
                            )}
                            4. Gửi Email Báo Cáo Người Phụ Trách
                          </button>
                        </div>

                        {/* Browser Agent Visual Pipeline */}
                        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2">
                          {browserAgentSteps.map((st, idx) => (
                            <div
                              key={st}
                              className={`p-2 rounded border text-[11px] leading-snug ${
                                agentStepIndex >= idx
                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-900 font-semibold'
                                  : 'bg-white border-slate-200 text-slate-600'
                              }`}
                            >
                              <span className="font-bold block text-[10px] uppercase text-[#0F2D52]">
                                Bước {idx + 1}
                              </span>
                              {st}
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* AI Moderation Scorecard if available */}
                      {selectedRecording.aiModeration && (
                        <div className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/40 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-xs font-bold text-[#0F2D52] flex items-center gap-1.5">
                              <ShieldCheck className="w-4 h-4 text-indigo-700" />
                              Báo cáo AI Agent Kiểm duyệt Chuyên biệt
                            </span>
                            <span className="px-2.5 py-0.5 bg-[#0F2D52] text-white text-xs font-bold rounded tabular-nums">
                              Tổng điểm: {selectedRecording.aiModeration.score}/100
                            </span>
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                            <div className="bg-white p-2 rounded border border-indigo-100">
                              <span className="text-[10px] text-slate-500 block">Bảo mật HS</span>
                              <strong className="text-emerald-700">
                                {selectedRecording.aiModeration.privacyPassed ? 'Đạt chuẩn' : 'Cần rà soát'}
                              </strong>
                            </div>
                            <div className="bg-white p-2 rounded border border-indigo-100 tabular-nums">
                              <span className="text-[10px] text-slate-500 block">Sư phạm ZPD</span>
                              <strong>{selectedRecording.aiModeration.pedagogyScore}/100</strong>
                            </div>
                            <div className="bg-white p-2 rounded border border-indigo-100 tabular-nums">
                              <span className="text-[10px] text-slate-500 block">SEO YouTube</span>
                              <strong>{selectedRecording.aiModeration.seoScore}/100</strong>
                            </div>
                            <div className="bg-white p-2 rounded border border-indigo-100 tabular-nums">
                              <span className="text-[10px] text-slate-500 block">Timeline</span>
                              <strong>{selectedRecording.aiModeration.chapterScore}/100</strong>
                            </div>
                            <div className="bg-white p-2 rounded border border-indigo-100 tabular-nums">
                              <span className="text-[10px] text-slate-500 block">Chất lượng</span>
                              <strong>{selectedRecording.aiModeration.qualityScore}/100</strong>
                            </div>
                          </div>
                          <p className="text-xs text-slate-700">
                            {selectedRecording.aiModeration.summaryVi}
                          </p>
                          {selectedRecording.aiModeration.recommendations.length > 0 && (
                            <ul className="text-xs text-slate-600 list-disc pl-4 space-y-0.5">
                              {selectedRecording.aiModeration.recommendations.map((rec, i) => (
                                <li key={i}>{rec}</li>
                              ))}
                            </ul>
                          )}
                        </div>
                      )}

                      {/* YouTube Studio Field Mapping Form */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                            Link YouTube sau khi Upload (dán vào đây để học sinh & phụ huynh xem ngay)
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="url"
                              value={editYtUrl}
                              onChange={(e) => setEditYtUrl(e.target.value)}
                              placeholder="https://www.youtube.com/watch?v=..."
                              className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-md"
                            />
                            {editYtUrl && (
                              <a
                                href={editYtUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-md flex items-center gap-1 whitespace-nowrap shrink-0"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                                Mở YouTube
                              </a>
                            )}
                          </div>
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                            Tiêu đề YouTube (Tối đa 100 ký tự — Chuẩn SEO)
                          </label>
                          <input
                            type="text"
                            maxLength={100}
                            value={editYtTitle}
                            onChange={(e) => setEditYtTitle(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                          />
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                            Mô tả YouTube + Mục lục Timeline Chapters (bắt đầu từ 00:00)
                          </label>
                          <textarea
                            rows={6}
                            value={editYtDesc}
                            onChange={(e) => setEditYtDesc(e.target.value)}
                            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                            Thẻ Tags YouTube (phân cách bằng dấu phẩy)
                          </label>
                          <input
                            type="text"
                            value={editYtTagsStr}
                            onChange={(e) => setEditYtTagsStr(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                            Danh sách phát (Playlist)
                          </label>
                          <input
                            type="text"
                            value={editYtPlaylist}
                            onChange={(e) => setEditYtPlaylist(e.target.value)}
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">
                            Chế độ hiển thị YouTube
                          </label>
                          <select
                            value={editYtVisibility}
                            onChange={(e) =>
                              setEditYtVisibility(e.target.value as 'unlisted' | 'private' | 'public')
                            }
                            className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                          >
                            <option value="unlisted">Không công khai (Unlisted — Khuyên dùng bảo vệ lớp học)</option>
                            <option value="private">Riêng tư (Private — Chỉ email chỉ định)</option>
                            <option value="public">Công khai (Public — Tối ưu SEO kênh trung tâm)</option>
                          </select>
                        </div>

                        <div className="flex items-end pb-2">
                          <label className="flex items-center gap-2 text-xs text-slate-700">
                            <input
                              type="checkbox"
                              checked={editMadeForKids}
                              onChange={(e) => setEditMadeForKids(e.target.checked)}
                            />
                            Đánh dấu Made for Kids (thường tắt để giữ tính năng bình luận & lưu danh sách)
                          </label>
                        </div>
                      </div>

                      {/* Website SEO Fields */}
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
                        <h4 className="text-xs font-bold text-[#0F2D52] flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-[#0F2D52]" />
                          Tối ưu hóa SEO trên Website toankhaisang.app
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          <input
                            type="text"
                            value={editWebSeoTitle}
                            onChange={(e) => setEditWebSeoTitle(e.target.value)}
                            placeholder="SEO Meta Title..."
                            className="px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                          />
                          <input
                            type="text"
                            value={editWebSlug}
                            onChange={(e) => setEditWebSlug(e.target.value)}
                            placeholder="duong-dan-slug-seo"
                            className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-md bg-white"
                          />
                          <textarea
                            rows={2}
                            value={editWebSeoDesc}
                            onChange={(e) => setEditWebSeoDesc(e.target.value)}
                            placeholder="SEO Meta Description..."
                            className="md:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                          />
                        </div>
                      </div>

                      {/* Chapter-to-Document Smart Linker */}
                      <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold text-[#0F2D52] flex items-center gap-1.5">
                            <Link2 className="w-3.5 h-3.5 text-[#C8102E]" />
                            Nhúng thông minh từng Mốc Timeline vào Tài liệu / Đề thi Thư viện
                          </h4>
                          <button
                            type="button"
                            onClick={handleAddManualChapter}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-xs font-bold text-[#0F2D52] rounded whitespace-nowrap shrink-0"
                          >
                            + Thêm mốc Timeline
                          </button>
                        </div>
                        <div className="space-y-2.5">
                          {editChapters.map((ch, idx) => (
                            <div
                              key={ch.id}
                              className="p-3 bg-slate-50 border border-slate-200 rounded-lg grid grid-cols-1 sm:grid-cols-12 gap-2"
                            >
                              <input
                                type="text"
                                value={ch.timeLabel}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditChapters((prev) =>
                                    prev.map((item, i) =>
                                      i === idx
                                        ? {
                                            ...item,
                                            timeLabel: val,
                                            seconds: parseTimeLabelToSeconds(val),
                                          }
                                        : item
                                    )
                                  );
                                }}
                                className="sm:col-span-2 px-2 py-1.5 text-xs font-mono border border-slate-300 rounded bg-white"
                                placeholder="00:00"
                              />
                              <input
                                type="text"
                                value={ch.topicTitle}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditChapters((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, topicTitle: val } : item
                                    )
                                  );
                                }}
                                className="sm:col-span-5 px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                                placeholder="Tiêu đề vấn đề / bài toán..."
                              />
                              <select
                                value={ch.linkedResourceId}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setEditChapters((prev) =>
                                    prev.map((item, i) =>
                                      i === idx ? { ...item, linkedResourceId: val } : item
                                    )
                                  );
                                }}
                                className="sm:col-span-5 px-2 py-1.5 text-xs border border-slate-300 rounded bg-white"
                              >
                                <option value="">-- Gắn vào Tài liệu / Đề thi --</option>
                                {libraryResources.map((lr) => (
                                  <option key={lr.id} value={lr.id}>
                                    [{lr.grade}] {lr.title}
                                  </option>
                                ))}
                              </select>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Save & Publish Approval Controls */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
                        <div className="text-xs text-slate-600">
                          {selectedRecording.reportEmailSentAt ? (
                            <span>
                              Báo cáo gần nhất:{' '}
                              {new Date(selectedRecording.reportEmailSentAt).toLocaleString('vi-VN')} —{' '}
                              {selectedRecording.reportEmailNote}
                            </span>
                          ) : (
                            <span>Chưa gửi email báo cáo cho người phụ trách.</span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={busySave}
                            onClick={() => handleSaveYoutubeFields()}
                            className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-md whitespace-nowrap shrink-0"
                          >
                            Lưu Nháp & Timeline
                          </button>
                          <button
                            type="button"
                            disabled={busySave}
                            onClick={() => handleSaveYoutubeFields('published')}
                            className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-md flex items-center gap-1.5 whitespace-nowrap shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Duyệt & Phát hành Chính thức
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB 3: DIRECT TIMESTAMPED FEEDBACK (PRINCIPAL / ACADEMIC LEAD / PARENT / STUDENT) */}
                  {activeTab === 'feedback' && (
                    <div className="p-5 space-y-5">
                      <form
                        onSubmit={handleAddFeedback}
                        className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
                      >
                        <h3 className="text-sm font-bold text-[#0F2D52]">
                          Góp ý trực tiếp theo mốc thời gian (Hiệu trưởng · Phụ trách Chuyên môn · Phụ huynh · Giáo viên)
                        </h3>
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                          <input
                            type="text"
                            value={fbAuthorName}
                            onChange={(e) => setFbAuthorName(e.target.value)}
                            placeholder="Họ tên người góp ý"
                            className="px-3 py-2 text-xs border border-slate-300 rounded bg-white"
                          />
                          <select
                            value={fbAuthorRole}
                            onChange={(e) =>
                              setFbAuthorRole(
                                e.target.value as RecordingFeedbackComment['authorRole']
                              )
                            }
                            className="px-3 py-2 text-xs border border-slate-300 rounded bg-white"
                          >
                            <option value="principal">Hiệu trưởng</option>
                            <option value="academic_lead">Phụ trách Chuyên môn</option>
                            <option value="parent">Phụ huynh lớp</option>
                            <option value="teacher">Giáo viên đồng nghiệp</option>
                            <option value="student">Học sinh</option>
                          </select>
                          <select
                            value={fbCategory}
                            onChange={(e) =>
                              setFbCategory(
                                e.target.value as RecordingFeedbackComment['category']
                              )
                            }
                            className="px-3 py-2 text-xs border border-slate-300 rounded bg-white"
                          >
                            <option value="pedagogy">Góp ý chuyên môn</option>
                            <option value="praise">Ghi nhận / Khen ngợi</option>
                            <option value="student_care">Quan tâm học sinh</option>
                            <option value="question">Câu hỏi thêm</option>
                          </select>
                          <input
                            type="text"
                            value={fbTimeLabel}
                            onChange={(e) => setFbTimeLabel(e.target.value)}
                            placeholder="Mốc 14:20"
                            className="px-3 py-2 text-xs font-mono border border-slate-300 rounded bg-white"
                          />
                        </div>
                        <div className="flex flex-col sm:flex-row gap-2">
                          <textarea
                            rows={2}
                            value={fbText}
                            onChange={(e) => setFbText(e.target.value)}
                            placeholder="Viết nhận xét xây dựng, góp ý phương pháp giảng dạy hoặc phản hồi của phụ huynh tại mốc thời gian này..."
                            className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded bg-white"
                          />
                          <button
                            type="submit"
                            className="px-4 py-2 bg-[#0F2D52] hover:bg-[#1A3F6E] text-white text-xs font-bold rounded whitespace-nowrap shrink-0"
                          >
                            Lưu Góp Ý
                          </button>
                        </div>
                      </form>

                      <div className="space-y-3">
                        {selectedRecording.feedbackComments.length === 0 ? (
                          <p className="text-xs text-slate-500 text-center py-6">
                            Chưa có góp ý chuyên môn nào cho buổi học này.
                          </p>
                        ) : (
                          selectedRecording.feedbackComments.map((fb) => (
                            <div
                              key={fb.id}
                              className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-1.5"
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setActiveStartSec(fb.seconds);
                                      setActiveTab('watch');
                                    }}
                                    className="px-2 py-0.5 bg-rose-50 border border-rose-200 text-[#C8102E] font-mono font-bold rounded hover:bg-[#C8102E] hover:text-white"
                                  >
                                    @{fb.timeLabel}
                                  </button>
                                  <strong className="text-[#0F2D52]">{fb.authorName}</strong>
                                </div>
                                <span className="text-[11px] text-slate-400">
                                  {new Date(fb.createdAt).toLocaleDateString('vi-VN')}
                                </span>
                              </div>
                              <p className="text-sm text-slate-800">{fb.text}</p>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}

                  {/* TAB 4: AI 9:16 SHORT CLIPS STUDIO + CLOUDFLARE R2 ZALO 3-TIER DIGEST */}
                  {activeTab === 'ai_clips_r2' && (
                    <div className="p-5">
                      <AiShortClipAndZaloDigestPanel
                        defaultRecordingId={selectedRecording.id}
                        defaultRecordingTitle={selectedRecording.title}
                        defaultSubjectTopic={selectedRecording.subjectTopic}
                        defaultTeacherName={selectedRecording.teacherName}
                        defaultTimelineNotes={editChapters
                          .map((c) => `${c.timeLabel} — ${c.topicTitle}: ${c.summaryVi}`)
                          .join('\n')}
                      />
                    </div>
                  )}
                </div>

                {/* 3-TIER EXPLANATION ENGINE RIGHT BELOW EVERY CLASS RECORDING */}
                <ThreeTierExplanationPanel
                  targetType="recording"
                  targetId={selectedRecording.id}
                  targetTitle={selectedRecording.title}
                  contextExcerpt={`${selectedRecording.subjectTopic}\n${selectedRecording.youtubeDescription}\n${editChapters
                    .map((c) => `${c.timeLabel} ${c.topicTitle}: ${c.summaryVi}`)
                    .join('\n')}`}
                  defaultSectionOrTimestamp={`Mốc ${formatSecondsToTimeLabel(activeStartSec)}`}
                  currentUserName={currentUserName || 'Học viên TKS'}
                  currentUserEmail={currentUserEmail}
                  currentUserRole={
                    currentUserRole === 'admin' ? 'teacher' : currentUserRole
                  }
                />
              </>
            )}
          </section>
        </div>
      </main>

      {/* Create New Class Recording Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateRecording}
            className="bg-white rounded-xl border border-slate-200 max-w-xl w-full p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-base font-bold text-[#0F2D52] flex items-center gap-2">
                <Video className="w-5 h-5 text-[#C8102E]" />
                Lưu Buổi Học Mới vào Kho Lưu Trữ
              </h3>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="text-xs font-bold text-slate-500 hover:text-slate-900"
              >
                Đóng
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Tiêu đề buổi học *</label>
                <input
                  type="text"
                  required
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="VD: Buổi 15 · Lớp 8A: Tháo gỡ Phương trình chứa ẩn ở mẫu"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Tên lớp học</label>
                  <input
                    type="text"
                    value={newClassGroup}
                    onChange={(e) => setNewClassGroup(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Khối lớp</label>
                  <select
                    value={newGrade}
                    onChange={(e) => setNewGrade(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    {[
                      'Lớp 4',
                      'Lớp 5',
                      'Lớp 6',
                      'Lớp 7',
                      'Lớp 8',
                      'Lớp 9',
                      'Lớp 10',
                      'Lớp 11',
                      'Lớp 12',
                      'Liên cấp (Lớp 4–12)',
                    ].map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Giáo viên phụ trách</label>
                  <input
                    type="text"
                    value={newTeacherName}
                    onChange={(e) => setNewTeacherName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Thời lượng (phút)</label>
                  <input
                    type="number"
                    min={5}
                    max={240}
                    value={newDuration}
                    onChange={(e) => setNewDuration(Number(e.target.value))}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Chủ đề trọng tâm</label>
                <input
                  type="text"
                  value={newTopic}
                  onChange={(e) => setNewTopic(e.target.value)}
                  placeholder="VD: Phương trình bậc nhất & Hàm số tuyến tính"
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Link YouTube / Video (nếu đã có)
                  </label>
                  <input
                    type="url"
                    value={newVideoUrl}
                    onChange={(e) => setNewVideoUrl(e.target.value)}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Tên file video trên máy (cho Browser Agent)
                  </label>
                  <input
                    type="text"
                    value={newLocalFileName}
                    onChange={(e) => setNewLocalFileName(e.target.value)}
                    placeholder="TKS_Lop8A_Buoi15.mp4"
                    className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Tóm tắt diễn tiến buổi học (AI dùng để tạo SEO & Timeline)
                </label>
                <textarea
                  rows={3}
                  value={newSessionNotes}
                  onChange={(e) => setNewSessionNotes(e.target.value)}
                  placeholder="Liệt kê nhanh các bài toán đã chữa, khó khăn học sinh gặp và cách tháo gỡ..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-md"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold text-white bg-[#C8102E] hover:bg-[#A60D26] rounded-md flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                Lưu & Mở Trạm AI YouTube SEO
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
