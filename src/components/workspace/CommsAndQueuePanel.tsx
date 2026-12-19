import React, { useMemo, useState } from "react";
import {
  ArrowRight,
  Bell,
  Check,
  CheckCircle2,
  Circle,
  Clock,
  Copy,
  FileText,
  Inbox,
  Plus,
  Trash2,
  UserCheck,
} from "lucide-react";
import { BioSignatureItem, MeetingNoteItem } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

const SNOOZE_KEY = "nexusdesk_donext_snooze_v1";

const MEETING_TEMPLATES: Record<
  MeetingNoteItem["templateType"],
  { label: string; starterNotes: string; starterActions: string[] }
> = {
  RECRUITER: {
    label: "Recruiter Screen",
    starterNotes:
      "Role scope & team:\nCompensation band & level:\nTimeline & next rounds:\nQuestions asked:",
    starterActions: ["Send thank-you note within 24h", "Review company product docs"],
  },
  TECHNICAL: {
    label: "Technical Round",
    starterNotes:
      "Problems / System design prompt:\nTrade-offs discussed:\nFollow-up feedback or gaps:",
    starterActions: ["Log weak pattern into DSA Tracker", "Write down better solution"],
  },
  ONE_ON_ONE: {
    label: "1:1 Sync",
    starterNotes: "Wins & updates:\nBlockers / asks:\nCareer / growth notes:",
    starterActions: ["Share summary notes in thread"],
  },
  CLIENT: {
    label: "Client Kickoff",
    starterNotes: "Project goals:\nDeliverables & milestones:\nBudget & invoicing cadence:",
    starterActions: ["Draft scope summary", "Prepare first invoice / milestone"],
  },
};

function loadSnoozeMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(SNOOZE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export const CommsAndQueuePanel: React.FC = () => {
  const {
    meetingNotes,
    addMeetingNote,
    updateMeetingNote,
    deleteMeetingNote,
    convertActionItemToTask,
    bioSignatures,
    upsertBioSignature,
    appliedRecords,
    markAppliedFollowUpSent,
    dsaProblems,
    flashcards,
    dailyTasks,
    toggleDailyTask,
    deadlines,
    notifyStatus,
  } = useNexus();

  const todayKey = new Date().toISOString().slice(0, 10);
  const [subTab, setSubTab] = useState<"QUEUE" | "MEETINGS" | "BIOS">("QUEUE");

  // #6 Meeting Notes state
  const [tplType, setTplType] = useState<MeetingNoteItem["templateType"]>("RECRUITER");
  const [mtgTitle, setMtgTitle] = useState("");
  const [mtgAttendees, setMtgAttendees] = useState("");
  const [newActionByMtg, setNewActionByMtg] = useState<Record<string, string>>({});

  // #7 Bio Switcher state
  const [activePersona, setActivePersona] = useState<BioSignatureItem["persona"]>(
    bioSignatures[0]?.persona || "JOB_SEEKER"
  );
  const currentBio =
    bioSignatures.find((b) => b.persona === activePersona) ||
    bioSignatures[0] || {
      id: `bio_${activePersona}`,
      persona: activePersona,
      label: activePersona.replace("_", " "),
      shortBio: "",
      longBio: "",
      emailSignature: "",
    };
  const [shortBioDraft, setShortBioDraft] = useState(currentBio.shortBio);
  const [longBioDraft, setLongBioDraft] = useState(currentBio.longBio);
  const [sigDraft, setSigDraft] = useState(currentBio.emailSignature);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const selectPersona = (p: BioSignatureItem["persona"]) => {
    setActivePersona(p);
    const found = bioSignatures.find((b) => b.persona === p);
    setShortBioDraft(found?.shortBio || "");
    setLongBioDraft(found?.longBio || "");
    setSigDraft(found?.emailSignature || "");
  };

  // #8 Unified "Do Next" Queue state
  const [snoozeMap, setSnoozeMap] = useState<Record<string, number>>(() => loadSnoozeMap());

  const snoozeItem = (id: string, hours = 24) => {
    const next = { ...snoozeMap, [id]: Date.now() + hours * 3_600_000 };
    setSnoozeMap(next);
    try {
      localStorage.setItem(SNOOZE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    notifyStatus(`Snoozed for ${hours}h.`);
  };

  const clearSnoozes = () => {
    setSnoozeMap({});
    try {
      localStorage.removeItem(SNOOZE_KEY);
    } catch {
      // ignore
    }
    notifyStatus("Cleared all snoozed reminders.");
  };

  const doNextQueue = useMemo(() => {
    const now = Date.now();
    const list: Array<{
      id: string;
      source: "CRM" | "TOP3" | "DEADLINE" | "DSA" | "SRS";
      priorityRank: number;
      title: string;
      meta: string;
      onDone?: () => void;
      doneLabel?: string;
    }> = [];

    // 1. Overdue Recruiter CRM pings (>= 5 days since contact/apply)
    appliedRecords.forEach((rec) => {
      if (rec.responseStatus === "REJECTED" || rec.responseStatus === "OFFER") return;
      const lastTs = rec.recruiterContact?.lastContactedAt ?? rec.appliedAt;
      const days = Math.floor((now - lastTs) / 86_400_000);
      if (days >= 5) {
        list.push({
          id: `crm_${rec.id}`,
          source: "CRM",
          priorityRank: days >= 14 ? 0 : 1,
          title: `Follow up: ${rec.company} — ${rec.title}`,
          meta: `${days}d since last touch${rec.recruiterContact?.name ? ` • ${rec.recruiterContact.name}` : ""}`,
          onDone: () => markAppliedFollowUpSent(rec.id),
          doneLabel: "Mark Sent",
        });
      }
    });

    // 2. Urgent deadlines (<= 7d or overdue)
    deadlines.forEach((dl) => {
      const daysLeft = Math.ceil((Date.parse(`${dl.dueDate}T23:59:59`) - now) / 86_400_000);
      if (daysLeft <= 7) {
        list.push({
          id: `dl_${dl.id}`,
          source: "DEADLINE",
          priorityRank: daysLeft <= 2 ? 0 : 2,
          title: `Deadline: ${dl.title}`,
          meta: daysLeft < 0 ? `${Math.abs(daysLeft)}d overdue (${dl.dueDate})` : `Due in ${daysLeft}d (${dl.dueDate})`,
        });
      }
    });

    // 3. Today's pending Top 3 tasks
    dailyTasks
      .filter((t) => !t.done && t.priority === "TOP3" && t.dateKey === todayKey)
      .forEach((t) => {
        list.push({
          id: `task_${t.id}`,
          source: "TOP3",
          priorityRank: 2,
          title: t.title,
          meta: `Top 3 • ${t.category}`,
          onDone: () => toggleDailyTask(t.id),
          doneLabel: "Complete",
        });
      });

    // 4. Due DSA Problems
    dsaProblems
      .filter((p) => p.nextReviewAt <= now)
      .slice(0, 8)
      .forEach((p) => {
        list.push({
          id: `dsa_${p.id}`,
          source: "DSA",
          priorityRank: 3,
          title: `Revisit DSA: ${p.title}`,
          meta: `${p.pattern} • ${p.difficulty}`,
        });
      });

    // 5. Due Flashcards count
    const dueCards = flashcards.filter((c) => c.nextReviewAt <= now).length;
    if (dueCards > 0) {
      list.push({
        id: `srs_batch_${todayKey}`,
        source: "SRS",
        priorityRank: 4,
        title: `Review ${dueCards} due SRS flashcard${dueCards > 1 ? "s" : ""}`,
        meta: "Open Study PDF Hub → Flashcards",
      });
    }

    return list
      .filter((item) => (snoozeMap[item.id] ?? 0) <= now)
      .sort((a, b) => a.priorityRank - b.priorityRank);
  }, [
    appliedRecords,
    dailyTasks,
    deadlines,
    dsaProblems,
    flashcards,
    markAppliedFollowUpSent,
    snoozeMap,
    todayKey,
    toggleDailyTask,
  ]);

  const snoozedCount = Object.values(snoozeMap).filter((ts) => ts > Date.now()).length;

  const copyText = (key: string, value: string, label: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1300);
    notifyStatus(`Copied ${label}`);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <GeminiFilterPill
          label={`Do Next Inbox (${doNextQueue.length})`}
          leadingIcon={<Inbox className="w-3 h-3" />}
          selected={subTab === "QUEUE"}
          onClick={() => setSubTab("QUEUE")}
        />
        <GeminiFilterPill
          label={`Meeting Notes (${meetingNotes.length})`}
          leadingIcon={<FileText className="w-3 h-3" />}
          selected={subTab === "MEETINGS"}
          onClick={() => setSubTab("MEETINGS")}
        />
        <GeminiFilterPill
          label="Bios & Signatures"
          leadingIcon={<UserCheck className="w-3 h-3" />}
          selected={subTab === "BIOS"}
          onClick={() => setSubTab("BIOS")}
        />
      </div>

      {/* #8 SMART FOLLOW-UP SNOOZE & REMINDER QUEUE */}
      {subTab === "QUEUE" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title='Unified "Do Next" Queue'
            subtitle="One priority inbox combining overdue Recruiter CRM pings, urgent deadlines, Top 3 tasks, due DSA & SRS flashcards"
            trailing={
              snoozedCount > 0 ? (
                <OrvionCapsuleButton
                  label={`Restore ${snoozedCount} Snoozed`}
                  onClick={clearSnoozes}
                />
              ) : undefined
            }
          />
          {doNextQueue.length === 0 ? (
            <div className="text-center py-8 space-y-1">
              <CheckCircle2 className="w-7 h-7 text-[#C6F432] mx-auto" />
              <p className="text-[13px] font-semibold">Inbox Zero!</p>
              <p className="text-[11px] text-[#757B82]">
                Nothing overdue right now. Enjoy focused building.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {doNextQueue.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <GeminiPill
                        text={item.source}
                        tone={
                          item.source === "CRM"
                            ? "amber"
                            : item.source === "DEADLINE"
                            ? "danger"
                            : item.source === "TOP3"
                            ? "lime"
                            : "neutral"
                        }
                      />
                      <p className="text-[12px] font-semibold truncate">{item.title}</p>
                    </div>
                    <p className="text-[10px] text-[#757B82] pl-0.5">{item.meta}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.onDone && (
                      <button
                        type="button"
                        onClick={item.onDone}
                        className="h-7 px-3 rounded-full bg-[#C6F432] text-[#111315] text-[10px] font-bold cursor-pointer"
                      >
                        {item.doneLabel || "Done"}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => snoozeItem(item.id, 24)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[10px] font-medium cursor-pointer"
                      title="Snooze 24h"
                    >
                      <Clock className="w-3 h-3" />
                      24h
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </GeminiCard>
      )}

      {/* #6 MEETING & CALL NOTES TEMPLATE HUB */}
      {subTab === "MEETINGS" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Meeting & Call Notes Template Hub"
            subtitle="Structured local templates with action items that promote straight into Today's Top 3 tasks"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            <select
              value={tplType}
              onChange={(e) => setTplType(e.target.value as MeetingNoteItem["templateType"])}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
            >
              {(Object.keys(MEETING_TEMPLATES) as MeetingNoteItem["templateType"][]).map((k) => (
                <option key={k} value={k}>
                  {MEETING_TEMPLATES[k].label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={mtgTitle}
              onChange={(e) => setMtgTitle(e.target.value)}
              placeholder="Meeting title (e.g. Stripe Screen)"
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <input
              type="text"
              value={mtgAttendees}
              onChange={(e) => setMtgAttendees(e.target.value)}
              placeholder="Attendees"
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <OrvionCapsuleButton
              label="Create From Template"
              limeFill
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                const tpl = MEETING_TEMPLATES[tplType];
                addMeetingNote({
                  templateType: tplType,
                  title: mtgTitle.trim() || `${tpl.label} (${todayKey})`,
                  dateKey: todayKey,
                  attendees: mtgAttendees.trim(),
                  notes: tpl.starterNotes,
                  actionItems: tpl.starterActions.map((text, i) => ({
                    id: `act_${Date.now()}_${i}`,
                    text,
                    done: false,
                    convertedToTask: false,
                  })),
                });
                setMtgTitle("");
                setMtgAttendees("");
              }}
            />
          </div>

          <div className="space-y-3">
            {meetingNotes.map((mtg) => (
              <div
                key={mtg.id}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <GeminiPill text={MEETING_TEMPLATES[mtg.templateType].label} tone="lime" />
                    <span className="text-[13px] font-bold truncate">{mtg.title}</span>
                    <span className="text-[10px] text-[#757B82]">{mtg.dateKey}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteMeetingNote(mtg.id)}
                    className="text-[#757B82] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {mtg.attendees && (
                  <p className="text-[11px] text-[#757B82]">Attendees: {mtg.attendees}</p>
                )}

                <textarea
                  rows={3}
                  value={mtg.notes}
                  onChange={(e) => updateMeetingNote(mtg.id, { notes: e.target.value })}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] p-2.5 text-[12px]"
                />

                <div className="space-y-1.5">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-[#757B82]">
                    Action Items
                  </p>
                  {mtg.actionItems.map((act) => (
                    <div
                      key={act.id}
                      className="flex flex-wrap items-center gap-2 rounded-xl bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] px-2.5 py-1.5"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          updateMeetingNote(mtg.id, {
                            actionItems: mtg.actionItems.map((a) =>
                              a.id === act.id ? { ...a, done: !a.done } : a
                            ),
                          })
                        }
                        className="text-[#111315] dark:text-[#C6F432] cursor-pointer"
                      >
                        {act.done ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Circle className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <span
                        className={`text-[11px] flex-1 min-w-0 ${
                          act.done ? "line-through text-[#757B82]" : ""
                        }`}
                      >
                        {act.text}
                      </span>
                      {act.convertedToTask ? (
                        <GeminiPill text="In Top 3" tone="neutral" />
                      ) : (
                        <button
                          type="button"
                          onClick={() => convertActionItemToTask(mtg.id, act.id)}
                          className="inline-flex items-center gap-1 text-[10px] font-bold text-[#111315] bg-[#C6F432] rounded-full px-2 py-0.5 cursor-pointer"
                        >
                          <ArrowRight className="w-3 h-3" />
                          Top 3
                        </button>
                      )}
                    </div>
                  ))}
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newActionByMtg[mtg.id] || ""}
                      onChange={(e) =>
                        setNewActionByMtg((prev) => ({ ...prev, [mtg.id]: e.target.value }))
                      }
                      placeholder="Add action item..."
                      className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1 text-[11px]"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const text = (newActionByMtg[mtg.id] || "").trim();
                        if (!text) return;
                        updateMeetingNote(mtg.id, {
                          actionItems: [
                            ...mtg.actionItems,
                            { id: `act_${Date.now()}`, text, done: false, convertedToTask: false },
                          ],
                        });
                        setNewActionByMtg((prev) => ({ ...prev, [mtg.id]: "" }));
                      }}
                      className="px-3 rounded-xl bg-[#111315] text-white dark:bg-[#F3F5F7] dark:text-[#111315] text-[11px] font-semibold cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </GeminiCard>
      )}

      {/* #7 EMAIL SIGNATURE & BIO CARD SWITCHER */}
      {subTab === "BIOS" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Email Signature & Bio Card Switcher"
            subtitle="Keep tailored short/long bios & email signatures ready for every persona"
            trailing={
              <OrvionCapsuleButton
                label="Save Persona"
                limeFill
                leadingIcon={<Bell className="w-3.5 h-3.5" />}
                onClick={() =>
                  upsertBioSignature({
                    id: currentBio.id,
                    persona: activePersona,
                    label: activePersona.replace("_", " "),
                    shortBio: shortBioDraft,
                    longBio: longBioDraft,
                    emailSignature: sigDraft,
                  })
                }
              />
            }
          />
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ["JOB_SEEKER", "Job Seeker"],
                ["FREELANCER", "Freelancer"],
                ["OPEN_SOURCE", "Open-Source"],
                ["ACADEMIC", "Academic"],
              ] as Array<[BioSignatureItem["persona"], string]>
            ).map(([p, label]) => (
              <GeminiFilterPill
                key={p}
                label={label}
                selected={activePersona === p}
                onClick={() => selectPersona(p)}
              />
            ))}
          </div>

          <div className="space-y-3">
            {(
              [
                ["short", "Short Bio (1-liner)", shortBioDraft, setShortBioDraft, 2],
                ["long", "Medium / Long Bio", longBioDraft, setLongBioDraft, 4],
                ["sig", "Email Signature", sigDraft, setSigDraft, 3],
              ] as Array<
                [string, string, string, React.Dispatch<React.SetStateAction<string>>, number]
              >
            ).map(([k, label, val, setter, rows]) => (
              <div key={k} className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#757B82]">{label}</span>
                  <button
                    type="button"
                    onClick={() => copyText(k, val, label)}
                    className="inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] cursor-pointer"
                  >
                    {copiedKey === k ? (
                      <Check className="w-3 h-3 text-[#10B981]" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    {copiedKey === k ? "Copied" : "Copy"}
                  </button>
                </div>
                <textarea
                  rows={rows}
                  value={val}
                  onChange={(e) => setter(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5 text-[12px]"
                />
              </div>
            ))}
          </div>
        </GeminiCard>
      )}
    </div>
  );
};
