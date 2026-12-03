import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookMarked,
  Camera,
  CameraOff,
  CheckCircle2,
  Cloud,
  Download,
  ExternalLink,
  EyeOff,
  Mic,
  MicOff,
  MonitorUp,
  Plus,
  Radio,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import type { LivePublicSharePolicy } from '../types/zpdWhiteboard';

export interface BroadcastMediaSource {
  id: string;
  role: 'teacher' | 'student' | 'parent' | 'principal';
  displayName: string;
  stream: MediaStream;
}

interface WhipLiveStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  teacherName: string;
  initialTitle: string;
  initialGradeLabel: string;
  initialSharePolicy: LivePublicSharePolicy;
  participantSources?: BroadcastMediaSource[];
  onSyncClassroomBroadcast?: (patch: {
    livestreamActive?: boolean;
    publicSharePolicy?: LivePublicSharePolicy;
    hideStudentsInLivestream?: boolean;
    youtubeLiveUrl?: string;
    facebookLiveUrl?: string;
    cloudflareHlsUrl?: string;
  }) => void;
  onOpenPublicWatchPage?: () => void;
}

/**
 * Hard media privacy filter executed BEFORE canvas compositor captureStream() and WHIP encoding.
 * When `hideStudentsEnforced` is true, strips all student/parent streams and display names at source.
 */
export function filterCompositorSourcesForPrivacy(
  sources: BroadcastMediaSource[] | undefined,
  hideStudentsEnforced: boolean
): BroadcastMediaSource[] {
  if (!Array.isArray(sources) || sources.length === 0) return [];
  if (!hideStudentsEnforced) return sources;
  return sources.filter((src) => src.role === 'teacher');
}

type SimulcastPlatform = 'youtube' | 'facebook' | 'tiktok' | 'custom_rtmp';

interface SimulcastOutputItem {
  uid: string;
  platform: SimulcastPlatform;
  label: string;
  rtmpUrl: string;
  enabled: boolean;
  publicUrl: string;
  maskedKeyHint: string;
  syncedToCloudflare: boolean;
}

interface MediaConfigPayload {
  ids?: {
    liveInputName?: string;
    liveInputUid?: string;
    playbackUrls?: {
      hlsUrl?: string;
      whepUrl?: string;
      iframeUrl?: string;
      thumbnailUrl?: string;
    };
  };
  services?: {
    streamLiveWhip?: { configured?: boolean };
    streamOutputsApi?: { configured?: boolean };
  };
  settings?: {
    videoQuality?: '720p30' | '1080p30';
    autoHideStudents?: boolean;
    autoArchiveVod?: boolean;
    publicChannelLinks?: {
      youtube?: string;
      facebook?: string;
      tiktok?: string;
      zalo?: string;
    };
    outputs?: SimulcastOutputItem[];
  };
}

const PLATFORM_LABELS: Record<SimulcastPlatform, string> = {
  youtube: 'YouTube Live',
  facebook: 'Facebook Live',
  tiktok: 'TikTok Live',
  custom_rtmp: 'RTMPS Tùy chỉnh',
};

export function WhipLiveStudioModal({
  isOpen,
  onClose,
  teacherName,
  initialTitle,
  initialGradeLabel,
  initialSharePolicy,
  participantSources,
  onSyncClassroomBroadcast,
  onOpenPublicWatchPage,
}: WhipLiveStudioModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const whipPcRef = useRef<RTCPeerConnection | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);

  const [lessonTitle, setLessonTitle] = useState(
    initialTitle || 'Lớp Học 4 Bảng ZPD · Bản chất Hàm số & Đồ thị'
  );
  const [tickerText, setTickerText] = useState(
    'Toán Học Khai Sáng · Phương pháp Vùng Phát Triển Gần (ZPD) · Học thử & Test trình độ tại toankhaisang.app'
  );
  const [sharePolicy, setSharePolicy] = useState<LivePublicSharePolicy>(
    initialSharePolicy === 'locked' ? 'public_affiliate' : initialSharePolicy
  );
  const [hideStudentsMask, setHideStudentsMask] = useState(true);
  const [pipCorner, setPipCorner] = useState<'bottom-right' | 'top-right' | 'hidden'>('bottom-right');
  const [videoQuality, setVideoQuality] = useState<'720p30' | '1080p30'>('720p30');

  // Cloudflare Stream Live Input & Multi-Platform Simulcast Outputs
  const [liveInputName, setLiveInputName] = useState('toan-khai-sang-live');
  const [playbackUrls, setPlaybackUrls] = useState<{ hlsUrl: string; iframeUrl: string }>({
    hlsUrl: '',
    iframeUrl: '',
  });
  const [publicLinks, setPublicLinks] = useState({ youtube: '', facebook: '', tiktok: '' });
  const [outputs, setOutputs] = useState<SimulcastOutputItem[]>([]);
  const [showAddOutput, setShowAddOutput] = useState(false);
  const [newPlatform, setNewPlatform] = useState<SimulcastPlatform>('youtube');
  const [newLabel, setNewLabel] = useState('YouTube Chính · Toán Học Khai Sáng');
  const [newRtmpUrl, setNewRtmpUrl] = useState('');
  const [newStreamKey, setNewStreamKey] = useState('');
  const [newPublicUrl, setNewPublicUrl] = useState('');
  const [outputBusy, setOutputBusy] = useState(false);

  const [screenActive, setScreenActive] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [liveMode, setLiveMode] = useState<'idle' | 'whip_cloudflare' | 'local_studio_recorder'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);
  const [uploadedR2Url, setUploadedR2Url] = useState<string | null>(null);
  const [r2Uploading, setR2Uploading] = useState(false);
  const [savingVod, setSavingVod] = useState(false);
  const [vodSavedId, setVodSavedId] = useState<string | null>(null);

  const canvasW = videoQuality === '1080p30' ? 1920 : 1280;
  const canvasH = videoQuality === '1080p30' ? 1080 : 720;

  // Load real Cloudflare Stream media config & simulcast outputs when studio opens
  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    void fetch('/api/cloudflare/media/config')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: MediaConfigPayload | null) => {
        if (!active || !data) return;
        if (data.ids?.liveInputName) setLiveInputName(data.ids.liveInputName);
        if (data.ids?.playbackUrls) {
          setPlaybackUrls({
            hlsUrl: data.ids.playbackUrls.hlsUrl || '',
            iframeUrl: data.ids.playbackUrls.iframeUrl || '',
          });
        }
        if (data.settings?.videoQuality) setVideoQuality(data.settings.videoQuality);
        if (typeof data.settings?.autoHideStudents === 'boolean') {
          setHideStudentsMask(data.settings.autoHideStudents);
        }
        if (data.settings?.publicChannelLinks) {
          setPublicLinks({
            youtube: data.settings.publicChannelLinks.youtube || '',
            facebook: data.settings.publicChannelLinks.facebook || '',
            tiktok: data.settings.publicChannelLinks.tiktok || '',
          });
        }
        if (Array.isArray(data.settings?.outputs)) {
          setOutputs(data.settings.outputs);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isOpen]);

  const stopAll = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    mediaRecorderRef.current = null;
    if (whipPcRef.current) {
      whipPcRef.current.close();
      whipPcRef.current = null;
    }
    screenStreamRef.current?.getTracks().forEach((t) => t.stop());
    screenStreamRef.current = null;
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current = null;
    setScreenActive(false);
    setCamActive(false);
    setMicActive(false);
    setIsLive(false);
    setLiveMode('idle');
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopAll();
    }
    return () => {
      stopAll();
    };
  }, [isOpen, stopAll]);

  useEffect(() => {
    if (!isLive) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isLive]);

  // Composite Canvas 30fps loop (Board + Teacher PiP + Privacy Mask + Ticker)
  useEffect(() => {
    if (!isOpen) return;
    let mounted = true;

    const drawFrame = () => {
      if (!mounted) return;
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        if (ctx) {
          const W = canvas.width;
          const H = canvas.height;
          const scale = W / 1280;
          ctx.fillStyle = '#0F2D52';
          ctx.fillRect(0, 0, W, H);

          const contentTop = Math.round(64 * scale);
          const footerH = Math.round(50 * scale);
          const contentH = H - contentTop - footerH;
          const sv = screenVideoRef.current;

          if (sv && screenStreamRef.current && sv.readyState >= 2) {
            ctx.drawImage(sv, 0, contentTop, W, contentH);
          } else {
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(Math.round(24 * scale), contentTop + Math.round(12 * scale), W - Math.round(48 * scale), contentH - Math.round(24 * scale));
            ctx.strokeStyle = '#CBD5E1';
            ctx.lineWidth = 1;
            const step = Math.round(40 * scale);
            for (let gx = Math.round(48 * scale); gx < W - Math.round(48 * scale); gx += step) {
              ctx.beginPath();
              ctx.moveTo(gx, contentTop + Math.round(12 * scale));
              ctx.lineTo(gx, contentTop + contentH - Math.round(12 * scale));
              ctx.stroke();
            }
            ctx.fillStyle = '#0F2D52';
            ctx.font = `bold ${Math.round(34 * scale)}px Inter, sans-serif`;
            ctx.fillText(lessonTitle.slice(0, 56), Math.round(60 * scale), contentTop + Math.round(110 * scale));
            ctx.fillStyle = '#475569';
            ctx.font = `${Math.round(22 * scale)}px Inter, sans-serif`;
            ctx.fillText(
              `Giảng viên: ${teacherName} · ${initialGradeLabel}`,
              Math.round(60 * scale),
              contentTop + Math.round(158 * scale)
            );
            ctx.fillStyle = '#C8102E';
            ctx.font = `bold ${Math.round(20 * scale)}px monospace`;
            ctx.fillText(
              'Bấm "Chọn Bảng Toán / Màn hình" để phát trực tiếp 4 bảng ZPD ra đa nền tảng',
              Math.round(60 * scale),
              contentTop + Math.round(230 * scale)
            );
            ctx.fillStyle = '#0F766E';
            ctx.font = `${Math.round(18 * scale)}px Inter, sans-serif`;
            ctx.fillText(
              '✓ Tự động ẩn camera & họ tên học sinh · Tự động lưu bài giảng VOD về Kho Video',
              Math.round(60 * scale),
              contentTop + Math.round(285 * scale)
            );
          }

          // Top Brand Bar
          ctx.fillStyle = '#0F2D52';
          ctx.fillRect(0, 0, W, contentTop);
          ctx.fillStyle = isLive ? '#C8102E' : '#334155';
          ctx.fillRect(Math.round(20 * scale), Math.round(16 * scale), Math.round(126 * scale), Math.round(32 * scale));
          ctx.fillStyle = '#FFFFFF';
          ctx.font = `bold ${Math.round(16 * scale)}px monospace`;
          ctx.fillText(isLive ? '● TRỰC TIẾP' : 'CHỜ PHÁT', Math.round(34 * scale), Math.round(38 * scale));

          ctx.fillStyle = '#FFFFFF';
          ctx.font = `bold ${Math.round(20 * scale)}px Inter, sans-serif`;
          ctx.fillText(`TOÁN HỌC KHAI SÁNG · ${lessonTitle.slice(0, 44)}`, Math.round(164 * scale), Math.round(39 * scale));

          if (hideStudentsMask) {
            ctx.fillStyle = '#065F46';
            ctx.fillRect(W - Math.round(252 * scale), Math.round(16 * scale), Math.round(232 * scale), Math.round(32 * scale));
            ctx.fillStyle = '#ECFDF5';
            ctx.font = `bold ${Math.round(13 * scale)}px Inter, sans-serif`;
            ctx.fillText('ĐÃ ẨN MẶT & TÊN HỌC SINH', W - Math.round(234 * scale), Math.round(37 * scale));
          }

          // Teacher Camera PiP Overlay
          const cv = camVideoRef.current;
          if (pipCorner !== 'hidden' && cv && camStreamRef.current && cv.readyState >= 2) {
            const pw = Math.round(256 * scale);
            const ph = Math.round(144 * scale);
            const px = W - pw - Math.round(24 * scale);
            const py =
              pipCorner === 'top-right'
                ? contentTop + Math.round(20 * scale)
                : H - footerH - ph - Math.round(18 * scale);
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(px - 3, py - 3, pw + 6, ph + 6);
            ctx.drawImage(cv, px, py, pw, ph);
            ctx.fillStyle = 'rgba(15,45,82,0.85)';
            ctx.fillRect(px, py + ph - Math.round(26 * scale), pw, Math.round(26 * scale));
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `bold ${Math.round(13 * scale)}px Inter, sans-serif`;
            ctx.fillText(teacherName, px + Math.round(10 * scale), py + ph - Math.round(8 * scale));
          }

          // Bottom Ticker Bar
          ctx.fillStyle = '#0A203C';
          ctx.fillRect(0, H - footerH, W, footerH);
          ctx.fillStyle = '#F8FAFC';
          ctx.font = `600 ${Math.round(17 * scale)}px Inter, sans-serif`;
          ctx.fillText(tickerText.slice(0, 96), Math.round(24 * scale), H - Math.round(19 * scale));
        }
      }
      rafRef.current = requestAnimationFrame(drawFrame);
    };

    rafRef.current = requestAnimationFrame(drawFrame);
    return () => {
      mounted = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isOpen, lessonTitle, teacherName, initialGradeLabel, tickerText, isLive, hideStudentsMask, pipCorner, canvasW, canvasH]);

  const toggleScreenCapture = async () => {
    if (screenActive) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 30, width: { ideal: canvasW }, height: { ideal: canvasH } },
        audio: false,
      });
      screenStreamRef.current = stream;
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = stream;
        await screenVideoRef.current.play().catch(() => {});
      }
      stream.getVideoTracks()[0]?.addEventListener('ended', () => {
        screenStreamRef.current = null;
        setScreenActive(false);
      });
      setScreenActive(true);
    } catch {
      setStatusNotice('Không thể chia sẻ màn hình (trình duyệt từ chối hoặc chưa cấp quyền).');
    }
  };

  const toggleCamera = async () => {
    if (camActive) {
      camStreamRef.current?.getTracks().forEach((t) => t.stop());
      camStreamRef.current = null;
      setCamActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 }, frameRate: 24 },
        audio: false,
      });
      camStreamRef.current = stream;
      if (camVideoRef.current) {
        camVideoRef.current.srcObject = stream;
        await camVideoRef.current.play().catch(() => {});
      }
      setCamActive(true);
    } catch {
      setStatusNotice('Không mở được Camera Giáo viên (kiểm tra quyền Camera của trình duyệt).');
    }
  };

  const toggleMic = async () => {
    if (micActive) {
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
      setMicActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      micStreamRef.current = stream;
      setMicActive(true);
    } catch {
      setStatusNotice('Không mở được Micro (kiểm tra quyền Micro của trình duyệt).');
    }
  };

  const handleAddOutput = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStreamKey.trim()) return;
    setOutputBusy(true);
    setStatusNotice(null);
    try {
      const res = await fetch('/api/cloudflare/stream/outputs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: newPlatform,
          label: newLabel.trim() || PLATFORM_LABELS[newPlatform],
          rtmpUrl: newRtmpUrl.trim() || undefined,
          streamKey: newStreamKey.trim(),
          publicUrl: newPublicUrl.trim() || undefined,
          enabled: true,
        }),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setOutputs(Array.isArray(json.outputs) ? json.outputs : []);
        setNewStreamKey('');
        setNewRtmpUrl('');
        setShowAddOutput(false);
        setStatusNotice(
          json.warning || `Đã thêm kênh phát ${PLATFORM_LABELS[newPlatform]} vào Cloudflare Stream Simulcast.`
        );
      } else {
        setStatusNotice(json.error || 'Không thể thêm kênh phát đa nền tảng (cần đăng nhập quyền Giáo viên/Admin).');
      }
    } catch {
      setStatusNotice('Lỗi mạng khi thêm kênh phát đa nền tảng.');
    } finally {
      setOutputBusy(false);
    }
  };

  const handleToggleOutput = async (uid: string, enabled: boolean) => {
    setOutputBusy(true);
    try {
      const res = await fetch(`/api/cloudflare/stream/outputs/${encodeURIComponent(uid)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ enabled }),
      });
      const json = await res.json();
      if (res.ok && json.ok && Array.isArray(json.outputs)) {
        setOutputs(json.outputs);
      } else if (json.error) {
        setStatusNotice(json.error);
      }
    } finally {
      setOutputBusy(false);
    }
  };

  const handleDeleteOutput = async (uid: string) => {
    setOutputBusy(true);
    try {
      const res = await fetch(`/api/cloudflare/stream/outputs/${encodeURIComponent(uid)}`, {
        method: 'DELETE',
      });
      const json = await res.json();
      if (res.ok && json.ok && Array.isArray(json.outputs)) {
        setOutputs(json.outputs);
      }
    } finally {
      setOutputBusy(false);
    }
  };

  const handleStartBroadcast = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setStatusNotice(null);
    setRecordedBlobUrl(null);
    setUploadedR2Url(null);
    setVodSavedId(null);
    setElapsedSec(0);

    const ytOut = outputs.find((o) => o.platform === 'youtube' && o.enabled && o.publicUrl);
    const fbOut = outputs.find((o) => o.platform === 'facebook' && o.enabled && o.publicUrl);
    const ttOut = outputs.find((o) => o.platform === 'tiktok' && o.enabled && o.publicUrl);

    // 1. Update public live session state & classroom WebSocket governance
    await fetch('/api/live-suite/session', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: lessonTitle,
        teacherName,
        gradeLabel: initialGradeLabel,
        isLive: true,
        hideStudentsEnforced: hideStudentsMask,
        sharePolicy,
        playbackHlsUrl: playbackUrls.hlsUrl || undefined,
        playbackIframeUrl: playbackUrls.iframeUrl || undefined,
        youtubeLiveUrl: ytOut?.publicUrl || publicLinks.youtube || undefined,
        facebookLiveUrl: fbOut?.publicUrl || publicLinks.facebook || undefined,
        tiktokLiveUrl: ttOut?.publicUrl || publicLinks.tiktok || undefined,
      }),
    }).catch(() => {});

    onSyncClassroomBroadcast?.({
      livestreamActive: true,
      publicSharePolicy: sharePolicy,
      hideStudentsInLivestream: hideStudentsMask,
      youtubeLiveUrl: ytOut?.publicUrl || publicLinks.youtube || undefined,
      facebookLiveUrl: fbOut?.publicUrl || publicLinks.facebook || undefined,
      cloudflareHlsUrl: playbackUrls.hlsUrl || undefined,
    });

    // 2. Hard compositor-level privacy isolation BEFORE captureStream() and WHIP encoding:
    // Filter out every student video/audio track and display name from allowed broadcast sources.
    const allowedParticipantSources = filterCompositorSourcesForPrivacy(
      participantSources,
      hideStudentsMask
    );
    const blockedStudentCount = Math.max(
      0,
      (participantSources?.length ?? 0) - allowedParticipantSources.length
    );

    const compositeStream = canvas.captureStream(30);
    // Attach strictly teacher microphone audio; never attach student audio tracks when hideStudentsMask is true.
    if (micStreamRef.current) {
      micStreamRef.current.getAudioTracks().forEach((track) => {
        if (track.readyState === 'live') {
          compositeStream.addTrack(track);
        }
      });
    }
    for (const src of allowedParticipantSources) {
      if (hideStudentsMask && src.role !== 'teacher') continue;
      src.stream.getAudioTracks().forEach((track) => {
        if (track.readyState === 'live' && !compositeStream.getTracks().some((t) => t.id === track.id)) {
          compositeStream.addTrack(track);
        }
      });
    }

    // 3. Start local WebM recording simultaneously as backup archive
    try {
      recordedChunksRef.current = [];
      const rec = new MediaRecorder(compositeStream, {
        mimeType: MediaRecorder.isTypeSupported('video/webm;codecs=vp9,opus')
          ? 'video/webm;codecs=vp9,opus'
          : 'video/webm',
      });
      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        if (recordedChunksRef.current.length > 0) {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          setRecordedBlobUrl(URL.createObjectURL(blob));
        }
      };
      rec.start(1000);
      mediaRecorderRef.current = rec;
    } catch {
      // MediaRecorder optional fallback
    }

    // 4. Fetch Managed TURN credentials + execute RFC 9725 WHIP handshake via Edge proxy
    try {
      let iceServers: RTCIceServer[] = [{ urls: 'stun:stun.cloudflare.com:3478' }];
      const turnRes = await fetch('/api/cloudflare/turn/credentials', { method: 'POST' }).catch(() => null);
      if (turnRes?.ok) {
        const turnJson = await turnRes.json().catch(() => null);
        if (Array.isArray(turnJson?.iceServers) && turnJson.iceServers.length > 0) {
          iceServers = turnJson.iceServers;
        }
      }

      const pc = new RTCPeerConnection({ iceServers });
      compositeStream.getTracks().forEach((track) => pc.addTrack(track, compositeStream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const resp = await fetch('/api/live-suite/whip/proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sdpOffer: offer.sdp,
          hideStudentsEnforced: hideStudentsMask,
          filteredStudentSourcesCount: blockedStudentCount,
        }),
      });
      const json = await resp.json();
      if (json.ok && json.sdpAnswer) {
        await pc.setRemoteDescription({ type: 'answer', sdp: json.sdpAnswer });
        whipPcRef.current = pc;
        if (json.playbackUrls?.hlsUrl || json.playbackUrls?.iframeUrl) {
          setPlaybackUrls({
            hlsUrl: json.playbackUrls.hlsUrl || playbackUrls.hlsUrl,
            iframeUrl: json.playbackUrls.iframeUrl || playbackUrls.iframeUrl,
          });
        }
        setLiveMode('whip_cloudflare');
        setIsLive(true);
        const activeCount = outputs.filter((o) => o.enabled).length;
        setStatusNotice(
          activeCount > 0
            ? `Đang phát trực tiếp WHIP lên ${liveInputName} và đẩy đồng thời tới ${activeCount} kênh Simulcast (YouTube · Facebook · TikTok) + Tự động lưu VOD!`
            : `Đang phát trực tiếp WHIP lên Cloudflare Stream (${liveInputName}) + Tự động lưu VOD.`
        );
        return;
      }
      pc.close();
      setLiveMode('local_studio_recorder');
      setIsLive(true);
      setStatusNotice(
        json.error ||
          'Đang chạy chế độ Studio Ghi hình & Lưu R2 dự phòng (nạp CLOUDFLARE_STREAM_WHIP_URL vào Worker Secrets để bật phát WHIP trực tiếp).'
      );
    } catch {
      setLiveMode('local_studio_recorder');
      setIsLive(true);
      setStatusNotice(
        `Đang ghi hình luồng ghép ${canvasW}×${canvasH} trực tiếp trong trình duyệt & cập nhật Trang Xem Live Công Khai.`
      );
    }
  };

  const handleStopBroadcast = async () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    if (whipPcRef.current) {
      whipPcRef.current.close();
      whipPcRef.current = null;
    }
    setIsLive(false);
    setLiveMode('idle');
    await fetch('/api/live-suite/session', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isLive: false }),
    }).catch(() => {});
    onSyncClassroomBroadcast?.({ livestreamActive: false });
    setStatusNotice(
      'Đã dừng phát sóng. Nếu dùng Cloudflare Stream WHIP, bản VOD sẽ tự lưu qua Webhook; Thầy cũng có thể bấm "Lưu ngay vào Kho Video" hoặc đẩy bản WebM lên Cloudflare R2.'
    );
  };

  const handleUploadWebmToR2 = async (): Promise<string | null> => {
    if (!recordedBlobUrl) return null;
    setR2Uploading(true);
    try {
      const blob = await fetch(recordedBlobUrl).then((r) => r.blob());
      const form = new FormData();
      const fileName = `whip-live-${Date.now()}.webm`;
      form.append('file', new File([blob], fileName, { type: 'video/webm' }));
      form.append('folder', 'recordings');

      const uploadResp = await fetch('/api/upload', {
        method: 'POST',
        body: form,
      });
      const uploadJson = await uploadResp.json().catch(() => ({}));
      if (uploadResp.ok && uploadJson.ok && uploadJson.url) {
        setUploadedR2Url(uploadJson.url);
        setStatusNotice(`Đã tải bản ghi WebM lên Cloudflare R2 (0đ băng thông): ${uploadJson.url}`);
        return String(uploadJson.url);
      }
      setStatusNotice(
        uploadJson.error || 'Chưa tải được lên R2 (cần đăng nhập quyền Giáo viên/Admin). Thầy có thể tải file WebM về máy.'
      );
      return null;
    } catch {
      setStatusNotice('Không thể tải lên R2 lúc này; Thầy có thể tải trực tiếp file WebM về máy.');
      return null;
    } finally {
      setR2Uploading(false);
    }
  };

  const handleSaveToRecordingsLibrary = async () => {
    setSavingVod(true);
    try {
      let videoUrl = uploadedR2Url || playbackUrls.iframeUrl || playbackUrls.hlsUrl || '';
      if (!videoUrl && recordedBlobUrl) {
        const r2Url = await handleUploadWebmToR2();
        if (r2Url) videoUrl = r2Url;
      }
      const ytOut = outputs.find((o) => o.platform === 'youtube' && o.publicUrl);
      const fbOut = outputs.find((o) => o.platform === 'facebook' && o.publicUrl);
      const resp = await fetch('/api/recordings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: lessonTitle,
          className: initialGradeLabel,
          teacherName,
          videoUrl: videoUrl || ytOut?.publicUrl || publicLinks.youtube || 'https://toankhaisang.app/#live',
          hlsUrl: playbackUrls.hlsUrl || undefined,
          iframeUrl: playbackUrls.iframeUrl || undefined,
          youtubeUrl: ytOut?.publicUrl || publicLinks.youtube || undefined,
          facebookUrl: fbOut?.publicUrl || publicLinks.facebook || undefined,
          durationSec: elapsedSec,
          status: 'published',
          source: uploadedR2Url ? 'cloudflare_r2_studio' : 'cloudflare_stream_whip',
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (resp.ok && json.ok) {
        setVodSavedId(String(json.id || 'saved'));
        setStatusNotice('Đã lưu bài giảng vào Kho Video (#recordings) & Cổng Học Tập (#hoc-tap) để học sinh xem lại ngay!');
      } else {
        setStatusNotice(json.error || 'Không thể lưu vào Kho Video (kiểm tra quyền Giáo viên/Admin).');
      }
    } catch {
      setStatusNotice('Lỗi mạng khi lưu bài giảng vào Kho Video.');
    } finally {
      setSavingVod(false);
    }
  };

  if (!isOpen) return null;

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Phòng Phát Live 1-Chạm Chuẩn WHIP Đa Nền Tảng"
      className="fixed inset-0 z-50 bg-[#0F2D52]/75 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      <video ref={screenVideoRef} muted playsInline className="hidden" />
      <video ref={camVideoRef} muted playsInline className="hidden" />

      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-6xl max-h-[94dvh] flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="bg-[#0F2D52] text-white px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-sky-200">
              <Radio className="w-3.5 h-3.5 text-[#F87171]" aria-hidden="true" />
              <span>CLOUDFLARE STREAM WHIP · {liveInputName}</span>
              {isLive && (
                <span className="px-2 py-0.5 rounded bg-[#C8102E] text-white font-bold tabular-nums">
                  LIVE · {formatTimer(elapsedSec)}
                </span>
              )}
            </div>
            <h2 className="text-sm sm:text-base font-bold truncate mt-0.5">
              Phòng Phát Live Đa Nền Tảng (YouTube · Facebook · TikTok · Auto-VOD)
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng phòng phát Live"
            className="min-h-[40px] min-w-[40px] rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#F8FAFC]">
          {/* Left 7 cols: 16:9 Live Composite Canvas Monitor */}
          <div className="lg:col-span-7 space-y-3">
            <div className="bg-[#0A203C] rounded-xl overflow-hidden border border-slate-300">
              <canvas
                ref={canvasRef}
                width={canvasW}
                height={canvasH}
                className="w-full h-auto block aspect-video"
              />
            </div>

            {/* Source Capture Toolbar */}
            <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleScreenCapture()}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    screenActive
                      ? 'bg-emerald-700 text-white'
                      : 'bg-[#0F2D52] hover:bg-[#163B6B] text-white'
                  }`}
                >
                  <MonitorUp className="w-4 h-4" aria-hidden="true" />
                  <span>{screenActive ? 'Đang quay Bảng Toán' : 'Chọn Bảng Toán / Màn hình'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleCamera()}
                  className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    camActive
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-slate-300 bg-white text-[#0F2D52]'
                  }`}
                >
                  {camActive ? <Camera className="w-4 h-4" /> : <CameraOff className="w-4 h-4" />}
                  <span>{camActive ? 'Tắt Cam Thầy' : 'Ghép Cam Thầy (PiP)'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleMic()}
                  className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    micActive
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-slate-300 bg-white text-[#0F2D52]'
                  }`}
                >
                  {micActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                  <span>{micActive ? 'Micro Đang Thu' : 'Bật Micro Giảng'}</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <select
                  aria-label="Độ phân giải phát sóng"
                  value={videoQuality}
                  disabled={isLive}
                  onChange={(e) => setVideoQuality(e.target.value as '720p30' | '1080p30')}
                  className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52] bg-white disabled:opacity-60"
                >
                  <option value="720p30">720p · 30fps (Mượt)</option>
                  <option value="1080p30">1080p · 30fps (Sắc nét)</option>
                </select>
                <select
                  aria-label="Vị trí Camera Giáo viên"
                  value={pipCorner}
                  onChange={(e) =>
                    setPipCorner(e.target.value as 'bottom-right' | 'top-right' | 'hidden')
                  }
                  className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52] bg-white"
                >
                  <option value="bottom-right">Cam: Dưới phải</option>
                  <option value="top-right">Cam: Trên phải</option>
                  <option value="hidden">Ẩn Cam Thầy</option>
                </select>
              </div>
            </div>

            {statusNotice && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-[#0F2D52] flex items-start gap-2">
                <Cloud className="w-4 h-4 text-[#0F2D52] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{statusNotice}</span>
              </div>
            )}

            {!isLive && (recordedBlobUrl || elapsedSec > 0) && (
              <div className="bg-white border border-emerald-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-emerald-900 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                  <span>
                    {vodSavedId
                      ? 'Bài giảng đã xuất bản lên Kho Video (#recordings) & Cổng Học Tập!'
                      : `Đã sẵn sàng lưu bản phát lại (${canvasW}×${canvasH}) cho học sinh xem lại!`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {recordedBlobUrl && (
                    <a
                      href={recordedBlobUrl}
                      download={`toankhaisang-live-${Date.now()}.webm`}
                      className="min-h-[36px] px-3 rounded-lg border border-slate-300 text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Tải WebM</span>
                    </a>
                  )}
                  {recordedBlobUrl && !uploadedR2Url && (
                    <button
                      type="button"
                      disabled={r2Uploading}
                      onClick={() => void handleUploadWebmToR2()}
                      className="min-h-[36px] px-3 rounded-lg border border-[#0F2D52] text-[#0F2D52] hover:bg-slate-50 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{r2Uploading ? 'Đang tải R2...' : 'Đẩy lên Cloudflare R2'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={savingVod || Boolean(vodSavedId)}
                    onClick={() => void handleSaveToRecordingsLibrary()}
                    className="min-h-[36px] px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-60 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {vodSavedId
                        ? 'Đã lưu vào Kho Video'
                        : savingVod
                          ? 'Đang lưu...'
                          : 'Lưu vào Kho Video (#recordings)'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right 5 cols: Multi-Platform Simulcast Outputs & 1-Click Launch */}
          <div className="lg:col-span-5 space-y-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#0F2D52]">Tiêu đề buổi Livestream</label>
                <input
                  type="text"
                  value={lessonTitle}
                  onChange={(e) => setLessonTitle(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-bold text-[#0F2D52]">Dải chữ chạy chân trang</label>
                <input
                  type="text"
                  value={tickerText}
                  onChange={(e) => setTickerText(e.target.value)}
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52]"
                />
              </div>

              {/* Multi-Platform Simulcast Outputs List */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F2D52]">
                    Kênh Simulcast Đa Nền Tảng ({outputs.filter((o) => o.enabled).length}/{outputs.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowAddOutput((v) => !v)}
                    className="text-[11px] font-bold text-[#C8102E] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{showAddOutput ? 'Đóng' : 'Thêm YT / FB / TikTok'}</span>
                  </button>
                </div>

                {showAddOutput && (
                  <form
                    onSubmit={(e) => void handleAddOutput(e)}
                    className="p-2.5 rounded-lg bg-[#F8FAFC] border border-slate-200 space-y-2"
                  >
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newPlatform}
                        onChange={(e) => {
                          const p = e.target.value as SimulcastPlatform;
                          setNewPlatform(p);
                          setNewLabel(`${PLATFORM_LABELS[p]} · Toán Học Khai Sáng`);
                        }}
                        className="min-h-[34px] px-2 rounded border border-slate-300 text-xs bg-white text-[#0F2D52]"
                      >
                        <option value="youtube">YouTube Live</option>
                        <option value="facebook">Facebook Live</option>
                        <option value="tiktok">TikTok Live</option>
                        <option value="custom_rtmp">RTMPS Tùy chỉnh</option>
                      </select>
                      <input
                        type="text"
                        value={newLabel}
                        onChange={(e) => setNewLabel(e.target.value)}
                        placeholder="Tên kênh hiển thị"
                        className="min-h-[34px] px-2 rounded border border-slate-300 text-xs bg-white text-[#0F2D52]"
                      />
                    </div>
                    {newPlatform === 'custom_rtmp' && (
                      <input
                        type="text"
                        value={newRtmpUrl}
                        onChange={(e) => setNewRtmpUrl(e.target.value)}
                        placeholder="rtmps://server-url/live/"
                        className="w-full min-h-[34px] px-2 rounded border border-slate-300 text-xs bg-white text-[#0F2D52]"
                      />
                    )}
                    <input
                      type="password"
                      required
                      value={newStreamKey}
                      onChange={(e) => setNewStreamKey(e.target.value)}
                      placeholder="Dán Stream Key (gửi thẳng Cloudflare, không lưu plaintext)"
                      className="w-full min-h-[34px] px-2 rounded border border-slate-300 text-xs bg-white text-[#0F2D52]"
                    />
                    <input
                      type="url"
                      value={newPublicUrl}
                      onChange={(e) => setNewPublicUrl(e.target.value)}
                      placeholder="Link xem công khai (vd: https://youtube.com/@ToanHocKhaiSang)"
                      className="w-full min-h-[34px] px-2 rounded border border-slate-300 text-xs bg-white text-[#0F2D52]"
                    />
                    <button
                      type="submit"
                      disabled={outputBusy || !newStreamKey.trim()}
                      className="w-full min-h-[34px] rounded-md bg-[#0F2D52] hover:bg-[#163B6B] disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
                    >
                      {outputBusy ? 'Đang đồng bộ Cloudflare...' : 'Lưu & Đồng bộ Kênh Simulcast'}
                    </button>
                  </form>
                )}

                {outputs.length === 0 ? (
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    Chưa gắn Stream Key YouTube/Facebook/TikTok. Bấm <strong>"Thêm YT / FB / TikTok"</strong> hoặc
                    cài đặt cố định trong <strong>Backend (#backend → Cloudflare Edge)</strong> để phát 1 chạm ra nhiều nền tảng.
                  </p>
                ) : (
                  <div className="space-y-1.5 max-h-40 overflow-y-auto">
                    {outputs.map((out) => (
                      <div
                        key={out.uid}
                        className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg border border-slate-200 bg-[#F8FAFC] text-xs"
                      >
                        <label className="flex items-center gap-2 min-w-0 cursor-pointer flex-1">
                          <input
                            type="checkbox"
                            disabled={outputBusy}
                            checked={out.enabled}
                            onChange={(e) => void handleToggleOutput(out.uid, e.target.checked)}
                            className="rounded border-slate-300 text-[#0F2D52]"
                          />
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0F2D52] truncate">{out.label}</p>
                            <p className="text-[10px] text-slate-500 font-mono truncate">
                              {PLATFORM_LABELS[out.platform]} · {out.maskedKeyHint} ·{' '}
                              {out.syncedToCloudflare ? 'CF Synced' : 'Local'}
                            </p>
                          </div>
                        </label>
                        <button
                          type="button"
                          disabled={outputBusy}
                          onClick={() => void handleDeleteOutput(out.uid)}
                          aria-label={`Xóa kênh ${out.label}`}
                          className="p-1 text-slate-400 hover:text-[#C8102E] cursor-pointer shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-[#0F2D52]">
                  Quyền chia sẻ & Bảo vệ học sinh
                </label>
                <select
                  value={sharePolicy}
                  onChange={(e) => setSharePolicy(e.target.value as LivePublicSharePolicy)}
                  className="w-full min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52] bg-white"
                >
                  <option value="locked">Khóa chia sẻ (Lớp nội bộ)</option>
                  <option value="public_watch">Mở chia sẻ công khai (Ẩn học sinh)</option>
                  <option value="public_affiliate">Mở chia sẻ + Gắn mã giới thiệu Phụ huynh</option>
                </select>
                <label className="flex items-center gap-2 text-[11px] text-emerald-900 font-medium pt-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hideStudentsMask}
                    onChange={(e) => setHideStudentsMask(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-700"
                  />
                  <EyeOff className="w-3.5 h-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                  <span>Gắn lớp bảo vệ ẩn mặt & tên học sinh trên Livestream</span>
                </label>
              </div>

              {!isLive ? (
                <button
                  type="button"
                  onClick={() => void handleStartBroadcast()}
                  className="w-full min-h-[46px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Radio className="w-4 h-4" aria-hidden="true" />
                  <span>Bắt đầu Phát Live Đa Nền Tảng (WHIP)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleStopBroadcast()}
                  className="w-full min-h-[46px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span className="tabular-nums">Dừng Phát Live ({formatTimer(elapsedSec)})</span>
                </button>
              )}

              {onOpenPublicWatchPage && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPublicWatchPage();
                  }}
                  className="w-full min-h-[40px] px-3 rounded-lg border border-[#0F2D52] text-[#0F2D52] hover:bg-[#0F2D52] hover:text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Mở Trang Xem Live Công Khai (#live)</span>
                </button>
              )}

              <p className="text-[11px] text-slate-500 flex items-start gap-1.5 leading-relaxed">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  {liveMode === 'whip_cloudflare'
                    ? 'Đang phát WebRTC WHIP trực tiếp lên Cloudflare Stream Edge; tự động tách luồng Simulcast & lưu bản xem lại VOD.'
                    : `Chuẩn WHIP ${canvasW}×${canvasH}@30fps không cần OBS; tự động ghi bản sao WebM để lưu R2 & Kho Video.`}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
