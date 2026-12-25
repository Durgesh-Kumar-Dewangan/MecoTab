import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  BookOpen,
  Briefcase,
  Code2,
  Compass,
  Copy,
  CornerDownLeft,
  FileCode2,
  GraduationCap,
  History,
  Layers,
  Mail,
  Search,
  Share2,
  SlidersHorizontal,
  StickyNote,
  User,
  Wind,
  X,
} from "lucide-react";
import { PrimaryHub } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import { exportStaticPortfolioHtml } from "../../utils/portfolioHtmlExporter";
import { AutofillPersona, setAutofillPersona } from "../../utils/autofillPersona";

type PaletteFilter = "ALL" | "ACTIONS" | "NAVIGATE" | "COPY" | "JOBS" | "DOCS";

interface CommandItem {
  id: string;
  group: string;
  filterKey: Exclude<PaletteFilter, "ALL">;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  run: () => void;
}

const FILTER_TABS: Array<{ id: PaletteFilter; label: string }> = [
  { id: "ALL", label: "All" },
  { id: "ACTIONS", label: "Actions" },
  { id: "NAVIGATE", label: "Navigate" },
  { id: "COPY", label: "Profile" },
  { id: "JOBS", label: "Jobs" },
  { id: "DOCS", label: "Dev & Docs" },
];

export const CommandPaletteModal: React.FC = () => {
  const {
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    setCurrentHub,
    setShowSetupScreen,
    setIsQuickCaptureOpen,
    setIsZenMode,
    openLatexResumeBuilder,
    createTimeMachineCheckpoint,
    exportCompletePlatformSnapshot,
    profile,
    proofSnippets,
    appliedRecords,
    pdfDocuments,
    devFolders,
    dsaProblems,
    textMacros,
    incrementMacroUse,
    launchMorningRoutine,
    openPdfDocument,
    notifyStatus,
  } = useNexus();

  const [query, setQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<PaletteFilter>("ALL");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isCommandPaletteOpen) {
      setQuery("");
      setActiveFilter("ALL");
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isCommandPaletteOpen]);

  const allItems = useMemo<CommandItem[]>(() => {
    const switchPersona = (mode: AutofillPersona, label: string) => {
      setAutofillPersona(mode);
      notifyStatus(`Autofill mode switched to ${label}`);
    };

    const items: CommandItem[] = [
      // Quick Actions
      {
        id: "act_persona_dev",
        group: "Autofill Mode",
        filterKey: "ACTIONS",
        title: "Autofill Mode: Developer",
        subtitle: "Prioritize GitHub, Portfolio, skills & engineering bio",
        icon: <Code2 className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />,
        run: () => switchPersona("DEVELOPER", "Developer"),
      },
      {
        id: "act_persona_student",
        group: "Autofill Mode",
        filterKey: "ACTIONS",
        title: "Autofill Mode: Student",
        subtitle: "Prioritize college, degree, CGPA, grad year & family details",
        icon: <GraduationCap className="w-4 h-4 text-sky-500" />,
        run: () => switchPersona("STUDENT", "Student"),
      },
      {
        id: "act_persona_job",
        group: "Autofill Mode",
        filterKey: "ACTIONS",
        title: "Autofill Mode: Professional Job",
        subtitle: "Prioritize LinkedIn, role, experience, CTC & cover note",
        icon: <Briefcase className="w-4 h-4 text-violet-500" />,
        run: () => switchPersona("PROFESSIONAL", "Professional Job"),
      },
      {
        id: "act_persona_all",
        group: "Autofill Mode",
        filterKey: "ACTIONS",
        title: "Autofill Mode: All Fields",
        subtitle: "Smart balanced autofill across your entire profile",
        icon: <Layers className="w-4 h-4 text-[#757B82]" />,
        run: () => switchPersona("ALL", "All Fields"),
      },
      {
        id: "act_zen",
        group: "Quick Actions",
        filterKey: "ACTIONS",
        title: "Enter Zen Focus Mode",
        subtitle: "Fullscreen timer and ambient focus audio",
        icon: <Wind className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />,
        run: () => setIsZenMode(true),
      },
      {
        id: "act_routine",
        group: "Quick Actions",
        filterKey: "ACTIONS",
        title: "Launch Morning Routine Tabs",
        subtitle: "Open your daily workspace stack",
        icon: <Briefcase className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />,
        run: () => launchMorningRoutine(),
      },
      {
        id: "act_scratch",
        group: "Quick Actions",
        filterKey: "ACTIONS",
        title: "Open Quick-Capture Scratchpad",
        subtitle: "Save links, snippets, and interview notes",
        icon: <StickyNote className="w-4 h-4 text-amber-500" />,
        run: () => setIsQuickCaptureOpen(true),
      },
      {
        id: "act_latex",
        group: "Quick Actions",
        filterKey: "ACTIONS",
        title: "Open LaTeX Resume PDF Builder",
        subtitle: "Export ATS-friendly tailored resume",
        icon: <FileCode2 className="w-4 h-4 text-sky-500" />,
        run: () => openLatexResumeBuilder(),
      },
      {
        id: "act_checkpoint",
        group: "Quick Actions",
        filterKey: "ACTIONS",
        title: "Save Time-Machine Checkpoint",
        subtitle: "Create an instant local restore point",
        icon: <History className="w-4 h-4 text-emerald-500" />,
        run: () => void createTimeMachineCheckpoint("Command Palette Checkpoint", "MANUAL"),
      },
      {
        id: "act_portfolio",
        group: "Quick Actions",
        filterKey: "ACTIONS",
        title: "Export Static Portfolio HTML",
        subtitle: "Download standalone index.html site",
        icon: <Share2 className="w-4 h-4 text-pink-500" />,
        run: () => {
          const fileName = exportStaticPortfolioHtml(profile, proofSnippets);
          notifyStatus(`Exported static portfolio (${fileName})`);
        },
      },
      {
        id: "act_snap",
        group: "Quick Actions",
        filterKey: "ACTIONS",
        title: "Download Full Local Snapshot (.json)",
        subtitle: "Backup all local workspace data",
        icon: <Archive className="w-4 h-4 text-[#757B82]" />,
        run: () => exportCompletePlatformSnapshot(),
      },
      {
        id: "act_settings",
        group: "Quick Actions",
        filterKey: "ACTIONS",
        title: "Open Settings & Shortcuts",
        subtitle: "Theme, wallpaper, AI models, sync & keybindings",
        icon: <SlidersHorizontal className="w-4 h-4 text-[#757B82]" />,
        run: () => setShowSetupScreen(true),
      },

      // Navigate
      {
        id: "nav_ws",
        group: "Navigate",
        filterKey: "NAVIGATE",
        title: "Workspace Hub",
        subtitle: "Multi-pane portals, vault & autofill",
        icon: <Briefcase className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.WORKSPACE),
      },
      {
        id: "nav_jobs",
        group: "Navigate",
        filterKey: "NAVIGATE",
        title: "Job Scout & Tracker",
        subtitle: "Listings, applied pipeline, offers & mock interviews",
        icon: <Compass className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.JOB_SCOUT),
      },
      {
        id: "nav_dev",
        group: "Navigate",
        filterKey: "NAVIGATE",
        title: "Developer & DSA Tracker",
        subtitle: "Code folders, languages, books & DSA problems",
        icon: <Code2 className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.CODOLIO),
      },
      {
        id: "nav_social",
        group: "Navigate",
        filterKey: "NAVIGATE",
        title: "Social Hub",
        subtitle: "Drafts & post publisher",
        icon: <Share2 className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.SOCIAL),
      },
      {
        id: "nav_gmail",
        group: "Navigate",
        filterKey: "NAVIGATE",
        title: "Gmail Alerts Hub",
        subtitle: "Inbox signals & recruiter replies",
        icon: <Mail className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.GMAIL),
      },
      {
        id: "nav_pdf",
        group: "Navigate",
        filterKey: "NAVIGATE",
        title: "Study PDF Library",
        subtitle: "Read PDFs, flashcards & focus timer",
        icon: <BookOpen className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.STUDY_PDF),
      },
      {
        id: "nav_prof",
        group: "Navigate",
        filterKey: "NAVIGATE",
        title: "Profile & Vault",
        subtitle: "Identity, resume, links & QR vCard",
        icon: <User className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.PROFILE),
      },
    ];

    // Profile 1-click Copy fields
    const copyFields = [
      { label: "Full Name", value: profile.fullName },
      { label: "Email", value: profile.email },
      { label: "Phone", value: profile.phone },
      { label: "Location", value: profile.location },
      { label: "LinkedIn URL", value: profile.linkedinUrl },
      { label: "Portfolio URL", value: profile.portfolioUrl },
      {
        label: "GitHub URL",
        value: profile.githubHandle
          ? profile.githubHandle.startsWith("http")
            ? profile.githubHandle
            : `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
          : "",
      },
      { label: "Skills CSV", value: profile.skillsCsv },
    ];
    copyFields.forEach((f) => {
      if (!f.value) return;
      items.push({
        id: `copy_${f.label}`,
        group: "1-Click Copy",
        filterKey: "COPY",
        title: `Copy ${f.label}`,
        subtitle: f.value,
        icon: <Copy className="w-4 h-4" />,
        run: () => {
          void navigator.clipboard.writeText(f.value);
          notifyStatus(`Copied ${f.label}`);
        },
      });
    });

    // Custom Autofill Columns
    (profile.customColumns || []).forEach((c) => {
      if (!c.columnTitle || !c.value) return;
      items.push({
        id: `col_${c.id}`,
        group: "1-Click Copy",
        filterKey: "COPY",
        title: c.columnTitle,
        subtitle: c.value,
        icon: <Copy className="w-4 h-4" />,
        run: () => {
          void navigator.clipboard.writeText(c.value);
          notifyStatus(`Copied ${c.columnTitle}`);
        },
      });
    });

    // Proof Snippets
    proofSnippets.forEach((sn) => {
      items.push({
        id: `snip_${sn.id}`,
        group: "Proof Snippets",
        filterKey: "COPY",
        title: `${sn.sourcePlatform}: ${sn.metricHighlight || "Proof"}`,
        subtitle: sn.summary.slice(0, 90),
        icon: <Copy className="w-4 h-4" />,
        run: () => {
          void navigator.clipboard.writeText(sn.summary);
          notifyStatus("Copied proof snippet");
        },
      });
    });

    // Text Macros
    textMacros.forEach((m) => {
      items.push({
        id: `mac_${m.id}`,
        group: "Text Macros",
        filterKey: "COPY",
        title: `${m.trigger} — ${m.title}`,
        subtitle: m.body.slice(0, 90),
        icon: <Copy className="w-4 h-4 text-[#5D7E00] dark:text-[#C6F432]" />,
        run: () => {
          void navigator.clipboard.writeText(m.body);
          incrementMacroUse(m.id);
          notifyStatus(`Copied macro ${m.trigger}`);
        },
      });
    });

    // Applied Jobs
    appliedRecords.forEach((rec) => {
      items.push({
        id: `job_${rec.id}`,
        group: "Applied Jobs",
        filterKey: "JOBS",
        title: `${rec.company} — ${rec.title}`,
        subtitle: `${rec.responseStatus} • ${rec.platformName} • ${rec.dateLabel}`,
        icon: <Compass className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.JOB_SCOUT),
      });
    });

    // Study PDFs
    pdfDocuments.forEach((doc) => {
      items.push({
        id: `pdf_${doc.id}`,
        group: "Study PDFs",
        filterKey: "DOCS",
        title: doc.title,
        subtitle: `${doc.author || "PDF"} • ${doc.pageCount} pages`,
        icon: <BookOpen className="w-4 h-4" />,
        run: () => {
          setCurrentHub(PrimaryHub.STUDY_PDF);
          openPdfDocument(doc);
        },
      });
    });

    // Dev Folders
    devFolders.forEach((fd) => {
      items.push({
        id: `dev_${fd.id}`,
        group: "Dev Folders",
        filterKey: "DOCS",
        title: fd.name,
        subtitle: `${fd.languageName} • ${fd.files.length} files`,
        icon: <Code2 className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.CODOLIO),
      });
    });

    // DSA Problems
    dsaProblems.forEach((prob) => {
      items.push({
        id: `dsa_${prob.id}`,
        group: "DSA Problems",
        filterKey: "DOCS",
        title: `${prob.title} (${prob.difficulty})`,
        subtitle: `${prob.pattern} • ${prob.platform}`,
        icon: <Code2 className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.CODOLIO),
      });
    });

    return items;
  }, [
    appliedRecords,
    createTimeMachineCheckpoint,
    devFolders,
    dsaProblems,
    exportCompletePlatformSnapshot,
    incrementMacroUse,
    launchMorningRoutine,
    notifyStatus,
    openLatexResumeBuilder,
    openPdfDocument,
    pdfDocuments,
    profile,
    proofSnippets,
    setCurrentHub,
    setIsQuickCaptureOpen,
    setIsZenMode,
    setShowSetupScreen,
    textMacros,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const scoped =
      activeFilter === "ALL"
        ? allItems
        : allItems.filter((it) => it.filterKey === activeFilter);
    if (!q) return scoped.slice(0, activeFilter === "ALL" ? 24 : 40);
    return scoped
      .filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.subtitle.toLowerCase().includes(q) ||
          it.group.toLowerCase().includes(q)
      )
      .slice(0, 36);
  }, [activeFilter, allItems, query]);

  // Group filtered items preserving order while tracking flat index for keyboard nav
  const groupedSections = useMemo(() => {
    const sections: Array<{ group: string; items: Array<{ item: CommandItem; flatIdx: number }> }> = [];
    filtered.forEach((item, flatIdx) => {
      const last = sections[sections.length - 1];
      if (last && last.group === item.group) {
        last.items.push({ item, flatIdx });
      } else {
        sections.push({ group: item.group, items: [{ item, flatIdx }] });
      }
    });
    return sections;
  }, [filtered]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query, activeFilter]);

  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector<HTMLButtonElement>(
      `[data-cmd-idx="${selectedIdx}"]`
    );
    activeEl?.scrollIntoView({ block: "nearest" });
  }, [selectedIdx]);

  if (!isCommandPaletteOpen) return null;

  const execute = (item?: CommandItem) => {
    if (!item) return;
    setIsCommandPaletteOpen(false);
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-sm flex items-start justify-center pt-[8vh] px-3 sm:px-5"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setIsCommandPaletteOpen(false);
      }}
    >
      <div className="w-full max-w-2xl max-h-[80vh] flex flex-col rounded-2xl bg-white dark:bg-[#111419] border border-[#DDE1E6] dark:border-[#262C36] shadow-2xl overflow-hidden">
        {/* Search Input Header */}
        <div className="shrink-0 px-4 py-3 border-b border-[#ECEEF2] dark:border-[#1E232B] flex items-center gap-3">
          <Search className="w-4 h-4 text-[#757B82] dark:text-[#8A929D] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSelectedIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSelectedIdx((i) => Math.max(0, i - 1));
              } else if (e.key === "Enter") {
                e.preventDefault();
                execute(filtered[selectedIdx]);
              } else if (e.key === "Escape") {
                setIsCommandPaletteOpen(false);
              }
            }}
            placeholder="Search commands, autofill mode, profile fields, jobs, PDFs..."
            className="flex-1 bg-transparent outline-none text-[14px] text-[#111315] dark:text-[#F3F5F7] placeholder:text-[#8A929D]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="w-6 h-6 rounded-md bg-[#F0F2F5] dark:bg-[#1C2129] text-[#6C737C] hover:text-[#111315] dark:hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(false)}
            className="h-6 px-2 rounded-md border border-[#E0E3E6] dark:border-[#2A303A] bg-[#F7F8FA] dark:bg-[#1A1F26] text-[10px] font-semibold text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-white cursor-pointer"
          >
            ESC
          </button>
        </div>

        {/* Category Filter Strip */}
        <div className="shrink-0 px-3 py-2 border-b border-[#ECEEF2] dark:border-[#1E232B] flex items-center gap-1 overflow-x-auto no-scrollbar bg-[#FAFBFD] dark:bg-[#0D1014]">
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveFilter(tab.id)}
                className={`shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                  active
                    ? "bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315]"
                    : "text-[#6C737C] dark:text-[#8A929D] hover:bg-[#ECEEF2] dark:hover:bg-[#1A1F26]"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Grouped Results */}
        <div ref={listRef} className="flex-1 overflow-y-auto px-2 py-2 space-y-3">
          {groupedSections.length === 0 ? (
            <div className="py-12 text-center space-y-1">
              <p className="text-[13px] font-medium text-[#111315] dark:text-[#E6E9ED]">
                No matches for "{query}"
              </p>
              <p className="text-[11.5px] text-[#757B82]">
                Try switching the filter tab or searching for a different keyword.
              </p>
            </div>
          ) : (
            groupedSections.map((section) => (
              <div key={section.group} className="space-y-0.5">
                <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-[0.07em] text-[#8A929D]">
                  {section.group}
                </p>
                {section.items.map(({ item, flatIdx }) => {
                  const active = flatIdx === selectedIdx;
                  return (
                    <button
                      key={item.id}
                      data-cmd-idx={flatIdx}
                      type="button"
                      onMouseEnter={() => setSelectedIdx(flatIdx)}
                      onClick={() => execute(item)}
                      className={`relative w-full text-left rounded-xl px-2.5 py-2 flex items-center gap-3 cursor-pointer transition-colors ${
                        active
                          ? "bg-[#F1F4F7] dark:bg-[#1B212A] text-[#111315] dark:text-white"
                          : "text-[#1A1D21] dark:text-[#DCE1E8] hover:bg-[#F6F7F9] dark:hover:bg-[#161B22]"
                      }`}
                    >
                      {active && (
                        <span className="absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-[#C6F432]" />
                      )}
                      <span
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                          active
                            ? "bg-white dark:bg-[#252D38] border border-[#DDE1E6] dark:border-[#323B48] shadow-xs"
                            : "bg-[#F4F5F7] dark:bg-[#171B22] text-[#6C737C] dark:text-[#8A929D]"
                        }`}
                      >
                        {item.icon}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-semibold truncate">{item.title}</p>
                        <p className="text-[11px] text-[#6C737C] dark:text-[#8A929D] truncate">
                          {item.subtitle}
                        </p>
                      </div>
                      {active && (
                        <span className="shrink-0 w-6 h-6 rounded-md bg-white dark:bg-[#252D38] border border-[#DDE1E6] dark:border-[#323B48] flex items-center justify-center text-[#5D7E00] dark:text-[#C6F432]">
                          <CornerDownLeft className="w-3.5 h-3.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Clean Footer */}
        <div className="shrink-0 px-4 py-2 border-t border-[#ECEEF2] dark:border-[#1E232B] bg-[#FAFBFD] dark:bg-[#0D1014] flex items-center justify-between text-[10.5px] text-[#757B82] dark:text-[#8A929D]">
          <span>↑↓ Navigate • Enter Open • Click outside to close</span>
          <span className="tabular-nums">{filtered.length} results</span>
        </div>
      </div>
    </div>
  );
};
