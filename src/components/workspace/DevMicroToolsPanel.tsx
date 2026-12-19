import React, { useMemo, useState } from "react";
import {
  Bookmark,
  Check,
  Copy,
  ExternalLink,
  Plus,
  Terminal,
  Trash2,
  Wrench,
} from "lucide-react";
import { CodeSnippetCommand, ReadLaterItem } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

type MicroTool = "JSON" | "REGEX" | "BASE64" | "DIFF" | "TIME";

function extractVars(cmd: string): string[] {
  const matches = cmd.match(/\{\{([a-zA-Z0-9_]+)\}\}/g) || [];
  return Array.from(new Set(matches.map((m) => m.slice(2, -2))));
}

function expandCommand(cmd: string, values: Record<string, string>): string {
  return cmd.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, k: string) => values[k]?.trim() || `{{${k}}}`);
}

export const DevMicroToolsPanel: React.FC = () => {
  const {
    codeCommands,
    addCodeCommand,
    deleteCodeCommand,
    readLaterItems,
    addReadLaterItem,
    updateReadLaterStatus,
    deleteReadLaterItem,
    notifyStatus,
  } = useNexus();

  const [subTab, setSubTab] = useState<"COMMANDS" | "MICRO" | "READ_LATER">("COMMANDS");

  // #9 Command Vault state
  const [cmdCat, setCmdCat] = useState<"ALL" | CodeSnippetCommand["category"]>("ALL");
  const [cmdVars, setCmdVars] = useState<Record<string, Record<string, string>>>({});
  const [newCmdTitle, setNewCmdTitle] = useState("");
  const [newCmdCat, setNewCmdCat] = useState<CodeSnippetCommand["category"]>("GIT");
  const [newCmdBody, setNewCmdBody] = useState("");
  const [newCmdTags, setNewCmdTags] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // #10 Offline Scratch Tools state
  const [micro, setMicro] = useState<MicroTool>("JSON");
  const [jsonInput, setJsonInput] = useState('{"name":"NexusDesk","localFirst":true,"features":16}');
  const [jsonOut, setJsonOut] = useState("");
  const [jsonErr, setJsonErr] = useState("");

  const [regexPattern, setRegexPattern] = useState("\\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\\.[A-Z]{2,}\\b");
  const [regexFlags, setRegexFlags] = useState("gi");
  const [regexSample, setRegexSample] = useState("Ping hiring@acme.dev or recruiter@stripe.com today.");

  const [b64Input, setB64Input] = useState("NexusDesk local-first workspace");
  const [b64Out, setB64Out] = useState("");

  const [diffA, setDiffA] = useState("const mode = 'dev';\nconst cache = false;\nexport default mode;");
  const [diffB, setDiffB] = useState("const mode = 'prod';\nconst cache = true;\nexport default mode;");

  const [unixInput, setUnixInput] = useState(String(Math.floor(Date.now() / 1000)));
  const [dateInput, setDateInput] = useState(new Date().toISOString().slice(0, 16));

  // #11 Read Later Queue state
  const [rlQuery, setRlQuery] = useState("");
  const [rlFilter, setRlFilter] = useState<"ALL" | ReadLaterItem["status"]>("ALL");
  const [rlTitle, setRlTitle] = useState("");
  const [rlUrl, setRlUrl] = useState("");
  const [rlMins, setRlMins] = useState("10");
  const [rlTags, setRlTags] = useState("");

  const filteredCommands = useMemo(() => {
    if (cmdCat === "ALL") return codeCommands;
    return codeCommands.filter((c) => c.category === cmdCat);
  }, [cmdCat, codeCommands]);

  const regexMatches = useMemo(() => {
    try {
      const rx = new RegExp(regexPattern, regexFlags.includes("g") ? regexFlags : `${regexFlags}g`);
      return { matches: Array.from(regexSample.matchAll(rx)).map((m) => m[0]), error: "" };
    } catch (e) {
      return { matches: [] as string[], error: (e as Error).message };
    }
  }, [regexFlags, regexPattern, regexSample]);

  const diffRows = useMemo(() => {
    const a = diffA.split("\n");
    const b = diffB.split("\n");
    const max = Math.max(a.length, b.length);
    return Array.from({ length: max }, (_, i) => ({
      line: i + 1,
      left: a[i] ?? "",
      right: b[i] ?? "",
      same: (a[i] ?? "") === (b[i] ?? ""),
    }));
  }, [diffA, diffB]);

  const filteredReadLater = useMemo(() => {
    const q = rlQuery.trim().toLowerCase();
    return readLaterItems.filter((item) => {
      if (rlFilter !== "ALL" && item.status !== rlFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.tagsCsv.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q)
      );
    });
  }, [readLaterItems, rlFilter, rlQuery]);

  const convertedFromUnix = useMemo(() => {
    const num = Number(unixInput);
    if (!Number.isFinite(num)) return "Invalid timestamp";
    const ms = num > 1e12 ? num : num * 1000;
    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) return "Invalid timestamp";
    return `${d.toISOString()} (${d.toLocaleString()})`;
  }, [unixInput]);

  const convertedFromDate = useMemo(() => {
    const ms = Date.parse(dateInput);
    if (Number.isNaN(ms)) return "Invalid date";
    return `${Math.floor(ms / 1000)} sec  |  ${ms} ms`;
  }, [dateInput]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <GeminiFilterPill
          label={`Command Vault (${codeCommands.length})`}
          leadingIcon={<Terminal className="w-3 h-3" />}
          selected={subTab === "COMMANDS"}
          onClick={() => setSubTab("COMMANDS")}
        />
        <GeminiFilterPill
          label="JSON / Regex / Base64 / Diff"
          leadingIcon={<Wrench className="w-3 h-3" />}
          selected={subTab === "MICRO"}
          onClick={() => setSubTab("MICRO")}
        />
        <GeminiFilterPill
          label={`Read Later (${readLaterItems.length})`}
          leadingIcon={<Bookmark className="w-3 h-3" />}
          selected={subTab === "READ_LATER"}
          onClick={() => setSubTab("READ_LATER")}
        />
      </div>

      {/* #9 CODE SNIPPET & COMMAND VAULT */}
      {subTab === "COMMANDS" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Code Snippet & Command Vault"
            subtitle="Store reusable CLI & SQL commands with live {{variable}} inputs and 1-click copy"
          />

          <div className="flex flex-wrap gap-1.5">
            {(["ALL", "GIT", "DOCKER", "NPM", "SQL", "FFMPEG", "SHELL"] as const).map((cat) => (
              <GeminiFilterPill
                key={cat}
                label={cat}
                selected={cmdCat === cat}
                onClick={() => setCmdCat(cat)}
              />
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {filteredCommands.map((cmd) => {
              const vars = extractVars(cmd.command);
              const valMap = cmdVars[cmd.id] || {};
              const expanded = expandCommand(cmd.command, valMap);
              return (
                <div
                  key={cmd.id}
                  className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <GeminiPill text={cmd.category} tone="lime" />
                      <span className="text-[12px] font-bold truncate">{cmd.title}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteCodeCommand(cmd.id)}
                      className="text-[#757B82] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {vars.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {vars.map((v) => (
                        <input
                          key={v}
                          type="text"
                          value={valMap[v] || ""}
                          onChange={(e) =>
                            setCmdVars((prev) => ({
                              ...prev,
                              [cmd.id]: { ...(prev[cmd.id] || {}), [v]: e.target.value },
                            }))
                          }
                          placeholder={`{{${v}}}`}
                          className="w-32 rounded-lg border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2 py-1 text-[10px] font-mono"
                        />
                      ))}
                    </div>
                  )}

                  <pre className="rounded-xl bg-[#111315] text-[#C6F432] p-2.5 text-[11px] font-mono overflow-x-auto whitespace-pre-wrap break-all">
                    {expanded}
                  </pre>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-[#757B82] truncate">{cmd.tagsCsv}</span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(expanded);
                        setCopiedId(cmd.id);
                        setTimeout(() => setCopiedId(null), 1200);
                        notifyStatus(`Copied command: ${cmd.title}`);
                      }}
                      className="inline-flex items-center gap-1 h-7 px-3 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[10px] font-bold cursor-pointer"
                    >
                      {copiedId === cmd.id ? (
                        <Check className="w-3 h-3 text-[#10B981]" />
                      ) : (
                        <Copy className="w-3 h-3" />
                      )}
                      {copiedId === cmd.id ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-[#E0E3E6] dark:border-[#2B313A] space-y-2">
            <p className="text-[12px] font-semibold">Add Command Snippet</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={newCmdTitle}
                onChange={(e) => setNewCmdTitle(e.target.value)}
                placeholder="Title (e.g. Squash last N commits)"
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <select
                value={newCmdCat}
                onChange={(e) => setNewCmdCat(e.target.value as CodeSnippetCommand["category"])}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px]"
              >
                <option value="GIT">GIT</option>
                <option value="DOCKER">DOCKER</option>
                <option value="NPM">NPM</option>
                <option value="SQL">SQL</option>
                <option value="FFMPEG">FFMPEG</option>
                <option value="SHELL">SHELL</option>
              </select>
              <input
                type="text"
                value={newCmdTags}
                onChange={(e) => setNewCmdTags(e.target.value)}
                placeholder="Tags (csv)"
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
            </div>
            <input
              type="text"
              value={newCmdBody}
              onChange={(e) => setNewCmdBody(e.target.value)}
              placeholder="git rebase -i HEAD~{{count}}"
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px] font-mono"
            />
            <OrvionCapsuleButton
              label="Save Command"
              limeFill
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!newCmdTitle.trim() || !newCmdBody.trim()) return;
                addCodeCommand({
                  title: newCmdTitle.trim(),
                  category: newCmdCat,
                  command: newCmdBody.trim(),
                  tagsCsv: newCmdTags.trim() || newCmdCat.toLowerCase(),
                });
                setNewCmdTitle("");
                setNewCmdBody("");
                setNewCmdTags("");
              }}
            />
          </div>
        </GeminiCard>
      )}

      {/* #10 OFFLINE DEVELOPER MICRO-UTILITIES */}
      {subTab === "MICRO" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Offline Developer Scratch Tools"
            subtitle="Runs 100% inside your browser — never paste private tokens or payloads into third-party sites"
          />
          <div className="flex flex-wrap gap-1.5">
            {(["JSON", "REGEX", "BASE64", "DIFF", "TIME"] as MicroTool[]).map((t) => (
              <GeminiFilterPill
                key={t}
                label={t === "TIME" ? "Timestamp" : t}
                selected={micro === t}
                onClick={() => setMicro(t)}
              />
            ))}
          </div>

          {micro === "JSON" && (
            <div className="space-y-2">
              <textarea
                rows={4}
                value={jsonInput}
                onChange={(e) => setJsonInput(e.target.value)}
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5 text-[12px] font-mono"
              />
              <div className="flex flex-wrap gap-2">
                <OrvionCapsuleButton
                  label="Format"
                  limeFill
                  onClick={() => {
                    try {
                      setJsonOut(JSON.stringify(JSON.parse(jsonInput), null, 2));
                      setJsonErr("");
                    } catch (e) {
                      setJsonErr((e as Error).message);
                    }
                  }}
                />
                <OrvionCapsuleButton
                  label="Minify"
                  onClick={() => {
                    try {
                      setJsonOut(JSON.stringify(JSON.parse(jsonInput)));
                      setJsonErr("");
                    } catch (e) {
                      setJsonErr((e as Error).message);
                    }
                  }}
                />
                {jsonOut && (
                  <OrvionCapsuleButton
                    label="Copy Output"
                    filledDark
                    onClick={() => {
                      void navigator.clipboard.writeText(jsonOut);
                      notifyStatus("Copied JSON output.");
                    }}
                  />
                )}
              </div>
              {jsonErr && <p className="text-[11px] text-red-500 font-mono">{jsonErr}</p>}
              {jsonOut && (
                <pre className="rounded-xl bg-[#111315] text-[#C6F432] p-3 text-[11px] font-mono overflow-x-auto">
                  {jsonOut}
                </pre>
              )}
            </div>
          )}

          {micro === "REGEX" && (
            <div className="space-y-2">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={regexPattern}
                  onChange={(e) => setRegexPattern(e.target.value)}
                  className="flex-1 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px] font-mono"
                />
                <input
                  type="text"
                  value={regexFlags}
                  onChange={(e) => setRegexFlags(e.target.value)}
                  className="w-20 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px] font-mono"
                />
              </div>
              <textarea
                rows={3}
                value={regexSample}
                onChange={(e) => setRegexSample(e.target.value)}
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5 text-[12px]"
              />
              {regexMatches.error ? (
                <p className="text-[11px] text-red-500 font-mono">{regexMatches.error}</p>
              ) : (
                <div className="flex flex-wrap gap-1.5 items-center">
                  <GeminiPill text={`${regexMatches.matches.length} match(es)`} tone="lime" />
                  {regexMatches.matches.map((m, i) => (
                    <code
                      key={`${m}_${i}`}
                      className="px-2 py-0.5 rounded-lg bg-[#111315] text-[#C6F432] text-[11px] font-mono"
                    >
                      {m}
                    </code>
                  ))}
                </div>
              )}
            </div>
          )}

          {micro === "BASE64" && (
            <div className="space-y-2">
              <textarea
                rows={3}
                value={b64Input}
                onChange={(e) => setB64Input(e.target.value)}
                className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5 text-[12px] font-mono"
              />
              <div className="flex flex-wrap gap-2">
                <OrvionCapsuleButton
                  label="Encode"
                  limeFill
                  onClick={() => {
                    try {
                      setB64Out(btoa(unescape(encodeURIComponent(b64Input))));
                    } catch {
                      setB64Out("Encoding failed.");
                    }
                  }}
                />
                <OrvionCapsuleButton
                  label="Decode"
                  onClick={() => {
                    try {
                      setB64Out(decodeURIComponent(escape(atob(b64Input.trim()))));
                    } catch {
                      setB64Out("Invalid Base64 string.");
                    }
                  }}
                />
              </div>
              {b64Out && (
                <pre className="rounded-xl bg-[#111315] text-[#C6F432] p-3 text-[11px] font-mono break-all whitespace-pre-wrap">
                  {b64Out}
                </pre>
              )}
            </div>
          )}

          {micro === "DIFF" && (
            <div className="space-y-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                <textarea
                  rows={4}
                  value={diffA}
                  onChange={(e) => setDiffA(e.target.value)}
                  className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5 text-[11px] font-mono"
                />
                <textarea
                  rows={4}
                  value={diffB}
                  onChange={(e) => setDiffB(e.target.value)}
                  className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5 text-[11px] font-mono"
                />
              </div>
              <div className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] overflow-hidden font-mono text-[11px]">
                {diffRows.map((r) => (
                  <div
                    key={r.line}
                    className={`grid grid-cols-[32px_1fr_1fr] gap-2 px-2 py-1 border-b border-[#E0E3E6]/60 dark:border-[#2B313A]/60 last:border-b-0 ${
                      r.same ? "" : "bg-amber-500/10"
                    }`}
                  >
                    <span className="text-[#757B82]">{r.line}</span>
                    <span className={r.same ? "" : "text-red-500"}>{r.left}</span>
                    <span className={r.same ? "" : "text-emerald-500"}>{r.right}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {micro === "TIME" && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 space-y-2">
                <p className="text-[11px] font-bold">Unix Timestamp → Human Date</p>
                <input
                  type="text"
                  value={unixInput}
                  onChange={(e) => setUnixInput(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px] font-mono"
                />
                <p className="text-[11px] font-mono text-[#111315] dark:text-[#C6F432]">
                  {convertedFromUnix}
                </p>
              </div>
              <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] p-3 space-y-2">
                <p className="text-[11px] font-bold">Date / Time → Unix Epoch</p>
                <input
                  type="datetime-local"
                  value={dateInput}
                  onChange={(e) => setDateInput(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px] font-mono"
                />
                <p className="text-[11px] font-mono text-[#111315] dark:text-[#C6F432]">
                  {convertedFromDate}
                </p>
              </div>
            </div>
          )}
        </GeminiCard>
      )}

      {/* #11 URL SHORT-LIST & "READ LATER" QUEUE */}
      {subTab === "READ_LATER" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title='URL Short-List & "Read Later" Queue'
            subtitle="Bookmark technical articles, docs & videos offline with estimated reading times"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <input
              type="text"
              value={rlTitle}
              onChange={(e) => setRlTitle(e.target.value)}
              placeholder="Article / Video title"
              className="lg:col-span-2 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <input
              type="text"
              value={rlUrl}
              onChange={(e) => setRlUrl(e.target.value)}
              placeholder="https://..."
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <input
              type="number"
              min={1}
              value={rlMins}
              onChange={(e) => setRlMins(e.target.value)}
              placeholder="Min"
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <OrvionCapsuleButton
              label="Save Link"
              limeFill
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!rlTitle.trim() || !rlUrl.trim()) return;
                const safeUrl = /^https?:\/\//i.test(rlUrl.trim())
                  ? rlUrl.trim()
                  : `https://${rlUrl.trim()}`;
                addReadLaterItem({
                  title: rlTitle.trim(),
                  url: safeUrl,
                  estMinutes: Math.max(1, Number(rlMins) || 10),
                  tagsCsv: rlTags.trim() || "reading",
                  status: "TO_READ",
                });
                setRlTitle("");
                setRlUrl("");
                setRlTags("");
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={rlQuery}
              onChange={(e) => setRlQuery(e.target.value)}
              placeholder="Search saved links or tags..."
              className="flex-1 min-w-[180px] rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            {(["ALL", "TO_READ", "READING", "ARCHIVED"] as const).map((st) => (
              <GeminiFilterPill
                key={st}
                label={st.replace("_", " ")}
                selected={rlFilter === st}
                onClick={() => setRlFilter(st)}
              />
            ))}
          </div>

          <div className="space-y-2">
            {filteredReadLater.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[12px] font-bold hover:underline truncate inline-flex items-center gap-1"
                    >
                      {item.title}
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                    <GeminiPill text={`${item.estMinutes}m`} tone="neutral" />
                  </div>
                  <p className="text-[10px] text-[#757B82] truncate">
                    {item.url} {item.tagsCsv ? `• #${item.tagsCsv}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <select
                    value={item.status}
                    onChange={(e) =>
                      updateReadLaterStatus(item.id, e.target.value as ReadLaterItem["status"])
                    }
                    className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2 py-1 text-[10px] font-semibold"
                  >
                    <option value="TO_READ">To Read</option>
                    <option value="READING">Reading</option>
                    <option value="ARCHIVED">Archived</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => deleteReadLaterItem(item.id)}
                    className="text-[#757B82] hover:text-red-500 cursor-pointer p-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </GeminiCard>
      )}
    </div>
  );
};
