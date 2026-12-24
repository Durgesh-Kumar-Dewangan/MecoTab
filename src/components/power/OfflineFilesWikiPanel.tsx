import React, { useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Download,
  FilePlus2,
  Image as ImageIcon,
  Link2,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { PowerSuiteState } from "../../utils/usePowerSuiteStore";
import {
  compressPdfStructure,
  extractPdfPages,
  mergePdfFiles,
  splitPdfToSinglePages,
} from "../../utils/pdfToolkit";
import { triggerBlobDownload } from "../../utils/zipExporter";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

interface Props {
  state: PowerSuiteState;
  setState: React.Dispatch<React.SetStateAction<PowerSuiteState>>;
}

function formatKb(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(2)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function extractWikiLinks(content: string): string[] {
  const matches = content.match(/\[\[([^\]]+)\]\]/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(2, -2).trim()).filter(Boolean)));
}

export const OfflineFilesWikiPanel: React.FC<Props> = ({ state, setState }) => {
  const { notifyStatus } = useNexus();
  const [tab, setTab] = useState<"PDF" | "IMAGE" | "WIKI">("PDF");

  // #6 PDF Utility Toolkit
  const pdfMergeRef = useRef<HTMLInputElement>(null);
  const pdfSingleRef = useRef<HTMLInputElement>(null);
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);
  const [singlePdf, setSinglePdf] = useState<File | null>(null);
  const [pageRange, setPageRange] = useState("1-2");
  const [pdfStatus, setPdfStatus] = useState("");
  const [busyPdf, setBusyPdf] = useState(false);

  // #7 Image Compressor / Resizer / Background-Clean
  const imgRef = useRef<HTMLInputElement>(null);
  const [srcImgUrl, setSrcImgUrl] = useState<string>("");
  const [srcImgSize, setSrcImgSize] = useState<number>(0);
  const [srcImgName, setSrcImgName] = useState<string>("image");
  const [maxWidth, setMaxWidth] = useState(1000);
  const [targetKb, setTargetKb] = useState(180);
  const [outFormat, setOutFormat] = useState<"image/jpeg" | "image/webp" | "image/png">("image/jpeg");
  const [cleanWhiteBg, setCleanWhiteBg] = useState(false);
  const [whiteThreshold, setWhiteThreshold] = useState(228);
  const [outImgUrl, setOutImgUrl] = useState<string>("");
  const [outImgSize, setOutImgSize] = useState<number>(0);

  // #8 Knowledge Wiki with [[Backlinks]]
  const [activeWikiId, setActiveWikiId] = useState<string>(state.wikiPages[0]?.id || "");
  const [newWikiTitle, setNewWikiTitle] = useState("");
  const activePage =
    state.wikiPages.find((p) => p.id === activeWikiId) || state.wikiPages[0] || null;

  const backlinks = useMemo(() => {
    if (!activePage) return [];
    const needle = activePage.title.toLowerCase();
    return state.wikiPages.filter(
      (p) =>
        p.id !== activePage.id &&
        extractWikiLinks(p.content).some((l) => l.toLowerCase() === needle)
    );
  }, [activePage, state.wikiPages]);

  const outgoingLinks = useMemo(
    () => (activePage ? extractWikiLinks(activePage.content) : []),
    [activePage]
  );

  const openOrCreateWikiByTitle = (title: string) => {
    const clean = title.trim();
    if (!clean) return;
    const existing = state.wikiPages.find(
      (p) => p.title.toLowerCase() === clean.toLowerCase()
    );
    if (existing) {
      setActiveWikiId(existing.id);
      return;
    }
    const created = {
      id: `wiki_${Date.now().toString(36)}`,
      title: clean,
      tagsCsv: "note",
      content: `# ${clean}\n\nLinked from [[${activePage?.title || "Home Index"}]].`,
      updatedAt: Date.now(),
    };
    setState((prev) => ({ ...prev, wikiPages: [...prev.wikiPages, created] }));
    setActiveWikiId(created.id);
    notifyStatus(`Created linked wiki page "${clean}"`);
  };

  const processImage = async () => {
    if (!srcImgUrl) return;
    const img = new Image();
    img.src = srcImgUrl;
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Image load failed"));
    });

    const scale = img.width > maxWidth ? maxWidth / img.width : 1;
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    if (outFormat === "image/jpeg") {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, w, h);
    }
    ctx.drawImage(img, 0, 0, w, h);

    if (cleanWhiteBg) {
      const data = ctx.getImageData(0, 0, w, h);
      const px = data.data;
      for (let i = 0; i < px.length; i += 4) {
        const lum = 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        if (lum >= whiteThreshold) {
          if (outFormat === "image/png" || outFormat === "image/webp") {
            px[i + 3] = 0; // transparent cutout
          } else {
            px[i] = 255;
            px[i + 1] = 255;
            px[i + 2] = 255;
          }
        }
      }
      ctx.putImageData(data, 0, 0);
    }

    const toBlob = (q: number) =>
      new Promise<Blob | null>((res) => canvas.toBlob(res, outFormat, q));

    let quality = 0.92;
    let blob = await toBlob(quality);
    if (outFormat !== "image/png" && targetKb > 0) {
      while (blob && blob.size > targetKb * 1024 && quality > 0.2) {
        quality -= 0.08;
        blob = await toBlob(quality);
      }
    }

    if (blob) {
      if (outImgUrl) URL.revokeObjectURL(outImgUrl);
      const url = URL.createObjectURL(blob);
      setOutImgUrl(url);
      setOutImgSize(blob.size);
      notifyStatus(`Processed image: ${formatKb(blob.size)}`);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <GeminiFilterPill
          label="PDF Toolkit"
          leadingIcon={<FilePlus2 className="w-3 h-3" />}
          selected={tab === "PDF"}
          onClick={() => setTab("PDF")}
        />
        <GeminiFilterPill
          label="Image Compressor"
          leadingIcon={<ImageIcon className="w-3 h-3" />}
          selected={tab === "IMAGE"}
          onClick={() => setTab("IMAGE")}
        />
        <GeminiFilterPill
          label={`Knowledge Wiki (${state.wikiPages.length})`}
          leadingIcon={<BookOpen className="w-3 h-3" />}
          selected={tab === "WIKI"}
          onClick={() => setTab("WIKI")}
        />
      </div>

      {/* #6 CLIENT-SIDE PDF UTILITY TOOLKIT */}
      {tab === "PDF" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <GeminiCard className="space-y-3">
            <GeminiSectionHeader
              title="Merge Multiple PDFs"
              subtitle="Combine resumes, transcripts & cover letters 100% offline"
            />
            <input
              ref={pdfMergeRef}
              type="file"
              accept="application/pdf"
              multiple
              className="hidden"
              onChange={(e) => {
                setMergeFiles(Array.from(e.target.files || []));
                e.currentTarget.value = "";
              }}
            />
            <div className="flex flex-wrap gap-2">
              <OrvionCapsuleButton
                label="Select PDFs"
                filledDark
                leadingIcon={<Upload className="w-3.5 h-3.5" />}
                onClick={() => pdfMergeRef.current?.click()}
              />
              <OrvionCapsuleButton
                label={busyPdf ? "Working..." : `Merge & Download (${mergeFiles.length})`}
                limeFill
                disabled={mergeFiles.length < 2 || busyPdf}
                onClick={async () => {
                  setBusyPdf(true);
                  try {
                    const bytes = await mergePdfFiles(mergeFiles);
                    triggerBlobDownload(
                      new Blob([bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer], { type: "application/pdf" }),
                      `merged_${Date.now()}.pdf`
                    );
                    setPdfStatus(`Merged ${mergeFiles.length} PDFs (${formatKb(bytes.byteLength)})`);
                    notifyStatus("Merged PDF downloaded!");
                  } catch (err) {
                    setPdfStatus((err as Error).message);
                  } finally {
                    setBusyPdf(false);
                  }
                }}
              />
            </div>
            {mergeFiles.length > 0 && (
              <div className="space-y-1 text-[11px]">
                {mergeFiles.map((f, idx) => (
                  <p key={`${f.name}_${idx}`} className="truncate text-[#757B82]">
                    {idx + 1}. {f.name} ({formatKb(f.size)})
                  </p>
                ))}
              </div>
            )}
          </GeminiCard>

          <GeminiCard className="space-y-3">
            <GeminiSectionHeader
              title="Extract, Split & Compress PDF"
              subtitle="Process sensitive IDs or resumes locally with pdf-lib"
            />
            <input
              ref={pdfSingleRef}
              type="file"
              accept="application/pdf"
              className="hidden"
              onChange={(e) => {
                setSinglePdf(e.target.files?.[0] || null);
                e.currentTarget.value = "";
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <OrvionCapsuleButton
                label="Choose PDF"
                filledDark
                leadingIcon={<Upload className="w-3.5 h-3.5" />}
                onClick={() => pdfSingleRef.current?.click()}
              />
              {singlePdf && (
                <GeminiPill text={`${singlePdf.name} (${formatKb(singlePdf.size)})`} tone="lime" />
              )}
            </div>
            <label className="block space-y-1 text-[11px] text-[#757B82]">
              <span>Page Range for Extract (e.g. 1, 3-5)</span>
              <input
                type="text"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px] font-mono text-[#111315] dark:text-[#F3F5F7]"
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <OrvionCapsuleButton
                label="Extract Pages"
                limeFill
                disabled={!singlePdf || busyPdf}
                onClick={async () => {
                  if (!singlePdf) return;
                  setBusyPdf(true);
                  try {
                    const res = await extractPdfPages(singlePdf, pageRange);
                    triggerBlobDownload(
                      new Blob([res.bytes.buffer.slice(res.bytes.byteOffset, res.bytes.byteOffset + res.bytes.byteLength) as ArrayBuffer], { type: "application/pdf" }),
                      `extracted_${singlePdf.name}`
                    );
                    setPdfStatus(`Extracted ${res.pageCount} page(s) (${formatKb(res.bytes.byteLength)})`);
                  } catch (err) {
                    setPdfStatus((err as Error).message);
                  } finally {
                    setBusyPdf(false);
                  }
                }}
              />
              <OrvionCapsuleButton
                label="Split All Pages"
                disabled={!singlePdf || busyPdf}
                onClick={async () => {
                  if (!singlePdf) return;
                  setBusyPdf(true);
                  try {
                    const pages = await splitPdfToSinglePages(singlePdf);
                    pages.forEach((p, idx) => {
                      setTimeout(() => {
                        triggerBlobDownload(
                          new Blob([p.bytes.buffer.slice(p.bytes.byteOffset, p.bytes.byteOffset + p.bytes.byteLength) as ArrayBuffer], { type: "application/pdf" }),
                          p.name
                        );
                      }, idx * 180);
                    });
                    setPdfStatus(`Split into ${pages.length} single-page PDFs.`);
                  } catch (err) {
                    setPdfStatus((err as Error).message);
                  } finally {
                    setBusyPdf(false);
                  }
                }}
              />
              <OrvionCapsuleButton
                label="Compress Structure"
                disabled={!singlePdf || busyPdf}
                onClick={async () => {
                  if (!singlePdf) return;
                  setBusyPdf(true);
                  try {
                    const res = await compressPdfStructure(singlePdf);
                    triggerBlobDownload(
                      new Blob([res.bytes.buffer.slice(res.bytes.byteOffset, res.bytes.byteOffset + res.bytes.byteLength) as ArrayBuffer], { type: "application/pdf" }),
                      `compressed_${singlePdf.name}`
                    );
                    setPdfStatus(
                      `Optimized: ${formatKb(res.originalSize)} → ${formatKb(res.newSize)}`
                    );
                  } catch (err) {
                    setPdfStatus((err as Error).message);
                  } finally {
                    setBusyPdf(false);
                  }
                }}
              />
            </div>
            {pdfStatus && <p className="text-[11px] font-semibold text-[#10B981]">{pdfStatus}</p>}
          </GeminiCard>
        </div>
      )}

      {/* #7 IMAGE COMPRESSOR, RESIZER & BACKGROUND CLEAN */}
      {tab === "IMAGE" && (
        <GeminiCard className="space-y-4">
          <GeminiSectionHeader
            title="Image Compressor, Resizer & Background Cleaner"
            subtitle="Hit strict portal KB limits or knock out white backgrounds on IDs & signatures completely offline"
          />
          <input
            ref={imgRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (!f) return;
              if (srcImgUrl) URL.revokeObjectURL(srcImgUrl);
              setSrcImgUrl(URL.createObjectURL(f));
              setSrcImgSize(f.size);
              setSrcImgName(f.name.replace(/\.[^.]+$/, ""));
              setOutImgUrl("");
              e.currentTarget.value = "";
            }}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-[11px]">
            <label className="space-y-1">
              <span className="text-[#757B82]">Max Width (px)</span>
              <input type="number" value={maxWidth} onChange={(e) => setMaxWidth(Number(e.target.value) || 800)} className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5" />
            </label>
            <label className="space-y-1">
              <span className="text-[#757B82]">Target Max Size (KB)</span>
              <input type="number" value={targetKb} onChange={(e) => setTargetKb(Number(e.target.value) || 150)} className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5" />
            </label>
            <label className="space-y-1">
              <span className="text-[#757B82]">Output Format</span>
              <select value={outFormat} onChange={(e) => setOutFormat(e.target.value as typeof outFormat)} className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5">
                <option value="image/jpeg">JPEG</option>
                <option value="image/webp">WebP</option>
                <option value="image/png">PNG (Transparent BG)</option>
              </select>
            </label>
            <label className="flex flex-col justify-center gap-1 rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 cursor-pointer">
              <div className="flex items-center gap-2">
                <input type="checkbox" checked={cleanWhiteBg} onChange={(e) => setCleanWhiteBg(e.target.checked)} className="accent-[#C6F432]" />
                <span className="font-semibold">Clean White BG</span>
              </div>
              {cleanWhiteBg && (
                <input type="range" min={170} max={250} value={whiteThreshold} onChange={(e) => setWhiteThreshold(Number(e.target.value))} className="accent-[#C6F432]" />
              )}
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <OrvionCapsuleButton
              label="Upload Image"
              filledDark
              leadingIcon={<Upload className="w-3.5 h-3.5" />}
              onClick={() => imgRef.current?.click()}
            />
            <OrvionCapsuleButton
              label="Process Image"
              limeFill
              disabled={!srcImgUrl}
              onClick={() => void processImage()}
            />
            {outImgUrl && (
              <a
                href={outImgUrl}
                download={`${srcImgName}_nexus.${outFormat.split("/")[1]}`}
                className="inline-flex items-center gap-1.5 min-h-[38px] px-4 rounded-full bg-[#111315] text-[#C6F432] text-[12px] font-bold"
              >
                <Download className="w-3.5 h-3.5" />
                Download ({formatKb(outImgSize)})
              </a>
            )}
          </div>

          {(srcImgUrl || outImgUrl) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {srcImgUrl && (
                <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 text-center space-y-2">
                  <GeminiPill text={`Original: ${formatKb(srcImgSize)}`} tone="neutral" />
                  <img src={srcImgUrl} alt="Original" className="max-h-52 mx-auto rounded-lg object-contain" />
                </div>
              )}
              {outImgUrl && (
                <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 text-center space-y-2">
                  <GeminiPill text={`Output: ${formatKb(outImgSize)}`} tone="lime" />
                  <img src={outImgUrl} alt="Processed" className="max-h-52 mx-auto rounded-lg object-contain" />
                </div>
              )}
            </div>
          )}
        </GeminiCard>
      )}

      {/* #8 MARKDOWN KNOWLEDGE WIKI WITH [[BACKLINKS]] */}
      {tab === "WIKI" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <GeminiCard className="lg:col-span-4 space-y-3">
            <h3 className="text-[14px] font-bold">Wiki Pages</h3>
            <div className="flex gap-1.5">
              <input
                type="text"
                value={newWikiTitle}
                onChange={(e) => setNewWikiTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newWikiTitle.trim()) {
                    openOrCreateWikiByTitle(newWikiTitle);
                    setNewWikiTitle("");
                  }
                }}
                placeholder="New page title..."
                className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
              />
              <button
                type="button"
                onClick={() => {
                  openOrCreateWikiByTitle(newWikiTitle);
                  setNewWikiTitle("");
                }}
                className="w-9 h-9 rounded-xl bg-[#C6F432] text-[#111315] flex items-center justify-center cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-[300px] overflow-y-auto">
              {state.wikiPages.map((p) => (
                <div
                  key={p.id}
                  onClick={() => setActiveWikiId(p.id)}
                  className={`rounded-xl px-3 py-2 flex items-center justify-between gap-2 cursor-pointer text-[12px] ${
                    activePage?.id === p.id
                      ? "bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315] font-bold"
                      : "bg-[#F6F7F7] dark:bg-[#1D2126]"
                  }`}
                >
                  <span className="truncate">{p.title}</span>
                  {state.wikiPages.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setState((prev) => ({
                          ...prev,
                          wikiPages: prev.wikiPages.filter((x) => x.id !== p.id),
                        }));
                      }}
                      className="opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </GeminiCard>

          <GeminiCard className="lg:col-span-8 space-y-3">
            {activePage && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    value={activePage.title}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        wikiPages: prev.wikiPages.map((p) =>
                          p.id === activePage.id
                            ? { ...p, title: e.target.value, updatedAt: Date.now() }
                            : p
                        ),
                      }))
                    }
                    className="text-[18px] font-bold bg-transparent outline-none flex-1 min-w-0"
                  />
                  <GeminiPill text="Supports [[Page Links]]" tone="lime" />
                </div>

                <textarea
                  rows={8}
                  value={activePage.content}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      wikiPages: prev.wikiPages.map((p) =>
                        p.id === activePage.id
                          ? { ...p, content: e.target.value, updatedAt: Date.now() }
                          : p
                      ),
                    }))
                  }
                  className="w-full rounded-2xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-3 text-[12px] font-mono"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                  <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 space-y-1.5">
                    <p className="font-bold flex items-center gap-1.5 text-[#757B82]">
                      <Link2 className="w-3.5 h-3.5" /> Outgoing Links ({outgoingLinks.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {outgoingLinks.length === 0 ? (
                        <span className="text-[#757B82]">Wrap a title in [[brackets]] to link.</span>
                      ) : (
                        outgoingLinks.map((lnk) => (
                          <button
                            key={lnk}
                            type="button"
                            onClick={() => openOrCreateWikiByTitle(lnk)}
                            className="px-2.5 py-0.5 rounded-full bg-[#C6F432] text-[#111315] font-semibold cursor-pointer"
                          >
                            [[{lnk}]]
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                  <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 space-y-1.5">
                    <p className="font-bold flex items-center gap-1.5 text-[#757B82]">
                      <Link2 className="w-3.5 h-3.5" /> Backlinks ({backlinks.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {backlinks.length === 0 ? (
                        <span className="text-[#757B82]">No pages link here yet.</span>
                      ) : (
                        backlinks.map((bl) => (
                          <button
                            key={bl.id}
                            type="button"
                            onClick={() => setActiveWikiId(bl.id)}
                            className="px-2.5 py-0.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] font-semibold cursor-pointer"
                          >
                            ← {bl.title}
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </GeminiCard>
        </div>
      )}
    </div>
  );
};
