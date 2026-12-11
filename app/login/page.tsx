import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { Logo } from "@/components/logo";
import Link from "next/link";

export default function LoginPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold text-[var(--color-text-primary)]">
            Welcome back
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Sign in to your workspace
          </p>
        </div>
        <Suspense fallback={<div className="text-center text-sm text-[var(--color-text-muted)]">Loading…</div>}>
          <AuthForm type="login" />
        </Suspense>
        <p className="text-center text-sm text-[var(--color-text-muted)]">
          Don't have an account?{" "}
          <Link href="/register" className="text-[var(--color-accent)] hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  );
}
