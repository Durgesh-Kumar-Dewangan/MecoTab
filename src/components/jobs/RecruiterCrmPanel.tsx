import React, { useState } from "react";
import {
  CheckCircle2,
  Clock,
  Copy,
  Linkedin,
  Mail,
  Save,
  UserCheck,
} from "lucide-react";
import { AppliedJobRecord } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import { GeminiPill, OrvionCapsuleButton } from "../BrandAndPrimitives";

export function getFollowUpCadenceStatus(rec: AppliedJobRecord): {
  daysSince: number;
  label: string | null;
  tone: "danger" | "lime" | "neutral";
} {
  const activePipeline = rec.responseStatus === "APPLIED" || rec.responseStatus === "AUTO_ACK";
  const baseTs = rec.recruiterContact?.lastContactedAt || rec.appliedAt;
  const daysSince = Math.max(0, Math.floor((Date.now() - baseTs) / 86_400_000));
  if (!activePipeline) {
    return { daysSince, label: null, tone: "neutral" };
  }
  if (daysSince >= 14) {
    return { daysSince, label: `14d Follow-Up Due (${daysSince}d)`, tone: "danger" };
  }
  if (daysSince >= 5) {
    return { daysSince, label: `5d Follow-Up Due (${daysSince}d)`, tone: "lime" };
  }
  return { daysSince, label: null, tone: "neutral" };
}

export const RecruiterCrmPanel: React.FC<{
  record: AppliedJobRecord;
}> = ({ record }) => {
  const {
    profile,
    updateAppliedRecruiterContact,
    markAppliedFollowUpSent,
    notifyStatus,
  } = useNexus();

  const existing = record.recruiterContact;
  const [name, setName] = useState(existing?.name ?? "");
  const [email, setEmail] = useState(existing?.email ?? "");
  const [linkedinUrl, setLinkedinUrl] = useState(existing?.linkedinUrl ?? "");
  const [referralName, setReferralName] = useState(existing?.referralName ?? "");
  const [followUpNotes, setFollowUpNotes] = useState(existing?.followUpNotes ?? "");

  const cadence = getFollowUpCadenceStatus(record);
  const candidateFirst = (profile.fullName || "Candidate").split(/\s+/)[0];
  const recruiterFirst = (name || "Hiring Team").split(/\s+/)[0];

  const draft5dSubject = `Following up on my ${record.title} application at ${record.company}`;
  const draft5dBody = [
    `Hi ${recruiterFirst},`,
    "",
    `I hope you're doing well! I recently applied for the ${record.title} role at ${record.company}${referralName ? ` (referred by ${referralName})` : ""} and wanted to reiterate my strong interest.`,
    "",
    profile.headline ? `Background snapshot: ${profile.headline}.` : "",
    profile.portfolioUrl ? `Portfolio / Work: ${profile.portfolioUrl}` : "",
    "",
    "Would love to share any additional details or connect for a quick intro chat.",
    "",
    `Best regards,\n${profile.fullName || candidateFirst}`,
  ]
    .filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""))
    .join("\n");

  const draft14dSubject = `Checking in: ${record.title} — ${record.company}`;
  const draft14dBody = [
    `Hi ${recruiterFirst},`,
    "",
    `I wanted to send a brief note checking in on the status of my application for ${record.title} at ${record.company}.`,
    "",
    `I remain very excited about the team and would appreciate any update on your hiring timeline.`,
    "",
    `Thanks so much,\n${profile.fullName || candidateFirst}${profile.linkedinUrl ? `\n${profile.linkedinUrl}` : ""}`,
  ].join("\n");

  const handleSave = () => {
    updateAppliedRecruiterContact(record.id, {
      name: name.trim(),
      email: email.trim(),
      linkedinUrl: linkedinUrl.trim(),
      referralName: referralName.trim(),
      followUpNotes: followUpNotes.trim(),
      lastContactedAt: existing?.lastContactedAt,
    });
  };

  const copyDraft = async (subject: string, body: string, label: string) => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      notifyStatus(`Copied ${label} draft`);
    } catch {
      notifyStatus("Clipboard access unavailable");
    }
  };

  const mailtoHref = (subject: string, body: string) =>
    `mailto:${encodeURIComponent(email.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

  return (
    <div className="mt-2 pt-3 border-t border-[#E0E3E6] dark:border-[#2B313A] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <UserCheck className="w-3.5 h-3.5 text-[#C6F432]" />
          <span className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
            Recruiter CRM & Follow-Up Cadence
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {existing?.lastContactedAt && (
            <GeminiPill
              text={`Last touch: ${new Date(existing.lastContactedAt).toLocaleDateString()}`}
            />
          )}
          {cadence.label && <GeminiPill text={cadence.label} tone={cadence.tone} />}
          <span className="inline-flex items-center gap-1 text-[11px] text-[#757B82] dark:text-[#98A0AA]">
            <Clock className="w-3 h-3" />
            {cadence.daysSince}d elapsed
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Recruiter / HM Name"
          className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
        />
        <input
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="recruiter@company.com"
          className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
        />
        <input
          type="url"
          value={linkedinUrl}
          onChange={(e) => setLinkedinUrl(e.target.value)}
          placeholder="LinkedIn profile URL"
          className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
        />
        <input
          type="text"
          value={referralName}
          onChange={(e) => setReferralName(e.target.value)}
          placeholder="Referral name (optional)"
          className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
        />
      </div>

      <textarea
        rows={2}
        value={followUpNotes}
        onChange={(e) => setFollowUpNotes(e.target.value)}
        placeholder="Follow-up notes, coffee chat takeaways, compensation hints, next ping date..."
        className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
      />

      <div className="flex flex-wrap items-center gap-2">
        <OrvionCapsuleButton
          label="Save CRM"
          limeFill
          leadingIcon={<Save className="w-3.5 h-3.5" />}
          onClick={handleSave}
        />
        <OrvionCapsuleButton
          label="Mark Follow-Up Sent"
          filledDark
          leadingIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
          onClick={() => markAppliedFollowUpSent(record.id)}
        />
        {linkedinUrl.trim() && (
          <a
            href={linkedinUrl.trim()}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 h-9 px-3 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] text-[12px] font-medium hover:border-[#C6F432]"
          >
            <Linkedin className="w-3.5 h-3.5" />
            <span>Open LinkedIn</span>
          </a>
        )}
      </div>

      {/* Auto-Drafted 5d & 14d Follow-Up Cadence Templates */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
        <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
              5-Day Warm Follow-Up Draft
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void copyDraft(draft5dSubject, draft5dBody, "5-day follow-up")}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] text-[10px] font-medium cursor-pointer hover:border-[#C6F432]"
              >
                <Copy className="w-3 h-3" />
                Copy
              </button>
              <a
                href={mailtoHref(draft5dSubject, draft5dBody)}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] text-[10px] font-medium hover:border-[#C6F432]"
              >
                <Mail className="w-3 h-3" />
                Email
              </a>
            </div>
          </div>
          <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA] whitespace-pre-line line-clamp-4">
            {draft5dBody}
          </p>
        </div>

        <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
              14-Day Status Check Draft
            </span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => void copyDraft(draft14dSubject, draft14dBody, "14-day follow-up")}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] text-[10px] font-medium cursor-pointer hover:border-[#C6F432]"
              >
                <Copy className="w-3 h-3" />
                Copy
              </button>
              <a
                href={mailtoHref(draft14dSubject, draft14dBody)}
                className="inline-flex items-center gap-1 h-7 px-2 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] text-[10px] font-medium hover:border-[#C6F432]"
              >
                <Mail className="w-3 h-3" />
                Email
              </a>
            </div>
          </div>
          <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA] whitespace-pre-line line-clamp-4">
            {draft14dBody}
          </p>
        </div>
      </div>
    </div>
  );
};
