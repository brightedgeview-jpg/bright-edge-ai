import { Send } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Outreach" };

export default function OutreachPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Outreach"
        description="Run personalised email sequences with AI-written copy and a manual approval gate before anything is sent."
      />

      <EmptyState
        icon={Send}
        title="No campaigns yet"
        description="Campaign management and sequence automation arrive in Phase 05. Approved outreach will live here."
      />
    </div>
  );
}
