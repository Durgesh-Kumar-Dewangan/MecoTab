import React, { useMemo, useRef, useState } from "react";
import {
  Activity,
  BookOpen,
  ExternalLink,
  Globe,
  KeyRound,
  Maximize2,
  RefreshCw,
  Send,
} from "lucide-react";
import { PlatformCategory, PlatformEntity } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiMonogramBadge,
  GeminiPill,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";
import { PlatformManagerModal } from "../workspace/PlatformManagerModal";
import { FullAutofillModal } from "../workspace/FullAutofillModal";
import { SocialPublisherPanel } from "../workspace/SocialPublisherPanel";
import { getEmbedUrl } from "../../utils/chromeExtSync";
import { EmbeddedReaderModal } from "../browser/EmbeddedReaderModal";

export const SocialHub: React.FC = () => {
  const { platforms, openInAppTab, setShowAnalysisModal } = useNexus();

  const socialPlatforms = useMemo(
    () => platforms.filter((p) => p.category === PlatformCategory.SOCIAL && p.isEnabled),
    [platforms]
  );

  const [socialTab, setSocialTab] = useState<"APPS" | "BROADCAST">("APPS");
  const [selectedId, setSelectedId] = useState<string>("ALL");
  const [refreshMap, setRefreshMap] = useState<Record<string, number>>({});
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [autofillApp, setAutofillApp] = useState<PlatformEntity | null>(null);
  const [editingApp, setEditingApp] = useState<PlatformEntity | null>(null);
  const [showAddSocial, setShowAddSocial] = useState(false);
  const [readerApp, setReaderApp] = useState<PlatformEntity | null>(null);
  const miniIframeRefs = useRef<Record<string, HTMLIFrameElement | null>>({});
  const activeReaderRef = useRef<HTMLIFrameElement | null>(null);

  const displayed = useMemo(() => {
    if (selectedId === "ALL") return socialPlatforms;
    return socialPlatforms.filter((p) => p.id === selectedId);
  }, [selectedId, socialPlatforms]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[#757B82]">
            Social & Media Hub / Isolated Sessions • Broadcasts
          </p>
          <h1 className="text-[28px] font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7]">
            Social & Media
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <OrvionCapsuleButton
            label="Analytics"
            leadingIcon={<Activity className="w-3.5 h-3.5" />}
            onClick={() => setShowAnalysisModal(true)}
          />
          <OrvionCapsuleButton
            label="+ Add Social App"
            limeFill
            onClick={() => setShowAddSocial(true)}
          />
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <GeminiFilterPill
          label={`Social & Media Apps (${socialPlatforms.length})`}
          selected={socialTab === "APPS"}
          onClick={() => setSocialTab("APPS")}
        />
        <GeminiFilterPill
          label="Broadcast & Schedule"
          selected={socialTab === "BROADCAST"}
          onClick={() => setSocialTab("BROADCAST")}
        />
      </div>

      {socialTab === "APPS" ? (
        <div className="space-y-4">
          {/* App Selector Icons */}
          <GeminiCard className="p-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <GeminiFilterPill
                label="All Media Apps"
                selected={selectedId === "ALL"}
                onClick={() => setSelectedId("ALL")}
              />
              {socialPlatforms.map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setSelectedId((cur) => (cur === app.id ? "ALL" : app.id))}
                  className={`inline-flex items-center gap-2 h-9 px-3 rounded-full text-[12px] font-medium transition-colors cursor-pointer ${
                    selectedId === app.id
                      ? "bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315]"
                      : "bg-[#F6F7F7] dark:bg-[#1D2126] text-[#111315] dark:text-[#F3F5F7] border border-[#E0E3E6] dark:border-[#2B313A]"
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-[#C6F432] text-[#111315] text-[10px] font-bold flex items-center justify-center">
                    {app.name.slice(0, 2).toUpperCase()}
                  </span>
                  <span>{app.name}</span>
                </button>
              ))}
            </div>
          </GeminiCard>

          {/* Mini Browser Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {displayed.map((app) => {
              const targetUrl = app.profileUrl || app.url;
              const nonce = refreshMap[app.id] || 0;
              const proxySrc = getEmbedUrl(targetUrl, app.cookieContextId, { nonce });
              const collapsed = Boolean(collapsedMap[app.id]);
              const sigCount = app.savedSignups?.length ?? 0;

              return (
                <GeminiCard key={app.id} className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <GeminiMonogramBadge
                        initials={app.name.slice(0, 2).toUpperCase()}
                        lime={app.isPinned}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[15px] font-semibold truncate">{app.name}</span>
                          {app.secondaryMetricValue && (
                            <GeminiPill text={app.secondaryMetricValue} tone="lime" />
                          )}
                          {sigCount > 0 && (
                            <GeminiPill text={`${sigCount} Signup${sigCount > 1 ? "s" : ""}`} />
                          )}
                        </div>
                        <p className="text-[11px] text-[#757B82] truncate">
                          {app.handle || targetUrl}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        title="Open Fullscreen Browser View"
                        onClick={() =>
                          openInAppTab(targetUrl, app.name, app.name, app.cookieContextId)
                        }
                        className="w-8 h-8 rounded-full bg-[#C6F432] text-[#111315] flex items-center justify-center hover:bg-[#D7FA66] cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Open in Full In-App Tab"
                        onClick={() =>
                          openInAppTab(targetUrl, app.name, app.name, app.cookieContextId)
                        }
                        className="w-8 h-8 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        title="Saved Signups & Autofill"
                        onClick={() => setAutofillApp(app)}
                        className="w-8 h-8 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingApp(app)}
                        className="px-2.5 h-8 rounded-full text-[11px] font-medium bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] cursor-pointer"
                      >
                        Edit
                      </button>
                    </div>
                  </div>

                  {!collapsed && (
                    <div className="rounded-2xl overflow-hidden border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#0E1012]">
                      <div className="px-3 py-1.5 bg-[#F6F7F7] dark:bg-[#16191D] border-b border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <Globe className="w-3 h-3 text-[#C6F432] shrink-0" />
                          <span className="text-[11px] text-[#757B82] truncate">{targetUrl}</span>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            title="Reader Mode (Live Page Text)"
                            onClick={() => {
                              activeReaderRef.current = miniIframeRefs.current[app.id] || null;
                              setReaderApp(app);
                            }}
                            className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <BookOpen className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setRefreshMap((m) => ({ ...m, [app.id]: (m[app.id] || 0) + 1 }))
                            }
                            className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              openInAppTab(targetUrl, app.name, app.name, app.cookieContextId)
                            }
                            className="p-1 rounded-md hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <Maximize2 className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                      <iframe
                        ref={(el) => {
                          miniIframeRefs.current[app.id] = el;
                        }}
                        src={proxySrc}
                        title={`${app.name} Mini Browser`}
                        className="w-full h-[270px] border-0 bg-white"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSocialTab("BROADCAST")}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-medium bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                      Compose Broadcast
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedMap((prev) => ({ ...prev, [app.id]: !prev[app.id] }))
                      }
                      className="text-[11px] text-[#757B82] hover:underline cursor-pointer"
                    >
                      {collapsed ? "Show Mini Browser" : "Collapse Mini Browser"}
                    </button>
                  </div>
                </GeminiCard>
              );
            })}
          </div>
        </div>
      ) : (
        <SocialPublisherPanel />
      )}

      {(showAddSocial || editingApp) && (
        <PlatformManagerModal
          existing={editingApp}
          defaultCategory={PlatformCategory.SOCIAL}
          onClose={() => {
            setShowAddSocial(false);
            setEditingApp(null);
          }}
        />
      )}
      {autofillApp && (
        <FullAutofillModal platform={autofillApp} onClose={() => setAutofillApp(null)} />
      )}
      {readerApp && (
        <EmbeddedReaderModal
          title={readerApp.name}
          url={readerApp.profileUrl || readerApp.url}
          iframeRef={activeReaderRef}
          onClose={() => setReaderApp(null)}
        />
      )}
    </div>
  );
};
