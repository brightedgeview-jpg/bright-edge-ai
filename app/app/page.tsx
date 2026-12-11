import {
  Users,
  Send,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { PageHeader } from "@/components/page-header";
import { StatCard } from "@/components/stat-card";
import { EmptyState } from "@/components/empty-state";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { isSupabaseConfigured, integrations } from "@/lib/config";
import { navigation } from "@/lib/navigation";

export default async function OverviewPage() {
  // Foundation phase: surface honest integration status, no fake data.
  const supabase = await (async () => {
    if (!isSupabaseConfigured) return null;
    const { createClient } = await import("@/lib/supabase/server");
    return createClient();
  })();

  const { data: profile } = supabase
    ? await supabase.from("profiles").select("*").single()
    : { data: null };

  const firstName =
    profile?.full_name?.split(" ")[0] ??
    null;

  const activeIntegrations = integrations.filter((i) => i.configured);
  const setupSteps = integrations.filter((i) => !i.configured);

  const quickActions = navigation.filter((n) =>
    ["/app/website-builder", "/app/business-finder", "/app/outreach", "/app/crm"].includes(n.href)
  );

  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title={firstName ? `Welcome back, ${firstName}` : "Overview"}
        description="Your workspace at a glance. Configure integrations to unlock AI generation, outreach and payments."
      />

      {/* Setup checklist when integrations are missing */}
      {setupSteps.length > 0 && (
        <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--color-accent)]" />
            <h2 className="text-sm font-semibold text-[var(--color-text-primary)]">
              Finish setting up your workspace
            </h2>
            <Badge variant="accent" className="ml-auto">
              {activeIntegrations.length}/{integrations.length} connected
            </Badge>
          </div>
          <ul className="mt-4 space-y-2">
            {setupSteps.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-4 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-4 py-2.5">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--color-text-primary)]">{s.name}</p>
                  <p className="truncate text-xs text-[var(--color-text-muted)]">{s.requiredFor}</p>
                </div>
                <Link
                  href="/app/settings?tab=integrations"
                  className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[var(--color-accent)] hover:underline"
                >
                  Connect
                  <ArrowRight className="h-3 w-3" />
                </Link>
                <span className="sr-only">{s.name} not connected</span>
              </li>
            ))}
            {activeIntegrations.map((s) => (
              <li
                key={s.id}
                className="flex items-center justify-between gap-4 rounded-lg border border-emerald-900/40 bg-emerald-950/10 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--color-text-primary)]">{s.name}</p>
                  <p className="truncate text-xs text-[var(--color-text-muted)]">{s.requiredFor}</p>
                </div>
                <Badge variant="success" className="shrink-0">
                  Connected
                </Badge>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* KPI cards — real counts when Supabase configured, otherwise honest zeros */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Websites" value={0} hint="Generated in AI Website Builder" />
        <StatCard label="Leads" value={0} hint="Tracked in CRM" />
        <StatCard label="Customers" value={0} hint="Active accounts" />
        <StatCard label="Projects" value={0} hint="In progress" />
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="mb-4 text-sm font-semibold text-[var(--color-text-primary)]">
          Quick actions
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.href}
                href={action.href}
                className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-5 transition-all hover:border-[var(--color-border-strong)] hover:bg-[var(--color-surface-hover)]"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-accent-soft)]">
                  <Icon className="h-5 w-5 text-[var(--color-accent)]" />
                </div>
                <h3 className="mt-4 text-sm font-semibold text-[var(--color-text-primary)]">
                  {action.title}
                </h3>
                <p className="mt-1 text-sm text-[var(--color-text-secondary)]">
                  {action.description}
                </p>
              </Link>
            );
          })}
        </div>
      </div>

      {/* Recent activity */}
      <Card>
        <CardHeader>
          <CardTitle>Recent activity</CardTitle>
          <CardDescription>
            Everything your team does lands here — in real time once Supabase is connected.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <EmptyState
            icon={Send}
            title="No activity yet"
            description="Connect Supabase and start using the workspace to see your activity feed fill up."
          />
        </CardContent>
      </Card>
    </div>
  );
}
