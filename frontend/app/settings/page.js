"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  ArrowLeft,
  Brain,
  CheckCircle2,
  Image as ImageIcon,
  KeyRound,
  MapPin,
  MessageSquare,
  Shield,
  Sliders,
  Trash2,
  Volume2,
} from "lucide-react";
import ProviderManager from "@/components/providers/ProviderManager";
import VoiceCloningManager from "@/components/settings/VoiceCloningManager";
import BuddyLogo from "@/components/ui/BuddyLogo";
import { useAuth } from "@/hooks/useAuth";
import { useVoice } from "@/hooks/useVoice";
import { authApi, filesApi, imagesApi, memoryApi, settingsApi, usageApi } from "@/services/api";

const TABS = [
  { id: "general", label: "General", icon: Sliders },
  { id: "providers", label: "AI Providers", icon: KeyRound },
  { id: "image", label: "Image Generation", icon: ImageIcon },
  { id: "location", label: "Location & Maps", icon: MapPin },
  { id: "chat", label: "Chat", icon: MessageSquare },
  { id: "voice", label: "Voice", icon: Volume2 },
  { id: "privacy", label: "Privacy & Memory", icon: Shield },
  { id: "usage", label: "Usage", icon: Activity },
];

export default function SettingsPage() {
  const router = useRouter();
  const { user, settings, setSettings, loading, logout, updateLocalTheme } = useAuth();
  const { voices } = useVoice();

  const [activeTab, setActiveTab] = useState("general");
  const [form, setForm] = useState({
    display_name: "",
    theme: "dark",
    language: "en",
    stream_responses: true,
    system_prompt: "",
    voice_enabled: false,
    voice_name: "",
    voice_speed: 1.0,
    continuous_conversation: true,
    short_silence_ms: 1400,
    response_delay_ms: 2200,
    inactivity_reminder_sec: 150,
    image_provider: "openai",
    image_model: "gpt-image-1",
    image_size: "1024x1024",
    location_enabled: false,
    default_location: "",
    search_radius_km: 5,
    distance_unit: "km",
    memory_enabled: true,
  });
  const [savedMsg, setSavedMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Password change
  const [pwForm, setPwForm] = useState({ current_password: "", new_password: "" });

  // Memories, files, usage, image providers
  const [memories, setMemories] = useState([]);
  const [newMemory, setNewMemory] = useState({ category: "preference", content: "" });
  const [files, setFiles] = useState([]);
  const [usage, setUsage] = useState(null);
  const [imageProviders, setImageProviders] = useState([]);
  const [imgCredential, setImgCredential] = useState("");
  const [imgConnecting, setImgConnecting] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (settings) {
      setForm({
        display_name: settings.display_name || "",
        theme: settings.theme || "dark",
        language: settings.language || "en",
        stream_responses: settings.stream_responses ?? true,
        system_prompt: settings.system_prompt || "",
        voice_enabled: settings.voice_enabled ?? false,
        voice_name: settings.voice_name || "",
        voice_speed: settings.voice_speed ?? 1.0,
        continuous_conversation: settings.continuous_conversation ?? true,
        short_silence_ms: settings.short_silence_ms ?? 1400,
        response_delay_ms: settings.response_delay_ms ?? 2200,
        inactivity_reminder_sec: settings.inactivity_reminder_sec ?? 150,
        image_provider: settings.image_provider || "openai",
        image_model: settings.image_model || "gpt-image-1",
        image_size: settings.image_size || "1024x1024",
        location_enabled: settings.location_enabled ?? false,
        default_location: settings.default_location || "",
        search_radius_km: settings.search_radius_km ?? 5,
        distance_unit: settings.distance_unit || "km",
        memory_enabled: settings.memory_enabled ?? true,
      });
    }
  }, [settings]);

  const loadExtraData = useCallback(async () => {
    if (!user) return;
    try {
      const [memList, fileList, usageData, imgProvData] = await Promise.all([
        memoryApi.list(),
        filesApi.list(),
        usageApi.summary(),
        imagesApi.providers(),
      ]);
      setMemories(memList);
      setFiles(fileList);
      setUsage(usageData);
      setImageProviders(imgProvData?.providers || []);
    } catch {}
  }, [user]);

  useEffect(() => {
    loadExtraData();
  }, [loadExtraData]);

  const saveSettings = async (e) => {
    e?.preventDefault();
    setSavedMsg("");
    setErrorMsg("");
    try {
      const updated = await settingsApi.update(form);
      setSettings(updated);
      updateLocalTheme(updated.theme);
      setSavedMsg("Settings saved.");
      setTimeout(() => setSavedMsg(""), 2500);
    } catch (err) {
      setErrorMsg(err.message || "Could not save settings.");
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSavedMsg("");
    setErrorMsg("");
    try {
      await authApi.changePassword(pwForm);
      setPwForm({ current_password: "", new_password: "" });
      setSavedMsg("Password updated successfully.");
    } catch (err) {
      setErrorMsg(err.message || "Password update failed.");
    }
  };

  const handleAddMemory = async (e) => {
    e.preventDefault();
    if (!newMemory.content.trim()) return;
    try {
      const created = await memoryApi.create(newMemory);
      setMemories((prev) => [created, ...prev]);
      setNewMemory({ category: "preference", content: "" });
    } catch {}
  };

  const handleDeleteMemory = async (id) => {
    try {
      await memoryApi.remove(id);
      setMemories((prev) => prev.filter((m) => m.id !== id));
    } catch {}
  };

  const handleDeleteFile = async (id) => {
    try {
      await filesApi.remove(id);
      setFiles((prev) => prev.filter((f) => f.id !== id));
    } catch {}
  };

  const handleDeleteAccount = async () => {
    if (!window.confirm("Permanently delete your Buddy AI account and all data?")) return;
    try {
      await authApi.deleteAccount();
      await logout();
    } catch (err) {
      setErrorMsg(err.message || "Account deletion failed.");
    }
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-slate-400">
        Loading settings...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-buddy-bg text-slate-100">
      <header className="border-b border-buddy-border bg-buddy-surface/80 px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <BuddyLogo />
          <Link
            href={user.has_connected_provider ? "/chat" : "/onboarding/provider"}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {user.has_connected_provider ? "Back to Chat" : "Connect Provider"}
          </Link>
        </div>
      </header>

      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-6 py-8 md:grid-cols-4">
        {/* Sidebar Tabs */}
        <nav className="space-y-1">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition ${
                  active
                    ? "bg-sky-500/15 text-sky-300"
                    : "text-slate-400 hover:bg-slate-800/70 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Main Content */}
        <div className="md:col-span-3 space-y-6">
          {savedMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              {savedMsg}
            </div>
          )}
          {errorMsg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          {activeTab === "general" && (
            <div className="space-y-6">
              <form
                onSubmit={saveSettings}
                className="space-y-4 rounded-2xl border border-buddy-border bg-buddy-card p-6"
              >
                <h2 className="text-lg font-semibold text-white">General Profile & Appearance</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs text-slate-400">Display Name</label>
                    <input
                      type="text"
                      value={form.display_name}
                      onChange={(e) => setForm({ ...form, display_name: e.target.value })}
                      className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-slate-400">Email</label>
                    <input
                      type="email"
                      disabled
                      value={user.email}
                      className="w-full rounded-xl border border-buddy-border bg-buddy-bg/50 px-3.5 py-2 text-sm text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-slate-400">Theme</label>
                    <select
                      value={form.theme}
                      onChange={(e) => setForm({ ...form, theme: e.target.value })}
                      className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                    >
                      <option value="dark">Dark (Default)</option>
                      <option value="light">Light</option>
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs text-slate-400">Language</label>
                    <select
                      value={form.language}
                      onChange={(e) => setForm({ ...form, language: e.target.value })}
                      className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                    >
                      <option value="en">English</option>
                      <option value="es">Spanish</option>
                      <option value="fr">French</option>
                      <option value="de">German</option>
                    </select>
                  </div>
                </div>
                <button
                  type="submit"
                  className="rounded-xl bg-sky-500 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-400"
                >
                  Save General Settings
                </button>
              </form>

              <form
                onSubmit={handlePasswordChange}
                className="space-y-4 rounded-2xl border border-buddy-border bg-buddy-card p-6"
              >
                <h3 className="text-base font-semibold text-white">Change Password</h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <input
                    type="password"
                    required
                    placeholder="Current password"
                    value={pwForm.current_password}
                    onChange={(e) => setPwForm({ ...pwForm, current_password: e.target.value })}
                    className="rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    minLength={8}
                    placeholder="New password (min 8 chars)"
                    value={pwForm.new_password}
                    onChange={(e) => setPwForm({ ...pwForm, new_password: e.target.value })}
                    className="rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-xl border border-buddy-border bg-slate-800 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-700"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}

          {activeTab === "providers" && <ProviderManager />}

          {activeTab === "image" && (() => {
            const selectedMeta =
              imageProviders.find((p) => p.slug === form.image_provider) || imageProviders[0];
            const modelChoices = selectedMeta?.models || [form.image_model];
            const sizeChoices = selectedMeta?.sizes || [form.image_size];

            const handleImageProviderSelect = (nextSlug) => {
              const meta = imageProviders.find((p) => p.slug === nextSlug);
              setForm((prev) => ({
                ...prev,
                image_provider: nextSlug,
                image_model: meta?.default_model || meta?.models?.[0] || prev.image_model,
                image_size: meta?.sizes?.[0] || prev.image_size,
              }));
              setImgCredential(nextSlug === "local_sd" ? "http://127.0.0.1:7860" : "");
            };

            const handleConnectImageProvider = async (e) => {
              e.preventDefault();
              if (!imgCredential.trim()) return;
              setImgConnecting(true);
              setSavedMsg("");
              setErrorMsg("");
              try {
                const res = await imagesApi.connectProvider({
                  provider: form.image_provider,
                  api_key: imgCredential.trim(),
                  model: form.image_model,
                  set_as_default: true,
                });
                setImgCredential("");
                setSavedMsg(res.message || "Image provider connected.");
                const [provData, updatedSettings] = await Promise.all([
                  imagesApi.providers(),
                  settingsApi.get(),
                ]);
                setImageProviders(provData?.providers || []);
                setSettings(updatedSettings);
              } catch (err) {
                setErrorMsg(err.message || "Could not connect image provider.");
              } finally {
                setImgConnecting(false);
              }
            };

            const handleDisconnectImageProvider = async (slug) => {
              setSavedMsg("");
              setErrorMsg("");
              try {
                await imagesApi.disconnectProvider(slug);
                const provData = await imagesApi.providers();
                setImageProviders(provData?.providers || []);
                setSavedMsg(`${slug.toUpperCase()} disconnected.`);
              } catch (err) {
                setErrorMsg(err.message || "Failed to disconnect provider.");
              }
            };

            return (
              <div className="space-y-6">
                <form
                  onSubmit={saveSettings}
                  className="space-y-4 rounded-2xl border border-buddy-border bg-buddy-card p-6"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-lg font-semibold text-white">Image Generation Settings</h2>
                      <p className="text-xs text-slate-400">
                        Separate from text chat models (such as Groq). Configure your dedicated image provider here.
                      </p>
                    </div>
                    {selectedMeta && (
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-medium ${
                          selectedMeta.connected
                            ? "bg-emerald-500/15 text-emerald-300"
                            : "bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {selectedMeta.connected
                          ? `Connected (${selectedMeta.masked_key || "Active"})`
                          : selectedMeta.slug === "local_sd"
                          ? "Local Default (http://127.0.0.1:7860)"
                          : "Not Connected"}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block text-xs text-slate-400">Image Provider</label>
                      <select
                        value={form.image_provider}
                        onChange={(e) => handleImageProviderSelect(e.target.value)}
                        className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-sm text-white"
                      >
                        {imageProviders.length > 0 ? (
                          imageProviders.map((p) => (
                            <option key={p.slug} value={p.slug}>
                              {p.display_name} {p.connected ? "✓" : ""}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="openai">OpenAI Images</option>
                            <option value="huggingface">Hugging Face Inference</option>
                            <option value="stability">Stability AI</option>
                            <option value="local_sd">Local Stable Diffusion</option>
                          </>
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-slate-400">Model</label>
                      <select
                        value={form.image_model}
                        onChange={(e) => setForm({ ...form, image_model: e.target.value })}
                        className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-sm text-white"
                      >
                        {modelChoices.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block text-xs text-slate-400">Default Size</label>
                      <select
                        value={form.image_size}
                        onChange={(e) => setForm({ ...form, image_size: e.target.value })}
                        className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-sm text-white"
                      >
                        {sizeChoices.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <button
                    type="submit"
                    className="rounded-xl bg-sky-500 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-400"
                  >
                    Save Image Preferences
                  </button>
                </form>

                <form
                  onSubmit={handleConnectImageProvider}
                  className="space-y-4 rounded-2xl border border-buddy-border bg-buddy-card p-6"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-white">
                        {selectedMeta?.connected ? "Update" : "Connect"} {selectedMeta?.display_name || form.image_provider}
                      </h3>
                      <p className="text-xs text-slate-400">
                        {selectedMeta?.requires_api_key === false
                          ? "Enter your local Automatic1111 WebUI server URL."
                          : "Credentials are encrypted with AES-256-GCM and isolated to your account."}
                      </p>
                    </div>
                    {selectedMeta?.connected && (
                      <button
                        type="button"
                        onClick={() => handleDisconnectImageProvider(form.image_provider)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Disconnect
                      </button>
                    )}
                  </div>
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <input
                      type={selectedMeta?.requires_api_key === false ? "url" : "password"}
                      required
                      value={imgCredential}
                      onChange={(e) => setImgCredential(e.target.value)}
                      placeholder={selectedMeta?.credential_placeholder || "Paste API key or URL..."}
                      className="flex-1 rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={imgConnecting || !imgCredential.trim()}
                      className="rounded-xl bg-indigo-500 px-5 py-2 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-50"
                    >
                      {imgConnecting ? "Validating..." : "Validate & Connect"}
                    </button>
                  </div>
                </form>
              </div>
            );
          })()}

          {activeTab === "location" && (
            <form
              onSubmit={saveSettings}
              className="space-y-4 rounded-2xl border border-buddy-border bg-buddy-card p-6"
            >
              <h2 className="text-lg font-semibold text-white">Location &amp; Recommendations</h2>
              <label className="flex items-center gap-3 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={form.location_enabled}
                  onChange={(e) => setForm({ ...form, location_enabled: e.target.checked })}
                  className="h-4 w-4 accent-sky-500"
                />
                Allow browser location permission when asking for &ldquo;near me&rdquo; results
              </label>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs text-slate-400">Default City / Area</label>
                  <input
                    type="text"
                    value={form.default_location}
                    onChange={(e) => setForm({ ...form, default_location: e.target.value })}
                    placeholder="e.g., Bangalore"
                    className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-slate-400">
                    Search Radius ({form.search_radius_km} {form.distance_unit})
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="30"
                    value={form.search_radius_km}
                    onChange={(e) =>
                      setForm({ ...form, search_radius_km: parseInt(e.target.value, 10) })
                    }
                    className="w-full accent-sky-500"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-slate-400">Distance Unit</label>
                  <select
                    value={form.distance_unit}
                    onChange={(e) => setForm({ ...form, distance_unit: e.target.value })}
                    className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-sm text-white"
                  >
                    <option value="km">Kilometers (km)</option>
                    <option value="miles">Miles (mi)</option>
                  </select>
                </div>
              </div>
              <div className="rounded-xl border border-buddy-border bg-buddy-bg/80 p-3 text-xs text-slate-400">
                Location Privacy: Coordinates are only requested when you ask for nearby results
                and are never stored in your database profile.
              </div>
              <button
                type="submit"
                className="rounded-xl bg-sky-500 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-400"
              >
                Save Location Settings
              </button>
            </form>
          )}

          {activeTab === "chat" && (
            <form
              onSubmit={saveSettings}
              className="space-y-4 rounded-2xl border border-buddy-border bg-buddy-card p-6"
            >
              <h2 className="text-lg font-semibold text-white">Chat Preferences</h2>
              <label className="flex items-center gap-3 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={form.stream_responses}
                  onChange={(e) => setForm({ ...form, stream_responses: e.target.checked })}
                  className="h-4 w-4 accent-sky-500"
                />
                Stream responses in real time
              </label>
              <div>
                <label className="mb-1.5 block text-xs text-slate-400">
                  Custom Assistant Instructions (System Prompt)
                </label>
                <textarea
                  rows={4}
                  value={form.system_prompt}
                  onChange={(e) => setForm({ ...form, system_prompt: e.target.value })}
                  placeholder="Optional instructions for how Buddy AI should respond to you..."
                  className="w-full rounded-xl border border-buddy-border bg-buddy-bg p-3 text-sm text-white focus:border-sky-400 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-sky-500 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-400"
              >
                Save Chat Settings
              </button>
            </form>
          )}

          {activeTab === "voice" && (
            <div className="space-y-6">
            <form
              onSubmit={saveSettings}
              className="space-y-4 rounded-2xl border border-buddy-border bg-buddy-card p-6"
            >
              <h2 className="text-lg font-semibold text-white">Voice Assistant</h2>
              <label className="flex items-center gap-3 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={form.voice_enabled}
                  onChange={(e) => setForm({ ...form, voice_enabled: e.target.checked })}
                  className="h-4 w-4 accent-sky-500"
                />
                Automatically speak assistant responses aloud
              </label>
              <label className="flex items-center gap-3 text-sm text-slate-200">
                <input
                  type="checkbox"
                  checked={form.continuous_conversation}
                  onChange={(e) =>
                    setForm({ ...form, continuous_conversation: e.target.checked })
                  }
                  className="h-4 w-4 accent-sky-500"
                />
                Continuous Conversation Mode (stay listening after &ldquo;Hey Buddy&rdquo;)
              </label>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs text-slate-400">
                    Short Silence Threshold ({(form.short_silence_ms / 1000).toFixed(1)}s)
                  </label>
                  <input
                    type="range"
                    min="800"
                    max="3000"
                    step="200"
                    value={form.short_silence_ms}
                    onChange={(e) =>
                      setForm({ ...form, short_silence_ms: parseInt(e.target.value, 10) })
                    }
                    className="w-full accent-sky-500"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-slate-400">
                    Response Delay ({(form.response_delay_ms / 1000).toFixed(1)}s)
                  </label>
                  <input
                    type="range"
                    min="1200"
                    max="4500"
                    step="200"
                    value={form.response_delay_ms}
                    onChange={(e) =>
                      setForm({ ...form, response_delay_ms: parseInt(e.target.value, 10) })
                    }
                    className="w-full accent-sky-500"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-slate-400">
                    Inactivity Reminder ({form.inactivity_reminder_sec}s)
                  </label>
                  <input
                    type="range"
                    min="60"
                    max="300"
                    step="30"
                    value={form.inactivity_reminder_sec}
                    onChange={(e) =>
                      setForm({ ...form, inactivity_reminder_sec: parseInt(e.target.value, 10) })
                    }
                    className="w-full accent-sky-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs text-slate-400">Voice</label>
                  <select
                    value={form.voice_name}
                    onChange={(e) => setForm({ ...form, voice_name: e.target.value })}
                    className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-sm text-white focus:border-sky-400 focus:outline-none"
                  >
                    <option value="">System Default</option>
                    {voices.map((v) => (
                      <option key={v.name} value={v.name}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs text-slate-400">
                    Speech Speed ({form.voice_speed}x)
                  </label>
                  <input
                    type="range"
                    min="0.5"
                    max="2.0"
                    step="0.1"
                    value={form.voice_speed}
                    onChange={(e) =>
                      setForm({ ...form, voice_speed: parseFloat(e.target.value) })
                    }
                    className="w-full accent-sky-500"
                  />
                </div>
              </div>
              <div className="rounded-xl border border-buddy-border bg-buddy-bg/80 p-4 text-xs leading-relaxed text-slate-400">
                <strong className="text-slate-200">
                  Hands-Free Wake Word (&ldquo;Hey Buddy&rdquo;) Privacy &amp; Browser Limits:
                </strong>{" "}
                Hands-free voice mode is off by default in the chat workspace and requires explicit
                user activation and browser microphone permission. Standby wake-word listening does
                not stream audio to Groq, OpenAI, or Ollama, and background audio is never recorded
                or stored. Only the recognized command after &ldquo;Hey Buddy&rdquo; is sent to
                your selected AI provider. Browsers may pause microphone listening when the tab is
                inactive or minimized.
              </div>
              <button
                type="submit"
                className="rounded-xl bg-sky-500 px-5 py-2 text-xs font-semibold text-white hover:bg-sky-400"
              >
                Save Voice Settings
              </button>
            </form>
            <VoiceCloningManager />
            </div>
          )}

          {activeTab === "privacy" && (
            <div className="space-y-6">
              <div className="rounded-2xl border border-buddy-border bg-buddy-card p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Brain className="h-5 w-5 text-sky-400" />
                    <h2 className="text-lg font-semibold text-white">Personal Memory</h2>
                  </div>
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={form.memory_enabled}
                      onChange={async (e) => {
                        const checked = e.target.checked;
                        setForm({ ...form, memory_enabled: checked });
                        const updated = await settingsApi.update({ memory_enabled: checked });
                        setSettings(updated);
                      }}
                      className="h-4 w-4 accent-sky-500"
                    />
                    Enable memory in chat
                  </label>
                </div>

                <form onSubmit={handleAddMemory} className="flex flex-wrap gap-2">
                  <select
                    value={newMemory.category}
                    onChange={(e) => setNewMemory({ ...newMemory, category: e.target.value })}
                    className="rounded-xl border border-buddy-border bg-buddy-bg px-3 py-2 text-xs text-white"
                  >
                    <option value="preference">Preference</option>
                    <option value="project">Project</option>
                    <option value="profile">Profile</option>
                  </select>
                  <input
                    type="text"
                    value={newMemory.content}
                    onChange={(e) => setNewMemory({ ...newMemory, content: e.target.value })}
                    placeholder="Add a memory (e.g., I prefer Python and concise answers)"
                    className="flex-1 rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-xs text-white focus:border-sky-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-400"
                  >
                    Add
                  </button>
                </form>

                <div className="space-y-2">
                  {memories.length === 0 ? (
                    <p className="text-xs text-slate-500">No personal memories saved.</p>
                  ) : (
                    memories.map((m) => (
                      <div
                        key={m.id}
                        className="flex items-center justify-between rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-xs"
                      >
                        <div>
                          <span className="mr-2 rounded bg-sky-500/15 px-1.5 py-0.5 text-[10px] uppercase text-sky-300">
                            {m.category}
                          </span>
                          <span className="text-slate-200">{m.content}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteMemory(m.id)}
                          className="text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-buddy-border bg-buddy-card p-6 space-y-3">
                <h3 className="text-base font-semibold text-white">Uploaded Files</h3>
                {files.length === 0 ? (
                  <p className="text-xs text-slate-500">No files uploaded.</p>
                ) : (
                  files.map((f) => (
                    <div
                      key={f.id}
                      className="flex items-center justify-between rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-xs"
                    >
                      <span className="text-slate-200">
                        {f.original_filename} ({Math.ceil(f.size_bytes / 1024)} KB)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteFile(f.id)}
                        className="text-slate-400 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-2xl border border-rose-500/30 bg-rose-500/5 p-6">
                <h3 className="text-base font-semibold text-rose-300">Danger Zone</h3>
                <p className="mt-1 text-xs text-slate-400">
                  Permanently delete your account, encrypted API keys, conversations, and files.
                </p>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  className="mt-3 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  Delete Account
                </button>
              </div>
            </div>
          )}

          {activeTab === "usage" && (
            <div className="space-y-4 rounded-2xl border border-buddy-border bg-buddy-card p-6">
              <h2 className="text-lg font-semibold text-white">Usage History</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-buddy-border bg-buddy-bg p-4">
                  <div className="text-xs text-slate-400">Total Requests</div>
                  <div className="mt-1 text-2xl font-bold text-white">
                    {usage?.total_requests ?? 0}
                  </div>
                </div>
                <div className="rounded-xl border border-buddy-border bg-buddy-bg p-4">
                  <div className="text-xs text-slate-400">Total Tokens Recorded</div>
                  <div className="mt-1 text-2xl font-bold text-sky-400">
                    {usage?.total_tokens ?? 0}
                  </div>
                </div>
              </div>
              {usage?.recent_logs?.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="text-xs font-semibold text-slate-400">Recent Requests</div>
                  {usage.recent_logs.map((log) => (
                    <div
                      key={log.id}
                      className="flex items-center justify-between rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2 text-xs"
                    >
                      <span className="text-slate-200">
                        {log.provider.toUpperCase()} • {log.model}
                      </span>
                      <span className="text-slate-400">
                        {log.total_tokens} tokens ({log.status})
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
