"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";

export default function HomeAuthActions() {
  const { user } = useAuth();

  if (user) {
    return (
      <Link
        href={user.has_connected_provider ? "/chat" : "/onboarding/provider"}
        className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400"
      >
        Open Buddy AI
        <ArrowRight className="h-4 w-4" />
      </Link>
    );
  }

  return (
    <>
      <Link
        href="/login"
        className="rounded-xl px-4 py-2 text-sm font-medium text-slate-300 hover:text-white"
      >
        Sign In
      </Link>
      <Link
        href="/register"
        className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-400"
      >
        Get Started
        <ArrowRight className="h-4 w-4" />
      </Link>
    </>
  );
}
