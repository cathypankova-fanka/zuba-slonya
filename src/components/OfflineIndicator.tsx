import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const [compact, setCompact] = useState(false);
  useEffect(() => {
    if (isOnline) { setCompact(false); return; }
    const timer = window.setTimeout(() => setCompact(true), 2500);
    return () => window.clearTimeout(timer);
  }, [isOnline]);

  if (isOnline) return null;

  return (
    <div role="status" style={{bottom:'max(4px, env(safe-area-inset-bottom))'}}
      className={`pointer-events-none fixed left-2 z-50 flex items-center gap-2 rounded-2xl bg-[#c97209] text-xs font-display font-bold text-white shadow-lg ${compact ? 'p-1 opacity-80' : 'px-3 py-2'}`}>
      <WifiOff className="w-4 h-4" />
      <span className={compact ? 'sr-only' : undefined}>Игра работает без интернета</span>
    </div>
  );
};
