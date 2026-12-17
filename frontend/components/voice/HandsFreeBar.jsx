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
  Volume2,
  VolumeX,
} from "lucide-react";
import { VOICE_STATES } from "@/hooks/useHandsFreeVoice";

const STATE_CONFIG = {
  [VOICE_STATES.DISABLED]: {
    label: "Hands-Free Off",
    badgeClass: "border-buddy-border bg-buddy-card text-buddy-muted",
    dotClass: "bg-buddy-subtle",
  },
  [VOICE_STATES.STANDBY]: {
    label: 'Standby · Say "Hey Buddy"',
    badgeClass: "border-buddy-accent/40 bg-buddy-accent/10 text-buddy-accent",
    dotClass: "bg-buddy-accent animate-pulse",
  },
  [VOICE_STATES.WAKE_WORD_DETECTED]: {
    label: "Wake Word Detected",
    badgeClass: "border-buddy-warm/40 bg-buddy-warm/15 text-buddy-warm",
    dotClass: "bg-buddy-warm animate-ping",
  },
  [VOICE_STATES.LISTENING]: {
    label: "Listening",
    badgeClass: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
    dotClass: "bg-emerald-400 animate-pulse",
  },
  [VOICE_STATES.SPEECH_SEGMENT_PROCESSING]: {
    label: "Processing Speech",
    badgeClass: "border-teal-500/40 bg-teal-500/10 text-teal-400",
    dotClass: "bg-teal-400",
  },
  [VOICE_STATES.WAITING_FOR_CONTINUATION]: {
    label: "Waiting for continuation",
    badgeClass: "border-buddy-warm/40 bg-buddy-warm/10 text-buddy-warm",
    dotClass: "bg-buddy-warm animate-pulse",
  },
  [VOICE_STATES.GENERATING_RESPONSE]: {
    label: "Generating Response",
    badgeClass: "border-buddy-accent/40 bg-buddy-accent/10 text-buddy-accent",
    dotClass: "bg-buddy-accent",
  },
  [VOICE_STATES.SPEAKING]: {
    label: 'Speaking · Say "Stop" to interrupt',
    badgeClass: "border-emerald-500/40 bg-emerald-500/10 text-emerald-400",
    dotClass: "bg-emerald-400 animate-pulse",
  },
  [VOICE_STATES.INTERRUPTED]: {
    label: "Interrupted",
    badgeClass: "border-buddy-warm/40 bg-buddy-warm/10 text-buddy-warm",
    dotClass: "bg-buddy-warm",
  },
  [VOICE_STATES.SESSION_PAUSED]: {
    label: "Session Paused",
    badgeClass: "border-buddy-border bg-buddy-card text-buddy-muted",
    dotClass: "bg-buddy-subtle",
  },
  [VOICE_STATES.SESSION_ENDED]: {
    label: "Session Ended",
    badgeClass: "border-buddy-border bg-buddy-card text-buddy-muted",
    dotClass: "bg-buddy-subtle",
  },
  [VOICE_STATES.ERROR]: {
    label: "Microphone Error",
    badgeClass: "border-rose-500/40 bg-rose-500/10 text-rose-400",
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
          badgeClass: "border-buddy-warm/40 bg-buddy-warm/10 text-buddy-warm",
          dotClass: "bg-buddy-warm",
        }
      : STATE_CONFIG[voiceState] || STATE_CONFIG[VOICE_STATES.DISABLED];

  return (
    <div className="border-b border-buddy-border bg-buddy-surface/60 px-4 py-2 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="status"
            aria-live="polite"
            className={`inline-flex items-center gap-2 rounded-md border px-2.5 py-1 text-xs font-medium ${cfg.badgeClass}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} />
            {voiceState === VOICE_STATES.GENERATING_RESPONSE && (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            )}
            {voiceState === VOICE_STATES.SPEAKING && <Volume2 className="h-3.5 w-3.5" />}
            {voiceState === VOICE_STATES.SESSION_PAUSED && <PauseCircle className="h-3.5 w-3.5" />}
            {voiceState === VOICE_STATES.ERROR && <AlertCircle className="h-3.5 w-3.5" />}
            <span>{cfg.label}</span>
          </div>

          <span className="inline-flex items-center gap-1 text-[11px] text-buddy-muted">
            {micActive && !muted ? (
              <>
                <Mic className="h-3.5 w-3.5 text-emerald-400" />
                Mic Active
              </>
            ) : muted ? (
              <>
                <MicOff className="h-3.5 w-3.5 text-buddy-warm" />
                Muted
              </>
            ) : (
              <>
                <MicOff className="h-3.5 w-3.5 text-buddy-subtle" />
                Mic Off
              </>
            )}
          </span>

          {lastHeard && handsFreeEnabled && (
            <span className="hidden max-w-xs truncate text-[11px] text-buddy-subtle sm:inline">
              &ldquo;{lastHeard}&rdquo;
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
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
              className="inline-flex items-center gap-1.5 rounded-md border border-buddy-border bg-buddy-card px-2.5 py-1 text-xs font-medium text-buddy-text transition-colors hover:border-buddy-accent hover:text-buddy-accent disabled:opacity-40"
            >
              <Radio className="h-3.5 w-3.5 text-buddy-accent" />
              Hands-Free Mode
            </button>
          ) : (
            <>
              {voiceState === VOICE_STATES.SESSION_PAUSED && (
                <button
                  type="button"
                  onClick={onResumeConversation}
                  className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-xs font-medium text-emerald-400 hover:bg-emerald-500/20"
                >
                  <PlayCircle className="h-3.5 w-3.5" />
                  Resume
                </button>
              )}

              <button
                type="button"
                onClick={onToggleMute}
                className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  muted
                    ? "border-buddy-warm/40 bg-buddy-warm/10 text-buddy-warm"
                    : "border-buddy-border bg-buddy-card text-buddy-muted hover:text-buddy-text"
                }`}
              >
                {muted ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
                {muted ? "Unmute" : "Mute"}
              </button>

              {voiceState === VOICE_STATES.SPEAKING && (
                <button
                  type="button"
                  onClick={onStopSpeaking}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-400 hover:bg-rose-500/20"
                >
                  <VolumeX className="h-3.5 w-3.5" />
                  Stop Speaking
                </button>
              )}

              {sessionActive && (
                <button
                  type="button"
                  onClick={onEndConversation}
                  className="inline-flex items-center gap-1 rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-xs font-medium text-rose-400 hover:bg-rose-500/20"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  End
                </button>
              )}

              <button
                type="button"
                onClick={onDisable}
                className="rounded-md border border-buddy-border bg-buddy-card px-2.5 py-1 text-xs font-medium text-buddy-muted transition-colors hover:bg-buddy-hover hover:text-buddy-text"
              >
                Disable
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => setShowPrivacy((v) => !v)}
            aria-label="Voice privacy information"
            className="rounded-md p-1 text-buddy-subtle transition-colors hover:bg-buddy-hover hover:text-buddy-text"
          >
            <Info className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {errorMessage && <div className="mt-1.5 text-xs text-rose-400">{errorMessage}</div>}

      {showPrivacy && (
        <div className="mt-2 rounded-lg border border-buddy-border bg-buddy-bg p-3 text-[11px] leading-relaxed text-buddy-muted">
          <strong className="text-buddy-text">Hands-Free Privacy:</strong> Hands-free mode is off
          by default and only activates after microphone permission. Say &ldquo;Hey Buddy&rdquo; to
          start Continuous Conversation Mode, &ldquo;Stop&rdquo; to interrupt, or &ldquo;End
          now&rdquo; to return to standby. Audio is never streamed continuously in the background.
        </div>
      )}
    </div>
  );
}
