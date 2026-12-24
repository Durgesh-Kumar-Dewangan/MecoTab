import React, { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  Layers,
  Lock,
  Play,
  Plus,
  QrCode,
  Send,
  ShieldCheck,
  Trash2,
  Unlock,
  Workflow,
} from "lucide-react";
import { AutoRuleAction, AutoRuleItem, AutoRuleTrigger } from "../../types/powerSuite";
import { PowerSuiteState } from "../../utils/usePowerSuiteStore";
import {
  decryptTextWithPassphrase,
  encryptTextWithPassphrase,
} from "../../utils/cryptoVault";
import { triggerBlobDownload } from "../../utils/zipExporter";
import { useNexus } from "../../context/NexusContext";
import { QrScannerPanel } from "../setup/QrScannerPanel";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

interface Props {
  state: PowerSuiteState;
  setState: React.Dispatch<React.SetStateAction<PowerSuiteState>>;
}

export const SecuritySyncRulesPanel: React.FC<Props> = ({ state, setState }) => {
  const {
    browserTabs,
    openInAppTab,
    appliedRecords,
    deadlines,
    dsaProblems,
    addDailyTask,
    saveDailyJournalEntry,
    dailyJournal,
    exportCompletePlatformSnapshot,
    notifyStatus,
  } = useNexus();

  const [tab, setTab] = useState<"VAULT" | "P2P" | "SESSIONS" | "RULES">("VAULT");

  // #9 Encrypted Local Vault (AES-GCM via Web Crypto)
  const [passphrase, setPassphrase] = useState("");
  const [vaultLabel, setVaultLabel] = useState("");
  const [vaultCat, setVaultCat] = useState<"ID_NOTE" | "RECOVERY" | "CREDENTIAL" | "PRIVATE">("PRIVATE");
  const [vaultSecret, setVaultSecret] = useState("");
  const [decryptedMap, setDecryptedMap] = useState<Record<string, string>>({});
  const [vaultErr, setVaultErr] = useState("");

  // #10 P2P WebRTC QR Instant Drop
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const [p2pRole, setP2pRole] = useState<"IDLE" | "SENDER" | "RECEIVER">("IDLE");
  const [p2pConnected, setP2pConnected] = useState(false);
  const [p2pSignalOut, setP2pSignalOut] = useState("");
  const [p2pSignalIn, setP2pSignalIn] = useState("");
  const [p2pQrDataUrl, setP2pQrDataUrl] = useState("");
  const [p2pDropText, setP2pDropText] = useState("");
  const [p2pInbox, setP2pInbox] = useState<string[]>([]);
  const [showQrScanner, setShowQrScanner] = useState(false);
  const [copiedSignal, setCopiedSignal] = useState(false);

  // #11 Browser Tab Session Saver
  const [sessionName, setSessionName] = useState("");

  // #12 Smart Auto-Rules Engine
  const [ruleName, setRuleName] = useState("");
  const [ruleTrigger, setRuleTrigger] = useState<AutoRuleTrigger>("INTERVIEW_STAGE");
  const [ruleAction, setRuleAction] = useState<AutoRuleAction>("CREATE_TOP3_TASK");

  useEffect(() => {
    if (!p2pSignalOut || p2pSignalOut.length > 2600) {
      setP2pQrDataUrl("");
      return;
    }
    void QRCode.toDataURL(p2pSignalOut, { width: 200, margin: 1 })
      .then((url) => setP2pQrDataUrl(url))
      .catch(() => setP2pQrDataUrl(""));
  }, [p2pSignalOut]);

  useEffect(() => {
    return () => {
      dcRef.current?.close();
      pcRef.current?.close();
    };
  }, []);

  const setupDataChannel = (dc: RTCDataChannel) => {
    dcRef.current = dc;
    dc.onopen = () => {
      setP2pConnected(true);
      notifyStatus("P2P Direct DataChannel connected!");
    };
    dc.onclose = () => setP2pConnected(false);
    dc.onmessage = (ev) => {
      setP2pInbox((prev) => [String(ev.data), ...prev]);
      notifyStatus("Received direct P2P drop!");
    };
  };

  const waitIceComplete = (pc: RTCPeerConnection) =>
    new Promise<void>((resolve) => {
      if (pc.iceGatheringState === "complete") return resolve();
      const timer = setTimeout(resolve, 2500);
      pc.onicegatheringstatechange = () => {
        if (pc.iceGatheringState === "complete") {
          clearTimeout(timer);
          resolve();
        }
      };
    });

  const createOffer = async () => {
    dcRef.current?.close();
    pcRef.current?.close();
    const pc = new RTCPeerConnection({ iceServers: [] });
    pcRef.current = pc;
    const dc = pc.createDataChannel("nexus-drop");
    setupDataChannel(dc);
    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitIceComplete(pc);
    setP2pRole("SENDER");
    setP2pSignalOut(btoa(JSON.stringify(pc.localDescription)));
    notifyStatus("Created P2P Offer! Share the code or QR with your second device.");
  };

  const acceptOfferCreateAnswer = async () => {
    try {
      const offerDesc = JSON.parse(atob(p2pSignalIn.trim())) as RTCSessionDescriptionInit;
      dcRef.current?.close();
      pcRef.current?.close();
      const pc = new RTCPeerConnection({ iceServers: [] });
      pcRef.current = pc;
      pc.ondatachannel = (ev) => setupDataChannel(ev.channel);
      await pc.setRemoteDescription(offerDesc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      await waitIceComplete(pc);
      setP2pRole("RECEIVER");
      setP2pSignalOut(btoa(JSON.stringify(pc.localDescription)));
      setP2pSignalIn("");
      notifyStatus("Answer generated! Send it back to the sender device.");
    } catch {
      notifyStatus("Invalid P2P offer payload.");
    }
  };

  const completeAnswer = async () => {
    try {
      if (!pcRef.current) return;
      const answerDesc = JSON.parse(atob(p2pSignalIn.trim())) as RTCSessionDescriptionInit;
      await pcRef.current.setRemoteDescription(answerDesc);
      setP2pSignalIn("");
      notifyStatus("P2P handshake completed — connecting...");
    } catch {
      notifyStatus("Invalid P2P answer payload.");
    }
  };

  const evaluateAutoRulesNow = () => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const now = Date.now();
    let fired = 0;

    const updatedRules = state.autoRules.map((rule) => {
      if (!rule.enabled || rule.lastRunKey === todayKey) return rule;
      let matchText = "";

      if (rule.trigger === "INTERVIEW_STAGE") {
        const hit = appliedRecords.find((r) => r.responseStatus === "INTERVIEW");
        if (hit) matchText = `Interview Prep: ${hit.company} (${hit.title})`;
      } else if (rule.trigger === "DEADLINE_3D") {
        const hit = deadlines.find((d) => {
          const daysLeft = Math.ceil((Date.parse(`${d.dueDate}T23:59:59`) - now) / 86_400_000);
          return daysLeft >= 0 && daysLeft <= 3;
        });
        if (hit) matchText = `Urgent Deadline: ${hit.title} (due ${hit.dueDate})`;
      } else if (rule.trigger === "CRM_OVERDUE_5D") {
        const hit = appliedRecords.find((r) => {
          if (r.responseStatus === "OFFER" || r.responseStatus === "REJECTED") return false;
          const days = Math.floor((now - (r.recruiterContact?.lastContactedAt ?? r.appliedAt)) / 86_400_000);
          return days >= 5;
        });
        if (hit) matchText = `Follow-Up Ping: ${hit.company} — ${hit.title}`;
      } else if (rule.trigger === "DSA_DUE_3PLUS") {
        const dueCount = dsaProblems.filter((p) => p.nextReviewAt <= now).length;
        if (dueCount >= 3) matchText = `Revisit ${dueCount} due DSA problems`;
      }

      if (!matchText) return rule;
      fired++;
      if (rule.action === "CREATE_TOP3_TASK") {
        addDailyTask(matchText, "TOP3", "APPLY");
      } else if (rule.action === "CREATE_FOLLOWUP_REMINDER") {
        addDailyTask(matchText, "NORMAL", "ADMIN");
      } else {
        const existing = dailyJournal.find((j) => j.dateKey === todayKey);
        saveDailyJournalEntry({
          dateKey: todayKey,
          wins: existing?.wins || "",
          blockers: [existing?.blockers, `[Auto-Rule] ${matchText}`].filter(Boolean).join(" • "),
          tomorrowFocus: existing?.tomorrowFocus || "",
          mood: existing?.mood || "GOOD",
        });
      }
      return { ...rule, lastRunKey: todayKey };
    });

    setState((prev) => ({ ...prev, autoRules: updatedRules }));
    notifyStatus(
      fired > 0
        ? `Auto-Rules executed ${fired} action(s)!`
        : "No new rule triggers matched right now (or already ran today)."
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <GeminiFilterPill
          label={`Encrypted Vault (${state.vaultEntries.length})`}
          leadingIcon={<ShieldCheck className="w-3 h-3" />}
          selected={tab === "VAULT"}
          onClick={() => setTab("VAULT")}
        />
        <GeminiFilterPill
          label="P2P Instant Drop"
          leadingIcon={<QrCode className="w-3 h-3" />}
          selected={tab === "P2P"}
          onClick={() => setTab("P2P")}
        />
        <GeminiFilterPill
          label={`Tab Sessions (${state.tabSessions.length})`}
          leadingIcon={<Layers className="w-3 h-3" />}
          selected={tab === "SESSIONS"}
          onClick={() => setTab("SESSIONS")}
        />
        <GeminiFilterPill
          label={`Auto-Rules (${state.autoRules.length})`}
          leadingIcon={<Workflow className="w-3 h-3" />}
          selected={tab === "RULES"}
          onClick={() => setTab("RULES")}
        />
      </div>

      {/* #9 ENCRYPTED LOCAL VAULT (WEB CRYPTO AES-GCM) */}
      {tab === "VAULT" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Encrypted Local Vault (AES-GCM 256-bit)"
            subtitle="Lock IDs, recovery codes & private notes locally using Web Crypto PBKDF2 — passphrase never leaves your device"
            trailing={
              <OrvionCapsuleButton
                label="Download Encrypted Backup"
                filledDark
                disabled={!passphrase.trim()}
                leadingIcon={<Download className="w-3.5 h-3.5" />}
                onClick={async () => {
                  if (!passphrase.trim()) return;
                  const raw = exportCompletePlatformSnapshot();
                  const enc = await encryptTextWithPassphrase(raw, passphrase);
                  triggerBlobDownload(
                    new Blob([JSON.stringify({ format: "nexusdesk_aes_v1", ...enc }, null, 2)], {
                      type: "application/json",
                    }),
                    `nexusdesk_encrypted_${new Date().toISOString().slice(0, 10)}.enc.json`
                  );
                  notifyStatus("Downloaded AES-GCM encrypted workspace backup!");
                }}
              />
            }
          />

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={passphrase}
              onChange={(e) => {
                setPassphrase(e.target.value);
                setVaultErr("");
              }}
              placeholder="Master Passphrase / PIN (required to encrypt or decrypt)"
              className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[12px]"
            />
            {Object.keys(decryptedMap).length > 0 && (
              <OrvionCapsuleButton
                label="Lock All"
                leadingIcon={<Lock className="w-3.5 h-3.5" />}
                onClick={() => setDecryptedMap({})}
              />
            )}
          </div>
          {vaultErr && <p className="text-[11px] text-red-500">{vaultErr}</p>}

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
            <input
              type="text"
              value={vaultLabel}
              onChange={(e) => setVaultLabel(e.target.value)}
              placeholder="Entry label (e.g. Passport #)"
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
            />
            <select
              value={vaultCat}
              onChange={(e) => setVaultCat(e.target.value as typeof vaultCat)}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px]"
            >
              <option value="PRIVATE">Private Note</option>
              <option value="ID_NOTE">ID / Visa</option>
              <option value="RECOVERY">Recovery Codes</option>
              <option value="CREDENTIAL">Credential</option>
            </select>
            <input
              type="text"
              value={vaultSecret}
              onChange={(e) => setVaultSecret(e.target.value)}
              placeholder="Secret text to encrypt..."
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
            />
            <OrvionCapsuleButton
              label="Encrypt & Store"
              limeFill
              leadingIcon={<Lock className="w-3.5 h-3.5" />}
              disabled={!passphrase.trim() || !vaultLabel.trim() || !vaultSecret.trim()}
              onClick={async () => {
                const enc = await encryptTextWithPassphrase(vaultSecret, passphrase);
                setState((prev) => ({
                  ...prev,
                  vaultEntries: [
                    {
                      id: `enc_${Date.now().toString(36)}`,
                      label: vaultLabel.trim(),
                      category: vaultCat,
                      ...enc,
                      createdAt: Date.now(),
                    },
                    ...prev.vaultEntries,
                  ],
                }));
                setVaultLabel("");
                setVaultSecret("");
                notifyStatus("Encrypted & saved locally with AES-256-GCM.");
              }}
            />
          </div>

          <div className="space-y-2">
            {state.vaultEntries.length === 0 ? (
              <p className="text-[12px] text-[#757B82] text-center py-4">
                No encrypted secrets stored yet. Set a passphrase above to add one.
              </p>
            ) : (
              state.vaultEntries.map((entry) => {
                const plain = decryptedMap[entry.id];
                return (
                  <div
                    key={entry.id}
                    className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <GeminiPill text={entry.category} tone="neutral" />
                        <span className="text-[12px] font-bold">{entry.label}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {plain ? (
                          <button
                            type="button"
                            onClick={() =>
                              setDecryptedMap((prev) => {
                                const next = { ...prev };
                                delete next[entry.id];
                                return next;
                              })
                            }
                            className="h-7 px-3 rounded-full bg-[#111315] text-white text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Lock className="w-3 h-3" /> Lock
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!passphrase.trim()) {
                                setVaultErr("Enter your master passphrase first.");
                                return;
                              }
                              try {
                                const text = await decryptTextWithPassphrase(entry, passphrase);
                                setDecryptedMap((prev) => ({ ...prev, [entry.id]: text }));
                                setVaultErr("");
                              } catch {
                                setVaultErr(`Wrong passphrase for "${entry.label}".`);
                              }
                            }}
                            className="h-7 px-3 rounded-full bg-[#C6F432] text-[#111315] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Unlock className="w-3 h-3" /> Unlock
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              vaultEntries: prev.vaultEntries.filter((x) => x.id !== entry.id),
                            }))
                          }
                          className="p-1 text-[#757B82] hover:text-red-500 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] font-mono break-all">
                      {plain ? plain : "•••••••••••••••••••• (AES-GCM Encrypted)"}
                    </p>
                  </div>
                );
              })
            )}
          </div>
        </GeminiCard>
      )}

      {/* #10 P2P LAN / PHONE-TO-LAPTOP INSTANT DROP (QR WEBRTC) */}
      {tab === "P2P" && (
        <GeminiCard className="space-y-4">
          <GeminiSectionHeader
            title="P2P LAN / Phone-to-Laptop Instant Drop (WebRTC)"
            subtitle="Stream links, snippets & workspace text directly device-to-device with zero cloud relay"
            trailing={
              <GeminiPill
                text={p2pConnected ? "Connected Live" : p2pRole === "IDLE" ? "Offline Ready" : p2pRole}
                tone={p2pConnected ? "lime" : "neutral"}
              />
            }
          />
          <div className="flex flex-wrap gap-2">
            <OrvionCapsuleButton
              label="1. Create Offer (Sender)"
              limeFill
              onClick={() => void createOffer()}
            />
            <OrvionCapsuleButton
              label={showQrScanner ? "Hide QR Scanner" : "Scan Peer QR"}
              filledDark
              onClick={() => setShowQrScanner((v) => !v)}
            />
          </div>

          {showQrScanner && (
            <QrScannerPanel
              onResult={(txt) => {
                setP2pSignalIn(txt);
                setShowQrScanner(false);
              }}
              onNotify={notifyStatus}
            />
          )}

          {p2pSignalOut && (
            <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 flex flex-col sm:flex-row gap-3 items-center">
              {p2pQrDataUrl && (
                <img src={p2pQrDataUrl} alt="P2P Signal QR" className="w-36 h-36 rounded-xl bg-white p-1" />
              )}
              <div className="flex-1 min-w-0 space-y-2 w-full">
                <p className="text-[11px] font-bold">Outgoing {p2pRole} Handshake Code</p>
                <textarea
                  readOnly
                  rows={3}
                  value={p2pSignalOut}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] p-2 text-[10px] font-mono"
                />
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(p2pSignalOut);
                    setCopiedSignal(true);
                    setTimeout(() => setCopiedSignal(false), 1200);
                  }}
                  className="h-7 px-3 rounded-full bg-[#C6F432] text-[#111315] text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  {copiedSignal ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                  {copiedSignal ? "Copied" : "Copy Handshake Code"}
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <textarea
              rows={2}
              value={p2pSignalIn}
              onChange={(e) => setP2pSignalIn(e.target.value)}
              placeholder="Paste incoming Offer or Answer code from the other device..."
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5 text-[11px] font-mono"
            />
            <div className="flex flex-wrap gap-2">
              <OrvionCapsuleButton
                label="2. Accept Offer → Generate Answer"
                disabled={!p2pSignalIn.trim()}
                onClick={() => void acceptOfferCreateAnswer()}
              />
              <OrvionCapsuleButton
                label="3. Finish Connection (Sender)"
                filledDark
                disabled={!p2pSignalIn.trim() || !pcRef.current}
                onClick={() => void completeAnswer()}
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E0E3E6] dark:border-[#2B313A] space-y-2">
            <div className="flex gap-2">
              <input
                type="text"
                value={p2pDropText}
                onChange={(e) => setP2pDropText(e.target.value)}
                placeholder="Type link, snippet, or note to beam to connected device..."
                className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <OrvionCapsuleButton
                label="Send"
                limeFill
                disabled={!p2pConnected || !p2pDropText.trim()}
                leadingIcon={<Send className="w-3.5 h-3.5" />}
                onClick={() => {
                  dcRef.current?.send(p2pDropText.trim());
                  setP2pDropText("");
                  notifyStatus("Sent over P2P DataChannel!");
                }}
              />
            </div>
            {p2pInbox.length > 0 && (
              <div className="space-y-1">
                {p2pInbox.map((msg, i) => (
                  <div key={i} className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[12px] flex items-center justify-between gap-2">
                    <span className="truncate">{msg}</span>
                    <button
                      type="button"
                      onClick={() => void navigator.clipboard.writeText(msg)}
                      className="text-[10px] font-bold text-[#10B981] cursor-pointer shrink-0"
                    >
                      Copy
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </GeminiCard>
      )}

      {/* #11 BROWSER TAB SESSION SAVER & PROJECT WORKSPACES */}
      {tab === "SESSIONS" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Browser Tab Session Saver & Project Workspaces"
            subtitle={`Save your currently open ${browserTabs.length} workspace tab(s) as a 1-click switchable stack`}
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={sessionName}
              onChange={(e) => setSessionName(e.target.value)}
              placeholder='Session name (e.g. "Client X", "Weekend DSA")'
              className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <OrvionCapsuleButton
              label="Save Current Tabs"
              limeFill
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!sessionName.trim()) return;
                const snapshotTabs =
                  browserTabs.length > 0
                    ? browserTabs.map((t) => ({
                        title: t.title,
                        url: t.url,
                        sourcePlatform: t.sourcePlatform,
                        cookieContextId: t.cookieContextId,
                      }))
                    : [
                        {
                          title: "NexusDesk Workspace",
                          url: "https://wellfound.com/jobs",
                          sourcePlatform: "Wellfound",
                          cookieContextId: "wellfound",
                        },
                      ];
                setState((prev) => ({
                  ...prev,
                  tabSessions: [
                    {
                      id: `sess_${Date.now().toString(36)}`,
                      name: sessionName.trim(),
                      tabs: snapshotTabs,
                      createdAt: Date.now(),
                    },
                    ...prev.tabSessions,
                  ],
                }));
                setSessionName("");
                notifyStatus("Saved browser tab workspace session!");
              }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {state.tabSessions.map((sess) => (
              <div
                key={sess.id}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[13px] font-bold truncate">{sess.name}</p>
                    <p className="text-[10px] text-[#757B82]">{sess.tabs.length} saved tab(s)</p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <OrvionCapsuleButton
                      label="Restore"
                      limeFill
                      leadingIcon={<Play className="w-3 h-3" />}
                      onClick={() => {
                        sess.tabs.forEach((t) =>
                          openInAppTab(t.url, t.title, t.sourcePlatform, t.cookieContextId)
                        );
                        notifyStatus(`Opened ${sess.tabs.length} tab(s) from "${sess.name}".`);
                      }}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setState((prev) => ({
                          ...prev,
                          tabSessions: prev.tabSessions.filter((x) => x.id !== sess.id),
                        }))
                      }
                      className="p-1 text-[#757B82] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1">
                  {sess.tabs.map((t, i) => (
                    <GeminiPill key={i} text={t.title} tone="neutral" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </GeminiCard>
      )}

      {/* #12 SMART AUTO-RULES ENGINE */}
      {tab === "RULES" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Smart Auto-Rules Engine (Local If → Then)"
            subtitle="Automate repetitive prep tasks & reminders straight from your local workspace signals"
            trailing={
              <OrvionCapsuleButton
                label="Evaluate Rules Now"
                limeFill
                leadingIcon={<Play className="w-3.5 h-3.5" />}
                onClick={evaluateAutoRulesNow}
              />
            }
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <input
              type="text"
              value={ruleName}
              onChange={(e) => setRuleName(e.target.value)}
              placeholder="Rule name..."
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <select
              value={ruleTrigger}
              onChange={(e) => setRuleTrigger(e.target.value as AutoRuleTrigger)}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[11px]"
            >
              <option value="INTERVIEW_STAGE">IF Job in Interview Stage</option>
              <option value="DEADLINE_3D">IF Deadline ≤ 3 Days</option>
              <option value="CRM_OVERDUE_5D">IF CRM Follow-Up ≥ 5d</option>
              <option value="DSA_DUE_3PLUS">IF ≥ 3 DSA Problems Due</option>
            </select>
            <select
              value={ruleAction}
              onChange={(e) => setRuleAction(e.target.value as AutoRuleAction)}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[11px]"
            >
              <option value="CREATE_TOP3_TASK">THEN Create Top 3 Task</option>
              <option value="CREATE_FOLLOWUP_REMINDER">THEN Create Reminder Task</option>
              <option value="LOG_STANDUP_NOTE">THEN Append to Standup Blocker</option>
            </select>
            <OrvionCapsuleButton
              label="Add Rule"
              filledDark
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!ruleName.trim()) return;
                const next: AutoRuleItem = {
                  id: `rule_${Date.now().toString(36)}`,
                  name: ruleName.trim(),
                  trigger: ruleTrigger,
                  action: ruleAction,
                  enabled: true,
                };
                setState((prev) => ({ ...prev, autoRules: [next, ...prev.autoRules] }));
                setRuleName("");
              }}
            />
          </div>

          <div className="space-y-2">
            {state.autoRules.map((rule) => (
              <div
                key={rule.id}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-[12px] font-bold truncate">{rule.name}</p>
                  <p className="text-[10px] text-[#757B82]">
                    IF {rule.trigger} → THEN {rule.action}
                    {rule.lastRunKey ? ` • Last ran ${rule.lastRunKey}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        autoRules: prev.autoRules.map((r) =>
                          r.id === rule.id ? { ...r, enabled: !r.enabled } : r
                        ),
                      }))
                    }
                    className={`h-7 px-3 rounded-full text-[10px] font-bold cursor-pointer ${
                      rule.enabled ? "bg-[#C6F432] text-[#111315]" : "bg-[#E0E3E6] dark:bg-[#2B313A] text-[#757B82]"
                    }`}
                  >
                    {rule.enabled ? "Enabled" : "Paused"}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        autoRules: prev.autoRules.filter((r) => r.id !== rule.id),
                      }))
                    }
                    className="p-1 text-[#757B82] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </GeminiCard>
      )}
    </div>
  );
};
