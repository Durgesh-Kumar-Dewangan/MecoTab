import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Compass,
  Copy,
  ExternalLink,
  Globe,
  Layers,
  Minimize2,
  Puzzle,
  Sparkles,
  StickyNote,
  Wand2,
  X,
} from "lucide-react";
import { useNexus } from "../../context/NexusContext";

type DockSection = "AUTOFILL" | "JUMP" | "TABS";

export const FloatingExtensionDock: React.FC = () => {
  const {
    settings,
    profile,
    platforms,
    answerVault,
    browserTabs,
    activeTabId,
    setExtensionDockMinimized,
    setExtensionDockVisible,
    buildAutofillMessagePayload,
    openInAppTab,
    switchToRecentTab,
    setShowSetupScreen,
    setIsQuickCaptureOpen,
    notifyStatus,
  } = useNexus();

  const visible = settings.extensionDockVisible !== false;
  const minimized = settings.extensionDockMinimized !== false;

  const [section, setSection] = useState<DockSection>("AUTOFILL");
  const [jumpUrl, setJumpUrl] = useState("");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [pos, setPos] = useState<{ x: number; y: number }>(() => {
    if (typeof window === "undefined") return { x: 24, y: 120 };
    return {
      x: Math.max(12, window.innerWidth - 68),
      y: Math.max(96, window.innerHeight - 170),
    };
  });

  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const clamp = () => {
      const w = minimized ? 54 : Math.min(324, window.innerWidth - 16);
      const h = minimized ? 54 : Math.min(440, window.innerHeight - 24);
      setPos((p) => ({
        x: Math.min(Math.max(8, p.x), Math.max(8, window.innerWidth - w - 8)),
        y: Math.min(Math.max(8, p.y), Math.max(8, window.innerHeight - h - 8)),
      }));
    };
    clamp();
    window.addEventListener("resize", clamp);
    return () => window.removeEventListener("resize", clamp);
  }, [minimized]);

  const perDataRows = useMemo(() => {
    const rows: Array<{ key: string; label: string; value: string }> = [
      { key: "name", label: "Full Name", value: profile.fullName },
      { key: "email", label: "Gmail / Email", value: profile.email },
      { key: "phone", label: "Phone", value: profile.phone },
      { key: "loc", label: "Location", value: profile.location },
      { key: "head", label: "Headline", value: profile.headline },
      {
        key: "gh",
        label: "GitHub",
        value: profile.githubHandle
          ? `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
          : "",
      },
      { key: "li", label: "LinkedIn", value: profile.linkedinUrl },
      { key: "pf", label: "Portfolio", value: profile.portfolioUrl },
      { key: "skills", label: "Skills", value: profile.skillsCsv },
    ];
    (profile.customColumns ?? []).forEach((col) => {
      rows.push({
        key: `col_${col.id}`,
        label: col.columnTitle,
        value: col.value,
      });
    });
    platforms.forEach((pl) => {
      (pl.savedSignups ?? []).forEach((sg) => {
        rows.push({
          key: `sg_${sg.id}`,
          label: `${sg.accountLabel} (${pl.name})`,
          value: sg.emailOrGmail || sg.usernameOrHandle,
        });
      });
    });
    answerVault.slice(0, 4).forEach((ans) => {
      rows.push({
        key: `ans_${ans.id}`,
        label: ans.questionPattern.slice(0, 28),
        value: ans.approvedAnswer,
      });
    });
    return rows.filter((r) => r.value.trim().length > 0);
  }, [answerVault, platforms, profile]);

  if (!visible) return null;

  const beginDrag = (e: React.PointerEvent, allowFromButton = false) => {
    if (!allowFromButton && (e.target as HTMLElement)?.closest("button,a,input,select")) {
      return;
    }
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const moveDrag = (e: React.PointerEvent) => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
      dragRef.current.moved = true;
    }
    const w = minimized ? 54 : Math.min(324, window.innerWidth - 16);
    const h = minimized ? 54 : Math.min(440, window.innerHeight - 24);
    setPos({
      x: Math.min(Math.max(8, dragRef.current.origX + dx), Math.max(8, window.innerWidth - w - 8)),
      y: Math.min(Math.max(8, dragRef.current.origY + dy), Math.max(8, window.innerHeight - h - 8)),
    });
  };

  const endDrag = (onTap?: () => void) => {
    if (!dragRef.current.active) return;
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (!wasMoved && onTap) onTap();
  };

  const copyItem = async (key: string, label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1400);
      notifyStatus(`Copied ${label}`);
    } catch {
      notifyStatus("Clipboard access unavailable");
    }
  };

  const triggerFloatingAutofill = () => {
    const payload = buildAutofillMessagePayload(null);
    const iframes = Array.from(document.querySelectorAll("iframe"));
    let sent = 0;
    iframes.forEach((frame) => {
      if (frame.contentWindow) {
        frame.contentWindow.postMessage(payload, "*");
        sent += 1;
      }
    });
    if (sent > 0) {
      notifyStatus(`Broadcasted autofill payload to ${sent} active web view(s)!`);
    } else {
      void copyItem(
        "all_bundle",
        "Profile Summary",
        `${profile.fullName} | ${profile.email} | ${profile.phone} | ${profile.linkedinUrl}`
      );
    }
  };

  const handleJumpToUrl = (rawUrl: string, label = "External Site") => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    const finalUrl = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    openInAppTab(finalUrl, label, label, `ctx_ext_${Date.now()}`);
    setJumpUrl("");
  };

  if (minimized) {
    return (
      <div
        style={{ left: pos.x, top: pos.y }}
        onPointerDown={(e) => beginDrag(e, true)}
        onPointerMove={moveDrag}
        onPointerUp={() => endDrag(() => setExtensionDockMinimized(false))}
        title="Drag to move • Tap to open NexusDesk Floating Extension"
        className="fixed z-45 w-12 h-12 rounded-full bg-[#0E1012] border-2 border-[#C6F432] shadow-2xl flex items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none no-print hover:scale-105 transition-transform"
      >
        <img
          src="/assets/aistudio/Screenshot_20261218-105427_17fa56fa.png"
          alt="NexusDesk Companion"
          className="w-7 h-7 object-contain pointer-events-none"
        />
        <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#C6F432] text-[#111315] flex items-center justify-center shadow-xs">
          <Puzzle className="w-2.5 h-2.5" />
        </span>
      </div>
    );
  }

  return (
    <div
      style={{ left: pos.x, top: pos.y }}
      className="fixed z-45 w-[316px] max-w-[92vw] rounded-[22px] bg-[#111315]/98 text-[#F3F5F7] border border-[#2B313A] shadow-2xl backdrop-blur-md overflow-hidden flex flex-col no-print"
    >
      {/* Drag & Hold Handle Header */}
      <div
        onPointerDown={(e) => beginDrag(e, false)}
        onPointerMove={moveDrag}
        onPointerUp={() => endDrag()}
        className="px-3 py-2.5 bg-[#16191D] border-b border-[#2B313A] flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing touch-none select-none"
      >
        <div className="flex items-center gap-2 min-w-0">
          <img
            src="/assets/aistudio/Screenshot_20261218-105427_17fa56fa.png"
            alt="NexusDesk"
            className="w-5 h-5 rounded-md object-contain shrink-0"
          />
          <div className="min-w-0">
            <p className="text-[12px] font-semibold truncate text-[#F3F5F7]">
              Floating Extension
            </p>
            <p className="text-[9px] text-[#98A0AA] truncate">
              Drag & Hold • Jump & Autofill
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setIsQuickCaptureOpen(true)}
            title="Open Quick-Capture Scratchpad & Pinboard"
            className="w-7 h-7 rounded-full bg-[#1D2126] border border-[#2B313A] flex items-center justify-center text-[#C6F432] cursor-pointer hover:border-[#C6F432]"
          >
            <StickyNote className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setShowSetupScreen(true)}
            title="Download Browser Extensions (Chrome, Firefox, Safari)"
            className="h-7 px-2 rounded-full bg-[#1D2126] border border-[#2B313A] text-[10px] font-medium text-[#C6F432] cursor-pointer hover:border-[#C6F432]"
          >
            Get Ext
          </button>
          <button
            type="button"
            onClick={() => setExtensionDockMinimized(true)}
            title="Hide as floating icon"
            className="w-7 h-7 rounded-full bg-[#1D2126] border border-[#2B313A] flex items-center justify-center text-[#F3F5F7] cursor-pointer hover:border-[#C6F432]"
          >
            <Minimize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setExtensionDockVisible(false)}
            title="Close floating window (re-enable in Settings -> Browser Extension)"
            className="w-7 h-7 rounded-full bg-[#1D2126] border border-[#2B313A] flex items-center justify-center text-[#98A0AA] hover:text-red-400 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Section Switcher */}
      <div className="px-2.5 py-2 bg-[#16191D] border-b border-[#2B313A] grid grid-cols-3 gap-1.5">
        {(
          [
            { id: "AUTOFILL", label: "Autofill", icon: <Sparkles className="w-3 h-3" /> },
            { id: "JUMP", label: "Jump Site", icon: <Globe className="w-3 h-3" /> },
            { id: "TABS", label: `Tabs (${browserTabs.length})`, icon: <Layers className="w-3 h-3" /> },
          ] as Array<{ id: DockSection; label: string; icon: React.ReactNode }>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSection(t.id)}
            className={`h-7 rounded-full text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-colors ${
              section === t.id
                ? "bg-[#C6F432] text-[#111315]"
                : "bg-[#1D2126] text-[#98A0AA] border border-[#2B313A]"
            }`}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {/* Body */}
      <div className="p-2.5 max-h-[320px] overflow-y-auto space-y-2">
        {section === "AUTOFILL" && (
          <>
            <button
              type="button"
              onClick={triggerFloatingAutofill}
              className="w-full h-9 rounded-full bg-[#C6F432] text-[#111315] text-[12px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer hover:bg-[#D7FA66]"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>1-Click Smart Autofill Active Page</span>
            </button>

            <div className="space-y-1.5">
              {perDataRows.map((row) => (
                <div
                  key={row.key}
                  className="rounded-xl bg-[#1D2126] border border-[#2B313A] px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-[9px] font-bold uppercase tracking-wider text-[#98A0AA]">
                      {row.label}
                    </p>
                    <p className="text-[11px] text-[#F3F5F7] truncate">{row.value}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyItem(row.key, row.label, row.value)}
                    className="shrink-0 h-6 px-2 rounded-full bg-[#111315] border border-[#2B313A] text-[10px] font-semibold text-[#C6F432] inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedKey === row.key ? (
                      <>
                        <Check className="w-2.5 h-2.5" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-2.5 h-2.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              ))}
            </div>
          </>
        )}

        {section === "JUMP" && (
          <>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleJumpToUrl(jumpUrl, "Quick Site");
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                value={jumpUrl}
                onChange={(e) => setJumpUrl(e.target.value)}
                placeholder="Jump to any URL (e.g. wellfound.com)"
                className="flex-1 h-8 rounded-full bg-[#1D2126] border border-[#2B313A] px-3 text-[11px] text-[#F3F5F7]"
              />
              <button
                type="submit"
                className="h-8 px-3 rounded-full bg-[#C6F432] text-[#111315] text-[11px] font-bold cursor-pointer"
              >
                Go
              </button>
            </form>

            <div className="grid grid-cols-2 gap-1.5">
              {platforms
                .filter((p) => p.isEnabled)
                .slice(0, 10)
                .map((pl) => (
                  <div
                    key={pl.id}
                    className="rounded-xl bg-[#1D2126] border border-[#2B313A] px-2.5 py-2 flex items-center justify-between gap-1"
                  >
                    <button
                      type="button"
                      onClick={() => handleJumpToUrl(pl.url, pl.name)}
                      className="text-[11px] font-semibold text-[#F3F5F7] hover:text-[#C6F432] truncate text-left cursor-pointer flex-1"
                    >
                      {pl.name}
                    </button>
                    <a
                      href={pl.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={`Open ${pl.name} in browser tab`}
                      className="text-[#98A0AA] hover:text-[#C6F432] shrink-0"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                ))}
            </div>
          </>
        )}

        {section === "TABS" && (
          <div className="space-y-1.5">
            {browserTabs.length === 0 ? (
              <p className="text-[11px] text-[#98A0AA] text-center py-4">
                No active in-app tabs yet. Use Jump Site to open one!
              </p>
            ) : (
              browserTabs.map((tab) => {
                const isActive = tab.id === activeTabId;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => switchToRecentTab(tab.id)}
                    className={`w-full rounded-xl px-2.5 py-2 border text-left flex items-center justify-between gap-2 cursor-pointer ${
                      isActive
                        ? "bg-[#C6F432] text-[#111315] border-transparent font-semibold"
                        : "bg-[#1D2126] text-[#F3F5F7] border-[#2B313A]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] truncate">{tab.title}</p>
                      <p className="text-[9px] opacity-75 truncate">{tab.url}</p>
                    </div>
                    <Compass className="w-3.5 h-3.5 shrink-0" />
                  </button>
                );
              })
            )}
          </div>
        )}
      </div>
    </div>
  );
};
