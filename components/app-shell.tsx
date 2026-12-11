"use client";

import { usePathname } from "next/navigation";
import { AppSidebar, MobileSidebar } from "@/components/sidebar";
import { UserMenu } from "@/components/user-menu";
import { navigation } from "@/lib/navigation";

export function AppShell({
  children,
  email,
  fullName,
}: {
  children: React.ReactNode;
  email: string;
  fullName: string | null;
}) {
  const pathname = usePathname();
  const current = navigation.find((n) => n.href === pathname);

  return (
    <div className="relative min-h-screen">
      <AppSidebar />
      <MobileSidebar email={email} fullName={fullName} />

      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Desktop top bar */}
        <header className="sticky top-0 z-20 hidden h-16 items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-bg-subtle)]/80 px-8 backdrop-blur lg:flex">
          <p className="text-sm text-[var(--color-text-secondary)]">
            {current?.title ?? "Workspace"}
          </p>
          <div className="w-56">
            <UserMenu email={email} fullName={fullName} />
          </div>
        </header>

        {/* Spacer for the fixed mobile top bar */}
        <div className="h-14 lg:hidden" aria-hidden />

        <main className="flex-1 px-4 pb-10 pt-6 sm:px-8 sm:pt-8">{children}</main>
      </div>
    </div>
  );
}
