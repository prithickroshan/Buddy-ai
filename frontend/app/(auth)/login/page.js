"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
import { useAuth } from "@/hooks/useAuth";
import { authApi } from "@/services/api";

export default function LoginPage() {
  const router = useRouter();
  const { loginWithToken } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
        router.push("/chat");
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
    <div className="flex min-h-screen items-center justify-center bg-buddy-bg px-4">
      <div className="w-full max-w-md rounded-2xl border border-buddy-border bg-buddy-card p-8 shadow-2xl">
        <div className="mb-6 flex justify-center">
          <BuddyLogo showTagline />
        </div>
        <h1 className="text-center text-xl font-bold text-white">Welcome back</h1>
        <p className="mt-1 text-center text-sm text-slate-400">
          Sign in to access your personal Buddy AI workspace.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 py-2.5 text-sm font-semibold text-white transition hover:bg-sky-400 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign In
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-slate-400">
          New to Buddy AI?{" "}
          <Link href="/register" className="font-semibold text-sky-400 hover:text-sky-300">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  );
}
