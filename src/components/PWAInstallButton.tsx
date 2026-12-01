import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { Lang } from '../types/app';

export function PWAInstallButton({ lang = 'vi' }: { lang?: Lang }) {
  const { canInstall, install } = usePWAInstall();

  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={() => {
        void install();
      }}
      className="inline-flex items-center gap-1.5 rounded-sm border border-[#1E3A8A]/25 bg-[#1E3A8A]/8 px-2.5 py-1.5 text-xs font-semibold text-[#1E3A8A] transition-colors hover:bg-[#1E3A8A] hover:text-white"
      title={lang === 'vi' ? 'Cài đặt ứng dụng Toán Học Khai Sáng trên thiết bị' : 'Install Toán Học Khai Sáng App'}
    >
      <Download className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">{lang === 'vi' ? 'Cài App' : 'Install App'}</span>
    </button>
  );
}
