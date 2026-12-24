import React, { useEffect, useState } from "react";
import { BookOpen, Download, X } from "lucide-react";
import { triggerBlobDownload } from "../../utils/zipExporter";
import { GeminiFilterPill, OrvionCapsuleButton } from "../BrandAndPrimitives";

interface EmbeddedReaderModalProps {
  title: string;
  url: string;
  iframeRef: React.RefObject<HTMLIFrameElement | null>;
  onClose: () => void;
}

export const EmbeddedReaderModal: React.FC<EmbeddedReaderModalProps> = ({
  title,
  url,
  iframeRef,
  onClose,
}) => {
  const [liveText, setLiveText] = useState("");
  const [theme, setTheme] = useState<"Paper" | "Sepia" | "Night">("Night");
  const [fontPx, setFontPx] = useState(14);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (!iframeRef.current || event.source !== iframeRef.current.contentWindow) return;
      const data = event.data as { type?: string; text?: string };
      if (data?.type === "NEXUS_READER_TEXT_RESULT" && data.text) {
        setLiveText(data.text);
      }
    };
    window.addEventListener("message", handler);
    iframeRef.current?.contentWindow?.postMessage({ type: "NEXUS_GET_READER_TEXT" }, "*");
    return () => window.removeEventListener("message", handler);
  }, [iframeRef, url]);

  const bodyText =
    liveText ||
    `Waiting for live page text from:\n${url}\n\n• If the embedded site blocks script access or hasn't finished loading yet, reload it and reopen Reader Mode inside the MecoTab Chrome extension.`;

  const exportMd = () => {
    const md = `# ${title}\n\nSource: ${url}\n\n${bodyText}`;
    triggerBlobDownload(
      new Blob([md], { type: "text/markdown" }),
      `${title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "reader"}.md`
    );
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-5">
      <div
        className={`w-full max-w-3xl max-h-[88vh] rounded-[24px] border border-[#2B313A] shadow-2xl flex flex-col overflow-hidden ${
          theme === "Paper"
            ? "bg-white text-[#111315]"
            : theme === "Sepia"
              ? "bg-[#FBF3E4] text-[#3B2F1E]"
              : "bg-[#121417] text-[#E6E9EC]"
        }`}
      >
        <div className="px-4 py-3 border-b border-black/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#C6F432] shrink-0" />
            <span className="text-[14px] font-semibold truncate">{title} — Reader Mode</span>
          </div>
          <div className="flex items-center gap-1.5">
            {(["Paper", "Sepia", "Night"] as const).map((t) => (
              <GeminiFilterPill
                key={t}
                label={t}
                selected={theme === t}
                onClick={() => setTheme(t)}
              />
            ))}
            <GeminiFilterPill
              label="A-"
              selected={false}
              onClick={() => setFontPx((p) => Math.max(12, p - 2))}
            />
            <GeminiFilterPill
              label="A+"
              selected={false}
              onClick={() => setFontPx((p) => Math.min(24, p + 2))}
            />
            <OrvionCapsuleButton
              label=".MD"
              leadingIcon={<Download className="w-3 h-3" />}
              limeFill
              onClick={exportMd}
            />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Reader Mode"
              className="w-8 h-8 rounded-full border border-current/20 flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
        <div className="p-5 overflow-y-auto flex-1">
          <pre
            style={{ fontSize: `${fontPx}px` }}
            className="font-sans whitespace-pre-wrap leading-relaxed"
          >
            {bodyText}
          </pre>
        </div>
      </div>
    </div>
  );
};
