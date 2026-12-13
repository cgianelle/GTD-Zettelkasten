import { useState } from "react";
import { useIssues, useCreateIssue, useUpdateIssue, useDeleteIssue } from "../../hooks/useIssues";
import { omit } from "../../utils/omit";
import Modal from "../ui/Modal";
import IDChip from "../ui/IDChip";
import ListCard, { CardActivator, CardAction } from "../ui/ListCard";
import IssueForm from "../forms/IssueForm";
import type { Issue, IssueStatus } from "../../types";

const STATUS_ORDER: IssueStatus[] = ["backlog", "todo", "in-progress", "in-review", "done"];
const STATUS_COLORS: Record<IssueStatus, string> = {
  backlog: "border-gray-600 text-gray-400",
  todo: "border-blue-700 text-blue-400",
  "in-progress": "border-amber-600 text-amber-400",
  "in-review": "border-purple-600 text-purple-400",
  done: "border-green-700 text-green-400",
};

export default function ProjectIssuesTab({ projectId }: { projectId: string }) {
  const { data: issues = [] } = useIssues({ project_id: projectId });
  const createIssue = useCreateIssue();
  const updateIssue = useUpdateIssue();
  const deleteIssue = useDeleteIssue();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Issue | null>(null);

  return (
    <div className="space-y-3" data-testid="project-issues-tab">
      <button type="button" onClick={() => setCreating(true)} data-testid="add-issue" className="btn-secondary text-xs">
        + Add Issue
      </button>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {STATUS_ORDER.map((status) => {
          const column = issues.filter((issue) => issue.status === status);
          return (
            <div key={status} className="flex-shrink-0 w-56" data-testid={`issue-column-${status}`}>
              <div className={`border-b-2 pb-1 mb-2 flex items-center justify-between ${STATUS_COLORS[status]}`}>
                <span className="text-xs font-semibold uppercase tracking-wide">{status}</span>
                <span className="text-xs opacity-60">{column.length}</span>
              </div>
              <div className="space-y-2">
                {column.map((issue) => (
                  <ListCard key={issue.id} entityId={issue.id} testId="issue-row" className="p-2 space-y-1">
                    <div className="flex items-start justify-between gap-1">
                      <CardAction><IDChip id={issue.id} clickable={false} /></CardAction>
                      <CardAction>
                        <button
                          type="button"
                          onClick={() => deleteIssue.mutate(issue.id)}
                          aria-label={`Delete issue ${issue.id}`}
                          data-testid="delete-issue"
                          className="text-xs text-gray-600 hover:text-red-400 flex-shrink-0 transition-colors"
                        >
                          <span aria-hidden="true">✕</span>
                        </button>
                      </CardAction>
                    </div>
                    <CardActivator onActivate={() => setEditing(issue)} className="text-xs text-gray-200 leading-snug">
                      {issue.title}
                    </CardActivator>
                    {issue.description && <p className="text-xs text-gray-500 truncate">{issue.description}</p>}
                    <span className="text-xs text-gray-600">P{issue.priority}</span>
                  </ListCard>
                ))}
                {column.length === 0 && <p className="text-xs text-gray-700 italic">Empty</p>}
              </div>
            </div>
          );
        })}
      </div>

      {creating && (
        <Modal title="New Issue" onClose={() => setCreating(false)}>
          <IssueForm
            defaultValues={{ project_id: projectId }}
            hideProjectId
            onSubmit={(data) => createIssue.mutate(data, { onSuccess: () => setCreating(false) })}
            onCancel={() => setCreating(false)}
            isLoading={createIssue.isPending}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit Issue" onClose={() => setEditing(null)}>
          <IssueForm
            defaultValues={editing}
            hideProjectId
            onSubmit={(data) =>
              updateIssue.mutate(
                { id: editing.id, data: omit(data, "id", "owner_id", "created_at", "resolved_at", "project_id") },
                { onSuccess: () => setEditing(null) }
              )
            }
            onCancel={() => setEditing(null)}
            isLoading={updateIssue.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
