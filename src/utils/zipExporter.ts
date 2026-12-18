import { jsPDF } from "jspdf";

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function dosDateTime(ts: number): { time: number; date: number } {
  const d = new Date(ts);
  const year = Math.max(1980, d.getFullYear());
  const time = ((d.getHours() & 0x1f) << 11) | ((d.getMinutes() & 0x3f) << 5) | ((d.getSeconds() >> 1) & 0x1f);
  const date = (((year - 1980) & 0x7f) << 9) | (((d.getMonth() + 1) & 0x0f) << 5) | (d.getDate() & 0x1f);
  return { time, date };
}

export interface ZipEntryInput {
  name: string;
  data: string | Uint8Array;
}

export function buildZipBlob(entries: ZipEntryInput[]): Blob {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  const now = Date.now();
  const { time, date } = dosDateTime(now);

  for (const entry of entries) {
    const cleanName = entry.name.replace(/^\/+/, "");
    const nameBytes = encoder.encode(cleanName);
    const dataBytes = typeof entry.data === "string" ? encoder.encode(entry.data) : entry.data;
    const crc = crc32(dataBytes);
    const size = dataBytes.length;

    // Local File Header (30 bytes + filename)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const ldv = new DataView(localHeader.buffer);
    ldv.setUint32(0, 0x04034b50, true);
    ldv.setUint16(4, 20, true);
    ldv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    ldv.setUint16(8, 0, true); // Store (no compression)
    ldv.setUint16(10, time, true);
    ldv.setUint16(12, date, true);
    ldv.setUint32(14, crc, true);
    ldv.setUint32(18, size, true);
    ldv.setUint32(22, size, true);
    ldv.setUint16(26, nameBytes.length, true);
    ldv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central Directory Header (46 bytes + filename)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cdv = new DataView(centralHeader.buffer);
    cdv.setUint32(0, 0x02014b50, true);
    cdv.setUint16(4, 20, true);
    cdv.setUint16(6, 20, true);
    cdv.setUint16(8, 0x0800, true);
    cdv.setUint16(10, 0, true);
    cdv.setUint16(12, time, true);
    cdv.setUint16(14, date, true);
    cdv.setUint32(16, crc, true);
    cdv.setUint32(20, size, true);
    cdv.setUint32(24, size, true);
    cdv.setUint16(28, nameBytes.length, true);
    cdv.setUint16(30, 0, true);
    cdv.setUint16(32, 0, true);
    cdv.setUint16(34, 0, true);
    cdv.setUint16(36, 0, true);
    cdv.setUint32(38, 0, true);
    cdv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((acc, part) => acc + part.length, 0);
  const eocd = new Uint8Array(22);
  const edv = new DataView(eocd.buffer);
  edv.setUint32(0, 0x06054b50, true);
  edv.setUint16(4, 0, true);
  edv.setUint16(6, 0, true);
  edv.setUint16(8, entries.length, true);
  edv.setUint16(10, entries.length, true);
  edv.setUint32(12, centralSize, true);
  edv.setUint32(16, offset, true);
  edv.setUint16(20, 0, true);

  const blobParts: BlobPart[] = [
    ...localParts.map((u) => new Uint8Array(u)),
    ...centralParts.map((u) => new Uint8Array(u)),
    new Uint8Array(eocd),
  ];
  return new Blob(blobParts, { type: "application/zip" });
}

export function triggerBlobDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

export function exportSingleFileAsZip(fileName: string, data: string | Uint8Array): string {
  const safeBase = fileName.replace(/[^a-z0-9._-]+/gi, "_");
  const zipName = `${safeBase}.zip`;
  const blob = buildZipBlob([{ name: fileName, data }]);
  triggerBlobDownload(blob, zipName);
  return zipName;
}

export function exportFolderAsZip(
  folderName: string,
  files: Array<{ name: string; content: string | Uint8Array }>
): string {
  const safeFolder = folderName.replace(/[^a-z0-9_-]+/gi, "_").toLowerCase() || "folder";
  const zipName = `${safeFolder}_bundle.zip`;
  const blob = buildZipBlob(
    files.map((f) => ({
      name: `${safeFolder}/${f.name}`,
      data: f.content,
    }))
  );
  triggerBlobDownload(blob, zipName);
  return zipName;
}

import { drawStructuredPdfHeader } from "./pdfHeaderTemplate";

export function exportSavedFileAsPdf(options: {
  title: string;
  subtitle: string;
  content: string;
  darkTheme: boolean;
  fileNamePrefix?: string;
}): string {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();
  const margin = 40;
  const dark = options.darkTheme;
  let pageNum = 1;

  let y = drawStructuredPdfHeader({
    doc,
    darkTheme: dark,
    docTitle: options.title,
    docCategory: "Saved Workspace File",
    subtitle: options.subtitle,
    pageNumber: pageNum,
  });

  // Structured Summary / File Info Section
  doc.setFillColor(dark ? 22 : 255, dark ? 25 : 255, dark ? 29 : 255);
  doc.setDrawColor(dark ? 43 : 220, dark ? 49 : 224, dark ? 58 : 228);
  doc.roundedRect(margin, y, w - margin * 2, 42, 8, 8, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(dark ? 198 : 17, dark ? 244 : 19, dark ? 50 : 21);
  doc.text("FILE SPECIFICATION", margin + 14, y + 16);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(dark ? 210 : 55, dark ? 216 : 62, dark ? 224 : 70);
  const lineCount = (options.content || "").split(/\r?\n/).length;
  const charCount = (options.content || "").length;
  doc.text(
    `Document: ${options.title}   •   Lines: ${lineCount}   •   Size: ${charCount} chars`,
    margin + 14,
    y + 31
  );
  y += 58;

  // Content Section Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(dark ? 243 : 17, dark ? 245 : 19, dark ? 247 : 21);
  doc.text("STRUCTURED SOURCE / DOCUMENT CONTENT", margin, y);
  y += 12;

  // Code/Document body card lines
  doc.setFont("courier", "normal");
  doc.setFontSize(9);
  const rawLines = (options.content || "(Empty file)").split(/\r?\n/);

  for (let idx = 0; idx < rawLines.length; idx++) {
    const wrapped = doc.splitTextToSize(rawLines[idx] || " ", w - margin * 2 - 44);
    for (let wIdx = 0; wIdx < wrapped.length; wIdx++) {
      if (y > h - 56) {
        doc.addPage();
        pageNum += 1;
        y = drawStructuredPdfHeader({
          doc,
          darkTheme: dark,
          docTitle: options.title,
          docCategory: "Saved Workspace File",
          subtitle: options.subtitle,
          pageNumber: pageNum,
        });
        doc.setFont("courier", "normal");
        doc.setFontSize(9);
      }
      // Subtle row band & line number gutter
      doc.setFillColor(dark ? 20 : 252, dark ? 23 : 253, dark ? 27 : 254);
      doc.rect(margin, y - 9, w - margin * 2, 13, "F");
      if (wIdx === 0) {
        doc.setTextColor(dark ? 115 : 140, dark ? 124 : 148, dark ? 135 : 156);
        doc.text(String(idx + 1).padStart(3, " "), margin + 6, y);
      }
      doc.setTextColor(dark ? 222 : 28, dark ? 228 : 32, dark ? 236 : 38);
      doc.text(wrapped[wIdx], margin + 34, y);
      y += 13;
    }
  }

  const base = (options.fileNamePrefix || options.title)
    .replace(/[^a-z0-9_-]+/gi, "_")
    .toLowerCase();
  const outName = `${base}.pdf`;
  doc.save(outName);
  return outName;
}
