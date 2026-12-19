export interface ExtractedZipEntry {
  name: string;
  bytes: Uint8Array;
  text: () => string;
}

async function inflateRawBytes(compressed: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === "undefined") {
    throw new Error("Browser DecompressionStream unavailable for deflated ZIP entries.");
  }
  const copy = new Uint8Array(compressed.length);
  copy.set(compressed);
  const stream = new Blob([copy]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
  const outBuf = await new Response(stream).arrayBuffer();
  return new Uint8Array(outBuf);
}

/**
 * Pure-browser ZIP reader supporting Store (method 0) and Deflate (method 8).
 */
export async function extractZipEntries(fileOrBuffer: File | ArrayBuffer): Promise<ExtractedZipEntry[]> {
  const buf = fileOrBuffer instanceof ArrayBuffer ? fileOrBuffer : await fileOrBuffer.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const dv = new DataView(buf);
  const decoder = new TextDecoder("utf-8");

  // Locate End of Central Directory (EOCD) scanning backwards
  let eocdOffset = -1;
  const minScan = Math.max(0, bytes.length - 65558);
  for (let i = bytes.length - 22; i >= minScan; i--) {
    if (dv.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error("Invalid ZIP archive (missing EOCD signature).");
  }

  const totalEntries = dv.getUint16(eocdOffset + 10, true);
  let cdOffset = dv.getUint32(eocdOffset + 16, true);
  const results: ExtractedZipEntry[] = [];

  for (let i = 0; i < totalEntries; i++) {
    if (cdOffset + 46 > bytes.length || dv.getUint32(cdOffset, true) !== 0x02014b50) {
      break;
    }
    const method = dv.getUint16(cdOffset + 10, true);
    const compSize = dv.getUint32(cdOffset + 20, true);
    const nameLen = dv.getUint16(cdOffset + 28, true);
    const extraLen = dv.getUint16(cdOffset + 30, true);
    const commentLen = dv.getUint16(cdOffset + 32, true);
    const localHeaderOffset = dv.getUint32(cdOffset + 42, true);

    const fileName = decoder.decode(bytes.subarray(cdOffset + 46, cdOffset + 46 + nameLen));
    cdOffset += 46 + nameLen + extraLen + commentLen;

    if (!fileName || fileName.endsWith("/")) continue;
    if (localHeaderOffset + 30 > bytes.length || dv.getUint32(localHeaderOffset, true) !== 0x04034b50) {
      continue;
    }

    const lNameLen = dv.getUint16(localHeaderOffset + 26, true);
    const lExtraLen = dv.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const compSlice = bytes.subarray(dataStart, dataStart + compSize);

    let rawData: Uint8Array;
    if (method === 0) {
      rawData = compSlice.slice();
    } else if (method === 8) {
      rawData = await inflateRawBytes(compSlice);
    } else {
      continue;
    }

    results.push({
      name: fileName,
      bytes: rawData,
      text: () => decoder.decode(rawData),
    });
  }

  return results;
}
