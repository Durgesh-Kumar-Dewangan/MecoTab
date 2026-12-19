import React, { useMemo, useState } from "react";
import {
  CalendarClock,
  Download,
  Flame,
  Plus,
  Receipt,
  Trash2,
} from "lucide-react";
import { DeadlineItem, ExpenseInvoiceItem } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import { triggerBlobDownload } from "../../utils/zipExporter";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export const PersonalOpsPanel: React.FC = () => {
  const {
    profile,
    expensesInvoices,
    addExpenseInvoice,
    toggleExpenseInvoiceStatus,
    deleteExpenseInvoice,
    deadlines,
    addDeadlineItem,
    deleteDeadlineItem,
    studyFocusSessions,
    dailyHabits,
    notifyStatus,
  } = useNexus();

  const todayKey = new Date().toISOString().slice(0, 10);
  const [subTab, setSubTab] = useState<"FINANCE" | "DEADLINES" | "ENERGY">("FINANCE");

  // #13 Expense / Invoice state
  const [kind, setKind] = useState<ExpenseInvoiceItem["kind"]>("EXPENSE");
  const [title, setTitle] = useState("");
  const [vendor, setVendor] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState<ExpenseInvoiceItem["currency"]>("USD");
  const [category, setCategory] = useState("Subscription");

  // #14 Deadline state
  const [dlTitle, setDlTitle] = useState("");
  const [dlCategory, setDlCategory] = useState<DeadlineItem["category"]>("APPLICATION");
  const [dlDue, setDlDue] = useState(
    new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10)
  );
  const [dlNotes, setDlNotes] = useState("");

  const financeSummary = useMemo(() => {
    const expenses = expensesInvoices
      .filter((x) => x.kind === "EXPENSE")
      .reduce((acc, x) => acc + x.amount, 0);
    const invoiced = expensesInvoices
      .filter((x) => x.kind === "INVOICE")
      .reduce((acc, x) => acc + x.amount, 0);
    const paidInvoiced = expensesInvoices
      .filter((x) => x.kind === "INVOICE" && x.status === "PAID")
      .reduce((acc, x) => acc + x.amount, 0);
    return { expenses, invoiced, paidInvoiced };
  }, [expensesInvoices]);

  const downloadPrintableInvoice = (item: ExpenseInvoiceItem) => {
    const safe = (v: string) =>
      v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Invoice - ${safe(item.title)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #111315; max-width: 760px; margin: 40px auto; padding: 32px; border: 1px solid #e0e3e6; border-radius: 16px; }
  h1 { margin: 0 0 4px; font-size: 28px; }
  .muted { color: #757b82; font-size: 13px; }
  .row { display: flex; justify-content: space-between; margin-top: 24px; }
  table { width: 100%; border-collapse: collapse; margin-top: 28px; }
  th, td { text-align: left; padding: 12px 10px; border-bottom: 1px solid #e0e3e6; }
  th { font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: #757b82; }
  .total { font-size: 22px; font-weight: 700; text-align: right; margin-top: 20px; }
  .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; background: #c6f432; font-size: 11px; font-weight: 700; }
  @media print { button { display: none; } body { border: none; margin: 0; } }
</style>
</head>
<body>
  <div class="row" style="margin-top:0">
    <div>
      <h1>INVOICE</h1>
      <p class="muted">Ref: ${safe(item.id)} • Date: ${safe(item.date)}</p>
    </div>
    <div style="text-align:right">
      <span class="badge">${safe(item.status)}</span>
      <p style="margin:8px 0 0;font-weight:700">${safe(profile.fullName || "Independent Consultant")}</p>
      <p class="muted">${safe(profile.email || "")}<br/>${safe(profile.location || "")}</p>
    </div>
  </div>
  <div class="row">
    <div>
      <p class="muted" style="margin:0 0 4px;text-transform:uppercase;font-size:11px">Bill To</p>
      <p style="margin:0;font-weight:600">${safe(item.clientOrVendor)}</p>
    </div>
  </div>
  <table>
    <thead><tr><th>Description</th><th>Category</th><th style="text-align:right">Amount</th></tr></thead>
    <tbody>
      <tr>
        <td>${safe(item.title)}</td>
        <td>${safe(item.category)}</td>
        <td style="text-align:right;font-weight:600">${safe(item.currency)} ${item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
      </tr>
    </tbody>
  </table>
  <p class="total">Total: ${safe(item.currency)} ${item.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</p>
  <p class="muted" style="margin-top:32px">${safe(item.notes || "Thank you for your business! Print this page (Ctrl/Cmd+P) to save as PDF.")}</p>
  <button onclick="window.print()" style="margin-top:16px;padding:10px 18px;border-radius:999px;border:none;background:#111315;color:#fff;font-weight:600;cursor:pointer">Print / Save PDF</button>
</body>
</html>`;
    triggerBlobDownload(
      new Blob([html], { type: "text/html;charset=utf-8" }),
      `invoice_${item.date}_${item.clientOrVendor.toLowerCase().replace(/[^a-z0-9]+/g, "_")}.html`
    );
    notifyStatus("Downloaded printable HTML invoice!");
  };

  const sortedDeadlines = useMemo(() => {
    const now = Date.now();
    return [...deadlines]
      .map((dl) => {
        const daysLeft = Math.ceil((Date.parse(`${dl.dueDate}T23:59:59`) - now) / 86_400_000);
        return { ...dl, daysLeft };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [deadlines]);

  // #15 Energy & Peak-Hours Insight
  const energyStats = useMemo(() => {
    const byHour = Array.from({ length: 24 }, () => 0);
    studyFocusSessions.forEach((s) => {
      const hr = new Date(s.completedAt).getHours();
      byHour[hr] += s.minutes;
    });
    const maxHourMins = Math.max(1, ...byHour);
    const peakHour = byHour.indexOf(Math.max(...byHour));

    const byWeekday = Array.from({ length: 7 }, () => 0);
    dailyHabits.forEach((h) => {
      h.completedDates.forEach((dk) => {
        const d = new Date(`${dk}T12:00:00`);
        if (!Number.isNaN(d.getTime())) byWeekday[d.getDay()] += 1;
      });
    });
    const maxWd = Math.max(1, ...byWeekday);
    const peakDayIdx = byWeekday.indexOf(Math.max(...byWeekday));

    return {
      byHour,
      maxHourMins,
      peakHour,
      hasFocus: studyFocusSessions.length > 0,
      byWeekday,
      maxWd,
      peakDayLabel: WEEKDAYS[peakDayIdx],
      hasHabits: byWeekday.some((v) => v > 0),
    };
  }, [dailyHabits, studyFocusSessions]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5">
        <GeminiFilterPill
          label={`Expenses & Invoices (${expensesInvoices.length})`}
          leadingIcon={<Receipt className="w-3 h-3" />}
          selected={subTab === "FINANCE"}
          onClick={() => setSubTab("FINANCE")}
        />
        <GeminiFilterPill
          label={`Deadlines (${deadlines.length})`}
          leadingIcon={<CalendarClock className="w-3 h-3" />}
          selected={subTab === "DEADLINES"}
          onClick={() => setSubTab("DEADLINES")}
        />
        <GeminiFilterPill
          label="Energy & Peak Hours"
          leadingIcon={<Flame className="w-3 h-3" />}
          selected={subTab === "ENERGY"}
          onClick={() => setSubTab("ENERGY")}
        />
      </div>

      {/* #13 EXPENSES & FREELANCE INVOICE GENERATOR */}
      {subTab === "FINANCE" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Monthly Expenses & Freelance Invoice Generator"
            subtitle="Track recurring subscriptions locally or download printable HTML/PDF invoices built from your profile"
          />

          <div className="grid grid-cols-3 gap-2 text-[11px]">
            <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2">
              <span className="text-[#757B82]">Expenses</span>
              <p className="text-[16px] font-bold tabular-nums">
                {financeSummary.expenses.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2">
              <span className="text-[#757B82]">Invoiced</span>
              <p className="text-[16px] font-bold tabular-nums">
                {financeSummary.invoiced.toLocaleString()}
              </p>
            </div>
            <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-2">
              <span className="text-[#757B82]">Collected</span>
              <p className="text-[16px] font-bold tabular-nums text-emerald-500">
                {financeSummary.paidInvoiced.toLocaleString()}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2">
            <select
              value={kind}
              onChange={(e) => setKind(e.target.value as ExpenseInvoiceItem["kind"])}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
            >
              <option value="EXPENSE">Expense</option>
              <option value="INVOICE">Invoice</option>
            </select>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={kind === "INVOICE" ? "UI Audit Sprint" : "Hosting / Domain"}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <input
              type="text"
              value={vendor}
              onChange={(e) => setVendor(e.target.value)}
              placeholder={kind === "INVOICE" ? "Client Name" : "Vendor"}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <div className="flex gap-1">
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as ExpenseInvoiceItem["currency"])}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2 py-1.5 text-[11px]"
              >
                <option value="USD">USD</option>
                <option value="INR">INR</option>
                <option value="EUR">EUR</option>
                <option value="GBP">GBP</option>
              </select>
              <input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="Amount"
                className="w-full min-w-0 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
              />
            </div>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <OrvionCapsuleButton
              label="Add"
              limeFill
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!title.trim() || !Number(amount)) return;
                addExpenseInvoice({
                  kind,
                  title: title.trim(),
                  clientOrVendor: vendor.trim() || (kind === "INVOICE" ? "Client" : "Vendor"),
                  amount: Number(amount),
                  currency,
                  date: todayKey,
                  category: category.trim() || "General",
                  status: kind === "INVOICE" ? "PENDING" : "RECURRING",
                });
                setTitle("");
                setVendor("");
                setAmount("");
              }}
            />
          </div>

          <div className="space-y-2">
            {expensesInvoices.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <GeminiPill
                      text={item.kind}
                      tone={item.kind === "INVOICE" ? "lime" : "neutral"}
                    />
                    <span className="text-[12px] font-bold truncate">{item.title}</span>
                  </div>
                  <p className="text-[10px] text-[#757B82]">
                    {item.clientOrVendor} • {item.category} • {item.date}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[12px] font-bold tabular-nums">
                    {item.currency} {item.amount.toLocaleString()}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleExpenseInvoiceStatus(item.id)}
                    className={`h-6 px-2.5 rounded-full text-[10px] font-bold cursor-pointer ${
                      item.status === "PAID"
                        ? "bg-emerald-500/20 text-emerald-500"
                        : "bg-amber-500/20 text-amber-500"
                    }`}
                  >
                    {item.status}
                  </button>
                  {item.kind === "INVOICE" && (
                    <button
                      type="button"
                      onClick={() => downloadPrintableInvoice(item)}
                      className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] text-[10px] font-semibold cursor-pointer"
                      title="Download printable invoice (.html)"
                    >
                      <Download className="w-3 h-3" />
                      Invoice
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteExpenseInvoice(item.id)}
                    className="text-[#757B82] hover:text-red-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </GeminiCard>
      )}

      {/* #14 DOCUMENT & DEADLINE COUNTDOWN TRACKER */}
      {subTab === "DEADLINES" && (
        <GeminiCard className="space-y-3">
          <GeminiSectionHeader
            title="Document & Deadline Countdown Tracker"
            subtitle="Visa/ID expiries, certifications, hackathons & job application deadlines with live countdown badges"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
            <input
              type="text"
              value={dlTitle}
              onChange={(e) => setDlTitle(e.target.value)}
              placeholder="e.g. Passport renewal / AWS Cert"
              className="lg:col-span-2 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 py-1.5 text-[12px]"
            />
            <select
              value={dlCategory}
              onChange={(e) => setDlCategory(e.target.value as DeadlineItem["category"])}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[11px]"
            >
              <option value="VISA_ID">Visa / ID</option>
              <option value="CERT">Certification</option>
              <option value="HACKATHON">Hackathon</option>
              <option value="APPLICATION">Application</option>
              <option value="OTHER">Other</option>
            </select>
            <input
              type="date"
              value={dlDue}
              onChange={(e) => setDlDue(e.target.value)}
              className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-2.5 py-1.5 text-[12px]"
            />
            <OrvionCapsuleButton
              label="Add"
              limeFill
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                if (!dlTitle.trim() || !dlDue) return;
                addDeadlineItem({
                  title: dlTitle.trim(),
                  category: dlCategory,
                  dueDate: dlDue,
                  notes: dlNotes.trim() || undefined,
                });
                setDlTitle("");
                setDlNotes("");
              }}
            />
          </div>

          <div className="space-y-2">
            {sortedDeadlines.map((dl) => {
              const badgeTone =
                dl.daysLeft < 0 || dl.daysLeft <= 3
                  ? "danger"
                  : dl.daysLeft <= 14
                  ? "amber"
                  : "lime";
              const badgeText =
                dl.daysLeft < 0
                  ? `${Math.abs(dl.daysLeft)}d OVERDUE`
                  : dl.daysLeft === 0
                  ? "DUE TODAY"
                  : `${dl.daysLeft}d left`;
              return (
                <div
                  key={dl.id}
                  className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <GeminiPill text={dl.category.replace("_", "/")} tone="neutral" />
                      <span className="text-[12px] font-bold truncate">{dl.title}</span>
                    </div>
                    <p className="text-[10px] text-[#757B82]">
                      Due {dl.dueDate} {dl.notes ? `• ${dl.notes}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <GeminiPill text={badgeText} tone={badgeTone} />
                    <button
                      type="button"
                      onClick={() => deleteDeadlineItem(dl.id)}
                      className="text-[#757B82] hover:text-red-500 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </GeminiCard>
      )}

      {/* #15 PERSONAL ENERGY & PEAK-HOURS INSIGHT */}
      {subTab === "ENERGY" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <GeminiCard className="space-y-3">
            <GeminiSectionHeader
              title="Deep-Work Minutes by Hour"
              subtitle={
                energyStats.hasFocus
                  ? `Peak focus hour: ${String(energyStats.peakHour).padStart(2, "0")}:00`
                  : "Complete a Focus Timer or Zen session to reveal your peak hour"
              }
            />
            <div className="grid grid-cols-12 gap-1 items-end h-32 pt-2">
              {energyStats.byHour.slice(6, 18).map((mins, idx) => {
                const hr = idx + 6;
                const pct = mins > 0 ? Math.max(12, Math.round((mins / energyStats.maxHourMins) * 100)) : 8;
                const isPeak = energyStats.hasFocus && hr === energyStats.peakHour;
                return (
                  <div key={hr} className="flex flex-col items-center gap-1 h-full justify-end">
                    <div
                      title={`${String(hr).padStart(2, "0")}:00 — ${mins}m`}
                      className={`w-full rounded-t-md ${
                        isPeak
                          ? "bg-[#C6F432]"
                          : mins > 0
                          ? "bg-[#111315] dark:bg-[#F3F5F7]/75"
                          : "bg-[#E0E3E6] dark:bg-[#2B313A]"
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                    <span className="text-[9px] text-[#757B82] tabular-nums">{hr}</span>
                  </div>
                );
              })}
            </div>
            <p className="text-[10px] text-[#757B82]">
              Showing 06:00 – 17:00 window (all 24h tracked in local Focus Timer sessions).
            </p>
          </GeminiCard>

          <GeminiCard className="space-y-3">
            <GeminiSectionHeader
              title="Habit Check-Offs by Day of Week"
              subtitle={
                energyStats.hasHabits
                  ? `Most consistent day: ${energyStats.peakDayLabel}`
                  : "Check off habits in Top 3 & Habits to build your rhythm chart"
              }
            />
            <div className="grid grid-cols-7 gap-2 items-end h-32 pt-2">
              {energyStats.byWeekday.map((cnt, idx) => {
                const pct = cnt > 0 ? Math.max(12, Math.round((cnt / energyStats.maxWd) * 100)) : 8;
                const isPeak = energyStats.hasHabits && WEEKDAYS[idx] === energyStats.peakDayLabel;
                return (
                  <div key={WEEKDAYS[idx]} className="flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[10px] text-[#757B82] tabular-nums">
                      {cnt > 0 ? cnt : ""}
                    </span>
                    <div
                      className={`w-full rounded-t-lg ${
                        isPeak
                          ? "bg-[#C6F432]"
                          : cnt > 0
                          ? "bg-[#111315] dark:bg-[#F3F5F7]/75"
                          : "bg-[#E0E3E6] dark:bg-[#2B313A]"
                      }`}
                      style={{ height: `${pct}%` }}
                    />
                    <span className="text-[10px] font-medium text-[#757B82]">{WEEKDAYS[idx]}</span>
                  </div>
                );
              })}
            </div>
          </GeminiCard>
        </div>
      )}
    </div>
  );
};
