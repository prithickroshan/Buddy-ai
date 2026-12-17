import Link from "next/link";
import { ArrowRight, KeyRound, Lock, Mic, Sparkles, Zap } from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
import HomeAuthActions from "@/components/ui/HomeAuthActions";

export default function HomePage() {
  return (
    <div className="min-h-screen bg-buddy-bg text-slate-100">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <BuddyLogo showTagline />
        <div className="flex items-center gap-3">
          <HomeAuthActions />
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 pb-20 pt-14">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-sky-500/30 bg-sky-500/10 px-3.5 py-1 text-xs font-medium text-sky-300">
            <Sparkles className="h-3.5 w-3.5" />
            Bring Your Own API Key (BYOK) • Multi-User AI Workspace
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-6xl">
            Your AI. Your Voice.{" "}
            <span className="bg-gradient-to-r from-sky-400 to-indigo-400 bg-clip-text text-transparent">
              Your Buddy.
            </span>
          </h1>
          <p className="mt-5 text-base leading-relaxed text-slate-400 sm:text-lg">
            Connect your own Groq, OpenAI, or local Ollama provider in seconds. Enjoy streaming
            chat, continuous voice interaction, camera vision, and image generation—with zero shared
            keys and complete account isolation.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-4">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 hover:bg-sky-400"
            >
              Create Free Account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="rounded-xl border border-buddy-border bg-buddy-card px-6 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500"
            >
              Sign In
            </Link>
          </div>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-buddy-border bg-buddy-card/80 p-6">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-sky-500/15 text-sky-400">
              <KeyRound className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold text-white">Bring Your Own Key</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Use Groq, OpenAI, or local Ollama with your own credentials. Keys are validated live
              and encrypted with AES-256-GCM.
            </p>
          </div>
          <div className="rounded-2xl border border-buddy-border bg-buddy-card/80 p-6">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
              <Mic className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold text-white">Continuous Voice &amp; Vision</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Say &ldquo;Hey Buddy&rdquo; for hands-free conversation, capture camera snapshots, and
              upload PDF, TXT, CSV, or DOCX files.
            </p>
          </div>
          <div className="rounded-2xl border border-buddy-border bg-buddy-card/80 p-6">
            <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-400">
              <Lock className="h-5 w-5" />
            </div>
            <h2 className="text-lg font-semibold text-white">Private by Design</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Every user has isolated conversations, memories, files, images, and API keys. Secrets
              never return to the browser after saving.
            </p>
          </div>
        </div>

        <div className="mt-14 rounded-2xl border border-buddy-border bg-buddy-surface/70 p-5 text-center text-xs text-slate-400">
          <Zap className="mr-1.5 inline h-3.5 w-3.5 text-sky-400" />
          Buddy AI is free to access on its BYOK plan. Third-party AI usage charges and quotas are
          billed directly by your chosen provider.
        </div>
      </main>
    </div>
  );
}
