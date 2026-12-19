import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Wind,
  X,
} from "lucide-react";
import { useNexus } from "../../context/NexusContext";

type AmbientMode = "OFF" | "BROWN_NOISE" | "SOFT_RAIN" | "WARM_DRONE";

const ZEN_PRESETS = [
  { label: "25m Sprint", minutes: 25 },
  { label: "50m Deep", minutes: 50 },
  { label: "5m Break", minutes: 5 },
];

export const ZenFocusOverlay: React.FC = () => {
  const {
    isZenMode,
    setIsZenMode,
    dailyTasks,
    toggleDailyTask,
    addStudyFocusSession,
    notifyStatus,
  } = useNexus();

  const todayKey = new Date().toISOString().slice(0, 10);
  const activeTasks = useMemo(
    () =>
      dailyTasks
        .filter((t) => !t.done)
        .sort((a, b) => {
          if (a.dateKey === todayKey && b.dateKey !== todayKey) return -1;
          if (a.priority === "TOP3" && b.priority !== "TOP3") return -1;
          return b.createdAt - a.createdAt;
        }),
    [dailyTasks, todayKey]
  );

  const [selectedTaskId, setSelectedTaskId] = useState<string>("");
  const [presetMinutes, setPresetMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [ambientMode, setAmbientMode] = useState<AmbientMode>("OFF");
  const [volume, setVolume] = useState(0.25);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const sourceNodeRef = useRef<AudioNode | null>(null);

  const activeTask =
    activeTasks.find((t) => t.id === selectedTaskId) || activeTasks[0] || null;

  const stopAudio = () => {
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
      // ignore audio cleanup issues
    }
  };

  // Stop audio on exit
  useEffect(() => {
    if (!isZenMode) {
      setIsRunning(false);
      stopAudio();
      setAmbientMode("OFF");
    }
  }, [isZenMode]);

  // Escape exits Zen Mode
  useEffect(() => {
    if (!isZenMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsZenMode(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isZenMode, setIsZenMode]);

  // Ambient Web Audio generator
  useEffect(() => {
    stopAudio();
    if (!isZenMode || ambientMode === "OFF") return;
    try {
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new Ctx();
      const gain = ctx.createGain();
      gain.gain.value = volume;
      gain.connect(ctx.destination);
      audioCtxRef.current = ctx;
      gainRef.current = gain;

      if (ambientMode === "WARM_DRONE") {
        const osc = ctx.createOscillator();
        osc.type = "sine";
        osc.frequency.value = 136.1;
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
    return () => stopAudio();
  }, [ambientMode, isZenMode, notifyStatus]);

  useEffect(() => {
    if (gainRef.current) gainRef.current.gain.value = volume;
  }, [volume]);

  // Countdown tick -> auto-logs session & stamps Time-Block via NexusContext
  useEffect(() => {
    if (!isZenMode || !isRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          addStudyFocusSession({
            targetType: "CODING",
            targetLabel: activeTask ? activeTask.title : "Zen Focus Sprint",
            minutes: presetMinutes,
          });
          notifyStatus(`Zen sprint logged (${presetMinutes}m) & stamped onto today's Time-Blocks!`);
          return presetMinutes * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [activeTask, addStudyFocusSession, isRunning, isZenMode, notifyStatus, presetMinutes]);

  if (!isZenMode) return null;

  const formatted = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(
    secondsLeft % 60
  ).padStart(2, "0")}`;
  const progressPct = Math.round(
    ((presetMinutes * 60 - secondsLeft) / Math.max(1, presetMinutes * 60)) * 100
  );

  return (
    <div className="fixed inset-0 z-[80] bg-[#0B0D0F] text-[#F3F5F7] flex flex-col justify-between p-6 sm:p-10 select-none">
      {/* Subtle ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, rgba(198, 244, 50, 0.25) 0%, transparent 55%)",
        }}
      />

      {/* Top minimal bar */}
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div className="inline-flex items-center gap-2 text-[12px] font-semibold tracking-wide text-[#98A0AA]">
          <Wind className="w-4 h-4 text-[#C6F432]" />
          <span>Zen Workspace</span>
        </div>
        <button
          type="button"
          onClick={() => setIsZenMode(false)}
          className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-full border border-[#2B313A] bg-[#16191D] text-[12px] font-semibold text-[#F3F5F7] hover:border-[#C6F432] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
          Exit (Esc)
        </button>
      </div>

      {/* Center calm focus stage */}
      <div className="relative z-10 max-w-xl mx-auto w-full text-center space-y-6">
        <div className="space-y-2">
          <p className="text-[11px] uppercase tracking-[0.2em] text-[#757B82] font-semibold">
            Single Active Focus
          </p>
          {activeTasks.length > 0 ? (
            <div className="flex flex-col items-center gap-2.5">
              <select
                aria-label="Choose active focus task"
                value={activeTask?.id || ""}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                className="max-w-full rounded-full bg-[#16191D] border border-[#2B313A] px-4 py-2 text-[14px] font-semibold text-center text-[#F3F5F7] outline-none focus:border-[#C6F432]"
              >
                {activeTasks.slice(0, 10).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.priority === "TOP3" ? "★ " : ""}
                    {t.title}
                  </option>
                ))}
              </select>
              {activeTask && (
                <button
                  type="button"
                  onClick={() => {
                    toggleDailyTask(activeTask.id);
                    notifyStatus(`Marked "${activeTask.title}" complete!`);
                  }}
                  className="inline-flex items-center gap-1.5 text-[11px] text-[#98A0AA] hover:text-[#C6F432] cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Task Complete
                </button>
              )}
            </div>
          ) : (
            <p className="text-[18px] font-semibold text-[#F3F5F7]">
              Deep Uninterrupted Work
            </p>
          )}
        </div>

        {/* Presets */}
        <div className="flex justify-center gap-2">
          {ZEN_PRESETS.map((p) => (
            <button
              key={p.minutes}
              type="button"
              onClick={() => {
                setIsRunning(false);
                setPresetMinutes(p.minutes);
                setSecondsLeft(p.minutes * 60);
              }}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold cursor-pointer ${
                presetMinutes === p.minutes
                  ? "bg-[#C6F432] text-[#111315]"
                  : "bg-[#16191D] border border-[#2B313A] text-[#98A0AA]"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        {/* Giant countdown */}
        <div className="text-[76px] sm:text-[108px] font-bold tracking-tight tabular-nums leading-none text-[#C6F432]">
          {formatted}
        </div>

        <div className="h-1.5 max-w-sm mx-auto rounded-full bg-[#1D2126] overflow-hidden">
          <div
            className="h-full bg-[#C6F432] transition-all duration-500"
            style={{ width: `${Math.max(1, progressPct)}%` }}
          />
        </div>

        {/* Controls */}
        <div className="flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="inline-flex items-center gap-2 h-12 px-7 rounded-full bg-[#C6F432] text-[#111315] text-[14px] font-bold cursor-pointer hover:bg-[#D7FA66]"
          >
            {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            {isRunning ? "Pause" : "Begin Focus"}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              setSecondsLeft(presetMinutes * 60);
            }}
            className="inline-flex items-center gap-1.5 h-12 px-5 rounded-full border border-[#2B313A] bg-[#16191D] text-[13px] font-semibold text-[#F3F5F7] cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Reset
          </button>
          <button
            type="button"
            onClick={() => {
              const elapsed = Math.max(
                1,
                Math.round((presetMinutes * 60 - secondsLeft) / 60) || presetMinutes
              );
              addStudyFocusSession({
                targetType: "CODING",
                targetLabel: activeTask ? activeTask.title : "Zen Focus Sprint",
                minutes: elapsed,
              });
              setIsRunning(false);
              setSecondsLeft(presetMinutes * 60);
              notifyStatus(`Logged ${elapsed}m sprint & added to today's Time-Blocks!`);
            }}
            className="inline-flex items-center gap-1.5 h-12 px-5 rounded-full border border-[#2B313A] bg-[#1D2126] text-[13px] font-semibold text-[#C6F432] cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Log Sprint
          </button>
        </div>
      </div>

      {/* Bottom ambient audio dock */}
      <div className="relative z-10 flex flex-wrap items-center justify-center gap-2.5">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-[#98A0AA]">
          {ambientMode === "OFF" ? (
            <VolumeX className="w-3.5 h-3.5" />
          ) : (
            <Volume2 className="w-3.5 h-3.5 text-[#C6F432]" />
          )}
          Ambient:
        </span>
        {(
          [
            ["OFF", "Silent"],
            ["BROWN_NOISE", "Brown Noise"],
            ["SOFT_RAIN", "Soft Rain"],
            ["WARM_DRONE", "Calm Drone"],
          ] as Array<[AmbientMode, string]>
        ).map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            onClick={() => setAmbientMode(mode)}
            className={`px-3 py-1 rounded-full text-[11px] font-semibold cursor-pointer ${
              ambientMode === mode
                ? "bg-[#C6F432] text-[#111315]"
                : "bg-[#16191D] border border-[#2B313A] text-[#98A0AA]"
            }`}
          >
            {label}
          </button>
        ))}
        {ambientMode !== "OFF" && (
          <input
            type="range"
            min={0.05}
            max={0.7}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Zen ambient volume"
            className="w-24 accent-[#C6F432]"
          />
        )}
      </div>
    </div>
  );
};
