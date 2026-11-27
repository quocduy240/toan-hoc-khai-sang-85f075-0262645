import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  ExternalLink,
  Gift,
  QrCode,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import {
  createInitialPlatformGovernanceConfig,
  type PlatformGovernanceConfig,
} from '../types/platformGovernance';
import { fetchPlatformGovernanceConfig } from '../services/platformGovernanceService';
import { buildQrSvgDataUrl } from '../utils/qrSvgGenerator';

export type SocialShareKind = 'resource' | 'achievement' | 'center_activity' | 'weekend_honor';

export interface SocialSharePayload {
  kind: SocialShareKind;
  title: string;
  subtitle: string;
  highlightStat?: string;
  studentOrAuthorName?: string;
  gradeLabel?: string;
  shareUrl?: string;
  refCode?: string;
  referrerName?: string;
  praiseBadges?: string[];
}

export interface SocialShareKitModalProps {
  isOpen: boolean;
  onClose: () => void;
  payload: SocialSharePayload | null;
  governanceConfig?: PlatformGovernanceConfig | null;
}

export const SocialShareKitModal: React.FC<SocialShareKitModalProps> = ({
  isOpen,
  onClose,
  payload,
  governanceConfig,
}) => {
  const [config, setConfig] = useState<PlatformGovernanceConfig>(
    () => governanceConfig || createInitialPlatformGovernanceConfig()
  );
  const [copiedState, setCopiedState] = useState<string>('');
  const [posterDataUrl, setPosterDataUrl] = useState<string>('');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (governanceConfig) {
      setConfig(governanceConfig);
      return;
    }
    if (!isOpen) return;
    let active = true;
    void fetchPlatformGovernanceConfig().then((cfg) => {
      if (active) setConfig(cfg);
    });
    return () => {
      active = false;
    };
  }, [governanceConfig, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const effectiveRefCode = useMemo(() => {
    if (payload?.refCode) return payload.refCode.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    return 'tks-ph-2026';
  }, [payload]);

  const shareUrlWithUtm = useMemo(() => {
    const base =
      payload?.shareUrl ||
      (typeof window !== 'undefined' ? window.location.origin : 'https://toankhaisang.app');
    const utm = encodeURIComponent(config.socialSharePolicy.referralUtmSource || 'tks_share');
    const refPart = effectiveRefCode ? `&ref=${encodeURIComponent(effectiveRefCode)}` : '';
    const sep = base.includes('?') ? '&' : '?';
    return `${base}${sep}utm_source=${utm}&utm_medium=social_card${refPart}`;
  }, [payload, config, effectiveRefCode]);

  const qrCodeDataUrl = useMemo(() => buildQrSvgDataUrl(shareUrlWithUtm), [shareUrlWithUtm]);

  const hashtagsText = useMemo(
    () => config.socialSharePolicy.defaultHashtags.join(' '),
    [config]
  );

  const captionText = useMemo(() => {
    if (!payload) return '';
    const prefix =
      payload.kind === 'weekend_honor'
        ? `THẺ VINH DANH CUỐI TUẦN · Tự hào bước tiến Tư duy Toán bản chất tại Toán Học Khai Sáng!`
        : payload.kind === 'achievement'
        ? `Chúc mừng cột mốc học tập mới tại Toán Học Khai Sáng!`
        : payload.kind === 'resource'
        ? `Chia sẻ tài liệu Toán bản chất rất hay từ Thư viện Toán Học Khai Sáng:`
        : `Hoạt động Khai sáng Tư duy Toán học tại Toán Học Khai Sáng:`;
    const badgesLine =
      payload.praiseBadges && payload.praiseBadges.length > 0
        ? `\nHuy hiệu nổi bật: ${payload.praiseBadges.join(' · ')}`
        : '';
    return `${prefix}\n\n${payload.title}\n${payload.subtitle}${
      payload.highlightStat ? `\nĐiểm nhấn: ${payload.highlightStat}` : ''
    }${badgesLine}\n\nNhận 1 suất Đánh giá năng lực ZPD miễn phí qua mã giới thiệu (${effectiveRefCode}): ${shareUrlWithUtm}\n${hashtagsText}`;
  }, [payload, shareUrlWithUtm, hashtagsText, effectiveRefCode]);

  // Generate crisp branded PNG Poster Card on HTML5 Canvas
  useEffect(() => {
    if (!isOpen || !payload) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const W = 1080;
    const H = 640;
    canvas.width = W;
    canvas.height = H;

    const isWeekendHonor = payload.kind === 'weekend_honor';

    // Background Navy Academic Gradient (Warm Navy-Gold Accent for Weekend Honor)
    const grad = ctx.createLinearGradient(0, 0, W, H);
    if (isWeekendHonor) {
      grad.addColorStop(0, '#0A1E38');
      grad.addColorStop(0.65, '#13345F');
      grad.addColorStop(1, '#3D2A0D');
    } else {
      grad.addColorStop(0, '#0B213D');
      grad.addColorStop(1, '#143866');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Subtle geometric grid lines
    ctx.strokeStyle = isWeekendHonor ? 'rgba(251,191,36,0.08)' : 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 1;
    for (let x = 60; x < W; x += 60) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 60; y < H; y += 60) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    // Top accent bar (Gold for Weekend Honor, Crimson for standard)
    ctx.fillStyle = isWeekendHonor ? '#D97706' : '#C8102E';
    ctx.fillRect(0, 0, W, 14);

    // Brand Header
    ctx.fillStyle = '#F8FAFC';
    ctx.font = 'bold 28px Georgia, serif';
    ctx.fillText('TOÁN HỌC KHAI SÁNG · toankhaisang.app', 56, 78);

    ctx.fillStyle = isWeekendHonor ? '#FCD34D' : '#93C5FD';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(
      isWeekendHonor
        ? 'THẺ VINH DANH CUỐI TUẦN · BƯỚC TIẾN TƯ DUY ZPD'
        : payload.kind === 'achievement'
        ? 'CHỨNG NHẬN CỘT MỐC TƯ DUY ZPD'
        : payload.kind === 'resource'
        ? 'TÀI LIỆU BẢN CHẤT TOÁN HỌC ĐƯỢC CHIA SẺ'
        : 'HOẠT ĐỘNG CỘNG ĐỒNG KHAI SÁNG',
      56,
      114
    );

    // White Editorial Card Surface
    ctx.fillStyle = isWeekendHonor ? '#FFFBEB' : '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(56, 146, W - 112, 360, 18);
    ctx.fill();
    if (isWeekendHonor) {
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 3;
      ctx.stroke();
    }

    // Accent badge inside card
    ctx.fillStyle = isWeekendHonor ? '#FEF3C7' : '#FEF2F2';
    ctx.beginPath();
    ctx.roundRect(88, 178, 460, 42, 8);
    ctx.fill();
    ctx.fillStyle = isWeekendHonor ? '#B45309' : '#C8102E';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(
      (payload.gradeLabel || payload.studentOrAuthorName || 'Phương pháp Vygotsky ZPD').slice(0, 46),
      106,
      205
    );

    // Main Title wrapped across max 2 lines
    ctx.fillStyle = '#0F2D52';
    ctx.font = 'bold 34px Georgia, serif';
    const words = payload.title.split(' ');
    let line1 = '';
    let line2 = '';
    for (const w of words) {
      if (ctx.measureText(`${line1} ${w}`).width < W - 190) {
        line1 = line1 ? `${line1} ${w}` : w;
      } else if (ctx.measureText(`${line2} ${w}`).width < W - 190) {
        line2 = line2 ? `${line2} ${w}` : w;
      }
    }
    ctx.fillText(line1, 88, 272);
    if (line2) ctx.fillText(line2, 88, 316);

    // Subtitle
    ctx.fillStyle = '#475569';
    ctx.font = '500 21px sans-serif';
    const subTrimmed =
      payload.subtitle.length > 96 ? `${payload.subtitle.slice(0, 93)}...` : payload.subtitle;
    ctx.fillText(subTrimmed, 88, line2 ? 366 : 330);

    // Praise Badges Ribbon on Weekend Honor Card
    if (isWeekendHonor && payload.praiseBadges && payload.praiseBadges.length > 0) {
      ctx.fillStyle = '#92400E';
      ctx.font = 'bold 17px sans-serif';
      ctx.fillText(`★ ${payload.praiseBadges.slice(0, 3).join('   ★ ')}`, 88, 396);
    }

    // Highlight Stat Box
    if (payload.highlightStat) {
      ctx.fillStyle = isWeekendHonor ? '#FFFFFF' : '#F0FDF4';
      ctx.beginPath();
      ctx.roundRect(88, 412, W - 176, 66, 10);
      ctx.fill();
      ctx.strokeStyle = isWeekendHonor ? '#F59E0B' : '#86EFAC';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = isWeekendHonor ? '#0F2D52' : '#065F46';
      ctx.font = 'bold 23px sans-serif';
      ctx.fillText(payload.highlightStat.slice(0, 68), 112, 453);
    }

    // Footer tagline & hashtags + Referral Code
    ctx.fillStyle = '#E2E8F0';
    ctx.font = '600 18px sans-serif';
    ctx.fillText(
      config.socialSharePolicy.centerShareTagline ||
        'Chia sẻ tri thức, gửi gắm yêu thương · Khai sáng trẻ em, niềm vui người thầy',
      56,
      558
    );
    ctx.fillStyle = '#FCD34D';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText(`${hashtagsText}   ·   Mã mời ZPD: ${effectiveRefCode}`, 56, 598);

    try {
      setPosterDataUrl(canvas.toDataURL('image/png'));
    } catch {
      setPosterDataUrl('');
    }
  }, [isOpen, payload, config, hashtagsText, effectiveRefCode]);

  if (!isOpen || !payload) return null;

  const isAllowedByPolicy =
    config.socialSharePolicy.enabled &&
    ((payload.kind === 'resource' && config.socialSharePolicy.allowResourceShare) ||
      ((payload.kind === 'achievement' || payload.kind === 'weekend_honor') &&
        config.socialSharePolicy.allowAchievementCards) ||
      (payload.kind === 'center_activity' && config.socialSharePolicy.allowCenterActivitiesShare));

  const copyToClipboard = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedState(label);
      window.setTimeout(() => setCopiedState(''), 2400);
    } catch {
      setCopiedState('Vui lòng bôi đen sao chép thủ công.');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: payload.title,
          text: captionText,
          url: shareUrlWithUtm,
        });
        setCopiedState('Đã mở khay chia sẻ hệ thống!');
      } catch {
        // User cancelled share sheet
      }
    } else {
      await copyToClipboard(captionText, 'Đã chép trọn bộ nội dung để dán lên Zalo / Facebook!');
    }
  };

  const handleDownloadPoster = () => {
    if (!posterDataUrl) return;
    const a = document.createElement('a');
    a.href = posterDataUrl;
    a.download = `toankhaisang-${payload.kind}-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setCopiedState('Đã tải xuống thẻ ảnh PNG sắc nét — sẵn sàng đăng Facebook / Zalo!');
  };

  const facebookShareHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
    shareUrlWithUtm
  )}&quote=${encodeURIComponent(`${payload.title} — ${payload.subtitle} ${hashtagsText}`)}`;

  return (
    <div
      className="fixed inset-0 z-[96] bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Chia sẻ lan tỏa Toán Học Khai Sáng"
    >
      <div className="w-full max-w-2xl max-h-[92vh] bg-white rounded-xl border border-slate-300 shadow-2xl flex flex-col overflow-hidden">
        {/* Top Bar with Prominent Red Close Button */}
        <div className="px-5 py-3.5 bg-[#0F2D52] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <Share2 className="w-5 h-5 text-amber-300 shrink-0" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold truncate">
                Chia sẻ Lan tỏa · Toán Học Khai Sáng
              </h3>
              <p className="text-xs text-slate-300 truncate">
                Tạo thẻ ảnh thành tích PNG & nội dung chuẩn đăng Facebook, Zalo, Hội nhóm Phụ huynh
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng cửa sổ chia sẻ"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#C8102E] hover:bg-[#A30D25] text-white text-xs font-bold shadow-md whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Đóng</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto flex-1 space-y-4 bg-slate-50">
          {!isAllowedByPolicy ? (
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-300 text-amber-900 text-sm">
              Quản trị viên hiện đang tạm tắt tính năng chia sẻ cho hạng mục này trong mục{' '}
              <strong>Quản trị Nền tảng → Chia sẻ Mạng Xã Hội</strong>.
            </div>
          ) : (
            <>
              {/* Branded PNG Card Preview */}
              <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#0F2D52] inline-flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-[#C8102E]" />
                    <span>Thẻ ảnh chia sẻ tự động (1080×640 PNG)</span>
                  </span>
                  <button
                    type="button"
                    onClick={handleDownloadPoster}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0F2D52] hover:bg-[#173d6b] text-white text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Tải ảnh PNG đăng MXH</span>
                  </button>
                </div>
                <canvas
                  ref={canvasRef}
                  className="w-full h-auto rounded-lg border border-slate-200 shadow-sm"
                />
              </div>

              {/* Parent Referral Code & Scannable QR Strip */}
              <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-center justify-between gap-3">
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-amber-900">
                    <Gift className="w-4 h-4 text-[#C8102E] shrink-0" />
                    <span>Mã giới thiệu Phụ huynh · Tặng 1 suất Đánh giá ZPD miễn phí</span>
                  </div>
                  <p className="text-[11px] text-slate-700 leading-relaxed">
                    Khi phụ huynh hoặc bạn bè truy cập qua mã <strong className="font-mono text-[#0F2D52]">{effectiveRefCode}</strong>, hệ thống tự động chào đón và ghi nhận lượt lan tỏa cho gia đình trong CRM Trung tâm.
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        shareUrlWithUtm,
                        `Đã chép link giới thiệu kèm mã ${effectiveRefCode}!`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white border border-amber-300 text-[11px] font-bold text-[#0F2D52] hover:bg-amber-100 cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Chép Link mời ({effectiveRefCode})</span>
                  </button>
                </div>
                <div className="flex flex-col items-center gap-1 shrink-0 bg-white p-2 rounded-lg border border-amber-200">
                  <img
                    src={qrCodeDataUrl}
                    alt="Mã QR chia sẻ Toán Học Khai Sáng"
                    className="w-20 h-20 object-contain"
                  />
                  <span className="text-[10px] font-semibold text-slate-600 inline-flex items-center gap-1">
                    <QrCode className="w-3 h-3" />
                    <span>Quét mở ngay</span>
                  </span>
                </div>
              </div>

              {/* Caption Box */}
              <div className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-700 inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                    <span>Bài viết kèm Hashtag & Link giới thiệu (UTM + Ref)</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => void copyToClipboard(captionText, 'Đã sao chép bài đăng & Hashtag!')}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Sao chép bài đăng</span>
                  </button>
                </div>
                <textarea
                  readOnly
                  value={captionText}
                  rows={5}
                  className="w-full text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-2.5 font-sans leading-relaxed"
                />
              </div>

              {/* 1-Click Distribution Channels */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <a
                  href={facebookShareHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#1877F2] hover:bg-[#1565D8] text-white text-xs font-bold shadow-xs whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Chia sẻ lên Facebook</span>
                </a>
                <button
                  type="button"
                  onClick={() =>
                    void copyToClipboard(
                      captionText,
                      'Đã chép bài đăng + link — mở Zalo và dán gửi nhóm Phụ huynh/Bạn bè ngay!'
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-[#0068FF] hover:bg-[#0057D9] text-white text-xs font-bold shadow-xs whitespace-nowrap cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Sao chép gửi Zalo</span>
                </button>
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-xs whitespace-nowrap cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Chia sẻ nhanh (Thiết bị)</span>
                </button>
              </div>

              {copiedState && (
                <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  <span>{copiedState}</span>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
