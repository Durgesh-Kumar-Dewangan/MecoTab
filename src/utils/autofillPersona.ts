import { CandidateProfileEntity } from "../types/nexus";

export type AutofillPersona = "DEVELOPER" | "STUDENT" | "PROFESSIONAL" | "ALL";

export interface PersonaMeta {
  id: AutofillPersona;
  label: string;
  shortLabel: string;
  description: string;
  fieldHint: string;
  priorityRx: RegExp;
}

export const AUTOFILL_PERSONAS: PersonaMeta[] = [
  {
    id: "DEVELOPER",
    label: "Developer",
    shortLabel: "Dev",
    description: "GitHub, Portfolio, tech stack, engineering bio & coding profiles",
    fieldHint: "GitHub • Portfolio • Stack",
    priorityRx: /github|git|portfolio|leetcode|codeforces|codolio|hackerrank|skill|stack|tech|project|api|backend|frontend|repo|framework|language|dev/i,
  },
  {
    id: "STUDENT",
    label: "Student",
    shortLabel: "Student",
    description: "University, degree, CGPA, graduation year, roll no & family details",
    fieldHint: "College • CGPA • Family",
    priorityRx: /college|university|school|degree|branch|major|cgpa|gpa|grade|percent|graduation|grad|batch|semester|roll|usn|student|father|mother|guardian|dob|birth|academic/i,
  },
  {
    id: "PROFESSIONAL",
    label: "Professional Job",
    shortLabel: "Job",
    description: "Current role, LinkedIn, experience, CTC, notice period & cover note",
    fieldHint: "LinkedIn • Exp • CTC",
    priorityRx: /linkedin|role|title|designation|experience|company|employer|ctc|salary|compensation|notice|relocat|authorization|visa|work|resume|cover|career|hr/i,
  },
  {
    id: "ALL",
    label: "All Fields",
    shortLabel: "All",
    description: "Smart balanced fill using every saved profile and vault field",
    fieldHint: "Balanced Smart Fill",
    priorityRx: /.*/,
  },
];

const STORAGE_KEY = "mecotab_autofill_persona";
const EVENT_NAME = "mecotab-persona-updated";

export function getAutofillPersona(): AutofillPersona {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (
      raw === "DEVELOPER" ||
      raw === "STUDENT" ||
      raw === "PROFESSIONAL" ||
      raw === "ALL"
    ) {
      return raw;
    }
  } catch {
    // Ignore storage errors
  }
  return "ALL";
}

export function setAutofillPersona(next: AutofillPersona): void {
  try {
    localStorage.setItem(STORAGE_KEY, next);
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: next }));
  } catch {
    // Ignore storage errors
  }
}

export function subscribeAutofillPersona(cb: (next: AutofillPersona) => void): () => void {
  const handler = () => cb(getAutofillPersona());
  window.addEventListener(EVENT_NAME, handler);
  return () => window.removeEventListener(EVENT_NAME, handler);
}

export function getPersonaMeta(persona: AutofillPersona): PersonaMeta {
  return AUTOFILL_PERSONAS.find((p) => p.id === persona) ?? AUTOFILL_PERSONAS[3];
}

/**
 * Computes persona-specific headline, bio/summary, primary link, and keyword overrides
 * so ambiguous form inputs ("Bio", "Website", "Organization", "Summary") fill intelligently.
 */
export function buildPersonaOverrides(
  persona: AutofillPersona,
  profile: CandidateProfileEntity
): Record<string, string> {
  const overrides: Record<string, string> = {};
  const githubUrl = profile.githubHandle
    ? profile.githubHandle.startsWith("http")
      ? profile.githubHandle
      : `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
    : "";

  const cols = (profile.customColumns ?? []).filter((c) => c.selectedForFill && c.value);
  const findCol = (rx: RegExp) => cols.find((c) => rx.test(c.columnTitle))?.value || "";

  if (persona === "DEVELOPER") {
    if (profile.portfolioUrl || githubUrl) overrides.website = profile.portfolioUrl || githubUrl;
    if (githubUrl) overrides.github = githubUrl;
    if (profile.skillsCsv) overrides.skills = profile.skillsCsv;
    const devBio = [
      profile.headline || "Software Developer",
      profile.skillsCsv ? `Stack: ${profile.skillsCsv}` : "",
      profile.experienceSummary || profile.summary,
    ]
      .filter(Boolean)
      .join(" | ");
    if (devBio) {
      overrides.summary = devBio;
      overrides.bio = devBio;
    }
  } else if (persona === "STUDENT") {
    const college = findCol(/college|university|institution|school/i);
    const cgpa = findCol(/cgpa|gpa|percent|grade/i);
    const degree = findCol(/degree|branch|major|program/i);
    if (college) overrides.organization = college;
    if (profile.educationSummary) {
      overrides.education = profile.educationSummary;
      overrides.summary = [
        profile.educationSummary,
        cgpa ? `Score: ${cgpa}` : "",
        profile.skillsCsv ? `Skills: ${profile.skillsCsv}` : "",
      ]
        .filter(Boolean)
        .join(" | ");
      overrides.bio = overrides.summary;
    }
    if (degree) overrides.headline = `${degree} Student`;
    if (profile.portfolioUrl || githubUrl || profile.linkedinUrl) {
      overrides.website = profile.portfolioUrl || githubUrl || profile.linkedinUrl;
    }
  } else if (persona === "PROFESSIONAL") {
    if (profile.linkedinUrl) {
      overrides.website = profile.linkedinUrl;
      overrides.linkedin = profile.linkedinUrl;
    }
    if (profile.headline) overrides.headline = profile.headline;
    if (profile.experienceSummary || profile.summary) {
      overrides.summary = [profile.experienceSummary || profile.summary, profile.skillsCsv ? `Core Skills: ${profile.skillsCsv}` : ""]
        .filter(Boolean)
        .join(" | ");
      overrides.bio = overrides.summary;
    }
  }

  return overrides;
}
