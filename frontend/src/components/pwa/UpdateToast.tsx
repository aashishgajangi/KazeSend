import { RefreshCw, X } from 'lucide-react';
import { useState } from 'react';

interface Props {
  onUpdate: () => void;
}

export function UpdateToast({ onUpdate }: Props) {
  const [dismissed, setDismissed] = useState(false);
  const [updating, setUpdating] = useState(false);

  if (dismissed) return null;

  async function handleUpdate() {
    setUpdating(true);
    onUpdate();
  }

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[100] w-[calc(100%-32px)] max-w-sm">
      <div className="bg-gray-900 text-white rounded-2xl shadow-xl p-4 flex items-center gap-3">
        <div className="w-9 h-9 rounded-xl bg-purple-600 flex items-center justify-center flex-shrink-0">
          <RefreshCw size={16} className={updating ? 'animate-spin' : ''} />
        </div>
        <div className="flex-1">
          <p className="text-sm font-semibold">Update available</p>
          <p className="text-xs text-gray-400 mt-0.5">A new version of KazeSend is ready</p>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={handleUpdate}
            disabled={updating}
            className="bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-3 py-1.5 rounded-lg transition-colors disabled:opacity-60"
          >
            {updating ? 'Updating…' : 'Update'}
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="p-1.5 text-gray-500 hover:text-gray-300 rounded-lg"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    </div>
  );
}
