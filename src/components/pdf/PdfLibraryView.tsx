import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookOpen,
  Brain,
  FileUp,
  Flame,
  Folder,
  FolderPlus,
  Pin,
  Search,
  Settings2,
  Trash2,
  X,
} from "lucide-react";
import {
  PDF_SMART_VIEW_LABELS,
  PdfDocumentEntity,
  PdfSmartView,
} from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import { renderPdfDocumentPageToCanvas } from "../../utils/pdfEngine";
import { FlashcardsAndPrepPanel } from "./FlashcardsAndPrepPanel";
import { FocusPomodoroPanel } from "./FocusPomodoroPanel";
import { GeminiEmptyState, OrvionCapsuleButton } from "../BrandAndPrimitives";

type SortMode = "RECENT" | "TITLE" | "PROGRESS";

const PdfThumbnail: React.FC<{ doc: PdfDocumentEntity }> = ({ doc }) => {
  const [thumbUrl, setThumbUrl] = useState<string>("");

  useEffect(() => {
    let active = true;
    if (doc.customCoverUri) {
      setThumbUrl(doc.customCoverUri);
      return;
    }
    const targetPage = Math.max(0, (doc.customCoverPage ?? 1) - 1);
    void renderPdfDocumentPageToCanvas(doc, targetPage, 220).then((canvas) => {
      if (active) {
        setThumbUrl(canvas.toDataURL("image/png"));
      }
    });
    return () => {
      active = false;
    };
  }, [doc]);

  return (
    <div className="w-[72px] h-[96px] rounded-xl overflow-hidden border border-[#E0E3E6] dark:border-[#2A313C] bg-[#F4F5F7] dark:bg-[#1B2028] shrink-0 flex items-center justify-center shadow-xs">
      {thumbUrl ? (
        <img src={thumbUrl} alt={doc.title} className="w-full h-full object-cover" />
      ) : (
        <BookOpen className="w-5 h-5 text-[#8A929D]" />
      )}
    </div>
  );
};

export const PdfLibraryView: React.FC = () => {
  const {
    pdfFolders,
    pdfDocuments,
    flashcards,
    pdfSearchQuery,
    setPdfSearchQuery,
    selectedFolderId,
    setSelectedFolderId,
    pdfSmartView,
    setPdfSmartView,
    openPdfDocument,
    importPdfFile,
    createPdfFolder,
    updatePdfMetadata,
    resetCustomCover,
    deletePdfDocument,
  } = useNexus();

  const [studyMode, setStudyMode] = useState<"LIBRARY" | "FLASHCARDS" | "FOCUS">("LIBRARY");
  const [sortMode, setSortMode] = useState<SortMode>("RECENT");
  const dueFlashcardCount = useMemo(
    () => flashcards.filter((c) => c.nextReviewAt <= Date.now()).length,
    [flashcards]
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [folderParentId, setFolderParentId] = useState<string | null>(null);
  const [inspectingDoc, setInspectingDoc] = useState<PdfDocumentEntity | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (inspectingDoc) setInspectingDoc(null);
        else if (showNewFolder) setShowNewFolder(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inspectingDoc, showNewFolder]);

  const visibleDocs = useMemo(() => {
    const q = pdfSearchQuery.trim().toLowerCase();
    const filtered = pdfDocuments.filter((doc) => {
      if (selectedFolderId && doc.folderId !== selectedFolderId) return false;
      if (
        q &&
        !doc.title.toLowerCase().includes(q) &&
        !doc.author.toLowerCase().includes(q) &&
        !doc.tagsCsv.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (pdfSmartView === PdfSmartView.PINNED && !doc.isPinned) return false;
      if (pdfSmartView === PdfSmartView.UNLABELED && doc.tagsCsv.trim().length > 0) return false;
      if (
        pdfSmartView === PdfSmartView.CUSTOM_COVER &&
        !doc.customCoverUri &&
        doc.customCoverPage === null
      ) {
        return false;
      }
      return true;
    });

    const sorted = [...filtered];
    if (sortMode === "TITLE") {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortMode === "PROGRESS") {
      sorted.sort((a, b) => {
        const pa = (a.currentPage + 1) / Math.max(1, a.pageCount);
        const pb = (b.currentPage + 1) / Math.max(1, b.pageCount);
        return pb - pa;
      });
    } else if (pdfSmartView === PdfSmartView.RECENT || sortMode === "RECENT") {
      sorted.sort((a, b) => (Number(b.isPinned) - Number(a.isPinned)) || ((b.lastReadAt || 0) - (a.lastReadAt || 0)));
    }
    return sorted;
  }, [pdfDocuments, pdfSearchQuery, pdfSmartView, selectedFolderId, sortMode]);

  const stats = useMemo(() => {
    const total = pdfDocuments.length;
    const pinned = pdfDocuments.filter((d) => d.isPinned).length;
    const pinnedPct = total ? Math.round((pinned / total) * 100) : 0;
    const avgProgress = total
      ? Math.round(
          pdfDocuments.reduce(
            (sum, d) => sum + ((d.currentPage + 1) / Math.max(1, d.pageCount)) * 100,
            0
          ) / total
        )
      : 0;
    return { total, pinned, pinnedPct, avgProgress };
  }, [pdfDocuments]);

  return (
    <div className="space-y-4">
      {/* Clean Modern Header Card */}
      <div className="rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[19px] font-bold tracking-tight text-[#111315] dark:text-[#F3F5F7]">
              Study PDF Library
            </h2>
            <p className="text-[12.5px] text-[#6C737C] dark:text-[#8A929D] mt-0.5">
              Organize study guides, read in single, spread, or scroll view, and annotate pages locally.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept="application/pdf"
              className="hidden"
              onChange={async (e) => {
                const files = Array.from(e.target.files ?? []);
                e.currentTarget.value = "";
                for (const file of files) {
                  await importPdfFile(file);
                }
              }}
            />
            <button
              type="button"
              onClick={() => setShowNewFolder(true)}
              className="h-9 px-3.5 rounded-xl bg-[#F2F4F7] dark:bg-[#1E242C] hover:bg-[#E7EAEF] dark:hover:bg-[#272F39] text-[#111315] dark:text-[#F3F5F7] border border-[#E3E6EA] dark:border-[#2B333E] text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>New Folder</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-3.5 rounded-xl bg-[#C6F432] hover:bg-[#D5FA62] text-[#111315] text-[12px] font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileUp className="w-3.5 h-3.5" />
              <span>Import PDF</span>
            </button>
          </div>
        </div>

        {/* 3 Compact Stat Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[#F7F8FA] dark:bg-[#1A1F26] border border-[#E8EAEE] dark:border-[#242B35] px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-[#6C737C] dark:text-[#8A929D]">Documents</p>
              <p className="text-[20px] font-bold text-[#111315] dark:text-[#F3F5F7] tabular-nums leading-tight">
                {stats.total}
              </p>
            </div>
            <span className="w-8 h-8 rounded-lg bg-white dark:bg-[#12161B] border border-[#E3E6EA] dark:border-[#262D37] flex items-center justify-center text-[#5E656D] dark:text-[#A4ACB6]">
              <BookOpen className="w-4 h-4" />
            </span>
          </div>

          <div className="rounded-xl bg-[#F7F8FA] dark:bg-[#1A1F26] border border-[#E8EAEE] dark:border-[#242B35] px-3.5 py-2.5 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[11px] font-medium text-[#6C737C] dark:text-[#8A929D]">Pinned</p>
              <p className="text-[13px] font-bold text-[#111315] dark:text-[#F3F5F7] tabular-nums">
                {stats.pinned}/{stats.total} ({stats.pinnedPct}%)
              </p>
            </div>
            <div className="h-1.5 rounded-full bg-[#E3E6EA] dark:bg-[#262D37] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#C6F432] transition-all"
                style={{ width: `${stats.pinnedPct}%` }}
              />
            </div>
          </div>

          <div className="rounded-xl bg-[#F7F8FA] dark:bg-[#1A1F26] border border-[#E8EAEE] dark:border-[#242B35] px-3.5 py-2.5 space-y-1.5">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[11px] font-medium text-[#6C737C] dark:text-[#8A929D]">Avg Progress</p>
              <p className="text-[13px] font-bold text-[#111315] dark:text-[#F3F5F7] tabular-nums">
                {stats.avgProgress}%
              </p>
            </div>
            <div className="h-1.5 rounded-full bg-[#E3E6EA] dark:bg-[#262D37] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#111315] dark:bg-[#C6F432] transition-all"
                style={{ width: `${stats.avgProgress}%` }}
              />
            </div>
          </div>
        </div>

        {/* Clean Segmented Mode Switcher */}
        <div className="inline-flex items-center p-1 rounded-xl bg-[#F0F2F5] dark:bg-[#1B2028] border border-[#E3E6EA] dark:border-[#262D37] gap-0.5 flex-wrap">
          {(
            [
              { id: "LIBRARY", label: `Library (${pdfDocuments.length})`, icon: <BookOpen className="w-3.5 h-3.5" /> },
              { id: "FLASHCARDS", label: `Flashcards (${dueFlashcardCount} due)`, icon: <Brain className="w-3.5 h-3.5" /> },
              { id: "FOCUS", label: "Focus Timer", icon: <Flame className="w-3.5 h-3.5" /> },
            ] as const
          ).map((item) => {
            const active = studyMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setStudyMode(item.id)}
                className={`px-3 py-1.5 rounded-lg text-[12px] font-semibold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  active
                    ? "bg-white dark:bg-[#2A323D] text-[#111315] dark:text-white shadow-xs"
                    : "text-[#6C737C] dark:text-[#8A929D] hover:text-[#111315] dark:hover:text-white"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {studyMode === "FLASHCARDS" ? (
        <FlashcardsAndPrepPanel />
      ) : studyMode === "FOCUS" ? (
        <FocusPomodoroPanel />
      ) : (
        <>
          {/* Search + Sort Bar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex-1 min-w-[220px] h-10 rounded-xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] px-3 flex items-center gap-2 focus-within:border-[#C6F432]">
              <Search className="w-4 h-4 text-[#8A929D] shrink-0" />
              <input
                type="text"
                value={pdfSearchQuery}
                onChange={(e) => setPdfSearchQuery(e.target.value)}
                placeholder="Search PDFs by title, author, or tag..."
                className="flex-1 bg-transparent text-[13px] text-[#111315] dark:text-[#F3F5F7] placeholder:text-[#8A929D] focus:outline-none"
              />
              {pdfSearchQuery && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setPdfSearchQuery("")}
                  className="text-[#8A929D] hover:text-[#111315] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <select
              value={sortMode}
              onChange={(e) => setSortMode(e.target.value as SortMode)}
              aria-label="Sort PDFs"
              className="h-10 rounded-xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] px-3 text-[12px] font-semibold text-[#111315] dark:text-[#F3F5F7] cursor-pointer focus:outline-none focus:border-[#C6F432]"
            >
              <option value="RECENT">Sort: Pinned &amp; Recent</option>
              <option value="TITLE">Sort: Title (A–Z)</option>
              <option value="PROGRESS">Sort: Progress</option>
            </select>
          </div>

          {/* Unified Smart View + Folder Filter Bar */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {Object.values(PdfSmartView).map((view) => {
                const active = pdfSmartView === view;
                return (
                  <button
                    key={view}
                    type="button"
                    onClick={() => setPdfSmartView(view)}
                    className={`px-3 py-1 rounded-lg text-[11.5px] font-semibold border transition cursor-pointer ${
                      active
                        ? "bg-[#111315] text-white dark:bg-[#C6F432] dark:text-[#111315] border-transparent"
                        : "bg-white dark:bg-[#14171C] text-[#6C737C] dark:text-[#8A929D] border-[#E3E6EA] dark:border-[#242A32] hover:text-[#111315] dark:hover:text-white"
                    }`}
                  >
                    {PDF_SMART_VIEW_LABELS[view]}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedFolderId(null)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-medium border transition cursor-pointer ${
                  selectedFolderId === null
                    ? "bg-[#111315]/10 dark:bg-white/12 text-[#111315] dark:text-white border-[#111315]/20 dark:border-white/20 font-semibold"
                    : "bg-transparent text-[#6C737C] dark:text-[#8A929D] border-[#E3E6EA] dark:border-[#242A32] hover:border-[#C6F432]/60"
                }`}
              >
                <Folder className="w-3 h-3" />
                <span>All Folders</span>
              </button>
              {pdfFolders.map((folder) => {
                const parent = folder.parentId
                  ? pdfFolders.find((p) => p.id === folder.parentId)?.name
                  : null;
                const label = parent ? `${parent} / ${folder.name}` : folder.name;
                const active = selectedFolderId === folder.id;
                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setSelectedFolderId(folder.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-medium border transition cursor-pointer ${
                      active
                        ? "bg-[#111315]/10 dark:bg-white/12 text-[#111315] dark:text-white border-[#111315]/20 dark:border-white/20 font-semibold"
                        : "bg-transparent text-[#6C737C] dark:text-[#8A929D] border-[#E3E6EA] dark:border-[#242A32] hover:border-[#C6F432]/60"
                    }`}
                  >
                    <Folder className="w-3 h-3" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Balanced 3-Column Document Grid */}
          {visibleDocs.length === 0 ? (
            <GeminiEmptyState
              icon={<BookOpen className="w-5 h-5" />}
              title="No PDFs match this view"
              message="Import a PDF from your computer or clear your folder/smart filter."
              action={
                <OrvionCapsuleButton
                  label="Import PDF"
                  filledDark
                  onClick={() => fileInputRef.current?.click()}
                />
              }
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {visibleDocs.map((doc) => {
                const pct = Math.max(
                  4,
                  Math.round(((doc.currentPage + 1) / Math.max(1, doc.pageCount)) * 100)
                );
                const tags = doc.tagsCsv
                  .split(",")
                  .map((t) => t.trim())
                  .filter(Boolean);
                const shownTags = tags.slice(0, 3);
                const extraTags = tags.length - shownTags.length;

                return (
                  <div
                    key={doc.id}
                    onClick={() => openPdfDocument(doc)}
                    className="group rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] hover:border-[#C6F432] p-3.5 flex flex-col justify-between gap-3 cursor-pointer transition-all shadow-xs hover:shadow-md"
                  >
                    <div className="flex gap-3 items-start">
                      <PdfThumbnail doc={doc} />
                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-start justify-between gap-1.5">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              {doc.isPinned && (
                                <Pin className="w-3 h-3 text-[#5D7E00] dark:text-[#C6F432] shrink-0" />
                              )}
                              <h3 className="text-[14.5px] font-semibold text-[#111315] dark:text-[#F3F5F7] line-clamp-2 leading-snug">
                                {doc.title}
                              </h3>
                            </div>
                            <p className="text-[11.5px] text-[#757B82] dark:text-[#8A929D] truncate mt-0.5">
                              {doc.author} • {doc.pageCount} {doc.pageCount === 1 ? "page" : "pages"}
                            </p>
                          </div>
                          <button
                            type="button"
                            title="Inspect metadata"
                            onClick={(e) => {
                              e.stopPropagation();
                              setInspectingDoc(doc);
                            }}
                            className="w-7 h-7 rounded-lg border border-[#E3E6EA] dark:border-[#2A313C] hover:bg-[#F0F2F5] dark:hover:bg-[#222832] flex items-center justify-center text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] shrink-0 cursor-pointer transition-colors"
                          >
                            <Settings2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {shownTags.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1 pt-0.5">
                            {shownTags.map((tag) => (
                              <span
                                key={tag}
                                className="text-[10.5px] font-medium px-2 py-0.5 rounded-md bg-[#F2F4F7] dark:bg-[#1E242C] text-[#555D66] dark:text-[#A8B0BA]"
                              >
                                {tag}
                              </span>
                            ))}
                            {extraTags > 0 && (
                              <span className="text-[10.5px] font-medium text-[#8A929D]">
                                +{extraTags}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1 border-t border-[#F0F2F5] dark:border-[#1E232B]">
                      <div className="flex items-center justify-between text-[11px] text-[#757B82] dark:text-[#8A929D] tabular-nums">
                        <span>
                          Page {doc.currentPage + 1} of {doc.pageCount}
                        </span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#111315] dark:text-[#E6E9ED]">
                          <span>{pct}%</span>
                          <ArrowUpRight className="w-3 h-3 opacity-0 group-hover:opacity-100 text-[#5D7E00] dark:text-[#C6F432] transition-opacity" />
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-[#ECEEF1] dark:bg-[#232830] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#C6F432] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Create Folder Modal */}
      {showNewFolder && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setShowNewFolder(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold">Create Study Folder</h3>
              <button
                type="button"
                onClick={() => setShowNewFolder(false)}
                className="w-8 h-8 rounded-lg border border-[#E3E6EA] dark:border-[#2A313C] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Folder Name</span>
              <input
                type="text"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="e.g. Distributed Systems"
                className="w-full rounded-xl border border-[#E3E6EA] dark:border-[#2A313C] bg-[#F6F7F8] dark:bg-[#1A1F26] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6F432]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Parent Folder</span>
              <select
                value={folderParentId ?? ""}
                onChange={(e) => setFolderParentId(e.target.value || null)}
                className="w-full rounded-xl border border-[#E3E6EA] dark:border-[#2A313C] bg-[#F6F7F8] dark:bg-[#1A1F26] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6F432]"
              >
                <option value="">Top-Level Folder</option>
                {pdfFolders.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex justify-end gap-2">
              <OrvionCapsuleButton label="Cancel" onClick={() => setShowNewFolder(false)} />
              <OrvionCapsuleButton
                label="Create"
                limeFill
                onClick={() => {
                  createPdfFolder(folderName, folderParentId);
                  setFolderName("");
                  setShowNewFolder(false);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Metadata Inspector Modal */}
      {inspectingDoc && (
        <PdfMetadataInspectorModal
          doc={inspectingDoc}
          onClose={() => setInspectingDoc(null)}
          onSave={(updates) => {
            updatePdfMetadata(inspectingDoc, updates);
            setInspectingDoc(null);
          }}
          onResetCover={() => {
            resetCustomCover(inspectingDoc);
            setInspectingDoc(null);
          }}
          onDelete={() => {
            deletePdfDocument(inspectingDoc);
            setInspectingDoc(null);
          }}
        />
      )}
    </div>
  );
};

const PdfMetadataInspectorModal: React.FC<{
  doc: PdfDocumentEntity;
  onClose: () => void;
  onSave: (updates: {
    title: string;
    author: string;
    tagsCsv: string;
    folderId: string | null;
    isPinned: boolean;
    customCoverUri: string;
    customCoverPage: number | null;
  }) => void;
  onResetCover: () => void;
  onDelete: () => void;
}> = ({ doc, onClose, onSave, onResetCover, onDelete }) => {
  const { pdfFolders } = useNexus();
  const [title, setTitle] = useState(doc.title);
  const [author, setAuthor] = useState(doc.author);
  const [tagsCsv, setTagsCsv] = useState(doc.tagsCsv);
  const [folderId, setFolderId] = useState<string | null>(doc.folderId);
  const [isPinned, setIsPinned] = useState(doc.isPinned);
  const [customCoverUri, setCustomCoverUri] = useState(doc.customCoverUri);
  const [customCoverPageText, setCustomCoverPageText] = useState(
    doc.customCoverPage ? String(doc.customCoverPage) : ""
  );

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#14171C] border border-[#E3E6EA] dark:border-[#242A32] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[16px] font-bold">PDF Metadata &amp; Cover</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg border border-[#E3E6EA] dark:border-[#2A313C] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E3E6EA] dark:border-[#2A313C] bg-[#F6F7F8] dark:bg-[#1A1F26] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6F432]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Author</span>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full rounded-xl border border-[#E3E6EA] dark:border-[#2A313C] bg-[#F6F7F8] dark:bg-[#1A1F26] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6F432]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Tags (CSV)</span>
            <input
              type="text"
              value={tagsCsv}
              onChange={(e) => setTagsCsv(e.target.value)}
              className="w-full rounded-xl border border-[#E3E6EA] dark:border-[#2A313C] bg-[#F6F7F8] dark:bg-[#1A1F26] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6F432]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">Folder</span>
            <select
              value={folderId ?? ""}
              onChange={(e) => setFolderId(e.target.value || null)}
              className="w-full rounded-xl border border-[#E3E6EA] dark:border-[#2A313C] bg-[#F6F7F8] dark:bg-[#1A1F26] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6F432]"
            >
              <option value="">Unfiled</option>
              {pdfFolders.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[11px] font-medium text-[#757B82] dark:text-[#98A0AA]">
              Cover Page # (1..{doc.pageCount})
            </span>
            <input
              type="number"
              min={1}
              max={doc.pageCount}
              value={customCoverPageText}
              onChange={(e) => setCustomCoverPageText(e.target.value)}
              className="w-full rounded-xl border border-[#E3E6EA] dark:border-[#2A313C] bg-[#F6F7F8] dark:bg-[#1A1F26] px-3 py-2 text-[13px] focus:outline-none focus:border-[#C6F432]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
              className="accent-[#C6F432]"
            />
            Pin to top of library
          </label>
          <label className="text-[12px] font-semibold px-3 py-1.5 rounded-xl border border-[#E3E6EA] dark:border-[#2A313C] hover:border-[#C6F432] cursor-pointer">
            Upload Cover Image
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (!file) return;
                const reader = new FileReader();
                reader.onload = () => {
                  if (typeof reader.result === "string") {
                    setCustomCoverUri(reader.result);
                  }
                };
                reader.readAsDataURL(file);
              }}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E3E6EA] dark:border-[#242A32]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#DC2626] px-2.5 py-1.5 rounded-xl hover:bg-[#FEECEC] dark:hover:bg-[#38191B] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
            <OrvionCapsuleButton label="Reset Pg 1" onClick={onResetCover} />
          </div>
          <OrvionCapsuleButton
            label="Save Changes"
            limeFill
            onClick={() => {
              const parsedPage = Number.parseInt(customCoverPageText, 10);
              onSave({
                title,
                author,
                tagsCsv,
                folderId,
                isPinned,
                customCoverUri,
                customCoverPage:
                  Number.isFinite(parsedPage) && parsedPage >= 1 && parsedPage <= doc.pageCount
                    ? parsedPage
                    : null,
              });
            }}
          />
        </div>
      </div>
    </div>
  );
};
