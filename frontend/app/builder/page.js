"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Layers, Plus, Trash2 } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import TechWizard from "@/components/builder/TechWizard";
import { useAuth } from "@/hooks/useAuth";
import { projectsApi } from "@/services/api";

export default function AppBuilderPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [projects, setProjects] = useState([]);
  const [showWizard, setShowWizard] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  const loadProjects = useCallback(async () => {
    if (!user) return;
    try {
      const list = await projectsApi.list();
      setProjects(list);
    } catch {}
  }, [user]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const handleDelete = async (id) => {
    try {
      await projectsApi.remove(id);
      setProjects((prev) => prev.filter((p) => p.id !== id));
    } catch {}
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-buddy-muted">
        Loading App Builder...
      </div>
    );
  }

  return (
    <AppShell
      title="App & Website Builder"
      subtitle="Select a validated tech stack, generate a full-stack workspace, and open the live IDE"
      actions={
        <button
          type="button"
          onClick={() => setShowWizard(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-buddy-accent px-3.5 py-1.5 text-xs font-semibold text-white shadow-buddy-sm hover:bg-buddy-accentHover"
        >
          <Plus className="h-3.5 w-3.5" />
          New Project
        </button>
      }
    >
      <div className="space-y-8">
        {showWizard && <TechWizard onProjectCreated={() => loadProjects()} />}

        {projects.length > 0 && (
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-buddy-text">
              <Layers className="h-4 w-4 text-buddy-accent" />
              Your Generated Projects ({projects.length})
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-buddy-border bg-buddy-surface p-4"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-buddy-text">{p.name}</div>
                    <div className="mt-0.5 truncate text-xs text-buddy-muted">
                      {p.project_type} · {p.stack?.frontendFramework} + {p.stack?.backendFramework}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      href={`/builder/${p.id}`}
                      className="rounded-lg bg-buddy-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-buddy-accentHover"
                    >
                      Open IDE
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        projectsApi.downloadZip(p.id, `${p.name.toLowerCase().replace(/\s+/g, "-")}.zip`)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-buddy-border bg-buddy-card px-2.5 py-1.5 text-xs text-buddy-text hover:bg-buddy-hover"
                    >
                      <Download className="h-3.5 w-3.5" />
                      ZIP
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      aria-label={`Delete ${p.name}`}
                      className="rounded-lg border border-rose-500/30 p-1.5 text-rose-400 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
