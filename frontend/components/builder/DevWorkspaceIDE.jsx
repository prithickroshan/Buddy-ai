"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Code2,
  Download,
  Eye,
  FolderTree,
  GitBranch,
  Loader2,
  Monitor,
  Play,
  Save,
  Send,
  Smartphone,
  Sparkles,
  Tablet,
  Terminal,
} from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
import { projectsApi } from "@/services/api";

export default function DevWorkspaceIDE({ projectId }) {
  const [project, setProject] = useState(null);
  const [files, setFiles] = useState([]);
  const [activeFile, setActiveFile] = useState("");
  const [editorContent, setEditorContent] = useState("");
  const [dirty, setDirty] = useState(false);
  const [centerTab, setCenterTab] = useState("code"); // "code" | "preview"
  const [previewWidth, setPreviewWidth] = useState("100%");
  const [previewHtml, setPreviewHtml] = useState("");

  const [terminalCmd, setTerminalCmd] = useState("pytest");
  const [terminalLogs, setTerminalLogs] = useState([]);
  const [runningCmd, setRunningCmd] = useState(false);

  const [agentPrompt, setAgentPrompt] = useState("");
  const [agentMessages, setAgentMessages] = useState([]);
  const [agentBusy, setAgentBusy] = useState(false);

  const loadWorkspace = useCallback(async () => {
    try {
      const [proj, tree] = await Promise.all([
        projectsApi.get(projectId),
        projectsApi.listFiles(projectId),
      ]);
      setProject(proj);
      const list = tree.files || [];
      setFiles(list);
      if (list.length > 0 && !activeFile) {
        const first = list.includes("README.md") ? "README.md" : list[0];
        setActiveFile(first);
        const fRes = await projectsApi.readFile(projectId, first);
        setEditorContent(fRes.content || "");
      }
    } catch {}
  }, [projectId, activeFile]);

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  const handleOpenFile = async (path) => {
    try {
      const res = await projectsApi.readFile(projectId, path);
      setActiveFile(path);
      setEditorContent(res.content || "");
      setDirty(false);
      setCenterTab("code");
    } catch {}
  };

  const handleSaveFile = async () => {
    if (!activeFile) return;
    try {
      const res = await projectsApi.saveFile(projectId, activeFile, editorContent);
      setFiles(res.files || files);
      setDirty(false);
    } catch {}
  };

  const handleOpenPreview = async () => {
    setCenterTab("preview");
    try {
      const html = await projectsApi.fetchPreviewHtml(projectId);
      setPreviewHtml(html);
    } catch {}
  };

  const handleRunTerminal = async (cmdOverride) => {
    const cmd = (cmdOverride || terminalCmd).trim();
    if (!cmd || runningCmd) return;
    setRunningCmd(true);
    try {
      const res = await projectsApi.runTerminal(projectId, cmd);
      setTerminalLogs((prev) => [...prev, res]);
    } catch (err) {
      setTerminalLogs((prev) => [
        ...prev,
        { command: cmd, exit_code: 1, stdout: "", stderr: err.message || "Blocked", duration_ms: 0 },
      ]);
    } finally {
      setRunningCmd(false);
    }
  };

  const handleAgentSubmit = async (e) => {
    e.preventDefault();
    if (!agentPrompt.trim() || agentBusy) return;
    const text = agentPrompt.trim();
    setAgentPrompt("");
    setAgentBusy(true);
    setAgentMessages((prev) => [...prev, { role: "user", content: text }]);
    try {
      const res = await projectsApi.runAgent(projectId, text, activeFile);
      setAgentMessages((prev) => [
        ...prev,
        { role: "assistant", content: res.reply, modified_files: res.modified_files || [] },
      ]);
      if (res.modified_files?.length) {
        const tree = await projectsApi.listFiles(projectId);
        setFiles(tree.files || []);
        if (res.modified_files.includes(activeFile)) {
          const updated = await projectsApi.readFile(projectId, activeFile);
          setEditorContent(updated.content || "");
          setDirty(false);
        }
      }
      if (res.terminal) {
        setTerminalLogs((prev) => [...prev, res.terminal]);
      }
    } catch (err) {
      setAgentMessages((prev) => [
        ...prev,
        { role: "assistant", content: err.message || "Agent execution failed." },
      ]);
    } finally {
      setAgentBusy(false);
    }
  };

  return (
    <div className="flex h-screen flex-col bg-buddy-bg text-slate-100">
      {/* Top IDE Toolbar */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-buddy-border bg-buddy-surface px-4 py-2.5">
        <div className="flex items-center gap-3">
          <BuddyLogo compact />
          <div>
            <div className="text-sm font-bold text-white">{project?.name || "Loading..."}</div>
            <div className="text-[11px] text-slate-400">
              {project?.project_type} • Buddy AI IDE Workspace
            </div>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => handleRunTerminal("git status")}
            className="inline-flex items-center gap-1 rounded-lg border border-buddy-border px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            <GitBranch className="h-3.5 w-3.5 text-amber-400" />
            Git Status
          </button>
          <button
            type="button"
            onClick={() => handleRunTerminal("pytest")}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs text-emerald-300 hover:bg-emerald-500/20"
          >
            <Play className="h-3.5 w-3.5" />
            Run Tests
          </button>
          {project && (
            <button
              type="button"
              onClick={() => projectsApi.downloadZip(project.id, `${project.name}.zip`)}
              className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-400"
            >
              <Download className="h-3.5 w-3.5" />
              Export ZIP
            </button>
          )}
          <Link
            href="/builder"
            className="inline-flex items-center gap-1 rounded-lg border border-buddy-border px-2.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Builder
          </Link>
        </div>
      </header>

      {/* Main 3-Column IDE Body */}
      <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
        {/* Left: File Explorer */}
        <aside className="overflow-y-auto border-r border-buddy-border bg-buddy-surface/60 p-3 lg:col-span-2">
          <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <FolderTree className="h-3.5 w-3.5 text-sky-400" />
            Explorer
          </div>
          <div className="space-y-0.5">
            {files.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => handleOpenFile(f)}
                className={`block w-full truncate rounded-lg px-2 py-1.5 text-left text-xs ${
                  activeFile === f
                    ? "bg-sky-500/20 text-sky-300"
                    : "text-slate-300 hover:bg-slate-800"
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </aside>

        {/* Center: Editor + Preview + Terminal */}
        <section className="flex flex-col overflow-hidden lg:col-span-6">
          <div className="flex items-center justify-between border-b border-buddy-border bg-buddy-card/60 px-3 py-1.5 text-xs">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCenterTab("code")}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                  centerTab === "code" ? "bg-sky-500/20 text-sky-300" : "text-slate-400"
                }`}
              >
                <Code2 className="h-3.5 w-3.5" />
                {activeFile || "Editor"} {dirty ? "•" : ""}
              </button>
              <button
                type="button"
                onClick={handleOpenPreview}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                  centerTab === "preview" ? "bg-sky-500/20 text-sky-300" : "text-slate-400"
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                Live Preview
              </button>
            </div>
            {centerTab === "code" ? (
              <button
                type="button"
                disabled={!dirty}
                onClick={handleSaveFile}
                className="inline-flex items-center gap-1 rounded-lg bg-sky-500 px-2.5 py-1 text-[11px] font-semibold text-white disabled:opacity-40"
              >
                <Save className="h-3 w-3" />
                Save
              </button>
            ) : (
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setPreviewWidth("100%")} className="rounded p-1 hover:bg-slate-800" title="Desktop">
                  <Monitor className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => setPreviewWidth("768px")} className="rounded p-1 hover:bg-slate-800" title="Tablet">
                  <Tablet className="h-3.5 w-3.5" />
                </button>
                <button type="button" onClick={() => setPreviewWidth("375px")} className="rounded p-1 hover:bg-slate-800" title="Mobile">
                  <Smartphone className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-auto bg-buddy-bg p-3">
            {centerTab === "code" ? (
              <textarea
                value={editorContent}
                onChange={(e) => {
                  setEditorContent(e.target.value);
                  setDirty(true);
                }}
                spellCheck={false}
                className="h-full w-full resize-none bg-transparent font-mono text-xs leading-relaxed text-slate-200 focus:outline-none"
              />
            ) : (
              <div className="mx-auto h-full overflow-hidden rounded-xl border border-buddy-border bg-white" style={{ maxWidth: previewWidth }}>
                <iframe title="Live Project Preview" srcDoc={previewHtml} className="h-full w-full border-0" />
              </div>
            )}
          </div>

          {/* Bottom Terminal */}
          <div className="h-44 border-t border-buddy-border bg-buddy-surface p-2.5 flex flex-col">
            <div className="mb-1.5 flex items-center gap-2 text-xs">
              <Terminal className="h-3.5 w-3.5 text-emerald-400" />
              <span className="font-semibold text-slate-300">Terminal</span>
              <input
                type="text"
                value={terminalCmd}
                onChange={(e) => setTerminalCmd(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleRunTerminal();
                }}
                placeholder="pytest | git status | git init | npm test"
                className="ml-2 flex-1 rounded-lg border border-buddy-border bg-buddy-bg px-2.5 py-1 font-mono text-[11px] text-white focus:outline-none"
              />
              <button
                type="button"
                disabled={runningCmd}
                onClick={() => handleRunTerminal()}
                className="rounded-lg bg-slate-800 px-2.5 py-1 text-[11px] text-white hover:bg-slate-700"
              >
                {runningCmd ? "Running..." : "Run"}
              </button>
            </div>
            <div className="flex-1 overflow-y-auto rounded-lg bg-buddy-bg p-2 font-mono text-[11px] text-slate-300">
              {terminalLogs.length === 0 ? (
                <span className="text-slate-500">Allowlisted commands: pytest, git init, git status, git diff, npm test, npm run build.</span>
              ) : (
                terminalLogs.map((log, i) => (
                  <div key={i} className="mb-2 border-b border-slate-800 pb-1">
                    <div className="text-sky-400">
                      $ {log.command} (exit {log.exit_code}, {log.duration_ms}ms)
                    </div>
                    {log.stdout && <pre className="whitespace-pre-wrap text-slate-200">{log.stdout}</pre>}
                    {log.stderr && <pre className="whitespace-pre-wrap text-rose-300">{log.stderr}</pre>}
                  </div>
                ))
              )}
            </div>
          </div>
        </section>

        {/* Right: AI Software Development Agent */}
        <aside className="flex flex-col border-l border-buddy-border bg-buddy-surface/70 p-3 lg:col-span-4">
          <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-white">
            <Sparkles className="h-4 w-4 text-sky-400" />
            Buddy AI Coding Agent
          </div>
          <div className="flex-1 space-y-2.5 overflow-y-auto pr-1 text-xs">
            {agentMessages.length === 0 && (
              <div className="rounded-xl border border-buddy-border bg-buddy-bg/70 p-3 text-slate-400">
                Ask Buddy AI to modify an existing file (e.g., &ldquo;Update the homepage heading&rdquo;)
                or run project tests (&ldquo;Run pytest&rdquo;).
              </div>
            )}
            {agentMessages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-xl p-2.5 ${
                  m.role === "user"
                    ? "ml-6 bg-sky-600 text-white"
                    : "mr-4 border border-buddy-border bg-buddy-card text-slate-200"
                }`}
              >
                <div className="whitespace-pre-wrap">{m.content}</div>
                {m.modified_files?.length > 0 && (
                  <div className="mt-1.5 text-[10px] text-emerald-300">
                    Modified: {m.modified_files.join(", ")}
                  </div>
                )}
              </div>
            ))}
          </div>

          <form onSubmit={handleAgentSubmit} className="mt-3 flex gap-2">
            <input
              type="text"
              value={agentPrompt}
              onChange={(e) => setAgentPrompt(e.target.value)}
              placeholder="Ask Buddy AI to edit code or run tests..."
              className="flex-1 rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={agentBusy || !agentPrompt.trim()}
              className="rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-40"
            >
              {agentBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
            </button>
          </form>
        </aside>
      </div>
    </div>
  );
}
