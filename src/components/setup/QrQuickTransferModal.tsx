import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Camera, Check, Copy, Download, QrCode, X } from "lucide-react";
import { useNexus } from "../../context/NexusContext";
import { GeminiFilterPill, OrvionCapsuleButton } from "../BrandAndPrimitives";
import { QrScannerPanel } from "./QrScannerPanel";

type QrMode = "VCARD" | "WORKSPACE" | "PORTFOLIO" | "LINKEDIN" | "CUSTOM";
type QrViewTab = "GENERATE" | "SCAN";

export const QrQuickTransferModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initialCustomText?: string;
  initialMode?: QrMode;
  initialTab?: QrViewTab;
  onScannedText?: (text: string) => void;
}> = ({
  open,
  onClose,
  initialCustomText = "",
  initialMode = "VCARD",
  initialTab = "GENERATE",
  onScannedText,
}) => {
  const { profile, notifyStatus } = useNexus();
  const [viewTab, setViewTab] = useState<QrViewTab>(initialTab);
  const [mode, setMode] = useState<QrMode>(initialMode);
  const [customText, setCustomText] = useState(initialCustomText);
  const [qrDataUrl, setQrDataUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setViewTab(initialTab);
      setMode(initialMode);
      if (initialCustomText) setCustomText(initialCustomText);
    }
  }, [initialCustomText, initialMode, initialTab, open]);

  const payload = (() => {
    if (mode === "VCARD") {
      return [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `FN:${profile.fullName}`,
        `TITLE:${profile.headline}`,
        `TEL:${profile.phone}`,
        `EMAIL:${profile.email}`,
        profile.portfolioUrl ? `URL:${profile.portfolioUrl}` : "",
        `ADR:;;${profile.location};;;;`,
        "END:VCARD",
      ]
        .filter(Boolean)
        .join("\n");
    }
    if (mode === "WORKSPACE") {
      return typeof window !== "undefined" ? window.location.origin : "http://localhost:3000";
    }
    if (mode === "PORTFOLIO") {
      return (
        profile.portfolioUrl ||
        (profile.githubHandle
          ? `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
          : "https://github.com")
      );
    }
    if (mode === "LINKEDIN") {
      return profile.linkedinUrl || "https://linkedin.com";
    }
    return customText.trim() || "NexusDesk QR Transfer";
  })();

  useEffect(() => {
    if (!open || viewTab !== "GENERATE") return;
    let active = true;
    const cappedPayload = payload.length > 2200 ? payload.slice(0, 2200) : payload;
    QRCode.toDataURL(cappedPayload, {
      width: 280,
      margin: 2,
      color: { dark: "#111315", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [open, payload, viewTab]);

  if (!open) return null;

  const isTruncated = payload.length > 2200;

  return (
    <div className="fixed inset-0 z-[60] bg-black/60 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="w-full max-w-md rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-4 sm:p-5 shadow-2xl space-y-3.5 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-[#C6F432]" />
            <h3 className="text-[16px] font-semibold">QR Quick-Transfer</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR transfer"
            className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Generate vs Live Camera Scan Switcher */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => setViewTab("GENERATE")}
            className={`h-9 rounded-full text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              viewTab === "GENERATE"
                ? "bg-[#C6F432] text-[#111315]"
                : "bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] text-[#757B82]"
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            Generate QR
          </button>
          <button
            type="button"
            onClick={() => setViewTab("SCAN")}
            className={`h-9 rounded-full text-[12px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              viewTab === "SCAN"
                ? "bg-[#C6F432] text-[#111315]"
                : "bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] text-[#757B82]"
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            Scan Camera
          </button>
        </div>

        {viewTab === "SCAN" ? (
          <QrScannerPanel
            onNotify={notifyStatus}
            onResult={(text) => {
              if (onScannedText) {
                onScannedText(text);
                onClose();
              } else {
                setCustomText(text);
                setMode("CUSTOM");
              }
            }}
          />
        ) : (
          <>
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: "VCARD", label: "Contact vCard" },
                  { id: "WORKSPACE", label: "Open App" },
                  { id: "PORTFOLIO", label: "Portfolio / GitHub" },
                  { id: "LINKEDIN", label: "LinkedIn" },
                  { id: "CUSTOM", label: "Sync / Custom" },
                ] as Array<{ id: QrMode; label: string }>
              ).map((m) => (
                <GeminiFilterPill
                  key={m.id}
                  label={m.label}
                  selected={mode === m.id}
                  onClick={() => setMode(m.id)}
                />
              ))}
            </div>

            {mode === "CUSTOM" && (
              <textarea
                rows={2}
                value={customText}
                onChange={(e) => setCustomText(e.target.value)}
                placeholder="Paste URL, credential, or compact pairing code..."
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[11px] font-mono"
              />
            )}

            <div className="rounded-2xl bg-white border border-[#E0E3E6] p-4 flex flex-col items-center justify-center">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Scannable QR Code"
                  className="w-56 h-56 object-contain"
                />
              ) : (
                <p className="text-[12px] text-[#757B82] py-16">Generating QR...</p>
              )}
              {isTruncated && (
                <p className="text-[10px] text-amber-600 mt-1 text-center">
                  Payload exceeds single QR capacity (2.2 KB) — use Copy Text for full WebRTC SDP codes.
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2 justify-center">
              <OrvionCapsuleButton
                label={copied ? "Copied!" : "Copy Payload"}
                leadingIcon={
                  copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />
                }
                onClick={() => {
                  void navigator.clipboard.writeText(payload);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1600);
                  notifyStatus("Copied QR payload text");
                }}
              />
              {qrDataUrl && (
                <a
                  href={qrDataUrl}
                  download={`nexusdesk_qr_${mode.toLowerCase()}.png`}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-full bg-[#C6F432] text-[#111315] text-[12px] font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save QR PNG
                </a>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
