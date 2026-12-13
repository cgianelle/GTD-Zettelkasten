import { useState } from "react";
import { useParams } from "react-router-dom";
import { useProject, useUpdateProject } from "../hooks/useProjects";
import { useActions } from "../hooks/useActions";
import { useWaitingFor } from "../hooks/useWaitingFor";
import { useNotes } from "../hooks/useNotes";
import { useAgenda } from "../hooks/useAgenda";
import { useIssues } from "../hooks/useIssues";
import Modal from "../components/ui/Modal";
import Tabs from "../components/ui/Tabs";
import ProjectForm from "../components/forms/ProjectForm";
import ProjectHeader from "../components/project/ProjectHeader";
import ProjectMeta from "../components/project/ProjectMeta";
import ProjectActionsTab from "../components/project/ProjectActionsTab";
import ProjectWaitingForTab from "../components/project/ProjectWaitingForTab";
import ProjectNotesTab from "../components/project/ProjectNotesTab";
import ProjectAgendaTab from "../components/project/ProjectAgendaTab";
import ProjectIssuesTab from "../components/project/ProjectIssuesTab";
import { omit } from "../utils/omit";

type TabId = "actions" | "waiting-for" | "notes" | "agenda" | "issues";

/** Tab labels show live counts; the queries share their cache entries with the tab bodies. */
function useTabCounts(projectId: string) {
  const { data: actions = [] } = useActions({ project_id: projectId, include_done: false });
  const { data: waitingFor = [] } = useWaitingFor({ project_id: projectId });
  const { data: notes = [] } = useNotes({ reference_id: projectId });
  const { data: agenda = [] } = useAgenda({ project_id: projectId });
  const { data: issues = [] } = useIssues({ project_id: projectId });
  return {
    actions: actions.length,
    "waiting-for": waitingFor.length,
    notes: notes.length,
    agenda: agenda.length,
    issues: issues.length,
  };
}

export default function ProjectDetailPage() {
  const { id = "" } = useParams<{ id: string }>();
  const [activeTab, setActiveTab] = useState<TabId>("actions");
  const [editing, setEditing] = useState(false);

  const { data: project, isLoading } = useProject(id);
  const updateProject = useUpdateProject();
  const counts = useTabCounts(id);

  if (isLoading) return <p className="text-gray-500">Loading...</p>;
  if (!project) return <p className="text-red-400">Project not found.</p>;

  const tabs: { id: TabId; label: string }[] = [
    { id: "actions", label: `Actions (${counts.actions})` },
    { id: "waiting-for", label: `Waiting For (${counts["waiting-for"]})` },
    { id: "notes", label: `Notes (${counts.notes})` },
    { id: "agenda", label: `Agenda (${counts.agenda})` },
    { id: "issues", label: `Issues (${counts.issues})` },
  ];

  return (
    <div className="space-y-6 max-w-4xl" data-testid="project-detail" data-id={project.id}>
      <ProjectHeader project={project} onEdit={() => setEditing(true)} />
      <ProjectMeta project={project} />

      <Tabs tabs={tabs} active={activeTab} onChange={setActiveTab} label="Project contents">
        {activeTab === "actions" && <ProjectActionsTab projectId={project.id} />}
        {activeTab === "waiting-for" && <ProjectWaitingForTab projectId={project.id} />}
        {activeTab === "notes" && <ProjectNotesTab projectId={project.id} />}
        {activeTab === "agenda" && <ProjectAgendaTab projectId={project.id} />}
        {activeTab === "issues" && <ProjectIssuesTab projectId={project.id} />}
      </Tabs>

      {editing && (
        <Modal title="Edit Project" onClose={() => setEditing(false)}>
          <ProjectForm
            defaultValues={project}
            onSubmit={(data) =>
              updateProject.mutate(
                { id: project.id, data: omit(data, "id", "created_at", "archived_at", "item_type") },
                { onSuccess: () => setEditing(false) }
              )
            }
            onCancel={() => setEditing(false)}
            isLoading={updateProject.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
