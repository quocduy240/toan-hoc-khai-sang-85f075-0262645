import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  ArrowRight,
  X,
  Bell,
  BellOff,
  BellRing,
  Mail,
} from 'lucide-react';
import type { Lang } from '../types/app';
import type { ProposalPriority } from '../types/operations';

export type SlaToastSeverity = 'overdue' | 'approaching' | 'high_priority';
export type BrowserPushPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export interface SlaToastItem {
  id: string;
  proposalId: string;
  proposalCode: string;
  title: string;
  assigneeName: string;
  priority: ProposalPriority;
  severity: SlaToastSeverity;
  hoursDelta: number;
  isTransition: boolean;
  createdAtMs: number;
  channelSummary?: string;
}

interface SlaAlertToasterProps {
  lang: Lang;
  toasts: SlaToastItem[];
  onDismiss: (id: string) => void;
  onDismissAll: () => void;
  onInspectTicket: (proposalCode: string, toastId: string) => void;
}

function formatDeltaCompact(hoursDelta: number, lang: Lang): string {
  const abs = Math.abs(hoursDelta);
  if (abs < 1) {
    const mins = Math.max(1, Math.round(abs * 60));
    return lang === 'vi' ? `${mins} phút` : `${mins}m`;
  }
  if (abs < 24) {
    return `${abs.toFixed(1)}h`;
  }
  const days = Math.floor(abs / 24);
  const rem = Math.round(abs % 24);
  if (lang === 'vi') {
    return rem > 0 ? `${days} ngày ${rem}h` : `${days} ngày`;
  }
  return rem > 0 ? `${days}d ${rem}h` : `${days}d`;
}

function SlaToastCard({
  toast,
  lang,
  onDismiss,
  onInspectTicket,
}: {
  toast: SlaToastItem;
  lang: Lang;
  onDismiss: (id: string) => void;
  onInspectTicket: (proposalCode: string, toastId: string) => void;
}) {
  const [paused, setPaused] = useState(false);
  const isHighPriority = toast.severity === 'high_priority';
  const isOverdue = toast.severity === 'overdue';
  const isUrgent = isHighPriority || isOverdue;
  const durationMs = isHighPriority ? 22000 : isOverdue ? 18000 : 12000;

  useEffect(() => {
    if (paused) return;
    const timer = window.setTimeout(() => {
      onDismiss(toast.id);
    }, durationMs);
    return () => window.clearTimeout(timer);
  }, [paused, durationMs, toast.id, onDismiss]);

  return (
    <div
      role={isUrgent ? 'alert' : 'status'}
      aria-live={isUrgent ? 'assertive' : 'polite'}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className={`pointer-events-auto bg-white rounded-xl border shadow-lg overflow-hidden transition-all ${
        isUrgent ? 'border-red-300' : 'border-amber-300'
      }`}
    >
      {/* Top Semantic Header Bar */}
      <div
        className={`px-3.5 py-2 flex items-center justify-between gap-2 border-b ${
          isHighPriority
            ? 'bg-[#C8102E] border-[#A30D25] text-white'
            : isOverdue
              ? 'bg-red-50 border-red-200 text-[#991B1B]'
              : 'bg-amber-50 border-amber-200 text-amber-950'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0 text-[11px] font-semibold">
          {isHighPriority ? (
            <BellRing className="w-3.5 h-3.5 text-white shrink-0" aria-hidden="true" />
          ) : isOverdue ? (
            <AlertTriangle className="w-3.5 h-3.5 text-[#C8102E] shrink-0" aria-hidden="true" />
          ) : (
            <Clock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
          )}
          <span className="truncate">
            {isHighPriority
              ? lang === 'vi'
                ? 'Ticket ưu tiên Cao (P1) mới · SLA 4h'
                : 'New High-Priority (P1) Ticket · 4h SLA'
              : isOverdue
                ? toast.isTransition
                  ? lang === 'vi'
                    ? 'Ticket vừa chuyển sang Quá hạn SLA'
                    : 'Ticket Just Breached SLA'
                  : lang === 'vi'
                    ? 'Cảnh báo Ticket Quá hạn SLA'
                    : 'SLA Overdue Alert'
                : toast.isTransition
                  ? lang === 'vi'
                    ? 'Ticket vừa chạm ngưỡng Sắp đến hạn'
                    : 'Ticket Approaching SLA Deadline'
                  : lang === 'vi'
                    ? 'Nhắc hạn Ticket Sắp đến hạn SLA'
                    : 'SLA Approaching Warning'}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label={lang === 'vi' ? 'Đóng thông báo' : 'Dismiss notification'}
          className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 cursor-pointer ${
            isHighPriority
              ? 'hover:bg-white/15 text-white/90 hover:text-white'
              : 'hover:bg-black/5 text-slate-500 hover:text-[#0F2D52]'
          }`}
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Content */}
      <div className="p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
          <span className="font-bold text-[#0F2D52]">
            <span className="text-[#C8102E]">{toast.proposalCode}</span>
            <span className="text-slate-400 mx-1.5" aria-hidden="true">
              ·
            </span>
            <span>
              {toast.priority === 'P1'
                ? lang === 'vi'
                  ? 'Cao · P1'
                  : 'High · P1'
                : toast.priority}
            </span>
          </span>
          <span
            className={`font-bold ${
              isUrgent ? 'text-[#C8102E]' : 'text-amber-800'
            }`}
          >
            {isHighPriority
              ? lang === 'vi'
                ? `Hạn SLA ${formatDeltaCompact(Math.max(0.1, toast.hoursDelta), lang)}`
                : `${formatDeltaCompact(Math.max(0.1, toast.hoursDelta), lang)} SLA`
              : isOverdue
                ? lang === 'vi'
                  ? `Trễ ${formatDeltaCompact(toast.hoursDelta, lang)}`
                  : `Overdue ${formatDeltaCompact(toast.hoursDelta, lang)}`
                : lang === 'vi'
                  ? `Còn ${formatDeltaCompact(toast.hoursDelta, lang)}`
                  : `${formatDeltaCompact(toast.hoursDelta, lang)} left`}
          </span>
        </div>

        <p className="text-xs font-semibold text-[#0F2D52] leading-snug line-clamp-2">
          {toast.title}
        </p>

        <p className="text-[11px] text-slate-500 truncate">
          {lang === 'vi' ? 'Phụ trách: ' : 'Owner: '}
          <span className="font-medium text-slate-700">{toast.assigneeName}</span>
        </p>

        {toast.channelSummary && (
          <div className="flex items-start gap-1.5 rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-[11px] text-slate-700 leading-snug">
            <Mail className="w-3.5 h-3.5 text-[#0F2D52] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{toast.channelSummary}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => onInspectTicket(toast.proposalCode, toast.id)}
            className={`h-8 px-3 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              isUrgent
                ? 'bg-[#C8102E] hover:bg-[#A30D25] text-white'
                : 'bg-[#0F2D52] hover:bg-[#163B6B] text-white'
            }`}
          >
            <span>{lang === 'vi' ? 'Xem trong bảng SLA' : 'Inspect in SLA'}</span>
            <ArrowRight className="w-3 h-3" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            className="h-8 px-2.5 rounded-lg border border-slate-200 hover:border-slate-300 text-[11px] font-medium text-slate-600 hover:text-[#0F2D52] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {lang === 'vi' ? 'Đóng' : 'Dismiss'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SlaAlertToaster({
  lang,
  toasts,
  onDismiss,
  onDismissAll,
  onInspectTicket,
}: SlaAlertToasterProps) {
  if (toasts.length === 0) return null;

  const visibleToasts = toasts.slice(0, 3);
  const hiddenCount = Math.max(0, toasts.length - visibleToasts.length);

  return (
    <aside
      aria-label={lang === 'vi' ? 'Thông báo cảnh báo SLA thời gian thực' : 'Real-time SLA alerts'}
      className="fixed bottom-20 left-3 right-3 sm:left-auto sm:right-4 z-50 sm:w-[400px] max-w-[calc(100vw-1.5rem)] space-y-2.5 pointer-events-none"
    >
      {toasts.length > 1 && (
        <div className="flex justify-end pointer-events-auto">
          <button
            type="button"
            onClick={onDismissAll}
            className="h-7 px-2.5 rounded-md bg-[#0F2D52]/90 hover:bg-[#0F2D52] text-white text-[11px] font-semibold shadow-sm cursor-pointer"
          >
            {lang === 'vi'
              ? `Đóng tất cả (${toasts.length})`
              : `Dismiss all (${toasts.length})`}
          </button>
        </div>
      )}

      {visibleToasts.map((toast) => (
        <SlaToastCard
          key={toast.id}
          toast={toast}
          lang={lang}
          onDismiss={onDismiss}
          onInspectTicket={onInspectTicket}
        />
      ))}

      {hiddenCount > 0 && (
        <div className="pointer-events-auto rounded-lg border border-slate-200 bg-white/95 px-3 py-1.5 text-[11px] font-mono text-slate-600 text-center shadow-sm tabular-nums">
          {lang === 'vi'
            ? `+${hiddenCount} cảnh báo SLA khác trong hộp thông báo`
            : `+${hiddenCount} more SLA alerts in notification tray`}
        </div>
      )}
    </aside>
  );
}

interface SlaNotificationTrayProps {
  lang: Lang;
  alerts: SlaToastItem[];
  toastsEnabled: boolean;
  browserPushPermission: BrowserPushPermissionState;
  browserPushEnabled: boolean;
  open: boolean;
  onToggleOpen: () => void;
  onToggleToastsEnabled: () => void;
  onToggleBrowserPush: () => void;
  onResurfaceToasts: () => void;
  onSelectTicket: (proposalCode: string) => void;
}

export function SlaNotificationBell({
  lang,
  alerts,
  toastsEnabled,
  browserPushPermission,
  browserPushEnabled,
  open,
  onToggleOpen,
  onToggleToastsEnabled,
  onToggleBrowserPush,
  onResurfaceToasts,
  onSelectTicket,
}: SlaNotificationTrayProps) {
  const overdueCount = alerts.filter(
    (a) => a.severity === 'overdue' || a.severity === 'high_priority'
  ).length;
  const totalCount = alerts.length;
  const pushActive = browserPushPermission === 'granted' && browserPushEnabled;

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggleOpen}
        aria-expanded={open}
        aria-label={
          lang === 'vi'
            ? `Thông báo cảnh báo SLA (${totalCount})`
            : `SLA alert notifications (${totalCount})`
        }
        className={`h-9 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
          overdueCount > 0
            ? 'border-red-300 bg-red-50 text-[#C8102E] hover:bg-red-100/70'
            : totalCount > 0
              ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100/70'
              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-[#0F2D52]'
        }`}
      >
        {toastsEnabled ? (
          pushActive ? (
            <BellRing className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          ) : (
            <Bell className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          )
        ) : (
          <BellOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span className="hidden md:inline whitespace-nowrap">
          {lang === 'vi' ? 'Cảnh báo SLA' : 'SLA Alerts'}
        </span>
        <span
          className={`font-mono text-[11px] font-bold px-1.5 py-0.5 rounded tabular-nums ${
            overdueCount > 0
              ? 'bg-[#C8102E] text-white'
              : totalCount > 0
                ? 'bg-amber-600 text-white'
                : 'bg-slate-100 text-slate-600'
          }`}
        >
          {totalCount}
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={lang === 'vi' ? 'Hộp thông báo SLA' : 'SLA Notifications'}
          className="fixed inset-x-3 top-16 sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 sm:w-96 max-w-[calc(100vw-1.5rem)] bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden"
        >
          <div className="px-4 py-3 border-b border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold text-[#0F2D52]">
                {lang === 'vi' ? 'Thông báo SLA thời gian thực' : 'Real-Time SLA Alerts'}
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                {lang === 'vi'
                  ? `${overdueCount} khẩn/quá hạn · ${totalCount - overdueCount} sắp đến hạn`
                  : `${overdueCount} urgent/overdue · ${totalCount - overdueCount} approaching`}
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleToastsEnabled}
              className="h-7 px-2.5 rounded-md border border-slate-300 bg-white hover:border-[#0F2D52] text-[11px] font-semibold text-[#0F2D52] inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {toastsEnabled ? (
                <>
                  <BellOff className="w-3 h-3 text-slate-500" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Tạm tắt toast' : 'Mute Toast'}</span>
                </>
              ) : (
                <>
                  <Bell className="w-3 h-3 text-emerald-700" aria-hidden="true" />
                  <span>{lang === 'vi' ? 'Bật lại toast' : 'Enable Toast'}</span>
                </>
              )}
            </button>
          </div>

          {/* High-Priority (P1) Auto-Escalation Channel Control */}
          <div className="px-4 py-2.5 border-b border-slate-200 bg-white flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#0F2D52] flex items-center gap-1.5">
                <BellRing className="w-3.5 h-3.5 text-[#C8102E] shrink-0" aria-hidden="true" />
                <span className="truncate">
                  {lang === 'vi'
                    ? 'Cảnh báo tự động Ticket Cao (P1)'
                    : 'Auto Alert for High-Priority (P1)'}
                </span>
              </p>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {lang === 'vi'
                  ? 'Tự động gửi Email & Push khi tạo ticket P1 mới'
                  : 'Auto-dispatches Email & Browser Push on new P1 tickets'}
              </p>
            </div>

            {browserPushPermission === 'unsupported' ? (
              <span className="text-[11px] font-mono text-slate-500 whitespace-nowrap shrink-0">
                {lang === 'vi' ? 'Chưa hỗ trợ Push' : 'No Push API'}
              </span>
            ) : browserPushPermission === 'denied' ? (
              <span className="text-[11px] font-medium text-amber-800 whitespace-nowrap shrink-0">
                {lang === 'vi' ? 'Trình duyệt chặn' : 'Push Blocked'}
              </span>
            ) : (
              <button
                type="button"
                onClick={onToggleBrowserPush}
                className={`h-7 px-2.5 rounded-md border text-[11px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer ${
                  pushActive
                    ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100/70'
                    : 'border-[#0F2D52] bg-[#0F2D52] text-white hover:bg-[#163B6B]'
                }`}
              >
                {pushActive ? (
                  <>
                    <BellRing className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'Push: Đang bật' : 'Push: On'}</span>
                  </>
                ) : browserPushPermission === 'granted' ? (
                  <>
                    <BellOff className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'Push: Tạm tắt' : 'Push: Off'}</span>
                  </>
                ) : (
                  <>
                    <BellRing className="w-3 h-3 shrink-0" aria-hidden="true" />
                    <span>{lang === 'vi' ? 'Bật Push' : 'Enable Push'}</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {alerts.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                {lang === 'vi'
                  ? 'Không có ticket nào quá hạn hoặc sắp đến hạn SLA.'
                  : 'No overdue or approaching SLA tickets right now.'}
              </div>
            ) : (
              alerts.map((item) => {
                const isOverdue = item.severity === 'overdue' || item.severity === 'high_priority';
                return (
                  <button
                    key={`${item.proposalId}-${item.severity}`}
                    type="button"
                    onClick={() => onSelectTicket(item.proposalCode)}
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isOverdue ? 'hover:bg-red-50/60' : 'hover:bg-amber-50/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] font-mono tabular-nums">
                      <span className="inline-flex items-center gap-1 font-semibold">
                        {isOverdue ? (
                          <AlertTriangle
                            className="w-3.5 h-3.5 text-[#C8102E] shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <Clock
                            className="w-3.5 h-3.5 text-amber-700 shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-[#C8102E]">{item.proposalCode}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-[#0F2D52]">{item.priority}</span>
                      </span>
                      <span
                        className={`font-bold ${
                          isOverdue ? 'text-[#C8102E]' : 'text-amber-800'
                        }`}
                      >
                        {item.severity === 'overdue'
                          ? lang === 'vi'
                            ? `Quá hạn ${formatDeltaCompact(item.hoursDelta, lang)}`
                            : `Overdue ${formatDeltaCompact(item.hoursDelta, lang)}`
                          : lang === 'vi'
                            ? `Còn ${formatDeltaCompact(item.hoursDelta, lang)}`
                            : `${formatDeltaCompact(item.hoursDelta, lang)} left`}
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-[#0F2D52] mt-1 line-clamp-1">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {item.assigneeName}
                    </p>
                  </button>
                );
              })
            )}
          </div>

          {alerts.length > 0 && (
            <div className="px-4 py-2.5 border-t border-slate-200 bg-[#F8FAFC] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onResurfaceToasts}
                className="text-[11px] font-semibold text-[#0F2D52] hover:text-[#C8102E] cursor-pointer"
              >
                {lang === 'vi' ? 'Hiện lại thông báo nổi' : 'Show Alert Toasts'}
              </button>
              <button
                type="button"
                onClick={onToggleOpen}
                className="text-[11px] font-medium text-slate-500 hover:text-[#0F2D52] cursor-pointer"
              >
                {lang === 'vi' ? 'Đóng' : 'Close'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

