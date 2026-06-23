"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { signOutAction as signOut } from "@/components/layout/auth-actions";
import { useLocale } from "@/i18n/locale-context";
import {
  LayoutDashboard,
  Users,
  CalendarDays,
  BarChart3,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Calendar,
  UserCog,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  roles: Array<"ADMIN" | "VIEWER" | "MED_REP">;
}

const navItems: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, roles: ["ADMIN", "VIEWER", "MED_REP"] },
  { href: "/dashboard/doctors", label: "Doctors", icon: Users, roles: ["ADMIN", "VIEWER"] },
  { href: "/dashboard/events", label: "Events", icon: CalendarDays, roles: ["ADMIN", "VIEWER", "MED_REP"] },
  { href: "/dashboard/staff", label: "Staff", icon: UserCog, roles: ["ADMIN"] },
  { href: "/dashboard/reports", label: "Reports", icon: BarChart3, roles: ["ADMIN", "VIEWER"] },
];

interface DashboardShellProps {
  user: {
    name: string;
    email: string;
    role: "ADMIN" | "VIEWER" | "MED_REP";
  };
  children: React.ReactNode;
}

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === href;
  return pathname.startsWith(href);
}

export function DashboardShell({ user, children }: DashboardShellProps) {
  const pathname = usePathname();
  const { locale, setLocale, t } = useLocale();
  const [mobileOpen, setMobileOpen] = useState(false);
  const visibleItems = navItems.filter((item) => item.roles.includes(user.role));

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* ── Sidebar ── */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform lg:translate-x-0",
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        {/* Brand */}
        <div className="flex h-16 items-center gap-2.5 border-b border-slate-100 px-5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
            <Calendar className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-bold leading-tight text-slate-900">Event Organizer</p>
            <p className="text-xs text-slate-400">Medical Rep Platform</p>
          </div>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 space-y-0.5 overflow-y-auto p-3">
          {visibleItems.map((item) => {
            const active = isActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-brand-50 text-brand-700"
                    : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                )}
              >
                <Icon className={cn("h-5 w-5 flex-shrink-0", active ? "text-brand-600" : "text-slate-400")} />
                {item.label}
                {active && <ChevronRight className="ms-auto h-4 w-4 text-brand-400" />}
              </Link>
            );
          })}
        </nav>

        {/* User footer */}
        <div className="border-t border-slate-100 p-3 space-y-1">
          <div className="flex items-center gap-3 rounded-lg px-2 py-1.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-200 text-sm font-semibold text-slate-600 flex-shrink-0">
              {user.name?.charAt(0) ?? "?"}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-slate-800">{user.name}</p>
              <p className="truncate text-xs text-slate-400">{user.role}</p>
            </div>
          </div>

          {/* Locale toggle */}
          <div className="flex gap-1 px-2">
            <button
              onClick={() => setLocale("en")}
              className={cn(
                "flex-1 rounded py-1 text-xs font-medium border transition-colors",
                locale === "en"
                  ? "bg-brand-600 text-white border-brand-600"
                  : "text-slate-500 border-slate-200 hover:border-slate-300"
              )}
            >
              EN
            </button>
            <button
              onClick={() => setLocale("ar")}
              className={cn(
                "flex-1 rounded py-1 text-xs font-medium border transition-colors",
                locale === "ar"
                  ? "bg-brand-600 text-white border-brand-600"
                  : "text-slate-500 border-slate-200 hover:border-slate-300"
              )}
            >
              عربي
            </button>
          </div>

          <form action={signOut}>
            <button
              type="submit"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
            >
              <LogOut className="h-4 w-4" />
              {t("nav.signOut") || "Sign Out"}
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* ── Main ── */}
      <div className="flex flex-1 flex-col lg:pl-64">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4 lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-slate-800">Event Organizer</span>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    </div>
  );
}
