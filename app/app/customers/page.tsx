import { UserRound } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Customers" };

export default function CustomersPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Customers"
        description="Manage active customer accounts — converted leads become customers with their own workspace records."
      />

      <EmptyState
        icon={UserRound}
        title="No customers yet"
        description="Convert a qualified lead in the CRM to create your first customer account."
      />
    </div>
  );
}
