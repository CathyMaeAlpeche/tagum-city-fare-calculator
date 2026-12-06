import React, {useState} from 'react';
import {Download, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
}) => {
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showGuideModal, setShowGuideModal] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuideModal(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          variant === 'card'
            ? 'inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] rounded-xl bg-[#D6457A] hover:bg-[#BE3567] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl border border-[#F0C6D6] bg-[#FDECF2] hover:bg-[#FADAE6] text-[#9E2452] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        {isInstallable ? (
          <Download className="w-4 h-4 shrink-0" />
        ) : (
          <Smartphone className="w-4 h-4 shrink-0" />
        )}
        <span>{isInstallable ? 'Install App' : 'Install on Phone'}</span>
      </button>

      {showGuideModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#231820]/45 backdrop-blur-xs p-4"
        >
          <div className="w-full max-w-md bg-white border border-[#EED9E2] rounded-2xl p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="pwa-guide-title"
                  className="text-lg font-bold text-[#231820]"
                >
                  Install Tagum City Fare Calculator
                </h3>
                <p className="mt-1 text-xs text-[#7D6370]">
                  Run full-screen from your home screen like a native app.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close install instructions"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#7D6370] hover:bg-[#FFF5F8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2 text-sm text-[#4E3944] list-decimal list-inside leading-relaxed">
                <li>
                  Open this page in <strong>Safari</strong> on your iPhone or
                  iPad.
                </li>
                <li>
                  Tap the <strong>Share</strong> icon in the browser toolbar.
                </li>
                <li>
                  Scroll down and tap <strong>Add to Home Screen</strong>, then
                  confirm <strong>Add</strong>.
                </li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2 text-sm text-[#4E3944] list-decimal list-inside leading-relaxed">
                <li>
                  Open the deployed app URL directly in{' '}
                  <strong>Google Chrome</strong> on your Android phone.
                </li>
                <li>
                  Tap the <strong>three-dot menu (⋮)</strong> in the top-right
                  corner of Chrome.
                </li>
                <li>
                  Tap <strong>Install app</strong> or{' '}
                  <strong>Add to Home screen</strong> and confirm.
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuideModal(false)}
              className="mt-5 w-full min-h-[44px] rounded-xl bg-[#D6457A] hover:bg-[#BE3567] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
};
