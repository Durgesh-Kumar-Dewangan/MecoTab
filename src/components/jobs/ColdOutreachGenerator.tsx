import React, { useMemo, useState } from "react";
import { Check, Copy, Mail, Send } from "lucide-react";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

type OutreachMode = "COLD_DM" | "REFERRAL" | "THANK_YOU";
type OutreachTone = "CONCISE" | "WARM" | "TECHNICAL";

export const ColdOutreachGenerator: React.FC = () => {
  const { profile, appliedRecords, proofSnippets, notifyStatus } = useNexus();

  const [selectedRecordId, setSelectedRecordId] = useState(appliedRecords[0]?.id ?? "");
  const [customCompany, setCustomCompany] = useState("Acme Corp");
  const [customRole, setCustomRole] = useState("Software Engineer");
  const [recipientName, setRecipientName] = useState("Hiring Manager");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [selectedSnippetId, setSelectedSnippetId] = useState(proofSnippets[0]?.id ?? "");
  const [mode, setMode] = useState<OutreachMode>("COLD_DM");
  const [tone, setTone] = useState<OutreachTone>("CONCISE");
  const [copied, setCopied] = useState(false);

  const activeRecord = appliedRecords.find((r) => r.id === selectedRecordId) ?? null;
  const company = activeRecord?.company || customCompany || "your team";
  const role = activeRecord?.title || customRole || "Software Engineer";
  const proof = proofSnippets.find((s) => s.id === selectedSnippetId) ?? null;
  const myName = profile.fullName || "Candidate";
  const firstName = recipientName.trim().split(/\s+/)[0] || "there";

  const { subject, body } = useMemo(() => {
    const proofLine = proof
      ? `Recently, I ${proof.summary.charAt(0).toLowerCase() + proof.summary.slice(1)}${proof.metricHighlight ? ` (${proof.metricHighlight})` : ""}.`
      : profile.headline
      ? `My background centers on ${profile.headline}.`
      : "";
    const linksLine = [
      profile.portfolioUrl ? `Portfolio: ${profile.portfolioUrl}` : "",
      profile.githubHandle
        ? `GitHub: https://github.com/${profile.githubHandle.replace(/^@/, "")}`
        : "",
    ]
      .filter(Boolean)
      .join(" | ");

    if (mode === "COLD_DM") {
      const opener =
        tone === "WARM"
          ? `Hi ${firstName}, hope your week is going well! I've been closely following ${company}'s product work and spotted the ${role} opening.`
          : tone === "TECHNICAL"
          ? `Hi ${firstName} — saw ${company} is hiring for ${role}. My stack overlaps heavily with your core engineering needs (${(profile.skillsCsv || "").split(",").slice(0, 4).join(", ").trim()}).`
          : `Hi ${firstName}, I just noticed the ${role} role at ${company} and wanted to reach out directly.`;
      return {
        subject: `${role} at ${company} — ${myName}`,
        body: [opener, "", proofLine, linksLine, "", "Would love to share my resume or grab 10 minutes if the role is still open.", "", `Best,\n${myName}`]
          .filter(Boolean)
          .join("\n"),
      };
    }

    if (mode === "REFERRAL") {
      const opener =
        tone === "WARM"
          ? `Hi ${firstName}, I hope you're doing great! I'm applying for the ${role} role at ${company} and would really value your perspective on the team.`
          : `Hi ${firstName}, I'm planning to apply for the ${role} role at ${company} and saw you're on the team there.`;
      return {
        subject: `Quick referral ask: ${role} at ${company}`,
        body: [
          opener,
          "",
          proofLine,
          linksLine,
          "",
          tone === "TECHNICAL"
            ? "If you feel my engineering work is a strong bar match, would you be open to submitting an internal referral? Happy to send a tight 3-bullet blurb + resume PDF."
            : "If you're comfortable referring me after a quick look at my work, I'd really appreciate it — zero pressure either way!",
          "",
          `Thanks,\n${myName}`,
        ]
          .filter(Boolean)
          .join("\n"),
      };
    }

    // THANK_YOU
    const roundLabel = activeRecord?.interviewRounds?.[0]?.roundName || "today's conversation";
    return {
      subject: `Thank you — ${role} interview at ${company}`,
      body: [
        `Hi ${firstName},`,
        "",
        tone === "WARM"
          ? `Thank you so much for taking the time to speak with me during ${roundLabel} for the ${role} role! I genuinely enjoyed learning about the team's culture and roadmap.`
          : `Thank you for the great discussion during ${roundLabel} for the ${role} role at ${company}.`,
        "",
        tone === "TECHNICAL"
          ? `Our chat about architecture and execution really resonated — ${proofLine}`
          : proofLine,
        "",
        "Please let me know if I can share any additional code samples or context as you wrap up next steps.",
        "",
        `Best regards,\n${myName}`,
      ]
        .filter(Boolean)
        .join("\n"),
    };
  }, [activeRecord, company, firstName, mode, myName, profile, proof, role, tone]);

  return (
    <GeminiCard className="space-y-4">
      <GeminiSectionHeader
        title="Cold DM, Referral & Post-Interview Thank-You Generator"
        subtitle="Deterministic local templates powered by your saved Proof Snippets and active Applied Jobs"
      />

      <div className="flex flex-wrap gap-1.5">
        <GeminiFilterPill
          label="LinkedIn Cold DM"
          selected={mode === "COLD_DM"}
          onClick={() => setMode("COLD_DM")}
        />
        <GeminiFilterPill
          label="Referral Request"
          selected={mode === "REFERRAL"}
          onClick={() => setMode("REFERRAL")}
        />
        <GeminiFilterPill
          label="Post-Interview Thank-You"
          selected={mode === "THANK_YOU"}
          onClick={() => setMode("THANK_YOU")}
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-semibold text-[#757B82] mr-1">Tone:</span>
        {(["CONCISE", "WARM", "TECHNICAL"] as OutreachTone[]).map((t) => (
          <GeminiFilterPill
            key={t}
            label={t}
            selected={tone === t}
            onClick={() => setTone(t)}
          />
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
        <label className="text-[11px] text-[#757B82] space-y-1">
          <span>Target Applied Job (or Custom)</span>
          <select
            value={selectedRecordId}
            onChange={(e) => setSelectedRecordId(e.target.value)}
            className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
          >
            <option value="">Custom Role / Company</option>
            {appliedRecords.map((r) => (
              <option key={r.id} value={r.id}>
                {r.company} — {r.title}
              </option>
            ))}
          </select>
        </label>

        {!selectedRecordId && (
          <>
            <label className="text-[11px] text-[#757B82] space-y-1">
              <span>Company</span>
              <input
                type="text"
                value={customCompany}
                onChange={(e) => setCustomCompany(e.target.value)}
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
              />
            </label>
            <label className="text-[11px] text-[#757B82] space-y-1">
              <span>Role</span>
              <input
                type="text"
                value={customRole}
                onChange={(e) => setCustomRole(e.target.value)}
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
              />
            </label>
          </>
        )}

        <label className="text-[11px] text-[#757B82] space-y-1">
          <span>Recipient Name</span>
          <input
            type="text"
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
          />
        </label>

        <label className="text-[11px] text-[#757B82] space-y-1">
          <span>Recipient Email (for mailto)</span>
          <input
            type="email"
            value={recipientEmail}
            onChange={(e) => setRecipientEmail(e.target.value)}
            placeholder="name@company.com"
            className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
          />
        </label>

        <label className="text-[11px] text-[#757B82] space-y-1">
          <span>Highlight Proof Snippet</span>
          <select
            value={selectedSnippetId}
            onChange={(e) => setSelectedSnippetId(e.target.value)}
            className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
          >
            <option value="">Use Profile Headline</option>
            {proofSnippets.map((s) => (
              <option key={s.id} value={s.id}>
                {s.sourcePlatform} — {s.metricHighlight || s.summary.slice(0, 35)}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#757B82]">
            <Send className="w-3.5 h-3.5 text-[#C6F432]" />
            <span>Subject: {subject}</span>
          </div>
        </div>
        <pre className="whitespace-pre-wrap font-sans text-[12.5px] leading-relaxed text-[#111315] dark:text-[#F3F5F7]">
          {body}
        </pre>
        <div className="flex flex-wrap gap-2 pt-1">
          <OrvionCapsuleButton
            label={copied ? "Copied!" : "Copy Message"}
            limeFill
            leadingIcon={copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            onClick={() => {
              void navigator.clipboard.writeText(body);
              setCopied(true);
              setTimeout(() => setCopied(false), 1600);
              notifyStatus("Copied tailored outreach message");
            }}
          />
          <a
            href={`mailto:${encodeURIComponent(recipientEmail.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}
            className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] text-[12px] font-medium hover:border-[#C6F432]"
          >
            <Mail className="w-3.5 h-3.5" />
            Open in Email Client
          </a>
        </div>
      </div>
    </GeminiCard>
  );
};
