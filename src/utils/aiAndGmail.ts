import {
  AiSynthesisEngine,
  AnswerVaultEntity,
  AutofillFieldPreview,
  CandidateProfileEntity,
  CredentialsAndSettingsState,
  EmailType,
  FieldMappingSource,
  GmailThreadEntity,
  JobListingEntity,
  MatchAnalysisResult,
  NotificationDeliveryMode,
  PlatformEntity,
  ProofSnippetEntity,
  ReplySignal,
} from "../types/nexus";
import {
  hasCustomBackend,
  isChromeExtensionRuntime,
  resolveApiUrl,
} from "./chromeExtSync";
import {
  buildByokRequestHeaders,
  hasByokKeyForEngine,
  runDirectByokCompletion,
} from "./aiByokStore";

export function computeLocalMatch(job: JobListingEntity, profile: CandidateProfileEntity) {
  const reqTokens = job.requirementsCsv
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const profileCorpus = `${profile.skillsCsv} ${profile.summary} ${profile.resumeText}`.toLowerCase();
  const matched = reqTokens.filter((token) => profileCorpus.includes(token.toLowerCase()));
  const gaps = reqTokens.filter((token) => !profileCorpus.includes(token.toLowerCase()));
  const ratio = reqTokens.length === 0 ? 78 : Math.round((matched.length * 100) / reqTokens.length);
  return {
    score: Math.max(15, Math.min(99, ratio)),
    matched,
    gaps,
  };
}

export function buildLocalCoverNote(
  job: JobListingEntity,
  profile: CandidateProfileEntity,
  snippets: ProofSnippetEntity[],
  matched: string[]
): string {
  const topProof = snippets[0];
  const skillsLine = matched.length > 0 ? matched.slice(0, 4).join(", ") : profile.skillsCsv;
  let note = `Hi ${job.company} Hiring Team,\n\n`;
  note += `I'm ${profile.fullName}, a ${profile.headline}, excited to apply for the ${job.title} role. `;
  note += `My background aligns closely with your stack in ${skillsLine}. `;
  if (topProof) {
    note += `Recently on ${topProof.sourcePlatform}, ${topProof.title} (${topProof.metricHighlight}). `;
  }
  note += `I'd welcome the chance to contribute immediately and discuss how I can support ${job.company}'s engineering roadmap.`;
  return note;
}

export function buildDryRunMappings(
  job: JobListingEntity,
  profile: CandidateProfileEntity,
  vaultAnswers: AnswerVaultEntity[],
  proofSnippets: ProofSnippetEntity[]
): AutofillFieldPreview[] {
  const workAuth = vaultAnswers.find(
    (a) =>
      a.questionPattern.toLowerCase().includes("authorization") ||
      a.category.toLowerCase() === "eligibility"
  );
  const proof = proofSnippets[0];
  const columnMappings: AutofillFieldPreview[] = (profile.customColumns ?? [])
    .filter((c) => c.selectedForFill && c.columnTitle.trim() && c.value.trim())
    .map((c) => ({
      fieldName: c.columnTitle,
      proposedValue: c.value,
      source: FieldMappingSource.PROFILE,
      confidenceNote: `Column (${c.category})`,
    }));

  return [
    {
      fieldName: "Full Name",
      proposedValue: profile.fullName,
      source: FieldMappingSource.PROFILE,
      confidenceNote: "Candidate Profile",
    },
    {
      fieldName: "Email Address",
      proposedValue: profile.email,
      source: FieldMappingSource.PROFILE,
      confidenceNote: "Candidate Profile",
    },
    {
      fieldName: "GitHub / Portfolio",
      proposedValue: `${profile.githubHandle} • ${profile.portfolioUrl}`,
      source: FieldMappingSource.PROFILE,
      confidenceNote: "Candidate Profile",
    },
    ...columnMappings,
    {
      fieldName: "Work Authorization",
      proposedValue: workAuth?.approvedAnswer ?? "Requires manual confirmation",
      source: workAuth ? FieldMappingSource.PROFILE : FieldMappingSource.UNMAPPED,
      confidenceNote: workAuth ? "Answer Vault" : "Missing Vault Rule",
    },
    {
      fieldName: "Proof Snippet Highlight",
      proposedValue: proof ? `${proof.title} — ${proof.metricHighlight}` : "",
      source: proof ? FieldMappingSource.AI : FieldMappingSource.UNMAPPED,
      confidenceNote: "Proof Snippets",
    },
    {
      fieldName: "Tailored Cover Note",
      proposedValue: `Synthesized for ${job.company} (${job.title})`,
      source: FieldMappingSource.AI,
      confidenceNote: "AI Provider",
    },
  ];
}

export function formatActiveAiLabel(settings: CredentialsAndSettingsState): string {
  if (settings.aiEngine === AiSynthesisEngine.LOCAL_DETERMINISTIC) {
    return "Local Deterministic Engine";
  }
  const providerName =
    settings.aiEngine === AiSynthesisEngine.GROQ_SERVER
      ? "Groq"
      : settings.aiEngine === AiSynthesisEngine.OPENAI_SERVER
        ? "OpenAI"
        : settings.aiEngine === AiSynthesisEngine.CUSTOM_COMPAT_SERVER
          ? "Custom AI"
          : "Google Gemini";
  const modelName = settings.aiModel?.trim() || "default";
  return `${providerName} (${modelName})`;
}

export async function analyzeAndSynthesizeJobApplication(
  job: JobListingEntity,
  profile: CandidateProfileEntity,
  vaultAnswers: AnswerVaultEntity[],
  proofSnippets: ProofSnippetEntity[],
  settings: CredentialsAndSettingsState
): Promise<MatchAnalysisResult> {
  const localMatch = computeLocalMatch(job, profile);
  const fieldMappings = buildDryRunMappings(job, profile, vaultAnswers, proofSnippets);
  const localDraft = buildLocalCoverNote(job, profile, proofSnippets, localMatch.matched);

  const extNeedsDirectByok = isChromeExtensionRuntime() && !hasCustomBackend();
  if (
    settings.aiEngine === AiSynthesisEngine.LOCAL_DETERMINISTIC ||
    (extNeedsDirectByok && !hasByokKeyForEngine(settings.aiEngine))
  ) {
    return {
      scorePercent: localMatch.score,
      matchedKeywords: localMatch.matched,
      missingGaps: localMatch.gaps,
      tailoredCoverNote: localDraft,
      fieldMappings,
      usedLiveAi: false,
      providerUsedLabel: "Local Deterministic Engine",
    };
  }

  const topProof = proofSnippets[0];
  const prompt = [
    "Generate a concise, high-signal 110-word tailored cover note for this role.",
    `Candidate: ${profile.fullName} | ${profile.headline}`,
    `Skills: ${profile.skillsCsv}`,
    `Summary: ${profile.summary}`,
    `Top Proof: ${topProof ? `${topProof.title} (${topProof.metricHighlight})` : "None"}`,
    `Target Role: ${job.title} at ${job.company}`,
    `Requirements: ${job.requirementsCsv}`,
    `JD Excerpt: ${job.description.slice(0, 500)}`,
  ].join("\n");

  if (extNeedsDirectByok) {
    try {
      const direct = await runDirectByokCompletion({
        engine: settings.aiEngine,
        model: settings.aiModel,
        baseUrl: settings.aiCustomBaseUrl,
        systemInstruction:
          "You are an executive technical career strategist. Draft crisp, high-signal 110-word tailored cover notes grounded strictly in the candidate's provided proof and stack. Return plain text only.",
        userPrompt: prompt,
      });
      return {
        scorePercent: localMatch.score,
        matchedKeywords: localMatch.matched,
        missingGaps: localMatch.gaps,
        tailoredCoverNote: direct.text,
        fieldMappings: fieldMappings.map((m) =>
          m.source === FieldMappingSource.AI && m.fieldName === "Tailored Cover Note"
            ? { ...m, proposedValue: direct.text }
            : m
        ),
        usedLiveAi: true,
        providerUsedLabel: `${direct.providerLabel} (${direct.model})`,
      };
    } catch (err) {
      return {
        scorePercent: localMatch.score,
        matchedKeywords: localMatch.matched,
        missingGaps: localMatch.gaps,
        tailoredCoverNote: localDraft,
        fieldMappings,
        usedLiveAi: false,
        providerUsedLabel: `Local Fallback (${err instanceof Error ? err.message : "BYOK error"})`,
      };
    }
  }

  try {
    const res = await fetch(resolveApiUrl("/api/ai/synthesize"), {
      method: "POST",
      headers: buildByokRequestHeaders(settings.aiEngine, settings.aiCustomBaseUrl),
      body: JSON.stringify({
        prompt,
        engine: settings.aiEngine,
        model: settings.aiModel,
        baseUrl: settings.aiCustomBaseUrl,
      }),
    });
    const data = (await res.json()) as {
      text?: string;
      model?: string;
      providerLabel?: string;
      error?: string;
    };
    if (res.ok && data.text) {
      return {
        scorePercent: localMatch.score,
        matchedKeywords: localMatch.matched,
        missingGaps: localMatch.gaps,
        tailoredCoverNote: data.text,
        fieldMappings: fieldMappings.map((m) =>
          m.source === FieldMappingSource.AI && m.fieldName === "Tailored Cover Note"
            ? { ...m, proposedValue: data.text! }
            : m
        ),
        usedLiveAi: true,
        providerUsedLabel: `${data.providerLabel || "AI"} (${data.model || settings.aiModel})`,
      };
    }
    return {
      scorePercent: localMatch.score,
      matchedKeywords: localMatch.matched,
      missingGaps: localMatch.gaps,
      tailoredCoverNote: localDraft,
      fieldMappings,
      usedLiveAi: false,
      providerUsedLabel: `Local Fallback (${data.error || `HTTP ${res.status}`})`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Network error";
    return {
      scorePercent: localMatch.score,
      matchedKeywords: localMatch.matched,
      missingGaps: localMatch.gaps,
      tailoredCoverNote: localDraft,
      fieldMappings,
      usedLiveAi: false,
      providerUsedLabel: `Local Fallback (${msg})`,
    };
  }
}

export async function generateAiFormAnswer(
  question: string,
  profile: CandidateProfileEntity,
  vaultAnswers: AnswerVaultEntity[],
  targetRole: string,
  settings: CredentialsAndSettingsState
): Promise<{ answer: string; providerLabel: string }> {
  const qLower = question.toLowerCase();
  const selectedCols = (profile.customColumns ?? []).filter((c) => c.selectedForFill);
  const matchingColumn = selectedCols.find(
    (c) =>
      qLower.includes(c.columnTitle.toLowerCase()) ||
      c.columnTitle.toLowerCase().includes(qLower)
  );
  const matchingVault = vaultAnswers.find(
    (v) =>
      v.questionPattern.toLowerCase().includes(qLower) ||
      qLower.includes(v.category.toLowerCase())
  );

  const localAnswer = matchingColumn
    ? `${matchingColumn.columnTitle}: ${matchingColumn.value}`
    : matchingVault
      ? matchingVault.approvedAnswer
      : [
          `${profile.fullName} (${profile.email}) — ${profile.headline}.`,
          profile.skillsCsv ? `Core stack: ${profile.skillsCsv}.` : "",
          profile.experienceSummary ? `Experience: ${profile.experienceSummary}.` : "",
          selectedCols.length > 0
            ? `Saved details: ${selectedCols.map((c) => `${c.columnTitle}: ${c.value}`).join(" | ")}.`
            : "",
        ]
          .filter(Boolean)
          .join(" ");

  const extNeedsDirectByok = isChromeExtensionRuntime() && !hasCustomBackend();
  if (
    settings.aiEngine === AiSynthesisEngine.LOCAL_DETERMINISTIC ||
    (extNeedsDirectByok && !hasByokKeyForEngine(settings.aiEngine))
  ) {
    return {
      answer: localAnswer,
      providerLabel: "Local Deterministic Engine",
    };
  }

  if (extNeedsDirectByok) {
    try {
      const direct = await runDirectByokCompletion({
        engine: settings.aiEngine,
        model: settings.aiModel,
        baseUrl: settings.aiCustomBaseUrl,
        systemInstruction:
          "You help a job applicant autofill web forms accurately. Answer clearly and concisely using only the provided profile facts. Return plain text ready to paste.",
        userPrompt: [
          `Question: ${question}`,
          targetRole ? `Target Role: ${targetRole}` : "",
          `Profile: ${profile.fullName} | ${profile.email} | ${profile.phone} | ${profile.location}\nHeadline: ${profile.headline}\nSkills: ${profile.skillsCsv}\nExperience: ${profile.experienceSummary}\nEducation: ${profile.educationSummary}`,
          selectedCols.length > 0 ? `Saved Columns:\n${selectedCols.map((c) => `${c.columnTitle}: ${c.value}`).join("\n")}` : "",
          profile.resumeText ? `Resume:\n${profile.resumeText.slice(0, 3000)}` : "",
        ].filter(Boolean).join("\n\n"),
      });
      return {
        answer: direct.text,
        providerLabel: `${direct.providerLabel} (${direct.model})`,
      };
    } catch (err) {
      return {
        answer: localAnswer,
        providerLabel: `Local Fallback (${err instanceof Error ? err.message : "BYOK error"})`,
      };
    }
  }

  try {
    const res = await fetch(resolveApiUrl("/api/ai/answer"), {
      method: "POST",
      headers: buildByokRequestHeaders(settings.aiEngine, settings.aiCustomBaseUrl),
      body: JSON.stringify({
        question,
        targetRole,
        engine: settings.aiEngine,
        model: settings.aiModel,
        baseUrl: settings.aiCustomBaseUrl,
        resumeText: profile.resumeText,
        profileText: `${profile.fullName} | ${profile.email} | ${profile.phone} | ${profile.location}\nHeadline: ${profile.headline}\nSkills: ${profile.skillsCsv}\nExperience: ${profile.experienceSummary}\nEducation: ${profile.educationSummary}`,
        columnsText: selectedCols.map((c) => `${c.columnTitle}: ${c.value}`).join("\n"),
      }),
    });
    const data = (await res.json()) as {
      text?: string;
      model?: string;
      providerLabel?: string;
      error?: string;
    };
    if (res.ok && data.text) {
      return {
        answer: data.text,
        providerLabel: `${data.providerLabel || "AI"} (${data.model || settings.aiModel})`,
      };
    }
    return {
      answer: localAnswer,
      providerLabel: `Local Fallback (${data.error || `HTTP ${res.status}`})`,
    };
  } catch {
    return {
      answer: localAnswer,
      providerLabel: "Local Fallback (Offline)",
    };
  }
}

export async function generateAiProfileSummary(
  profile: CandidateProfileEntity,
  proofSnippets: ProofSnippetEntity[],
  settings: CredentialsAndSettingsState
): Promise<{ summary: string; providerLabel: string }> {
  const proofLine = proofSnippets
    .slice(0, 3)
    .map((p) => `${p.title} (${p.metricHighlight})`)
    .join("; ");

  const localSummary = [
    `${profile.fullName} is a ${profile.headline || "software engineer"} based in ${profile.location || "remote"}.`,
    profile.experienceSummary ? `${profile.experienceSummary}.` : "",
    profile.skillsCsv ? `Core technical stack includes ${profile.skillsCsv}.` : "",
    proofLine ? `Key highlights: ${proofLine}.` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const extNeedsDirectByok = isChromeExtensionRuntime() && !hasCustomBackend();
  if (
    settings.aiEngine === AiSynthesisEngine.LOCAL_DETERMINISTIC ||
    (extNeedsDirectByok && !hasByokKeyForEngine(settings.aiEngine))
  ) {
    return { summary: localSummary, providerLabel: "Local Deterministic Engine" };
  }

  const prompt = [
    "Write a crisp, high-impact 3-sentence executive profile summary (60–90 words) in third person or first person suitable for the top of a resume and candidate profile.",
    `Name: ${profile.fullName}`,
    `Headline: ${profile.headline}`,
    `Location: ${profile.location}`,
    `Skills: ${profile.skillsCsv}`,
    `Experience: ${profile.experienceSummary}`,
    `Education: ${profile.educationSummary}`,
    proofLine ? `Proof Highlights: ${proofLine}` : "",
    profile.resumeText ? `Resume Notes: ${profile.resumeText.slice(0, 2200)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  if (extNeedsDirectByok) {
    try {
      const direct = await runDirectByokCompletion({
        engine: settings.aiEngine,
        model: settings.aiModel,
        baseUrl: settings.aiCustomBaseUrl,
        systemInstruction:
          "You are an executive technical career strategist. Write crisp, grounded profile summaries. Return plain text only.",
        userPrompt: prompt,
      });
      return {
        summary: direct.text,
        providerLabel: `${direct.providerLabel} (${direct.model})`,
      };
    } catch (err) {
      return {
        summary: localSummary,
        providerLabel: `Local Fallback (${err instanceof Error ? err.message : "BYOK error"})`,
      };
    }
  }

  try {
    const res = await fetch(resolveApiUrl("/api/ai/synthesize"), {
      method: "POST",
      headers: buildByokRequestHeaders(settings.aiEngine, settings.aiCustomBaseUrl),
      body: JSON.stringify({
        prompt,
        engine: settings.aiEngine,
        model: settings.aiModel,
        baseUrl: settings.aiCustomBaseUrl,
      }),
    });
    const data = (await res.json()) as {
      text?: string;
      model?: string;
      providerLabel?: string;
      error?: string;
    };
    if (res.ok && data.text) {
      return {
        summary: data.text,
        providerLabel: `${data.providerLabel || "AI"} (${data.model || settings.aiModel})`,
      };
    }
    return {
      summary: localSummary,
      providerLabel: `Local Fallback (${data.error || `HTTP ${res.status}`})`,
    };
  } catch {
    return {
      summary: localSummary,
      providerLabel: "Local Fallback (Offline)",
    };
  }
}

export function buildJdMarkdown(job: JobListingEntity): string {
  return [
    `# ${job.title}`,
    `**Company:** ${job.company}  `,
    `**Platform:** ${job.platformName}  `,
    `**Location:** ${job.location}  `,
    `**Compensation:** ${job.salaryRange}  `,
    `**Match Score:** ${job.matchScore}%  `,
    `**JD Version:** v${job.jdVersion}  `,
    `**URL:** ${job.url}`,
    "",
    "## Requirements",
    job.requirementsCsv
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((r) => `- ${r}`)
      .join("\n"),
    "",
    "## Job Description",
    job.description,
    job.previousDescription
      ? `\n## Previous Version (v${Math.max(1, job.jdVersion - 1)})\n${job.previousDescription}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function classifyMessage(
  sender: string,
  subject: string,
  snippet: string,
  platforms: PlatformEntity[]
): { emailType: EmailType; signal: ReplySignal; platformName: string } {
  const text = `${sender} ${subject} ${snippet}`.toLowerCase();

  const matched = platforms.find((plat) => {
    const ruleTokens = plat.emailTraceRule
      .split(/[,|]/)
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    return text.includes(plat.name.toLowerCase()) || ruleTokens.some((t) => text.includes(t));
  });

  const platformName =
    matched?.name ??
    (text.includes("codolio")
      ? "Codolio"
      : text.includes("leetcode")
        ? "LeetCode"
        : text.includes("codeforces")
          ? "Codeforces"
          : text.includes("geeksforgeeks") || text.includes("gfg")
            ? "GeeksforGeeks"
            : text.includes("github")
              ? "GitHub"
              : text.includes("linkedin")
                ? "LinkedIn"
                : text.includes("indeed")
                  ? "Indeed"
                  : text.includes("wellfound")
                    ? "Wellfound"
                    : "Direct Email");

  let emailType = EmailType.JOB_APPLICATION;
  if (["Codolio", "GitHub", "LeetCode", "Codeforces", "GeeksforGeeks"].includes(platformName)) {
    emailType = EmailType.CODING_DEV;
  } else if (
    text.includes("freelance") ||
    text.includes("retainer") ||
    text.includes("client") ||
    text.includes("upwork")
  ) {
    emailType = EmailType.FREELANCE_CLIENT;
  } else if (text.includes("coffee chat") || text.includes("outreach") || text.includes("referral")) {
    emailType = EmailType.OUTREACH;
  }

  let signal = ReplySignal.INFO;
  if (text.includes("offer") || text.includes("compensation package")) {
    signal = ReplySignal.OFFER;
  } else if (
    text.includes("interview") ||
    text.includes("schedule a call") ||
    text.includes("calendly")
  ) {
    signal = ReplySignal.INTERVIEW;
  } else if (text.includes("unfortunately") || text.includes("not moving forward")) {
    signal = ReplySignal.REJECTION;
  } else if (
    text.includes("received your application") ||
    text.includes("auto-reply") ||
    text.includes("thank you for applying")
  ) {
    signal = ReplySignal.AUTO_ACK;
  } else if (text.includes("?") || text.includes("question") || text.includes("clarify")) {
    signal = ReplySignal.QUESTION;
  }

  return { emailType, signal, platformName };
}

export function buildGmailConsentUrl(clientId: string, redirectUri: string): string {
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.searchParams.set("client_id", clientId.trim());
  url.searchParams.set("redirect_uri", redirectUri.trim());
  url.searchParams.set("response_type", "token");
  url.searchParams.set("scope", "https://www.googleapis.com/auth/gmail.readonly email profile");
  url.searchParams.set("include_granted_scopes", "true");
  return url.toString();
}

export async function fetchRecentGmailThreads(
  accessToken: string,
  platforms: PlatformEntity[]
): Promise<GmailThreadEntity[]> {
  const listRes = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!listRes.ok) {
    throw new Error(`Gmail HTTP ${listRes.status}`);
  }
  const listJson = (await listRes.json()) as { messages?: { id: string }[] };
  const ids = (listJson.messages ?? []).slice(0, 8).map((m) => m.id);

  const threads: GmailThreadEntity[] = [];
  for (const msgId of ids) {
    const msgRes = await fetch(
      `https://gmail.googleapis.com/gmail/v1/users/me/messages/${msgId}?format=metadata&metadataHeaders=Subject&metadataHeaders=From`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    );
    if (!msgRes.ok) continue;
    const msgJson = (await msgRes.json()) as {
      threadId?: string;
      snippet?: string;
      internalDate?: string;
      payload?: { headers?: { name: string; value: string }[] };
    };
    const snippet = msgJson.snippet ?? "";
    const headers = msgJson.payload?.headers ?? [];
    const subject = headers.find((h) => h.name === "Subject")?.value ?? "(No subject)";
    const from = headers.find((h) => h.name === "From")?.value ?? "Unknown";
    const classified = classifyMessage(from, subject, snippet, platforms);
    const senderName = from.split("<")[0].trim() || from;
    const senderEmail = from.includes("<") ? from.split("<")[1].split(">")[0].trim() : from;

    threads.push({
      id: `gmail_${msgId}`,
      threadId: msgJson.threadId || msgId,
      sender: senderName,
      senderEmail,
      subject,
      snippet,
      bodyPreview: snippet,
      emailType: classified.emailType,
      replySignal: classified.signal,
      exactPlatformName: classified.platformName,
      correlatedJobId: "",
      receivedAt: msgJson.internalDate ? Number(msgJson.internalDate) : Date.now(),
      isUnread: true,
      notificationDispatched: false,
    });
  }
  return threads;
}

export function evaluateNotificationDispatch(
  platformName: string,
  emailType: EmailType,
  signalLabel: string,
  subject: string,
  settings: CredentialsAndSettingsState
): { dispatched: boolean; reason: string } {
  if (settings.notificationMode === NotificationDeliveryMode.SILENT) {
    return { dispatched: false, reason: "Suppressed (Silent mode active)" };
  }

  const typeEnabled =
    emailType === EmailType.JOB_APPLICATION
      ? settings.notifyJobApplications
      : emailType === EmailType.FREELANCE_CLIENT
        ? settings.notifyFreelanceClient
        : emailType === EmailType.OUTREACH
          ? settings.notifyOutreach
          : settings.notifyCodingDev;

  if (!typeEnabled) {
    return { dispatched: false, reason: `Muted for ${emailType}` };
  }

  if (settings.quietHoursEnabled) {
    const hour = new Date().getHours();
    const start = settings.quietStartHour;
    const end = settings.quietEndHour;
    const inQuiet = start <= end ? hour >= start && hour < end : hour >= start || hour < end;
    if (inQuiet) {
      return { dispatched: false, reason: `Held for Quiet Hours (${start}:00–${end}:00)` };
    }
  }

  if (settings.notificationMode === NotificationDeliveryMode.DAILY_DIGEST) {
    return { dispatched: true, reason: `Queued in Daily Digest as ${platformName} (${signalLabel})` };
  }

  if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
    try {
      new Notification(`${platformName} • ${signalLabel}`, {
        body: subject,
      });
    } catch {
      // Ignore browser notification errors in restricted iframes
    }
  }

  return { dispatched: true, reason: `Dispatched ${platformName} alert: ${signalLabel}` };
}
