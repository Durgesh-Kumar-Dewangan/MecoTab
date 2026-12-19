import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Brain,
  FileUp,
  Flame,
  Folder,
  FolderPlus,
  Pin,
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
import {
  GeminiCard,
  GeminiEmptyState,
  GeminiFilterPill,
  GeminiPill,
  GeminiSearchBar,
  GeminiSectionHeader,
  OrvionCapsuleButton,
  OrvionRatioBarRow,
} from "../BrandAndPrimitives";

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
    <div className="w-16 h-22 rounded-xl overflow-hidden border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] shrink-0 flex items-center justify-center">
      {thumbUrl ? (
        <img src={thumbUrl} alt={doc.title} className="w-full h-full object-cover" />
      ) : (
        <BookOpen className="w-5 h-5 text-[#757B82]" />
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
  const dueFlashcardCount = useMemo(
    () => flashcards.filter((c) => c.nextReviewAt <= Date.now()).length,
    [flashcards]
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [showNewFolder, setShowNewFolder] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [folderParentId, setFolderParentId] = useState<string | null>(null);
  const [inspectingDoc, setInspectingDoc] = useState<PdfDocumentEntity | null>(null);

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
    if (pdfSmartView === PdfSmartView.RECENT) {
      return [...filtered].sort((a, b) => (b.lastReadAt || 0) - (a.lastReadAt || 0));
    }
    return filtered;
  }, [pdfDocuments, pdfSearchQuery, pdfSmartView, selectedFolderId]);

  const pinnedPct = pdfDocuments.length
    ? Math.round((pdfDocuments.filter((d) => d.isPinned).length / pdfDocuments.length) * 100)
    : 0;
  const annotatedPct = pdfDocuments.length
    ? Math.round((pdfDocuments.filter((d) => d.currentPage > 0).length / pdfDocuments.length) * 100)
    : 0;

  return (
    <div className="space-y-4">
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="Study PDF Library & Scratchpad Studio"
          subtitle="Hierarchical folders, smart views, scan lighting, spread reading & PDF export"
          trailing={
            <div className="flex flex-wrap gap-2">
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
              <OrvionCapsuleButton
                label="New Folder"
                leadingIcon={<FolderPlus className="w-3.5 h-3.5" />}
                onClick={() => setShowNewFolder(true)}
              />
              <OrvionCapsuleButton
                label="Import PDF"
                limeFill
                leadingIcon={<FileUp className="w-3.5 h-3.5" />}
                onClick={() => fileInputRef.current?.click()}
              />
            </div>
          }
        />
        <div className="space-y-2">
          <OrvionRatioBarRow label="Pinned" percent={pinnedPct} highlightLime />
          <OrvionRatioBarRow label="In Progress" percent={annotatedPct} />
        </div>
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <GeminiFilterPill
            label={`PDF Library (${pdfDocuments.length})`}
            leadingIcon={<BookOpen className="w-3 h-3" />}
            selected={studyMode === "LIBRARY"}
            onClick={() => setStudyMode("LIBRARY")}
          />
          <GeminiFilterPill
            label={`Spaced-Repetition Flashcards (${dueFlashcardCount} due)`}
            leadingIcon={<Brain className="w-3 h-3" />}
            selected={studyMode === "FLASHCARDS"}
            onClick={() => setStudyMode("FLASHCARDS")}
          />
          <GeminiFilterPill
            label="Focus Timer & Streaks"
            leadingIcon={<Flame className="w-3 h-3" />}
            selected={studyMode === "FOCUS"}
            onClick={() => setStudyMode("FOCUS")}
          />
        </div>
      </GeminiCard>

      {studyMode === "FLASHCARDS" ? (
        <FlashcardsAndPrepPanel />
      ) : studyMode === "FOCUS" ? (
        <FocusPomodoroPanel />
      ) : (
        <>
      <div className="flex flex-wrap items-center gap-2">
        <GeminiSearchBar
          query={pdfSearchQuery}
          onQueryChange={setPdfSearchQuery}
          placeholder="Search PDFs by title, author, or tag..."
          className="flex-1 min-w-[220px]"
        />
      </div>

      {/* Smart Views */}
      <div className="flex flex-wrap gap-1.5">
        {Object.values(PdfSmartView).map((view) => (
          <GeminiFilterPill
            key={view}
            label={PDF_SMART_VIEW_LABELS[view]}
            selected={pdfSmartView === view}
            onClick={() => setPdfSmartView(view)}
          />
        ))}
      </div>

      {/* Folder Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <GeminiFilterPill
          label="All Folders"
          selected={selectedFolderId === null}
          leadingIcon={<Folder className="w-3 h-3" />}
          onClick={() => setSelectedFolderId(null)}
        />
        {pdfFolders.map((folder) => {
          const parent = folder.parentId
            ? pdfFolders.find((p) => p.id === folder.parentId)?.name
            : null;
          const label = parent ? `${parent} / ${folder.name}` : folder.name;
          return (
            <GeminiFilterPill
              key={folder.id}
              label={label}
              selected={selectedFolderId === folder.id}
              leadingIcon={<Folder className="w-3 h-3" />}
              onClick={() => setSelectedFolderId(folder.id)}
            />
          );
        })}
      </div>

      {/* Document Grid */}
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {visibleDocs.map((doc) => {
            const pct = Math.max(
              4,
              Math.round(((doc.currentPage + 1) / Math.max(1, doc.pageCount)) * 100)
            );
            return (
              <GeminiCard
                key={doc.id}
                onClick={() => openPdfDocument(doc)}
                className="flex gap-3.5 items-start"
              >
                <PdfThumbnail doc={doc} />
                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {doc.isPinned && <Pin className="w-3.5 h-3.5 text-[#111315] dark:text-[#C6F432] shrink-0" />}
                        <h3 className="text-[15px] font-semibold text-[#111315] dark:text-[#F3F5F7] truncate">
                          {doc.title}
                        </h3>
                      </div>
                      <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA] truncate">
                        {doc.author} • {doc.pageCount} pages
                      </p>
                    </div>
                    <button
                      type="button"
                      title="Inspect metadata"
                      onClick={(e) => {
                        e.stopPropagation();
                        setInspectingDoc(doc);
                      }}
                      className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] shrink-0 cursor-pointer"
                    >
                      <Settings2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-1">
                    {doc.tagsCsv
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean)
                      .map((tag) => (
                        <GeminiPill key={tag} text={tag} tone="neutral" />
                      ))}
                  </div>

                  <div className="space-y-1">
                    <div className="flex justify-between text-[11px] text-[#757B82] dark:text-[#98A0AA] tabular-nums">
                      <span>
                        Page {doc.currentPage + 1} / {doc.pageCount}
                      </span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#E7E9EB] dark:bg-[#23282F] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#C6F432]"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              </GeminiCard>
            );
          })}
        </div>
      )}
        </>
      )}

      {/* Create Folder Modal */}
      {showNewFolder && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-semibold">Create Study Folder</h3>
              <button
                type="button"
                onClick={() => setShowNewFolder(false)}
                className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Folder Name</span>
              <input
                type="text"
                value={folderName}
                onChange={(e) => setFolderName(e.target.value)}
                placeholder="e.g. Distributed Systems"
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Parent Folder</span>
              <select
                value={folderParentId ?? ""}
                onChange={(e) => setFolderParentId(e.target.value || null)}
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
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
                filledDark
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
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-[24px] bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-5 shadow-2xl space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[17px] font-semibold">PDF Metadata & Cover Inspector</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 sm:col-span-2">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Title</span>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Author</span>
            <input
              type="text"
              value={author}
              onChange={(e) => setAuthor(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Tags (CSV)</span>
            <input
              type="text"
              value={tagsCsv}
              onChange={(e) => setTagsCsv(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">Folder</span>
            <select
              value={folderId ?? ""}
              onChange={(e) => setFolderId(e.target.value || null)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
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
            <span className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
              Custom Cover Page # (1..{doc.pageCount})
            </span>
            <input
              type="number"
              min={1}
              max={doc.pageCount}
              value={customCoverPageText}
              onChange={(e) => setCustomCoverPageText(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2 text-[13px]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="inline-flex items-center gap-2 text-[13px] cursor-pointer">
            <input
              type="checkbox"
              checked={isPinned}
              onChange={(e) => setIsPinned(e.target.checked)}
            />
            Pin to top of library
          </label>
          <label className="text-[12px] font-medium px-3 py-1.5 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] cursor-pointer">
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

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDelete}
              className="inline-flex items-center gap-1 text-[12px] text-[#DC2626] px-2.5 py-1.5 rounded-full hover:bg-[#FEECEC] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
            <OrvionCapsuleButton label="Reset Pg 1" onClick={onResetCover} />
          </div>
          <OrvionCapsuleButton
            label="Save Metadata"
            filledDark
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
