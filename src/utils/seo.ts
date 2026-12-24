/**
 * Injects a dynamic canonical URL on standard web origins (skipped inside chrome-extension://).
 */
export function applyDynamicCanonicalUrl(): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (window.location.protocol !== "https:" && window.location.protocol !== "http:") return;
  try {
    const href = `${window.location.origin}${window.location.pathname}`;
    let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!link) {
      link = document.createElement("link");
      link.rel = "canonical";
      document.head.appendChild(link);
    }
    link.href = href;
  } catch {
    // Ignore restricted DOM environments
  }
}
