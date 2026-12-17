"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Image as ImageIcon,
  KeyRound,
  ListChecks,
  LogOut,
  MessageSquare,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
} from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";

export default function Sidebar({
  user,
  conversations,
  activeConversationId,
  searchQuery,
  onSearchChange,
  onNewChat,
  onSelectConversation,
  onTogglePin,
  onDeleteConversation,
  onLogout,
}) {
  const [collapsed, setCollapsed] = useState(false);

  const pinned = conversations.filter((c) => c.is_pinned);
  const regular = conversations.filter((c) => !c.is_pinned);

  const renderItem = (conv) => {
    const active = conv.id === activeConversationId;
    return (
      <div
        key={conv.id}
        className={`group flex items-center justify-between rounded-xl px-2.5 py-2 text-xs transition ${
          active
            ? "bg-sky-500/15 text-sky-300"
            : "text-slate-300 hover:bg-slate-800/70 hover:text-white"
        }`}
      >
        <button
          type="button"
          onClick={() => onSelectConversation(conv.id)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <MessageSquare className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <span className="truncate">{conv.title}</span>
        </button>
        <div className="ml-1 flex shrink-0 items-center gap-1 opacity-0 transition group-hover:opacity-100">
          <button
            type="button"
            title={conv.is_pinned ? "Unpin" : "Pin"}
            onClick={() => onTogglePin(conv)}
            className={`rounded p-1 hover:bg-slate-700 ${
              conv.is_pinned ? "text-sky-400" : "text-slate-400"
            }`}
          >
            <Pin className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Delete conversation"
            onClick={() => onDeleteConversation(conv.id)}
            className="rounded p-1 text-slate-400 hover:bg-slate-700 hover:text-rose-400"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <aside
      className={`flex h-screen flex-col border-r border-buddy-border bg-buddy-surface transition-all duration-200 ${
        collapsed ? "w-16" : "w-72"
      }`}
    >
      <div className="flex items-center justify-between border-b border-buddy-border px-3 py-3.5">
        <Link href="/chat" className="overflow-hidden">
          <BuddyLogo compact={collapsed} />
        </Link>
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
        </button>
      </div>

      <div className="p-3">
        <button
          type="button"
          onClick={onNewChat}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-white transition hover:bg-sky-400"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!collapsed && <span>New Chat</span>}
        </button>

        {!collapsed && (
          <div className="relative mt-3">
            <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search conversations..."
              className="w-full rounded-xl border border-buddy-border bg-buddy-bg py-2 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
        )}
      </div>

      {!collapsed && (
        <div className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
          {pinned.length > 0 && (
            <div>
              <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Pinned
              </div>
              <div className="space-y-0.5">{pinned.map(renderItem)}</div>
            </div>
          )}

          <div>
            <div className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              History
            </div>
            {regular.length === 0 && pinned.length === 0 ? (
              <p className="px-2 text-xs text-slate-500">No conversations yet.</p>
            ) : (
              <div className="space-y-0.5">{regular.map(renderItem)}</div>
            )}
          </div>
        </div>
      )}

      <div className="mt-auto border-t border-buddy-border p-3 space-y-1">
        <Link
          href="/tasks"
          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <ListChecks className="h-4 w-4 shrink-0 text-amber-400" />
          {!collapsed && <span>Task History</span>}
        </Link>
        <Link
          href="/builder"
          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <Code2 className="h-4 w-4 shrink-0 text-emerald-400" />
          {!collapsed && <span>App Builder</span>}
        </Link>
        <Link
          href="/gallery"
          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <ImageIcon className="h-4 w-4 shrink-0 text-indigo-400" />
          {!collapsed && <span>Image Gallery</span>}
        </Link>
        <Link
          href="/settings/providers"
          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <KeyRound className="h-4 w-4 shrink-0 text-sky-400" />
          {!collapsed && <span>AI Providers (BYOK)</span>}
        </Link>
        <Link
          href="/settings"
          className="flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white"
        >
          <Settings className="h-4 w-4 shrink-0 text-slate-400" />
          {!collapsed && <span>Settings</span>}
        </Link>
        {!collapsed && user && (
          <div className="mt-2 flex items-center justify-between rounded-xl bg-buddy-bg/80 px-2.5 py-2">
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">{user.full_name}</div>
              <div className="truncate text-[10px] text-slate-400">{user.email}</div>
            </div>
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}
