import React, { useEffect, useState } from "react";
import { Copy, Minus, Power, Square, X } from "lucide-react";

interface DesktopWindowBarProps {
  isMaximized: boolean;
  onMaximizedChange: (max: boolean) => void;
}

export const DesktopWindowBar: React.FC<DesktopWindowBarProps> = ({
  isMaximized,
  onMaximizedChange,
}) => {
  const bridge = typeof window !== "undefined" ? window.zaqdeskDesktop : undefined;
  const [autoLaunch, setAutoLaunch] = useState(false);

  useEffect(() => {
    if (!bridge) return;
    let active = true;
    bridge
      .getAutoLaunch()
      .then((val) => {
        if (active) setAutoLaunch(Boolean(val));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [bridge]);

  if (!bridge?.isElectron) return null;

  const handleToggleAutoLaunch = async () => {
    try {
      const next = await bridge.setAutoLaunch(!autoLaunch);
      setAutoLaunch(Boolean(next));
    } catch {
      // ignore IPC failure
    }
  };

  return (
    <div className="electron-drag h-9 shrink-0 px-3 flex items-center justify-between bg-[#F6F7F7] dark:bg-[#16191D] border-b border-[#E0E3E6] dark:border-[#2B313A] select-none no-print">
      <div className="flex items-center gap-2 min-w-0">
        <span className="w-2.5 h-2.5 rounded-[4px] bg-[#C6F432] shrink-0" />
        <span className="text-[12px] font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7]">
          ZaQDesk
        </span>
        <span className="text-[10px] font-medium text-[#757B82] dark:text-[#98A0AA] hidden sm:inline">
          Desktop Studio
        </span>
      </div>

      <div className="electron-no-drag flex items-center gap-1">
        <button
          type="button"
          onClick={() => void handleToggleAutoLaunch()}
          title={
            autoLaunch
              ? "Windows Startup: ON (click to disable)"
              : "Windows Startup: OFF (click to launch on login)"
          }
          className={`inline-flex items-center gap-1 h-6 px-2 rounded-full text-[10px] font-semibold transition-colors cursor-pointer mr-1 ${
            autoLaunch
              ? "bg-[#C6F432] text-[#111315]"
              : "bg-white dark:bg-[#1D2126] text-[#757B82] border border-[#E0E3E6] dark:border-[#2B313A] hover:text-[#111315] dark:hover:text-[#F3F5F7]"
          }`}
        >
          <Power className="w-3 h-3" />
          <span>{autoLaunch ? "Startup ON" : "Startup"}</span>
        </button>

        <button
          type="button"
          aria-label="Minimize window"
          onClick={() => void bridge.minimize()}
          className="w-7 h-6 rounded-lg flex items-center justify-center text-[#757B82] hover:bg-[#E7E9EB] dark:hover:bg-[#23282F] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          aria-label={isMaximized ? "Restore window" : "Maximize window"}
          onClick={() =>
            void bridge.toggleMaximize().then((max) => onMaximizedChange(Boolean(max)))
          }
          className="w-7 h-6 rounded-lg flex items-center justify-center text-[#757B82] hover:bg-[#E7E9EB] dark:hover:bg-[#23282F] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
        >
          {isMaximized ? (
            <Copy className="w-3 h-3" />
          ) : (
            <Square className="w-3 h-3" />
          )}
        </button>

        <button
          type="button"
          aria-label="Hide window to tray"
          onClick={() => void bridge.close()}
          className="w-7 h-6 rounded-lg flex items-center justify-center text-[#757B82] hover:bg-red-500 hover:text-white cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
