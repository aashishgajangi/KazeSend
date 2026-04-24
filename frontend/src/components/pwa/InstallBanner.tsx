import { useState } from 'react';
import { X, Download, Smartphone } from 'lucide-react';

interface Props {
  onInstall: () => Promise<boolean>;
  onDismiss: () => void;
}

export function InstallBanner({ onInstall, onDismiss }: Props) {
  const [installing, setInstalling] = useState(false);

  async function handleInstall() {
    setInstalling(true);
    await onInstall();
    setInstalling(false);
  }

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-3 md:p-4 md:bottom-4 md:left-4 md:right-auto">
      <div className="bg-white rounded-2xl shadow-xl border border-gray-100 p-4 flex items-center gap-3 md:w-80">
        <div className="w-11 h-11 rounded-xl bg-purple-100 flex items-center justify-center flex-shrink-0">
          <img src="/icon-96.png" alt="KazeSend" className="w-8 h-8 rounded-lg" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-gray-900">Install KazeSend</p>
          <p className="text-xs text-gray-500 mt-0.5">Add to home screen for the best experience</p>
        </div>
        <div className="flex items-center gap-1 flex-shrink-0">
          <button
            onClick={handleInstall}
            disabled={installing}
            className="flex items-center gap-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors disabled:opacity-60"
          >
            <Download size={13} />
            {installing ? 'Installing…' : 'Install'}
          </button>
          <button
            onClick={onDismiss}
            className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={16} />
          </button>
        </div>
      </div>
    </div>
  );
}

// iOS-specific manual instructions (Safari doesn't support beforeinstallprompt)
export function IOSInstallBanner({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 p-3">
      <div className="bg-gray-900 text-white rounded-2xl p-4 relative">
        <button
          onClick={onDismiss}
          className="absolute top-3 right-3 p-1 text-gray-400 hover:text-white"
        >
          <X size={16} />
        </button>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-600 flex items-center justify-center flex-shrink-0 mt-0.5">
            <Smartphone size={20} />
          </div>
          <div>
            <p className="text-sm font-semibold mb-1">Install KazeSend on iOS</p>
            <p className="text-xs text-gray-300 leading-relaxed">
              Tap the <strong className="text-white">Share</strong> button{' '}
              <span className="inline-block bg-gray-700 rounded px-1 text-xs">⬆</span>{' '}
              at the bottom of your browser, then tap{' '}
              <strong className="text-white">"Add to Home Screen"</strong>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
