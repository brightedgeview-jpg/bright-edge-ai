import { Suspense } from "react";
import { AuthForm } from "@/components/auth/auth-form";
import { Logo } from "@/components/logo";
import Link from "next/link";

export default function RegisterPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center p-6">
      <div className="mb-8">
        <Logo />
      </div>
      <div className="w-full max-w-sm space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold text-[var(--color-text-primary)]">
            Create your workspace
          </h1>
          <p className="text-sm text-[var(--color-text-secondary)]">
            Get started with your free trial
          </p>
        </div>
        <Suspense fallback={<div className="text-center text-sm text-[var(--color-text-muted)]">Loading…</div>}>
          <AuthForm type="register" />
        </Suspense>
        <p className="text-center text-sm text-[var(--color-text-muted)]">
          Already have an account?{" "}
          <Link href="/login" className="text-[var(--color-accent)] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
