"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { api } from "@/lib/api";
import { CommandMenu, type CommandItem } from "./ui";
import {
  BookOpenIcon,
  ChartIcon,
  CloseIcon,
  DashboardIcon,
  DocumentIcon,
  LibraryIcon,
  LogoutIcon,
  MenuIcon,
  MoonIcon,
  SearchIcon,
  SettingsIcon,
  ShieldCheckIcon,
  SparklesIcon,
  SunIcon,
  TrendingUpIcon,
} from "./Icons";

const navItems = [
  { href: "/dashboard", label: "Dashboard", icon: DashboardIcon, shortcut: "G D" },
  { href: "/generate", label: "Generate paper", icon: SparklesIcon, shortcut: "G G" },
  { href: "/pyq-library", label: "PYQ library", icon: LibraryIcon, shortcut: "G L" },
  { href: "/analysis", label: "Paper analysis", icon: ChartIcon, shortcut: "G A" },
  { href: "/papers", label: "My papers", icon: DocumentIcon, shortcut: "G P" },
  { href: "/performance", label: "Performance", icon: TrendingUpIcon },
  { href: "/settings", label: "Settings", icon: SettingsIcon, shortcut: "G S" },
];

const adminNavItems = [
  { href: "/admin", label: "Admin overview", icon: ShieldCheckIcon },
  { href: "/admin/curriculum", label: "Boards & subjects", icon: BookOpenIcon },
  { href: "/admin/syllabuses", label: "Syllabuses", icon: LibraryIcon },
  { href: "/admin/blueprints", label: "Exam blueprints", icon: DocumentIcon },
  { href: "/admin/pyq", label: "PYQ review", icon: SparklesIcon },
  { href: "/admin/templates", label: "Templates", icon: DocumentIcon },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    api
      .health()
      .then((res) => {
        if (active) setApiOnline(res.status === "ok" && res.database === "ok");
      })
      .catch(() => {
        if (active) setApiOnline(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let awaitingGo = false;
    let goTimer: ReturnType<typeof setTimeout> | null = null;

    const resetGo = () => {
      awaitingGo = false;
      if (goTimer) {
        clearTimeout(goTimer);
        goTimer = null;
      }
    };

    const goRoutes: Record<string, string> = {
      d: "/dashboard",
      g: "/generate",
      l: "/pyq-library",
      a: "/analysis",
      p: "/papers",
      s: "/settings",
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        resetGo();
        setCommandOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isTyping || e.metaKey || e.ctrlKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (awaitingGo && goRoutes[key]) {
        e.preventDefault();
        resetGo();
        router.push(goRoutes[key]);
      } else if (key === "g") {
        awaitingGo = true;
        if (goTimer) clearTimeout(goTimer);
        goTimer = setTimeout(resetGo, 1200);
      } else {
        resetGo();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      resetGo();
    };
  }, [router]);

  const handleLogout = () => {
    logout();
    router.push("/login");
  };

  const allItems = [...navItems, ...(user?.role === "admin" ? adminNavItems : [])];
  const currentTitle =
    allItems.find((item) => item.href === pathname)?.label || "Workspace";

  const commandItems: CommandItem[] = [
    ...navItems.map((i) => ({
      label: i.label,
      href: i.href,
      section: "Workspace",
      shortcut: i.shortcut,
    })),
    ...(user?.role === "admin"
      ? adminNavItems.map((i) => ({
          label: i.label,
          href: i.href,
          section: "Admin",
        }))
      : []),
  ];

  const renderNav = (isMobile = false) => (
    <div className="flex h-full flex-col bg-bg-secondary text-text-secondary">
      {/* Brand header */}
      <div className="flex h-12 items-center justify-between border-b border-border-subtle px-3">
        <Link
          href="/dashboard"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2 text-text-primary"
        >
          <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-accent text-white">
            <BookOpenIcon className="h-3.5 w-3.5" />
          </div>
          {(!collapsed || isMobile) && (
            <span className="text-[13px] font-semibold tracking-tight">
              PaperForge
            </span>
          )}
        </Link>

        {!isMobile ? (
          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            className="hidden rounded-md p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary lg:inline-flex"
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.75} />
            ) : (
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.75} />
            )}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
            aria-label="Close navigation"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Quick command trigger */}
      {(!collapsed || isMobile) && (
        <div className="px-2.5 pt-2.5">
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="flex w-full items-center justify-between rounded-md border border-border-subtle bg-surface px-2.5 py-1.5 text-[12px] text-text-muted hover:border-border-strong hover:text-text-secondary"
          >
            <span className="flex items-center gap-2">
              <SearchIcon className="h-3.5 w-3.5" />
              <span>Quick jump</span>
            </span>
            <kbd className="rounded border border-border-subtle bg-surface-elevated px-1.5 py-0.5 text-[10px] font-medium">
              ⌘K
            </kbd>
          </button>
        </div>
      )}

      {/* Navigation links */}
      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-3">
        {navItems.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              title={collapsed && !isMobile ? item.label : undefined}
              onClick={() => setMobileOpen(false)}
              className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium ${
                active
                  ? "bg-surface-elevated text-text-primary"
                  : "text-text-secondary hover:bg-surface-hover hover:text-text-primary"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  active ? "text-accent" : "text-text-muted"
                }`}
              />
              {(!collapsed || isMobile) && (
                <span className="truncate">{item.label}</span>
              )}
            </Link>
          );
        })}

        {user?.role === "admin" && (
          <div className="pt-4">
            {(!collapsed || isMobile) && (
              <p className="px-2.5 pb-1 text-[11px] font-medium text-text-muted">
                Administration
              </p>
            )}
            <div className="space-y-0.5">
              {adminNavItems.map((item) => {
                const active = pathname === item.href;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={collapsed && !isMobile ? item.label : undefined}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] font-medium ${
                      active
                        ? "bg-surface-elevated text-text-primary"
                        : "text-text-secondary hover:bg-surface-hover hover:text-text-primary"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? "text-accent" : "text-text-muted"
                      }`}
                    />
                    {(!collapsed || isMobile) && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Bottom user menu */}
      <div className="border-t border-border-subtle p-2.5 space-y-2">
        {(!collapsed || isMobile) && (
          <div className="flex items-center justify-between px-1.5 text-[11px] text-text-muted">
            <span className="flex items-center gap-1.5">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  apiOnline === null
                    ? "bg-text-muted"
                    : apiOnline
                      ? "bg-success"
                      : "bg-danger"
                }`}
              />
              {apiOnline === null
                ? "Checking API"
                : apiOnline
                  ? "API online"
                  : "API offline"}
            </span>
            <span className="capitalize">{user?.role || "student"}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 rounded-md bg-surface px-2 py-1.5 border border-border-subtle">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent">
              {(user?.full_name || user?.email || "S").charAt(0).toUpperCase()}
            </div>
            {(!collapsed || isMobile) && (
              <div className="min-w-0">
                <p className="truncate text-[12px] font-medium text-text-primary">
                  {user?.full_name || "Student"}
                </p>
                <p className="truncate text-[11px] text-text-muted">
                  {user?.email}
                </p>
              </div>
            )}
          </div>
          {(!collapsed || isMobile) && (
            <button
              type="button"
              onClick={handleLogout}
              title="Sign out"
              className="rounded p-1 text-text-muted hover:bg-surface-hover hover:text-text-primary"
              aria-label="Sign out"
            >
              <LogoutIcon className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-bg-primary text-text-primary">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 border-r border-border-subtle lg:block ${
          collapsed ? "w-14" : "w-60"
        }`}
      >
        <div className="sticky top-0 h-screen">{renderNav(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-60 border-r border-border-subtle shadow-xl">
            {renderNav(true)}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Slim Top Bar */}
        <header className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-border-subtle bg-bg-primary/90 px-4 backdrop-blur-sm sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-md p-1.5 text-text-secondary hover:bg-surface-hover hover:text-text-primary lg:hidden"
              aria-label="Open navigation"
            >
              <MenuIcon className="h-4 w-4" />
            </button>
            <span className="text-[13px] font-medium text-text-primary">
              {currentTitle}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              className="hidden items-center gap-1.5 rounded-md border border-border-subtle bg-surface px-2.5 py-1 text-[12px] text-text-muted hover:border-border-strong hover:text-text-primary sm:inline-flex"
            >
              <SearchIcon className="h-3.5 w-3.5" />
              <span>Command</span>
              <kbd className="ml-1 rounded bg-surface-elevated px-1 text-[10px]">
                ⌘K
              </kbd>
            </button>
            <button
              type="button"
              onClick={toggleTheme}
              title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              aria-label="Toggle color theme"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border-subtle bg-surface text-text-secondary hover:border-border-strong hover:text-text-primary"
            >
              {theme === "dark" ? (
                <SunIcon className="h-3.5 w-3.5" />
              ) : (
                <MoonIcon className="h-3.5 w-3.5" />
              )}
            </button>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-8 lg:px-10">{children}</main>
      </div>

      <CommandMenu
        open={commandOpen}
        onClose={() => setCommandOpen(false)}
        items={commandItems}
      />
    </div>
  );
}
