"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Code2,
  Compass,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Mic,
  Pin,
  Plus,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";

const NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/voice", label: "Voice", icon: Mic },
  { href: "/gallery", label: "Images", icon: ImageIcon },
  { href: "/builder", label: "Builder", icon: Code2 },
  { href: "/explore", label: "Explore", icon: Compass },
];

export default function Sidebar({
  user,
  conversations = [],
  activeConversationId,
  searchQuery = "",
  onSearchChange,
  onNewChat,
  onSelectConversation,
  onTogglePin,
  onDeleteConversation,
  onLogout,
  mobileOpen = false,
  onMobileClose,
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);

  const pinned = conversations.filter((c) => c.is_pinned);
  const regular = conversations.filter((c) => !c.is_pinned);

  const renderItem = (conv) => {
    const active = conv.id === activeConversationId;
    return (
      <div
        key={conv.id}
        className={`group flex items-center justify-between rounded-lg px-2.5 py-1.5 text-[13px] transition-colors ${
          active
            ? "bg-buddy-accent/15 text-buddy-text font-medium"
            : "text-buddy-muted hover:bg-buddy-hover hover:text-buddy-text"
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onSelectConversation?.(conv.id);
            onMobileClose?.();
          }}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              active ? "bg-buddy-accent" : "bg-buddy-border group-hover:bg-buddy-subtle"
            }`}
          />
          <span className="truncate">{conv.title || "Untitled conversation"}</span>
        </button>
        <div className="ml-1 flex shrink-0 items-center gap-0.5 opacity-0 transition-opacity group-hover:opacity-100">
          <button
            type="button"
            title={conv.is_pinned ? "Unpin" : "Pin"}
            onClick={(e) => {
              e.stopPropagation();
              onTogglePin?.(conv);
            }}
            className={`rounded p-1 hover:bg-buddy-card ${
              conv.is_pinned ? "text-buddy-accent opacity-100" : "text-buddy-subtle hover:text-buddy-text"
            }`}
          >
            <Pin className="h-3 w-3" />
          </button>
          <button
            type="button"
            title="Delete conversation"
            onClick={(e) => {
              e.stopPropagation();
              onDeleteConversation?.(conv.id);
            }}
            className="rounded p-1 text-buddy-subtle hover:bg-buddy-card hover:text-rose-400"
          >
            <Trash2 className="h-3 w-3" />
          </button>
        </div>
      </div>
    );
  };

  const sidebarContent = (
    <aside
      className={`flex h-full flex-col border-r border-buddy-border bg-buddy-surface transition-all duration-200 ${
        collapsed ? "w-[68px]" : "w-72"
      }`}
    >
      {/* Brand header */}
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-buddy-border px-3.5">
        <Link href="/dashboard" className="overflow-hidden" onClick={onMobileClose}>
          <BuddyLogo variant="sidebar" compact={collapsed} />
        </Link>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden rounded-lg p-1.5 text-buddy-muted transition-colors hover:bg-buddy-hover hover:text-buddy-text lg:inline-flex"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
          {onMobileClose && (
            <button
              type="button"
              onClick={onMobileClose}
              aria-label="Close sidebar"
              className="rounded-lg p-1.5 text-buddy-muted hover:bg-buddy-hover hover:text-buddy-text lg:hidden"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Primary action + quick navigation */}
      <div className="space-y-3 p-3">
        <button
          type="button"
          onClick={() => {
            onNewChat?.();
            onMobileClose?.();
          }}
          className={`flex w-full items-center justify-center gap-2 rounded-lg bg-buddy-accent px-3 py-2 text-xs font-semibold text-white shadow-buddy-sm transition-colors hover:bg-buddy-accentHover ${
            collapsed ? "px-0" : ""
          }`}
          title="New Chat"
        >
          <Plus className="h-4 w-4 shrink-0" />
          {!collapsed && <span>New Chat</span>}
        </button>

        {/* Compact workspace navigation */}
        <nav aria-label="Workspace navigation" className="space-y-0.5">
          {NAV_LINKS.map((item) => {
            const Icon = item.icon;
            const isActive = pathname === item.href || pathname?.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onMobileClose}
                title={collapsed ? item.label : undefined}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "bg-buddy-card text-buddy-text border border-buddy-border"
                    : "text-buddy-muted hover:bg-buddy-hover hover:text-buddy-text border border-transparent"
                } ${collapsed ? "justify-center px-0" : ""}`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? "text-buddy-accent" : "text-buddy-subtle"
                  }`}
                />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        {!collapsed && onSearchChange && (
          <div className="relative pt-1">
            <Search className="pointer-events-none absolute left-2.5 top-[calc(50%+2px)] h-3.5 w-3.5 -translate-y-1/2 text-buddy-subtle" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search chats..."
              className="w-full rounded-lg border border-buddy-border bg-buddy-bg py-1.5 pl-8 pr-3 text-xs text-buddy-text placeholder-buddy-subtle focus:border-buddy-accent focus:outline-none"
            />
          </div>
        )}
      </div>

      {/* Conversation history */}
      {!collapsed && (
        <div className="flex-1 space-y-4 overflow-y-auto px-3 pb-4">
          {pinned.length > 0 && (
            <div>
              <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-buddy-subtle">
                Pinned
              </div>
              <div className="space-y-0.5">{pinned.map(renderItem)}</div>
            </div>
          )}

          <div>
            <div className="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-buddy-subtle">
              Recent Chats
            </div>
            {regular.length === 0 && pinned.length === 0 ? (
              <p className="px-2 py-2 text-xs text-buddy-subtle">No conversations yet.</p>
            ) : (
              <div className="space-y-0.5">{regular.map(renderItem)}</div>
            )}
          </div>
        </div>
      )}

      {/* User & Settings footer */}
      <div className="mt-auto border-t border-buddy-border p-3 space-y-1.5">
        <Link
          href="/settings"
          onClick={onMobileClose}
          title={collapsed ? "Settings" : undefined}
          className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
            pathname?.startsWith("/settings")
              ? "bg-buddy-card text-buddy-text border border-buddy-border"
              : "text-buddy-muted hover:bg-buddy-hover hover:text-buddy-text"
          } ${collapsed ? "justify-center px-0" : ""}`}
        >
          <Settings className="h-4 w-4 shrink-0 text-buddy-subtle" />
          {!collapsed && <span>Settings</span>}
        </Link>

        <div
          className={`flex items-center rounded-lg border border-buddy-border bg-buddy-card/60 p-2 ${
            collapsed ? "justify-center" : "justify-between gap-2"
          }`}
        >
          {!collapsed ? (
            <>
              <div className="flex min-w-0 items-center gap-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-buddy-accent/15 text-xs font-semibold text-buddy-accent">
                  {(user?.full_name || user?.email || "B").charAt(0).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <div className="truncate text-xs font-medium text-buddy-text">
                    {user?.full_name || "Buddy User"}
                  </div>
                  <div className="truncate text-[11px] text-buddy-subtle">{user?.email}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={onLogout}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-md p-1.5 text-buddy-subtle transition-colors hover:bg-buddy-hover hover:text-rose-400"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onLogout}
              title="Sign out"
              aria-label="Sign out"
              className="rounded-md p-1 text-buddy-subtle transition-colors hover:text-rose-400"
            >
              <LogOut className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden h-screen shrink-0 lg:block">{sidebarContent}</div>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={onMobileClose}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
