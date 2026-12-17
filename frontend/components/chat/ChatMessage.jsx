"use client";

import { memo, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertTriangle,
  Check,
  Copy,
  Loader2,
  Pencil,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import LocationResultsCard from "@/components/chat/LocationResultsCard";
import MediaResponseCard, { GeneratedImageCard } from "@/components/chat/MediaResponseCard";
import { BuddyMark } from "@/components/ui/BuddyLogo";

function CodeBlock({ inline, className, children, ...props }) {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || "");
  const codeText = String(children).replace(/\n$/, "");

  if (inline) {
    return (
      <code
        className="rounded bg-buddy-surface px-1.5 py-0.5 font-mono text-[12px] text-buddy-accent border border-buddy-border/70"
        {...props}
      >
        {children}
      </code>
    );
  }

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(codeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {}
  };

  return (
    <div className="my-3 overflow-hidden rounded-lg border border-buddy-border bg-buddy-bg">
      <div className="flex items-center justify-between border-b border-buddy-border bg-buddy-surface px-3 py-1.5">
        <span className="font-mono text-[11px] font-medium text-buddy-subtle">
          {match ? match[1] : "code"}
        </span>
        <button
          type="button"
          onClick={handleCopyCode}
          className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-buddy-muted transition-colors hover:bg-buddy-hover hover:text-buddy-text"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto p-3.5 font-mono text-[12.5px] leading-relaxed text-buddy-text">
        <code className={className} {...props}>
          {children}
        </code>
      </pre>
    </div>
  );
}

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

  if (isUser) {
    return (
      <div className="group flex justify-end">
        <div className="max-w-[85%] sm:max-w-2xl">
          <div className="rounded-2xl rounded-br-sm bg-buddy-accent px-4 py-2.5 text-sm leading-relaxed text-white shadow-buddy-sm">
            {editing ? (
              <div className="space-y-2.5">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  rows={3}
                  className="w-full min-w-[260px] rounded-lg border border-white/25 bg-black/20 p-2.5 text-sm text-white placeholder-white/60 focus:outline-none"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setDraft(message.content);
                    }}
                    className="rounded-md px-2.5 py-1 text-xs text-white/80 hover:bg-white/10"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEdit}
                    className="rounded-md bg-white px-3 py-1 text-xs font-semibold text-buddy-accent"
                  >
                    Save &amp; Resend
                  </button>
                </div>
              </div>
            ) : (
              <div className="whitespace-pre-wrap">{message.content}</div>
            )}
          </div>

          {!editing && (
            <div className="mt-1 flex justify-end opacity-0 transition-opacity group-hover:opacity-100">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-buddy-subtle hover:bg-buddy-hover hover:text-buddy-text"
              >
                <Pencil className="h-3 w-3" />
                Edit
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="group flex items-start gap-3.5">
      <div className="mt-0.5 shrink-0">
        <BuddyMark size={28} />
      </div>

      <div className="min-w-0 flex-1">
        {message.isGeneratingImage ? (
          <div className="flex flex-col gap-3 rounded-xl border border-buddy-border bg-buddy-card p-4">
            <div className="flex items-center gap-2 text-xs font-medium text-buddy-accent">
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Generating image...</span>
            </div>
            <div className="h-44 w-full animate-pulse rounded-lg bg-buddy-surface" />
          </div>
        ) : message.imageError ? (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <div className="space-y-2">
                <p className="font-medium text-rose-200">{message.imageError}</p>
                <Link
                  href="/settings"
                  className="inline-block rounded-md bg-rose-500/20 px-2.5 py-1 font-semibold text-rose-100 hover:bg-rose-500/30"
                >
                  Configure Image Provider
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div className="buddy-prose">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                code: CodeBlock,
                pre: ({ children }) => <>{children}</>,
              }}
            >
              {message.content || "..."}
            </ReactMarkdown>
            {message.generated_image && <GeneratedImageCard image={message.generated_image} />}
            {message.media && <MediaResponseCard media={message.media} />}
            {message.locationData && <LocationResultsCard locationData={message.locationData} />}
          </div>
        )}

        {/* Action Bar */}
        <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-buddy-subtle">
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-buddy-hover hover:text-buddy-text"
          >
            {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
            {copied ? "Copied" : "Copy"}
          </button>

          {ttsSupported && (
            <button
              type="button"
              onClick={() => (speaking ? onStopSpeaking() : onSpeak(message.content))}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-buddy-hover hover:text-buddy-text"
            >
              {speaking ? <VolumeX className="h-3 w-3" /> : <Volume2 className="h-3 w-3" />}
              {speaking ? "Stop" : "Speak"}
            </button>
          )}

          {isLastAssistant && (
            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 transition-colors hover:bg-buddy-hover hover:text-buddy-text"
            >
              <RotateCcw className="h-3 w-3" />
              Regenerate
            </button>
          )}

          {message.model && (
            <span className="ml-auto font-mono text-[10px] text-buddy-subtle">
              {message.provider} · {message.model}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(ChatMessage);
