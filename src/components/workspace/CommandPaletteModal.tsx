import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  BookOpen,
  Briefcase,
  Code2,
  Compass,
  Copy,
  FileCode2,
  History,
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

interface CommandItem {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  run: () => void;
}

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
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isCommandPaletteOpen) {
      setQuery("");
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [isCommandPaletteOpen]);

  const allItems = useMemo<CommandItem[]>(() => {
    const items: CommandItem[] = [
      // Quick Actions
      {
        id: "act_zen",
        group: "Actions",
        title: "Enter Zen Focus Mode",
        subtitle: "Fullscreen distraction-free timer + ambient audio",
        icon: <Wind className="w-4 h-4 text-[#C6F432]" />,
        run: () => setIsZenMode(true),
      },
      {
        id: "act_routine",
        group: "Actions",
        title: "Launch Morning Routine Tabs",
        subtitle: "Open your daily stack in the workspace browser",
        icon: <Briefcase className="w-4 h-4 text-[#C6F432]" />,
        run: () => launchMorningRoutine(),
      },
      {
        id: "act_scratch",
        group: "Actions",
        title: "Open Quick-Capture Scratchpad",
        subtitle: "Jot down links, snippets & interview thoughts",
        icon: <StickyNote className="w-4 h-4 text-[#C6F432]" />,
        run: () => setIsQuickCaptureOpen(true),
      },
      {
        id: "act_latex",
        group: "Actions",
        title: "Open LaTeX Resume PDF Builder",
        subtitle: "Export ATS-friendly role-specific resume",
        icon: <FileCode2 className="w-4 h-4 text-[#C6F432]" />,
        run: () => openLatexResumeBuilder(),
      },
      {
        id: "act_checkpoint",
        group: "Actions",
        title: "Save Time-Machine Checkpoint Now",
        subtitle: "Capture instant IndexedDB restore point",
        icon: <History className="w-4 h-4 text-[#C6F432]" />,
        run: () => void createTimeMachineCheckpoint("Command Palette Checkpoint", "MANUAL"),
      },
      {
        id: "act_portfolio",
        group: "Actions",
        title: "Export Static Portfolio HTML",
        subtitle: "Download standalone index.html site",
        icon: <Share2 className="w-4 h-4 text-[#C6F432]" />,
        run: () => {
          const fileName = exportStaticPortfolioHtml(profile, proofSnippets);
          notifyStatus(`Exported static portfolio (${fileName})`);
        },
      },
      {
        id: "act_snap",
        group: "Actions",
        title: "Download Full Local Snapshot (.json)",
        subtitle: "Backup all local workspace data",
        icon: <Archive className="w-4 h-4" />,
        run: () => exportCompletePlatformSnapshot(),
      },
      {
        id: "act_settings",
        group: "Actions",
        title: "Open Settings & Keyboard Shortcuts",
        subtitle: "Configure AI, Sync, Extension & Keybindings",
        icon: <SlidersHorizontal className="w-4 h-4" />,
        run: () => setShowSetupScreen(true),
      },

      // Navigation Hubs
      {
        id: "nav_ws",
        group: "Navigate",
        title: "Workspace Hub",
        subtitle: "Multi-pane portals, vault & autofill",
        icon: <Briefcase className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.WORKSPACE),
      },
      {
        id: "nav_jobs",
        group: "Navigate",
        title: "Job Scout, Offers, Analytics & CRM",
        subtitle: "Applied jobs, outreach, ATS heatmap & mock interviews",
        icon: <Compass className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.JOB_SCOUT),
      },
      {
        id: "nav_dev",
        group: "Navigate",
        title: "Developer / Codolio & DSA Tracker",
        subtitle: "Languages, code folders, books & spaced repetition",
        icon: <Code2 className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.CODOLIO),
      },
      {
        id: "nav_social",
        group: "Navigate",
        title: "Social Hub",
        subtitle: "Drafts & publisher",
        icon: <Share2 className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.SOCIAL),
      },
      {
        id: "nav_gmail",
        group: "Navigate",
        title: "Gmail Alerts Hub",
        subtitle: "Inbox signals & recruiter replies",
        icon: <Mail className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.GMAIL),
      },
      {
        id: "nav_pdf",
        group: "Navigate",
        title: "Study PDF Library, Flashcards & Focus Timer",
        subtitle: "Read PDFs, study SRS deck & track streaks",
        icon: <BookOpen className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.STUDY_PDF),
      },
      {
        id: "nav_prof",
        group: "Navigate",
        title: "Candidate Profile & QR vCard",
        subtitle: "Bio, resume, important docs & portfolio export",
        icon: <User className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.PROFILE),
      },
    ];

    // Profile 1-click Copy fields
    const copyFields = [
      { label: "Email", value: profile.email },
      { label: "Phone", value: profile.phone },
      { label: "LinkedIn URL", value: profile.linkedinUrl },
      { label: "Portfolio URL", value: profile.portfolioUrl },
      {
        label: "GitHub URL",
        value: profile.githubHandle
          ? `https://github.com/${profile.githubHandle.replace(/^@/, "")}`
          : "",
      },
      { label: "Skills CSV", value: profile.skillsCsv },
    ];
    copyFields.forEach((f) => {
      if (!f.value) return;
      items.push({
        id: `copy_${f.label}`,
        group: "1-Click Copy",
        title: `Copy ${f.label}`,
        subtitle: f.value,
        icon: <Copy className="w-4 h-4" />,
        run: () => {
          void navigator.clipboard.writeText(f.value);
          notifyStatus(`Copied ${f.label}`);
        },
      });
    });

    // Proof Snippets
    proofSnippets.forEach((sn) => {
      items.push({
        id: `snip_${sn.id}`,
        group: "Proof Snippets",
        title: `${sn.sourcePlatform}: ${sn.metricHighlight || "Proof"}`,
        subtitle: sn.summary.slice(0, 90),
        icon: <Copy className="w-4 h-4" />,
        run: () => {
          void navigator.clipboard.writeText(sn.summary);
          notifyStatus("Copied proof snippet");
        },
      });
    });

    // Applied Jobs
    appliedRecords.forEach((rec) => {
      items.push({
        id: `job_${rec.id}`,
        group: "Applied Jobs",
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
        title: `${prob.title} (${prob.difficulty})`,
        subtitle: `${prob.pattern} • ${prob.platform}`,
        icon: <Code2 className="w-4 h-4" />,
        run: () => setCurrentHub(PrimaryHub.CODOLIO),
      });
    });

    // Text Macros (/intro, /avail, etc.)
    textMacros.forEach((m) => {
      items.push({
        id: `mac_${m.id}`,
        group: "Text Macros",
        title: `${m.trigger} — ${m.title}`,
        subtitle: m.body.slice(0, 90),
        icon: <Copy className="w-4 h-4 text-[#C6F432]" />,
        run: () => {
          void navigator.clipboard.writeText(m.body);
          incrementMacroUse(m.id);
          notifyStatus(`Copied macro ${m.trigger}`);
        },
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
    if (!q) return allItems.slice(0, 24);
    return allItems
      .filter(
        (it) =>
          it.title.toLowerCase().includes(q) ||
          it.subtitle.toLowerCase().includes(q) ||
          it.group.toLowerCase().includes(q)
      )
      .slice(0, 30);
  }, [allItems, query]);

  useEffect(() => {
    setSelectedIdx(0);
  }, [query]);

  if (!isCommandPaletteOpen) return null;

  const execute = (item?: CommandItem) => {
    if (!item) return;
    setIsCommandPaletteOpen(false);
    item.run();
  };

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/55 backdrop-blur-xs flex items-start justify-center pt-[10vh] px-3"
      onClick={() => setIsCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-xl rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2.5 px-4 py-3 border-b border-[#E0E3E6] dark:border-[#2B313A]">
          <Search className="w-4 h-4 text-[#757B82] shrink-0" />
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
            placeholder="Jump to job, PDF, DSA problem, action, or copy profile field..."
            className="flex-1 bg-transparent outline-none text-[13px] text-[#111315] dark:text-[#F3F5F7]"
          />
          <button
            type="button"
            onClick={() => setIsCommandPaletteOpen(false)}
            className="w-7 h-7 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="max-h-[58vh] overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <p className="text-center text-[12px] text-[#757B82] py-8">
              No matches found for "{query}".
            </p>
          ) : (
            filtered.map((item, idx) => {
              const active = idx === selectedIdx;
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => execute(item)}
                  className={`w-full text-left rounded-xl px-3 py-2 flex items-center gap-3 cursor-pointer transition-colors ${
                    active
                      ? "bg-[#C6F432]/25 dark:bg-[#C6F432]/15 text-[#111315] dark:text-[#F3F5F7]"
                      : "hover:bg-[#F6F7F7] dark:hover:bg-[#1D2126]"
                  }`}
                >
                  <span className="w-8 h-8 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center shrink-0">
                    {item.icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[12px] font-semibold truncate">{item.title}</p>
                    <p className="text-[10px] text-[#757B82] dark:text-[#98A0AA] truncate">
                      {item.subtitle}
                    </p>
                  </div>
                  <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#F6F7F7] dark:bg-[#1D2126] text-[#757B82] shrink-0">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="px-4 py-2 border-t border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-between text-[10px] text-[#757B82]">
          <span>↑↓ Navigate • Enter Run • Esc Close</span>
          <span>Customize keys in Settings → Shortcuts</span>
        </div>
      </div>
    </div>
  );
};
