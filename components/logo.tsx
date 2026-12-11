import Link from "next/link";
import { Zap } from "lucide-react";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/app"
      className={cn("flex items-center gap-2.5 group", className)}
      aria-label="Bright Edge AI home"
    >
      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-700 shadow-[0_0_16px_var(--color-accent-glow)] transition-transform duration-200 group-hover:scale-105">
        <Zap className="h-4.5 w-4.5 text-white" strokeWidth={2.5} fill="currentColor" />
      </span>
      <span className="flex flex-col leading-none">
        <span className="text-[15px] font-semibold tracking-tight text-[var(--color-text-primary)]">
          Bright Edge
        </span>
        <span className="text-[10px] font-medium tracking-[0.18em] text-[var(--color-text-muted)] uppercase">
          AI Platform
        </span>
      </span>
    </Link>
  );
}
