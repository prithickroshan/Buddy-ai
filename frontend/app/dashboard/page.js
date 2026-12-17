"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Code2,
  Compass,
  Image as ImageIcon,
  KeyRound,
  MessageSquare,
  Mic,
  Plus,
  Send,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import {
  conversationApi,
  imagesApi,
  projectsApi,
  providerApi,
} from "@/services/api";

export default function DashboardPage() {
  const router = useRouter();
  const { user, settings, loading } = useAuth();
  const [quickPrompt, setQuickPrompt] = useState("");
  const [connections, setConnections] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [projects, setProjects] = useState([]);
  const [images, setImages] = useState([]);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    } else if (!loading && user && !user.has_connected_provider) {
      router.replace("/onboarding/provider");
    }
  }, [loading, user, router]);

  const loadDashboard = useCallback(async () => {
    if (!user?.has_connected_provider) return;
    setFetching(true);
    try {
      const [conns, convs, projs, imgs] = await Promise.all([
        providerApi.listConnections().catch(() => []),
        conversationApi.list("").catch(() => []),
        projectsApi.list().catch(() => []),
        imagesApi.list().catch(() => []),
      ]);
      setConnections(conns.filter((c) => c.connection_status === "connected"));
      setConversations(convs);
      setProjects(projs);
      setImages(imgs);
    } finally {
      setFetching(false);
    }
  }, [user?.has_connected_provider]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleQuickPrompt = (e) => {
    e.preventDefault();
    const trimmed = quickPrompt.trim();
    if (!trimmed) {
      router.push("/chat");
      return;
    }
    router.push(`/chat?prompt=${encodeURIComponent(trimmed)}`);
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-buddy-muted">
        Loading workspace...
      </div>
    );
  }

  const firstName = user.full_name?.split(" ")[0] || "there";

  return (
    <AppShell
      title="Workspace Overview"
      subtitle="Your AI. Your Voice. Your Buddy."
      actions={
        <Link
          href="/chat"
          className="inline-flex items-center gap-1.5 rounded-lg bg-buddy-accent px-3.5 py-1.5 text-xs font-semibold text-white shadow-buddy-sm transition-colors hover:bg-buddy-accentHover"
        >
          <Plus className="h-3.5 w-3.5" />
          New Chat
        </Link>
      }
    >
      <div className="space-y-8">
        {/* Hero Command Bar */}
        <section className="rounded-xl border border-buddy-border bg-buddy-surface p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight text-buddy-text sm:text-2xl">
                Good to see you, {firstName}
              </h2>
              <p className="mt-1 text-xs text-buddy-muted">
                Start a conversation, launch hands-free voice, or jump back into a project.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {connections.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1.5 rounded-md border border-buddy-border bg-buddy-card px-2.5 py-1 font-mono text-[11px] text-buddy-text"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {c.provider}
                </span>
              ))}
              {settings?.preferred_model && (
                <span className="rounded-md border border-buddy-border bg-buddy-bg px-2.5 py-1 font-mono text-[11px] text-buddy-accent">
                  {settings.preferred_model}
                </span>
              )}
            </div>
          </div>

          <form onSubmit={handleQuickPrompt} className="mt-5 flex items-center gap-2">
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder="Ask Buddy AI anything to start a new chat..."
              className="flex-1 rounded-lg border border-buddy-border bg-buddy-bg px-3.5 py-2.5 text-sm text-buddy-text placeholder-buddy-subtle focus:border-buddy-accent focus:outline-none"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-buddy-accent px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-buddy-accentHover"
            >
              <Send className="h-3.5 w-3.5" />
              Ask Buddy
            </button>
          </form>
        </section>

        {/* Workspace Summary Strip */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Link
            href="/settings/providers"
            className="rounded-xl border border-buddy-border bg-buddy-surface p-4 transition-colors hover:border-buddy-accent/50"
          >
            <div className="flex items-center justify-between text-xs text-buddy-muted">
              <span>AI Providers</span>
              <KeyRound className="h-4 w-4 text-buddy-accent" />
            </div>
            <div className="mt-2 text-2xl font-bold text-buddy-text">{connections.length}</div>
            <div className="mt-0.5 text-[11px] text-buddy-subtle">Connected BYOK keys</div>
          </Link>

          <Link
            href="/chat"
            className="rounded-xl border border-buddy-border bg-buddy-surface p-4 transition-colors hover:border-buddy-accent/50"
          >
            <div className="flex items-center justify-between text-xs text-buddy-muted">
              <span>Conversations</span>
              <MessageSquare className="h-4 w-4 text-emerald-400" />
            </div>
            <div className="mt-2 text-2xl font-bold text-buddy-text">{conversations.length}</div>
            <div className="mt-0.5 text-[11px] text-buddy-subtle">Saved chat threads</div>
          </Link>

          <Link
            href="/builder"
            className="rounded-xl border border-buddy-border bg-buddy-surface p-4 transition-colors hover:border-buddy-accent/50"
          >
            <div className="flex items-center justify-between text-xs text-buddy-muted">
              <span>App Projects</span>
              <Code2 className="h-4 w-4 text-buddy-warm" />
            </div>
            <div className="mt-2 text-2xl font-bold text-buddy-text">{projects.length}</div>
            <div className="mt-0.5 text-[11px] text-buddy-subtle">Generated workspaces</div>
          </Link>

          <Link
            href="/gallery"
            className="rounded-xl border border-buddy-border bg-buddy-surface p-4 transition-colors hover:border-buddy-accent/50"
          >
            <div className="flex items-center justify-between text-xs text-buddy-muted">
              <span>Images</span>
              <ImageIcon className="h-4 w-4 text-buddy-accent" />
            </div>
            <div className="mt-2 text-2xl font-bold text-buddy-text">{images.length}</div>
            <div className="mt-0.5 text-[11px] text-buddy-subtle">Generated &amp; uploaded</div>
          </Link>
        </section>

        {/* Main Content Columns */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Recent Conversations & Quick Tools */}
          <div className="space-y-6 lg:col-span-7">
            <section className="rounded-xl border border-buddy-border bg-buddy-surface">
              <div className="flex items-center justify-between border-b border-buddy-border px-5 py-3.5">
                <h3 className="text-sm font-semibold text-buddy-text">Recent Conversations</h3>
                <Link
                  href="/chat"
                  className="inline-flex items-center gap-1 text-xs font-medium text-buddy-accent hover:text-buddy-accentHover"
                >
                  Open Chat
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="divide-y divide-buddy-border">
                {fetching ? (
                  <div className="p-5 text-xs text-buddy-muted">Loading conversations...</div>
                ) : conversations.length === 0 ? (
                  <div className="p-6 text-center text-xs text-buddy-muted">
                    No conversations yet. Start your first chat above.
                  </div>
                ) : (
                  conversations.slice(0, 5).map((conv) => (
                    <Link
                      key={conv.id}
                      href={`/chat?c=${encodeURIComponent(conv.id)}`}
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-buddy-hover"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-buddy-text">
                          {conv.title || "Untitled conversation"}
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-buddy-subtle">
                          {conv.provider || "default"} · {conv.model || "auto"}
                        </div>
                      </div>
                      <ArrowRight className="h-4 w-4 shrink-0 text-buddy-subtle" />
                    </Link>
                  ))
                )}
              </div>
            </section>

            {/* Quick Launchers */}
            <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Link
                href="/voice"
                className="flex items-center gap-3 rounded-xl border border-buddy-border bg-buddy-surface p-4 transition-colors hover:border-buddy-accent/50"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-buddy-warm/15 text-buddy-warm">
                  <Mic className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-buddy-text">Voice Studio</div>
                  <div className="text-[11px] text-buddy-muted">Hands-free mode</div>
                </div>
              </Link>

              <Link
                href="/builder"
                className="flex items-center gap-3 rounded-xl border border-buddy-border bg-buddy-surface p-4 transition-colors hover:border-buddy-accent/50"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-buddy-accent/15 text-buddy-accent">
                  <Code2 className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-buddy-text">App Builder</div>
                  <div className="text-[11px] text-buddy-muted">Scaffold &amp; IDE</div>
                </div>
              </Link>

              <Link
                href="/explore"
                className="flex items-center gap-3 rounded-xl border border-buddy-border bg-buddy-surface p-4 transition-colors hover:border-buddy-accent/50"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                  <Compass className="h-4 w-4" />
                </div>
                <div>
                  <div className="text-xs font-semibold text-buddy-text">Explore Tools</div>
                  <div className="text-[11px] text-buddy-muted">Agents &amp; plugins</div>
                </div>
              </Link>
            </section>
          </div>

          {/* Right Column: Projects & Images */}
          <div className="space-y-6 lg:col-span-5">
            <section className="rounded-xl border border-buddy-border bg-buddy-surface">
              <div className="flex items-center justify-between border-b border-buddy-border px-5 py-3.5">
                <h3 className="text-sm font-semibold text-buddy-text">Recent Projects</h3>
                <Link
                  href="/builder"
                  className="text-xs font-medium text-buddy-accent hover:text-buddy-accentHover"
                >
                  View all
                </Link>
              </div>
              <div className="divide-y divide-buddy-border">
                {projects.length === 0 ? (
                  <div className="p-5 text-xs text-buddy-muted">
                    No generated projects yet. Open App Builder to create one.
                  </div>
                ) : (
                  projects.slice(0, 3).map((p) => (
                    <Link
                      key={p.id}
                      href={`/builder/${p.id}`}
                      className="flex items-center justify-between gap-3 px-5 py-3 transition-colors hover:bg-buddy-hover"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-buddy-text">{p.name}</div>
                        <div className="mt-0.5 text-[11px] text-buddy-subtle">
                          {p.project_type} · {p.stack?.frontendFramework || "Web"}
                        </div>
                      </div>
                      <span className="rounded border border-buddy-border bg-buddy-card px-2 py-0.5 text-[11px] text-buddy-muted">
                        Open IDE
                      </span>
                    </Link>
                  ))
                )}
              </div>
            </section>

            <section className="rounded-xl border border-buddy-border bg-buddy-surface p-5">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-buddy-text">Image Studio</h3>
                <Link
                  href="/gallery"
                  className="text-xs font-medium text-buddy-accent hover:text-buddy-accentHover"
                >
                  Open gallery
                </Link>
              </div>
              {images.length === 0 ? (
                <p className="text-xs text-buddy-muted">
                  Generated and uploaded images will appear here.
                </p>
              ) : (
                <div className="grid grid-cols-3 gap-2">
                  {images.slice(0, 6).map((img) => (
                    <Link
                      key={img.id}
                      href="/gallery"
                      className="group aspect-square overflow-hidden rounded-lg border border-buddy-border bg-buddy-bg"
                    >
                      <img
                        src={imagesApi.fileUrl(img.file_url)}
                        alt={img.prompt || "Generated"}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
