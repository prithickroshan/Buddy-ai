"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CheckCircle2,
  KeyRound,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  XCircle,
} from "lucide-react";
import ProviderSetupCard from "@/components/providers/ProviderSetupCard";
import { useAuth } from "@/hooks/useAuth";
import { providerApi, settingsApi } from "@/services/api";

export default function ProviderManager() {
  const { settings, setSettings, refreshUser } = useAuth();
  const [connections, setConnections] = useState([]);
  const [models, setModels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [testingSlug, setTestingSlug] = useState("");
  const [replacingSlug, setReplacingSlug] = useState("");
  const [feedback, setFeedback] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [conns, availModels] = await Promise.all([
        providerApi.listConnections(),
        providerApi.listModels(),
      ]);
      setConnections(conns);
      setModels(availModels);
    } catch {
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleTest = async (provider) => {
    setTestingSlug(provider);
    setFeedback(null);
    try {
      const res = await providerApi.validate({ provider });
      setFeedback({ ok: res.valid, text: `${provider.toUpperCase()}: ${res.message}` });
      await loadData();
    } catch (err) {
      setFeedback({ ok: false, text: err.message || "Connection test failed." });
    } finally {
      setTestingSlug("");
    }
  };

  const handleSetPreferred = async (provider, model) => {
    try {
      const updated = await settingsApi.update({
        preferred_provider: provider,
        preferred_model: model || undefined,
      });
      setSettings(updated);
      setFeedback({ ok: true, text: `Preferred provider set to ${provider.toUpperCase()}.` });
    } catch (err) {
      setFeedback({ ok: false, text: err.message || "Failed to update preference." });
    }
  };

  const handleDelete = async (provider) => {
    try {
      await providerApi.remove(provider);
      setFeedback({ ok: true, text: `${provider.toUpperCase()} connection removed.` });
      await Promise.all([loadData(), refreshUser()]);
    } catch (err) {
      setFeedback({ ok: false, text: err.message || "Failed to remove provider." });
    }
  };

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading provider connections...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">Connected AI Providers</h2>
          <p className="text-xs text-slate-400">
            Keys are encrypted with AES-256-GCM. Only masked previews are shown here.
          </p>
        </div>
        <Link
          href="/settings/providers/connect"
          className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400"
        >
          <Plus className="h-4 w-4" />
          Connect Provider
        </Link>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs ${
            feedback.ok
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
              : "border-rose-500/40 bg-rose-500/10 text-rose-300"
          }`}
        >
          {feedback.ok ? <CheckCircle2 className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {connections.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-buddy-border bg-buddy-card/50 p-8 text-center">
          <KeyRound className="mx-auto mb-3 h-8 w-8 text-sky-400" />
          <h3 className="text-base font-semibold text-white">No AI provider connected yet</h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
            Connect your own Groq, OpenAI, or Ollama provider to unlock Buddy AI chat features.
          </p>
          <Link
            href="/settings/providers/connect"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400"
          >
            Connect Your First Provider
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {connections.map((conn) => {
            const isPreferred = settings?.preferred_provider === conn.provider;
            const provModels = models.filter((m) => m.provider === conn.provider);
            return (
              <div
                key={conn.id}
                className="rounded-2xl border border-buddy-border bg-buddy-card p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-base font-bold uppercase text-white">
                        {conn.provider}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                          conn.connection_status === "connected"
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-rose-500/15 text-rose-300"
                        }`}
                      >
                        {conn.connection_status}
                      </span>
                      {isPreferred && (
                        <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[11px] font-medium text-sky-300">
                          Preferred
                        </span>
                      )}
                    </div>
                    <div className="mt-1 font-mono text-xs text-slate-400">
                      Credential: {conn.masked_key}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isPreferred && (
                      <button
                        type="button"
                        onClick={() => handleSetPreferred(conn.provider, conn.selected_model)}
                        className="rounded-xl border border-buddy-border px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                      >
                        Set Preferred
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={testingSlug === conn.provider}
                      onClick={() => handleTest(conn.provider)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-buddy-border px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${
                          testingSlug === conn.provider ? "animate-spin" : ""
                        }`}
                      />
                      Test
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setReplacingSlug((prev) => (prev === conn.provider ? "" : conn.provider))
                      }
                      className="rounded-xl border border-buddy-border px-3 py-1.5 text-xs font-medium text-sky-300 hover:bg-slate-800"
                    >
                      {replacingSlug === conn.provider ? "Cancel Replace" : "Replace Key"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(conn.provider)}
                      className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>
                </div>

                {provModels.length > 0 && (
                  <div className="mt-4 flex items-center gap-3">
                    <label className="text-xs text-slate-400">Preferred Model:</label>
                    <select
                      value={
                        (isPreferred && settings?.preferred_model) || conn.selected_model || ""
                      }
                      onChange={(e) => handleSetPreferred(conn.provider, e.target.value)}
                      className="rounded-xl border border-buddy-border bg-buddy-bg px-3 py-1.5 text-xs text-white focus:border-sky-400 focus:outline-none"
                    >
                      {provModels.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {replacingSlug === conn.provider && (
                  <div className="mt-5 border-t border-buddy-border pt-5">
                    <ProviderSetupCard
                      initialProvider={conn.provider}
                      mode="replace"
                      onConnected={async () => {
                        setReplacingSlug("");
                        await Promise.all([loadData(), refreshUser()]);
                      }}
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
