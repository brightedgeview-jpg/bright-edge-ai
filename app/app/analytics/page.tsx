import { BarChart3 } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Analytics" };

export default function AnalyticsPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Analytics"
        description="Performance metrics across your workspace — outreach conversion, website traffic, revenue trends."
      />

      <EmptyState
        icon={BarChart3}
        title="No data to analyse yet"
        description="Metrics appear as you use the workspace. Charts and trend reporting arrive in Phase 07."
      />
    </div>
  );
}
