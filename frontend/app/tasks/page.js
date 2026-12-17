"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  CheckCircle2,
  Loader2,
  PauseCircle,
  Play,
  PlayCircle,
  XCircle,
} from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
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
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-slate-400">
        Loading Task History...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-buddy-bg text-slate-100">
      <header className="border-b border-buddy-border bg-buddy-surface/80 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <BuddyLogo />
          <Link
            href="/chat"
            className="inline-flex items-center gap-1.5 rounded-xl border border-buddy-border px-3.5 py-2 text-xs text-slate-300 hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Chat
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-6 py-8">
        <div>
          <h1 className="text-2xl font-bold text-white">Autonomous Task History</h1>
          <p className="mt-1 text-xs text-slate-400">
            Execute, inspect, pause, resume, or cancel multi-step agent tasks and view registered
            tools.
          </p>
        </div>

        <form onSubmit={handleRunGoal} className="flex flex-wrap gap-2">
          <input
            type="text"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="Run a task (e.g., Inspect my uploaded documents or Preview a project scaffold)"
            className="flex-1 rounded-xl border border-buddy-border bg-buddy-card px-4 py-2.5 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={running || !goal.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
          >
            {running ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Play className="h-3.5 w-3.5" />}
            Run Task
          </button>
        </form>

        {fetching ? (
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading tasks...
          </div>
        ) : tasks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-buddy-border bg-buddy-card/50 p-8 text-center text-xs text-slate-400">
            No autonomous tasks executed yet.
          </div>
        ) : (
          <div className="space-y-3">
            {tasks.map((t) => (
              <div
                key={t.id}
                className="rounded-2xl border border-buddy-border bg-buddy-card p-4 text-xs"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-sky-400" />
                    <span className="font-semibold uppercase text-white">{t.task_type}</span>
                    <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] uppercase text-sky-300">
                      {t.task_status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {t.task_status === "paused" && (
                      <button
                        type="button"
                        onClick={() => agentsApi.resumeTask(t.id, true).then(loadData)}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 px-2.5 py-1 text-emerald-300"
                      >
                        <PlayCircle className="h-3.5 w-3.5" />
                        Resume
                      </button>
                    )}
                    {t.task_status === "running" && (
                      <button
                        type="button"
                        onClick={() => agentsApi.pauseTask(t.id).then(loadData)}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-2.5 py-1 text-amber-300"
                      >
                        <PauseCircle className="h-3.5 w-3.5" />
                        Pause
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-1.5 text-slate-300">
                  {t.state?.goal || t.current_step}
                </div>
                {t.result_summary && (
                  <div className="mt-1 text-[11px] text-slate-400">{t.result_summary}</div>
                )}
                {t.steps?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {t.steps.map((s) => (
                      <span
                        key={s.step_number}
                        className="inline-flex items-center gap-1 rounded-lg border border-buddy-border bg-buddy-bg px-2 py-1 text-[11px] text-slate-300"
                      >
                        {s.status === "done" ? (
                          <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                        ) : s.status === "failed" ? (
                          <XCircle className="h-3 w-3 text-rose-400" />
                        ) : (
                          <span className="h-2 w-2 rounded-full bg-slate-500" />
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
          <section className="rounded-2xl border border-buddy-border bg-buddy-card p-5">
            <h2 className="mb-3 text-sm font-semibold text-white">
              Registered Agent Tools ({tools.length})
            </h2>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {tools.map((tool) => (
                <div
                  key={tool.name}
                  className="rounded-xl border border-buddy-border bg-buddy-bg p-3 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-sky-300">{tool.name}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                      {tool.risk_level}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{tool.description}</p>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
