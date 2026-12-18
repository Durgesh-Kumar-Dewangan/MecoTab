import { jsPDF } from "jspdf";

export const OFFICIAL_LOGO_URL = "/assets/aistudio/Screenshot_20261218-105427_17fa56fa.png";

let cachedLogoDataUrl: string | null = null;

if (typeof window !== "undefined") {
  fetch(OFFICIAL_LOGO_URL)
    .then((r) => (r.ok ? r.blob() : null))
    .then((blob) => {
      if (!blob) return;
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          cachedLogoDataUrl = reader.result;
        }
      };
      reader.readAsDataURL(blob);
    })
    .catch(() => {});
}

export interface PdfTemplateHeaderOptions {
  doc: jsPDF;
  darkTheme: boolean;
  docTitle: string;
  docCategory: string;
  subtitle?: string;
  pageNumber?: number;
}

/**
 * Draws a structured template header with the official platform logo
 * in the top-left corner and structured metadata on the top-right.
 * Returns the Y coordinate where the document body should begin.
 */
export function drawStructuredPdfHeader({
  doc,
  darkTheme,
  docTitle,
  docCategory,
  subtitle,
  pageNumber = 1,
}: PdfTemplateHeaderOptions): number {
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const margin = 40;

  // Full page theme canvas
  if (darkTheme) {
    doc.setFillColor(14, 16, 18); // #0E1012
  } else {
    doc.setFillColor(244, 246, 247); // #F4F6F7
  }
  doc.rect(0, 0, w, h, "F");

  // Top template accent bar
  doc.setFillColor(198, 244, 50); // #C6F432
  doc.rect(0, 0, w, 6, "F");

  // Header template container band
  const headerTop = 16;
  const headerHeight = 64;
  if (darkTheme) {
    doc.setFillColor(22, 25, 29);
    doc.setDrawColor(43, 49, 58);
  } else {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(220, 224, 228);
  }
  doc.roundedRect(margin, headerTop, w - margin * 2, headerHeight, 10, 10, "FD");

  // Top-left Corner Official Logo Emblem
  const logoX = margin + 12;
  const logoY = headerTop + 12;
  const logoSize = 40;
  let embeddedOfficial = false;
  if (cachedLogoDataUrl) {
    try {
      doc.addImage(cachedLogoDataUrl, "PNG", logoX, logoY, logoSize, logoSize);
      embeddedOfficial = true;
    } catch {
      embeddedOfficial = false;
    }
  }
  if (!embeddedOfficial) {
    // Crisp fallback matching exact 9-node emblem if image preload hasn't finished
    doc.setFillColor(17, 19, 21);
    doc.roundedRect(logoX, logoY, logoSize, logoSize, 8, 8, "F");
    doc.setFillColor(243, 245, 247);
    doc.setDrawColor(243, 245, 247);
    doc.setLineWidth(1.5);
    const s = logoSize / 32;
    const pts: Array<[number, number]> = [
      [16, 5.6],
      [16, 13.2],
      [7.2, 12],
      [24.8, 12],
      [7.2, 20.8],
      [24.8, 20.8],
      [16, 26.8],
      [10.8, 16.4],
      [21.2, 16.4],
    ];
    const links: Array<[number, number, number, number]> = [
      [7.2, 12, 10.8, 16.4],
      [7.2, 20.8, 10.8, 16.4],
      [10.8, 16.4, 16, 13.2],
      [16, 13.2, 21.2, 16.4],
      [24.8, 12, 21.2, 16.4],
      [24.8, 20.8, 21.2, 16.4],
    ];
    links.forEach(([x1, y1, x2, y2]) =>
      doc.line(logoX + x1 * s, logoY + y1 * s, logoX + x2 * s, logoY + y2 * s)
    );
    pts.forEach(([px, py]) => doc.circle(logoX + px * s, logoY + py * s, 2.2, "F"));
  }

  // Brand & Document Title next to top-left logo
  const textX = logoX + logoSize + 12;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(darkTheme ? 198 : 74, darkTheme ? 244 : 112, darkTheme ? 50 : 12);
  doc.text(`ORVION NEXUSDESK  |  ${docCategory.toUpperCase()}`, textX, headerTop + 21);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(darkTheme ? 243 : 17, darkTheme ? 245 : 19, darkTheme ? 247 : 21);
  const clippedTitle = docTitle.length > 42 ? `${docTitle.slice(0, 40)}...` : docTitle;
  doc.text(clippedTitle, textX, headerTop + 37);

  if (subtitle) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(darkTheme ? 152 : 105, darkTheme ? 160 : 112, darkTheme ? 170 : 120);
    const clippedSub = subtitle.length > 58 ? `${subtitle.slice(0, 56)}...` : subtitle;
    doc.text(clippedSub, textX, headerTop + 51);
  }

  // Top-right Structured Template Metadata Block
  const metaRightX = w - margin - 12;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(darkTheme ? 152 : 105, darkTheme ? 160 : 112, darkTheme ? 170 : 120);
  doc.text(`PAGE ${pageNumber}`, metaRightX, headerTop + 22, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.text(new Date().toLocaleDateString(), metaRightX, headerTop + 35, { align: "right" });
  doc.text(darkTheme ? "DARK THEME" : "LIGHT THEME", metaRightX, headerTop + 48, { align: "right" });

  // Footer rule on every page
  doc.setDrawColor(darkTheme ? 43 : 220, darkTheme ? 49 : 224, darkTheme ? 58 : 228);
  doc.setLineWidth(0.6);
  doc.line(margin, h - 38, w - margin, h - 38);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(darkTheme ? 130 : 120, darkTheme ? 138 : 126, darkTheme ? 148 : 134);
  doc.text("Structured Export • Saved Locally on User System", margin, h - 24);
  doc.text(`Generated ${new Date().toLocaleTimeString()}`, w - margin, h - 24, { align: "right" });

  return headerTop + headerHeight + 20;
}
