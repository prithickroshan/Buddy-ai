"use client";

import { memo, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { AlertTriangle, Check, Copy, Loader2, Pencil, RotateCcw, Sparkles, User, Volume2, VolumeX } from "lucide-react";
import LocationResultsCard from "@/components/chat/LocationResultsCard";
import MediaResponseCard, { GeneratedImageCard } from "@/components/chat/MediaResponseCard";

function ChatMessage({
  message,
  isLastAssistant,
  ttsSupported,
  speaking,
  onSpeak,
  onStopSpeaking,
  onRegenerate,
  onEditResend,
}) {
  const [copied, setCopied] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);

  const isUser = message.role === "user";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  const handleSaveEdit = () => {
    if (!draft.trim()) return;
    setEditing(false);
    onEditResend(message.id, draft.trim());
  };

  return (
    <div className={`flex gap-3.5 ${isUser ? "justify-end" : "justify-start"}`}>
      {!isUser && (
        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-indigo-600 text-white">
          <Sparkles className="h-4 w-4" />
        </div>
      )}

      <div
        className={`group max-w-3xl rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "bg-sky-600 text-white"
            : "border border-buddy-border bg-buddy-card text-slate-100"
        }`}
      >
        {editing ? (
          <div className="space-y-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={3}
              className="w-full min-w-[260px] rounded-xl border border-sky-300/40 bg-buddy-bg p-2.5 text-sm text-white focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setEditing(false);
                  setDraft(message.content);
                }}
                className="rounded-lg px-2.5 py-1 text-xs text-slate-200 hover:bg-black/20"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveEdit}
                className="rounded-lg bg-white px-3 py-1 text-xs font-semibold text-sky-700"
              >
                Save & Resend
              </button>
            </div>
          </div>
        ) : isUser ? (
          <div className="whitespace-pre-wrap">{message.content}</div>
        ) : (
          <div className="prose prose-invert prose-sm max-w-none prose-pre:rounded-xl prose-pre:bg-buddy-bg prose-pre:p-3 prose-code:text-sky-300">
            {message.isGeneratingImage ? (
              <div className="flex flex-col gap-2.5 rounded-xl border border-sky-500/30 bg-buddy-bg/80 p-4">
                <div className="flex items-center gap-2 text-xs font-medium text-sky-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating your image...</span>
                </div>
                <div className="h-40 w-full animate-pulse rounded-lg bg-slate-800/80" />
              </div>
            ) : message.imageError ? (
              <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                  <div className="space-y-1.5">
                    <p className="m-0 font-medium text-rose-200">{message.imageError}</p>
                    <Link
                      href="/settings"
                      className="inline-block rounded-lg bg-rose-500/20 px-2.5 py-1 font-semibold text-rose-100 no-underline hover:bg-rose-500/30"
                    >
                      Configure Image Provider in Settings
                    </Link>
                  </div>
                </div>
              </div>
            ) : (
              <>
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content || "..."}</ReactMarkdown>
                {message.generated_image && <GeneratedImageCard image={message.generated_image} />}
                {message.media && <MediaResponseCard media={message.media} />}
                {message.locationData && <LocationResultsCard locationData={message.locationData} />}
              </>
            )}
          </div>
        )}

        {/* Action bar */}
        <div className="mt-2 flex items-center gap-2 text-[11px] opacity-75">
          {!isUser && (
            <>
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-slate-800"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                {copied ? "Copied" : "Copy"}
              </button>
              {ttsSupported && (
                <button
                  type="button"
                  onClick={() => (speaking ? onStopSpeaking() : onSpeak(message.content))}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-slate-800"
                >
                  {speaking ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
                  {speaking ? "Stop" : "Speak"}
                </button>
              )}
              {isLastAssistant && (
                <button
                  type="button"
                  onClick={onRegenerate}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-slate-800"
                >
                  <RotateCcw className="h-3 w-3" />
                  Regenerate
                </button>
              )}
              {message.model && (
                <span className="ml-auto text-[10px] text-slate-400">
                  {message.provider} • {message.model}
                </span>
              )}
            </>
          )}
          {isUser && !editing && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-black/20"
            >
              <Pencil className="h-3 w-3" />
              Edit
            </button>
          )}
        </div>
      </div>

      {isUser && (
        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-700 text-slate-200">
          <User className="h-4 w-4" />
        </div>
      )}
    </div>
  );
}

export default memo(ChatMessage);
