import Link from "next/link";
import { Logo } from "@/components/logo";
import { Zap, Globe, Users, Send } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/config";
import { AuthForm } from "@/components/auth/auth-form";

const highlights = [
  {
    icon: Globe,
    title: "Websites that sell",
    text: "AI generates complete, industry-matched client websites in minutes — not templates that look like everyone else's.",
  },
  {
    icon: Users,
    title: "Pipeline in one place",
    text: "Every lead, project and customer tracked in a CRM built for agencies and independent operators.",
  },
  {
    icon: Send,
    title: "Outreach on autopilot",
    text: "Find businesses that need you, verify contacts, and run personalised sequences with a manual approval gate.",
  },
];

export default function LandingPage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden">
      {/* Ambient glow */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background:radial-gradient(ellipse_60%_40%_at_50%_-10%,rgba(59,130,246,0.14),transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background:radial-gradient(ellipse_40%_30%_at_85%_110%,rgba(37,99,235,0.08),transparent_70%)]"
      />

      <header className="relative z-10 flex items-center justify-between px-6 py-5 sm:px-10">
        <Logo />
        <Link
          href="/login"
          className="inline-flex h-9 items-center rounded-lg border border-[var(--color-border-strong)] px-4 text-sm font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)]"
        >
          Sign in
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 flex-col items-center px-6 pb-20 pt-14 sm:pt-24">
        <div className="flex max-w-3xl flex-col items-center text-center">
          <span className="mb-6 inline-flex items-center gap-2 rounded-full border border-[var(--color-border)] bg-[var(--color-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--color-text-secondary)]">
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
            FreeLLMAPI powered · 300+ free model endpoints
          </span>

          <h1 className="text-balance text-4xl font-semibold leading-[1.1] tracking-tight text-[var(--color-text-primary)] sm:text-6xl">
            Grow your business with
            <span className="block bg-gradient-to-r from-blue-400 via-blue-500 to-cyan-400 bg-clip-text text-transparent">
              an edge that sells
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-pretty text-base leading-relaxed text-[var(--color-text-secondary)] sm:text-lg">
            Bright Edge AI builds client websites, manages your pipeline and
            runs outreach — so you can focus on closing the work, not chasing
            the leads.
          </p>

          <div className="mt-9 flex flex-col items-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[var(--color-accent)] px-6 text-sm font-semibold text-white shadow-[0_0_0_1px_rgba(59,130,246,0.4),0_8px_24px_-4px_var(--color-accent-glow)] transition-all hover:bg-[var(--color-accent-hover)] active:scale-[0.98] sm:w-auto"
            >
              <Zap className="h-4 w-4" fill="currentColor" />
              Get started free
            </Link>
            <Link
              href="/login"
              className="inline-flex h-11 w-full items-center justify-center rounded-lg border border-[var(--color-border-strong)] px-6 text-sm font-medium text-[var(--color-text-primary)] transition-colors hover:bg-[var(--color-surface-hover)] sm:w-auto"
            >
              Sign in to existing workspace
            </Link>
          </div>

          {isSupabaseConfigured ? (
            <p className="mt-4 text-xs text-[var(--color-text-muted)]">
              No credit card required · Create your workspace in seconds
            </p>
          ) : (
            <p className="mt-4 max-w-md text-xs leading-relaxed text-amber-400/90">
              Note: authentication is not configured on this deployment yet.
              Sign-in will remain disabled until Supabase credentials are set
              in the environment (see{" "}
              <code className="rounded bg-[var(--color-surface-raised)] px-1 py-0.5">
                .env.example
              </code>
              ).
            </p>
          )}
        </div>

        <div className="mt-20 grid w-full max-w-5xl gap-4 sm:grid-cols-3">
          {highlights.map((h) => (
            <div
              key={h.title}
              className="group rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)]/70 p-6 backdrop-blur-sm transition-colors hover:border-[var(--color-border-strong)]"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--color-accent-soft)] transition-transform duration-200 group-hover:scale-105">
                <h.icon className="h-5 w-5 text-[var(--color-accent)]" />
              </div>
              <h3 className="mt-4 text-sm font-semibold text-[var(--color-text-primary)]">
                {h.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[var(--color-text-secondary)]">
                {h.text}
              </p>
            </div>
          ))}
        </div>
      </main>

      <footer className="relative z-10 border-t border-[var(--color-border)] px-6 py-6 sm:px-10">
        <p className="text-center text-xs text-[var(--color-text-muted)]">
          © 2026 Bright Edge AI · Built on Next.js, Supabase & FreeLLMAPI
        </p>
      </footer>
    </div>
  );
}
