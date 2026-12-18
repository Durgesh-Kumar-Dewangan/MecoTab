import React, { useId } from "react";
import { Search, X } from "lucide-react";

export const OrvionBrandMark: React.FC<{ onClick?: () => void; className?: string }> = ({
  onClick,
  className = "",
}) => {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="NexusDesk Home"
      className={`shrink-0 inline-flex items-center justify-center rounded-lg p-1 transition-opacity hover:opacity-80 cursor-pointer ${className}`}
    >
      <svg width="26" height="26" viewBox="0 0 32 32" fill="none" className="text-[#111315] dark:text-[#F3F5F7]">
        <line x1="7.2" y1="12" x2="10.8" y2="16.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="7.2" y1="20.8" x2="10.8" y2="16.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="10.8" y1="16.4" x2="16" y2="13.2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="16" y1="13.2" x2="21.2" y2="16.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="24.8" y1="12" x2="21.2" y2="16.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="24.8" y1="20.8" x2="21.2" y2="16.4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        {[
          [16, 5.6],
          [16, 13.2],
          [7.2, 12],
          [24.8, 12],
          [7.2, 20.8],
          [24.8, 20.8],
          [16, 26.8],
          [10.8, 16.4],
          [21.2, 16.4],
        ].map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r="2.7" fill="currentColor" />
        ))}
      </svg>
    </button>
  );
};

export const MiniIconButton: React.FC<{
  icon: React.ReactNode;
  title: string;
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  selected?: boolean;
  limeAccent?: boolean;
  sizeClass?: string;
  className?: string;
  disabled?: boolean;
}> = ({
  icon,
  title,
  onClick,
  selected = false,
  limeAccent = false,
  sizeClass = "w-9 h-9",
  className = "",
  disabled = false,
}) => {
  const bg = limeAccent
    ? "bg-[#C6F432] text-[#111315] border-transparent"
    : selected
      ? "bg-[#111315] text-white dark:bg-[#F3F5F7] dark:text-[#111315] border-transparent"
      : "bg-white dark:bg-[#16191D] text-[#111315] dark:text-[#F3F5F7] border border-[#E0E3E6] dark:border-[#2B313A] hover:bg-[#F6F7F7] dark:hover:bg-[#1D2126]";

  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`shrink-0 inline-flex items-center justify-center rounded-full transition-colors cursor-pointer disabled:opacity-45 ${sizeClass} ${bg} ${className}`}
    >
      {icon}
    </button>
  );
};

export const OrvionCapsuleButton: React.FC<{
  label: string;
  onClick?: () => void;
  leadingIcon?: React.ReactNode;
  filledDark?: boolean;
  limeFill?: boolean;
  disabled?: boolean;
  className?: string;
}> = ({
  label,
  onClick,
  leadingIcon,
  filledDark = false,
  limeFill = false,
  disabled = false,
  className = "",
}) => {
  const style = limeFill
    ? "bg-[#C6F432] text-[#111315] border-transparent hover:bg-[#D7FA66]"
    : filledDark
      ? "bg-[#111315] text-white dark:bg-[#F3F5F7] dark:text-[#111315] border-transparent hover:opacity-90"
      : "bg-white dark:bg-[#16191D] text-[#111315] dark:text-[#F3F5F7] border border-[#E0E3E6] dark:border-[#2B313A] hover:bg-[#F6F7F7] dark:hover:bg-[#1D2126]";

  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap inline-flex items-center justify-center gap-1.5 min-h-[38px] px-3.5 py-2 rounded-full text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-45 ${style} ${className}`}
    >
      {leadingIcon}
      <span>{label}</span>
    </button>
  );
};

export const GeminiCard: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  subtle?: boolean;
  className?: string;
}> = ({ children, onClick, subtle = false, className = "" }) => {
  const bg = subtle
    ? "bg-[#F6F7F7] dark:bg-[#1D2126]"
    : "bg-white dark:bg-[#16191D]";
  return (
    <div
      onClick={onClick}
      className={`rounded-[20px] border border-[#E0E3E6]/80 dark:border-[#2B313A] p-[18px] ${bg} ${
        onClick ? "cursor-pointer transition-colors hover:border-[#111315]/30 dark:hover:border-[#F3F5F7]/30" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
};

export const GeminiHeroCard: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = "" }) => {
  return (
    <div
      className={`relative overflow-hidden rounded-[24px] border border-[#E0E3E6]/80 dark:border-[#2B313A] bg-white dark:bg-[#16191D] p-[18px] ${className}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute -top-12 -right-10 w-56 h-56 rounded-full opacity-25 blur-2xl"
        style={{ background: "radial-gradient(circle, #C6F432 0%, transparent 70%)" }}
      />
      <div className="relative z-10">{children}</div>
    </div>
  );
};

export const OrvionHatchBarChart: React.FC<{
  labels: string[];
  values: number[];
  highlightIndex: number;
  highlightBadgeText: string;
}> = ({ labels, values, highlightIndex, highlightBadgeText }) => {
  const patternId = useId();
  const maxVal = Math.max(1, ...values);

  return (
    <div className="w-full">
      <div className="relative h-[106px] w-full flex items-end gap-2 pt-5">
        <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
          <defs>
            <pattern
              id={patternId}
              width="7"
              height="7"
              patternTransform="rotate(45 0 0)"
              patternUnits="userSpaceOnUse"
            >
              <line x1="0" y1="0" x2="0" y2="7" stroke="#A7ADB4" strokeOpacity="0.65" strokeWidth="1.6" />
            </pattern>
          </defs>
        </svg>

        {values.map((v, idx) => {
          const pct = Math.max(18, Math.min(100, Math.round((v / maxVal) * 100)));
          const isHighlight = idx === highlightIndex;
          return (
            <div key={idx} className="flex-1 h-full flex items-end">
              {isHighlight ? (
                <div
                  className="w-full rounded-t-[10px] border border-[#A7ADB4]/60 overflow-hidden bg-[#E7E9EB]/50 dark:bg-[#23282F]/60 relative"
                  style={{ height: `${pct}%` }}
                >
                  <svg className="w-full h-full" preserveAspectRatio="none">
                    <rect width="100%" height="100%" fill={`url(#${patternId})`} />
                  </svg>
                </div>
              ) : (
                <div
                  className="w-full rounded-t-[10px] bg-[#E7E9EB] dark:bg-[#23282F]"
                  style={{ height: `${pct}%` }}
                />
              )}
            </div>
          );
        })}

        {highlightBadgeText && (
          <span className="absolute top-0 right-0 rounded-full bg-[#C6F432] text-[#111315] text-[11px] font-semibold px-2.5 py-0.5 tabular-nums">
            {highlightBadgeText}
          </span>
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-[11px] text-[#757B82] dark:text-[#98A0AA]">
        {labels.map((lbl, idx) => (
          <span key={idx} className="flex-1 text-center">
            {lbl}
          </span>
        ))}
      </div>
    </div>
  );
};

export const OrvionHatchSplineChart: React.FC<{
  points: number[];
  deltaBadgeText: string;
}> = ({ points, deltaBadgeText }) => {
  const patternId = useId();
  const minV = Math.min(...points);
  const maxV = Math.max(...points) === minV ? minV + 1 : Math.max(...points);

  const w = 320;
  const h = 86;
  const padY = 12;
  const usableH = h - padY * 2;
  const stepX = w / Math.max(1, points.length - 1);

  const coords = points.map((v, i) => {
    const norm = (v - minV) / (maxV - minV);
    return { x: i * stepX, y: h - padY - norm * usableH };
  });

  let lineD = "";
  if (coords.length > 0) {
    lineD = `M ${coords[0].x} ${coords[0].y}`;
    for (let i = 0; i < coords.length - 1; i++) {
      const p0 = coords[i];
      const p1 = coords[i + 1];
      const cx = (p0.x + p1.x) / 2;
      lineD += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
    }
  }
  const areaD =
    coords.length > 0 ? `${lineD} L ${coords[coords.length - 1].x} ${h} L ${coords[0].x} ${h} Z` : "";

  return (
    <div className="relative w-full h-[86px]">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-full overflow-visible" preserveAspectRatio="none">
        <defs>
          <pattern
            id={patternId}
            width="8"
            height="8"
            patternTransform="rotate(45 0 0)"
            patternUnits="userSpaceOnUse"
          >
            <line x1="0" y1="0" x2="0" y2="8" stroke="#A7ADB4" strokeOpacity="0.55" strokeWidth="1.3" />
          </pattern>
        </defs>
        {areaD && <path d={areaD} fill={`url(#${patternId})`} />}
        {lineD && (
          <path
            d={lineD}
            fill="none"
            stroke="currentColor"
            strokeOpacity="0.72"
            strokeWidth="2"
            strokeLinecap="round"
          />
        )}
        {coords.map((pt, i) => (
          <circle key={i} cx={pt.x} cy={pt.y} r="3" fill="currentColor" fillOpacity="0.75" />
        ))}
      </svg>
      {deltaBadgeText && (
        <span className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full bg-[#C6F432] text-[#111315] text-[11px] font-semibold px-2.5 py-0.5 tabular-nums">
          {deltaBadgeText}
        </span>
      )}
    </div>
  );
};

export const OrvionRatioBarRow: React.FC<{
  label: string;
  percent: number;
  highlightLime?: boolean;
}> = ({ label, percent, highlightLime = false }) => {
  const clamped = Math.max(0, Math.min(100, percent));
  const widthPct = Math.max(18, clamped);

  return (
    <div className="flex items-center gap-2.5 w-full">
      <span className="w-24 shrink-0 truncate text-[12px] text-[#757B82] dark:text-[#98A0AA]">
        {label}
      </span>
      <div className="flex-1 h-7 rounded-[10px] bg-[#F6F7F7] dark:bg-[#1D2126] overflow-hidden flex items-center">
        <div
          className={`h-full rounded-[10px] flex items-center px-2.5 transition-all ${
            highlightLime ? "bg-[#C6F432]" : "bg-[#E7E9EB] dark:bg-[#23282F]"
          }`}
          style={{ width: `${widthPct}%` }}
        >
          <span
            className={`text-[11px] font-semibold tabular-nums ${
              highlightLime ? "text-[#111315]" : "text-[#111315] dark:text-[#F3F5F7]"
            }`}
          >
            {clamped}%
          </span>
        </div>
      </div>
    </div>
  );
};

export const GeminiSegmentedBar: React.FC<{
  options: string[];
  selectedIndex: number;
  onSelect: (index: number) => void;
  className?: string;
}> = ({ options, selectedIndex, onSelect, className = "" }) => {
  return (
    <div
      className={`w-full rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] p-1 flex items-center gap-1 ${className}`}
    >
      {options.map((label, idx) => {
        const selected = idx === selectedIndex;
        return (
          <button
            key={label}
            type="button"
            onClick={() => onSelect(idx)}
            className={`flex-1 min-h-[38px] px-2 py-1.5 rounded-full text-[13px] whitespace-nowrap transition-colors cursor-pointer ${
              selected
                ? "bg-[#111315] text-white dark:bg-white dark:text-[#111315] font-semibold shadow-xs"
                : "text-[#757B82] dark:text-[#98A0AA] hover:text-[#111315] dark:hover:text-[#F3F5F7] font-medium"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
};

export const GeminiScoreBadge: React.FC<{ scorePercent: number }> = ({ scorePercent }) => {
  const clamped = Math.max(0, Math.min(100, scorePercent));
  const isHigh = clamped >= 85;
  const r = 5;
  const c = 2 * Math.PI * r;
  const offset = c * (1 - clamped / 100);

  return (
    <span
      className={`shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold tabular-nums ${
        isHigh
          ? "bg-[#C6F432] text-[#111315]"
          : "bg-[#E7E9EB] dark:bg-[#23282F] text-[#111315] dark:text-[#F3F5F7]"
      }`}
    >
      <svg width="14" height="14" viewBox="0 0 14 14">
        <circle cx="7" cy="7" r={r} fill="none" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.2" />
        <circle
          cx="7"
          cy="7"
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 7 7)"
        />
      </svg>
      {clamped}%
    </span>
  );
};

export const GeminiMonogramBadge: React.FC<{
  initials: string;
  lime?: boolean;
  sizeClass?: string;
}> = ({ initials, lime = false, sizeClass = "w-10 h-10" }) => {
  return (
    <div
      className={`shrink-0 rounded-full flex items-center justify-center font-semibold text-[13px] ${sizeClass} ${
        lime
          ? "bg-[#C6F432] text-[#111315]"
          : "bg-[#E7E9EB] dark:bg-[#23282F] text-[#111315] dark:text-[#F3F5F7]"
      }`}
    >
      {initials.slice(0, 2).toUpperCase()}
    </div>
  );
};

export const GeminiSearchBar: React.FC<{
  query: string;
  onQueryChange: (q: string) => void;
  placeholder: string;
  className?: string;
}> = ({ query, onQueryChange, placeholder, className = "" }) => {
  return (
    <div
      className={`min-h-[44px] rounded-full bg-white dark:bg-[#16191D] border border-[#E0E3E6] dark:border-[#2B313A] px-3.5 py-2 flex items-center gap-2 ${className}`}
    >
      <Search className="w-4 h-4 text-[#757B82] dark:text-[#98A0AA] shrink-0" />
      <input
        type="text"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
        placeholder={placeholder}
        className="flex-1 bg-transparent text-[14px] text-[#111315] dark:text-[#F3F5F7] placeholder:text-[#757B82] dark:placeholder:text-[#98A0AA] focus:outline-none"
      />
      {query && (
        <button
          type="button"
          onClick={() => onQueryChange("")}
          aria-label="Clear search"
          className="text-[#757B82] hover:text-[#111315] dark:hover:text-[#F3F5F7] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
};

export const GeminiFilterPill: React.FC<{
  label: string;
  selected: boolean;
  onClick: () => void;
  leadingIcon?: React.ReactNode;
}> = ({ label, selected, onClick, leadingIcon }) => {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1.5 min-h-[34px] px-3.5 py-1.5 rounded-full text-[12px] transition-colors cursor-pointer ${
        selected
          ? "bg-[#111315] text-white dark:bg-[#F3F5F7] dark:text-[#111315] font-semibold border border-transparent"
          : "bg-white dark:bg-[#16191D] text-[#757B82] dark:text-[#98A0AA] border border-[#E0E3E6] dark:border-[#2B313A] hover:text-[#111315] dark:hover:text-[#F3F5F7] font-medium"
      }`}
    >
      {leadingIcon}
      <span>{label}</span>
    </button>
  );
};

export const GeminiPill: React.FC<{
  text: string;
  tone?: "neutral" | "lime" | "dark" | "danger" | "amber";
  icon?: React.ReactNode;
}> = ({ text, tone = "neutral", icon }) => {
  const styles =
    tone === "lime"
      ? "bg-[#C6F432] text-[#111315]"
      : tone === "dark"
        ? "bg-[#111315] text-white dark:bg-[#F3F5F7] dark:text-[#111315]"
        : tone === "danger"
          ? "bg-[#FEECEC] text-[#DC2626] dark:bg-[#38191B] dark:text-[#F87171]"
          : tone === "amber"
            ? "bg-[#FEF4DE] text-[#B45309] dark:bg-[#33260F] dark:text-[#FCD34D]"
            : "bg-[#E7E9EB] dark:bg-[#23282F] text-[#111315] dark:text-[#F3F5F7]";

  return (
    <span
      className={`shrink-0 whitespace-nowrap inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium ${styles}`}
    >
      {icon}
      <span>{text}</span>
    </span>
  );
};

export const GeminiSectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
}> = ({ title, subtitle, trailing }) => {
  return (
    <div className="flex items-center justify-between gap-3 w-full">
      <div className="min-w-0">
        <h2 className="text-[19px] font-semibold tracking-tight text-[#111315] dark:text-[#F3F5F7]">
          {title}
        </h2>
        {subtitle && (
          <p className="text-[12px] text-[#757B82] dark:text-[#98A0AA]">{subtitle}</p>
        )}
      </div>
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
};

export const GeminiEmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  message: string;
  action?: React.ReactNode;
}> = ({ icon, title, message, action }) => {
  return (
    <GeminiCard className="text-center">
      <div className="py-6 px-2 flex flex-col items-center">
        <div className="w-10 h-10 rounded-full bg-[#C6F432] text-[#111315] flex items-center justify-center mb-3">
          {icon}
        </div>
        <h3 className="text-[16px] font-semibold text-[#111315] dark:text-[#F3F5F7]">{title}</h3>
        <p className="text-[13px] text-[#757B82] dark:text-[#98A0AA] mt-1 max-w-md">{message}</p>
        {action && <div className="mt-3.5">{action}</div>}
      </div>
    </GeminiCard>
  );
};
