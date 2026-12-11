import { FolderKanban } from "lucide-react";
import { PageHeader } from "@/components/page-header";
import { EmptyState } from "@/components/empty-state";

export const metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8">
      <PageHeader
        title="Projects"
        description="Organize client work into projects — each project ties together websites, tasks and deliverables."
      />

      <EmptyState
        icon={FolderKanban}
        title="No projects yet"
        description="Create your first project to start tracking client work. Project management arrives with database connectivity."
      />
    </div>
  );
}
