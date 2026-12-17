"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Mic,
  MicOff,
  PauseCircle,
  PhoneOff,
  PlayCircle,
  Radio,
  Settings,
  Volume2,
  VolumeX,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { VOICE_STATES, useHandsFreeVoice } from "@/hooks/useHandsFreeVoice";
import { chatApi, providerApi } from "@/services/api";

export default function VoiceStudioPage() {
  const router = useRouter();
  const { user, settings, loading } = useAuth();
  const [provider, setProvider] = useState("");
  const [model, setModel] = useState("");
  const [conversationId, setConversationId] = useState(null);
  const [transcriptLog, setTranscriptLog] = useState([]);
  const [error, setError] = useState("");
  const sendVoiceRef = useRef(null);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    } else if (!loading && user && !user.has_connected_provider) {
      router.replace("/onboarding/provider");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user?.has_connected_provider) return;
    providerApi
      .listConnections()
      .then((conns) => {
        const active = conns.filter((c) => c.connection_status === "connected");
        const pref = active.find((c) => c.provider === settings?.preferred_provider) || active[0];
        if (pref) {
          setProvider(pref.provider);
          setModel(pref.selected_model || settings?.preferred_model || "");
        }
      })
      .catch(() => {});
  }, [user?.has_connected_provider, settings?.preferred_provider, settings?.preferred_model]);

  const {
    voiceState,
    handsFreeEnabled,
    sessionActive,
    muted,
    micActive,
    supported,
    errorMessage,
    lastHeard,
    enableHandsFree,
    disableHandsFree,
    endConversation,
    resumeConversation,
    toggleMute,
    speakResponseAndContinue,
    interruptSpeaking,
  } = useHandsFreeVoice({
    voiceName: settings?.voice_name || "",
    voiceSpeed: settings?.voice_speed || 1.0,
    voiceMode: settings?.voice_mode || "standard",
    customVoiceId: settings?.custom_voice_id || null,
    continuousConversation: settings?.continuous_conversation ?? true,
    shortSilenceMs: settings?.short_silence_ms ?? 1400,
    responseDelayMs: settings?.response_delay_ms ?? 2200,
    inactivityReminderSec: settings?.inactivity_reminder_sec ?? 150,
    onCommand: (transcript) => sendVoiceRef.current?.(transcript),
  });

  const handleVoiceCommand = useCallback(
    async (transcript) => {
      if (!transcript?.trim()) return;
      setError("");
      setTranscriptLog((prev) => [...prev, { id: `u-${Date.now()}`, role: "user", text: transcript }]);
      try {
        const res = await chatApi.send({
          conversation_id: conversationId || undefined,
          message: transcript,
          provider: provider || undefined,
          model: model || undefined,
        });
        if (res.conversation_id) setConversationId(res.conversation_id);
        const reply = res.assistant_message?.content || "";
        setTranscriptLog((prev) => [
          ...prev,
          { id: `a-${Date.now()}`, role: "assistant", text: reply },
        ]);
        await speakResponseAndContinue(reply);
      } catch (err) {
        setError(err.message || "Voice request failed.");
      }
    },
    [conversationId, provider, model, speakResponseAndContinue]
  );

  sendVoiceRef.current = handleVoiceCommand;

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-buddy-muted">
        Loading Voice Studio...
      </div>
    );
  }

  const isSpeaking = voiceState === VOICE_STATES.SPEAKING;
  const isListening =
    voiceState === VOICE_STATES.LISTENING ||
    voiceState === VOICE_STATES.WAKE_WORD_DETECTED ||
    voiceState === VOICE_STATES.STANDBY;

  return (
    <AppShell
      title="Voice Studio"
      subtitle='Hands-free voice assistant with "Hey Buddy" wake word & continuous dialogue'
      actions={
        <Link
          href="/settings"
          className="inline-flex items-center gap-1.5 rounded-lg border border-buddy-border bg-buddy-card px-3 py-1.5 text-xs font-medium text-buddy-muted hover:text-buddy-text"
        >
          <Settings className="h-3.5 w-3.5" />
          Voice Settings
        </Link>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Live Voice Controller */}
        <div className="rounded-xl border border-buddy-border bg-buddy-surface p-6 lg:col-span-5">
          <div className="flex flex-col items-center py-6 text-center">
            {/* Minimalist Acoustic Ring */}
            <div
              className={`relative flex h-32 w-32 items-center justify-center rounded-full border-2 transition-colors ${
                isSpeaking
                  ? "border-emerald-400 bg-emerald-500/10"
                  : isListening && !muted
                  ? "border-buddy-accent bg-buddy-accent/10"
                  : "border-buddy-border bg-buddy-card"
              }`}
            >
              {isListening && !muted ? (
                <div className="flex h-10 items-center gap-1.5">
                  {[0, 1, 2, 3, 4].map((bar) => (
                    <span
                      key={bar}
                      className="w-1.5 rounded-full bg-buddy-accent animate-buddy-wave"
                      style={{
                        height: "32px",
                        animationDelay: `${bar * 0.14}s`,
                      }}
                    />
                  ))}
                </div>
              ) : isSpeaking ? (
                <Volume2 className="h-10 w-10 text-emerald-400" />
              ) : (
                <MicOff className="h-10 w-10 text-buddy-subtle" />
              )}
            </div>

            <div className="mt-5 text-sm font-semibold text-buddy-text">
              {muted && handsFreeEnabled
                ? "Microphone Muted"
                : handsFreeEnabled
                ? voiceState.replace(/_/g, " ")
                : "Hands-Free Standby Off"}
            </div>
            <p className="mt-1 text-xs text-buddy-muted">
              {handsFreeEnabled
                ? 'Say "Hey Buddy" to start, "Stop" to interrupt, or "End now" to close.'
                : "Activate hands-free mode to talk naturally with Buddy AI."}
            </p>

            {lastHeard && handsFreeEnabled && (
              <div className="mt-4 w-full rounded-lg border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-buddy-muted">
                Last heard: <span className="text-buddy-text">&ldquo;{lastHeard}&rdquo;</span>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              {!handsFreeEnabled ? (
                <button
                  type="button"
                  disabled={!supported}
                  onClick={enableHandsFree}
                  className="inline-flex items-center gap-2 rounded-lg bg-buddy-accent px-5 py-2.5 text-xs font-semibold text-white shadow-buddy-sm transition-colors hover:bg-buddy-accentHover disabled:opacity-40"
                >
                  <Radio className="h-4 w-4" />
                  Start Hands-Free Session
                </button>
              ) : (
                <>
                  {voiceState === VOICE_STATES.SESSION_PAUSED && (
                    <button
                      type="button"
                      onClick={resumeConversation}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-400"
                    >
                      <PlayCircle className="h-4 w-4" />
                      Resume
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={toggleMute}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-buddy-border bg-buddy-card px-4 py-2 text-xs font-medium text-buddy-text hover:bg-buddy-hover"
                  >
                    {muted ? <Mic className="h-4 w-4" /> : <MicOff className="h-4 w-4" />}
                    {muted ? "Unmute" : "Mute"}
                  </button>

                  {isSpeaking && (
                    <button
                      type="button"
                      onClick={interruptSpeaking}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/20"
                    >
                      <VolumeX className="h-4 w-4" />
                      Interrupt
                    </button>
                  )}

                  {sessionActive && (
                    <button
                      type="button"
                      onClick={() => endConversation(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-400 hover:bg-rose-500/20"
                    >
                      <PhoneOff className="h-4 w-4" />
                      End Session
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={disableHandsFree}
                    className="rounded-lg border border-buddy-border bg-buddy-card px-4 py-2 text-xs font-medium text-buddy-muted hover:text-buddy-text"
                  >
                    Turn Off
                  </button>
                </>
              )}
            </div>

            {!supported && (
              <p className="mt-4 text-xs text-buddy-warm">
                Browser speech recognition is unavailable in this browser. Try Chrome or Edge.
              </p>
            )}
            {(errorMessage || error) && (
              <p className="mt-4 text-xs text-rose-400">{errorMessage || error}</p>
            )}
          </div>

          <div className="mt-4 border-t border-buddy-border pt-4 text-xs text-buddy-muted space-y-1.5">
            <div className="flex justify-between">
              <span>Voice Mode</span>
              <span className="font-mono text-buddy-text">
                {settings?.voice_mode === "custom_clone" ? "Custom Clone" : "Browser TTS"}
              </span>
            </div>
            <div className="flex justify-between">
              <span>Active Provider</span>
              <span className="font-mono text-buddy-text">{provider || "Default"}</span>
            </div>
            <div className="flex justify-between">
              <span>Mic Status</span>
              <span className="font-mono text-buddy-text">
                {micActive && !muted ? "Active" : muted ? "Muted" : "Idle"}
              </span>
            </div>
          </div>
        </div>

        {/* Right: Live Voice Transcript */}
        <div className="flex flex-col rounded-xl border border-buddy-border bg-buddy-surface lg:col-span-7">
          <div className="flex items-center justify-between border-b border-buddy-border px-5 py-3.5">
            <h2 className="text-sm font-semibold text-buddy-text">Live Voice Dialogue</h2>
            {conversationId && (
              <Link
                href={`/chat?c=${encodeURIComponent(conversationId)}`}
                className="text-xs font-medium text-buddy-accent hover:text-buddy-accentHover"
              >
                Continue in Chat
              </Link>
            )}
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-5 min-h-[340px]">
            {transcriptLog.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center py-16 text-center">
                <PauseCircle className="mb-3 h-7 w-7 text-buddy-subtle" />
                <p className="text-sm font-medium text-buddy-text">No spoken turns yet</p>
                <p className="mt-1 max-w-sm text-xs text-buddy-muted">
                  Start hands-free mode and say &ldquo;Hey Buddy&rdquo; followed by your question.
                </p>
              </div>
            ) : (
              transcriptLog.map((entry) => (
                <div
                  key={entry.id}
                  className={`flex ${entry.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm leading-relaxed ${
                      entry.role === "user"
                        ? "bg-buddy-accent text-white"
                        : "border border-buddy-border bg-buddy-card text-buddy-text"
                    }`}
                  >
                    {entry.text}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
