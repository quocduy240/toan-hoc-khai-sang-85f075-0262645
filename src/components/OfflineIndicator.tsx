import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import type { Lang } from '../types/app';

export function OfflineIndicator({ lang = 'vi' }: { lang?: Lang }) {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-sm border border-amber-300 bg-amber-950/95 px-3.5 py-2 text-xs font-medium text-amber-100 shadow-lg backdrop-blur-sm"
    >
      <WifiOff className="h-4 w-4 text-amber-300" />
      <span>
        {lang === 'vi'
          ? 'Đang ngoại tuyến — Học liệu đã lưu vẫn xem được, thay đổi sẽ đồng bộ khi có mạng.'
          : 'You are offline — Cached lessons remain available and sync when reconnected.'}
      </span>
    </div>
  );
}
