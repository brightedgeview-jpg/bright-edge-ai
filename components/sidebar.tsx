"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, CircleAlert } from "lucide-react";
import { Logo } from "@/components/logo";
import { navigation, navGroups, isActivePath } from "@/lib/navigation";
import { cn } from "@/lib/utils";
import { UserMenu } from "@/components/user-menu";

interface SidebarNavProps {
  mobile?: boolean;
}

export function SidebarNav({ mobile = false }: SidebarNavProps) {
  const pathname = usePathname();

  return (
    <nav aria-label="Main navigation" className="flex flex-col gap-6 px-3 pb-8">
      {navGroups.map(({ label, group }) => (
        <div key={group} className="flex flex-col gap-1">
          <p className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--color-text-muted)]">
            {label}
          </p>
          {navigation
            .filter((item) => item.group === group)
            .map((item) => {
              const active = isActivePath(pathname, item.href);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150",
                    active
                      ? "bg-[var(--color-accent-soft)] text-[var(--color-text-primary)] shadow-[inset_2px_0_0_0_var(--color-accent)]"
                      : "text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      active
                        ? "text-[var(--color-accent)]"
                        : "text-[var(--color-text-muted)] group-hover:text-[var(--color-text-secondary)]"
                    )}
                  />
                  <span className="truncate">{item.title}</span>
                  {item.needsSetup && !active && (
                    <CircleAlert
                      className="ml-auto h-3.5 w-3.5 shrink-0 text-[var(--color-text-muted)] opacity-0 transition-opacity group-hover:opacity-100"
                      aria-label="Requires configuration"
                    />
                  )}
                </Link>
              );
            })}
        </div>
      ))}
    </nav>
  );
}

export function AppSidebar() {
  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--color-border)] bg-[var(--color-bg-subtle)] lg:flex">
      <div className="flex h-16 items-center border-b border-[var(--color-border)] px-5">
        <Logo />
      </div>
      <div className="flex-1 overflow-y-auto pt-6">
        <SidebarNav />
      </div>
      <div className="border-t border-[var(--color-border)] p-4">
        <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3">
          <p className="text-xs font-medium text-[var(--color-text-primary)]">
            Free workspace
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
            Billing activates once Stripe is connected in Settings.
          </p>
        </div>
      </div>
    </aside>
  );
}

export function MobileSidebar({
  email,
  fullName,
}: {
  email: string;
  fullName: string | null;
}) {
  const [open, setOpen] = useState(false);
  usePathname();

  return (
    <>
      {/* Top bar (mobile) */}
      <header className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-bg-subtle)]/95 px-4 backdrop-blur lg:hidden">
        <Logo />
        <button
          onClick={() => setOpen(!open)}
          className="flex h-9 w-9 items-center justify-center rounded-lg text-[var(--color-text-secondary)] hover:bg-[var(--color-surface-hover)] hover:text-[var(--color-text-primary)]"
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>

      {/* Drawer */}
      {open && (
        <div className="fixed inset-0 z-30 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setOpen(false)}
          />
          <div className="absolute inset-y-0 left-0 flex w-72 flex-col border-r border-[var(--color-border)] bg-[var(--color-bg-subtle)] shadow-2xl">
            <div className="flex h-14 shrink-0 items-center border-b border-[var(--color-border)] px-5">
              <Logo />
            </div>
            <div
              className="flex-1 overflow-y-auto pt-6"
              onClick={(e) => {
                // Close the drawer when a nav link inside is clicked
                if ((e.target as HTMLElement).closest("a")) setOpen(false);
              }}
            >
              <SidebarNav mobile />
            </div>
            <div className="shrink-0 border-t border-[var(--color-border)] p-3">
              <UserMenu email={email} fullName={fullName} />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
