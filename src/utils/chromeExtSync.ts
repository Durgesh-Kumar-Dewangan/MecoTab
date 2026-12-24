import { CandidateProfileEntity } from "../types/nexus";

interface ChromeStorageLike {
  local?: {
    set?: (items: Record<string, unknown>) => void | Promise<void>;
  };
}

interface ChromeRuntimeGlobal {
  storage?: ChromeStorageLike;
}

/**
 * Mirrors Candidate Profile & Custom Autofill Columns into chrome.storage.local
 * when ZaQDesk runs inside the unpacked Chrome Extension so the popup,
 * right-click context menu, and content script can 1-click autofill real web pages.
 */
export function syncProfileToChromeExtension(profile: CandidateProfileEntity): void {
  try {
    const chromeApi = (globalThis as { chrome?: ChromeRuntimeGlobal }).chrome;
    const setFn = chromeApi?.storage?.local?.set;
    if (typeof setFn !== "function") return;

    const githubUrl = profile.githubHandle
      ? profile.githubHandle.startsWith("http")
        ? profile.githubHandle
        : `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
      : "";

    void setFn({
      zaqdesk_autofill_profile: {
        fullName: profile.fullName || "",
        email: profile.email || "",
        phone: profile.phone || "",
        location: profile.location || "",
        headline: profile.headline || "",
        summary: profile.summary || "",
        skillsCsv: profile.skillsCsv || "",
        portfolioUrl: profile.portfolioUrl || "",
        githubUrl,
        githubHandle: profile.githubHandle || "",
        linkedinUrl: profile.linkedinUrl || "",
        customColumns: (profile.customColumns || [])
          .filter((c) => c.selectedForFill !== false && c.columnTitle && c.value)
          .map((c) => ({
            id: c.id,
            title: c.columnTitle,
            value: c.value,
          })),
        updatedAt: Date.now(),
      },
    });
  } catch {
    // Non-extension context or restricted storage
  }
}
