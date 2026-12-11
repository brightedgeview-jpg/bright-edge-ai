import { CircleAlert, ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * Honest setup notice shown where a feature depends on an external service
 * that has not been configured yet. Never fakes functionality.
 */
export function SetupNotice({
  service,
  message,
  setupHref = "/app/settings?tab=integrations",
  className,
}: {
  service: string;
  message: string;
  setupHref?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col gap-4 rounded-xl border border-dashed border-[var(--color-border-strong)] bg-[var(--color-surface)]/50 p-6 sm:flex-row sm:items-center sm:justify-between",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <CircleAlert className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-warning)]" />
        <div>
          <p className="text-sm font-medium text-[var(--color-text-primary)]">
            {service} is not configured yet
          </p>
          <p className="mt-1 text-sm leading-relaxed text-[var(--color-text-secondary)]">
            {message}
          </p>
        </div>
      </div>
      <Link
        href={setupHref}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-border-strong)] px-3.5 py-2 text-sm font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)]"
      >
        Go to Settings
        <ArrowRight className="h-3.5 w-3.5" />
      </Link>
    </div>
  );
}
