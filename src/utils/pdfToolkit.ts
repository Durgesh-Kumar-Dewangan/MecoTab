import { PDFDocument } from "pdf-lib";

export function parsePageRange(spec: string, totalPages: number): number[] {
  const set = new Set<number>();
  const parts = spec
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (const part of parts) {
    if (part.includes("-")) {
      const [aStr, bStr] = part.split("-").map((s) => s.trim());
      const a = Math.max(1, parseInt(aStr, 10));
      const b = Math.min(totalPages, parseInt(bStr, 10));
      if (!Number.isNaN(a) && !Number.isNaN(b) && a <= b) {
        for (let i = a; i <= b; i++) set.add(i - 1);
      }
    } else {
      const p = parseInt(part, 10);
      if (!Number.isNaN(p) && p >= 1 && p <= totalPages) set.add(p - 1);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

export async function mergePdfFiles(files: File[]): Promise<Uint8Array> {
  const merged = await PDFDocument.create();
  for (const file of files) {
    const bytes = await file.arrayBuffer();
    const doc = await PDFDocument.load(bytes);
    const copied = await merged.copyPages(doc, doc.getPageIndices());
    copied.forEach((p) => merged.addPage(p));
  }
  return merged.save({ useObjectStreams: true });
}

export async function extractPdfPages(file: File, rangeSpec: string): Promise<{ bytes: Uint8Array; pageCount: number }> {
  const srcBytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(srcBytes);
  const total = srcDoc.getPageCount();
  const indices = parsePageRange(rangeSpec, total);
  if (indices.length === 0) {
    throw new Error(`No valid pages found in "${rangeSpec}" (document has ${total} pages).`);
  }
  const outDoc = await PDFDocument.create();
  const copied = await outDoc.copyPages(srcDoc, indices);
  copied.forEach((p) => outDoc.addPage(p));
  const saved = await outDoc.save({ useObjectStreams: true });
  return { bytes: saved, pageCount: indices.length };
}

export async function splitPdfToSinglePages(file: File): Promise<Array<{ name: string; bytes: Uint8Array }>> {
  const srcBytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(srcBytes);
  const baseName = file.name.replace(/\.pdf$/i, "");
  const out: Array<{ name: string; bytes: Uint8Array }> = [];
  for (let i = 0; i < srcDoc.getPageCount(); i++) {
    const single = await PDFDocument.create();
    const [page] = await single.copyPages(srcDoc, [i]);
    single.addPage(page);
    out.push({
      name: `${baseName}_page_${i + 1}.pdf`,
      bytes: await single.save({ useObjectStreams: true }),
    });
  }
  return out;
}

export async function compressPdfStructure(file: File): Promise<{ bytes: Uint8Array; originalSize: number; newSize: number }> {
  const srcBytes = await file.arrayBuffer();
  const srcDoc = await PDFDocument.load(srcBytes, { ignoreEncryption: true });
  // Strip verbose metadata & rewrite using compressed object streams
  srcDoc.setTitle("");
  srcDoc.setAuthor("");
  srcDoc.setSubject("");
  srcDoc.setKeywords([]);
  srcDoc.setProducer("NexusDesk Local PDF Toolkit");
  srcDoc.setCreator("");
  const compressed = await srcDoc.save({ useObjectStreams: true, addDefaultPage: false });
  return {
    bytes: compressed,
    originalSize: srcBytes.byteLength,
    newSize: compressed.byteLength,
  };
}
