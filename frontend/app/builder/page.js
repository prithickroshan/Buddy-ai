"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Download, Layers, Plus, Trash2 } from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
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
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-slate-400">
        Loading App Builder...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-buddy-bg text-slate-100">
      <header className="border-b border-buddy-border bg-buddy-surface/80 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <BuddyLogo />
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-sky-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Create New Project
            </button>
            <Link
              href="/chat"
              className="inline-flex items-center gap-1.5 rounded-xl border border-buddy-border px-3.5 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Chat
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Buddy AI Website &amp; App Builder</h1>
          <p className="mt-1 text-xs text-slate-400">
            Choose your complete technology stack with live compatibility validation and generate a
            ready-to-run project archive.
          </p>
        </div>

        {showWizard && <TechWizard onProjectCreated={() => loadProjects()} />}

        {projects.length > 0 && (
          <section className="space-y-3">
            <h2 className="flex items-center gap-2 text-base font-semibold text-white">
              <Layers className="h-4 w-4 text-sky-400" />
              Your Generated Projects
            </h2>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between rounded-2xl border border-buddy-border bg-buddy-card p-4"
                >
                  <div>
                    <div className="text-sm font-semibold text-white">{p.name}</div>
                    <div className="mt-0.5 text-xs text-slate-400">
                      {p.project_type} • {p.stack?.frontendFramework} + {p.stack?.backendFramework}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/builder/${p.id}`}
                      className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-400"
                    >
                      Open IDE
                    </Link>
                    <button
                      type="button"
                      onClick={() =>
                        projectsApi.downloadZip(p.id, `${p.name.toLowerCase().replace(/\s+/g, "-")}.zip`)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-buddy-border px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      ZIP
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p.id)}
                      className="rounded-lg border border-rose-500/30 p-1.5 text-rose-300 hover:bg-rose-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
