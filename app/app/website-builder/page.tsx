import { Globe } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { SetupNotice } from "@/components/setup-notice";
import { isFreellmConfigured } from "@/lib/config";

export const metadata = { title: "AI Website Builder" };

export default function WebsiteBuilderPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="AI Website Builder"
        description="Generate complete, industry-matched client websites from a short brief — copy, structure, imagery and styling."
      />

      {!isFreellmConfigured && (
        <SetupNotice
          service="FreeLLMAPI"
          message="Website generation is powered by the FreeLLMAPI gateway. Add your FREELLMAPI_API_KEY to the environment to enable it."
        />
      )}

      <EmptyState
        icon={Globe}
        title="No websites yet"
        description="Once the AI gateway is connected, you'll generate your first client website here. The generation pipeline arrives in Phase 02."
      />
    </div>
  );
}
