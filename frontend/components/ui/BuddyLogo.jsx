"use client";

import { Sparkles } from "lucide-react";

export default function BuddyLogo({ compact = false, showTagline = false }) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 via-cyan-500 to-indigo-600 shadow-lg shadow-sky-500/20">
        <Sparkles className="h-5 w-5 text-white" />
      </div>
      {!compact && (
        <div className="leading-tight">
          <div className="text-base font-bold tracking-tight text-white dark:text-white light:text-slate-900">
            Buddy AI
          </div>
          {showTagline && (
            <div className="text-[11px] font-medium text-sky-400">
              Your AI. Your Voice. Your Buddy.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
