import React from "react";
import { PrimaryHub } from "../../types/nexus";

interface ArizVedFooterProps {
  onNavigateHub: (hub: PrimaryHub) => void;
  onOpenSettings: () => void;
  onExportBackup: () => void;
  onOpenAgent: () => void;
}

export const ArizVedFooter: React.FC<ArizVedFooterProps> = ({
  onNavigateHub,
  onOpenSettings,
  onExportBackup,
  onOpenAgent,
}) => {
  return (
    <footer className="mt-12 w-full bg-[#000000] text-[#F3F5F7] border-t border-[#1D2126] no-print">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 sm:pt-14 pb-8">
        {/* Top 3-Area Layout matching reference */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-6 items-start">
          {/* Left: Brand identity + blurb + contact */}
          <div className="md:col-span-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg border border-[#C6F432]/60 bg-[#0D1012]">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 19L12 4L20 19H16.2L12 10.6L7.8 19H4Z"
                    fill="#FFFFFF"
                  />
                  <rect x="10.2" y="15.2" width="3.6" height="3.6" rx="0.6" fill="#C6F432" />
                </svg>
              </span>
              <span className="text-[19px] font-bold tracking-[0.22em] text-white uppercase">
                ARIZVED
              </span>
            </div>

            <p className="text-[13px] leading-relaxed text-[#98A0AA] max-w-xs">
              ZaQDesk &amp; MecoTab Studio. Local-first workspace, job scout, smart autofill &amp; browser hub engineered by ArizVed.
            </p>

            <div className="text-[12.5px] text-[#C8CED6] space-y-0.5">
              <a
                href="mailto:github.durgesh@gmail.com"
                className="hover:text-[#C6F432] transition-colors block"
              >
                github.durgesh@gmail.com
              </a>
            </div>
          </div>

          {/* Middle: 2 clean navigation columns */}
          <div className="md:col-span-4 grid grid-cols-2 gap-6 text-[13px]">
            <ul className="space-y-3 text-[#C8CED6]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHub(PrimaryHub.WORKSPACE)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Workspace
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHub(PrimaryHub.JOB_SCOUT)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Job Scout
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHub(PrimaryHub.CODOLIO)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Developer
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHub(PrimaryHub.STUDY_PDF)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Study PDF
                </button>
              </li>
            </ul>

            <ul className="space-y-3 text-[#C8CED6]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHub(PrimaryHub.SOCIAL)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Social Hub
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHub(PrimaryHub.GMAIL)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Gmail Alerts
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigateHub(PrimaryHub.PROFILE)}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Profile Vault
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Settings
                </button>
              </li>
            </ul>
          </div>

          {/* Right: 2 stacked action buttons matching reference */}
          <div className="md:col-span-3 flex flex-col gap-3 md:items-end">
            <button
              type="button"
              onClick={onExportBackup}
              className="w-full md:w-[190px] h-11 rounded-xl border border-[#2B313A] bg-[#0B0D0F] text-white text-[13px] font-semibold hover:border-[#4B525A] hover:bg-[#14171B] transition-colors cursor-pointer"
            >
              Export Backup
            </button>
            <button
              type="button"
              onClick={onOpenAgent}
              className="w-full md:w-[190px] h-11 rounded-xl bg-white text-[#0E1012] text-[13px] font-semibold hover:bg-[#C6F432] transition-colors cursor-pointer"
            >
              Open AI Agent
            </button>
          </div>
        </div>

        {/* Giant Halftone Dotted Wordmark: ArizVed */}
        <div className="mt-10 sm:mt-14 mb-6 sm:mb-8 select-none overflow-hidden" aria-label="ArizVed">
          <svg
            viewBox="0 0 1120 220"
            className="w-full h-auto block"
            role="img"
            aria-label="ArizVed halftone dotted wordmark"
          >
            <defs>
              <pattern
                id="arizvedHalftoneDots"
                width="10"
                height="10"
                patternUnits="userSpaceOnUse"
              >
                <circle cx="3.2" cy="3.2" r="2.1" fill="#8C939E" />
                <circle cx="8.2" cy="8.2" r="2.1" fill="#636A75" />
              </pattern>
              <linearGradient id="arizvedFadeMask" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="72%" stopColor="#FFFFFF" stopOpacity="0.88" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.45" />
              </linearGradient>
              <mask id="arizvedWordFade">
                <rect x="0" y="0" width="1120" height="220" fill="url(#arizvedFadeMask)" />
              </mask>
            </defs>
            <g mask="url(#arizvedWordFade)">
              <text
                x="50%"
                y="182"
                textAnchor="middle"
                fill="url(#arizvedHalftoneDots)"
                fontFamily="'Plus Jakarta Sans', system-ui, sans-serif"
                fontWeight="800"
                fontSize="214"
                letterSpacing="6"
              >
                ArizVed
              </text>
            </g>
          </svg>
        </div>

        {/* Bottom Hairline Copyright Bar */}
        <div className="pt-5 border-t border-[#1A1E24] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11.5px] text-[#7D8590]">
          <p>© 2026 ArizVed. All rights reserved.</p>
          <p>Developed by ArizVed — Local-first browser &amp; productivity studio.</p>
        </div>
      </div>
    </footer>
  );
};
