"use client";

import { useState } from "react";
import {
  AlertCircle,
  Info,
  Loader2,
  Mic,
  MicOff,
  PauseCircle,
  PhoneOff,
  PlayCircle,
  Radio,
  Sparkles,
  Volume2,
  VolumeX,
} from "lucide-react";
import { VOICE_STATES } from "@/hooks/useHandsFreeVoice";

const STATE_CONFIG = {
  [VOICE_STATES.DISABLED]: {
    label: "Hands-Free: Off",
    badgeClass: "border-slate-700 bg-slate-800/70 text-slate-400",
    dotClass: "bg-slate-500",
  },
  [VOICE_STATES.STANDBY]: {
    label: 'Standby • Say "Hey Buddy"',
    badgeClass: "border-sky-500/40 bg-sky-500/10 text-sky-300",
    dotClass: "bg-sky-400 animate-pulse",
  },
  [VOICE_STATES.WAKE_WORD_DETECTED]: {
    label: "Wake Word Detected",
    badgeClass: "border-amber-400/50 bg-amber-500/15 text-amber-300",
    dotClass: "bg-amber-400 animate-ping",
  },
  [VOICE_STATES.LISTENING]: {
    label: "Continuous Listening",
    badgeClass: "border-emerald-500/50 bg-emerald-500/15 text-emerald-300",
    dotClass: "bg-emerald-400 animate-pulse",
  },
  [VOICE_STATES.SPEECH_SEGMENT_PROCESSING]: {
    label: "Processing Speech...",
    badgeClass: "border-teal-500/50 bg-teal-500/15 text-teal-300",
    dotClass: "bg-teal-400",
  },
  [VOICE_STATES.WAITING_FOR_CONTINUATION]: {
    label: "Waiting for continuation...",
    badgeClass: "border-amber-500/40 bg-amber-500/10 text-amber-300",
    dotClass: "bg-amber-400 animate-pulse",
  },
  [VOICE_STATES.GENERATING_RESPONSE]: {
    label: "Generating Response...",
    badgeClass: "border-indigo-500/50 bg-indigo-500/15 text-indigo-300",
    dotClass: "bg-indigo-400",
  },
  [VOICE_STATES.SPEAKING]: {
    label: "Speaking (say Stop to interrupt)",
    badgeClass: "border-cyan-500/50 bg-cyan-500/15 text-cyan-300",
    dotClass: "bg-cyan-400 animate-pulse",
  },
  [VOICE_STATES.INTERRUPTED]: {
    label: "Interrupted",
    badgeClass: "border-amber-500/50 bg-amber-500/15 text-amber-300",
    dotClass: "bg-amber-400",
  },
  [VOICE_STATES.SESSION_PAUSED]: {
    label: "Session Paused",
    badgeClass: "border-slate-600 bg-slate-800 text-slate-300",
    dotClass: "bg-slate-400",
  },
  [VOICE_STATES.SESSION_ENDED]: {
    label: "Session Ended",
    badgeClass: "border-slate-600 bg-slate-800 text-slate-300",
    dotClass: "bg-slate-400",
  },
  [VOICE_STATES.ERROR]: {
    label: "Microphone Error",
    badgeClass: "border-rose-500/50 bg-rose-500/15 text-rose-300",
    dotClass: "bg-rose-400",
  },
};

export default function HandsFreeBar({
  voiceState,
  handsFreeEnabled,
  sessionActive,
  muted,
  micActive,
  supported,
  errorMessage,
  lastHeard,
  onEnable,
  onDisable,
  onEndConversation,
  onResumeConversation,
  onToggleMute,
  onStopSpeaking,
}) {
  const [showPrivacy, setShowPrivacy] = useState(false);

  const cfg =
    muted && handsFreeEnabled
      ? {
          label: "Microphone Muted",
          badgeClass: "border-amber-500/40 bg-amber-500/10 text-amber-300",
          dotClass: "bg-amber-400",
        }
      : STATE_CONFIG[voiceState] || STATE_CONFIG[VOICE_STATES.DISABLED];

  return (
    <div className="border-b border-buddy-border bg-buddy-surface/50 px-5 py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${cfg.badgeClass}`}
          >
            <span className={`h-2 w-2 rounded-full ${cfg.dotClass}`} />
            {voiceState === VOICE_STATES.GENERATING_RESPONSE && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            {voiceState === VOICE_STATES.WAKE_WORD_DETECTED && <Sparkles className="h-3.5 w-3.5" />}
            {voiceState === VOICE_STATES.SPEAKING && <Volume2 className="h-3.5 w-3.5" />}
            {voiceState === VOICE_STATES.SESSION_PAUSED && <PauseCircle className="h-3.5 w-3.5" />}
            {voiceState === VOICE_STATES.ERROR && <AlertCircle className="h-3.5 w-3.5" />}
            <span>{cfg.label}</span>
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            {micActive && !muted ? (
              <>
                <Mic className="h-3.5 w-3.5 text-emerald-400" />
                Mic Active
              </>
            ) : muted ? (
              <>
                <MicOff className="h-3.5 w-3.5 text-amber-400" />
                Mic Muted
              </>
            ) : (
              <>
                <MicOff className="h-3.5 w-3.5 text-slate-500" />
                Mic Off
              </>
            )}
          </span>

          {lastHeard && handsFreeEnabled && (
            <span className="hidden max-w-xs truncate text-[11px] text-slate-400 sm:inline">
              Last: &ldquo;{lastHeard}&rdquo;
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!handsFreeEnabled ? (
            <button
              type="button"
              disabled={!supported}
              onClick={onEnable}
              title={
                supported
                  ? 'Enable Hands-Free "Hey Buddy" Mode'
                  : "Wake-word speech recognition is not supported in this browser"
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-1 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/25 disabled:opacity-40"
            >
              <Radio className="h-3.5 w-3.5" />
              Enable Hands-Free Mode
            </button>
          ) : (
            <>
              {voiceState === VOICE_STATES.SESSION_PAUSED && (
                <button
                  type="button"
                  onClick={onResumeConversation}
                  className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  Resume
                </button>
              )}

              <button
                type="button"
                onClick={onToggleMute}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-medium ${
                  muted
                    ? "border-amber-500/40 bg-amber-500/15 text-amber-300"
                    : "border-buddy-border bg-buddy-bg text-slate-300 hover:text-white"
                }`}
              >
                {muted ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                {muted ? "Unmute" : "Mute"}
              </button>

              {voiceState === VOICE_STATES.SPEAKING && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-300 hover:bg-rose-500/25"
                >
                  <VolumeX className="h-3.5 w-3.5" />
                  Stop Speaking
                </button>
              )}

              {sessionActive && (
                <button
                  type="button"
                  onClick={onEndConversation}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  End Conversation
                </button>
              )}

              <button
                type="button"
                onClick={onDisable}
                className="rounded-xl border border-buddy-border bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-300 hover:bg-slate-700 hover:text-white"
              >
                Disable Hands-Free
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowPrivacy((v) => !v)}
            aria-label="Voice privacy information"
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-slate-200"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {errorMessage && <div className="mt-1.5 text-xs text-rose-300">{errorMessage}</div>}

      {showPrivacy && (
        <div className="mt-2 rounded-xl border border-buddy-border bg-buddy-bg/90 p-3 text-[11px] leading-relaxed text-slate-400">
          <strong className="text-slate-200">Hands-Free Privacy &amp; Browser Limits:</strong>{" "}
          Hands-free mode is off by default and only activates after you grant microphone
          permission. Say &ldquo;Hey Buddy&rdquo; to enter Continuous Conversation Mode, ask
          follow-up questions naturally, say &ldquo;Stop&rdquo; to interrupt, or say &ldquo;End
          now&rdquo; to return to standby. Buddy AI never streams continuous background audio to
          Groq, OpenAI, or Ollama. Note: browsers may pause or throttle microphone listening when
          a tab is in the background or minimized.
        </div>
      )}
    </div>
  );
}
