import { Users } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "CRM" };

export default function CrmPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="CRM"
        description="Track every lead through your pipeline — from first contact to conversion, with scoring and notes."
      />

      <EmptyState
        icon={Users}
        title="No leads yet"
        description="Leads added through Business Finder or manually will appear here, organised by pipeline stage."
      />
    </div>
  );
}
