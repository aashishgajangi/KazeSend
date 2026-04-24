import { WifiOff, Wifi } from 'lucide-react';
import { useEffect, useState } from 'react';

interface Props {
  isOnline: boolean;
}

export function OfflineBar({ isOnline }: Props) {
  const [show, setShow] = useState(false);
  const [wasOffline, setWasOffline] = useState(false);

  useEffect(() => {
    if (!isOnline) {
      setShow(true);
      setWasOffline(true);
    } else if (wasOffline) {
      // Show "back online" briefly
      setShow(true);
      const t = setTimeout(() => setShow(false), 3000);
      return () => clearTimeout(t);
    }
  }, [isOnline]);

  if (!show) return null;

  return (
    <div
      className={`fixed top-0 left-0 right-0 z-[100] flex items-center justify-center gap-2 py-2 px-4 text-sm font-medium transition-all ${
        isOnline
          ? 'bg-green-500 text-white'
          : 'bg-gray-900 text-white'
      }`}
    >
      {isOnline ? (
        <>
          <Wifi size={15} />
          Back online
        </>
      ) : (
        <>
          <WifiOff size={15} />
          You're offline — changes will sync when reconnected
        </>
      )}
    </div>
  );
}
