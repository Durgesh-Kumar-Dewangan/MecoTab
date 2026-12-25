import React, { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Circle,
  Download,
  Eraser,
  FileDown,
  Flag,
  Hand,
  Link2,
  Lock,
  Minus,
  Move,
  Pen,
  Pencil,
  Plus,
  Redo2,
  RotateCcw,
  Scan,
  Square,
  Sun,
  Trash2,
  Undo2,
  Unlock,
  X,
} from "lucide-react";
import {
  INK_TOOL_LABELS,
  InkPoint,
  InkStroke,
  InkTool,
  LightingConfig,
  PAPER_STYLE_LABELS,
  PaperStyle,
  ScratchpadPageEntity,
} from "../../types/nexus";
import { DEFAULT_LIGHTING } from "../../data/seedData";
import { useNexus } from "../../context/NexusContext";
import {
  buildLightingCssFilter,
  drawInkStrokesOnCanvas,
  drawPaperBackground,
} from "../../utils/pdfEngine";
import {
  GeminiCard,
  GeminiFilterPill,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

const INK_COLORS = [
  { hex: "#1A73E8", label: "Blue" },
  { hex: "#111315", label: "Obsidian" },
  { hex: "#DC2626", label: "Crimson" },
  { hex: "#16A34A", label: "Emerald" },
];

const STRIP_PALETTE = [
  { hex: "#D97706", label: "Formula" },
  { hex: "#2563EB", label: "Review" },
  { hex: "#16A34A", label: "Mastered" },
  { hex: "#DC2626", label: "Exam Flag" },
];

function snapPointsForShape(tool: InkTool, pts: InkPoint[]): InkPoint[] {
  if (pts.length < 2) return pts;
  const start = pts[0];
  const end = pts[pts.length - 1];

  if (tool === InkTool.SHAPE_LINE) {
    return [start, end];
  }
  if (tool === InkTool.SHAPE_ARROW) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const len = Math.hypot(dx, dy) || 0.01;
    const headLen = Math.min(0.035, len * 0.25);
    const angle = Math.atan2(dy, dx);
    const left: InkPoint = {
      x: end.x - headLen * Math.cos(angle - Math.PI / 6),
      y: end.y - headLen * Math.sin(angle - Math.PI / 6),
    };
    const right: InkPoint = {
      x: end.x - headLen * Math.cos(angle + Math.PI / 6),
      y: end.y - headLen * Math.sin(angle + Math.PI / 6),
    };
    return [start, end, left, end, right];
  }
  if (tool === InkTool.SHAPE_RECT) {
    return [
      start,
      { x: end.x, y: start.y },
      end,
      { x: start.x, y: end.y },
      start,
    ];
  }
  if (tool === InkTool.SHAPE_CIRCLE) {
    const cx = (start.x + end.x) / 2;
    const cy = (start.y + end.y) / 2;
    const rx = Math.abs(end.x - start.x) / 2;
    const ry = Math.abs(end.y - start.y) / 2;
    const steps = 28;
    const circle: InkPoint[] = [];
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      circle.push({
        x: Math.max(0, Math.min(1, cx + rx * Math.cos(a))),
        y: Math.max(0, Math.min(1, cy + ry * Math.sin(a))),
      });
    }
    return circle;
  }
  return pts;
}

export const InteractiveInkCanvas: React.FC<{
  strokes: InkStroke[];
  activeTool: InkTool;
  activeColor: string;
  strokeWidth: number;
  shapeSnapEnabled: boolean;
  readingGestureLock: boolean;
  stylusOnlyPalmRejection: boolean;
  paperStyle?: PaperStyle | null;
  onAddStroke: (s: InkStroke) => void;
  onEraseStrokeNear: (p: InkPoint) => void;
  onErasePixelNear: (p: InkPoint) => void;
  onTranslateAll: (dx: number, dy: number) => void;
}> = ({
  strokes,
  activeTool,
  activeColor,
  strokeWidth,
  shapeSnapEnabled,
  readingGestureLock,
  stylusOnlyPalmRejection,
  paperStyle = null,
  onAddStroke,
  onEraseStrokeNear,
  onErasePixelNear,
  onTranslateAll,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [livePoints, setLivePoints] = useState<InkPoint[]>([]);
  const dragOriginRef = useRef<InkPoint | null>(null);
  const isDrawingRef = useRef(false);

  // Redraw strokes & paper background
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (paperStyle) {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      drawPaperBackground(ctx, canvas.width, canvas.height, paperStyle);
    }

    drawInkStrokesOnCanvas(ctx, canvas.width, canvas.height, strokes);

    if (livePoints.length >= 2) {
      const previewPts = shapeSnapEnabled ? snapPointsForShape(activeTool, livePoints) : livePoints;
      drawInkStrokesOnCanvas(ctx, canvas.width, canvas.height, [
        {
          id: "live",
          tool: activeTool,
          color: activeColor,
          strokeWidth,
          points: previewPts,
        },
      ]);
    }
  }, [activeColor, activeTool, livePoints, paperStyle, shapeSnapEnabled, strokeWidth, strokes]);

  const toNormalized = (e: React.PointerEvent<HTMLCanvasElement>): InkPoint => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width))),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / Math.max(1, rect.height))),
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (readingGestureLock) return;
    if (stylusOnlyPalmRejection && e.pointerType === "touch") return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = toNormalized(e);
    isDrawingRef.current = true;

    if (activeTool === InkTool.STROKE_ERASER) {
      onEraseStrokeNear(pt);
      return;
    }
    if (activeTool === InkTool.PIXEL_ERASER) {
      onErasePixelNear(pt);
      return;
    }
    if (activeTool === InkTool.SELECT_MOVE) {
      dragOriginRef.current = pt;
      return;
    }
    setLivePoints([pt]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || readingGestureLock) return;
    if (stylusOnlyPalmRejection && e.pointerType === "touch") return;
    const pt = toNormalized(e);

    if (activeTool === InkTool.STROKE_ERASER) {
      onEraseStrokeNear(pt);
      return;
    }
    if (activeTool === InkTool.PIXEL_ERASER) {
      onErasePixelNear(pt);
      return;
    }
    if (activeTool === InkTool.SELECT_MOVE) {
      return;
    }
    setLivePoints((prev) => [...prev, pt]);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current) return;
    isDrawingRef.current = false;
    const pt = toNormalized(e);

    if (activeTool === InkTool.SELECT_MOVE && dragOriginRef.current) {
      const dx = pt.x - dragOriginRef.current.x;
      const dy = pt.y - dragOriginRef.current.y;
      dragOriginRef.current = null;
      if (Math.hypot(dx, dy) > 0.004) {
        onTranslateAll(dx, dy);
      }
      return;
    }

    if (livePoints.length >= 2) {
      const finalPoints = shapeSnapEnabled ? snapPointsForShape(activeTool, livePoints) : livePoints;
      onAddStroke({
        id: `stk_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
        tool: activeTool,
        color: activeColor,
        strokeWidth,
        points: finalPoints,
      });
    }
    setLivePoints([]);
  };

  return (
    <canvas
      ref={canvasRef}
      width={1000}
      height={1414}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        isDrawingRef.current = false;
        setLivePoints([]);
      }}
      className={`absolute inset-0 w-full h-full touch-none ${
        readingGestureLock ? "pointer-events-none" : "cursor-crosshair"
      }`}
    />
  );
};

export const LightingHudModal: React.FC<{
  lighting: LightingConfig;
  onUpdate: (transform: (cur: LightingConfig) => LightingConfig) => void;
  onClose: () => void;
}> = ({ lighting, onUpdate, onClose }) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sun className="w-4 h-4 text-[#111315] dark:text-[#C6F432]" />
            <h3 className="text-[17px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
              Scan Lighting & Clarity HUD
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close lighting HUD"
            className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-[12px]">
          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Brightness</span>
              <span className="font-mono tabular-nums">{Math.round(lighting.brightness * 100)}%</span>
            </div>
            <input
              type="range"
              min={-0.45}
              max={0.45}
              step={0.05}
              value={lighting.brightness}
              onChange={(e) =>
                onUpdate((l) => ({ ...l, brightness: Number(e.target.value) }))
              }
              className="w-full accent-[#111315] dark:accent-[#C6F432]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Contrast</span>
              <span className="font-mono tabular-nums">{Math.round(lighting.contrast * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.6}
              max={1.8}
              step={0.05}
              value={lighting.contrast}
              onChange={(e) =>
                onUpdate((l) => ({ ...l, contrast: Number(e.target.value) }))
              }
              className="w-full accent-[#111315] dark:accent-[#C6F432]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Warmth / Eye Comfort Sepia</span>
              <span className="font-mono tabular-nums">{Math.round(lighting.sepiaWarmth * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={lighting.sepiaWarmth}
              onChange={(e) =>
                onUpdate((l) => ({ ...l, sepiaWarmth: Number(e.target.value) }))
              }
              className="w-full accent-[#111315] dark:accent-[#C6F432]"
            />
          </label>

          <label className="block space-y-1">
            <div className="flex justify-between">
              <span>Smart Margin Crop</span>
              <span className="font-mono tabular-nums">{Math.round(lighting.smartCropMargin * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={0.14}
              step={0.01}
              value={lighting.smartCropMargin}
              onChange={(e) =>
                onUpdate((l) => ({ ...l, smartCropMargin: Number(e.target.value) }))
              }
              className="w-full accent-[#111315] dark:accent-[#C6F432]"
            />
          </label>
        </div>

        <div className="space-y-2 pt-1">
          {[
            {
              label: "Scan Binarize / Threshold Mode",
              val: lighting.scanThreshold,
              toggle: () => onUpdate((l) => ({ ...l, scanThreshold: !l.scanThreshold })),
            },
            {
              label: "Night Dark Paper Inversion",
              val: lighting.darkInvert,
              toggle: () => onUpdate((l) => ({ ...l, darkInvert: !l.darkInvert })),
            },
            {
              label: "ROI Marquee Clarity Lens",
              val: lighting.roiEnabled,
              toggle: () => onUpdate((l) => ({ ...l, roiEnabled: !l.roiEnabled })),
            },
          ].map((item) => (
            <label key={item.label} className="flex items-center justify-between gap-2 text-[13px] cursor-pointer">
              <span>{item.label}</span>
              <input
                type="checkbox"
                checked={item.val}
                onChange={item.toggle}
                className="w-4 h-4 accent-[#111315] dark:accent-[#C6F432]"
              />
            </label>
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
          <OrvionCapsuleButton
            label="Reset"
            leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => onUpdate(() => ({ ...DEFAULT_LIGHTING }))}
          />
          <OrvionCapsuleButton label="Done" filledDark onClick={onClose} />
        </div>
      </div>
    </div>
  );
};

export const RoiMarqueeOverlay: React.FC<{
  lighting: LightingConfig;
  sourceDataUrl: string | null;
  onUpdate: (transform: (cur: LightingConfig) => LightingConfig) => void;
}> = ({ lighting, sourceDataUrl, onUpdate }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const dragModeRef = useRef<"move" | "resize" | null>(null);
  const startPtrRef = useRef<{ x: number; y: number; box: LightingConfig } | null>(null);

  if (!lighting.roiEnabled) return null;

  const handleDown = (mode: "move" | "resize", e: React.PointerEvent) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    dragModeRef.current = mode;
    startPtrRef.current = { x: e.clientX, y: e.clientY, box: { ...lighting } };
  };

  const handleMove = (e: React.PointerEvent) => {
    if (!dragModeRef.current || !startPtrRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dx = (e.clientX - startPtrRef.current.x) / Math.max(1, rect.width);
    const dy = (e.clientY - startPtrRef.current.y) / Math.max(1, rect.height);
    const b = startPtrRef.current.box;

    if (dragModeRef.current === "move") {
      const w = b.roiRight - b.roiLeft;
      const h = b.roiBottom - b.roiTop;
      const nl = Math.max(0, Math.min(1 - w, b.roiLeft + dx));
      const nt = Math.max(0, Math.min(1 - h, b.roiTop + dy));
      onUpdate((cur) => ({
        ...cur,
        roiLeft: nl,
        roiTop: nt,
        roiRight: nl + w,
        roiBottom: nt + h,
      }));
    } else {
      const nr = Math.max(b.roiLeft + 0.14, Math.min(1, b.roiRight + dx));
      const nb = Math.max(b.roiTop + 0.12, Math.min(1, b.roiBottom + dy));
      onUpdate((cur) => ({ ...cur, roiRight: nr, roiBottom: nb }));
    }
  };

  const handleUp = () => {
    dragModeRef.current = null;
    startPtrRef.current = null;
  };

  const leftPct = lighting.roiLeft * 100;
  const topPct = lighting.roiTop * 100;
  const widthPct = (lighting.roiRight - lighting.roiLeft) * 100;
  const heightPct = (lighting.roiBottom - lighting.roiTop) * 100;

  return (
    <div ref={containerRef} className="absolute inset-0 pointer-events-none z-20">
      <div
        onPointerDown={(e) => handleDown("move", e)}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        style={{
          left: `${leftPct}%`,
          top: `${topPct}%`,
          width: `${widthPct}%`,
          height: `${heightPct}%`,
        }}
        className="absolute pointer-events-auto border-2 border-[#C6F432] shadow-lg overflow-hidden cursor-move rounded-md"
      >
        {sourceDataUrl && (
          <img
            src={sourceDataUrl}
            alt="ROI clarity zoom"
            style={{
              filter: buildLightingCssFilter(lighting, true),
              width: `${10000 / Math.max(1, widthPct)}%`,
              height: `${10000 / Math.max(1, heightPct)}%`,
              maxWidth: "none",
              transform: `translate(-${leftPct}%, -${topPct}%)`,
            }}
            className="pointer-events-none select-none"
          />
        )}
        <span className="absolute top-1 left-1 rounded-full bg-[#111315]/85 text-[#C6F432] text-[10px] font-semibold px-2 py-0.5 flex items-center gap-1">
          <Scan className="w-3 h-3" /> Clarity ROI
        </span>
        <div
          onPointerDown={(e) => handleDown("resize", e)}
          onPointerMove={handleMove}
          onPointerUp={handleUp}
          className="absolute bottom-0 right-0 w-5 h-5 bg-[#C6F432] text-[#111315] rounded-tl-md flex items-center justify-center cursor-nwse-resize text-[10px] font-bold"
        >
          ↘
        </div>
      </div>
    </div>
  );
};

export const InkToolsAndStripsToolbar: React.FC<{
  documentPads: ScratchpadPageEntity[];
}> = ({ documentPads }) => {
  const {
    pdfReader,
    setInkTool,
    setInkColor,
    toggleShapeSnap,
    toggleGestureLock,
    toggleCoupledZoomPan,
    toggleStylusPalmRejection,
    setPaperStyle,
    undoInk,
    redoInk,
    clearInk,
    canUndoInk,
    canRedoInk,
    exportScratchpad,
    setPdfPage,
    setBookmarkStrip,
    removeBookmarkStrip,
  } = useNexus();

  const [flaggedOnly, setFlaggedOnly] = useState(false);
  const [showAddStrip, setShowAddStrip] = useState(false);
  const [stripColor, setStripColor] = useState(STRIP_PALETTE[0].hex);
  const [stripLabel, setStripLabel] = useState(STRIP_PALETTE[0].label);
  const [stripFlagged, setStripFlagged] = useState(true);

  const strips = documentPads
    .filter((p) => p.bookmarkStripColor && (!flaggedOnly || p.isFlagged))
    .sort((a, b) => a.pageIndex - b.pageIndex);

  const currentPad = documentPads.find(
    (p) =>
      p.pageIndex === pdfReader.currentPage &&
      p.isDetachedClone === pdfReader.scratchpadTabOpen
  );
  const paperStyle = currentPad?.paperStyle ?? PaperStyle.DOT_GRID;

  const toolIcons: Record<InkTool, React.ReactNode> = {
    [InkTool.PENCIL]: <Pencil className="w-3.5 h-3.5" />,
    [InkTool.BALLPOINT]: <Pen className="w-3.5 h-3.5" />,
    [InkTool.SHAPE_LINE]: <Minus className="w-3.5 h-3.5" />,
    [InkTool.SHAPE_ARROW]: <ArrowUpRight className="w-3.5 h-3.5" />,
    [InkTool.SHAPE_RECT]: <Square className="w-3.5 h-3.5" />,
    [InkTool.SHAPE_CIRCLE]: <Circle className="w-3.5 h-3.5" />,
    [InkTool.STROKE_ERASER]: <Eraser className="w-3.5 h-3.5" />,
    [InkTool.PIXEL_ERASER]: <Eraser className="w-3.5 h-3.5 opacity-75" />,
    [InkTool.SELECT_MOVE]: <Move className="w-3.5 h-3.5" />,
  };

  return (
    <GeminiCard subtle className="!p-3 space-y-2.5">
      {/* Top-edge Bookmark Strips */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFlaggedOnly((v) => !v)}
          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium cursor-pointer ${
            flaggedOnly
              ? "bg-[#C6F432] text-[#111315]"
              : "bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[#757B82]"
          }`}
        >
          <Flag className="w-3 h-3" />
          Flagged Only
        </button>

        {strips.map((pad) => (
          <div
            key={pad.id}
            className="inline-flex items-center gap-1 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] pl-2 pr-1 py-0.5 text-[11px]"
          >
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: pad.bookmarkStripColor }}
            />
            <button
              type="button"
              onClick={() => setPdfPage(pad.pageIndex)}
              className="font-medium text-[#111315] dark:text-[#F3F5F7] cursor-pointer"
            >
              p.{pad.pageIndex + 1} {pad.bookmarkLabel}
            </button>
            <button
              type="button"
              aria-label="Remove bookmark strip"
              onClick={() => removeBookmarkStrip(pad)}
              className="text-[#757B82] hover:text-[#DC2626] p-0.5 cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        ))}

        <button
          type="button"
          onClick={() => setShowAddStrip(true)}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#111315] text-white dark:bg-[#F3F5F7] dark:text-[#111315] text-[11px] font-medium cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          Strip
        </button>
      </div>

      {/* Ink Tools Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        {Object.values(InkTool).map((tool) => (
          <GeminiFilterPill
            key={tool}
            label={INK_TOOL_LABELS[tool]}
            selected={pdfReader.activeTool === tool}
            leadingIcon={toolIcons[tool]}
            onClick={() => setInkTool(tool)}
          />
        ))}
      </div>

      {/* Swatches, Undo/Redo, Toggles & Export */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-[#E0E3E6] dark:border-[#2B313A]">
        <div className="flex flex-wrap items-center gap-1.5">
          {INK_COLORS.map((c) => {
            const active = pdfReader.activeInkColor === c.hex;
            return (
              <button
                key={c.hex}
                type="button"
                title={c.label}
                aria-label={c.label}
                onClick={() => setInkColor(c.hex)}
                style={{ backgroundColor: c.hex }}
                className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                  active ? "ring-2 ring-offset-2 ring-[#C6F432] scale-110" : ""
                }`}
              />
            );
          })}

          <div className="h-5 w-px bg-[#E0E3E6] dark:bg-[#2B313A] mx-1" />

          <button
            type="button"
            onClick={undoInk}
            disabled={!canUndoInk}
            title="Undo stroke"
            className="p-1.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] disabled:opacity-40 cursor-pointer"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={redoInk}
            disabled={!canRedoInk}
            title="Redo stroke"
            className="p-1.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] disabled:opacity-40 cursor-pointer"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={clearInk}
            title="Clear ink"
            className="p-1.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] hover:text-[#DC2626] cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>

          <GeminiFilterPill
            label={pdfReader.readingGestureLock ? "Ink Locked" : "Draw Ready"}
            selected={pdfReader.readingGestureLock}
            leadingIcon={
              pdfReader.readingGestureLock ? (
                <Lock className="w-3 h-3" />
              ) : (
                <Unlock className="w-3 h-3" />
              )
            }
            onClick={toggleGestureLock}
          />
          <GeminiFilterPill
            label="Palm Guard"
            selected={pdfReader.stylusOnlyPalmRejection}
            leadingIcon={<Hand className="w-3 h-3" />}
            onClick={toggleStylusPalmRejection}
          />
          <GeminiFilterPill
            label="Shape Snap"
            selected={pdfReader.shapeSnapEnabled}
            onClick={toggleShapeSnap}
          />
          <GeminiFilterPill
            label={pdfReader.coupledZoomPan ? "Coupled Zoom" : "Indep Zoom"}
            selected={pdfReader.coupledZoomPan}
            leadingIcon={<Link2 className="w-3 h-3" />}
            onClick={toggleCoupledZoomPan}
          />
          {pdfReader.scratchpadTabOpen &&
            Object.values(PaperStyle).map((ps) => (
              <GeminiFilterPill
                key={ps}
                label={PAPER_STYLE_LABELS[ps]}
                selected={paperStyle === ps}
                onClick={() => setPaperStyle(ps)}
              />
            ))}
        </div>

        <div className="flex items-center gap-1.5">
          <OrvionCapsuleButton
            label="PNG"
            leadingIcon={<Download className="w-3.5 h-3.5" />}
            onClick={() => void exportScratchpad(false)}
          />
          <OrvionCapsuleButton
            label="PDF"
            limeFill
            leadingIcon={<FileDown className="w-3.5 h-3.5" />}
            onClick={() => void exportScratchpad(true)}
          />
        </div>
      </div>

      {showAddStrip && (
        <div className="rounded-2xl bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[12px] font-semibold">
              Add Bookmark Strip on Page {pdfReader.currentPage + 1}
            </span>
            <button
              type="button"
              onClick={() => setShowAddStrip(false)}
              className="text-[#757B82] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STRIP_PALETTE.map((item) => (
              <button
                key={item.hex}
                type="button"
                onClick={() => {
                  setStripColor(item.hex);
                  setStripLabel(item.label);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] border cursor-pointer ${
                  stripColor === item.hex
                    ? "border-[#111315] dark:border-[#C6F432] font-semibold"
                    : "border-[#E0E3E6] dark:border-[#2B313A]"
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.hex }} />
                {item.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={stripLabel}
              onChange={(e) => setStripLabel(e.target.value)}
              placeholder="Strip label..."
              className="flex-1 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1 text-[12px]"
            />
            <label className="inline-flex items-center gap-1 text-[12px] cursor-pointer">
              <input
                type="checkbox"
                checked={stripFlagged}
                onChange={(e) => setStripFlagged(e.target.checked)}
              />
              Flagged
            </label>
            <OrvionCapsuleButton
              label="Attach"
              filledDark
              leadingIcon={<Bookmark className="w-3 h-3" />}
              onClick={() => {
                setBookmarkStrip(stripColor, stripLabel || "Bookmark", stripFlagged);
                setShowAddStrip(false);
              }}
            />
          </div>
        </div>
      )}
    </GeminiCard>
  );
};

export const TopDockedNoteSheet: React.FC<{
  text: string;
  pageNumber: number;
  onChange: (next: string) => void;
  onClose: () => void;
}> = ({ text, pageNumber, onChange, onClose }) => {
  return (
    <GeminiCard className="!p-3.5 space-y-2 border-[#C6F432]">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7]">
          Top-Docked Study Note Sheet — Page {pageNumber}
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-[11px] font-medium text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
        >
          Collapse
        </button>
      </div>
      <textarea
        rows={3}
        value={text}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Jot key formulas, complexity proofs, or interview takeaways without leaving this page..."
        className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[12px] focus:outline-none focus:border-[#111315] dark:focus:border-[#C6F432]"
      />
    </GeminiCard>
  );
};
