import { Settings as SettingsIcon, ExternalLink, CheckCircle2, Circle } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { integrations } from "@/lib/config";
import { AiModelManager } from "@/components/settings/ai-model-manager";

export const metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <PageHeader
        title="Settings"
        description="Account details and integration configuration. Each integration activates independently."
      />

      {/* Integrations */}
      <Card>
        <CardHeader>
          <CardTitle>Integrations</CardTitle>
          <CardDescription>
            External services power the platform's features. Configure them via
            environment variables — see{" "}
            <code className="rounded bg-[var(--color-bg-subtle)] px-1.5 py-0.5 text-xs">
              .env.example
            </code>{" "}
            in the project root.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-1">
          {integrations.map((integration, index) => (
            <div key={integration.id}>
              {index > 0 && <Separator className="my-4" />}
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2.5">
                    {integration.configured ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-[var(--color-text-muted)]" />
                    )}
                    <p className="text-sm font-medium text-[var(--color-text-primary)]">
                      {integration.name}
                    </p>
                    <Badge variant={integration.configured ? "success" : "outline"}>
                      {integration.configured ? "Connected" : "Not configured"}
                    </Badge>
                  </div>
                  <p className="pl-[26px] text-sm leading-relaxed text-[var(--color-text-secondary)]">
                    {integration.description}
                  </p>
                  <p className="pl-[26px] text-xs text-[var(--color-text-muted)]">
                    Required for: {integration.requiredFor}
                  </p>
                </div>
                <a
                  href={integration.setupUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[var(--color-border)] px-3 py-1.5 text-xs font-medium text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-border-strong)] hover:text-[var(--color-text-primary)]"
                >
                  Console
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* AI Model Manager (client component) */}
      <AiModelManager />

      {/* Workspace info */}
      <Card>
        <CardHeader>
          <CardTitle>Workspace</CardTitle>
          <CardDescription>General information about this deployment.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--color-text-secondary)]">Plan</span>
            <Badge variant="accent">Free workspace</Badge>
          </div>
          <Separator />
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--color-text-secondary)]">AI gateway</span>
            <span className="font-mono text-xs text-[var(--color-text-muted)]">
              FreeLLMAPI · OpenAI-compatible
            </span>
          </div>
          <Separator />
          <div className="flex items-center justify-between text-sm">
            <span className="text-[var(--color-text-secondary)]">Support</span>
            <span className="text-[var(--color-text-muted)]">
              Architecture docs in project root (ARCHITECTURE.md)
            </span>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
