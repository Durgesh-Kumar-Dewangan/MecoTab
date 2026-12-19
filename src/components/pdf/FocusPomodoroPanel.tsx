import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Flame,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { StudyFocusSession } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import {
  GeminiCard,
  GeminiFilterPill,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

type AmbientSoundMode = "OFF" | "BROWN_NOISE" | "SOFT_RAIN" | "WARM_DRONE";
type TimerPreset = { label: string; minutes: number };

const PRESETS: TimerPreset[] = [
  { label: "Focus 25m", minutes: 25 },
  { label: "Deep 50m", minutes: 50 },
  { label: "Short Break 5m", minutes: 5 },
  { label: "Long Break 15m", minutes: 15 },
];

export const FocusPomodoroPanel: React.FC = () => {
  const {
    pdfDocuments,
    devFolders,
    studyFocusSessions,
    addStudyFocusSession,
    notifyStatus,
  } = useNexus();

  const [presetMinutes, setPresetMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [targetType, setTargetType] = useState<StudyFocusSession["targetType"]>("PDF");
  const [targetLabel, setTargetLabel] = useState(
    pdfDocuments[0]?.title || "System Design Interview Guide"
  );
  const [ambientMode, setAmbientMode] = useState<AmbientSoundMode>("OFF");
  const [volume, setVolume] = useState(0.28);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const sourceNodeRef = useRef<AudioNode | null>(null);

  const stopAmbientAudio = () => {
    try {
      if (sourceNodeRef.current && "stop" in sourceNodeRef.current) {
        (sourceNodeRef.current as OscillatorNode | AudioBufferSourceNode).stop();
      }
      sourceNodeRef.current?.disconnect();
      sourceNodeRef.current = null;
      gainRef.current?.disconnect();
      gainRef.current = null;
      if (audioCtxRef.current) {
        void audioCtxRef.current.close();
        audioCtxRef.current = null;
      }
    } catch {
      // Ignore cleanup
    }
  };

  useEffect(() => {
    stopAmbientAudio();
    if (ambientMode === "OFF") return;

    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new Ctx();
      const gain = ctx.createGain();
      gain.gain.value = volume;
      gain.connect(ctx.destination);
      audioCtxRef.current = ctx;
      gainRef.current = gain;

      if (ambientMode === "WARM_DRONE") {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = 136.1; // Calm focus drone
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = 260;
        osc.connect(filter);
        filter.connect(gain);
        osc.start();
        sourceNodeRef.current = osc;
      } else {
        const bufferSize = ctx.sampleRate * 2;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const output = buffer.getChannelData(0);
        let lastOut = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          if (ambientMode === "BROWN_NOISE") {
            output[i] = (lastOut + 0.02 * white) / 1.02;
            lastOut = output[i];
            output[i] *= 3.2;
          } else {
            // Soft Rain filtered noise
            output[i] = white * 0.45;
          }
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        noise.loop = true;
        const filter = ctx.createBiquadFilter();
        filter.type = "lowpass";
        filter.frequency.value = ambientMode === "BROWN_NOISE" ? 320 : 1200;
        noise.connect(filter);
        filter.connect(gain);
        noise.start();
        sourceNodeRef.current = noise;
      }
    } catch {
      notifyStatus("Web Audio unavailable on this device.");
    }

    return () => stopAmbientAudio();
  }, [ambientMode, notifyStatus]);

  useEffect(() => {
    if (gainRef.current) {
      gainRef.current.gain.value = volume;
    }
  }, [volume]);

  useEffect(() => {
    if (!isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          addStudyFocusSession({
            targetType,
            targetLabel: targetLabel || targetType,
            minutes: presetMinutes,
          });
          return presetMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [addStudyFocusSession, isRunning, presetMinutes, targetLabel, targetType]);

  const formattedTime = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(
    secondsLeft % 60
  ).padStart(2, "0")}`;
  const progressPct = Math.round(((presetMinutes * 60 - secondsLeft) / Math.max(1, presetMinutes * 60)) * 100);

  const stats = useMemo(() => {
    const todayKey = new Date().toISOString().slice(0, 10);
    const totalMinutes = studyFocusSessions.reduce((acc, s) => acc + s.minutes, 0);
    const todayMinutes = studyFocusSessions
      .filter((s) => s.dateKey === todayKey)
      .reduce((acc, s) => acc + s.minutes, 0);

    const last7Days: Array<{ label: string; key: string; minutes: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86_400_000);
      const key = d.toISOString().slice(0, 10);
      const label = d.toLocaleDateString(undefined, { weekday: "short" });
      const minutes = studyFocusSessions
        .filter((s) => s.dateKey === key)
        .reduce((acc, s) => acc + s.minutes, 0);
      last7Days.push({ label, key, minutes });
    }

    let streak = 0;
    const uniqueDays = new Set(studyFocusSessions.map((s) => s.dateKey));
    for (let i = 0; i < 365; i++) {
      const dKey = new Date(Date.now() - i * 86_400_000).toISOString().slice(0, 10);
      if (uniqueDays.has(dKey)) streak += 1;
      else if (i > 0) break;
    }

    return { totalMinutes, todayMinutes, last7Days, streak };
  }, [studyFocusSessions]);

  const maxDayMinutes = Math.max(25, ...stats.last7Days.map((d) => d.minutes));

  const targetChoices = useMemo(() => {
    if (targetType === "PDF") return pdfDocuments.map((d) => d.title);
    if (targetType === "CODING") return devFolders.map((f) => f.name);
    if (targetType === "FLASHCARDS") return ["Spaced-Repetition Deck", "PDF Notes Review"];
    return ["Mock Interview Practice", "System Design Prep", "Behavioral STAR Stories"];
  }, [devFolders, pdfDocuments, targetType]);

  return (
    <div className="space-y-4">
      <GeminiCard className="space-y-4">
        <GeminiSectionHeader
          title="Focus Pomodoro Timer & Ambient Audio"
          subtitle="Link deep-work sessions to PDF books, flashcards, coding folders, or interview prep — with built-in Web Audio focus sounds"
          trailing={
            <GeminiPill
              text={`${stats.streak} Day Streak`}
              tone="lime"
            />
          }
        />

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Timer Dial */}
          <div className="md:col-span-5 rounded-[24px] bg-[#111315] text-white dark:bg-[#1D2126] border border-[#2B313A] p-5 text-center space-y-3">
            <div className="flex flex-wrap justify-center gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setIsRunning(false);
                    setPresetMinutes(p.minutes);
                    setSecondsLeft(p.minutes * 60);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-semibold cursor-pointer ${
                    presetMinutes === p.minutes
                      ? "bg-[#C6F432] text-[#111315]"
                      : "bg-[#1D2126] dark:bg-[#111315] text-[#98A0AA] border border-[#2B313A]"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            <div className="text-[48px] sm:text-[54px] font-bold tracking-tight tabular-nums leading-none text-[#C6F432]">
              {formattedTime}
            </div>

            <div className="h-2 rounded-full bg-[#2B313A] overflow-hidden">
              <div
                className="h-full bg-[#C6F432] transition-all duration-500"
                style={{ width: `${Math.max(2, progressPct)}%` }}
              />
            </div>

            <div className="flex flex-wrap justify-center gap-2">
              <OrvionCapsuleButton
                label={isRunning ? "Pause" : "Start Focus"}
                limeFill={!isRunning}
                leadingIcon={isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                onClick={() => setIsRunning((r) => !r)}
              />
              <OrvionCapsuleButton
                label="Reset"
                leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
                onClick={() => {
                  setIsRunning(false);
                  setSecondsLeft(presetMinutes * 60);
                }}
              />
              <OrvionCapsuleButton
                label="Log Now"
                filledDark
                onClick={() => {
                  const elapsedMin = Math.max(1, Math.round((presetMinutes * 60 - secondsLeft) / 60) || presetMinutes);
                  addStudyFocusSession({
                    targetType,
                    targetLabel: targetLabel || targetType,
                    minutes: elapsedMin,
                  });
                  setIsRunning(false);
                  setSecondsLeft(presetMinutes * 60);
                }}
              />
            </div>
          </div>

          {/* Target Linking + Ambient Sound */}
          <div className="md:col-span-7 space-y-3">
            <div className="space-y-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82]">
                Link Session To
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(["PDF", "FLASHCARDS", "CODING", "INTERVIEW"] as const).map((t) => (
                  <GeminiFilterPill
                    key={t}
                    label={t}
                    selected={targetType === t}
                    onClick={() => {
                      setTargetType(t);
                      if (t === "PDF") setTargetLabel(pdfDocuments[0]?.title || "Study PDF");
                      else if (t === "CODING") setTargetLabel(devFolders[0]?.name || "Coding Folder");
                      else if (t === "FLASHCARDS") setTargetLabel("Spaced-Repetition Deck");
                      else setTargetLabel("Interview Prep");
                    }}
                  />
                ))}
              </div>
              <select
                aria-label="Select focus target"
                value={targetLabel}
                onChange={(e) => setTargetLabel(e.target.value)}
                className="w-full h-9 rounded-xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3 text-[12px]"
              >
                {targetChoices.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-2xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] font-semibold flex items-center gap-1.5">
                  {ambientMode === "OFF" ? (
                    <VolumeX className="w-4 h-4 text-[#757B82]" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#C6F432]" />
                  )}
                  Zero-Download Ambient Focus Audio
                </span>
                <input
                  type="range"
                  min={0.05}
                  max={0.7}
                  step={0.05}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="Ambient volume"
                  className="w-24 accent-[#C6F432]"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: "OFF", label: "Off" },
                    { id: "BROWN_NOISE", label: "Deep Brown Noise" },
                    { id: "SOFT_RAIN", label: "Soft Rain" },
                    { id: "WARM_DRONE", label: "Calm Drone" },
                  ] as Array<{ id: AmbientSoundMode; label: string }>
                ).map((m) => (
                  <GeminiFilterPill
                    key={m.id}
                    label={m.label}
                    selected={ambientMode === m.id}
                    onClick={() => setAmbientMode(m.id)}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </GeminiCard>

      {/* Weekly Streak Analytics */}
      <GeminiCard className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Flame className="w-4 h-4 text-[#C6F432]" />
            <h3 className="text-[14px] font-semibold">7-Day Study Streak & Deep-Work Log</h3>
          </div>
          <div className="flex gap-2 text-[11px] font-semibold">
            <GeminiPill text={`Today: ${stats.todayMinutes}m`} tone="lime" />
            <GeminiPill text={`Total: ${stats.totalMinutes}m`} tone="dark" />
          </div>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-28 pt-2">
          {stats.last7Days.map((d) => {
            const pct = Math.max(8, Math.round((d.minutes / maxDayMinutes) * 100));
            return (
              <div key={d.key} className="flex flex-col items-center gap-1 h-full justify-end">
                <span className="text-[10px] text-[#757B82] tabular-nums">
                  {d.minutes > 0 ? `${d.minutes}m` : ""}
                </span>
                <div
                  className={`w-full rounded-t-lg transition-all ${
                    d.minutes > 0 ? "bg-[#C6F432]" : "bg-[#E0E3E6] dark:bg-[#2B313A]"
                  }`}
                  style={{ height: `${d.minutes > 0 ? pct : 10}%` }}
                />
                <span className="text-[10px] font-medium text-[#757B82]">{d.label}</span>
              </div>
            );
          })}
        </div>
      </GeminiCard>
    </div>
  );
};
