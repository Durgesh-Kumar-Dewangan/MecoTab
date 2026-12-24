import { AppliedJobRecord, DeadlineItem, DiscoveredJobItem, TimeBlockItem } from "../types/nexus";

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

function escapeIcsText(raw: string): string {
  return (raw || "")
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function toIcsDateTime(d: Date): string {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(
    d.getUTCHours()
  )}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
}

function toIcsDateOnly(dateKey: string): string {
  return dateKey.replace(/-/g, "");
}

export interface IcsExportOptions {
  includeInterviews: boolean;
  includeFollowUps: boolean;
  includeTimeBlocks: boolean;
  includeDeadlines: boolean;
}

export function buildIcsCalendar(
  appliedRecords: AppliedJobRecord[],
  timeBlocks: TimeBlockItem[],
  deadlines: DeadlineItem[],
  options: IcsExportOptions
): { ics: string; eventCount: number } {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NexusDesk//LocalFirst Workspace//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];
  const nowStamp = toIcsDateTime(new Date());
  let count = 0;

  if (options.includeInterviews) {
    appliedRecords.forEach((rec) => {
      (rec.interviewRounds || []).forEach((rd) => {
        if (!rd.scheduledDate) return;
        const parsed = Date.parse(rd.scheduledDate);
        if (Number.isNaN(parsed)) return;
        const start = new Date(parsed);
        const end = new Date(parsed + 3_600_000);
        lines.push(
          "BEGIN:VEVENT",
          `UID:int-${rd.id}@nexusdesk.local`,
          `DTSTAMP:${nowStamp}`,
          `DTSTART:${toIcsDateTime(start)}`,
          `DTEND:${toIcsDateTime(end)}`,
          `SUMMARY:${escapeIcsText(`${rec.company} — ${rd.roundName} (${rd.roundType})`)}`,
          `DESCRIPTION:${escapeIcsText(`${rec.title}\n${rd.prepNotes || ""}`)}`,
          "END:VEVENT"
        );
        count++;
      });
    });
  }

  if (options.includeFollowUps) {
    appliedRecords.forEach((rec) => {
      if (rec.responseStatus === "REJECTED" || rec.responseStatus === "OFFER") return;
      const base = rec.recruiterContact?.lastContactedAt ?? rec.appliedAt;
      const due = new Date(base + 5 * 86_400_000);
      const dueKey = due.toISOString().slice(0, 10);
      lines.push(
        "BEGIN:VEVENT",
        `UID:crm-${rec.id}@nexusdesk.local`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${toIcsDateOnly(dueKey)}`,
        `SUMMARY:${escapeIcsText(`Follow Up: ${rec.company} — ${rec.title}`)}`,
        `DESCRIPTION:${escapeIcsText(
          `Recruiter: ${rec.recruiterContact?.name || "N/A"} ${rec.recruiterContact?.email || ""}\nURL: ${rec.applyUrl}`
        )}`,
        "END:VEVENT"
      );
      count++;
    });
  }

  if (options.includeTimeBlocks) {
    timeBlocks.forEach((tb) => {
      const [y, m, d] = tb.dateKey.split("-").map(Number);
      if (!y || !m || !d) return;
      const start = new Date(y, m - 1, d, Math.floor(tb.startHour), (tb.startHour % 1) * 60, 0);
      const end = new Date(start.getTime() + tb.durationHours * 3_600_000);
      lines.push(
        "BEGIN:VEVENT",
        `UID:tb-${tb.id}@nexusdesk.local`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART:${toIcsDateTime(start)}`,
        `DTEND:${toIcsDateTime(end)}`,
        `SUMMARY:${escapeIcsText(`[${tb.category}] ${tb.title}`)}`,
        "END:VEVENT"
      );
      count++;
    });
  }

  if (options.includeDeadlines) {
    deadlines.forEach((dl) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dl.dueDate)) return;
      lines.push(
        "BEGIN:VEVENT",
        `UID:dl-${dl.id}@nexusdesk.local`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${toIcsDateOnly(dl.dueDate)}`,
        `SUMMARY:${escapeIcsText(`Deadline (${dl.category}): ${dl.title}`)}`,
        `DESCRIPTION:${escapeIcsText(dl.notes || "")}`,
        "END:VEVENT"
      );
      count++;
    });
  }

  lines.push("END:VCALENDAR");
  return { ics: lines.join("\r\n"), eventCount: count };
}

function escapeCsvCell(val: string | number | undefined): string {
  const s = String(val ?? "");
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function exportAppliedRecordsToCsv(records: AppliedJobRecord[]): string {
  const header = [
    "Company",
    "Title",
    "Status",
    "Platform",
    "Location",
    "Compensation",
    "RoleType",
    "AppliedDate",
    "MatchScore",
    "ApplyUrl",
    "RecruiterName",
    "RecruiterEmail",
    "Notes",
  ];
  const rows = records.map((r) =>
    [
      r.company,
      r.title,
      r.responseStatus,
      r.platformName,
      r.location,
      r.stipendOrSalary,
      r.roleType,
      r.dateLabel,
      r.resumeMatchScore,
      r.applyUrl,
      r.recruiterContact?.name || "",
      r.recruiterContact?.email || "",
      r.notes,
    ]
      .map(escapeCsvCell)
      .join(",")
  );
  return [header.join(","), ...rows].join("\n");
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

export function parseCsvToDiscoveredJobs(rawCsv: string): Array<{
  job: DiscoveredJobItem;
  notes: string;
}> {
  const lines = rawCsv
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const idx = (...candidates: string[]) =>
    headers.findIndex((h) => candidates.some((c) => h.includes(c)));

  const companyIdx = idx("company", "org", "employer");
  const titleIdx = idx("title", "role", "position", "job");
  const locIdx = idx("location", "city");
  const siteIdx = idx("platform", "source", "site");
  const urlIdx = idx("url", "link", "apply");
  const compIdx = idx("salary", "comp", "stipend", "pay");
  const typeIdx = idx("roletype", "type");
  const notesIdx = idx("note", "comment");

  const out: Array<{ job: DiscoveredJobItem; notes: string }> = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitCsvLine(lines[i]);
    const company = (companyIdx >= 0 ? cells[companyIdx] : cells[0]) || "Company";
    const title = (titleIdx >= 0 ? cells[titleIdx] : cells[1]) || "Imported Role";
    if (!company && !title) continue;
    const applyUrl = (urlIdx >= 0 ? cells[urlIdx] : "") || "";
    const safeDomain = (() => {
      try {
        return applyUrl ? new URL(applyUrl).hostname.replace(/^www\./, "") : "";
      } catch {
        return "";
      }
    })();

    out.push({
      job: {
        id: `csv_${Date.now().toString(36)}_${i}`,
        company,
        title,
        companyDomain: safeDomain || `${company.toLowerCase().replace(/[^a-z0-9]/g, "")}.com`,
        location: (locIdx >= 0 ? cells[locIdx] : "") || "Remote",
        sourceSite: (siteIdx >= 0 ? cells[siteIdx] : "") || "CSV Import",
        applyUrl,
        compensationType: "PAID",
        stipendOrSalary: (compIdx >= 0 ? cells[compIdx] : "") || "Not specified",
        roleType: (typeIdx >= 0 ? cells[typeIdx] : "") || "Full-time",
        genuinenessScore: 85,
        genuinenessVerdict: "LIKELY_GENUINE",
        genuinenessReason: "Bulk-imported from user CSV spreadsheet.",
        resumeMatchScore: 80,
        summary: `Imported from CSV row ${i}.`,
        citations: [],
        discoveredAt: Date.now(),
      },
      notes: notesIdx >= 0 ? cells[notesIdx] || "" : "Imported via CSV",
    });
  }
  return out;
}
