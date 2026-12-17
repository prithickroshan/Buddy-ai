"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
import ProviderSetupCard from "@/components/providers/ProviderSetupCard";
import { useAuth } from "@/hooks/useAuth";

export default function ConnectProviderPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  return (
    <div className="min-h-screen bg-buddy-bg text-slate-100">
      <header className="border-b border-buddy-border bg-buddy-surface/80 px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <BuddyLogo />
          <Link
            href="/settings/providers"
            className="inline-flex items-center gap-1.5 rounded-xl border border-buddy-border px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Providers
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white">Connect Your AI Provider</h1>
          <p className="mt-1 text-sm text-slate-400">
            Buddy AI uses your own AI provider account to generate intelligent responses.
          </p>
        </div>
        <ProviderSetupCard
          onConnected={async () => {
            await refreshUser();
            router.push("/settings/providers");
          }}
        />
      </main>
    </div>
  );
}
