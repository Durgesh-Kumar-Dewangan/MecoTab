import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  PenTool,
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
import { GeminiFilterPill, OrvionCapsuleButton } from "../BrandAndPrimitives";
import {
  InkToolsAndStripsToolbar,
  InteractiveInkCanvas,
  LightingHudModal,
  RoiMarqueeOverlay,
  TopDockedNoteSheet,
} from "./PdfInkAndLighting";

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
  const [renderedPages, setRenderedPages] = useState<Record<number, string>>({});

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

  const spreadPages = useMemo(
    () =>
      computeSpreadPages(
        pdfReader.currentPage,
        doc.pageCount,
        pdfReader.facingPagesEnabled && !pdfReader.scratchpadTabOpen,
        pdfReader.coverOffsetEnabled
      ),
    [
      doc.pageCount,
      pdfReader.coverOffsetEnabled,
      pdfReader.currentPage,
      pdfReader.facingPagesEnabled,
      pdfReader.scratchpadTabOpen,
    ]
  );

  // Render visible PDF page bitmaps
  useEffect(() => {
    let active = true;
    spreadPages.forEach((pIdx) => {
      void renderPdfDocumentPageToCanvas(doc, pIdx, 960).then((canvas) => {
        if (!active) return;
        const url = canvas.toDataURL("image/png");
        setRenderedPages((prev) => ({ ...prev, [pIdx]: url }));
      });
    });
    return () => {
      active = false;
    };
  }, [doc, spreadPages]);

  // Keyboard navigation + Escape from fullscreen
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.key === "Escape" && pdfReader.fullscreenReadOnly) {
        toggleFullscreenReadOnly();
      } else if (e.key === "ArrowLeft" || e.key === "PageUp") {
        setPdfPage(Math.max(0, pdfReader.currentPage - (pdfReader.facingPagesEnabled ? 2 : 1)));
      } else if (e.key === "ArrowRight" || e.key === "PageDown") {
        setPdfPage(
          Math.min(
            doc.pageCount - 1,
            pdfReader.currentPage + (pdfReader.facingPagesEnabled ? 2 : 1)
          )
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    doc.pageCount,
    pdfReader.currentPage,
    pdfReader.facingPagesEnabled,
    pdfReader.fullscreenReadOnly,
    setPdfPage,
    toggleFullscreenReadOnly,
  ]);

  const lightingFilter = buildLightingCssFilter(pdfReader.lighting);
  const cropPct = Math.round(pdfReader.lighting.smartCropMargin * 100);

  return (
    <div
      className={
        pdfReader.fullscreenReadOnly
          ? "fixed inset-0 z-50 bg-[#0E1012] p-3 flex flex-col gap-3 overflow-auto"
          : "space-y-3"
      }
    >
      {/* Top Control Bar */}
      {!pdfReader.fullscreenReadOnly && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <OrvionCapsuleButton
              label="Library"
              leadingIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={closePdfReader}
            />
            <div className="min-w-0">
              <p className="text-[14px] font-semibold text-[#111315] dark:text-[#F3F5F7] truncate">
                {doc.title}
              </p>
              <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA] tabular-nums">
                Page {pdfReader.currentPage + 1} of {doc.pageCount} • {Math.round(pdfReader.zoomLevel * 100)}% ({pdfReader.fitMode})
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              title="Zoom out"
              onClick={() => updatePdfZoom(pdfReader.zoomLevel - 0.15)}
              className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Zoom in"
              onClick={() => updatePdfZoom(pdfReader.zoomLevel + 0.15)}
              className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <GeminiFilterPill
              label="Lighting HUD"
              selected={showLightingHud}
              leadingIcon={<Sun className="w-3 h-3" />}
              onClick={() => setShowLightingHud(true)}
            />
            <GeminiFilterPill
              label="Notes"
              selected={pdfReader.topSheetOpen}
              leadingIcon={<StickyNote className="w-3 h-3" />}
              onClick={toggleTopSheet}
            />
            <GeminiFilterPill
              label="Fullscreen"
              selected={pdfReader.fullscreenReadOnly}
              leadingIcon={<Maximize2 className="w-3 h-3" />}
              onClick={toggleFullscreenReadOnly}
            />
          </div>
        </div>
      )}

      {/* Mode Bar */}
      {!pdfReader.fullscreenReadOnly && (
        <div className="flex flex-wrap items-center gap-1.5">
          <GeminiFilterPill
            label="Source PDF"
            selected={!pdfReader.scratchpadTabOpen}
            leadingIcon={<BookOpen className="w-3 h-3" />}
            onClick={() => toggleScratchpadTab(false)}
          />
          <GeminiFilterPill
            label="Clone Tab (Detached)"
            selected={pdfReader.scratchpadTabOpen}
            leadingIcon={<PenTool className="w-3 h-3" />}
            onClick={() => toggleScratchpadTab(true)}
          />
          <GeminiFilterPill
            label="Spread"
            selected={pdfReader.facingPagesEnabled}
            onClick={toggleFacingPages}
          />
          <GeminiFilterPill
            label="Cover Offset"
            selected={pdfReader.coverOffsetEnabled}
            onClick={toggleCoverOffset}
          />
          <GeminiFilterPill
            label="Curl"
            selected={pdfReader.pageCurlEffectEnabled}
            onClick={togglePageCurlEffect}
          />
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

      {/* Ink Toolbar & Strips */}
      {!pdfReader.fullscreenReadOnly && (
        <InkToolsAndStripsToolbar documentPads={documentPads} />
      )}

      {/* Main Reader / Scratchpad Viewport */}
      <div className="flex-1 overflow-auto rounded-[20px] sm:rounded-[24px] bg-[#DCE0E4] dark:bg-[#14171A] border border-[#E0E3E6] dark:border-[#2B313A] p-2 sm:p-4 flex justify-center">
        <div
          style={{
            transform: `scale(${pdfReader.zoomLevel})`,
            transformOrigin: "top center",
          }}
          className={`flex flex-wrap sm:flex-nowrap justify-center gap-3 sm:gap-4 w-full sm:w-auto transition-all duration-200 ${
            pdfReader.pageCurlEffectEnabled ? "drop-shadow-xl" : ""
          }`}
        >
          {pdfReader.scratchpadTabOpen ? (
            <div className="relative w-full max-w-[360px] sm:max-w-none sm:w-[540px] md:w-[680px] aspect-[1/1.414] bg-white rounded-xl overflow-hidden shadow-md">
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
                  className={`relative w-full max-w-[340px] sm:max-w-none sm:w-[440px] md:w-[520px] aspect-[1/1.414] bg-white rounded-xl overflow-hidden shadow-md ${
                    isPrimary ? "ring-2 ring-[#C6F432]" : "opacity-95"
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

      {/* Bottom Floating Pill Navigator */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] px-3 py-1.5 shadow-md">
          <OrvionCapsuleButton
            label="Prev"
            leadingIcon={<ChevronLeft className="w-3.5 h-3.5" />}
            disabled={pdfReader.currentPage <= 0}
            onClick={() =>
              setPdfPage(
                Math.max(0, pdfReader.currentPage - (pdfReader.facingPagesEnabled ? 2 : 1))
              )
            }
          />
          <span className="px-2.5 text-[12px] font-semibold tabular-nums">
            {pdfReader.currentPage + 1} / {doc.pageCount}
          </span>
          <OrvionCapsuleButton
            label="Next"
            leadingIcon={<ChevronRight className="w-3.5 h-3.5" />}
            disabled={pdfReader.currentPage >= doc.pageCount - 1}
            onClick={() =>
              setPdfPage(
                Math.min(
                  doc.pageCount - 1,
                  pdfReader.currentPage + (pdfReader.facingPagesEnabled ? 2 : 1)
                )
              )
            }
          />
          <GeminiFilterPill
            label="Fit"
            selected={pdfReader.fitMode === "Fit Page"}
            onClick={() => updatePdfZoom(1.0, "Fit Page")}
          />
          <GeminiFilterPill
            label="Wide"
            selected={pdfReader.fitMode === "Fit Width"}
            onClick={() => updatePdfZoom(1.35, "Fit Width")}
          />
          {pdfReader.fullscreenReadOnly && (
            <OrvionCapsuleButton
              label="Exit Fullscreen"
              limeFill
              leadingIcon={<Minimize2 className="w-3.5 h-3.5" />}
              onClick={toggleFullscreenReadOnly}
            />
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
