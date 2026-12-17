"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
import ProviderManager from "@/components/providers/ProviderManager";

export default function SettingsProvidersPage() {
  return (
    <div className="min-h-screen bg-buddy-bg text-slate-100">
      <header className="border-b border-buddy-border bg-buddy-surface/80 px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <BuddyLogo />
          <div className="flex items-center gap-3">
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 rounded-xl border border-buddy-border px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              All Settings
            </Link>
            <Link
              href="/chat"
              className="rounded-xl bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-400"
            >
              Back to Chat
            </Link>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">
        <ProviderManager />
      </main>
    </div>
  );
}
