"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Server,
  ShieldCheck,
  XCircle,
  Zap,
} from "lucide-react";
import { providerApi } from "@/services/api";

const PROVIDER_ICONS = {
  groq: Zap,
  openai: Cpu,
  ollama: Server,
};

export default function ProviderSetupCard({
  onConnected,
  initialProvider = "groq",
  mode = "connect", // "connect" | "replace"
}) {
  const [providers, setProviders] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState(initialProvider);
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [selectedModel, setSelectedModel] = useState("");
  const [availableModels, setAvailableModels] = useState([]);
  const [validating, setValidating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState(null); // { valid: boolean, message: string }

  useEffect(() => {
    let active = true;
    providerApi
      .listSupported()
      .then((list) => {
        if (!active) return;
        setProviders(list);
        const current = list.find((p) => p.slug === selectedSlug) || list[0];
        if (current) {
          setAvailableModels(current.default_models || []);
          setSelectedModel(current.default_models?.[0] || "");
          if (current.slug === "ollama" && !apiKey) {
            setApiKey(current.default_base_url || "http://localhost:11434");
          }
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const currentProvider = providers.find((p) => p.slug === selectedSlug);

  const handleSelectProvider = (slug) => {
    setSelectedSlug(slug);
    setStatus(null);
    const meta = providers.find((p) => p.slug === slug);
    setAvailableModels(meta?.default_models || []);
    setSelectedModel(meta?.default_models?.[0] || "");
    if (slug === "ollama") {
      setApiKey(meta?.default_base_url || "http://localhost:11434");
    } else {
      setApiKey("");
    }
  };

  const handleValidate = async () => {
    if (!apiKey.trim()) {
      setStatus({
        valid: false,
        message:
          selectedSlug === "ollama"
            ? "Please enter your Ollama server URL."
            : "Please paste your API key first.",
      });
      return;
    }
    setValidating(true);
    setStatus(null);
    try {
      const res = await providerApi.validate({
        provider: selectedSlug,
        api_key: apiKey.trim(),
      });
      setStatus({ valid: res.valid, message: res.message });
      if (res.valid && res.models?.length) {
        setAvailableModels(res.models);
        if (!res.models.includes(selectedModel)) {
          setSelectedModel(res.models[0]);
        }
      }
    } catch (err) {
      setStatus({ valid: false, message: err.message || "Validation failed." });
    } finally {
      setValidating(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!apiKey.trim()) {
      setStatus({
        valid: false,
        message:
          selectedSlug === "ollama"
            ? "Please enter your Ollama server URL."
            : "Please paste your API key first.",
      });
      return;
    }
    setSaving(true);
    setStatus(null);
    try {
      let connection;
      if (mode === "replace") {
        connection = await providerApi.replaceKey(selectedSlug, {
          api_key: apiKey.trim(),
          selected_model: selectedModel || undefined,
        });
      } else {
        connection = await providerApi.connect({
          provider: selectedSlug,
          api_key: apiKey.trim(),
          selected_model: selectedModel || undefined,
        });
      }
      setStatus({ valid: true, message: "Connected successfully" });
      if (selectedSlug !== "ollama") {
        setApiKey("");
      }
      if (onConnected) {
        await onConnected(connection);
      }
    } catch (err) {
      setStatus({ valid: false, message: err.message || "Unable to connect provider." });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Provider Selection Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {providers.map((p) => {
          const Icon = PROVIDER_ICONS[p.slug] || KeyRound;
          const isSelected = p.slug === selectedSlug;
          return (
            <button
              key={p.slug}
              type="button"
              onClick={() => handleSelectProvider(p.slug)}
              className={`flex flex-col items-start rounded-2xl border p-4 text-left transition-all ${
                isSelected
                  ? "border-sky-400 bg-sky-500/10 shadow-lg shadow-sky-500/10"
                  : "border-buddy-border bg-buddy-card/70 hover:border-slate-500"
              }`}
            >
              <div className="mb-3 flex w-full items-center justify-between">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                    isSelected ? "bg-sky-500 text-white" : "bg-slate-800 text-sky-400"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <span className="rounded-full bg-slate-800/80 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                  {p.requires_api_key ? "API Key" : "Local"}
                </span>
              </div>
              <h3 className="text-base font-semibold text-white">{p.display_name}</h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">{p.description}</p>
            </button>
          );
        })}
      </div>

      {/* Setup Instructions & Secure Form */}
      {currentProvider && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Instructions Panel */}
          <div className="rounded-2xl border border-buddy-border bg-buddy-card/60 p-5 lg:col-span-2">
            <div className="flex items-center justify-between">
              <h4 className="text-sm font-semibold text-white">
                How to connect {currentProvider.display_name}
              </h4>
              <a
                href={currentProvider.docs_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-sky-400 hover:text-sky-300"
              >
                Open Console
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <ol className="mt-4 space-y-2.5 text-xs text-slate-300">
              {currentProvider.instructions.map((step, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sky-500/20 text-[11px] font-semibold text-sky-300">
                    {idx + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{step}</span>
                </li>
              ))}
            </ol>
            {currentProvider.billing_note && (
              <div className="mt-4 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-200">
                {currentProvider.billing_note}
              </div>
            )}
          </div>

          {/* Secure Input Form */}
          <form
            onSubmit={handleSave}
            className="flex flex-col justify-between rounded-2xl border border-buddy-border bg-buddy-card p-5 lg:col-span-3"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                <ShieldCheck className="h-4 w-4" />
                Encrypted with AES-256-GCM before storage. Never exposed to the browser.
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-slate-300">
                  {currentProvider.requires_api_key
                    ? `${currentProvider.display_name} API Key`
                    : "Ollama Local Server URL"}
                </label>
                <div className="relative">
                  <input
                    type={currentProvider.requires_api_key && !showKey ? "password" : "text"}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder={
                      currentProvider.requires_api_key
                        ? "Paste your secret API key..."
                        : "http://localhost:11434"
                    }
                    autoComplete="off"
                    className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2.5 pr-11 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                  {currentProvider.requires_api_key && (
                    <button
                      type="button"
                      onClick={() => setShowKey((v) => !v)}
                      aria-label={showKey ? "Hide API key" : "Show API key"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                    >
                      {showKey ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  )}
                </div>
              </div>

              {availableModels.length > 0 && (
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-300">
                    Preferred Model
                  </label>
                  <select
                    value={selectedModel}
                    onChange={(e) => setSelectedModel(e.target.value)}
                    className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
                  >
                    {availableModels.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {status && (
                <div
                  role="status"
                  className={`flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    status.valid
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-300"
                      : "border-rose-500/40 bg-rose-500/10 text-rose-300"
                  }`}
                >
                  {status.valid ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                  ) : (
                    <XCircle className="h-4 w-4 shrink-0" />
                  )}
                  <span>{status.message}</span>
                </div>
              )}
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleValidate}
                disabled={validating || saving}
                className="inline-flex items-center gap-2 rounded-xl border border-buddy-border bg-slate-800 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
              >
                {validating && <Loader2 className="h-4 w-4 animate-spin" />}
                Validate Connection
              </button>
              <button
                type="submit"
                disabled={validating || saving}
                className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-400 disabled:opacity-50"
              >
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Connection
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Cost Transparency Footer */}
      <div className="rounded-2xl border border-buddy-border bg-buddy-surface/70 p-4 text-xs leading-relaxed text-slate-400">
        <strong className="text-slate-200">Cost Transparency:</strong> Buddy AI is free to access
        under its current BYOK plan. You supply your own AI provider API key, and any inference
        charges, quotas, or rate limits are billed and controlled directly by your chosen provider.
        Please review your provider&apos;s pricing and usage limits.
      </div>
    </div>
  );
}
