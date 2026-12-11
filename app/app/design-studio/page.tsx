import { Palette } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";
import { isFreellmConfigured } from "@/lib/config";
import { SetupNotice } from "@/components/setup-notice";

export const metadata = { title: "Design Studio" };

export default function DesignStudioPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Design Studio"
        description="Refine generated designs section by section — adjust copy, swap imagery, tweak palettes and iterate with AI assistance."
      />

      {!isFreellmConfigured && (
        <SetupNotice
          service="FreeLLMAPI"
          message="AI-assisted design iteration requires the FreeLLMAPI gateway. Configure it in Settings → Integrations."
        />
      )}

      <EmptyState
        icon={Palette}
        title="Nothing to refine yet"
        description="Generate a website in the AI Website Builder first — then it appears here for editing and version history."
      />
    </div>
  );
}
