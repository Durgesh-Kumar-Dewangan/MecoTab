import * as pdfjsLib from "pdfjs-dist";
import { jsPDF } from "jspdf";
import { SAMPLE_PDF_SPECS } from "../data/seedData";
import { InkStroke, InkTool, LightingConfig, PaperStyle, PdfDocumentEntity } from "../types/nexus";

// Configure PDF.js worker using Vite-friendly module URL
pdfjsLib.GlobalWorkerOptions.workerSrc = new URL(
  "pdfjs-dist/build/pdf.worker.min.mjs",
  import.meta.url
).toString();

const IMPORTED_PDF_STORAGE_PREFIX = "nexusdesk_pdf_blob_";

export function saveImportedPdfBase64(key: string, base64: string) {
  try {
    localStorage.setItem(`${IMPORTED_PDF_STORAGE_PREFIX}${key}`, base64);
  } catch {
    // Fallback in-memory cache for huge PDFs exceeding localStorage quota
    memoryPdfCache.set(key, base64);
  }
}

const memoryPdfCache = new Map<string, string>();

export function getImportedPdfBytes(key: string): Uint8Array | null {
  const b64 = memoryPdfCache.get(key) ?? localStorage.getItem(`${IMPORTED_PDF_STORAGE_PREFIX}${key}`);
  if (!b64) return null;
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function deleteImportedPdfBytes(key?: string) {
  if (!key) return;
  memoryPdfCache.delete(key);
  try {
    localStorage.removeItem(`${IMPORTED_PDF_STORAGE_PREFIX}${key}`);
  } catch {
    // Ignore
  }
}

export function exportAllPdfBlobsFromStorage(): Record<string, string> {
  const blobs: Record<string, string> = {};
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith(IMPORTED_PDF_STORAGE_PREFIX)) {
        const val = localStorage.getItem(k);
        if (val) blobs[k.slice(IMPORTED_PDF_STORAGE_PREFIX.length)] = val;
      }
    }
  } catch {
    // Ignore storage iteration error
  }
  memoryPdfCache.forEach((val, key) => {
    if (!blobs[key]) blobs[key] = val;
  });
  return blobs;
}

export function restorePdfBlobsToStorage(pdfBlobs?: Record<string, string>) {
  if (!pdfBlobs) return;
  Object.entries(pdfBlobs).forEach(([key, b64]) => {
    if (!b64) return;
    memoryPdfCache.set(key, b64);
    try {
      localStorage.setItem(`${IMPORTED_PDF_STORAGE_PREFIX}${key}`, b64);
    } catch {
      // Keeps working from memoryPdfCache even when localStorage is full
    }
  });
}

export async function readFileAsPdfInfo(file: File): Promise<{
  title: string;
  pageCount: number;
  fileSizeBytes: number;
  dataBase64Key: string;
}> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const loadingTask = pdfjsLib.getDocument({ data: bytes.slice() });
  const pdf = await loadingTask.promise;
  const pageCount = Math.max(1, pdf.numPages);

  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  const b64 = btoa(binary);
  const key = `imp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  saveImportedPdfBase64(key, b64);

  return {
    title: file.name.replace(/\.pdf$/i, ""),
    pageCount,
    fileSizeBytes: file.size,
    dataBase64Key: key,
  };
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(" ");
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderSamplePdfPageToCanvas(
  sampleKey: string,
  pageIndex: number,
  targetWidth = 792
): HTMLCanvasElement {
  const spec = SAMPLE_PDF_SPECS.find((s) => s.key === sampleKey) ?? SAMPLE_PDF_SPECS[0];
  const scale = targetWidth / 792;
  const pageWidth = Math.round(792 * scale);
  const pageHeight = Math.round(1120 * scale);

  const canvas = document.createElement("canvas");
  canvas.width = pageWidth;
  canvas.height = pageHeight;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);

  // White paper background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 792, 1120);

  const totalPages = spec.pages.length + 1;

  if (pageIndex === 0) {
    // Cover page
    ctx.fillStyle = spec.accentColor;
    ctx.fillRect(0, 0, 18, 1120);

    ctx.fillStyle = "#475569";
    ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("NEXUSDESK STUDY EDITION", 64, 120);

    ctx.fillStyle = "#0F172A";
    ctx.font = '700 30px "Plus Jakarta Sans", sans-serif';
    const titleLines = wrapLines(ctx, spec.title, 660);
    titleLines.forEach((line, idx) => {
      ctx.fillText(line, 64, 180 + idx * 38);
    });

    ctx.fillStyle = "#475569";
    ctx.font = '400 17px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(spec.subtitle, 64, 240);

    // Contents Overview box
    drawRoundedRect(ctx, 64, 290, 664, 250, 16);
    ctx.fillStyle = "#F8FAFC";
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = spec.accentColor;
    ctx.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Contents Overview", 92, 338);

    ctx.fillStyle = "#1E293B";
    ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
    spec.pages.forEach((p, idx) => {
      ctx.fillText(`Page ${idx + 2}: ${p.heading}`, 92, 382 + idx * 36);
    });

    ctx.fillStyle = "#64748B";
    ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Page 1 of ${totalPages}`, 64, 1072);
    return canvas;
  }

  const pageSpec = spec.pages[Math.min(pageIndex - 1, spec.pages.length - 1)];
  ctx.fillStyle = spec.accentColor;
  ctx.fillRect(64, 64, 664, 4);

  ctx.fillStyle = "#64748B";
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(spec.title, 64, 48);

  ctx.fillStyle = spec.accentColor;
  ctx.font = '700 22px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(pageSpec.heading, 64, 118);

  let y = 178;
  pageSpec.bullets.forEach((bullet) => {
    drawRoundedRect(ctx, 64, y - 28, 664, 96, 12);
    ctx.fillStyle = "#F8FAFC";
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = "#1E293B";
    ctx.font = '400 16px "Plus Jakarta Sans", sans-serif';
    const lines = wrapLines(ctx, bullet, 616);
    lines.forEach((line, lIdx) => {
      ctx.fillText(line, 86, y + lIdx * 24);
    });
    y += 118;
  });

  if (y + 210 < 1030) {
    drawRoundedRect(ctx, 64, y + 20, 664, 190, 14);
    ctx.fillStyle = "#F8FAFC";
    ctx.fill();
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = spec.accentColor;
    ctx.font = '700 19px "Plus Jakarta Sans", sans-serif';
    ctx.fillText("Architecture & Complexity Scratch Zone", 86, y + 60);

    ctx.fillStyle = "#475569";
    ctx.font = '400 15px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(
      "Use the Detached Scratchpad or Top-Docked Note Sheet to annotate.",
      86,
      y + 96
    );
  }

  ctx.fillStyle = "#64748B";
  ctx.font = '500 13px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Page ${pageIndex + 1} of ${totalPages}`, 64, 1072);

  return canvas;
}

export async function renderPdfDocumentPageToCanvas(
  doc: PdfDocumentEntity,
  pageIndex: number,
  targetWidth = 792
): Promise<HTMLCanvasElement> {
  if (doc.sampleKey) {
    return renderSamplePdfPageToCanvas(doc.sampleKey, pageIndex, targetWidth);
  }

  if (doc.dataBase64Key) {
    const bytes = getImportedPdfBytes(doc.dataBase64Key);
    if (bytes) {
      try {
        const pdf = await pdfjsLib.getDocument({ data: bytes }).promise;
        const pageNumber = Math.min(Math.max(1, pageIndex + 1), pdf.numPages);
        const page = await pdf.getPage(pageNumber);
        const unscaled = page.getViewport({ scale: 1 });
        const scale = targetWidth / Math.max(1, unscaled.width);
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(viewport.width);
        canvas.height = Math.round(viewport.height);
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        await page.render({ canvasContext: ctx, viewport }).promise;
        return canvas;
      } catch {
        // Fallback blank canvas with notice
      }
    }
  }

  return renderSamplePdfPageToCanvas("system_design_notes", 0, targetWidth);
}

export function buildLightingCssFilter(lighting: LightingConfig, extraClarity = false): string {
  const b = 1 + lighting.brightness;
  const c = extraClarity ? Math.min(1.95, lighting.contrast * 1.25) : lighting.contrast;
  const parts: string[] = [`brightness(${b.toFixed(2)})`, `contrast(${c.toFixed(2)})`];
  if (lighting.scanThreshold || extraClarity) {
    parts.push("grayscale(100%)", "contrast(1.45)");
  }
  if (lighting.sepiaWarmth > 0.01) {
    parts.push(`sepia(${(lighting.sepiaWarmth * 0.75).toFixed(2)})`);
  }
  if (lighting.darkInvert) {
    parts.push("invert(0.92)", "hue-rotate(180deg)");
  }
  return parts.join(" ");
}

export function drawPaperBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  style: PaperStyle
) {
  if (style === PaperStyle.BLANK) return;
  if (style === PaperStyle.RULED) {
    ctx.strokeStyle = "#D6E0EE";
    ctx.lineWidth = 1.5;
    const step = 42;
    for (let y = step; y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  } else if (style === PaperStyle.DOT_GRID) {
    ctx.fillStyle = "#BAC7DA";
    const step = 36;
    for (let x = step; x < width; x += step) {
      for (let y = step; y < height; y += step) {
        ctx.beginPath();
        ctx.arc(x, y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

export function drawInkStrokesOnCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  strokes: InkStroke[]
) {
  for (const stroke of strokes) {
    if (stroke.points.length < 2) continue;
    ctx.save();
    ctx.strokeStyle = stroke.color;
    ctx.globalAlpha = stroke.tool === InkTool.PENCIL ? 0.72 : 1;
    ctx.lineWidth = stroke.strokeWidth;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
    for (let i = 1; i < stroke.points.length; i++) {
      ctx.lineTo(stroke.points[i].x * width, stroke.points[i].y * height);
    }
    ctx.stroke();
    ctx.restore();
  }
}

export async function exportAnnotatedPage(
  doc: PdfDocumentEntity,
  pageIndex: number,
  strokes: InkStroke[],
  lighting: LightingConfig,
  isCloneTab: boolean,
  paperStyle: PaperStyle,
  asPdf: boolean
): Promise<string> {
  const baseCanvas = isCloneTab
    ? (() => {
        const c = document.createElement("canvas");
        c.width = 1000;
        c.height = 1400;
        const cx = c.getContext("2d")!;
        cx.fillStyle = "#FFFFFF";
        cx.fillRect(0, 0, c.width, c.height);
        drawPaperBackground(cx, c.width, c.height, paperStyle);
        return c;
      })()
    : await renderPdfDocumentPageToCanvas(doc, pageIndex, 1200);

  const out = document.createElement("canvas");
  out.width = baseCanvas.width;
  out.height = baseCanvas.height;
  const ctx = out.getContext("2d")!;

  if (!isCloneTab) {
    ctx.filter = buildLightingCssFilter(lighting);
  }
  ctx.drawImage(baseCanvas, 0, 0);
  ctx.filter = "none";

  drawInkStrokesOnCanvas(ctx, out.width, out.height, strokes);

  const prefix = `scratchpad_${doc.title.replace(/[^a-z0-9]+/gi, "_").toLowerCase()}_p${pageIndex + 1}`;
  if (asPdf) {
    const orientation = out.width > out.height ? "l" : "p";
    const pdf = new jsPDF({
      orientation,
      unit: "px",
      format: [out.width, out.height],
    });
    const imgData = out.toDataURL("image/png");
    pdf.addImage(imgData, "PNG", 0, 0, out.width, out.height);
    const filename = `${prefix}.pdf`;
    pdf.save(filename);
    return filename;
  } else {
    const url = out.toDataURL("image/png");
    const a = document.createElement("a");
    const filename = `${prefix}.png`;
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    return filename;
  }
}
