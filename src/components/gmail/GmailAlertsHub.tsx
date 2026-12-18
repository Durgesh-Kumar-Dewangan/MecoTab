import React, { useMemo, useState } from "react";
import { Bell, Mail, RefreshCw, SlidersHorizontal, X } from "lucide-react";
import {
  EmailType,
  EMAIL_TYPE_LABELS,
  GmailThreadEntity,
  NotificationDeliveryMode,
  NOTIFICATION_MODE_LABELS,
  PrimaryHub,
  REPLY_SIGNAL_LABELS,
  ReplySignal,
} from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiEmptyState,
  GeminiFilterPill,
  GeminiMonogramBadge,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
  OrvionHatchSplineChart,
} from "../BrandAndPrimitives";

export const GmailAlertsHub: React.FC = () => {
  const {
    gmailThreads,
    jobs,
    settings,
    syncGmailNow,
    markThreadRead,
    reclassifyGmailThread,
    triggerTestPlatformNotification,
    saveNotificationRules,
    setCurrentHub,
    selectJob,
    notifyStatus,
  } = useNexus();

  const [selectedType, setSelectedType] = useState<string>("ALL");
  const [showRulesDrawer, setShowRulesDrawer] = useState(false);
  const [selectedThread, setSelectedThread] = useState<GmailThreadEntity | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);

  // Rules drawer local state
  const [mode, setMode] = useState(settings.notificationMode);
  const [quietEnabled, setQuietEnabled] = useState(settings.quietHoursEnabled);
  const [quietStart, setQuietStart] = useState(settings.quietStartHour);
  const [quietEnd, setQuietEnd] = useState(settings.quietEndHour);
  const [notifyJob, setNotifyJob] = useState(settings.notifyJobApplications);
  const [notifyFreelance, setNotifyFreelance] = useState(settings.notifyFreelanceClient);
  const [notifyOutreach, setNotifyOutreach] = useState(settings.notifyOutreach);
  const [notifyCoding, setNotifyCoding] = useState(settings.notifyCodingDev);

  const filteredThreads = useMemo(() => {
    if (selectedType === "ALL") return gmailThreads;
    return gmailThreads.filter((t) => t.emailType === selectedType);
  }, [gmailThreads, selectedType]);

  const unreadCount = useMemo(
    () => gmailThreads.filter((t) => t.isUnread).length,
    [gmailThreads]
  );

  const requestBrowserNotifications = async () => {
    if (typeof Notification === "undefined") {
      notifyStatus("Browser Notification API unavailable in this environment");
      return;
    }
    const perm = await Notification.requestPermission();
    notifyStatus(`Browser alert permission: ${perm}`);
  };

  return (
    <div className="space-y-4">
      {/* Signals Hero Card */}
      <GeminiCard className="space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[12px] font-medium text-[#757B82] dark:text-[#98A0AA]">
              Inbox Signals & Platform Correlation
            </p>
            <div className="flex items-center gap-2.5">
              <p className="text-[28px] font-semibold tracking-tight text-[#111315] dark:text-[#F3F5F7] tabular-nums">
                {gmailThreads.length} Threads
              </p>
              {unreadCount > 0 && <GeminiPill text={`${unreadCount} Unread`} tone="lime" />}
            </div>
            <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
              {settings.gmailOAuthConnected
                ? `Connected: ${settings.gmailConnectedEmail || "Google OAuth"}`
                : "Local thread correlation active (Configure OAuth in Setup for live Gmail)"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <OrvionCapsuleButton
              label="Rules"
              leadingIcon={<SlidersHorizontal className="w-3.5 h-3.5" />}
              onClick={() => setShowRulesDrawer((v) => !v)}
            />
            <OrvionCapsuleButton
              label={isSyncing ? "Syncing..." : "Sync"}
              limeFill
              disabled={isSyncing}
              leadingIcon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={async () => {
                setIsSyncing(true);
                try {
                  await syncGmailNow();
                } finally {
                  setIsSyncing(false);
                }
              }}
            />
          </div>
        </div>
        <OrvionHatchSplineChart
          points={[2, 4, 3, 6, 5, Math.max(4, gmailThreads.length)]}
          deltaBadgeText={`${unreadCount} new`}
        />
      </GeminiCard>

      {/* Delivery & Quiet Hours Rules Drawer */}
      {showRulesDrawer && (
        <GeminiCard subtle className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[15px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
              Delivery & Quiet Hours Rules
            </h3>
            <OrvionCapsuleButton
              label="Request Browser Alerts"
              leadingIcon={<Bell className="w-3.5 h-3.5" />}
              onClick={() => void requestBrowserNotifications()}
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {Object.values(NotificationDeliveryMode).map((m) => (
              <GeminiFilterPill
                key={m}
                label={NOTIFICATION_MODE_LABELS[m]}
                selected={mode === m}
                onClick={() => setMode(m)}
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
              <input
                type="checkbox"
                checked={quietEnabled}
                onChange={(e) => setQuietEnabled(e.target.checked)}
                className="w-4 h-4 accent-[#111315] dark:accent-[#C6F432]"
              />
              <span>Quiet Hours</span>
            </label>
            {quietEnabled && (
              <div className="flex items-center gap-2 text-[12px]">
                <label className="flex items-center gap-1">
                  Start:
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={quietStart}
                    onChange={(e) => setQuietStart(Number(e.target.value))}
                    className="w-14 rounded-lg border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2 py-1"
                  />
                </label>
                <label className="flex items-center gap-1">
                  End:
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={quietEnd}
                    onChange={(e) => setQuietEnd(Number(e.target.value))}
                    className="w-14 rounded-lg border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2 py-1"
                  />
                </label>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[12px]">
            {[
              { label: "Job Applications", val: notifyJob, set: setNotifyJob },
              { label: "Freelance / Client", val: notifyFreelance, set: setNotifyFreelance },
              { label: "Outreach", val: notifyOutreach, set: setNotifyOutreach },
              { label: "Coding / Dev", val: notifyCoding, set: setNotifyCoding },
            ].map((item) => (
              <label key={item.label} className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={item.val}
                  onChange={(e) => item.set(e.target.checked)}
                  className="w-4 h-4 accent-[#111315] dark:accent-[#C6F432]"
                />
                <span>{item.label}</span>
              </label>
            ))}
          </div>

          <div className="flex justify-end gap-2">
            <OrvionCapsuleButton label="Close" onClick={() => setShowRulesDrawer(false)} />
            <OrvionCapsuleButton
              label="Save Rules"
              filledDark
              onClick={() => {
                saveNotificationRules({
                  mode,
                  quietHoursEnabled: quietEnabled,
                  quietStart,
                  quietEnd,
                  notifyJob,
                  notifyFreelance,
                  notifyOutreach,
                  notifyCoding,
                });
                setShowRulesDrawer(false);
              }}
            />
          </div>
        </GeminiCard>
      )}

      {/* Email Type Filters */}
      <div className="flex flex-wrap gap-1.5">
        <GeminiFilterPill
          label="All Types"
          selected={selectedType === "ALL"}
          onClick={() => setSelectedType("ALL")}
        />
        {Object.values(EmailType).map((type) => (
          <GeminiFilterPill
            key={type}
            label={EMAIL_TYPE_LABELS[type]}
            selected={selectedType === type}
            onClick={() => setSelectedType(type)}
          />
        ))}
      </div>

      {/* Threads */}
      {filteredThreads.length === 0 ? (
        <GeminiEmptyState
          icon={<Mail className="w-5 h-5" />}
          title="No correlated threads yet"
          message="Tap Sync to pull recent signals or correlate platform activity."
        />
      ) : (
        <div className="space-y-3">
          {filteredThreads.map((thread) => {
            const signalTone =
              thread.replySignal === ReplySignal.INTERVIEW || thread.replySignal === ReplySignal.OFFER
                ? "lime"
                : thread.replySignal === ReplySignal.REJECTION
                  ? "danger"
                  : thread.replySignal === ReplySignal.QUESTION
                    ? "amber"
                    : "neutral";
            return (
              <GeminiCard
                key={thread.id}
                onClick={() => {
                  markThreadRead(thread);
                  setSelectedThread(thread);
                }}
                className="space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <GeminiMonogramBadge
                      initials={thread.exactPlatformName.slice(0, 2) || thread.sender.slice(0, 2)}
                      lime={thread.isUnread}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-semibold text-[#111315] dark:text-[#F3F5F7] truncate">
                          {thread.sender}
                        </span>
                        {thread.isUnread && (
                          <span className="w-2 h-2 rounded-full bg-[#C6F432] shrink-0" />
                        )}
                      </div>
                      <p className="text-[12px] font-medium text-[#111315] dark:text-[#F3F5F7] truncate">
                        {thread.subject}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5 shrink-0">
                    <GeminiPill text={thread.exactPlatformName} tone="dark" />
                    <GeminiPill text={REPLY_SIGNAL_LABELS[thread.replySignal]} tone={signalTone} />
                  </div>
                </div>
                <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA] line-clamp-2">
                  {thread.snippet}
                </p>
              </GeminiCard>
            );
          })}
        </div>
      )}

      {/* Thread Detail & Reclassification Modal */}
      {selectedThread && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-lg rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-[17px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
                  {selectedThread.subject}
                </h3>
                <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">
                  From: {selectedThread.sender} ({selectedThread.senderEmail})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedThread(null)}
                aria-label="Close thread detail"
                className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <GeminiPill text={selectedThread.exactPlatformName} tone="dark" />
              <GeminiPill text={REPLY_SIGNAL_LABELS[selectedThread.replySignal]} tone="lime" />
              <GeminiPill text={EMAIL_TYPE_LABELS[selectedThread.emailType]} tone="neutral" />
            </div>

            <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3.5 text-[13px] text-[#111315] dark:text-[#F3F5F7] whitespace-pre-wrap">
              {selectedThread.bodyPreview}
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82] dark:text-[#98A0AA]">
                Reclassify Email Type
              </span>
              <div className="flex flex-wrap gap-1.5">
                {Object.values(EmailType).map((t) => (
                  <GeminiFilterPill
                    key={t}
                    label={EMAIL_TYPE_LABELS[t]}
                    selected={selectedThread.emailType === t}
                    onClick={() => {
                      reclassifyGmailThread(selectedThread, t);
                      setSelectedThread({ ...selectedThread, emailType: t });
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
              <OrvionCapsuleButton
                label="Test Alert Rule"
                leadingIcon={<Bell className="w-3.5 h-3.5" />}
                onClick={() => triggerTestPlatformNotification(selectedThread)}
              />
              {selectedThread.correlatedJobId &&
                jobs.some((j) => j.id === selectedThread.correlatedJobId) && (
                  <OrvionCapsuleButton
                    label="Jump to Linked Role"
                    limeFill
                    onClick={() => {
                      selectJob(selectedThread.correlatedJobId);
                      setCurrentHub(PrimaryHub.WORKSPACE);
                      setSelectedThread(null);
                    }}
                  />
                )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
