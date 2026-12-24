export interface ParsedJobPaste {
  id: string;
  company: string;
  role: string;
  location: string;
  workMode: "REMOTE" | "HYBRID" | "ONSITE" | "UNKNOWN";
  roleType: "Full-Time" | "Internship" | "Contract" | "Part-Time";
  salary: string;
  email: string;
  alternateEmails: string[];
  recruiterName: string;
  deadline: string;
  applyUrl: string;
  alternateUrls: string[];
  skills: string[];
  rawText: string;
  cleanedSummary: string;
  detectedCount: number;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  parsedAt: number;
}

export const SMART_PASTE_HISTORY_KEY = "nexusdesk_smart_paste_history_v1";

const TECH_SKILLS = [
  "React",
  "TypeScript",
  "JavaScript",
  "Next.js",
  "Vue",
  "Angular",
  "Node.js",
  "Express",
  "Python",
  "Django",
  "FastAPI",
  "Flask",
  "Go",
  "Golang",
  "Rust",
  "Java",
  "Spring Boot",
  "Kotlin",
  "Swift",
  "C++",
  "C#",
  ".NET",
  "SQL",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "GraphQL",
  "REST",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Azure",
  "Terraform",
  "Git",
  "Tailwind",
  "Redux",
  "Prisma",
  "Drizzle",
  "Kafka",
  "Microservices",
  "System Design",
  "Playwright",
  "Cypress",
  "Jest",
  "CI/CD",
  "Linux",
  "HTML",
  "CSS",
  "Figma",
  "AI",
  "LLM",
  "PyTorch",
  "TensorFlow",
];

const FREE_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "icloud.com",
  "proton.me",
  "protonmail.com",
  "live.com",
]);

export const SAMPLE_JOB_PASTES: Array<{ label: string; text: string }> = [
  {
    label: "LinkedIn Post",
    text: `🚀 We're hiring a Senior Frontend Engineer at Stripe!
Location: Remote (US / Europe) • Full-Time
Compensation: $175k - $210k/yr + equity
Stack: React, TypeScript, Next.js, GraphQL, Tailwind, Playwright
Send your portfolio to sarah.chen@stripe.com or apply before January 20, 2027.
Apply here: https://stripe.com/jobs/listing/senior-frontend-engineer
Hi, I'm Sarah Chen — happy to review direct DMs!`,
  },
  {
    label: "Recruiter Email",
    text: `Subject: Exciting Backend Engineering Intern opportunity @ Razorpay
Hi there,
I came across your profile and wanted to reach out about our Backend Engineer (Internship) role.
Company: Razorpay
Location: Bengaluru (Hybrid)
Stipend: ₹45,000 - ₹60,000 / month
Requirements: Node.js, Go, PostgreSQL, Redis, Docker, REST APIs.
Please submit your resume by 2027-01-12 via https://boards.greenhouse.io/razorpay/jobs/991234
Best,
Priya Nair
Talent Partner • priya.nair@razorpay.com`,
  },
  {
    label: "Messy JD Forward",
    text: `URGENT!! Staff Full Stack Developer | Linear | $190,000–$230,000 TC • Remote
Must know TypeScript, React, Node.js, PostgreSQL, AWS, System Design, CI/CD.
Contract or Full-Time? Full-time role.
Deadline: 15 Feb 2027
Careers link: https://linear.app/careers/staff-fullstack (backup: https://linear.app)
Contact: hiring@linear.app`,
  },
];

function cleanNoisyText(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\r\n/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function titleCaseWord(word: string): string {
  if (!word) return "";
  if (word.length <= 2) return word.toUpperCase();
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

function inferCompanyFromEmail(email: string): string {
  const domain = email.split("@")[1]?.toLowerCase() || "";
  if (!domain || FREE_EMAIL_DOMAINS.has(domain)) return "";
  const root = domain.split(".")[0] || "";
  if (!root || root.length < 2) return "";
  return root
    .split(/[-_]/)
    .map(titleCaseWord)
    .join(" ");
}

function normalizeDeadline(candidate: string): string {
  const cleaned = candidate.trim().replace(/[.,;]+$/, "");
  if (/^\d{4}-\d{2}-\d{2}$/.test(cleaned)) return cleaned;

  // Handle dd/mm/yyyy vs mm/dd/yyyy safely
  const slashMatch = cleaned.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})$/);
  if (slashMatch) {
    let [, a, b, y] = slashMatch;
    if (y.length === 2) y = `20${y}`;
    const numA = parseInt(a, 10);
    const numB = parseInt(b, 10);
    const month = numA > 12 ? numB : numA;
    const day = numA > 12 ? numA : numB;
    if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
      return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }
  }

  const parsed = Date.parse(cleaned);
  if (!Number.isNaN(parsed)) {
    return new Date(parsed).toISOString().slice(0, 10);
  }
  return cleaned;
}

function pickBestApplyUrl(urls: string[]): { primary: string; alternates: string[] } {
  if (urls.length === 0) return { primary: "", alternates: [] };
  const scoreUrl = (u: string): number => {
    const low = u.toLowerCase();
    let score = 0;
    if (/greenhouse|lever\.co|ashbyhq|workday|smartrecruiters|icims|workatastartup/.test(low)) {
      score += 5;
    }
    if (/\/jobs?|\/careers?|\/apply|\/listing|\/opening|\/position|unstop|internshala|wellfound/.test(low)) {
      score += 3;
    }
    if (/linkedin\.com\/jobs/.test(low)) score += 3;
    if (/github\.com|portfolio|twitter\.com|x\.com/.test(low)) score -= 2;
    return score;
  };
  const sorted = [...urls].sort((a, b) => scoreUrl(b) - scoreUrl(a));
  return { primary: sorted[0], alternates: sorted.slice(1) };
}

function stripLeadingNoise(line: string): string {
  return line
    .replace(/^[\s•*\-–—|>#🚀🔥✨💼📌📣🎯⚡]+/, "")
    .replace(/^(?:subject|re|fwd)\s*:\s*/i, "")
    .trim();
}

export function parseJobPasteText(rawInput: string): ParsedJobPaste {
  const cleaned = cleanNoisyText(rawInput);

  // 1. Emails
  const rawEmails = cleaned.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
  const uniqueEmails = Array.from(new Set(rawEmails.map((e) => e.trim())));
  const rankedEmails = [...uniqueEmails].sort((a, b) => {
    const score = (e: string) =>
      /recruit|talent|hiring|career|jobs|hr|people/i.test(e) ? 2 : 1;
    return score(b) - score(a);
  });
  const email = rankedEmails[0] || "";
  const alternateEmails = rankedEmails.slice(1);

  // 2. URLs
  const rawUrls = cleaned.match(/https?:\/\/[^\s)>,\]"']+/gi) || [];
  const uniqueUrls = Array.from(
    new Set(rawUrls.map((u) => u.replace(/[.,;:!?)]+$/, "")))
  );
  const { primary: applyUrl, alternates: alternateUrls } = pickBestApplyUrl(uniqueUrls);

  // 3. Salary / Stipend / Compensation
  const salaryMatch = cleaned.match(
    /(?:\$|€|£|₹|USD|INR|EUR|GBP|CAD|AUD)\s?\d[\d,]*(?:\.\d+)?\s?(?:k|K|L|LPA|Cr|m|M)?(?:\s*(?:-|to)\s*(?:\$|€|£|₹|USD|INR|EUR|GBP)?\s?\d[\d,]*(?:\.\d+)?\s?(?:k|K|L|LPA|Cr|m|M)?)?(?:\s*(?:\/\s*(?:yr|year|mo|month|hr|hour)|per\s+(?:year|month|hour)|annually|LPA|TC|base|stipend))?/i
  );
  const salary = salaryMatch ? salaryMatch[0].trim() : "";

  // 4. Deadline
  const deadlineHeader = cleaned.match(
    /(?:deadline|apply\s+by|submit(?:\s+your\s+resume)?\s+by|due(?:\s+date)?|closes?(?:\s+on)?|last\s+date|before)\s*[:\-]?\s*([A-Za-z]{3,9}\s+\d{1,2}(?:,?\s+\d{4})?|\d{1,2}\s+[A-Za-z]{3,9}(?:,?\s+\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4})/i
  );
  const deadline = deadlineHeader ? normalizeDeadline(deadlineHeader[1]) : "";

  // 5. Work Mode & Role Type
  let workMode: ParsedJobPaste["workMode"] = "UNKNOWN";
  if (/\bhybrid\b/i.test(cleaned)) workMode = "HYBRID";
  else if (/\bremote\b|\bwfh\b|\bwork from home\b/i.test(cleaned)) workMode = "REMOTE";
  else if (/\bon[-\s]?site\b|\bin[-\s]?office\b/i.test(cleaned)) workMode = "ONSITE";

  let roleType: ParsedJobPaste["roleType"] = "Full-Time";
  if (/\bintern(?:ship)?\b|\bfellow\b/i.test(cleaned)) roleType = "Internship";
  else if (/\bcontract(?:or)?\b|\bfreelance\b/i.test(cleaned)) roleType = "Contract";
  else if (/\bpart[-\s]?time\b/i.test(cleaned)) roleType = "Part-Time";

  // 6. Location
  const locHeader = cleaned.match(/(?:location|based\s+in|city|office)\s*[:\-]\s*([^\n•|]{2,60})/i);
  let location = "";
  if (locHeader) {
    location = locHeader[1].trim();
  } else if (workMode !== "UNKNOWN") {
    location =
      workMode === "REMOTE"
        ? "Remote"
        : workMode === "HYBRID"
        ? "Hybrid"
        : "On-site";
  }

  // 7. Company
  let company = "";
  const compHeader = cleaned.match(
    /(?:company|organization|org|employer)\s*[:\-]\s*([^\n•|,]{2,48})/i
  );
  const pipePattern = cleaned.match(/\|\s*([A-Z][A-Za-z0-9&.\- ]{1,30}?)\s*\|/);
  const atPattern = cleaned.match(
    /(?:\bat\b|@)\s+([A-Z][A-Za-z0-9&.\- ]{1,34}?)(?=\s*(?:\n|[|!.,•\-]|for\b|as\b|is\b|in\b|remote\b|hybrid\b|role\b|$))/
  );
  const joinPattern = cleaned.match(
    /\bjoin\s+([A-Z][A-Za-z0-9&.\- ]{1,34}?)(?=\s*(?:\n|[|!.,•\-]|as\b|team\b|$))/i
  );

  if (compHeader) company = compHeader[1].trim();
  else if (atPattern) company = atPattern[1].trim();
  else if (pipePattern && !/remote|hybrid|full|intern|contract|\$|€|₹/i.test(pipePattern[1])) {
    company = pipePattern[1].trim();
  } else if (joinPattern) company = joinPattern[1].trim();
  else if (email) company = inferCompanyFromEmail(email);

  // 8. Role / Job Title
  let role = "";
  const roleHeader = cleaned.match(
    /(?:role|position|job\s+title|title|opportunity)\s*[:\-]\s*([^\n•|]{2,68})/i
  );
  const hiringFor = cleaned.match(
    /(?:hiring(?:\s+(?:a|an|for))?|looking\s+for(?:\s+(?:a|an))?|about\s+our)\s+([A-Za-z0-9/()&.+\- ]{3,58}?)(?=\s*(?:\bat\b|@|\brole\b|\bposition\b|\bin\b|\n|[|!.,•]|$))/i
  );
  if (roleHeader) {
    role = roleHeader[1].trim();
  } else if (hiringFor) {
    role = hiringFor[1].trim();
  } else {
    const firstLine = stripLeadingNoise(cleaned.split("\n")[0] || "");
    if (firstLine.includes("|")) {
      role = stripLeadingNoise(firstLine.split("|")[0]);
    } else if (firstLine.length >= 3 && firstLine.length <= 72) {
      role = firstLine;
    }
  }
  // Remove trailing "URGENT!!" style prefixes
  role = role.replace(/^urgent[!:\s\-]+/i, "").trim();

  // 9. Recruiter Name
  let recruiterName = "";
  const recHeader = cleaned.match(
    /(?:recruiter|contact|hiring\s+manager)\s*[:\-]\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/
  );
  const introMatch = cleaned.match(
    /\b(?:i'?m|my\s+name\s+is)\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/
  );
  const signOffMatch = cleaned.match(
    /(?:best|thanks|regards|cheers|sincerely)[,\s]+\n\s*([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)/i
  );
  if (recHeader) recruiterName = recHeader[1].trim();
  else if (signOffMatch) recruiterName = signOffMatch[1].trim();
  else if (introMatch) recruiterName = introMatch[1].trim();

  // 10. Skills / Keywords
  const skills = TECH_SKILLS.filter((skill) => {
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const boundaryLeft = /^[A-Za-z0-9]/.test(skill) ? "\\b" : "";
    const boundaryRight = /[A-Za-z0-9]$/.test(skill) ? "\\b" : "";
    return new RegExp(`${boundaryLeft}${escaped}${boundaryRight}`, "i").test(cleaned);
  });

  const keyFields = [company, role, salary, email, deadline, applyUrl, location, recruiterName];
  const detectedCount =
    keyFields.filter(Boolean).length + (skills.length > 0 ? 1 : 0);
  const confidence: ParsedJobPaste["confidence"] =
    detectedCount >= 6 ? "HIGH" : detectedCount >= 3 ? "MEDIUM" : "LOW";

  const summaryLines = [
    company && role ? `${role} @ ${company}` : role || company || "Parsed Job Opportunity",
    location ? `Location: ${location}` : "",
    salary ? `Compensation: ${salary}` : "",
    deadline ? `Deadline: ${deadline}` : "",
    email ? `Contact: ${recruiterName ? `${recruiterName} <${email}>` : email}` : "",
    applyUrl ? `Apply: ${applyUrl}` : "",
    skills.length > 0 ? `Skills: ${skills.join(", ")}` : "",
  ].filter(Boolean);

  return {
    id: `paste_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
    company,
    role,
    location,
    workMode,
    roleType,
    salary,
    email,
    alternateEmails,
    recruiterName,
    deadline,
    applyUrl,
    alternateUrls,
    skills,
    rawText: cleaned,
    cleanedSummary: summaryLines.join("\n"),
    detectedCount,
    confidence,
    parsedAt: Date.now(),
  };
}

export function loadSmartPasteHistory(): ParsedJobPaste[] {
  try {
    const raw = localStorage.getItem(SMART_PASTE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ParsedJobPaste[];
    return Array.isArray(parsed) ? parsed.slice(0, 15) : [];
  } catch {
    return [];
  }
}

export function saveSmartPasteHistory(items: ParsedJobPaste[]): void {
  try {
    localStorage.setItem(SMART_PASTE_HISTORY_KEY, JSON.stringify(items.slice(0, 15)));
  } catch {
    // ignore storage errors
  }
}
