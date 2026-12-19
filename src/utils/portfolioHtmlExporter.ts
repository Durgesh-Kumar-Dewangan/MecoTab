import { CandidateProfileEntity, ProofSnippetEntity } from "../types/nexus";
import { triggerBlobDownload } from "./zipExporter";

function escapeHtml(text: string): string {
  return (text || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHref(url?: string): string {
  if (!url) return "";
  const trimmed = url.trim();
  if (/^(https?:\/\/|mailto:)/i.test(trimmed)) return escapeHtml(trimmed);
  if (trimmed.includes(".") && !/\s/.test(trimmed)) return `https://${escapeHtml(trimmed)}`;
  return "";
}

export function buildStaticPortfolioHtml(
  profile: CandidateProfileEntity,
  proofSnippets: ProofSnippetEntity[]
): string {
  const fullName = profile.fullName || "Developer Portfolio";
  const headline = profile.headline || "Software Engineer & Builder";
  const summary =
    profile.aiGeneratedSummary ||
    profile.summary ||
    "Passionate engineer building reliable, fast, user-centered software products.";
  const skills = (profile.skillsCsv || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const githubUrl = profile.githubHandle
    ? `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
    : "";
  const linkedinHref = safeHref(profile.linkedinUrl);
  const portfolioHref = safeHref(profile.portfolioUrl);
  const emailHref = profile.email ? `mailto:${escapeHtml(profile.email)}` : "";

  const linksHtml = [
    githubUrl ? `<a class="btn" href="${escapeHtml(githubUrl)}" target="_blank" rel="noopener noreferrer">GitHub</a>` : "",
    linkedinHref ? `<a class="btn" href="${linkedinHref}" target="_blank" rel="noopener noreferrer">LinkedIn</a>` : "",
    portfolioHref ? `<a class="btn" href="${portfolioHref}" target="_blank" rel="noopener noreferrer">Website</a>` : "",
    emailHref ? `<a class="btn primary" href="${emailHref}">Email Me</a>` : "",
  ]
    .filter(Boolean)
    .join("\n        ");

  const skillsHtml = skills
    .map((sk) => `<span class="chip">${escapeHtml(sk)}</span>`)
    .join("\n        ");

  const snippetsHtml = proofSnippets
    .map((sn) => {
      const link = safeHref(sn.url);
      const tags = (sn.tagsCsv || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .map((t) => `<span class="tag">${escapeHtml(t)}</span>`)
        .join("");
      return `
      <article class="card">
        <div class="card-top">
          <span class="source">${escapeHtml(sn.sourcePlatform || "Project")}</span>
          ${sn.metricHighlight ? `<span class="metric">${escapeHtml(sn.metricHighlight)}</span>` : ""}
        </div>
        <p class="snippet-text">${escapeHtml(sn.summary)}</p>
        <div class="card-foot">
          <div class="tags">${tags}</div>
          ${link ? `<a class="link" href="${link}" target="_blank" rel="noopener noreferrer">View →</a>` : ""}
        </div>
      </article>`;
    })
    .join("\n");

  const experienceLines = (profile.experienceSummary || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `<li>${escapeHtml(l.replace(/^[-•*]\s*/, ""))}</li>`)
    .join("\n        ");

  const educationLines = (profile.educationSummary || "")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => `<li>${escapeHtml(l.replace(/^[-•*]\s*/, ""))}</li>`)
    .join("\n        ");

  return `<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(fullName)} — ${escapeHtml(headline)}</title>
  <meta name="description" content="${escapeHtml(summary.slice(0, 155))}" />
  <style>
    :root {
      --bg: #0e1012;
      --surface: #16191d;
      --border: #2b313a;
      --text: #f3f5f7;
      --muted: #98a0aa;
      --accent: #c6f432;
      --accent-ink: #111315;
    }
    [data-theme="light"] {
      --bg: #f3f4f6;
      --surface: #ffffff;
      --border: #e0e3e6;
      --text: #111315;
      --muted: #5f666f;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
      padding: 28px 18px 64px;
    }
    .wrap { max-width: 920px; margin: 0 auto; display: flex; flex-direction: column; gap: 28px; }
    header {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 26px;
      padding: 32px;
      position: relative;
    }
    .theme-btn {
      position: absolute; top: 20px; right: 20px;
      background: transparent; border: 1px solid var(--border); color: var(--text);
      border-radius: 999px; padding: 6px 12px; font-size: 12px; cursor: pointer;
    }
    .kicker {
      display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: 0.08em;
      text-transform: uppercase; background: var(--accent); color: var(--accent-ink);
      border-radius: 999px; padding: 4px 12px; margin-bottom: 14px;
    }
    h1 { font-size: clamp(28px, 5vw, 44px); line-height: 1.1; letter-spacing: -0.02em; }
    .headline { font-size: 18px; color: var(--muted); margin-top: 8px; }
    .loc { font-size: 13px; color: var(--muted); margin-top: 6px; }
    .summary { margin-top: 18px; max-width: 68ch; font-size: 15px; }
    .actions { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 22px; }
    .btn {
      text-decoration: none; color: var(--text); border: 1px solid var(--border);
      border-radius: 999px; padding: 9px 18px; font-size: 13px; font-weight: 600;
      transition: transform .12s ease, border-color .12s ease;
    }
    .btn:hover { transform: translateY(-1px); border-color: var(--accent); }
    .btn.primary { background: var(--accent); color: var(--accent-ink); border-color: transparent; }
    section { display: flex; flex-direction: column; gap: 14px; }
    h2 { font-size: 18px; letter-spacing: -0.01em; }
    .chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .chip {
      background: var(--surface); border: 1px solid var(--border);
      padding: 6px 13px; border-radius: 999px; font-size: 13px; font-weight: 500;
    }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 14px; }
    .card {
      background: var(--surface); border: 1px solid var(--border); border-radius: 22px;
      padding: 20px; display: flex; flex-direction: column; gap: 12px;
    }
    .card-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
    .source { font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--muted); }
    .metric {
      font-size: 11px; font-weight: 700; background: var(--accent); color: var(--accent-ink);
      border-radius: 999px; padding: 2px 10px;
    }
    .snippet-text { font-size: 14px; }
    .card-foot { margin-top: auto; display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .tags { display: flex; flex-wrap: wrap; gap: 6px; }
    .tag { font-size: 11px; color: var(--muted); border: 1px solid var(--border); border-radius: 999px; padding: 2px 8px; }
    .link { color: var(--accent); text-decoration: none; font-size: 13px; font-weight: 600; }
    ul { padding-left: 20px; display: flex; flex-direction: column; gap: 8px; }
    footer { text-align: center; font-size: 12px; color: var(--muted); padding-top: 12px; }
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <button class="theme-btn" id="toggleTheme" type="button">Light Mode</button>
      <span class="kicker">Open to Opportunities</span>
      <h1>${escapeHtml(fullName)}</h1>
      <p class="headline">${escapeHtml(headline)}</p>
      ${profile.location ? `<p class="loc">${escapeHtml(profile.location)}</p>` : ""}
      <p class="summary">${escapeHtml(summary)}</p>
      <div class="actions">
        ${linksHtml}
      </div>
    </header>

    ${skills.length > 0 ? `
    <section>
      <h2>Core Skills</h2>
      <div class="chips">
        ${skillsHtml}
      </div>
    </section>` : ""}

    ${proofSnippets.length > 0 ? `
    <section>
      <h2>Featured Proof & Impact</h2>
      <div class="grid">
        ${snippetsHtml}
      </div>
    </section>` : ""}

    ${(experienceLines || educationLines) ? `
    <div class="grid">
      ${experienceLines ? `
      <section class="card">
        <h2>Experience</h2>
        <ul>
        ${experienceLines}
        </ul>
      </section>` : ""}
      ${educationLines ? `
      <section class="card">
        <h2>Education</h2>
        <ul>
        ${educationLines}
        </ul>
      </section>` : ""}
    </div>` : ""}

    <footer>
      © ${new Date().getFullYear()} ${escapeHtml(fullName)}
    </footer>
  </div>
  <script>
    const btn = document.getElementById("toggleTheme");
    btn.addEventListener("click", () => {
      const root = document.documentElement;
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      btn.textContent = next === "dark" ? "Light Mode" : "Dark Mode";
    });
  </script>
</body>
</html>`;
}

export function exportStaticPortfolioHtml(
  profile: CandidateProfileEntity,
  proofSnippets: ProofSnippetEntity[]
): string {
  const html = buildStaticPortfolioHtml(profile, proofSnippets);
  const slug = (profile.fullName || "portfolio").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  const fileName = `${slug || "portfolio"}_index.html`;
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  triggerBlobDownload(blob, fileName);
  return fileName;
}
