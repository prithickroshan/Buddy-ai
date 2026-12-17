"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Settings, Sparkles } from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
import ProviderSetupCard from "@/components/providers/ProviderSetupCard";
import { useAuth } from "@/hooks/useAuth";

export default function OnboardingProviderPage() {
  const router = useRouter();
  const { user, loading, refreshUser, logout } = useAuth();

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-slate-400">
        Loading your workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-buddy-bg text-slate-100">
      <header className="border-b border-buddy-border bg-buddy-surface/80 px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <BuddyLogo showTagline />
          <div className="flex items-center gap-3">
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-buddy-border px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              <Settings className="h-3.5 w-3.5" />
              Account Settings
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-10">
        <div className="mb-8 rounded-2xl border border-sky-500/30 bg-gradient-to-br from-sky-500/10 via-buddy-card to-indigo-500/10 p-6">
          <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-400">
            <Sparkles className="h-3.5 w-3.5" />
            Welcome to Buddy AI, {user.full_name}
          </div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">Connect Your AI Provider</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
            Buddy AI uses your own AI provider account to generate intelligent responses. Connect
            your API key to start using Buddy AI.
          </p>
        </div>

        <ProviderSetupCard
          onConnected={async () => {
            await refreshUser();
            router.push("/chat");
          }}
        />
      </main>
    </div>
  );
}
