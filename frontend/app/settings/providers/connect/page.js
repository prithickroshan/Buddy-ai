"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import ProviderSetupCard from "@/components/providers/ProviderSetupCard";
import { useAuth } from "@/hooks/useAuth";

export default function ConnectProviderPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();

  return (
    <AppShell
      title="Connect AI Provider"
      subtitle="Add an encrypted API key for Groq, OpenAI, or local Ollama"
      actions={
        <Link
          href="/settings/providers"
          className="inline-flex items-center gap-1.5 rounded-lg border border-buddy-border bg-buddy-card px-3 py-1.5 text-xs font-medium text-buddy-muted hover:text-buddy-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Providers
        </Link>
      }
    >
      <ProviderSetupCard
        onConnected={async () => {
          await refreshUser();
          router.push("/settings/providers");
        }}
      />
    </AppShell>
  );
}
