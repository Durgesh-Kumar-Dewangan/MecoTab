import React from "react";
import { PrimaryHub } from "../../types/nexus";
import { ArizVedMotionWordmark } from "./ArizVedMotionWordmark";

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
              <img
                src="./mecotab-logo.png"
                alt="MecoTab logo"
                className="w-8 h-8 rounded-lg object-cover border border-[#C6F432]/40 bg-[#0D1012]"
              />
              <span className="text-[19px] font-bold tracking-[0.18em] text-white uppercase">
                MECOTAB
              </span>
            </div>

            <p className="text-[13px] leading-relaxed text-[#98A0AA] max-w-xs">
              Local-first workspace, job scout, smart autofill &amp; browser hub.
            </p>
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

        {/* Animated Halftone Dotted Wordmark: MecoTab */}
        <ArizVedMotionWordmark />

        {/* Bottom Hairline Copyright Bar */}
        <div className="pt-5 border-t border-[#1A1E24] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-[11.5px] text-[#7D8590]">
          <p>© 2026 MecoTab. All rights reserved.</p>
          <p>MecoTab — Local-first browser &amp; productivity studio.</p>
        </div>
      </div>
    </footer>
  );
};
