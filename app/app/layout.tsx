import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";
import { createClient } from "@/lib/supabase/server";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { session },
  } = supabase ? await supabase.auth.getSession() : { data: { session: null } };

  if (!session) {
    redirect("/login?next=/app");
  }

  return (
    <AppShell email={session.user.email ?? ""} fullName={session.user.user_metadata?.full_name ?? null}>
      {children}
    </AppShell>
  );
}
