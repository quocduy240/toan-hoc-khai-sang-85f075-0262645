import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

interface ToastContextValue {
  pushToast: (input: Omit<ToastItem, 'id'> & { durationMs?: number }) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
  dismissToast: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const VARIANT_STYLES: Record<
  ToastVariant,
  { container: string; iconColor: string; label: string; Icon: typeof CheckCircle2 }
> = {
  success: {
    container: 'bg-white border-emerald-300 text-[#0F2D52]',
    iconColor: 'text-emerald-600',
    label: 'Thành công',
    Icon: CheckCircle2,
  },
  error: {
    container: 'bg-white border-rose-300 text-[#0F2D52]',
    iconColor: 'text-rose-600',
    label: 'Lỗi thao tác',
    Icon: XCircle,
  },
  warning: {
    container: 'bg-white border-amber-300 text-[#0F2D52]',
    iconColor: 'text-amber-600',
    label: 'Cảnh báo',
    Icon: AlertTriangle,
  },
  info: {
    container: 'bg-white border-slate-300 text-[#0F2D52]',
    iconColor: 'text-[#0F2D52]',
    label: 'Thông báo',
    Icon: Info,
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (input: Omit<ToastItem, 'id'> & { durationMs?: number }) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const item: ToastItem = {
        id,
        variant: input.variant,
        title: input.title,
        description: input.description,
      };
      setToasts((prev) => [item, ...prev].slice(0, 4));
      const ttl = input.durationMs ?? 4500;
      if (ttl > 0 && typeof window !== 'undefined') {
        window.setTimeout(() => {
          setToasts((prev) => prev.filter((t) => t.id !== id));
        }, ttl);
      }
    },
    []
  );

  const api = useMemo<ToastContextValue>(
    () => ({
      pushToast,
      dismissToast,
      success: (title, description) => pushToast({ variant: 'success', title, description }),
      error: (title, description) => pushToast({ variant: 'error', title, description, durationMs: 6000 }),
      warning: (title, description) => pushToast({ variant: 'warning', title, description, durationMs: 5500 }),
      info: (title, description) => pushToast({ variant: 'info', title, description }),
    }),
    [pushToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        aria-atomic="false"
        className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 w-[calc(100vw-2rem)] max-w-sm pointer-events-none"
      >
        {toasts.map((item) => {
          const style = VARIANT_STYLES[item.variant];
          const Icon = style.Icon;
          return (
            <div
              key={item.id}
              role="status"
              className={`pointer-events-auto rounded-lg border px-4 py-3 shadow-md flex items-start gap-3 transition-opacity duration-150 ${style.container}`}
            >
              <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${style.iconColor}`} aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold leading-snug text-[#0F2D52]">{item.title}</p>
                {item.description && (
                  <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">{item.description}</p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dismissToast(item.id)}
                aria-label="Đóng thông báo"
                className="w-7 h-7 -mr-1 -mt-1 rounded-md flex items-center justify-center text-slate-400 hover:text-[#0F2D52] hover:bg-slate-100 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      pushToast: () => undefined,
      success: () => undefined,
      error: () => undefined,
      warning: () => undefined,
      info: () => undefined,
      dismissToast: () => undefined,
    };
  }
  return ctx;
}
