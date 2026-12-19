import React, { useState } from "react";
import { CheckCircle2, Download, Smartphone, WifiOff, X } from "lucide-react";
import { useOnlineStatus, usePWAInstall } from "../../utils/usePWAInstall";
import { OrvionCapsuleButton } from "../BrandAndPrimitives";

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EFFCC2] text-[#111315] text-[11px] font-semibold">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Installed Offline App (Standalone)
      </span>
    );
  }

  if (isInstallable) {
    return (
      <OrvionCapsuleButton
        label="Install Offline Web App"
        limeFill
        leadingIcon={<Download className="w-3.5 h-3.5" />}
        onClick={() => void install()}
      />
    );
  }

  if (isIOS) {
    return (
      <>
        <OrvionCapsuleButton
          label="Install on iPhone / iPad"
          limeFill
          leadingIcon={<Smartphone className="w-3.5 h-3.5" />}
          onClick={() => setShowIOSGuide(true)}
        />
        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-5 shadow-2xl space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-[15px] font-semibold">Install on iOS Safari</h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="w-7 h-7 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA] leading-relaxed">
                1. Tap the <strong>Share</strong> icon in Safari's toolbar.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.<br />
                3. NexusDesk launches full-screen offline using local storage.
              </p>
              <OrvionCapsuleButton
                label="Got It"
                limeFill
                className="w-full justify-center"
                onClick={() => setShowIOSGuide(false)}
              />
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] text-[11px] text-[#757B82] dark:text-[#98A0AA]">
      <Smartphone className="w-3.5 h-3.5" />
      Use Browser Menu → "Install App" / "Add to Home Screen"
    </span>
  );
};

export const OfflineStatusBanner: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="rounded-2xl sm:rounded-full bg-[#FEF3C7] text-[#92400E] border border-[#F59E0B]/40 px-3 py-1.5 flex items-center gap-2 text-[11px] font-semibold">
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>Offline Mode — Local IndexedDB & OPFS storage active</span>
    </div>
  );
};
