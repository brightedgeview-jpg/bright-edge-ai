import { MapPin } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Business Finder" };

export default function BusinessFinderPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Business Finder"
        description="Discover local businesses missing a modern web presence — scored by fit, with verified contact details."
      />

      <EmptyState
        icon={MapPin}
        title="No saved businesses yet"
        description="Business discovery searches arrive in Phase 04. Saved businesses will appear here."
      />
    </div>
  );
}
