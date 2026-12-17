"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Mic,
  Play,
  Sparkles,
  Square,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { settingsApi, voicesApi } from "@/services/api";

export default function VoiceCloningManager() {
  const { settings, setSettings } = useAuth();
  const [voices, setVoices] = useState([]);
  const [providerConnected, setProviderConnected] = useState(false);
  const [maskedKey, setMaskedKey] = useState("");
  const [apiKeyInput, setApiKeyInput] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [consent, setConsent] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [recording, setRecording] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  const recorderRef = useRef(null);
  const chunksRef = useRef([]);

  const loadVoices = useCallback(async () => {
    try {
      const res = await voicesApi.list();
      setVoices(res.voices || []);
      setProviderConnected(Boolean(res.provider_connected));
      setMaskedKey(res.masked_key || "");
    } catch {}
  }, []);

  useEffect(() => {
    loadVoices();
  }, [loadVoices]);

  const handleVoiceModeChange = async (mode) => {
    try {
      const updated = await settingsApi.update({
        voice_mode: mode,
        ...(mode === "standard" ? { custom_voice_id: null } : {}),
      });
      setSettings(updated);
      setStatusMsg({ ok: true, text: `Voice mode switched to ${mode}.` });
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message });
    }
  };

  const handleSaveProviderKey = async (e) => {
    e.preventDefault();
    if (!apiKeyInput.trim()) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await voicesApi.connectKey(apiKeyInput.trim());
      setApiKeyInput("");
      setStatusMsg({ ok: true, text: res.message });
      await loadVoices();
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message || "Could not validate ElevenLabs key." });
    } finally {
      setBusy(false);
    }
  };

  const startRecording = async () => {
    setStatusMsg(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setSelectedFile(new File([blob], `recorded-voice-${Date.now()}.webm`, { type: "audio/webm" }));
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
    } catch {
      setStatusMsg({ ok: false, text: "Microphone permission denied or unavailable." });
    }
  };

  const stopRecording = () => {
    recorderRef.current?.stop();
    setRecording(false);
  };

  const handleUploadSample = async (e) => {
    e.preventDefault();
    if (!selectedFile || !displayName.trim() || !consent) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      await voicesApi.upload(selectedFile, displayName.trim(), consent);
      setDisplayName("");
      setSelectedFile(null);
      setConsent(false);
      setStatusMsg({ ok: true, text: "Voice sample uploaded securely." });
      await loadVoices();
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message || "Upload failed." });
    } finally {
      setBusy(false);
    }
  };

  const handleClone = async (voiceId) => {
    setBusy(true);
    setStatusMsg(null);
    try {
      await voicesApi.clone(voiceId);
      setStatusMsg({ ok: true, text: "Voice cloned successfully via ElevenLabs!" });
      await loadVoices();
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message || "Cloning failed." });
      await loadVoices();
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewCloned = async (voiceId) => {
    setStatusMsg(null);
    try {
      const blob = await voicesApi.speakBlob(voiceId, "Hello! This is your custom Buddy AI voice.");
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      audio.onended = () => URL.revokeObjectURL(url);
      await audio.play();
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message || "Preview failed." });
    }
  };

  const handleSetDefault = async (voiceId) => {
    try {
      await voicesApi.setDefault(voiceId);
      const updated = await settingsApi.get();
      setSettings(updated);
      setStatusMsg({ ok: true, text: "Custom voice set as default." });
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message });
    }
  };

  const handleDelete = async (voiceId) => {
    try {
      await voicesApi.remove(voiceId);
      const updated = await settingsApi.get();
      setSettings(updated);
      await loadVoices();
      setStatusMsg({ ok: true, text: "Custom voice deleted." });
    } catch (err) {
      setStatusMsg({ ok: false, text: err.message });
    }
  };

  return (
    <div className="space-y-6 rounded-2xl border border-buddy-border bg-buddy-card p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">Custom Voice Upload &amp; Cloning</h3>
          <p className="text-xs text-slate-400">
            Active mode:{" "}
            <strong className="uppercase text-sky-300">{settings?.voice_mode || "standard"}</strong>
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => handleVoiceModeChange("standard")}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
              settings?.voice_mode !== "custom"
                ? "bg-sky-500 text-white"
                : "border border-buddy-border text-slate-300"
            }`}
          >
            Standard Voices
          </button>
          <button
            type="button"
            onClick={() => handleVoiceModeChange("custom")}
            className={`rounded-xl px-3 py-1.5 text-xs font-medium ${
              settings?.voice_mode === "custom"
                ? "bg-sky-500 text-white"
                : "border border-buddy-border text-slate-300"
            }`}
          >
            Custom Voice
          </button>
        </div>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs ${
            statusMsg.ok
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/40 bg-rose-500/10 text-rose-300"
          }`}
        >
          {statusMsg.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
          {statusMsg.text}
        </div>
      )}

      {/* ElevenLabs BYOK Key */}
      <div className="rounded-xl border border-buddy-border bg-buddy-bg p-4 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-white">
            <KeyRound className="h-3.5 w-3.5 text-sky-400" />
            ElevenLabs Voice Cloning Key (BYOK)
          </span>
          {providerConnected && (
            <span className="font-mono text-emerald-300">Connected ({maskedKey})</span>
          )}
        </div>
        <p className="text-[11px] text-slate-400">
          Voice cloning requires an ElevenLabs API key on a plan that supports Instant Voice Cloning.
          Without it, you can still upload/preview samples and use Standard system voices.
        </p>
        <form onSubmit={handleSaveProviderKey} className="flex flex-wrap gap-2">
          <input
            type="password"
            value={apiKeyInput}
            onChange={(e) => setApiKeyInput(e.target.value)}
            placeholder="Paste ElevenLabs xi-api-key..."
            className="flex-1 rounded-xl border border-buddy-border bg-buddy-card px-3 py-1.5 text-xs text-white"
          />
          <button
            type="submit"
            disabled={busy || !apiKeyInput.trim()}
            className="rounded-xl bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-40"
          >
            Connect Key
          </button>
        </form>
      </div>

      {/* Upload or Record Sample */}
      <form onSubmit={handleUploadSample} className="space-y-3 rounded-xl border border-buddy-border bg-buddy-bg p-4">
        <div className="text-xs font-semibold text-white">Upload or Record Your Own Voice</div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Voice Display Name (e.g., My Voice)"
            className="rounded-xl border border-buddy-border bg-buddy-card px-3 py-2 text-xs text-white"
          />
          <div className="flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-buddy-border bg-buddy-card px-3 py-2 text-xs text-slate-200 hover:bg-slate-800">
              <Upload className="h-3.5 w-3.5" />
              Choose Audio (WAV/MP3/M4A)
              <input
                type="file"
                accept=".wav,.mp3,.m4a,.webm,.ogg"
                onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={recording ? stopRecording : startRecording}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium ${
                recording
                  ? "bg-rose-500 text-white"
                  : "border border-buddy-border bg-buddy-card text-slate-200 hover:bg-slate-800"
              }`}
            >
              {recording ? <Square className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
              {recording ? "Stop Recording" : "Record Mic"}
            </button>
          </div>
        </div>

        {selectedFile && (
          <div className="text-xs text-sky-300">Selected: {selectedFile.name}</div>
        )}

        <label className="flex items-start gap-2 text-xs text-slate-300">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-sky-500"
          />
          <span>
            I confirm that I own this voice recording or have explicit permission to clone and use
            it. Buddy AI does not allow cloning another person&apos;s voice without consent.
          </span>
        </label>

        <button
          type="submit"
          disabled={busy || !selectedFile || !displayName.trim() || !consent}
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-40"
        >
          {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          Save Voice Sample
        </button>
      </form>

      {/* Saved Custom Voices */}
      {voices.length > 0 && (
        <div className="space-y-2.5">
          <div className="text-xs font-semibold text-slate-300">Your Custom Voices</div>
          {voices.map((v) => {
            const isDefault = settings?.voice_mode === "custom" && settings?.custom_voice_id === v.id;
            return (
              <div
                key={v.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-buddy-border bg-buddy-bg p-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-white">{v.display_name}</span>
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] uppercase text-sky-300">
                      {v.status}
                    </span>
                    {isDefault && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] text-emerald-300">
                        Default
                      </span>
                    )}
                  </div>
                  <audio controls src={voicesApi.sampleUrl(v.sample_url)} className="h-8 max-w-xs" />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {v.status !== "cloned" && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleClone(v.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-500 px-2.5 py-1.5 font-semibold text-white hover:bg-indigo-400"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      Clone Voice
                    </button>
                  )}
                  {v.status === "cloned" && (
                    <>
                      <button
                        type="button"
                        onClick={() => handlePreviewCloned(v.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-buddy-border px-2.5 py-1.5 text-slate-200 hover:bg-slate-800"
                      >
                        <Play className="h-3.5 w-3.5" />
                        Preview
                      </button>
                      {!isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefault(v.id)}
                          className="rounded-lg bg-sky-500 px-2.5 py-1.5 font-semibold text-white hover:bg-sky-400"
                        >
                          Set as Default
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => handleDelete(v.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-2.5 py-1.5 text-rose-300 hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
