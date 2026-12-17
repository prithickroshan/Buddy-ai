"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import AppShell from "@/components/layout/AppShell";
import ProviderManager from "@/components/providers/ProviderManager";

export default function SettingsProvidersPage() {
  return (
    <AppShell
      title="AI Providers (BYOK)"
      subtitle="Connect, validate, and manage your Groq, OpenAI, and Ollama credentials"
      actions={
        <Link
          href="/settings"
          className="inline-flex items-center gap-1.5 rounded-lg border border-buddy-border bg-buddy-card px-3 py-1.5 text-xs font-medium text-buddy-muted hover:text-buddy-text"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          All Settings
        </Link>
      }
    >
      <ProviderManager />
    </AppShell>
  );
}
