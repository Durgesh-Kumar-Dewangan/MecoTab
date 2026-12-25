export type WallpaperFitMode = "cover" | "contain" | "repeat";

export type LiveBackgroundId =
  | "water-ripples"
  | "constellation"
  | "gravity-orbs"
  | "aurora-waves"
  | "starfield"
  | "neon-grid"
  | "bubbles"
  | "fireflies"
  | "matrix-rain"
  | "magnetic-dots"
  | "liquid-blobs"
  | "hex-pulse";

export interface WallpaperPrefs {
  mode: "none" | "preset" | "live" | "image";
  presetId: string;
  liveBgId: LiveBackgroundId;
  imageUrl: string;
  blurPx: number;
  dimOpacity: number;
  fit: WallpaperFitMode;
}

export interface WallpaperPreset {
  id: string;
  label: string;
  cssBackground: string;
  bgColor: string;
  previewCss: string;
}

export interface LiveBackgroundMeta {
  id: LiveBackgroundId;
  label: string;
  bgColor: string;
  previewCss: string;
}

export const LIVE_BACKGROUNDS: LiveBackgroundMeta[] = [
  {
    id: "water-ripples",
    label: "Water Ripples",
    bgColor: "#04131D",
    previewCss:
      "radial-gradient(circle at 50% 50%, rgba(56,189,248,0.6) 0%, transparent 18%), radial-gradient(circle at 50% 50%, transparent 28%, rgba(56,189,248,0.45) 31%, transparent 36%), radial-gradient(circle at 50% 50%, transparent 48%, rgba(125,211,252,0.3) 51%, transparent 56%)",
  },
  {
    id: "constellation",
    label: "Constellation",
    bgColor: "#070B14",
    previewCss:
      "radial-gradient(circle at 22% 30%, #C6F432 0 2px, transparent 3px), radial-gradient(circle at 70% 24%, #38BDF8 0 2px, transparent 3px), radial-gradient(circle at 48% 68%, #A78BFA 0 2px, transparent 3px), linear-gradient(145deg, transparent 30%, rgba(198,244,50,0.22) 50%, transparent 70%)",
  },
  {
    id: "gravity-orbs",
    label: "Gravity Orbs",
    bgColor: "#090814",
    previewCss:
      "radial-gradient(circle at 30% 35%, rgba(198,244,50,0.7) 0%, transparent 34%), radial-gradient(circle at 75% 65%, rgba(168,85,247,0.7) 0%, transparent 40%)",
  },
  {
    id: "aurora-waves",
    label: "Aurora Waves",
    bgColor: "#050A12",
    previewCss:
      "linear-gradient(125deg, rgba(16,185,129,0.55) 0%, rgba(56,189,248,0.5) 45%, rgba(167,139,250,0.55) 100%)",
  },
  {
    id: "starfield",
    label: "Starfield Warp",
    bgColor: "#04050B",
    previewCss:
      "radial-gradient(circle at 18% 22%, #fff 0 1.4px, transparent 2.4px), radial-gradient(circle at 78% 18%, #C6F432 0 1.6px, transparent 2.6px), radial-gradient(circle at 52% 60%, #fff 0 1.8px, transparent 2.8px), radial-gradient(circle at 82% 76%, #7DD3FC 0 1.4px, transparent 2.4px)",
  },
  {
    id: "neon-grid",
    label: "Neon Grid",
    bgColor: "#070B0C",
    previewCss:
      "linear-gradient(rgba(198,244,50,0.45) 1px, transparent 1px), linear-gradient(90deg, rgba(198,244,50,0.45) 1px, transparent 1px), radial-gradient(circle at 50% 50%, rgba(198,244,50,0.55), transparent 65%)",
  },
  {
    id: "bubbles",
    label: "Floating Bubbles",
    bgColor: "#06131C",
    previewCss:
      "radial-gradient(circle at 28% 68%, rgba(56,189,248,0.45) 0%, rgba(255,255,255,0.2) 18%, transparent 28%), radial-gradient(circle at 68% 36%, rgba(192,132,252,0.5) 0%, rgba(255,255,255,0.2) 16%, transparent 26%)",
  },
  {
    id: "fireflies",
    label: "Fireflies",
    bgColor: "#090F0B",
    previewCss:
      "radial-gradient(circle at 28% 42%, rgba(250,204,21,0.9) 0%, transparent 18%), radial-gradient(circle at 72% 28%, rgba(198,244,50,0.9) 0%, transparent 20%), radial-gradient(circle at 58% 76%, rgba(251,191,36,0.75) 0%, transparent 20%)",
  },
  {
    id: "matrix-rain",
    label: "Matrix Rain",
    bgColor: "#040A06",
    previewCss:
      "repeating-linear-gradient(90deg, transparent 0px, transparent 8px, rgba(198,244,50,0.45) 9px, transparent 10px), linear-gradient(180deg, transparent, rgba(16,185,129,0.5))",
  },
  {
    id: "magnetic-dots",
    label: "Magnetic Dots",
    bgColor: "#0A0C0F",
    previewCss:
      "radial-gradient(circle at 50% 50%, rgba(198,244,50,0.9) 0 2.5px, transparent 3.5px), radial-gradient(rgba(255,255,255,0.35) 1.2px, transparent 1.2px)",
  },
  {
    id: "liquid-blobs",
    label: "Liquid Mesh",
    bgColor: "#0D0916",
    previewCss:
      "radial-gradient(circle at 24% 30%, rgba(244,114,182,0.8) 0%, transparent 45%), radial-gradient(circle at 78% 70%, rgba(56,189,248,0.8) 0%, transparent 48%), radial-gradient(circle at 55% 20%, rgba(198,244,50,0.55) 0%, transparent 40%)",
  },
  {
    id: "hex-pulse",
    label: "Hex Matrix",
    bgColor: "#080B12",
    previewCss:
      "radial-gradient(circle at 50% 50%, rgba(56,189,248,0.55) 0%, rgba(167,139,250,0.3) 45%, transparent 72%)",
  },
];

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: "aurora",
    label: "Aurora Mesh",
    bgColor: "#090C12",
    cssBackground:
      "radial-gradient(at 15% 20%, rgba(198,244,50,0.28) 0px, transparent 52%), radial-gradient(at 85% 15%, rgba(56,189,248,0.32) 0px, transparent 48%), radial-gradient(at 60% 85%, rgba(167,139,250,0.28) 0px, transparent 52%), linear-gradient(135deg, #090C10 0%, #101829 50%, #090B0E 100%)",
    previewCss:
      "radial-gradient(circle at 18% 25%, rgba(198,244,50,0.85) 0%, transparent 56%), radial-gradient(circle at 82% 22%, rgba(56,189,248,0.9) 0%, transparent 54%), radial-gradient(circle at 55% 88%, rgba(167,139,250,0.8) 0%, transparent 52%)",
  },
  {
    id: "lime-obsidian",
    label: "Lime Obsidian",
    bgColor: "#0A0D0E",
    cssBackground:
      "radial-gradient(circle at 80% 10%, rgba(198,244,50,0.30) 0%, transparent 45%), radial-gradient(circle at 12% 88%, rgba(132,204,22,0.22) 0%, transparent 42%), linear-gradient(160deg, #0A0C0E 0%, #13191D 100%)",
    previewCss:
      "radial-gradient(circle at 82% 18%, rgba(198,244,50,0.9) 0%, transparent 54%), radial-gradient(circle at 18% 85%, rgba(132,204,22,0.65) 0%, transparent 50%)",
  },
  {
    id: "midnight-indigo",
    label: "Midnight Indigo",
    bgColor: "#070B18",
    cssBackground:
      "radial-gradient(at 20% 15%, rgba(99,102,241,0.36) 0px, transparent 50%), radial-gradient(at 80% 80%, rgba(14,165,233,0.30) 0px, transparent 48%), linear-gradient(135deg, #070914 0%, #0F1A34 100%)",
    previewCss:
      "radial-gradient(circle at 22% 22%, rgba(99,102,241,0.95) 0%, transparent 58%), radial-gradient(circle at 82% 80%, rgba(14,165,233,0.85) 0%, transparent 54%)",
  },
  {
    id: "cyber-grid",
    label: "Cyber Grid",
    bgColor: "#080B0E",
    cssBackground:
      "linear-gradient(rgba(198,244,50,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(198,244,50,0.08) 1px, transparent 1px), radial-gradient(circle at 50% 0%, rgba(198,244,50,0.22), transparent 60%)",
    previewCss:
      "linear-gradient(rgba(198,244,50,0.36) 1px, transparent 1px), linear-gradient(90deg, rgba(198,244,50,0.36) 1px, transparent 1px), radial-gradient(circle at 50% 0%, rgba(198,244,50,0.42), transparent 72%)",
  },
  {
    id: "ember-dusk",
    label: "Ember Dusk",
    bgColor: "#110B12",
    cssBackground:
      "radial-gradient(at 15% 80%, rgba(251,146,60,0.30) 0px, transparent 50%), radial-gradient(at 85% 20%, rgba(244,114,182,0.28) 0px, transparent 48%), linear-gradient(145deg, #0E0B10 0%, #1C121B 100%)",
    previewCss:
      "radial-gradient(circle at 18% 82%, rgba(251,146,60,0.92) 0%, transparent 56%), radial-gradient(circle at 82% 20%, rgba(244,114,182,0.9) 0%, transparent 54%)",
  },
];

const STORAGE_KEY = "mecotab_wallpaper_prefs";
const EVENT_NAME = "mecotab-wallpaper-updated";

export const DEFAULT_WALLPAPER_PREFS: WallpaperPrefs = {
  mode: "none",
  presetId: "aurora",
  liveBgId: "water-ripples",
  imageUrl: "",
  blurPx: 0,
  dimOpacity: 0.25,
  fit: "cover",
};

const VALID_LIVE_IDS = new Set<string>(LIVE_BACKGROUNDS.map((b) => b.id));

export function getWallpaperPrefs(): WallpaperPrefs {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WALLPAPER_PREFS;
    const parsed = JSON.parse(raw) as Partial<WallpaperPrefs>;
    const mode =
      parsed.mode === "preset" || parsed.mode === "live" || parsed.mode === "image"
        ? parsed.mode
        : "none";
    return {
      mode,
      presetId: typeof parsed.presetId === "string" ? parsed.presetId : "aurora",
      liveBgId:
        typeof parsed.liveBgId === "string" && VALID_LIVE_IDS.has(parsed.liveBgId)
          ? (parsed.liveBgId as LiveBackgroundId)
          : "water-ripples",
      imageUrl: typeof parsed.imageUrl === "string" ? parsed.imageUrl : "",
      blurPx: typeof parsed.blurPx === "number" ? Math.max(0, Math.min(24, parsed.blurPx)) : 0,
      dimOpacity:
        typeof parsed.dimOpacity === "number" ? Math.max(0, Math.min(0.85, parsed.dimOpacity)) : 0.25,
      fit: parsed.fit === "contain" || parsed.fit === "repeat" ? parsed.fit : "cover",
    };
  } catch {
    return DEFAULT_WALLPAPER_PREFS;
  }
}

export function saveWallpaperPrefs(next: WallpaperPrefs): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent(EVENT_NAME));
  } catch {
    // Ignore storage quota errors
  }
}

export function subscribeWallpaper(cb: () => void): () => void {
  window.addEventListener(EVENT_NAME, cb);
  return () => window.removeEventListener(EVENT_NAME, cb);
}

/**
 * Compresses an uploaded image to max 1600px JPEG so it stores cleanly inside localStorage.
 */
export function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read image file."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Invalid image format."));
      img.onload = () => {
        const maxDim = 1600;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
