import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Columns2,
  FileText,
  Maximize2,
  Minimize2,
  PanelLeft,
  PenTool,
  Rows3,
  StickyNote,
  Sun,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { PaperStyle, PdfDocumentEntity } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  buildLightingCssFilter,
  renderPdfDocumentPageToCanvas,
} from "../../utils/pdfEngine";
import {
  InkToolsAndStripsToolbar,
  InteractiveInkCanvas,
  LightingHudModal,
  RoiMarqueeOverlay,
  TopDockedNoteSheet,
} from "./PdfInkAndLighting";

type ReaderLayoutMode = "SINGLE" | "SPREAD" | "SCROLL";

function computeSpreadPages(
  currentPage: number,
  pageCount: number,
  facingEnabled: boolean,
  coverOffset: boolean
): number[] {
  if (!facingEnabled || pageCount <= 1) return [currentPage];
  if (coverOffset) {
    if (currentPage === 0) return [0];
    const left = currentPage % 2 === 1 ? currentPage : currentPage - 1;
    const right = left + 1 < pageCount ? left + 1 : null;
    return right !== null ? [left, right] : [left];
  } else {
    const left = currentPage % 2 === 0 ? currentPage : currentPage - 1;
    const right = left + 1 < pageCount ? left + 1 : null;
    return right !== null ? [left, right] : [left];
  }
}

export const PdfReaderScreen: React.FC<{ doc: PdfDocumentEntity }> = ({ doc }) => {
  const {
    pdfReader,
    scratchpads,
    activeStrokes,
    closePdfReader,
    setPdfPage,
    toggleFacingPages,
    toggleCoverOffset,
    toggleFullscreenReadOnly,
    togglePageCurlEffect,
    updatePdfZoom,
    updatePdfLighting,
    toggleScratchpadTab,
    toggleTopSheet,
    updateTopSheetNotes,
    addInkStroke,
    eraseStrokeNear,
    erasePixelNear,
    translateAllStrokes,
  } = useNexus();

  const [showLightingHud, setShowLightingHud] = useState(false);
  const [showThumbnails, setShowThumbnails] = useState(false);
  const [showAnnotateBar, setShowAnnotateBar] = useState(true);
  const [scrollMode, setScrollMode] = useState(false);
  const [renderedPages, setRenderedPages] = useState<Record<number, string>>({});
  const [thumbPages, setThumbPages] = useState<Record<number, string>>({});
  const [pageJumpDraft, setPageJumpDraft] = useState(String(pdfReader.currentPage + 1));
  const scrollPageRefs = useRef<Record<number, HTMLDivElement | null>>({});

  useEffect(() => {
    setPageJumpDraft(String(pdfReader.currentPage + 1));
  }, [pdfReader.currentPage]);

  const layoutMode: ReaderLayoutMode = scrollMode
    ? "SCROLL"
    : pdfReader.facingPagesEnabled
    ? "SPREAD"
    : "SINGLE";

  const setLayoutMode = (mode: ReaderLayoutMode) => {
    if (mode === "SCROLL") {
      setScrollMode(true);
      if (pdfReader.scratchpadTabOpen) toggleScratchpadTab(false);
    } else if (mode === "SPREAD") {
      setScrollMode(false);
      if (!pdfReader.facingPagesEnabled) toggleFacingPages();
      if (pdfReader.scratchpadTabOpen) toggleScratchpadTab(false);
    } else {
      setScrollMode(false);
      if (pdfReader.facingPagesEnabled) toggleFacingPages();
    }
  };

  const documentPads = useMemo(
    () => scratchpads.filter((p) => p.pdfId === doc.id),
    [doc.id, scratchpads]
  );

  const currentPad = useMemo(
    () =>
      documentPads.find(
        (p) =>
          p.pageIndex === pdfReader.currentPage &&
          p.isDetachedClone === pdfReader.scratchpadTabOpen
      ),
    [documentPads, pdfReader.currentPage, pdfReader.scratchpadTabOpen]
  );

  const allPageIndices = useMemo(
    () => Array.from({ length: doc.pageCount }, (_, i) => i),
    [doc.pageCount]
  );

  const spreadPages = useMemo(
    () =>
      computeSpreadPages(
        pdfReader.currentPage,
        doc.pageCount,
        pdfReader.facingPagesEnabled && !pdfReader.scratchpadTabOpen && !scrollMode,
        pdfReader.coverOffsetEnabled
      ),
    [
      doc.pageCount,
      pdfReader.coverOffsetEnabled,
      pdfReader.currentPage,
      pdfReader.facingPagesEnabled,
      pdfReader.scratchpadTabOpen,
      scrollMode,
    ]
  );

  // Render pages needed for current layout (Spread/Single OR continuous Scroll)
  useEffect(() => {
    let active = true;
    const targets = scrollMode ? allPageIndices.slice(0, 40) : spreadPages;
    targets.forEach((pIdx) => {
      if (renderedPages[pIdx]) return;
      void renderPdfDocumentPageToCanvas(doc, pIdx, scrollMode ? 880 : 1020).then((canvas) => {
        if (!active) return;
        const url = canvas.toDataURL("image/png");
        setRenderedPages((prev) => (prev[pIdx] ? prev : { ...prev, [pIdx]: url }));
      });
    });
    return () => {
      active = false;
    };
  }, [allPageIndices, doc, renderedPages, scrollMode, spreadPages]);

  // Render compact thumbnails when thumbnail rail is open
  useEffect(() => {
    if (!showThumbnails) return;
    let active = true;
    allPageIndices.slice(0, 50).forEach((pIdx) => {
      if (thumbPages[pIdx]) return;
      void renderPdfDocumentPageToCanvas(doc, pIdx, 180).then((canvas) => {
        if (!active) return;
        const url = canvas.toDataURL("image/png");
        setThumbPages((prev) => (prev[pIdx] ? prev : { ...prev, [pIdx]: url }));
      });
    });
    return () => {
      active = false;
    };
  }, [allPageIndices, doc, showThumbnails, thumbPages]);

  const jumpToPage = (targetIdx: number) => {
    const clamped = Math.max(0, Math.min(doc.pageCount - 1, targetIdx));
    setPdfPage(clamped);
    if (scrollMode) {
      scrollPageRefs.current[clamped]?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Keyboard navigation + Escape from fullscreen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === "Escape" && pdfReader.fullscreenReadOnly) {
        toggleFullscreenReadOnly();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        jumpToPage(pdfReader.currentPage - (layoutMode === "SPREAD" ? 2 : 1));
      } else if (e.key === "ArrowRight" || e.key === "PageDown") {
        jumpToPage(pdfReader.currentPage + (layoutMode === "SPREAD" ? 2 : 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc.pageCount, layoutMode, pdfReader.currentPage, pdfReader.fullscreenReadOnly]);

  const lightingFilter = buildLightingCssFilter(pdfReader.lighting);
  const cropPct = Math.round(pdfReader.lighting.smartCropMargin * 100);
  const stepSize = layoutMode === "SPREAD" ? 2 : 1;

  return (
    <div
      className={
        pdfReader.fullscreenReadOnly
          ? "fixed inset-0 z-50 bg-[#0D1014] p-3 flex flex-col gap-3 overflow-hidden"
          : "space-y-3"
      }
    >
      {/* Unified Clean Reader Header */}
      {!pdfReader.fullscreenReadOnly && (
        <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Left: Back + Title */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={closePdfReader}
              className="h-8 px-2.5 rounded-lg bg-[#F2F4F7] dark:bg-[#1E242C] hover:bg-[#E6E9EE] dark:hover:bg-[#272F39] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Library</span>
            </button>
            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-[#111315] dark:text-[#F3F5F7] truncate max-w-[200px] sm:max-w-[280px]">
                {doc.title}
              </p>
              <p className="text-[10.5px] text-[#757B82] dark:text-[#8A929D] tabular-nums">
                Page {pdfReader.currentPage + 1} of {doc.pageCount} • {Math.round(pdfReader.zoomLevel * 100)}%
              </p>
            </div>
          </div>

          {/* Center: Clean Layout Mode Switcher (Single / Spread / Scroll) */}
          <div className="inline-flex items-center p-0.5 rounded-xl bg-[#F0F2F5] dark:bg-[#1B2028] border border-[#E3E6EA] dark:border-[#262D37]">
            {(
              [
                { id: "SINGLE", label: "Single", icon: <FileText className="w-3 h-3" /> },
                { id: "SPREAD", label: "Spread", icon: <Columns2 className="w-3 h-3" /> },
                { id: "SCROLL", label: "Scroll", icon: <Rows3 className="w-3 h-3" /> },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setLayoutMode(m.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer ${
                  layoutMode === m.id
                    ? "bg-white dark:bg-[#2A323D] text-[#111315] dark:text-white shadow-xs"
                    : "text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-white"
                }`}
              >
                {m.icon}
                <span>{m.label}</span>
              </button>
            ))}
          </div>

          {/* Right: Compact Utility Icon Controls */}
          <div className="flex items-center gap-1 flex-wrap">
            <div className="inline-flex items-center rounded-lg border border-[#E3E6EA] dark:border-[#262D37] bg-[#F7F8FA] dark:bg-[#1A1F26] overflow-hidden">
              <button
                type="button"
                title="Zoom out"
                onClick={() => updatePdfZoom(pdfReader.zoomLevel - 0.15)}
                className="w-7 h-7 flex items-center justify-center hover:bg-[#ECEEF1] dark:hover:bg-[#252C36] cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-1.5 text-[10.5px] font-mono tabular-nums text-[#555D66] dark:text-[#A8B0BA]">
                {Math.round(pdfReader.zoomLevel * 100)}%
              </span>
              <button
                type="button"
                title="Zoom in"
                onClick={() => updatePdfZoom(pdfReader.zoomLevel + 0.15)}
                className="w-7 h-7 flex items-center justify-center hover:bg-[#ECEEF1] dark:hover:bg-[#252C36] cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              type="button"
              title="Toggle Page Thumbnails"
              onClick={() => setShowThumbnails((v) => !v)}
              className={`h-8 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                showThumbnails
                  ? "bg-[#C6F432] text-[#111315] border-transparent"
                  : "border-[#E3E6EA] dark:border-[#262D37] text-[#5E656D] dark:text-[#9CA4AE] hover:text-[#111315] dark:hover:text-white"
              }`}
            >
              <PanelLeft className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">Pages</span>
            </button>

            <button
              type="button"
              title="Toggle Annotate Toolbar"
              onClick={() => setShowAnnotateBar((v) => !v)}
              className={`h-8 px-2 rounded-lg border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors ${
                showAnnotateBar
                  ? "bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315] border-transparent"
                  : "border-[#E3E6EA] dark:border-[#262D37] text-[#5E656D] dark:text-[#9CA4AE] hover:text-[#111315] dark:hover:text-white"
              }`}
            >
              <PenTool className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Annotate</span>
            </button>

            <button
              type="button"
              title="Scan Lighting & Eye Comfort"
              onClick={() => setShowLightingHud(true)}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                showLightingHud
                  ? "bg-[#C6F432] text-[#111315] border-transparent"
                  : "border-[#E3E6EA] dark:border-[#262D37] text-[#5E656D] dark:text-[#9CA4AE] hover:text-[#111315] dark:hover:text-white"
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              title="Page Notes"
              onClick={toggleTopSheet}
              className={`w-8 h-8 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                pdfReader.topSheetOpen
                  ? "bg-[#C6F432] text-[#111315] border-transparent"
                  : "border-[#E3E6EA] dark:border-[#262D37] text-[#5E656D] dark:text-[#9CA4AE] hover:text-[#111315] dark:hover:text-white"
              }`}
            >
              <StickyNote className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              title="Fullscreen Reader"
              onClick={toggleFullscreenReadOnly}
              className="w-8 h-8 rounded-lg border border-[#E3E6EA] dark:border-[#262D37] text-[#5E656D] dark:text-[#9CA4AE] hover:text-[#111315] dark:hover:text-white flex items-center justify-center cursor-pointer transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Subtle Secondary Context Bar (Source/Scratchpad + Spread Options) */}
      {!pdfReader.fullscreenReadOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="inline-flex items-center p-0.5 rounded-xl bg-white/80 dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32]">
            <button
              type="button"
              onClick={() => toggleScratchpadTab(false)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                !pdfReader.scratchpadTabOpen
                  ? "bg-[#111315] text-white dark:bg-[#2A323D]"
                  : "text-[#6C737C] dark:text-[#8A929D]"
              }`}
            >
              <BookOpen className="w-3 h-3" />
              <span>Source PDF</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setScrollMode(false);
                toggleScratchpadTab(true);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition ${
                pdfReader.scratchpadTabOpen
                  ? "bg-[#111315] text-white dark:bg-[#2A323D]"
                  : "text-[#6C737C] dark:text-[#8A929D]"
              }`}
            >
              <PenTool className="w-3 h-3" />
              <span>Scratchpad Clone</span>
            </button>
          </div>

          {layoutMode === "SPREAD" && !pdfReader.scratchpadTabOpen && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleCoverOffset}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                  pdfReader.coverOffsetEnabled
                    ? "bg-[#C6F432]/20 border-[#C6F432]/60 text-[#455F00] dark:text-[#C6F432]"
                    : "bg-white dark:bg-[#14171C] border-[#E3E6EA] dark:border-[#242A32] text-[#6C737C] dark:text-[#8A929D]"
                }`}
              >
                Cover Offset
              </button>
              <button
                type="button"
                onClick={togglePageCurlEffect}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition ${
                  pdfReader.pageCurlEffectEnabled
                    ? "bg-[#C6F432]/20 border-[#C6F432]/60 text-[#455F00] dark:text-[#C6F432]"
                    : "bg-white dark:bg-[#14171C] border-[#E3E6EA] dark:border-[#242A32] text-[#6C737C] dark:text-[#8A929D]"
                }`}
              >
                Page Shadow
              </button>
            </div>
          )}
        </div>
      )}

      {/* Top-Docked Note Sheet */}
      {!pdfReader.fullscreenReadOnly && pdfReader.topSheetOpen && (
        <TopDockedNoteSheet
          text={currentPad?.topSheetText ?? ""}
          pageNumber={pdfReader.currentPage + 1}
          onChange={updateTopSheetNotes}
          onClose={toggleTopSheet}
        />
      )}

      {/* Collapsible Ink Toolbar & Bookmark Strips */}
      {!pdfReader.fullscreenReadOnly && showAnnotateBar && (
        <InkToolsAndStripsToolbar documentPads={documentPads} />
      )}

      {/* Main Reader Body: Optional Thumbnail Rail + Multi-Page Viewport */}
      <div className={`flex gap-3 min-h-0 ${pdfReader.fullscreenReadOnly ? "flex-1 overflow-hidden" : ""}`}>
        {/* Collapsible Page Thumbnails Rail */}
        {showThumbnails && !pdfReader.fullscreenReadOnly && (
          <aside className="w-[104px] sm:w-[120px] shrink-0 max-h-[76vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-2 space-y-2">
            {allPageIndices.map((pIdx) => {
              const isActive = pIdx === pdfReader.currentPage;
              const stripPad = documentPads.find((p) => p.pageIndex === pIdx && p.bookmarkStripColor);
              return (
                <button
                  key={pIdx}
                  type="button"
                  onClick={() => jumpToPage(pIdx)}
                  className={`w-full rounded-xl p-1 border transition cursor-pointer flex flex-col items-center gap-1 ${
                    isActive
                      ? "border-[#C6F432] bg-[#C6F432]/12"
                      : "border-transparent hover:border-[#E3E6EA] dark:hover:border-[#2A313C]"
                  }`}
                >
                  <div className="relative w-full aspect-[1/1.414] rounded-md overflow-hidden bg-[#F2F4F7] dark:bg-[#1B2028] border border-[#E0E3E6] dark:border-[#2A313C]">
                    {thumbPages[pIdx] && (
                      <img
                        src={thumbPages[pIdx]}
                        alt={`Thumbnail page ${pIdx + 1}`}
                        className="w-full h-full object-cover"
                      />
                    )}
                    {stripPad?.bookmarkStripColor && (
                      <span
                        className="w-2.5 h-2.5 rounded-full absolute top-1 right-1 ring-1 ring-white"
                        style={{ backgroundColor: stripPad.bookmarkStripColor }}
                      />
                    )}
                  </div>
                  <span className="text-[10px] font-semibold tabular-nums text-[#6C737C] dark:text-[#9CA4AE]">
                    {pIdx + 1}
                  </span>
                </button>
              );
            })}
          </aside>
        )}

        {/* Main Viewport */}
        <div
          className={`flex-1 overflow-auto rounded-2xl bg-[#DFE3E8] dark:bg-[#111418] border border-[#E0E3E6] dark:border-[#242A32] p-3 sm:p-5 flex justify-center ${
            pdfReader.fullscreenReadOnly ? "h-full" : "min-h-[540px] max-h-[78vh]"
          }`}
        >
          <div
            style={{
              transform: pdfReader.zoomLevel === 1 ? undefined : `scale(${pdfReader.zoomLevel})`,
              transformOrigin: "top center",
            }}
            className={`transition-transform duration-150 ${
              scrollMode
                ? "flex flex-col items-center gap-5 w-full"
                : `flex flex-wrap lg:flex-nowrap justify-center items-start gap-3 sm:gap-4 w-full sm:w-auto ${
                    pdfReader.pageCurlEffectEnabled && layoutMode === "SPREAD" ? "drop-shadow-2xl" : ""
                  }`
            }`}
          >
            {pdfReader.scratchpadTabOpen ? (
              <div className="relative w-full max-w-[360px] sm:max-w-none sm:w-[540px] md:w-[680px] aspect-[1/1.414] bg-white rounded-xl overflow-hidden shadow-lg border border-[#E0E3E6] dark:border-[#2A313C]">
                <InteractiveInkCanvas
                  strokes={activeStrokes}
                  activeTool={pdfReader.activeTool}
                  activeColor={pdfReader.activeInkColor}
                  strokeWidth={pdfReader.activeStrokeWidth}
                  shapeSnapEnabled={pdfReader.shapeSnapEnabled}
                  readingGestureLock={pdfReader.readingGestureLock}
                  stylusOnlyPalmRejection={pdfReader.stylusOnlyPalmRejection}
                  paperStyle={currentPad?.paperStyle ?? PaperStyle.DOT_GRID}
                  onAddStroke={addInkStroke}
                  onEraseStrokeNear={eraseStrokeNear}
                  onErasePixelNear={erasePixelNear}
                  onTranslateAll={translateAllStrokes}
                />
              </div>
            ) : scrollMode ? (
              allPageIndices.map((pIdx) => {
                const isPrimary = pIdx === pdfReader.currentPage;
                const imgUrl = renderedPages[pIdx] || null;
                return (
                  <div
                    key={pIdx}
                    ref={(el) => {
                      scrollPageRefs.current[pIdx] = el;
                    }}
                    onClick={() => {
                      if (!isPrimary) setPdfPage(pIdx);
                    }}
                    className="w-full max-w-[740px] space-y-1.5"
                  >
                    <div className="flex items-center justify-between px-1">
                      <span className="text-[11px] font-semibold text-[#6C737C] dark:text-[#8A929D] tabular-nums">
                        Page {pIdx + 1} of {doc.pageCount}
                      </span>
                      {isPrimary && (
                        <span className="text-[10px] font-semibold text-[#455F00] dark:text-[#C6F432]">
                          Active for notes &amp; ink
                        </span>
                      )}
                    </div>
                    <div
                      className={`relative w-full aspect-[1/1.414] bg-white rounded-xl overflow-hidden shadow-lg transition ${
                        isPrimary ? "ring-2 ring-[#C6F432]" : "ring-1 ring-black/10 hover:ring-[#C6F432]/50 cursor-pointer"
                      }`}
                    >
                      {imgUrl && (
                        <img
                          src={imgUrl}
                          alt={`${doc.title} page ${pIdx + 1}`}
                          style={{
                            filter: lightingFilter,
                            clipPath:
                              cropPct > 0
                                ? `inset(${cropPct}% ${cropPct}% ${cropPct}% ${cropPct}%)`
                                : undefined,
                          }}
                          className="w-full h-full object-contain select-none"
                        />
                      )}
                      {isPrimary && (
                        <>
                          <InteractiveInkCanvas
                            strokes={activeStrokes}
                            activeTool={pdfReader.activeTool}
                            activeColor={pdfReader.activeInkColor}
                            strokeWidth={pdfReader.activeStrokeWidth}
                            shapeSnapEnabled={pdfReader.shapeSnapEnabled}
                            readingGestureLock={pdfReader.readingGestureLock}
                            stylusOnlyPalmRejection={pdfReader.stylusOnlyPalmRejection}
                            paperStyle={null}
                            onAddStroke={addInkStroke}
                            onEraseStrokeNear={eraseStrokeNear}
                            onErasePixelNear={erasePixelNear}
                            onTranslateAll={translateAllStrokes}
                          />
                          <RoiMarqueeOverlay
                            lighting={pdfReader.lighting}
                            sourceDataUrl={imgUrl}
                            onUpdate={updatePdfLighting}
                          />
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              spreadPages.map((pIdx) => {
                const isPrimary = pIdx === pdfReader.currentPage;
                const imgUrl = renderedPages[pIdx] || null;
                return (
                  <div
                    key={pIdx}
                    onClick={() => {
                      if (!isPrimary) setPdfPage(pIdx);
                    }}
                    className={`relative w-full max-w-[360px] sm:max-w-none ${
                      layoutMode === "SPREAD"
                        ? "sm:w-[400px] md:w-[480px] xl:w-[540px]"
                        : "sm:w-[520px] md:w-[660px]"
                    } aspect-[1/1.414] bg-white rounded-xl overflow-hidden shadow-lg transition ${
                      isPrimary
                        ? "ring-2 ring-[#C6F432]"
                        : "ring-1 ring-black/10 opacity-95 hover:opacity-100 cursor-pointer"
                    }`}
                  >
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={`${doc.title} page ${pIdx + 1}`}
                        style={{
                          filter: lightingFilter,
                          clipPath:
                            cropPct > 0
                              ? `inset(${cropPct}% ${cropPct}% ${cropPct}% ${cropPct}%)`
                              : undefined,
                        }}
                        className="w-full h-full object-contain select-none"
                      />
                    )}
                    {isPrimary && (
                      <>
                        <InteractiveInkCanvas
                          strokes={activeStrokes}
                          activeTool={pdfReader.activeTool}
                          activeColor={pdfReader.activeInkColor}
                          strokeWidth={pdfReader.activeStrokeWidth}
                          shapeSnapEnabled={pdfReader.shapeSnapEnabled}
                          readingGestureLock={pdfReader.readingGestureLock}
                          stylusOnlyPalmRejection={pdfReader.stylusOnlyPalmRejection}
                          paperStyle={null}
                          onAddStroke={addInkStroke}
                          onEraseStrokeNear={eraseStrokeNear}
                          onErasePixelNear={erasePixelNear}
                          onTranslateAll={translateAllStrokes}
                        />
                        <RoiMarqueeOverlay
                          lighting={pdfReader.lighting}
                          sourceDataUrl={imgUrl}
                          onUpdate={updatePdfLighting}
                        />
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Clean Floating Bottom Page Navigator */}
      <div className="flex items-center justify-center">
        <div className="inline-flex items-center gap-1.5 rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] px-2.5 py-1.5 shadow-md">
          <button
            type="button"
            disabled={pdfReader.currentPage <= 0}
            onClick={() => jumpToPage(pdfReader.currentPage - stepSize)}
            className="h-8 px-2.5 rounded-xl bg-[#F2F4F7] dark:bg-[#1E242C] hover:bg-[#E7EAEF] dark:hover:bg-[#272F39] disabled:opacity-40 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            <span>Prev</span>
          </button>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              const parsed = Number.parseInt(pageJumpDraft, 10);
              if (Number.isFinite(parsed)) {
                jumpToPage(parsed - 1);
              } else {
                setPageJumpDraft(String(pdfReader.currentPage + 1));
              }
            }}
            className="inline-flex items-center gap-1 px-1"
          >
            <input
              type="text"
              inputMode="numeric"
              aria-label="Jump to page number"
              value={pageJumpDraft}
              onChange={(e) => setPageJumpDraft(e.target.value.replace(/[^0-9]/g, ""))}
              onBlur={() => {
                const parsed = Number.parseInt(pageJumpDraft, 10);
                if (Number.isFinite(parsed)) jumpToPage(parsed - 1);
                else setPageJumpDraft(String(pdfReader.currentPage + 1));
              }}
              className="w-10 h-7 rounded-lg border border-[#E3E6EA] dark:border-[#2A313C] bg-[#F7F8FA] dark:bg-[#1A1F26] text-center text-[12px] font-bold tabular-nums focus:outline-none focus:border-[#C6F432]"
            />
            <span className="text-[12px] font-medium text-[#757B82] dark:text-[#8A929D] tabular-nums">
              / {doc.pageCount}
            </span>
          </form>

          <button
            type="button"
            disabled={pdfReader.currentPage >= doc.pageCount - 1}
            onClick={() => jumpToPage(pdfReader.currentPage + stepSize)}
            className="h-8 px-2.5 rounded-xl bg-[#F2F4F7] dark:bg-[#1E242C] hover:bg-[#E7EAEF] dark:hover:bg-[#272F39] disabled:opacity-40 text-[12px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
          >
            <span>Next</span>
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <div className="h-5 w-px bg-[#E3E6EA] dark:bg-[#262D37] mx-0.5" />

          <button
            type="button"
            onClick={() => updatePdfZoom(1.0, "Fit Page")}
            className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
              pdfReader.fitMode === "Fit Page"
                ? "bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315]"
                : "text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-white"
            }`}
          >
            Fit
          </button>
          <button
            type="button"
            onClick={() => updatePdfZoom(1.25, "Fit Width")}
            className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold cursor-pointer transition ${
              pdfReader.fitMode === "Fit Width"
                ? "bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315]"
                : "text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-white"
            }`}
          >
            Wide
          </button>

          {pdfReader.fullscreenReadOnly && (
            <button
              type="button"
              onClick={toggleFullscreenReadOnly}
              className="h-8 px-3 rounded-xl bg-[#C6F432] hover:bg-[#D5FA62] text-[#111315] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer ml-1"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Exit</span>
            </button>
          )}
        </div>
      </div>

      {showLightingHud && (
        <LightingHudModal
          lighting={pdfReader.lighting}
          onUpdate={updatePdfLighting}
          onClose={() => setShowLightingHud(false)}
        />
      )}
    </div>
  );
};
