import { Zap } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Automation Centre" };

export default function AutomationPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Automation Centre"
        description="Background workflows and scheduled jobs — website refreshes, lead re-scoring, follow-up sequences."
      />

      <EmptyState
        icon={Zap}
        title="No automations yet"
        description="Workflow automation arrives in Phase 05. Scheduled jobs and their run history will live here."
      />
    </div>
  );
}
