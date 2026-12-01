import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { hardReloadFreshBuild, isDynamicImportError } from '../utils/lazyWithRetry';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  isChunkError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, isChunkError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    if (isDynamicImportError(error)) {
      return {
        hasError: true,
        isChunkError: true,
        message:
          'Hệ thống vừa được cập nhật phiên bản mới nên tệp giao diện cũ không còn khả dụng. Nhấn nút bên dưới để tải lại bản mới nhất.',
      };
    }

    let readable = error.message || 'Đã xảy ra lỗi không mong muốn.';
    try {
      const parsed = JSON.parse(error.message) as {
        error?: string;
        operationType?: string;
        path?: string;
      };
      if (parsed && parsed.error) {
        readable = parsed.error.includes('Quota exceeded')
          ? 'Hệ thống cơ sở dữ liệu tạm đạt hạn mức đọc/ghi miễn phí trong ngày. Hạn mức sẽ tự khôi phục vào ngày mai.'
          : `Lỗi quyền truy cập dữ liệu (${parsed.operationType ?? 'read'} · ${parsed.path ?? 'collection'}): ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, isChunkError: false, message: readable };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info.componentStack);
    if (isDynamicImportError(error)) {
      void hardReloadFreshBuild(false);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[320px] flex items-center justify-center p-6 bg-[#F8FAFC]">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-[#C8102E] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <h2 className="text-base font-bold text-[#0F2D52]">
                  {this.state.isChunkError
                    ? 'Ứng dụng vừa cập nhật phiên bản mới'
                    : 'Tạm gián đoạn hiển thị dữ liệu'}
                </h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed break-words">
                  {this.state.message}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {this.state.isChunkError ? (
                <button
                  type="button"
                  onClick={() => void hardReloadFreshBuild(true)}
                  className="min-h-[44px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Cập nhật &amp; Tải lại trang ngay</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => this.setState({ hasError: false, isChunkError: false, message: '' })}
                    className="min-h-[44px] px-4 rounded-lg bg-[#0F2D52] hover:bg-[#163B6B] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Thử tải lại khung làm việc</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void hardReloadFreshBuild(true)}
                    className="min-h-[44px] px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#0F2D52] text-xs font-semibold cursor-pointer"
                  >
                    Tải lại toàn trang
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
