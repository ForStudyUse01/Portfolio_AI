"use client";

import {
  FileText, FolderGit2, LayoutDashboard, LayoutTemplate, LogOut, Menu, MessageSquareText, Paintbrush, PenLine, Settings, Globe,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logOut } from "@/app/(auth)/actions";
import { Logo } from "@/components/Logo";
import { cn } from "@/lib/cn";

const ITEMS = [
  ["/dashboard", "Overview", LayoutDashboard],
  ["/dashboard/portfolio", "My Portfolio", Globe],
  ["/dashboard/editor", "Edit Portfolio", PenLine],
  ["/dashboard/assistant", "AI Assistant", MessageSquareText],
  ["/dashboard/github", "GitHub Integration", FolderGit2],
  ["/dashboard/resume", "Resume", FileText],
  ["/dashboard/templates", "Templates", LayoutTemplate],
  ["/dashboard/appearance", "Appearance", Paintbrush],
  ["/dashboard/settings", "Settings", Settings],
] as const;

export function Nav({ email }: { email: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  // The editor needs the width, so the rail collapses to icons there.
  const compact = path === "/dashboard/editor";

  return (
    <div className={cn("border-b border-line bg-surface lg:flex lg:h-screen lg:shrink-0 lg:flex-col lg:border-b-0 lg:border-r", compact ? "lg:w-14" : "lg:w-60")}>
      <div className="flex h-14 items-center justify-between px-4">
        <span className={cn(compact && "lg:hidden")}>
          <Logo href="/dashboard" />
        </span>
        <button type="button" className="p-2 lg:hidden" aria-expanded={open} aria-label="Menu" onClick={() => setOpen((v) => !v)}>
          <Menu className="size-5" />
        </button>
      </div>
      <nav aria-label="Dashboard" className={cn("px-2 pb-3 lg:flex lg:flex-1 lg:flex-col", open ? "block" : "hidden lg:flex")}>
        {ITEMS.map(([href, label, Icon]) => (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            aria-current={path === href ? "page" : undefined}
            title={compact ? label : undefined}
            className={cn("flex items-center gap-3 rounded-control px-3 py-2 text-sm", path === href ? "bg-cobalt-wash font-semibold text-cobalt-deep" : "hover:bg-sunken")}
          >
            <Icon className="size-4 shrink-0" aria-hidden />
            <span className={cn(compact && "lg:sr-only")}>{label}</span>
          </Link>
        ))}
        <form action={logOut} className="mt-auto border-t border-line pt-2">
          <p className={cn("truncate px-3 py-1 text-xs text-muted", compact && "lg:hidden")}>{email}</p>
          <button type="submit" className="flex w-full items-center gap-3 rounded-control px-3 py-2 text-sm hover:bg-sunken">
            <LogOut className="size-4 shrink-0" aria-hidden />
            <span className={cn(compact && "lg:sr-only")}>Log out</span>
          </button>
        </form>
      </nav>
    </div>
  );
}
