import React from "react";
import { Briefcase, Code2, GraduationCap, Layers } from "lucide-react";
import { AUTOFILL_PERSONAS, AutofillPersona } from "../../utils/autofillPersona";

const ICONS: Record<AutofillPersona, React.ReactNode> = {
  DEVELOPER: <Code2 className="w-3.5 h-3.5" />,
  STUDENT: <GraduationCap className="w-3.5 h-3.5" />,
  PROFESSIONAL: <Briefcase className="w-3.5 h-3.5" />,
  ALL: <Layers className="w-3.5 h-3.5" />,
};

export const AutofillPersonaToggle: React.FC<{
  value: AutofillPersona;
  onChange: (next: AutofillPersona) => void;
  compact?: boolean;
}> = ({ value, onChange, compact = false }) => {
  return (
    <div
      role="radiogroup"
      aria-label="Autofill preference mode"
      className={`inline-flex items-center gap-0.5 p-1 rounded-xl bg-[#EEF0F3] dark:bg-[#191E25] border border-[#DFE2E7] dark:border-[#262C36] ${
        compact ? "w-full justify-between" : "flex-wrap"
      }`}
    >
      {AUTOFILL_PERSONAS.map((mode) => {
        const active = value === mode.id;
        return (
          <button
            key={mode.id}
            type="button"
            role="radio"
            aria-checked={active}
            title={mode.description}
            onClick={() => onChange(mode.id)}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg font-semibold transition-all cursor-pointer whitespace-nowrap ${
              compact ? "flex-1 px-2 py-1 text-[11px]" : "px-3 py-1.5 text-[12px]"
            } ${
              active
                ? "bg-[#C6F432] text-[#111315] shadow-xs"
                : "text-[#616872] dark:text-[#8E96A2] hover:text-[#111315] dark:hover:text-white"
            }`}
          >
            {ICONS[mode.id]}
            <span>{compact ? mode.shortLabel : mode.label}</span>
          </button>
        );
      })}
    </div>
  );
};
