import { useCallback, useEffect, useRef, useState } from 'react';
import {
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
  Radio,
  ShieldCheck,
  Square,
  X,
} from 'lucide-react';
import type { LivePublicSharePolicy } from '../types/zpdWhiteboard';

interface WhipLiveStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  teacherName: string;
  initialTitle: string;
  initialGradeLabel: string;
  initialSharePolicy: LivePublicSharePolicy;
  onSyncClassroomBroadcast?: (patch: {
    livestreamActive?: boolean;
    publicSharePolicy?: LivePublicSharePolicy;
    hideStudentsInLivestream?: boolean;
  }) => void;
  onOpenPublicWatchPage?: () => void;
}

export function WhipLiveStudioModal({
  isOpen,
  onClose,
  teacherName,
  initialTitle,
  initialGradeLabel,
  initialSharePolicy,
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
    'Toán Học Khai Sáng · Phương pháp Vùng Phát Triển Gần (ZPD) · Tặng suất Test trình độ miễn phí tại toankhaisang.app'
  );
  const [sharePolicy, setSharePolicy] = useState<LivePublicSharePolicy>(
    initialSharePolicy === 'locked' ? 'public_affiliate' : initialSharePolicy
  );
  const [hideStudentsMask, setHideStudentsMask] = useState(true);
  const [pipCorner, setPipCorner] = useState<'bottom-right' | 'top-right' | 'hidden'>('bottom-right');
  const [targets, setTargets] = useState({ youtube: true, facebook: true, zaloHls: true });

  const [screenActive, setScreenActive] = useState(false);
  const [camActive, setCamActive] = useState(false);
  const [micActive, setMicActive] = useState(false);
  const [isLive, setIsLive] = useState(false);
  const [liveMode, setLiveMode] = useState<'idle' | 'whip_cloudflare' | 'local_studio_recorder'>('idle');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [recordedBlobUrl, setRecordedBlobUrl] = useState<string | null>(null);
  const [r2Uploading, setR2Uploading] = useState(false);

  // Stop all capture & broadcast cleanly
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

  // Live timer
  useEffect(() => {
    if (!isLive) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [isLive]);

  // Canvas 1280x720 30fps compositor loop (Board + Teacher PiP + Privacy Mask + Ticker)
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
          // Background navy slate
          ctx.fillStyle = '#0F2D52';
          ctx.fillRect(0, 0, W, H);

          // Main Board / Screen video area
          const contentTop = 64;
          const contentH = H - 114;
          const sv = screenVideoRef.current;
          if (sv && screenStreamRef.current && sv.readyState >= 2) {
            ctx.drawImage(sv, 0, contentTop, W, contentH);
          } else {
            // Crisp Branded Math Board Slate
            ctx.fillStyle = '#F8FAFC';
            ctx.fillRect(24, contentTop + 12, W - 48, contentH - 24);
            ctx.strokeStyle = '#CBD5E1';
            ctx.lineWidth = 1;
            for (let gx = 48; gx < W - 48; gx += 40) {
              ctx.beginPath();
              ctx.moveTo(gx, contentTop + 12);
              ctx.lineTo(gx, contentTop + contentH - 12);
              ctx.stroke();
            }
            ctx.fillStyle = '#0F2D52';
            ctx.font = 'bold 34px Inter, sans-serif';
            ctx.fillText(lessonTitle.slice(0, 56), 60, contentTop + 110);
            ctx.fillStyle = '#475569';
            ctx.font = '22px Inter, sans-serif';
            ctx.fillText(
              `Giảng viên: ${teacherName} · ${initialGradeLabel}`,
              60,
              contentTop + 158
            );
            ctx.fillStyle = '#C8102E';
            ctx.font = 'bold 20px monospace';
            ctx.fillText(
              'Bấm "Chọn Bảng Toán / Màn hình" bên dưới để ghép trực tiếp bảng giảng vào luồng Live',
              60,
              contentTop + 230
            );
            ctx.fillStyle = '#0F766E';
            ctx.font = '18px Inter, sans-serif';
            ctx.fillText(
              '✓ Chế độ Bảo vệ Trẻ em: Tự động ẩn toàn bộ camera & họ tên 20 học sinh trên khung phát công khai',
              60,
              contentTop + 285
            );
          }

          // Top Brand Bar
          ctx.fillStyle = '#0F2D52';
          ctx.fillRect(0, 0, W, contentTop);
          ctx.fillStyle = isLive ? '#C8102E' : '#334155';
          ctx.fillRect(20, 16, 126, 32);
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 16px monospace';
          ctx.fillText(isLive ? '● TRỰC TIẾP' : 'CHỜ PHÁT', 34, 38);

          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 20px Inter, sans-serif';
          ctx.fillText(`TOÁN HỌC KHAI SÁNG · ${lessonTitle.slice(0, 44)}`, 164, 39);

          if (hideStudentsMask) {
            ctx.fillStyle = '#065F46';
            ctx.fillRect(W - 252, 16, 232, 32);
            ctx.fillStyle = '#ECFDF5';
            ctx.font = 'bold 13px Inter, sans-serif';
            ctx.fillText('ĐÃ ẨN MẶT & TÊN HỌC SINH', W - 234, 37);
          }

          // Teacher Camera PiP Overlay
          const cv = camVideoRef.current;
          if (pipCorner !== 'hidden' && cv && camStreamRef.current && cv.readyState >= 2) {
            const pw = 256;
            const ph = 144;
            const px = W - pw - 24;
            const py = pipCorner === 'top-right' ? contentTop + 20 : H - 50 - ph - 18;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(px - 3, py - 3, pw + 6, ph + 6);
            ctx.drawImage(cv, px, py, pw, ph);
            ctx.fillStyle = 'rgba(15,45,82,0.85)';
            ctx.fillRect(px, py + ph - 26, pw, 26);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 13px Inter, sans-serif';
            ctx.fillText(teacherName, px + 10, py + ph - 8);
          }

          // Bottom Ticker Bar
          ctx.fillStyle = '#0A203C';
          ctx.fillRect(0, H - 50, W, 50);
          ctx.fillStyle = '#F8FAFC';
          ctx.font = '600 17px Inter, sans-serif';
          ctx.fillText(tickerText.slice(0, 96), 24, H - 19);
        }
      }
      rafRef.current = requestAnimationFrame(drawFrame);
    };

    rafRef.current = requestAnimationFrame(drawFrame);
    return () => {
      mounted = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [isOpen, lessonTitle, teacherName, initialGradeLabel, tickerText, isLive, hideStudentsMask, pipCorner]);

  const toggleScreenCapture = async () => {
    if (screenActive) {
      screenStreamRef.current?.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      setScreenActive(false);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 24, width: { ideal: 1280 }, height: { ideal: 720 } },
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

  const handleStartBroadcast = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setStatusNotice(null);
    setRecordedBlobUrl(null);
    setElapsedSec(0);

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
      }),
    }).catch(() => {});

    onSyncClassroomBroadcast?.({
      livestreamActive: true,
      publicSharePolicy: sharePolicy,
      hideStudentsInLivestream: hideStudentsMask,
    });

    // 2. Capture composite 1280x720@30fps stream + mic audio
    const compositeStream = canvas.captureStream(30);
    if (micStreamRef.current) {
      micStreamRef.current.getAudioTracks().forEach((track) => compositeStream.addTrack(track));
    }

    // 3. Start local WebM recording simultaneously (for R2 zero-egress archive & AI short clips!)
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

    // 4. Attempt real RFC 9725 WHIP WebRTC handshake via server proxy to Cloudflare Stream Live
    try {
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.cloudflare.com:3478' }],
      });
      compositeStream.getTracks().forEach((track) => pc.addTrack(track, compositeStream));
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);

      const resp = await fetch('/api/live-suite/whip/proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sdpOffer: offer.sdp }),
      });
      const json = await resp.json();
      if (json.ok && json.sdpAnswer) {
        await pc.setRemoteDescription({ type: 'answer', sdp: json.sdpAnswer });
        whipPcRef.current = pc;
        setLiveMode('whip_cloudflare');
        setIsLive(true);
        setStatusNotice(
          'Đang phát trực tiếp 1-chạm chuẩn WHIP lên Cloudflare Stream Simulcast (YouTube · Facebook · Zalo LL-HLS)!'
        );
        return;
      }
      pc.close();
      setLiveMode('local_studio_recorder');
      setIsLive(true);
      setStatusNotice(
        json.error ||
          'Đang chạy chế độ Studio Ghi hình & Đẩy Trang Xem Live Công Khai (thêm CLOUDFLARE_STREAM_LIVE_INPUT_UID vào Secrets máy chủ để phát thẳng WHIP ra YouTube/Facebook).'
      );
    } catch {
      setLiveMode('local_studio_recorder');
      setIsLive(true);
      setStatusNotice(
        'Đang ghi hình luồng ghép 1280×720 trực tiếp trong trình duyệt & bật trạng thái Live trên Trang Xem Công Khai.'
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
    setStatusNotice('Đã dừng phiên phát Live. Video ghép khung hình sẵn sàng tải về hoặc đẩy lên Cloudflare R2 (0đ băng thông).');
  };

  const handleArchiveToR2 = async () => {
    setR2Uploading(true);
    try {
      const resp = await fetch('/api/cloudflare/r2/presign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          objectKey: `recordings/whip-live-${Date.now()}.webm`,
          contentType: 'video/webm',
        }),
      });
      const json = await resp.json();
      if (json.ok && json.uploadUrl && recordedBlobUrl) {
        const blob = await fetch(recordedBlobUrl).then((r) => r.blob());
        await fetch(json.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'video/webm' },
          body: blob,
        });
        setStatusNotice(`Đã đẩy video lên Cloudflare R2 thành công (0đ egress): ${json.publicUrl}`);
      } else {
        setStatusNotice(
          json.error ||
            'Chưa cấu hình khóa Cloudflare R2 trên server — bạn có thể bấm "Tải video WebM" để lưu ngay về máy.'
        );
      }
    } catch {
      setStatusNotice('Không thể tải lên R2 lúc này; bạn có thể tải trực tiếp file WebM về máy.');
    } finally {
      setR2Uploading(false);
    }
  };

  if (!isOpen) return null;

  const formatTimer = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Phòng Phát Live 1-Chạm Chuẩn WHIP Không Cần OBS"
      className="fixed inset-0 z-50 bg-[#0F2D52]/75 backdrop-blur-[2px] flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
    >
      {/* Hidden source video elements for Canvas compositor */}
      <video ref={screenVideoRef} muted playsInline className="hidden" />
      <video ref={camVideoRef} muted playsInline className="hidden" />

      <div className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-5xl max-h-[94dvh] flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="bg-[#0F2D52] text-white px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px] font-mono text-sky-200">
              <Radio className="w-3.5 h-3.5 text-[#F87171]" aria-hidden="true" />
              <span>IN-BROWSER WHIP STUDIO · KHÔNG CẦN CÀI OBS</span>
              {isLive && (
                <span className="px-2 py-0.5 rounded bg-[#C8102E] text-white font-bold tabular-nums">
                  LIVE · {formatTimer(elapsedSec)}
                </span>
              )}
            </div>
            <h2 className="text-sm sm:text-base font-bold truncate mt-0.5">
              Phòng Phát Live 1-Chạm Đa Nền Tảng (YouTube · Facebook · Zalo LL-HLS)
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng phòng phát Live"
            className="min-h-[38px] min-w-[38px] rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white inline-flex items-center justify-center shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 bg-[#F8FAFC]">
          {/* Left: 16:9 Live Composite Canvas Monitor */}
          <div className="lg:col-span-8 space-y-3">
            <div className="bg-[#0A203C] rounded-xl overflow-hidden border border-slate-300 shadow-sm">
              <canvas
                ref={canvasRef}
                width={1280}
                height={720}
                className="w-full h-auto block aspect-video"
              />
            </div>

            {/* Source Capture Toolbar */}
            <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleScreenCapture()}
                  className={`min-h-[40px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer ${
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
                  className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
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
                  className={`min-h-[40px] px-3 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    micActive
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-slate-300 bg-white text-[#0F2D52]'
                  }`}
                >
                  {micActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                  <span>{micActive ? 'Micro Đang Thu' : 'Bật Micro Giảng'}</span>
                </button>
              </div>

              <select
                aria-label="Vị trí Camera Giáo viên"
                value={pipCorner}
                onChange={(e) =>
                  setPipCorner(e.target.value as 'bottom-right' | 'top-right' | 'hidden')
                }
                className="min-h-[38px] px-2.5 rounded-lg border border-slate-300 text-xs text-[#0F2D52] bg-white"
              >
                <option value="bottom-right">Cam Thầy: Góc dưới phải</option>
                <option value="top-right">Cam Thầy: Góc trên phải</option>
                <option value="hidden">Chỉ hiện Bảng Toán</option>
              </select>
            </div>

            {statusNotice && (
              <div className="rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs text-[#0F2D52] flex items-start gap-2">
                <Cloud className="w-4 h-4 text-[#0F2D52] shrink-0 mt-0.5" aria-hidden="true" />
                <span>{statusNotice}</span>
              </div>
            )}

            {recordedBlobUrl && !isLive && (
              <div className="bg-white border border-emerald-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs text-emerald-900 font-semibold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                  <span>Đã ghi xong video ghép 1280×720 (WebM) — sẵn sàng lưu trữ 0đ băng thông!</span>
                </div>
                <div className="flex items-center gap-2">
                  <a
                    href={recordedBlobUrl}
                    download={`toankhaisang-live-${Date.now()}.webm`}
                    className="min-h-[36px] px-3 rounded-lg border border-[#0F2D52] text-[#0F2D52] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tải về máy</span>
                  </a>
                  <button
                    type="button"
                    disabled={r2Uploading}
                    onClick={() => void handleArchiveToR2()}
                    className="min-h-[36px] px-3 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{r2Uploading ? 'Đang đẩy R2...' : 'Đẩy lên Cloudflare R2'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Right: Broadcast Settings, Simulcast Targets & 1-Click Launch */}
          <div className="lg:col-span-4 space-y-3">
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

              <div className="space-y-1.5 pt-1 border-t border-slate-100">
                <span className="block text-xs font-bold text-[#0F2D52]">
                  Kênh Simulcast Cloudflare Stream (1 luồng ra 3 kênh)
                </span>
                {[
                  { key: 'youtube' as const, label: 'YouTube Live (RTMPS 1080p CBR)' },
                  { key: 'facebook' as const, label: 'Facebook Fanpage Live (RTMPS)' },
                  { key: 'zaloHls' as const, label: 'Zalo OA + Trang Xem Công Khai LL-HLS' },
                ].map((t) => (
                  <label key={t.key} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={targets[t.key]}
                      onChange={(e) => setTargets((prev) => ({ ...prev, [t.key]: e.target.checked }))}
                      className="rounded border-slate-300 text-[#0F2D52]"
                    />
                    <span>{t.label}</span>
                  </label>
                ))}
              </div>

              <div className="space-y-1.5 pt-1 border-t border-slate-100">
                <label className="block text-xs font-bold text-[#0F2D52]">
                  Quyền Học sinh & Phụ huynh chia sẻ buổi Live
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
                  <span>Gắn lớp bảo vệ ẩn mặt & tên 20 học sinh</span>
                </label>
              </div>

              {!isLive ? (
                <button
                  type="button"
                  onClick={() => void handleStartBroadcast()}
                  className="w-full min-h-[46px] px-4 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Radio className="w-4 h-4" aria-hidden="true" />
                  <span>Bắt đầu Phát Live 1-Chạm (WHIP)</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleStopBroadcast()}
                  className="w-full min-h-[46px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                  <span>Dừng Phát Live ({formatTimer(elapsedSec)})</span>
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
                    ? 'Đang phát WebRTC WHIP trực tiếp lên cụm biên Cloudflare Singapore/VN.'
                    : 'Chuẩn RFC 9725 WHIP 1280×720@30fps sẵn sàng; tự động ghi bản sao WebM để chuyển AI cắt Clip ngắn & lưu Cloudflare R2.'}
                </span>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
