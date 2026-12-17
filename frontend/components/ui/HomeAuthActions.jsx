"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function HomeAuthActions() {
  const { user } = useAuth();

  if (user) {
    return (
      <Link
        href={user.has_connected_provider ? "/dashboard" : "/onboarding/provider"}
        className="inline-flex items-center gap-2 rounded-lg bg-buddy-accent px-4 py-2 text-xs font-semibold text-white shadow-buddy-sm transition-colors hover:bg-buddy-accentHover"
      >
        Open Workspace
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    );
  }

  return (
    <div className="flex items-center gap-2.5">
      <Link
        href="/login"
        className="rounded-lg px-3.5 py-2 text-xs font-medium text-buddy-muted transition-colors hover:bg-buddy-hover hover:text-buddy-text"
      >
        Sign In
      </Link>
      <Link
        href="/register"
        className="inline-flex items-center gap-1.5 rounded-lg bg-buddy-accent px-4 py-2 text-xs font-semibold text-white shadow-buddy-sm transition-colors hover:bg-buddy-accentHover"
      >
        Get Started
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
