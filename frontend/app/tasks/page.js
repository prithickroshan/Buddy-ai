"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Activity,
  CheckCircle2,
  Loader2,
  PauseCircle,
  Play,
  PlayCircle,
  XCircle,
} from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import { useAuth } from "@/hooks/useAuth";
import { agentsApi } from "@/services/api";

export default function TaskHistoryPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const [tasks, setTasks] = useState([]);
  const [tools, setTools] = useState([]);
  const [goal, setGoal] = useState("");
  const [running, setRunning] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  const loadData = useCallback(async () => {
    if (!user) return;
    setFetching(true);
    try {
      const [taskList, toolData] = await Promise.all([
        agentsApi.listTasks(),
        agentsApi.listTools(),
      ]);
      setTasks(taskList);
      setTools(toolData.tools || []);
    } catch {
    } finally {
      setFetching(false);
    }
  }, [user]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRunGoal = async (e) => {
    e.preventDefault();
    if (!goal.trim()) return;
    setRunning(true);
    try {
      await agentsApi.executeTask({ goal: goal.trim() });
      setGoal("");
      await loadData();
    } catch {
    } finally {
      setRunning(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-buddy-muted">
        Loading Agent Tasks...
      </div>
    );
  }

  return (
    <AppShell
      title="Agent Tasks"
      subtitle="Execute, pause, resume, and inspect multi-step autonomous tasks"
    >
      <div className="space-y-6">
        <form onSubmit={handleRunGoal} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Run an autonomous task (e.g., Inspect my uploaded documents)"
            className="flex-1 rounded-lg border border-buddy-border bg-buddy-surface px-4 py-2.5 text-sm text-buddy-text placeholder-buddy-subtle focus:border-buddy-accent focus:outline-none"
          />
          <button
            type="submit"
            disabled={running || !goal.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-buddy-accent px-4 py-2.5 text-xs font-semibold text-white hover:bg-buddy-accentHover disabled:opacity-50"
          >
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Run Task
          </button>
        </form>

        {fetching ? (
          <div className="flex items-center gap-2 text-xs text-buddy-muted">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading tasks...
          </div>
        ) : tasks.length === 0 ? (
          <div className="rounded-xl border border-dashed border-buddy-border bg-buddy-surface/50 p-10 text-center text-xs text-buddy-muted">
            No autonomous tasks executed yet. Enter a goal above to start one.
          </div>
        ) : (
          <div className="space-y-3">
            {tasks.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-buddy-border bg-buddy-surface p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-buddy-accent" />
                    <span className="font-semibold uppercase text-buddy-text">{t.task_type}</span>
                    <span className="rounded border border-buddy-border bg-buddy-card px-2 py-0.5 font-mono text-[10px] uppercase text-buddy-accent">
                      {t.task_status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {t.task_status === "paused" && (
                      <button
                        type="button"
                        onClick={() => agentsApi.resumeTask(t.id, true).then(loadData)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 text-emerald-400 hover:bg-emerald-500/25"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Resume
                      </button>
                    )}
                    {t.task_status === "running" && (
                      <button
                        type="button"
                        onClick={() => agentsApi.pauseTask(t.id).then(loadData)}
                        className="inline-flex items-center gap-1 rounded-lg bg-buddy-warm/15 px-2.5 py-1 text-buddy-warm hover:bg-buddy-warm/25"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        Pause
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-2 text-sm text-buddy-text">{t.state?.goal || t.current_step}</div>
                {t.result_summary && (
                  <div className="mt-1 text-xs text-buddy-muted">{t.result_summary}</div>
                )}
                {t.steps?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {t.steps.map((s) => (
                      <span
                        key={s.step_number}
                        className="inline-flex items-center gap-1.5 rounded-md border border-buddy-border bg-buddy-bg px-2.5 py-1 text-[11px] text-buddy-muted"
                      >
                        {s.status === "done" ? (
                          <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                        ) : s.status === "failed" ? (
                          <XCircle className="h-3 w-3 text-rose-400" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-buddy-subtle" />
                        )}
                        {s.step_number}. {s.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {tools.length > 0 && (
          <section className="rounded-xl border border-buddy-border bg-buddy-surface p-5">
            <h2 className="mb-3 text-sm font-semibold text-buddy-text">
              Registered Agent Tools ({tools.length})
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((tool) => (
                <div
                  key={tool.name}
                  className="rounded-lg border border-buddy-border bg-buddy-bg p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-buddy-accent">{tool.name}</span>
                    <span className="rounded border border-buddy-border bg-buddy-card px-1.5 py-0.5 font-mono text-[10px] text-buddy-muted">
                      {tool.risk_level}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-buddy-muted">{tool.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
