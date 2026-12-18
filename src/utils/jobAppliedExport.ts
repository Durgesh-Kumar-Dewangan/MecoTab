import { jsPDF } from "jspdf";
import { AppliedJobRecord } from "../types/nexus";
import { drawStructuredPdfHeader } from "./pdfHeaderTemplate";

function formatShortDate(ts: number): string {
  try {
    return new Date(ts).toLocaleDateString(undefined, {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}

export function exportAppliedJobsLogPdf(
  records: AppliedJobRecord[],
  darkTheme: boolean,
  filterSummary = "All Months • All Types • All Roles"
): string {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const margin = 40;
  let pageNum = 1;

  let y = drawStructuredPdfHeader({
    doc,
    darkTheme,
    docTitle: "Applied Applications Master Record",
    docCategory: "Job Scout • Applied History",
    subtitle: `${records.length} recorded submissions (${filterSummary})`,
    pageNumber: pageNum,
  });

  const textMain: [number, number, number] = darkTheme ? [243, 245, 247] : [17, 19, 21];
  const textMuted: [number, number, number] = darkTheme ? [152, 160, 170] : [105, 112, 120];
  const cardBg: [number, number, number] = darkTheme ? [22, 25, 29] : [255, 255, 255];
  const cardBorder: [number, number, number] = darkTheme ? [43, 49, 58] : [220, 224, 228];

  const ensureSpace = (needed: number) => {
    if (y + needed > h - 54) {
      doc.addPage();
      pageNum += 1;
      y = drawStructuredPdfHeader({
        doc,
        darkTheme,
        docTitle: "Applied Applications Master Record",
        docCategory: "Job Scout • Applied History",
        subtitle: `${records.length} recorded submissions (${filterSummary})`,
        pageNumber: pageNum,
      });
    }
  };

  // Group records Month-wise descending
  const monthMap = new Map<string, AppliedJobRecord[]>();
  const sorted = [...records].sort((a, b) => b.appliedAt - a.appliedAt);
  sorted.forEach((rec) => {
    const list = monthMap.get(rec.monthKey) ?? [];
    list.push(rec);
    monthMap.set(rec.monthKey, list);
  });

  if (sorted.length === 0) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(...textMuted);
    doc.text("No applied applications recorded yet.", margin, y + 18);
  } else {
    monthMap.forEach((monthRecords, monthKey) => {
      ensureSpace(44);
      doc.setFillColor(198, 244, 50);
      doc.roundedRect(margin, y, w - margin * 2, 24, 6, 6, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(17, 19, 21);
      doc.text(`MONTH: ${monthKey}  (${monthRecords.length} Applications)`, margin + 10, y + 16);
      y += 32;

      monthRecords.forEach((rec, idx) => {
        ensureSpace(70);
        doc.setFillColor(...cardBg);
        doc.setDrawColor(...cardBorder);
        doc.roundedRect(margin, y, w - margin * 2, 60, 8, 8, "FD");

        doc.setFont("helvetica", "bold");
        doc.setFontSize(10.5);
        doc.setTextColor(...textMain);
        doc.text(
          `${idx + 1}. ${rec.title} — ${rec.company}`.slice(0, 72),
          margin + 12,
          y + 18
        );

        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(darkTheme ? 198 : 74, darkTheme ? 244 : 112, darkTheme ? 50 : 12);
        doc.text(
          `[${rec.compensationType}] • ${rec.roleType} • ${rec.responseStatus}`,
          w - margin - 12,
          y + 18,
          { align: "right" }
        );

        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(...textMuted);
        doc.text(
          `Date: ${rec.dateLabel || formatShortDate(rec.appliedAt)}  |  Source: ${rec.platformName}  |  Pay: ${rec.stipendOrSalary}  |  Genuineness: ${rec.genuinenessScore}%`,
          margin + 12,
          y + 34
        );
        const subLine = rec.responseSnippet
          ? `Gmail / Response Trace: ${rec.responseSnippet}`.slice(0, 96)
          : `Apply Link: ${rec.applyUrl}`.slice(0, 96);
        doc.text(subLine, margin + 12, y + 48);

        y += 68;
      });
    });
  }

  const fileName = `nexusdesk_applied_records_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(fileName);
  return fileName;
}

export function exportAppliedJobsAnalysisPdf(
  records: AppliedJobRecord[],
  darkTheme: boolean
): string {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const margin = 40;
  let pageNum = 1;

  let y = drawStructuredPdfHeader({
    doc,
    darkTheme,
    docTitle: "Job Application Analytics & Response Report",
    docCategory: "Applied Intelligence • Visual Report",
    subtitle: `Analyzed ${records.length} applications across Month, Date, Compensation Type, Role & Gmail Trace`,
    pageNumber: pageNum,
  });

  const textMain: [number, number, number] = darkTheme ? [243, 245, 247] : [17, 19, 21];
  const textMuted: [number, number, number] = darkTheme ? [152, 160, 170] : [105, 112, 120];
  const cardBg: [number, number, number] = darkTheme ? [22, 25, 29] : [255, 255, 255];
  const cardBorder: [number, number, number] = darkTheme ? [43, 49, 58] : [220, 224, 228];

  const ensureSpace = (needed: number) => {
    if (y + needed > h - 54) {
      doc.addPage();
      pageNum += 1;
      y = drawStructuredPdfHeader({
        doc,
        darkTheme,
        docTitle: "Job Application Analytics & Response Report",
        docCategory: "Applied Intelligence • Visual Report",
        subtitle: `Analyzed ${records.length} applications`,
        pageNumber: pageNum,
      });
    }
  };

  // KPI strip
  const total = records.length;
  const responsesReceived = records.filter((r) => r.responseStatus !== "APPLIED").length;
  const interviewsOrOffers = records.filter(
    (r) => r.responseStatus === "INTERVIEW" || r.responseStatus === "OFFER"
  ).length;
  const avgGenuineness = total
    ? Math.round(records.reduce((s, r) => s + r.genuinenessScore, 0) / total)
    : 0;

  const kpis = [
    { label: "Total Applied", value: String(total) },
    { label: "Responses Traced", value: String(responsesReceived) },
    { label: "Interviews / Offers", value: String(interviewsOrOffers) },
    { label: "Avg Genuineness", value: `${avgGenuineness}%` },
  ];

  const colW = (w - margin * 2 - 24) / 4;
  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (colW + 8);
    doc.setFillColor(...cardBg);
    doc.setDrawColor(...cardBorder);
    doc.roundedRect(x, y, colW, 56, 8, 8, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(17);
    doc.setTextColor(...textMain);
    doc.text(kpi.value, x + 10, y + 28);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...textMuted);
    doc.text(kpi.label, x + 10, y + 44);
  });
  y += 74;

  const drawBarSection = (
    heading: string,
    rows: Array<{ label: string; value: number }>,
    barColor: [number, number, number]
  ) => {
    ensureSpace(36 + rows.length * 22);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11.5);
    doc.setTextColor(...textMain);
    doc.text(heading, margin, y);
    y += 14;

    const maxVal = Math.max(1, ...rows.map((r) => r.value));
    const trackW = w - margin * 2 - 190;
    rows.forEach((row) => {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(...textMain);
      doc.text(row.label.slice(0, 26), margin, y + 10);

      doc.setFillColor(...cardBorder);
      doc.roundedRect(margin + 145, y + 2, trackW, 10, 4, 4, "F");

      const fillW = Math.max(4, (row.value / maxVal) * trackW);
      doc.setFillColor(...barColor);
      doc.roundedRect(margin + 145, y + 2, fillW, 10, 4, 4, "F");

      doc.setFont("helvetica", "bold");
      doc.text(String(row.value), w - margin, y + 10, { align: "right" });
      y += 20;
    });
    y += 12;
  };

  // 1. Compensation Type Breakdown
  const compCounts = ["PAID", "STIPEND", "UNPAID"].map((t) => ({
    label: t,
    value: records.filter((r) => r.compensationType === t).length,
  }));
  drawBarSection("1. Breakdown by Compensation Type", compCounts, [198, 244, 50]);

  // 2. Role Type Breakdown
  const roleMap = new Map<string, number>();
  records.forEach((r) => roleMap.set(r.roleType, (roleMap.get(r.roleType) ?? 0) + 1));
  const roleRows = Array.from(roleMap.entries()).map(([label, value]) => ({ label, value }));
  if (roleRows.length > 0) {
    drawBarSection("2. Breakdown by Role Category", roleRows, [59, 130, 246]);
  }

  // 3. Month-wise Velocity
  const monthMap = new Map<string, number>();
  records.forEach((r) => monthMap.set(r.monthKey, (monthMap.get(r.monthKey) ?? 0) + 1));
  const monthRows = Array.from(monthMap.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([label, value]) => ({ label, value }));
  if (monthRows.length > 0) {
    drawBarSection("3. Month-Wise Application Volume", monthRows, [16, 185, 129]);
  }

  // 4. Response Trace Status
  const statusList = ["APPLIED", "AUTO_ACK", "QUESTION", "INTERVIEW", "OFFER", "REJECTED"] as const;
  const statusRows = statusList.map((st) => ({
    label: st,
    value: records.filter((r) => r.responseStatus === st).length,
  }));
  drawBarSection("4. Automatic Gmail & Response Trace Funnel", statusRows, [168, 85, 247]);

  const fileName = `nexusdesk_applied_analysis_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(fileName);
  return fileName;
}
