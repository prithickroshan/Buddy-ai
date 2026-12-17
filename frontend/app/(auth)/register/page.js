"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Loader2 } from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
import { useAuth } from "@/hooks/useAuth";
import { authApi } from "@/services/api";

export default function RegisterPage() {
  const router = useRouter();
  const { loginWithToken } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await authApi.register({ full_name: fullName, email, password });
      await loginWithToken(res.access_token, res.user);
      router.push("/onboarding/provider");
    } catch (err) {
      setError(err.message || "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="grid min-h-screen grid-cols-1 bg-buddy-bg text-buddy-text lg:grid-cols-12">
      {/* Brand Panel */}
      <div className="hidden flex-col justify-between border-r border-buddy-border bg-buddy-surface p-10 lg:col-span-5 lg:flex">
        <Link href="/">
          <BuddyLogo showTagline />
        </Link>

        <div className="max-w-sm space-y-6">
          <h2 className="text-2xl font-bold tracking-tight text-buddy-text">
            Set up your private AI workspace in two minutes.
          </h2>
          <p className="text-sm leading-relaxed text-buddy-muted">
            Create your account, connect Groq, OpenAI, or local Ollama, and unlock streaming chat,
            voice mode, image generation, and app building.
          </p>
          <ul className="space-y-3 border-t border-buddy-border pt-6 text-xs text-buddy-muted">
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-emerald-400" />
              <span>Free BYOK workspace — pay only your provider</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-emerald-400" />
              <span>Full conversation, memory, and file ownership</span>
            </li>
            <li className="flex items-center gap-2.5">
              <Check className="h-4 w-4 text-emerald-400" />
              <span>Switch providers or models anytime</span>
            </li>
          </ul>
        </div>

        <div className="text-xs text-buddy-subtle">
          Buddy AI — Your AI. Your Voice. Your Buddy.
        </div>
      </div>

      {/* Form Panel */}
      <div className="flex items-center justify-center px-5 py-12 lg:col-span-7">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Link href="/" className="inline-block">
              <BuddyLogo showTagline />
            </Link>
          </div>

          <h1 className="text-2xl font-bold tracking-tight text-buddy-text">Create account</h1>
          <p className="mt-1.5 text-sm text-buddy-muted">
            Next step: connect your own AI provider API key.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="reg-name" className="mb-1.5 block text-xs font-medium text-buddy-text">
                Full name
              </label>
              <input
                id="reg-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Alex Rivera"
                className="w-full rounded-lg border border-buddy-border bg-buddy-surface px-3.5 py-2.5 text-sm text-buddy-text placeholder-buddy-subtle focus:border-buddy-accent focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-email" className="mb-1.5 block text-xs font-medium text-buddy-text">
                Email address
              </label>
              <input
                id="reg-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-buddy-border bg-buddy-surface px-3.5 py-2.5 text-sm text-buddy-text placeholder-buddy-subtle focus:border-buddy-accent focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="reg-password" className="mb-1.5 block text-xs font-medium text-buddy-text">
                Password <span className="text-buddy-subtle">(min. 8 characters)</span>
              </label>
              <div className="relative">
                <input
                  id="reg-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-buddy-border bg-buddy-surface px-3.5 py-2.5 pr-10 text-sm text-buddy-text placeholder-buddy-subtle focus:border-buddy-accent focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-buddy-subtle hover:text-buddy-text"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-buddy-accent py-2.5 text-sm font-semibold text-white shadow-buddy-sm transition-colors hover:bg-buddy-accentHover disabled:opacity-50"
            >
              {loading && <Loader2 className="h-4 w-4 animate-spin" />}
              Create Account
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-buddy-muted">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-buddy-accent hover:text-buddy-accentHover">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
