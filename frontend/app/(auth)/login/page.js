"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, Loader2, Lock, Mic, ShieldCheck } from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
import { useAuth } from "@/hooks/useAuth";
import { authApi } from "@/services/api";

export default function LoginPage() {
  const router = useRouter();
  const { loginWithToken } = useAuth();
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
      const res = await authApi.login({ email, password });
      await loginWithToken(res.access_token, res.user);
      if (res.user?.has_connected_provider) {
        router.push("/dashboard");
      } else {
        router.push("/onboarding/provider");
      }
    } catch (err) {
      setError(err.message || "Unable to sign in.");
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
            Pick up right where you left off.
          </h2>
          <p className="text-sm leading-relaxed text-buddy-muted">
            Your conversations, voice preferences, generated apps, and encrypted provider keys are
            waiting in your private workspace.
          </p>
          <div className="space-y-3 border-t border-buddy-border pt-6 text-xs text-buddy-muted">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span>AES-256-GCM encrypted BYOK credentials</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Mic className="h-4 w-4 text-buddy-warm" />
              <span>Hands-free voice assistant &amp; custom voices</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Lock className="h-4 w-4 text-buddy-accent" />
              <span>Isolated per-user history, files, and memory</span>
            </div>
          </div>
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

          <h1 className="text-2xl font-bold tracking-tight text-buddy-text">Sign in</h1>
          <p className="mt-1.5 text-sm text-buddy-muted">
            Enter your credentials to open your Buddy AI workspace.
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="login-email" className="mb-1.5 block text-xs font-medium text-buddy-text">
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-buddy-border bg-buddy-surface px-3.5 py-2.5 text-sm text-buddy-text placeholder-buddy-subtle focus:border-buddy-accent focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="login-password" className="mb-1.5 block text-xs font-medium text-buddy-text">
                Password
              </label>
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? "text" : "password"}
                  required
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
              Sign In
            </button>
          </form>

          <p className="mt-6 text-center text-xs text-buddy-muted">
            New to Buddy AI?{" "}
            <Link href="/register" className="font-semibold text-buddy-accent hover:text-buddy-accentHover">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
