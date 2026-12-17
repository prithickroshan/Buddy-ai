"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, LogOut, Settings } from "lucide-react";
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
      <div className="flex min-h-screen items-center justify-center bg-buddy-bg text-sm text-buddy-muted">
        Loading your workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-buddy-bg text-buddy-text">
      <header className="border-b border-buddy-border bg-buddy-surface px-5 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <BuddyLogo variant="sidebar" showTagline />
          <div className="flex items-center gap-2">
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-lg border border-buddy-border bg-buddy-card px-3 py-1.5 text-xs font-medium text-buddy-muted transition-colors hover:text-buddy-text"
            >
              <Settings className="h-3.5 w-3.5" />
              Settings
            </Link>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-buddy-muted transition-colors hover:bg-buddy-hover hover:text-buddy-text"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        {/* Step Progress */}
        <div className="mb-8 flex flex-wrap items-center gap-3 text-xs">
          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
            <CheckCircle2 className="h-4 w-4" />
            1. Account Created
          </span>
          <span className="text-buddy-border">/</span>
          <span className="inline-flex items-center gap-1.5 font-semibold text-buddy-accent">
            <span className="flex h-4 w-4 items-center justify-center rounded-full bg-buddy-accent text-[10px] text-white">
              2
            </span>
            Connect AI Provider
          </span>
          <span className="text-buddy-border">/</span>
          <span className="text-buddy-subtle">3. Open Workspace</span>
        </div>

        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-buddy-text sm:text-3xl">
            Welcome, {user.full_name}
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-buddy-muted">
            Connect your own Groq, OpenAI, or local Ollama provider to activate your Buddy AI
            workspace. Your credentials are encrypted with AES-256-GCM.
          </p>
        </div>

        <ProviderSetupCard
          onConnected={async () => {
            await refreshUser();
            router.push("/dashboard");
          }}
        />
      </main>
    </div>
  );
}
