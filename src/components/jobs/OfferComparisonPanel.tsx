import React, { useMemo, useState } from "react";
import { Plus, Scale, Trash2, Trophy } from "lucide-react";
import { JobOfferComparisonItem } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

const CURRENCY_SYMBOLS: Record<JobOfferComparisonItem["currency"], string> = {
  USD: "$",
  INR: "₹",
  EUR: "€",
  GBP: "£",
};

function fmtMoney(n: number, curr: JobOfferComparisonItem["currency"]): string {
  const sym = CURRENCY_SYMBOLS[curr] || "$";
  return `${sym}${Math.round(n).toLocaleString()}`;
}

export const OfferComparisonPanel: React.FC = () => {
  const { jobOffers, upsertJobOffer, deleteJobOffer } = useNexus();

  const [compWeight, setCompWeight] = useState(50);
  const [growthWeight, setGrowthWeight] = useState(25);
  const [wlbWeight, setWlbWeight] = useState(25);

  const [showForm, setShowForm] = useState(false);
  const [company, setCompany] = useState("");
  const [role, setRole] = useState("");
  const [location, setLocation] = useState("Remote");
  const [currency, setCurrency] = useState<JobOfferComparisonItem["currency"]>("USD");
  const [baseSalary, setBaseSalary] = useState("150000");
  const [annualBonus, setAnnualBonus] = useState("15000");
  const [equityAnnual, setEquityAnnual] = useState("30000");
  const [signOnBonus, setSignOnBonus] = useState("10000");
  const [remoteSavingsAnnual, setRemoteSavingsAnnual] = useState("4000");
  const [colIndex, setColIndex] = useState("100");
  const [taxRatePct, setTaxRatePct] = useState("28");
  const [workLifeScore, setWorkLifeScore] = useState("8");
  const [growthScore, setGrowthScore] = useState("8");
  const [learningScore, setLearningScore] = useState("9");
  const [notes, setNotes] = useState("");

  const scoredOffers = useMemo(() => {
    const computed = jobOffers.map((o) => {
      const year1Gross = o.baseSalary + o.annualBonus + o.equityAnnual + o.signOnBonus;
      const recurringGross = o.baseSalary + o.annualBonus + o.equityAnnual;
      const estNetAnnual = recurringGross * (1 - Math.min(60, Math.max(0, o.taxRatePct)) / 100) + o.remoteSavingsAnnual;
      const estNetMonthly = estNetAnnual / 12;
      const colAdjusted = estNetAnnual * (100 / Math.max(40, o.colIndex || 100));
      return {
        offer: o,
        year1Gross,
        recurringGross,
        estNetAnnual,
        estNetMonthly,
        colAdjusted,
      };
    });

    const maxColAdj = Math.max(1, ...computed.map((c) => c.colAdjusted));
    const totalW = Math.max(1, compWeight + growthWeight + wlbWeight);

    return computed
      .map((c) => {
        const compScore10 = (c.colAdjusted / maxColAdj) * 10;
        const growthLearning = (c.offer.growthScore + c.offer.learningScore) / 2;
        const weightedScore =
          (compScore10 * compWeight +
            growthLearning * growthWeight +
            c.offer.workLifeScore * wlbWeight) /
          totalW;
        return {
          ...c,
          weightedScore: Number((weightedScore * 10).toFixed(1)),
        };
      })
      .sort((a, b) => b.weightedScore - a.weightedScore);
  }, [compWeight, growthWeight, jobOffers, wlbWeight]);

  const topOfferId = scoredOffers[0]?.offer.id;

  const handleAdd = () => {
    if (!company.trim() || !role.trim()) return;
    upsertJobOffer({
      company: company.trim(),
      role: role.trim(),
      location: location.trim() || "Remote",
      currency,
      baseSalary: Number(baseSalary) || 0,
      annualBonus: Number(annualBonus) || 0,
      equityAnnual: Number(equityAnnual) || 0,
      signOnBonus: Number(signOnBonus) || 0,
      remoteSavingsAnnual: Number(remoteSavingsAnnual) || 0,
      colIndex: Number(colIndex) || 100,
      taxRatePct: Number(taxRatePct) || 28,
      workLifeScore: Math.min(10, Math.max(1, Number(workLifeScore) || 7)),
      growthScore: Math.min(10, Math.max(1, Number(growthScore) || 7)),
      learningScore: Math.min(10, Math.max(1, Number(learningScore) || 8)),
      notes: notes.trim(),
    });
    setCompany("");
    setRole("");
    setNotes("");
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <GeminiCard className="space-y-3">
        <GeminiSectionHeader
          title="Offer Comparison & Take-Home Calculator"
          subtitle="Compare total compensation, COL-adjusted net pay, equity vesting & weighted lifestyle score"
          trailing={
            <OrvionCapsuleButton
              label={showForm ? "Close Form" : "Add Offer"}
              limeFill={!showForm}
              leadingIcon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => setShowForm((v) => !v)}
            />
          }
        />

        {/* Custom Weights */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 text-[11px]">
          <label className="space-y-1">
            <div className="flex justify-between font-semibold">
              <span>COL-Adjusted Pay Weight</span>
              <span>{compWeight}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={compWeight}
              onChange={(e) => setCompWeight(Number(e.target.value))}
              className="w-full accent-[#C6F432]"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Growth & Learning Weight</span>
              <span>{growthWeight}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={growthWeight}
              onChange={(e) => setGrowthWeight(Number(e.target.value))}
              className="w-full accent-[#C6F432]"
            />
          </label>
          <label className="space-y-1">
            <div className="flex justify-between font-semibold">
              <span>Work-Life Balance Weight</span>
              <span>{wlbWeight}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={wlbWeight}
              onChange={(e) => setWlbWeight(Number(e.target.value))}
              className="w-full accent-[#C6F432]"
            />
          </label>
        </div>

        {showForm && (
          <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              <input
                type="text"
                placeholder="Company"
                value={company}
                onChange={(e) => setCompany(e.target.value)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <input
                type="text"
                placeholder="Role Title"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <input
                type="text"
                placeholder="Location (e.g. Remote)"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              />
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as JobOfferComparisonItem["currency"])}
                className="rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
              >
                <option value="USD">USD ($)</option>
                <option value="INR">INR (₹)</option>
                <option value="EUR">EUR (€)</option>
                <option value="GBP">GBP (£)</option>
              </select>
              <label className="text-[10px] text-[#757B82] space-y-0.5">
                <span>Base Salary / yr</span>
                <input
                  type="number"
                  value={baseSalary}
                  onChange={(e) => setBaseSalary(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
                />
              </label>
              <label className="text-[10px] text-[#757B82] space-y-0.5">
                <span>Annual Bonus</span>
                <input
                  type="number"
                  value={annualBonus}
                  onChange={(e) => setAnnualBonus(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
                />
              </label>
              <label className="text-[10px] text-[#757B82] space-y-0.5">
                <span>Equity Vest / yr</span>
                <input
                  type="number"
                  value={equityAnnual}
                  onChange={(e) => setEquityAnnual(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
                />
              </label>
              <label className="text-[10px] text-[#757B82] space-y-0.5">
                <span>Sign-On Bonus (Yr 1)</span>
                <input
                  type="number"
                  value={signOnBonus}
                  onChange={(e) => setSignOnBonus(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
                />
              </label>
              <label className="text-[10px] text-[#757B82] space-y-0.5">
                <span>Remote / Commute Savings</span>
                <input
                  type="number"
                  value={remoteSavingsAnnual}
                  onChange={(e) => setRemoteSavingsAnnual(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
                />
              </label>
              <label className="text-[10px] text-[#757B82] space-y-0.5">
                <span>Cost-of-Living Index (100=avg)</span>
                <input
                  type="number"
                  value={colIndex}
                  onChange={(e) => setColIndex(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
                />
              </label>
              <label className="text-[10px] text-[#757B82] space-y-0.5">
                <span>Est. Tax Rate (%)</span>
                <input
                  type="number"
                  value={taxRatePct}
                  onChange={(e) => setTaxRatePct(e.target.value)}
                  className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2.5 py-1.5 text-[12px] text-[#111315] dark:text-[#F3F5F7]"
                />
              </label>
              <div className="grid grid-cols-3 gap-1">
                <label className="text-[10px] text-[#757B82]">
                  WLB
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={workLifeScore}
                    onChange={(e) => setWorkLifeScore(e.target.value)}
                    className="w-full rounded-lg border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2 py-1 text-[11px] text-[#111315] dark:text-[#F3F5F7]"
                  />
                </label>
                <label className="text-[10px] text-[#757B82]">
                  Growth
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={growthScore}
                    onChange={(e) => setGrowthScore(e.target.value)}
                    className="w-full rounded-lg border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2 py-1 text-[11px] text-[#111315] dark:text-[#F3F5F7]"
                  />
                </label>
                <label className="text-[10px] text-[#757B82]">
                  Learn
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={learningScore}
                    onChange={(e) => setLearningScore(e.target.value)}
                    className="w-full rounded-lg border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-2 py-1 text-[11px] text-[#111315] dark:text-[#F3F5F7]"
                  />
                </label>
              </div>
            </div>
            <input
              type="text"
              placeholder="Notes (team, vesting cliff, relocation, benefits)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-white dark:bg-[#16191D] px-3 py-1.5 text-[12px]"
            />
            <div className="flex justify-end">
              <OrvionCapsuleButton label="Save Offer" limeFill onClick={handleAdd} />
            </div>
          </div>
        )}
      </GeminiCard>

      {scoredOffers.length === 0 ? (
        <GeminiCard className="text-center py-8 space-y-2">
          <Scale className="w-6 h-6 mx-auto text-[#757B82]" />
          <p className="text-[13px] font-medium">No offers added yet. Click "Add Offer" to compare compensation side-by-side.</p>
        </GeminiCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {scoredOffers.map(({ offer, year1Gross, estNetAnnual, estNetMonthly, colAdjusted, weightedScore }) => {
            const isWinner = offer.id === topOfferId && scoredOffers.length > 1;
            return (
              <GeminiCard
                key={offer.id}
                className={`space-y-3 ${isWinner ? "ring-2 ring-[#C6F432]" : ""}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isWinner && (
                        <GeminiPill
                          text="Top Weighted Pick"
                          tone="lime"
                        />
                      )}
                      <GeminiPill text={`Score ${weightedScore}/100`} />
                      <GeminiPill text={offer.location} />
                    </div>
                    <h4 className="text-[16px] font-semibold mt-1 flex items-center gap-1.5">
                      {isWinner && <Trophy className="w-4 h-4 text-[#C6F432]" />}
                      {offer.company}
                    </h4>
                    <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">{offer.role}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteJobOffer(offer.id)}
                    title="Delete offer"
                    className="w-8 h-8 rounded-full border border-[#E0E3E6] dark:border-[#2B313A] flex items-center justify-center text-[#757B82] hover:text-red-500 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5">
                    <p className="text-[#757B82]">Year 1 Total Gross</p>
                    <p className="text-[14px] font-bold">{fmtMoney(year1Gross, offer.currency)}</p>
                  </div>
                  <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5">
                    <p className="text-[#757B82]">Est. Net Take-Home / yr</p>
                    <p className="text-[14px] font-bold text-[#10B981]">
                      {fmtMoney(estNetAnnual, offer.currency)}
                    </p>
                    <p className="text-[10px] text-[#757B82]">
                      ~{fmtMoney(estNetMonthly, offer.currency)} / mo
                    </p>
                  </div>
                  <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5">
                    <p className="text-[#757B82]">COL-Adjusted Real Pay</p>
                    <p className="text-[13px] font-bold">{fmtMoney(colAdjusted, offer.currency)}</p>
                    <p className="text-[10px] text-[#757B82]">COL index {offer.colIndex} • {offer.taxRatePct}% tax</p>
                  </div>
                  <div className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] p-2.5">
                    <p className="text-[#757B82]">Scores (out of 10)</p>
                    <p className="text-[12px] font-semibold">
                      WLB {offer.workLifeScore} • Growth {offer.growthScore} • Learn {offer.learningScore}
                    </p>
                  </div>
                </div>

                <p className="text-[11px] text-[#757B82] dark:text-[#98A0AA]">
                  Base {fmtMoney(offer.baseSalary, offer.currency)} • Bonus {fmtMoney(offer.annualBonus, offer.currency)} • Equity {fmtMoney(offer.equityAnnual, offer.currency)}/yr • Sign-on {fmtMoney(offer.signOnBonus, offer.currency)}
                </p>
                {offer.notes && (
                  <p className="text-[11px] italic text-[#757B82] dark:text-[#98A0AA]">{offer.notes}</p>
                )}
              </GeminiCard>
            );
          })}
        </div>
      )}
    </div>
  );
};
