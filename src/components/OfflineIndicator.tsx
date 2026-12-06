import React from 'react';
import {WifiOff} from 'lucide-react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 right-4 sm:right-auto z-50 inline-flex items-center gap-2 rounded-xl bg-[#231820] text-white px-4 py-2.5 text-xs font-medium shadow-lg"
    >
      <WifiOff className="w-4 h-4 text-[#F493B7] shrink-0" />
      <span>
        You are offline. Cached app files &amp; saved rates remain available,
        while live OpenStreetMap &amp; OSRM routing requires internet access.
      </span>
    </div>
  );
};
