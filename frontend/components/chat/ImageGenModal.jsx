"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Download, Loader2, RefreshCw, Sparkles, X } from "lucide-react";
import { imagesApi } from "@/services/api";

export default function ImageGenModal({ isOpen, onClose, onGenerated, conversationId = null }) {
  const [prompt, setPrompt] = useState("");
  const [providers, setProviders] = useState([]);
  const [provider, setProvider] = useState("openai");
  const [model, setModel] = useState("gpt-image-1");
  const [size, setSize] = useState("1024x1024");
  const [quality, setQuality] = useState("standard");
  const [style, setStyle] = useState("vivid");
  const [generating, setGenerating] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    imagesApi
      .providers()
      .then((res) => {
        const list = res.providers || [];
        setProviders(list);
        const preferred = res.active_provider || list[0]?.slug || "openai";
        setProvider(preferred);
        const meta = list.find((p) => p.slug === preferred) || list[0];
        if (meta) {
          setModel(
            res.active_model && meta.models?.includes(res.active_model)
              ? res.active_model
              : meta.default_model || meta.models?.[0] || ""
          );
          setSize(
            res.active_size && meta.sizes?.includes(res.active_size)
              ? res.active_size
              : meta.sizes?.[0] || "1024x1024"
          );
        }
      })
      .catch(() => {});
  }, [isOpen]);

  const currentProviderMeta = useMemo(
    () => providers.find((p) => p.slug === provider),
    [providers, provider]
  );

  const handleProviderChange = (nextSlug) => {
    setProvider(nextSlug);
    const meta = providers.find((p) => p.slug === nextSlug);
    if (meta) {
      setModel(meta.default_model || meta.models?.[0] || "");
      setSize(meta.sizes?.[0] || "1024x1024");
    }
  };

  if (!isOpen) return null;

  const isProviderReady =
    currentProviderMeta?.connected || currentProviderMeta?.slug === "local_sd";

  const handleGenerate = async (e) => {
    e?.preventDefault();
    if (!prompt.trim()) return;
    setGenerating(true);
    setError("");
    try {
      const img = await imagesApi.generate({
        prompt: prompt.trim(),
        provider,
        model,
        size,
        quality,
        style,
        conversation_id: conversationId || undefined,
      });
      setResult(img);
      if (onGenerated) onGenerated(img);
    } catch (err) {
      setError(err.message || "Image generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const handleDownload = async () => {
    if (!result) return;
    try {
      await imagesApi.download(result.file_url, `buddy-ai-${result.id}.${result.image_format || "png"}`);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-buddy-border bg-buddy-card p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-semibold text-white">Generate Image</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {!isProviderReady && currentProviderMeta && (
          <div className="mb-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            {currentProviderMeta.display_name} is not connected yet.{" "}
            <Link href="/settings" className="underline font-semibold">
              Configure in Settings
            </Link>
          </div>
        )}

        <form onSubmit={handleGenerate} className="space-y-3">
          {providers.length > 0 && (
            <div className="grid grid-cols-2 gap-2">
              <select
                value={provider}
                onChange={(e) => handleProviderChange(e.target.value)}
                className="rounded-xl border border-buddy-border bg-buddy-bg px-2.5 py-2 text-xs text-white"
              >
                {providers.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.display_name} {p.connected ? "✓" : ""}
                  </option>
                ))}
              </select>
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="rounded-xl border border-buddy-border bg-buddy-bg px-2.5 py-2 text-xs text-white"
              >
                {(currentProviderMeta?.models || [model]).map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          )}

          <textarea
            rows={3}
            required
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Describe the image you want to create (e.g., A futuristic neon skyline at dusk)..."
            className="w-full rounded-xl border border-buddy-border bg-buddy-bg p-3 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
          />

          <div className="grid grid-cols-3 gap-2">
            <select
              value={size}
              onChange={(e) => setSize(e.target.value)}
              className="rounded-xl border border-buddy-border bg-buddy-bg px-2.5 py-2 text-xs text-white"
            >
              {(currentProviderMeta?.sizes || ["1024x1024", "1792x1024", "1024x1792"]).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <select
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
              className="rounded-xl border border-buddy-border bg-buddy-bg px-2.5 py-2 text-xs text-white"
            >
              {(currentProviderMeta?.qualities || ["standard", "hd"]).map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              disabled={!currentProviderMeta?.styles?.length}
              className="rounded-xl border border-buddy-border bg-buddy-bg px-2.5 py-2 text-xs text-white disabled:opacity-50"
            >
              <option value="vivid">Vivid</option>
              <option value="natural">Natural</option>
            </select>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={generating || !prompt.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
            >
              {generating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {generating ? "Generating..." : result ? "Regenerate" : "Generate"}
            </button>
          </div>
        </form>

        {result && (
          <div className="mt-4 space-y-2 border-t border-buddy-border pt-4">
            <img
              src={imagesApi.fileUrl(result.file_url)}
              alt={result.prompt || "Generated image"}
              className="max-h-72 w-full rounded-xl object-contain bg-black"
            />
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-400">Saved to your Gallery</span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleGenerate()}
                  disabled={generating}
                  className="inline-flex items-center gap-1 rounded-lg border border-buddy-border px-2.5 py-1 text-slate-300 hover:bg-slate-800 disabled:opacity-50"
                >
                  <RefreshCw className="h-3 w-3" />
                  Variation
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1 rounded-lg bg-slate-800 px-2.5 py-1 text-white hover:bg-slate-700"
                >
                  <Download className="h-3 w-3" />
                  Download
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
