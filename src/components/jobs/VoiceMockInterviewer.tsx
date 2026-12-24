import React, { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Mic,
  MicOff,
  RotateCcw,
  Sparkles,
  Trash2,
  Volume2,
} from "lucide-react";
import { AppliedJobRecord, VoicePracticeAttempt } from "../../types/nexus";
import { useNexus } from "../../context/NexusContext";
import { isSidePanelLikeView, openExtensionFullTab } from "../../utils/chromeExtSync";
import {
  GeminiCard,
  GeminiPill,
  GeminiSectionHeader,
  OrvionCapsuleButton,
} from "../BrandAndPrimitives";

const FILLER_REGEX =
  /\b(um+|uh+|like|basically|actually|you know|sort of|kind of|literally|right|okay so)\b/gi;

const STAR_CUES: Record<string, RegExp> = {
  Situation: /\b(situation|context|when|while|at\s+\w+|during|team|project|faced)\b/i,
  Task: /\b(task|goal|needed|responsible|challenge|problem|objective|assigned)\b/i,
  Action: /\b(built|designed|implemented|led|refactored|created|optimized|deployed|wrote|fixed|architected|migrated|tested)\b/i,
  Result: /\b(result|reduced|improved|increased|saved|percent|%|\d+x|faster|latency|revenue|users|shipped|launched)\b/i,
};

interface SpeechRecLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecLike;
    webkitSpeechRecognition?: new () => SpeechRecLike;
  };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

export const VoiceMockInterviewer: React.FC<{
  record: AppliedJobRecord;
}> = ({ record }) => {
  const {
    profile,
    addVoicePracticeAttempt,
    deleteVoicePracticeAttempt,
    notifyStatus,
  } = useNexus();

  const defaultPrompts = [
    `Tell me about a high-impact system or feature you built that matches the ${record.title} role at ${record.company}.`,
    `Walk through a hard debugging, performance, or scaling challenge you solved recently.`,
    `Why do you want to join ${record.company}, and how do your core skills fit this team?`,
    ...(record.interviewRounds ?? [])
      .map((r) => r.questionsAsked.trim())
      .filter(Boolean)
      .slice(0, 3),
  ];

  const [prompt, setPrompt] = useState(defaultPrompts[0] || "");
  const [transcript, setTranscript] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [speechSupported] = useState(() => Boolean(getSpeechRecognitionCtor()));
  const [lastAttempt, setLastAttempt] = useState<VoicePracticeAttempt | null>(null);

  const recRef = useRef<SpeechRecLike | null>(null);
  const timerRef = useRef<number | null>(null);
  const startedAtRef = useRef<number>(0);

  useEffect(() => {
    setPrompt(
      `Tell me about a high-impact system or feature you built that matches the ${record.title} role at ${record.company}.`
    );
    setLastAttempt(null);
  }, [record.id, record.company, record.title]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // Ignore cleanup
      }
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  const stopListening = () => {
    try {
      recRef.current?.stop();
    } catch {
      // Ignore
    }
    recRef.current = null;
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    setIsListening(false);
  };

  const startListening = () => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      notifyStatus("Live mic recognition unavailable in this browser — type or dictate into the box to grade!");
      return;
    }
    try {
      const rec = new Ctor();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      const baseText = transcript.trim() ? transcript.trim() + " " : "";
      rec.onresult = (ev) => {
        let out = "";
        for (let i = 0; i < ev.results.length; i++) {
          out += ev.results[i][0].transcript + " ";
        }
        setTranscript((baseText + out).trim());
      };
      rec.onerror = (ev) => {
        notifyStatus(`Microphone note: ${ev.error || "permission needed"}`);
        stopListening();
      };
      rec.onend = () => {
        setIsListening(false);
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
      };
      recRef.current = rec;
      startedAtRef.current = Date.now();
      setElapsedSec(0);
      setIsListening(true);
      timerRef.current = window.setInterval(() => {
        setElapsedSec(Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000)));
      }, 1000);
      rec.start();
    } catch {
      notifyStatus("Could not start microphone — check browser permissions.");
      setIsListening(false);
    }
  };

  const speakPrompt = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      notifyStatus("Voice playback unavailable in this browser.");
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(prompt);
    utter.rate = 1.0;
    window.speechSynthesis.speak(utter);
  };

  const gradeAnswer = () => {
    const clean = transcript.trim();
    if (!clean) {
      notifyStatus("Record or type your answer first to grade it.");
      return;
    }
    stopListening();
    const words = clean.split(/\s+/).filter(Boolean);
    const wordCount = words.length;
    const durationSec = Math.max(elapsedSec, Math.round((wordCount / 135) * 60), 10);
    const wpm = Math.round((wordCount / durationSec) * 60);

    const fillerMatches = clean.match(FILLER_REGEX) ?? [];
    const fillerWordsFound = Array.from(
      new Set(fillerMatches.map((m) => m.toLowerCase()))
    );
    const fillerCount = fillerMatches.length;

    const starHits = Object.entries(STAR_CUES)
      .filter(([, re]) => re.test(clean))
      .map(([k]) => k);
    const starScore = Math.round((starHits.length / 4) * 100);

    const roleSkills = [
      ...record.title.split(/\s+/),
      ...(profile.skillsCsv || "").split(","),
      record.company,
    ]
      .map((s) => s.trim().toLowerCase())
      .filter((s) => s.length >= 3);
    const uniqueSkills = Array.from(new Set(roleSkills)).slice(0, 12);
    const lowerClean = clean.toLowerCase();
    const matchedSkills = uniqueSkills.filter((sk) => lowerClean.includes(sk));
    const keywordScore = Math.min(
      100,
      Math.round((matchedSkills.length / Math.max(3, Math.min(6, uniqueSkills.length))) * 100)
    );

    const pacePenalty = wpm >= 110 && wpm <= 165 ? 0 : Math.min(20, Math.abs(wpm - 135) * 0.25);
    const fillerPenalty = Math.min(25, fillerCount * 4);
    const overallScore = Math.max(
      18,
      Math.min(100, Math.round(starScore * 0.45 + keywordScore * 0.35 + (100 - pacePenalty - fillerPenalty) * 0.2))
    );

    const missingStar = Object.keys(STAR_CUES).filter((k) => !starHits.includes(k));
    const tips: string[] = [];
    if (missingStar.length > 0) {
      tips.push(`Add STAR cue(s): ${missingStar.join(", ")}.`);
    }
    if (fillerCount > 2) {
      tips.push(`Reduce filler words (${fillerWordsFound.join(", ")}).`);
    }
    if (wpm > 170) tips.push(`Slow down slightly (${wpm} WPM; ideal 120–155 WPM).`);
    if (wpm < 100) tips.push(`Build momentum (${wpm} WPM; ideal 120–155 WPM).`);
    if (matchedSkills.length < 2) {
      tips.push(`Weave in role keywords like ${uniqueSkills.slice(0, 3).join(", ")}.`);
    }
    if (tips.length === 0) {
      tips.push("Strong delivery! Crisp STAR structure, controlled pacing, and relevant domain terms.");
    }

    const attempt: VoicePracticeAttempt = {
      id: `vp_${Date.now().toString(36)}`,
      prompt,
      transcript: clean,
      durationSec,
      wordCount,
      wpm,
      fillerCount,
      fillerWordsFound,
      starScore,
      keywordScore,
      overallScore,
      feedback: tips.join(" "),
      practicedAt: Date.now(),
    };
    setLastAttempt(attempt);
    addVoicePracticeAttempt(record.id, attempt);
    notifyStatus(`Graded mock answer: ${overallScore}/100 (${wpm} WPM)`);
  };

  const attempts = record.voicePracticeAttempts ?? [];

  return (
    <GeminiCard className="space-y-3">
      <GeminiSectionHeader
        title={`Voice Mock Interviewer — ${record.company}`}
        subtitle="Practice aloud using browser speech recognition, measure WPM pacing & filler words, and grade STAR + keyword coverage locally"
        trailing={
          <GeminiPill
            text={speechSupported ? "Mic Ready (Local Speech)" : "Text Mode Ready"}
            tone={speechSupported ? "lime" : "neutral"}
          />
        }
      />

      {/* Quick Prompt Chips */}
      <div className="flex flex-wrap gap-1.5">
        {defaultPrompts.slice(0, 4).map((p, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setPrompt(p)}
            className={`px-3 py-1.5 rounded-full text-[11px] font-medium border cursor-pointer transition-colors max-w-full truncate ${
              prompt === p
                ? "bg-[#111315] text-white dark:bg-white dark:text-[#111315] border-transparent"
                : "bg-[#F6F7F7] dark:bg-[#1D2126] border-[#E0E3E6] dark:border-[#2B313A] text-[#757B82] dark:text-[#98A0AA]"
            }`}
          >
            Q{idx + 1}: {p.slice(0, 42)}…
          </button>
        ))}
      </div>

      {/* Active Prompt + Read Aloud */}
      <div className="rounded-2xl bg-[#111315] text-white dark:bg-[#1D2126] border border-[#2B313A] p-3.5 flex flex-wrap items-start justify-between gap-2">
        <p className="text-[13px] font-medium leading-snug flex-1 min-w-[200px]">
          “{prompt}”
        </p>
        <button
          type="button"
          onClick={speakPrompt}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#C6F432] text-[#111315] text-[11px] font-semibold cursor-pointer shrink-0"
        >
          <Volume2 className="w-3.5 h-3.5" />
          Ask Aloud
        </button>
      </div>

      {/* Mic Controls + Live Transcript */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <OrvionCapsuleButton
            label={isListening ? `Stop Mic (${elapsedSec}s)` : "Start Voice Answer"}
            limeFill={!isListening}
            filledDark={isListening}
            leadingIcon={isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            onClick={() => (isListening ? stopListening() : startListening())}
          />
          <OrvionCapsuleButton
            label="Grade My Answer"
            filledDark
            leadingIcon={<Sparkles className="w-3.5 h-3.5" />}
            onClick={gradeAnswer}
          />
          {isSidePanelLikeView() && (
            <OrvionCapsuleButton
              label="Full Tab for Mic"
              onClick={() => openExtensionFullTab()}
            />
          )}
          <OrvionCapsuleButton
            label="Clear"
            leadingIcon={<RotateCcw className="w-3.5 h-3.5" />}
            onClick={() => {
              stopListening();
              setTranscript("");
              setElapsedSec(0);
              setLastAttempt(null);
            }}
          />
          {isListening && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-red-500">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              Listening…
            </span>
          )}
        </div>

        <textarea
          rows={4}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Click 'Start Voice Answer' to speak aloud — or type / paste your mock answer here..."
          className="w-full rounded-2xl border border-[#E0E3E6] dark:border-[#2B313A] bg-[#F6F7F7] dark:bg-[#1D2126] px-3.5 py-2.5 text-[12px]"
        />
      </div>

      {/* Latest Grade Card */}
      {lastAttempt && (
        <div className="rounded-2xl bg-[#EFFCC2] dark:bg-[#2B3510] border border-[#C6F432]/60 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-semibold text-[13px] text-[#111315] dark:text-[#F3F5F7]">
              <CheckCircle2 className="w-4 h-4 text-[#15803D] dark:text-[#C6F432]" />
              <span>Mock Interview Score: {lastAttempt.overallScore} / 100</span>
            </div>
            <div className="flex flex-wrap gap-1.5 text-[11px]">
              <GeminiPill text={`${lastAttempt.wpm} WPM`} tone="dark" />
              <GeminiPill text={`STAR ${lastAttempt.starScore}%`} tone="dark" />
              <GeminiPill text={`Keywords ${lastAttempt.keywordScore}%`} tone="dark" />
              <GeminiPill
                text={`${lastAttempt.fillerCount} Filler(s)`}
                tone={lastAttempt.fillerCount > 2 ? "danger" : "lime"}
              />
            </div>
          </div>
          <p className="text-[12px] text-[#111315] dark:text-[#E6EDF3]">
            {lastAttempt.feedback}
          </p>
        </div>
      )}

      {/* Past Saved Attempts */}
      {attempts.length > 0 && (
        <div className="space-y-1.5 pt-2 border-t border-[#E0E3E6] dark:border-[#2B313A]">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-[#757B82] dark:text-[#98A0AA]">
            Saved Practice History ({attempts.length})
          </p>
          <div className="space-y-1.5 max-h-48 overflow-y-auto">
            {attempts.map((a) => (
              <div
                key={a.id}
                className="rounded-xl bg-[#F6F7F7] dark:bg-[#1D2126] border border-[#E0E3E6] dark:border-[#2B313A] px-3 py-2 flex items-start justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5 font-semibold">
                    <span className="text-[#111315] dark:text-[#C6F432]">
                      {a.overallScore}/100
                    </span>
                    <span className="text-[#757B82]">
                      • {a.wpm} WPM • STAR {a.starScore}% • {a.fillerCount} fillers •{" "}
                      {new Date(a.practicedAt).toLocaleDateString()}
                    </span>
                  </div>
                  <p className="text-[#757B82] dark:text-[#98A0AA] line-clamp-2">
                    {a.feedback}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteVoicePracticeAttempt(record.id, a.id)}
                  title="Delete attempt"
                  className="p-1 text-[#757B82] hover:text-red-500 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </GeminiCard>
  );
};
