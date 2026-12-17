import Link from "next/link";
import {
  ArrowRight,
  Code2,
  Image as ImageIcon,
  KeyRound,
  Lock,
  MessageSquare,
  Mic,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import BuddyLogo, { BuddyMark } from "@/components/ui/BuddyLogo";
import HomeAuthActions from "@/components/ui/HomeAuthActions";

const CAPABILITIES = [
  {
    icon: MessageSquare,
    title: "Multi-Provider Streaming Chat",
    description:
      "Switch between Groq, OpenAI, and local Ollama models mid-conversation. Attach PDFs, DOCX, CSVs, or camera snapshots with full markdown and code rendering.",
    meta: "Groq • OpenAI • Ollama",
  },
  {
    icon: Mic,
    title: "Hands-Free Voice & Custom Clones",
    description:
      'Say "Hey Buddy" for continuous voice dialogue with natural turn-taking, interruption handling, and optional ElevenLabs voice cloning.',
    meta: "Wake Word • Continuous STT/TTS",
  },
  {
    icon: Code2,
    title: "Full-Stack App & Website Builder",
    description:
      "Design your stack with live compatibility validation, inspect generated files in an integrated workspace IDE, preview live HTML, and export clean ZIP archives.",
    meta: "Tech Wizard • Live IDE",
  },
  {
    icon: ImageIcon,
    title: "Image Studio & Autonomous Tools",
    description:
      "Generate images with your own provider keys, resolve media and local places in chat, and run multi-step agent tasks with full auditability.",
    meta: "Image Gen • Agent Tasks",
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-buddy-bg text-buddy-text">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-buddy-border bg-buddy-bg/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5 sm:px-8">
          <Link href="/" aria-label="Buddy AI Home">
            <BuddyLogo showTagline />
          </Link>
          <nav className="hidden items-center gap-7 text-xs font-medium text-buddy-muted md:flex">
            <a href="#capabilities" className="transition-colors hover:text-buddy-text">
              Capabilities
            </a>
            <a href="#architecture" className="transition-colors hover:text-buddy-text">
              BYOK Security
            </a>
            <Link href="/login" className="transition-colors hover:text-buddy-text">
              Workspace
            </Link>
          </nav>
          <HomeAuthActions />
        </div>
      </header>

      <main>
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-5 pb-16 pt-12 sm:px-8 sm:pt-20 lg:pb-24">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-md border border-buddy-border bg-buddy-surface px-2.5 py-1 text-[11px] font-medium text-buddy-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-buddy-warm" />
                Bring Your Own Key • Multi-User AI Platform
              </div>

              <h1 className="mt-5 text-4xl font-bold tracking-tight text-buddy-text sm:text-5xl lg:leading-[1.1]">
                Your AI. Your Voice.{" "}
                <span className="text-buddy-accent">Your Buddy.</span>
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-buddy-muted">
                A private, commercial-grade AI workspace powered by your own Groq, OpenAI, or
                local Ollama credentials. Stream responses, talk hands-free, generate images, and
                build full-stack apps with zero shared keys.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link
                  href="/register"
                  className="inline-flex items-center gap-2 rounded-lg bg-buddy-accent px-5 py-2.5 text-sm font-semibold text-white shadow-buddy-sm transition-colors hover:bg-buddy-accentHover"
                >
                  Create Free Account
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="rounded-lg border border-buddy-border bg-buddy-surface px-5 py-2.5 text-sm font-semibold text-buddy-text transition-colors hover:bg-buddy-hover"
                >
                  Sign In
                </Link>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-buddy-border pt-6 text-xs text-buddy-subtle">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  AES-256-GCM key encryption
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5 text-buddy-accent" />
                  Isolated per-user data
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Terminal className="h-3.5 w-3.5 text-buddy-warm" />
                  Zero markup on tokens
                </span>
              </div>
            </div>

            {/* Product Workspace Preview */}
            <div className="lg:col-span-6">
              <div className="overflow-hidden rounded-xl border border-buddy-border bg-buddy-surface shadow-buddy-lg">
                {/* Window Chrome */}
                <div className="flex items-center justify-between border-b border-buddy-border bg-buddy-card px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <BuddyMark size={20} />
                    <span className="text-xs font-semibold text-buddy-text">Buddy AI Workspace</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded border border-buddy-border bg-buddy-bg px-2 py-0.5 font-mono text-[10px] text-buddy-muted">
                      groq / llama-3.3-70b
                    </span>
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      Connected
                    </span>
                  </div>
                </div>

                {/* Preview Body */}
                <div className="space-y-4 p-5 text-xs">
                  <div className="flex justify-end">
                    <div className="max-w-[82%] rounded-xl bg-buddy-accent px-3.5 py-2.5 text-white">
                      Summarize our Q3 architecture notes and scaffold a FastAPI health endpoint.
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <BuddyMark size={24} />
                    <div className="flex-1 space-y-2.5 rounded-xl border border-buddy-border bg-buddy-card p-3.5">
                      <p className="leading-relaxed text-buddy-text">
                        Here is the FastAPI health check route ready for your backend service:
                      </p>
                      <div className="overflow-hidden rounded-lg border border-buddy-border bg-buddy-bg font-mono text-[11px]">
                        <div className="border-b border-buddy-border px-3 py-1 text-[10px] text-buddy-subtle">
                          app/api/health.py
                        </div>
                        <pre className="p-3 text-buddy-muted">
{`@router.get("/health")
async def health_check():
    return {"status": "ok", "service": "buddy-ai"}`}
                        </pre>
                      </div>
                    </div>
                  </div>

                  {/* Mini Composer Bar */}
                  <div className="flex items-center justify-between rounded-lg border border-buddy-border bg-buddy-bg px-3 py-2 text-buddy-subtle">
                    <span>Message Buddy AI or say &ldquo;Hey Buddy&rdquo;...</span>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-buddy-warm/15 px-2 py-0.5 text-[10px] font-medium text-buddy-warm">
                        Voice Ready
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section id="capabilities" className="border-t border-buddy-border bg-buddy-surface/40">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
            <div className="max-w-2xl">
              <div className="text-xs font-semibold uppercase tracking-wider text-buddy-accent">
                Platform Capabilities
              </div>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-buddy-text sm:text-3xl">
                Everything you need in one cohesive AI workspace.
              </h2>
              <p className="mt-2 text-sm text-buddy-muted">
                Built as a real multi-user software product with persistent conversations, tools,
                and full account isolation.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-buddy-border bg-buddy-border md:grid-cols-2">
              {CAPABILITIES.map((cap) => {
                const Icon = cap.icon;
                return (
                  <div key={cap.title} className="bg-buddy-surface p-6 sm:p-8">
                    <div className="flex items-center justify-between">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-buddy-border bg-buddy-card text-buddy-accent">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="font-mono text-[11px] text-buddy-subtle">{cap.meta}</span>
                    </div>
                    <h3 className="mt-4 text-base font-semibold text-buddy-text">{cap.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-buddy-muted">
                      {cap.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* BYOK Architecture Section */}
        <section id="architecture" className="border-t border-buddy-border">
          <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
            <div className="grid grid-cols-1 gap-8 md:grid-cols-3">
              <div>
                <KeyRound className="h-5 w-5 text-buddy-accent" />
                <h3 className="mt-3 text-sm font-semibold text-buddy-text">
                  Bring Your Own Provider
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-buddy-muted">
                  Connect Groq for ultra-fast inference, OpenAI for GPT &amp; image generation, or
                  Ollama for 100% local private models.
                </p>
              </div>
              <div>
                <ShieldCheck className="h-5 w-5 text-emerald-400" />
                <h3 className="mt-3 text-sm font-semibold text-buddy-text">
                  Encrypted at Rest
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-buddy-muted">
                  Your API keys are validated live and encrypted using AES-256-GCM before storage.
                  Secrets are never sent back to the browser.
                </p>
              </div>
              <div>
                <Lock className="h-5 w-5 text-buddy-warm" />
                <h3 className="mt-3 text-sm font-semibold text-buddy-text">
                  Direct Provider Billing
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-buddy-muted">
                  Buddy AI is free to access on its BYOK plan. Usage and quotas are billed directly
                  by your chosen AI provider with zero middleman fees.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-buddy-border bg-buddy-surface/50">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-5 py-8 sm:flex-row sm:px-8">
          <BuddyLogo variant="sidebar" showTagline />
          <p className="text-xs text-buddy-subtle">
            Private multi-user BYOK AI workspace. Your keys, your conversations, your control.
          </p>
        </div>
      </footer>
    </div>
  );
}
