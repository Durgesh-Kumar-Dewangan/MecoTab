import { AppliedJobRecord, CandidateProfileEntity, ProofSnippetEntity } from "../types/nexus";

export interface EncryptedNexusEnvelope {
  nexusEncryptedVersion: 1;
  cipher: "AES-256-GCM";
  kdf: "PBKDF2-SHA256";
  iterations: number;
  saltB64: string;
  ivB64: string;
  cipherB64: string;
  exportedAt: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

function toStrictArrayBuffer(view: Uint8Array): ArrayBuffer {
  const buf = new ArrayBuffer(view.byteLength);
  new Uint8Array(buf).set(view);
  return buf;
}

export function isEncryptedNexusPayload(text: string): boolean {
  try {
    const parsed = JSON.parse(text) as Partial<EncryptedNexusEnvelope>;
    return (
      parsed?.nexusEncryptedVersion === 1 &&
      parsed?.cipher === "AES-256-GCM" &&
      typeof parsed?.cipherB64 === "string"
    );
  } catch {
    return false;
  }
}

async function deriveAesKey(
  passphrase: string,
  salt: Uint8Array,
  iterations: number
): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey(
    "raw",
    toStrictArrayBuffer(enc.encode(passphrase)),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: toStrictArrayBuffer(salt),
      iterations,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"]
  );
}

export async function encryptSnapshotBundle(
  plainJsonText: string,
  passphrase: string
): Promise<string> {
  if (!passphrase.trim()) {
    throw new Error("Passphrase cannot be empty.");
  }
  const iterations = 120_000;
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveAesKey(passphrase, salt, iterations);
  const encoded = new TextEncoder().encode(plainJsonText);
  const cipherBuf = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv: toStrictArrayBuffer(iv) },
    key,
    toStrictArrayBuffer(encoded)
  );
  const envelope: EncryptedNexusEnvelope = {
    nexusEncryptedVersion: 1,
    cipher: "AES-256-GCM",
    kdf: "PBKDF2-SHA256",
    iterations,
    saltB64: bytesToBase64(salt),
    ivB64: bytesToBase64(iv),
    cipherB64: bytesToBase64(new Uint8Array(cipherBuf)),
    exportedAt: new Date().toISOString(),
  };
  return JSON.stringify(envelope, null, 2);
}

export async function decryptSnapshotBundle(
  encryptedText: string,
  passphrase: string
): Promise<string> {
  const env = JSON.parse(encryptedText) as EncryptedNexusEnvelope;
  if (!env || env.nexusEncryptedVersion !== 1 || !env.cipherB64) {
    throw new Error("Not a valid encrypted NexusDesk archive.");
  }
  const salt = base64ToBytes(env.saltB64);
  const iv = base64ToBytes(env.ivB64);
  const cipherBytes = base64ToBytes(env.cipherB64);
  const key = await deriveAesKey(passphrase, salt, env.iterations || 120_000);
  const plainBuf = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: toStrictArrayBuffer(iv) },
    key,
    toStrictArrayBuffer(cipherBytes)
  );
  return new TextDecoder().decode(plainBuf);
}

// ---------- Direct OS Folder Live-Sync (File System Access API) ----------

export interface FsDirectoryHandleLike {
  name: string;
  getFileHandle: (
    name: string,
    opts?: { create?: boolean }
  ) => Promise<{
    createWritable: () => Promise<{
      write: (data: string | Blob) => Promise<void>;
      close: () => Promise<void>;
    }>;
  }>;
}

export function isFileSystemAccessSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof (window as unknown as { showDirectoryPicker?: unknown }).showDirectoryPicker ===
      "function"
  );
}

export async function pickSyncDirectory(): Promise<{
  ok: boolean;
  handle?: FsDirectoryHandleLike;
  reason?: string;
}> {
  if (!isFileSystemAccessSupported()) {
    return {
      ok: false,
      reason:
        "This browser does not expose Folder Picker — use OPFS Local Disk Sync or Download .zip instead.",
    };
  }
  try {
    const picker = (
      window as unknown as {
        showDirectoryPicker: (opts?: { mode?: string }) => Promise<FsDirectoryHandleLike>;
      }
    ).showDirectoryPicker;
    const handle = await picker({ mode: "readwrite" });
    return { ok: true, handle };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const inIframe = typeof window !== "undefined" && window.self !== window.top;
    if (inIframe && /Cross origin|SecurityError|user activation/i.test(msg)) {
      return {
        ok: false,
        reason:
          "Browser blocked Folder Picker inside embedded preview iframe. Open the app URL directly in its own tab to mount a live OS folder, or use OPFS Local Storage below.",
      };
    }
    return { ok: false, reason: msg || "Folder selection cancelled." };
  }
}

export async function syncWorkspaceToDirectory(
  dirHandle: FsDirectoryHandleLike,
  snapshotJson: string,
  profile: CandidateProfileEntity,
  proofSnippets: ProofSnippetEntity[],
  appliedRecords: AppliedJobRecord[]
): Promise<string[]> {
  const written: string[] = [];

  const writeTextFile = async (filename: string, contents: string) => {
    const fh = await dirHandle.getFileHandle(filename, { create: true });
    const writable = await fh.createWritable();
    await writable.write(contents);
    await writable.close();
    written.push(filename);
  };

  await writeTextFile("nexusdesk-snapshot-latest.json", snapshotJson);
  await writeTextFile(
    "nexusdesk-applied-jobs.json",
    JSON.stringify(appliedRecords, null, 2)
  );

  const md = [
    `# ${profile.fullName}`,
    `**${profile.headline}**`,
    `- Email: ${profile.email} | Phone: ${profile.phone} | Location: ${profile.location}`,
    `- GitHub: ${profile.githubHandle} | LinkedIn: ${profile.linkedinUrl}`,
    "",
    "## Summary",
    profile.aiGeneratedSummary || profile.summary,
    "",
    "## Skills",
    profile.skillsCsv,
    "",
    "## Verified Proof Snippets",
    ...proofSnippets.map(
      (p) => `- **${p.title}** (${p.sourcePlatform || p.tagsCsv}): ${p.metricHighlight} — ${p.summary} ${p.url}`
    ),
    "",
    `Synced locally at ${new Date().toLocaleString()}`,
  ].join("\n");
  await writeTextFile("nexusdesk-candidate-profile.md", md);

  return written;
}

// ---------- Origin Private File System (OPFS) & Storage Quota ----------

export async function saveSnapshotToOpfs(snapshotJson: string): Promise<{
  ok: boolean;
  bytes: number;
  error?: string;
}> {
  try {
    const navStorage = navigator.storage as StorageManager & {
      getDirectory?: () => Promise<FsDirectoryHandleLike>;
    };
    if (!navStorage?.getDirectory) {
      return { ok: false, bytes: 0, error: "OPFS is unavailable in this browser." };
    }
    const root = await navStorage.getDirectory();
    const fh = await root.getFileHandle("nexusdesk-opfs-backup.json", { create: true });
    const writable = await fh.createWritable();
    await writable.write(snapshotJson);
    await writable.close();
    return { ok: true, bytes: new Blob([snapshotJson]).size };
  } catch (err) {
    return {
      ok: false,
      bytes: 0,
      error: err instanceof Error ? err.message : "Failed to write OPFS file.",
    };
  }
}

export async function loadSnapshotFromOpfs(): Promise<string | null> {
  try {
    const navStorage = navigator.storage as StorageManager & {
      getDirectory?: () => Promise<{
        getFileHandle: (name: string) => Promise<{
          getFile: () => Promise<File>;
        }>;
      }>;
    };
    if (!navStorage?.getDirectory) return null;
    const root = await navStorage.getDirectory();
    const fh = await root.getFileHandle("nexusdesk-opfs-backup.json");
    const file = await fh.getFile();
    return await file.text();
  } catch {
    return null;
  }
}

export async function getLocalStorageQuotaEstimate(): Promise<{
  usageMb: number;
  quotaMb: number;
}> {
  try {
    if (!navigator.storage?.estimate) return { usageMb: 0, quotaMb: 0 };
    const est = await navigator.storage.estimate();
    return {
      usageMb: Math.round(((est.usage || 0) / (1024 * 1024)) * 10) / 10,
      quotaMb: Math.round((est.quota || 0) / (1024 * 1024)),
    };
  } catch {
    return { usageMb: 0, quotaMb: 0 };
  }
}

// ---------- Local Interview Calendar (.ics Export) & Notifications ----------

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\r?\n/g, "\\n");
}

function toIcsUtcStamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    date.getUTCFullYear() +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    "T" +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) +
    "Z"
  );
}

export function buildInterviewCalendarIcs(appliedRecords: AppliedJobRecord[]): {
  icsText: string;
  eventCount: number;
} {
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NexusDesk//Interview Prep Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
  ];

  let count = 0;
  appliedRecords.forEach((rec, recIdx) => {
    const rounds = rec.interviewRounds ?? [];
    rounds.forEach((rd, rdIdx) => {
      const parsed = Date.parse(rd.scheduledDate);
      const startDate = Number.isFinite(parsed)
        ? new Date(parsed)
        : new Date(Date.now() + (recIdx + rdIdx + 1) * 86_400_000);
      const endDate = new Date(startDate.getTime() + 60 * 60_000);
      count += 1;
      lines.push(
        "BEGIN:VEVENT",
        `UID:nexus-${rec.id}-${rd.id}@nexusdesk.local`,
        `DTSTAMP:${toIcsUtcStamp(new Date())}`,
        `DTSTART:${toIcsUtcStamp(startDate)}`,
        `DTEND:${toIcsUtcStamp(endDate)}`,
        `SUMMARY:${escapeIcsText(`${rec.company} Interview: ${rd.roundName} (${rd.roundType})`)}`,
        `DESCRIPTION:${escapeIcsText(
          `Role: ${rec.title}\nStatus: ${rd.status}\nPrep Notes: ${rd.prepNotes || "Review flashcards & system design notes."}`
        )}`,
        "BEGIN:VALARM",
        "TRIGGER:-PT30M",
        "ACTION:DISPLAY",
        `DESCRIPTION:${escapeIcsText(`Upcoming interview with ${rec.company}`)}`,
        "END:VALARM",
        "END:VEVENT"
      );
    });
  });

  lines.push("END:VCALENDAR");
  return { icsText: lines.join("\r\n"), eventCount: count };
}

export async function requestAndTriggerBrowserNotification(
  title: string,
  body: string
): Promise<"granted" | "denied" | "unsupported"> {
  if (typeof Notification === "undefined") return "unsupported";
  let perm = Notification.permission;
  if (perm === "default") {
    perm = await Notification.requestPermission();
  }
  if (perm !== "granted") return "denied";
  try {
    new Notification(title, {
      body,
      icon: "/pwa-192x192.png",
    });
  } catch {
    // Fallback if service worker notification required on mobile
  }
  return "granted";
}

// ---------- WebRTC Device-to-Device Direct P2P Sync ----------

export interface WebRtcSenderSession {
  pc: RTCPeerConnection;
  offerCode: string;
  applyAnswerCode: (answerCode: string) => Promise<void>;
  close: () => void;
}

export async function createWebRtcSyncSender(
  payloadJson: string,
  onProgress: (status: string) => void
): Promise<WebRtcSenderSession> {
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  });
  const dc = pc.createDataChannel("nexus-sync", { ordered: true });

  dc.onopen = () => {
    onProgress("Peer connected! Streaming encrypted local workspace...");
    const chunkSize = 14_000;
    const total = Math.ceil(payloadJson.length / chunkSize);
    dc.send(JSON.stringify({ type: "META", totalChunks: total, bytes: payloadJson.length }));
    for (let i = 0; i < total; i++) {
      dc.send(
        JSON.stringify({
          type: "CHUNK",
          index: i,
          data: payloadJson.slice(i * chunkSize, (i + 1) * chunkSize),
        })
      );
    }
    dc.send(JSON.stringify({ type: "END" }));
    onProgress(`Sent ${total} chunk(s) directly over P2P!`);
  };

  dc.onerror = () => onProgress("WebRTC channel closed or interrupted.");

  const offer = await pc.createOffer();
  await pc.setLocalDescription(offer);

  await new Promise<void>((resolve) => {
    if (pc.iceGatheringState === "complete") return resolve();
    const timer = setTimeout(resolve, 2500);
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === "complete") {
        clearTimeout(timer);
        resolve();
      }
    };
  });

  const offerCode = btoa(
    unescape(encodeURIComponent(JSON.stringify(pc.localDescription)))
  );

  return {
    pc,
    offerCode,
    applyAnswerCode: async (answerCode: string) => {
      const desc = JSON.parse(
        decodeURIComponent(escape(atob(answerCode.trim())))
      ) as RTCSessionDescriptionInit;
      await pc.setRemoteDescription(desc);
      onProgress("Answer accepted — establishing direct P2P tunnel...");
    },
    close: () => {
      try {
        dc.close();
        pc.close();
      } catch {
        // Ignore cleanup
      }
    },
  };
}

export async function acceptWebRtcSyncOffer(
  offerCode: string,
  onReceiveComplete: (receivedJson: string) => void,
  onProgress: (status: string) => void
): Promise<{ answerCode: string; close: () => void }> {
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
  });

  let totalChunks = 0;
  const chunks: string[] = [];

  pc.ondatachannel = (ev) => {
    const dc = ev.channel;
    dc.onopen = () => onProgress("Connected to sender device — receiving data...");
    dc.onmessage = (msgEv) => {
      try {
        const msg = JSON.parse(String(msgEv.data)) as {
          type: string;
          totalChunks?: number;
          index?: number;
          data?: string;
        };
        if (msg.type === "META") {
          totalChunks = msg.totalChunks ?? 0;
          chunks.length = totalChunks;
        } else if (msg.type === "CHUNK" && typeof msg.index === "number") {
          chunks[msg.index] = msg.data ?? "";
          onProgress(`Receiving chunk ${msg.index + 1}/${Math.max(1, totalChunks)}...`);
        } else if (msg.type === "END") {
          const fullText = chunks.join("");
          onProgress("Transfer complete! Merging snapshot...");
          onReceiveComplete(fullText);
        }
      } catch {
        // Ignore malformed frame
      }
    };
  };

  const offerDesc = JSON.parse(
    decodeURIComponent(escape(atob(offerCode.trim())))
  ) as RTCSessionDescriptionInit;
  await pc.setRemoteDescription(offerDesc);
  const answer = await pc.createAnswer();
  await pc.setLocalDescription(answer);

  await new Promise<void>((resolve) => {
    if (pc.iceGatheringState === "complete") return resolve();
    const timer = setTimeout(resolve, 2500);
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === "complete") {
        clearTimeout(timer);
        resolve();
      }
    };
  });

  const answerCode = btoa(
    unescape(encodeURIComponent(JSON.stringify(pc.localDescription)))
  );

  return {
    answerCode,
    close: () => {
      try {
        pc.close();
      } catch {
        // Ignore
      }
    },
  };
}
