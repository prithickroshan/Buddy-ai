"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Camera,
  Code2,
  Compass,
  Image as ImageIcon,
  ListChecks,
  MapPin,
  Mic,
  Train,
  Wrench,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { agentsApi } from "@/services/api";

const WORKFLOWS = [
  {
    title: "Hands-Free Voice Assistant",
    description: 'Continuous speech dialogue with "Hey Buddy" wake word and interruption support.',
    href: "/voice",
    icon: Mic,
    action: "Open Voice Studio",
  },
  {
    title: "Full-Stack App Builder",
    description: "Choose your stack with live compatibility checks and inspect code in the IDE.",
    href: "/builder",
    icon: Code2,
    action: "Open Builder",
  },
  {
    title: "Image Generation & Vision",
    description: "Generate images via OpenAI, Stability, HuggingFace, or Local SD, or use camera capture.",
    href: "/gallery",
    icon: ImageIcon,
    action: "Open Image Studio",
  },
  {
    title: "Autonomous Task Runner",
    description: "Run multi-step agent goals, inspect step progress, and review tool audit logs.",
    href: "/tasks",
    icon: ListChecks,
    action: "Manage Tasks",
  },
  {
    title: "Train Booking Assistant",
    description: "Ask Buddy in chat to book a train ticket and walk through station and passenger steps.",
    href: "/chat?prompt=Book%20a%20train%20ticket",
    icon: Train,
    action: "Launch in Chat",
  },
  {
    title: "Local Places & Media Lookup",
    description: "Search nearby places or resolve media directly inside any conversation.",
    href: "/chat?prompt=Find%20top%20coffee%20shops%20near%20me",
    icon: MapPin,
    action: "Try in Chat",
  },
];

export default function ExplorePage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [tools, setTools] = useState([]);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    agentsApi
      .listTools()
      .then((res) => setTools(res.tools || []))
      .catch(() => {});
  }, [user]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-buddy-muted">
        Loading Explore &amp; Tools...
      </div>
    );
  }

  return (
    <AppShell
      title="Explore & Tools"
      subtitle="Built-in capabilities, agent workflows, and registered backend tools"
      actions={
        <Link
          href="/tasks"
          className="inline-flex items-center gap-1.5 rounded-lg border border-buddy-border bg-buddy-card px-3 py-1.5 text-xs font-medium text-buddy-text hover:bg-buddy-hover"
        >
          <ListChecks className="h-3.5 w-3.5 text-buddy-accent" />
          Task History
        </Link>
      }
    >
      <div className="space-y-8">
        <section>
          <div className="mb-4 flex items-center gap-2">
            <Compass className="h-4 w-4 text-buddy-accent" />
            <h2 className="text-sm font-semibold text-buddy-text">Workspace Capabilities</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {WORKFLOWS.map((wf) => {
              const Icon = wf.icon;
              return (
                <Link
                  key={wf.title}
                  href={wf.href}
                  className="group flex flex-col justify-between rounded-xl border border-buddy-border bg-buddy-surface p-5 transition-colors hover:border-buddy-accent/60"
                >
                  <div>
                    <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-buddy-border bg-buddy-card text-buddy-accent">
                      <Icon className="h-4 w-4" />
                    </div>
                    <h3 className="mt-4 text-sm font-semibold text-buddy-text">{wf.title}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-buddy-muted">
                      {wf.description}
                    </p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-buddy-accent group-hover:text-buddy-accentHover">
                    {wf.action}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {/* Registered Agent Tools */}
        <section className="rounded-xl border border-buddy-border bg-buddy-surface p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wrench className="h-4 w-4 text-buddy-warm" />
              <h2 className="text-sm font-semibold text-buddy-text">
                Registered Agent Tools ({tools.length})
              </h2>
            </div>
            <Link
              href="/tasks"
              className="text-xs font-medium text-buddy-accent hover:text-buddy-accentHover"
            >
              Run a Task
            </Link>
          </div>

          {tools.length === 0 ? (
            <p className="text-xs text-buddy-muted">No registered tools returned by the backend.</p>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((tool) => (
                <div
                  key={tool.name}
                  className="rounded-lg border border-buddy-border bg-buddy-bg p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-buddy-accent">{tool.name}</span>
                    <span className="rounded border border-buddy-border bg-buddy-card px-1.5 py-0.5 font-mono text-[10px] text-buddy-muted">
                      {tool.risk_level}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-buddy-muted">
                    {tool.description}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </AppShell>
  );
}
