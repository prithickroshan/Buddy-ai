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
  KeyRound,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquare,
  Mic,
  Settings,
  X,
} from "lucide-react";
import BuddyLogo from "@/components/ui/BuddyLogo";
import { useAuth } from "@/hooks/useAuth";

const PRIMARY_NAV = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/chat", label: "Chat", icon: MessageSquare },
  { href: "/voice", label: "Voice Studio", icon: Mic },
  { href: "/gallery", label: "Image Studio", icon: ImageIcon },
  { href: "/builder", label: "App Builder", icon: Code2 },
  { href: "/explore", label: "Explore & Tools", icon: Compass },
  { href: "/tasks", label: "Agent Tasks", icon: ListChecks },
];

const SETTINGS_NAV = [
  { href: "/settings/providers", label: "AI Providers", icon: KeyRound },
  { href: "/settings", label: "Settings", icon: Settings },
];

export default function AppShell({
  title,
  subtitle,
  actions,
  children,
  fullWidth = false,
}) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActivePath = (href) => {
    if (href === "/settings") {
      return pathname === "/settings";
    }
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  const renderRail = (isMobile = false) => (
    <aside
      className={`flex h-full flex-col border-r border-buddy-border bg-buddy-surface transition-all duration-200 ${
        !isMobile && collapsed ? "w-[68px]" : "w-64"
      }`}
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-buddy-border px-3.5">
        <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
          <BuddyLogo variant="sidebar" compact={!isMobile && collapsed} />
        </Link>
        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
            className="rounded-lg p-1.5 text-buddy-muted hover:bg-buddy-hover hover:text-buddy-text"
          >
            <X className="h-4 w-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
            className="rounded-lg p-1.5 text-buddy-muted transition-colors hover:bg-buddy-hover hover:text-buddy-text"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        <div className="space-y-1">
          {(isMobile || !collapsed) && (
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-buddy-subtle">
              Workspace
            </div>
          )}
          {PRIMARY_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActivePath(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={!isMobile && collapsed ? item.label : undefined}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-buddy-accent/15 text-buddy-text"
                    : "text-buddy-muted hover:bg-buddy-hover hover:text-buddy-text"
                } ${!isMobile && collapsed ? "justify-center px-0" : ""}`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-buddy-accent" : "text-buddy-subtle"
                  }`}
                />
                {(isMobile || !collapsed) && <span>{item.label}</span>}
              </Link>
            );
          })}
        </div>

        <div className="space-y-1">
          {(isMobile || !collapsed) && (
            <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-buddy-subtle">
              Configuration
            </div>
          )}
          {SETTINGS_NAV.map((item) => {
            const Icon = item.icon;
            const active = isActivePath(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                title={!isMobile && collapsed ? item.label : undefined}
                className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-colors ${
                  active
                    ? "bg-buddy-accent/15 text-buddy-text"
                    : "text-buddy-muted hover:bg-buddy-hover hover:text-buddy-text"
                } ${!isMobile && collapsed ? "justify-center px-0" : ""}`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? "text-buddy-accent" : "text-buddy-subtle"
                  }`}
                />
                {(isMobile || !collapsed) && <span>{item.label}</span>}
              </Link>
            );
          })}
        </div>
      </div>

      <div className="border-t border-buddy-border p-3">
        <div
          className={`flex items-center rounded-lg border border-buddy-border bg-buddy-card/60 p-2 ${
            !isMobile && collapsed ? "justify-center" : "justify-between gap-2"
          }`}
        >
          {isMobile || !collapsed ? (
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
                onClick={logout}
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
              onClick={logout}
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
    <div className="flex h-screen overflow-hidden bg-buddy-bg text-buddy-text">
      <div className="hidden h-screen shrink-0 lg:block">{renderRail(false)}</div>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{renderRail(true)}</div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-buddy-border bg-buddy-surface/90 px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
              className="rounded-lg p-1.5 text-buddy-muted hover:bg-buddy-hover hover:text-buddy-text lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              {title && (
                <h1 className="truncate text-sm font-semibold tracking-tight text-buddy-text sm:text-base">
                  {title}
                </h1>
              )}
              {subtitle && (
                <p className="hidden truncate text-xs text-buddy-muted sm:block">{subtitle}</p>
              )}
            </div>
          </div>
          {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className={fullWidth ? "h-full" : "mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-8"}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
