"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Code2,
  Download,
  FolderTree,
  Layers,
  Loader2,
  Search,
  Sparkles,
  Wand2,
} from "lucide-react";
import {
  ANIMATION_LIBRARIES,
  API_ARCHITECTURES,
  AUTH_OPTIONS,
  BACKEND_FRAMEWORKS,
  BACKEND_LANGUAGES,
  COMPONENT_LIBRARIES,
  DATABASE_ENGINES,
  FRONTEND_FRAMEWORKS,
  FRONTEND_LANGUAGES,
  MANAGED_DB_SERVICES,
  OTHER_LANGUAGES,
  PREDEFINED_STACKS,
  PROJECT_TYPES,
  SELECTION_MODES,
  STYLING_FRAMEWORKS,
  TESTING_FRAMEWORKS,
  getCompatibleOrms,
  getCompatiblePackageManagers,
  getCompatibleStateOptions,
  recommendStackForProjectType,
  validateAndReconcileStack,
} from "@/services/techWizardEngine";
import { projectsApi } from "@/services/api";

const DRAFT_KEY = "buddy_ai_tech_wizard_draft";

const WIZARD_STEPS = [
  "Project Type",
  "Selection Mode",
  "Languages & Frameworks",
  "UI & Styling",
  "Database & ORM",
  "Auth, API & State",
  "Testing, Tools & Hosting",
  "Final Summary",
];

export default function TechWizard({ onProjectCreated }) {
  const [step, setStep] = useState(0);
  const [projectName, setProjectName] = useState("My Buddy App");
  const [projectType, setProjectType] = useState("saas");
  const [description, setDescription] = useState("");
  const [blueprint, setBlueprint] = useState(null);
  const [selectionMode, setSelectionMode] = useState("recommended");
  const [searchTerm, setSearchTerm] = useState("");
  const [stack, setStack] = useState(() => ({
    ...recommendStackForProjectType("saas"),
    devEnvironment: "Visual Studio Code",
    versionControl: "Git + GitHub",
  }));
  const [warnings, setWarnings] = useState([]);
  const [optimizations, setOptimizations] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [createdProject, setCreatedProject] = useState(null);
  const [previewFile, setPreviewFile] = useState("README.md");
  const [error, setError] = useState("");

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const saved = window.localStorage.getItem(DRAFT_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.projectName) setProjectName(parsed.projectName);
        if (parsed.projectType) setProjectType(parsed.projectType);
        if (parsed.selectionMode) setSelectionMode(parsed.selectionMode);
        if (parsed.stack) setStack(parsed.stack);
      }
    } catch {}
  }, []);

  const saveDraft = () => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      DRAFT_KEY,
      JSON.stringify({ projectName, projectType, selectionMode, stack })
    );
  };

  const updateStack = (patch) => {
    const merged = { ...stack, ...patch };
    const { stack: reconciled, warnings: w } = validateAndReconcileStack(merged);
    setStack(reconciled);
    setWarnings(w);
    setOptimizations(null);
  };

  const compatOrms = useMemo(
    () => getCompatibleOrms(stack.backendFramework, stack.databaseEngine),
    [stack.backendFramework, stack.databaseEngine]
  );
  const compatStates = useMemo(
    () => getCompatibleStateOptions(stack.frontendFramework),
    [stack.frontendFramework]
  );
  const compatPackageManagers = useMemo(
    () => getCompatiblePackageManagers(stack.frontendFramework, stack.backendLanguage),
    [stack.frontendFramework, stack.backendLanguage]
  );

  const handleOptimize = async () => {
    setError("");
    try {
      const res = await projectsApi.optimize({ project_type: projectType, stack });
      setOptimizations(res);
    } catch (err) {
      setError(err.message || "Could not optimize stack.");
    }
  };

  useEffect(() => {
    if (step !== 7) return;
    projectsApi
      .analyze({ project_type: projectType, description, stack })
      .then((res) => setBlueprint(res))
      .catch(() => {});
  }, [step, projectType, description, stack]);

  const handleCreateProject = async () => {
    setGenerating(true);
    setError("");
    try {
      const res = await projectsApi.generate({
        name: projectName.trim() || "My Buddy App",
        project_type: projectType,
        description: description.trim(),
        stack,
      });
      setCreatedProject(res);
      setPreviewFile(Object.keys(res.files || {})[0] || "README.md");
      if (onProjectCreated) onProjectCreated(res);
    } catch (err) {
      setError(err.message || "Project generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const q = searchTerm.trim().toLowerCase();

  if (createdProject) {
    const fileKeys = Object.keys(createdProject.files || {});
    return (
      <div className="space-y-6 rounded-2xl border border-buddy-border bg-buddy-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-buddy-border pb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
              <Check className="h-4 w-4" />
              Project Generated Successfully
            </div>
            <h2 className="mt-1 text-xl font-bold text-white">{createdProject.name}</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href={`/builder/${createdProject.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
            >
              <Code2 className="h-4 w-4" />
              Open IDE Workspace
            </Link>
            <button
              type="button"
              onClick={() =>
                projectsApi.downloadZip(
                  createdProject.id,
                  `${createdProject.name.toLowerCase().replace(/\s+/g, "-")}.zip`
                )
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400"
            >
              <Download className="h-4 w-4" />
              Download ZIP
            </button>
            <button
              type="button"
              onClick={() => setCreatedProject(null)}
              className="rounded-xl border border-buddy-border px-4 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Back to Wizard
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-buddy-border bg-buddy-bg p-3">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <FolderTree className="h-3.5 w-3.5 text-sky-400" />
              Generated Files
            </div>
            <div className="space-y-1">
              {fileKeys.map((fk) => (
                <button
                  key={fk}
                  type="button"
                  onClick={() => setPreviewFile(fk)}
                  className={`block w-full truncate rounded-lg px-2.5 py-1.5 text-left text-xs ${
                    previewFile === fk
                      ? "bg-sky-500/20 text-sky-300"
                      : "text-slate-400 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  {fk}
                </button>
              ))}
            </div>
          </div>
          <div className="rounded-xl border border-buddy-border bg-buddy-bg p-4 md:col-span-2">
            <div className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-slate-300">
              <Code2 className="h-3.5 w-3.5 text-indigo-400" />
              {previewFile}
            </div>
            <pre className="max-h-96 overflow-auto text-xs text-slate-200">
              {createdProject.files?.[previewFile] || ""}
            </pre>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 rounded-2xl border border-buddy-border bg-buddy-card p-6">
      {/* Progress Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-buddy-border pb-4">
        <div>
          <h2 className="text-lg font-bold text-white">
            Step {step + 1} of {WIZARD_STEPS.length}: {WIZARD_STEPS[step]}
          </h2>
          <p className="text-xs text-slate-400">
            Configure a compatible full-stack architecture from scratch to deployment.
          </p>
        </div>
        <button
          type="button"
          onClick={saveDraft}
          className="rounded-xl border border-buddy-border px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
        >
          Save Draft
        </button>
      </div>

      {warnings.length > 0 && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
          <div className="flex items-center gap-1.5 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            Compatibility Adjustment
          </div>
          <ul className="mt-1 list-disc pl-5">
            {warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Search Bar for steps with lists */}
      {step >= 2 && step <= 6 && (
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Filter technologies in this step..."
            className="w-full rounded-xl border border-buddy-border bg-buddy-bg py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>
      )}

      {/* Step 0: Project Type */}
      {step === 0 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">Project Name</label>
              <input
                type="text"
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
                className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Describe What You Want to Build (Optional)
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Dynamic website where patients can book dietitian consultations"
                className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {PROJECT_TYPES.map((pt) => (
              <button
                key={pt.id}
                type="button"
                onClick={() => {
                  setProjectType(pt.id);
                  if (selectionMode === "recommended") {
                    setStack((prev) => ({ ...prev, ...recommendStackForProjectType(pt.id) }));
                  }
                }}
                className={`rounded-xl border p-3.5 text-left transition ${
                  projectType === pt.id
                    ? "border-sky-400 bg-sky-500/15"
                    : "border-buddy-border bg-buddy-bg hover:border-slate-500"
                }`}
              >
                <div className="text-sm font-semibold text-white">{pt.name}</div>
                <div className="mt-1 text-xs text-slate-400">{pt.desc}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Step 1: Selection Mode & Predefined Stacks */}
      {step === 1 && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {SELECTION_MODES.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setSelectionMode(m.id);
                  if (m.id === "recommended") {
                    updateStack(recommendStackForProjectType(projectType));
                  }
                }}
                className={`rounded-xl border p-4 text-left transition ${
                  selectionMode === m.id
                    ? "border-sky-400 bg-sky-500/15"
                    : "border-buddy-border bg-buddy-bg hover:border-slate-500"
                }`}
              >
                <span className="rounded-full bg-sky-500/20 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                  {m.badge}
                </span>
                <div className="mt-2 text-sm font-semibold text-white">{m.name}</div>
                <div className="mt-1 text-xs text-slate-400">{m.desc}</div>
              </button>
            ))}
          </div>

          {selectionMode === "predefined" && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-300">One-Click Predefined Stacks</div>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                {PREDEFINED_STACKS.map((ps) => (
                  <button
                    key={ps.id}
                    type="button"
                    onClick={() => updateStack(ps.stack)}
                    className="rounded-xl border border-buddy-border bg-buddy-bg p-3.5 text-left hover:border-sky-400"
                  >
                    <div className="text-xs font-bold text-white">{ps.name}</div>
                    <div className="mt-1 text-[11px] text-slate-400">{ps.summary}</div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Step 2: Languages & Frameworks */}
      {step === 2 && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-300">Frontend Language</label>
            <select
              value={stack.frontendLanguage}
              onChange={(e) => updateStack({ frontendLanguage: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {FRONTEND_LANGUAGES.filter((l) => !q || l.name.toLowerCase().includes(q)).map((l) => (
                <option key={l.id} value={l.id}>{l.name} — {l.desc}</option>
              ))}
            </select>

            <label className="block text-xs font-semibold text-slate-300">Frontend Framework</label>
            <select
              value={stack.frontendFramework}
              onChange={(e) => updateStack({ frontendFramework: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {FRONTEND_FRAMEWORKS.filter((f) => !q || f.name.toLowerCase().includes(q)).map((f) => (
                <option key={f.id} value={f.id}>{f.name} — {f.desc}</option>
              ))}
            </select>

            <label className="block text-xs font-semibold text-slate-300">Other Target Languages (Mobile/Desktop)</label>
            <select
              value={stack.otherLanguage || "None"}
              onChange={(e) => updateStack({ otherLanguage: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              <option value="None">None</option>
              {OTHER_LANGUAGES.map((l) => (
                <option key={l.id} value={l.id}>{l.name} — {l.desc}</option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-semibold text-slate-300">Backend Language</label>
            <select
              value={stack.backendLanguage}
              onChange={(e) => updateStack({ backendLanguage: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {BACKEND_LANGUAGES.filter((l) => !q || l.name.toLowerCase().includes(q)).map((l) => (
                <option key={l.id} value={l.id}>{l.name} — {l.desc}</option>
              ))}
            </select>

            <label className="block text-xs font-semibold text-slate-300">Backend Framework</label>
            <select
              value={stack.backendFramework}
              onChange={(e) => updateStack({ backendFramework: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {BACKEND_FRAMEWORKS.filter((b) => !q || b.name.toLowerCase().includes(q)).map((b) => (
                <option key={b.id} value={b.id}>{b.name} — {b.desc}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Step 3: Styling, Components & Animations */}
      {step === 3 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">Styling &amp; UI</label>
            <select
              value={stack.stylingFramework}
              onChange={(e) => updateStack({ stylingFramework: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {STYLING_FRAMEWORKS.filter((s) => !q || s.name.toLowerCase().includes(q)).map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">Component Library</label>
            <select
              value={stack.componentLibrary}
              onChange={(e) => updateStack({ componentLibrary: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {COMPONENT_LIBRARIES.filter(
                (c) =>
                  c.frameworks.includes("Any") ||
                  c.frameworks.includes(stack.frontendFramework)
              ).map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">Animation Library</label>
            <select
              value={stack.animationLibrary}
              onChange={(e) => updateStack({ animationLibrary: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {ANIMATION_LIBRARIES.map((a) => (
                <option key={a.id} value={a.id}>{a.name}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Step 4: Database & ORM */}
      {step === 4 && (
        <div className="space-y-4">
          <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-3 text-xs text-slate-300">
            <strong className="text-sky-300">Database Engine vs. Managed Hosting:</strong> The{" "}
            <em>database engine</em> (e.g., PostgreSQL, MongoDB) defines your data model and query
            language, whereas a <em>managed database service</em> (e.g., Neon, Supabase, MongoDB
            Atlas) hosts and scales that engine in the cloud.
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">Database Engine</label>
              <select
                value={stack.databaseEngine}
                onChange={(e) => updateStack({ databaseEngine: e.target.value })}
                className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
              >
                {DATABASE_ENGINES.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.kind.toUpperCase()})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">Managed Hosting Service</label>
              <select
                value={stack.managedDbService}
                onChange={(e) => updateStack({ managedDbService: e.target.value })}
                className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
              >
                {MANAGED_DB_SERVICES.map((m) => (
                  <option key={m.id} value={m.id}>{m.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">ORM / Database Tool</label>
              <select
                value={stack.orm}
                onChange={(e) => updateStack({ orm: e.target.value })}
                className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
              >
                {compatOrms.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Step 5: Auth, API & State Management */}
      {step === 5 && (
        <div className="space-y-4">
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-300">
              Authentication (select compatible options)
            </label>
            <div className="flex flex-wrap gap-2">
              {AUTH_OPTIONS.map((opt) => {
                const selected = (stack.authMethods || []).includes(opt);
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => {
                      const curr = stack.authMethods || [];
                      const next = selected ? curr.filter((x) => x !== opt) : [...curr, opt];
                      updateStack({ authMethods: next.length ? next : ["No authentication"] });
                    }}
                    className={`rounded-lg border px-2.5 py-1 text-xs ${
                      selected
                        ? "border-sky-400 bg-sky-500/20 text-sky-200"
                        : "border-buddy-border bg-buddy-bg text-slate-400"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">API Architecture</label>
              <select
                value={stack.apiArchitecture}
                onChange={(e) => updateStack({ apiArchitecture: e.target.value })}
                className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
              >
                {API_ARCHITECTURES.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">State Management</label>
              <select
                value={stack.stateManagement}
                onChange={(e) => updateStack({ stateManagement: e.target.value })}
                className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
              >
                {compatStates.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}

      {/* Step 6: Testing, Package Manager & Hosting */}
      {step === 6 && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">Frontend Testing</label>
            <select
              value={stack.frontendTesting}
              onChange={(e) => updateStack({ frontendTesting: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {TESTING_FRAMEWORKS.frontend.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">Backend Testing</label>
            <select
              value={stack.backendTesting}
              onChange={(e) => updateStack({ backendTesting: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {(TESTING_FRAMEWORKS.backend[stack.backendLanguage] || ["None"]).map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">Package Manager</label>
            <select
              value={stack.packageManager}
              onChange={(e) => updateStack({ packageManager: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {compatPackageManagers.map((pm) => (
                <option key={pm} value={pm}>{pm}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">Frontend Hosting</label>
            <select
              value={stack.frontendHosting}
              onChange={(e) => updateStack({ frontendHosting: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {["Vercel", "Netlify", "Cloudflare Pages", "GitHub Pages", "None"].map((h) => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">Backend Hosting</label>
            <select
              value={stack.backendHosting}
              onChange={(e) => updateStack({ backendHosting: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {["Render", "Railway", "Fly.io", "Cloud Run", "AWS", "Azure", "Google Cloud", "None"].map((h) => (
                <option key={h} value={h}>{h}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-300">Version Control &amp; IDE</label>
            <select
              value={stack.versionControl || "Git + GitHub"}
              onChange={(e) => updateStack({ versionControl: e.target.value })}
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
            >
              {["Git + GitHub", "Git + GitLab", "Git + Bitbucket", "Git only", "No version control"].map((v) => (
                <option key={v} value={v}>{v}</option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Step 7: Final Technology Summary */}
      {step === 7 && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-buddy-border bg-buddy-bg p-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
            <div><span className="text-slate-400">Project:</span> <strong className="text-white">{projectName} ({projectType})</strong></div>
            <div><span className="text-slate-400">Frontend:</span> <strong className="text-white">{stack.frontendFramework} ({stack.frontendLanguage})</strong></div>
            <div><span className="text-slate-400">Backend:</span> <strong className="text-white">{stack.backendFramework} ({stack.backendLanguage})</strong></div>
            <div><span className="text-slate-400">Styling / UI:</span> <strong className="text-white">{stack.stylingFramework} / {stack.componentLibrary}</strong></div>
            <div><span className="text-slate-400">Database:</span> <strong className="text-white">{stack.databaseEngine} ({stack.managedDbService})</strong></div>
            <div><span className="text-slate-400">ORM:</span> <strong className="text-white">{stack.orm}</strong></div>
            <div><span className="text-slate-400">Auth:</span> <strong className="text-white">{(stack.authMethods || []).join(", ")}</strong></div>
            <div><span className="text-slate-400">API / State:</span> <strong className="text-white">{stack.apiArchitecture} / {stack.stateManagement}</strong></div>
            <div><span className="text-slate-400">Testing:</span> <strong className="text-white">FE {stack.frontendTesting} | BE {stack.backendTesting}</strong></div>
            <div><span className="text-slate-400">Package Manager:</span> <strong className="text-white">{stack.packageManager}</strong></div>
            <div><span className="text-slate-400">Hosting:</span> <strong className="text-white">{stack.frontendHosting} / {stack.backendHosting}</strong></div>
          </div>

          {blueprint && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 text-xs space-y-2">
              <div className="font-semibold text-emerald-300">
                Detected Architecture: {blueprint.archetype.replaceAll("_", " ").toUpperCase()}
              </div>
              <p className="text-slate-300">{blueprint.summary}</p>
              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3 text-[11px] text-slate-300">
                <div><strong>Roles:</strong> {(blueprint.roles || []).join(", ")}</div>
                <div><strong>DB Tables:</strong> {(blueprint.database_tables || []).length || "None"}</div>
                <div><strong>API Modules:</strong> {(blueprint.api_modules || []).length || "None"}</div>
              </div>
            </div>
          )}

          {optimizations && (
            <div className="rounded-xl border border-sky-500/40 bg-sky-500/10 p-3 text-xs text-sky-200">
              <div className="font-semibold">Buddy AI Stack Optimization Suggestions:</div>
              <ul className="mt-1 list-disc pl-5">
                {optimizations.suggestions.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => updateStack(optimizations.optimized_stack)}
                className="mt-2 rounded-lg bg-sky-500 px-3 py-1 font-semibold text-white hover:bg-sky-400"
              >
                Apply Suggestions
              </button>
            </div>
          )}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={generating}
              onClick={handleCreateProject}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-xs font-semibold text-white hover:bg-sky-400 disabled:opacity-50"
            >
              {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Layers className="h-4 w-4" />}
              Create Project
            </button>
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-xl border border-buddy-border px-4 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              Modify Selections
            </button>
            <button
              type="button"
              onClick={handleOptimize}
              className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-500/40 bg-indigo-500/15 px-4 py-2.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/25"
            >
              <Wand2 className="h-4 w-4" />
              Ask Buddy AI to Optimize My Stack
            </button>
          </div>
        </div>
      )}

      {/* Navigation */}
      <div className="flex items-center justify-between border-t border-buddy-border pt-4">
        <button
          type="button"
          disabled={step === 0}
          onClick={() => setStep((s) => Math.max(0, s - 1))}
          className="inline-flex items-center gap-1.5 rounded-xl border border-buddy-border px-4 py-2 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-40"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Previous
        </button>
        {step < WIZARD_STEPS.length - 1 && (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400"
          >
            Next
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    </div>
  );
}
