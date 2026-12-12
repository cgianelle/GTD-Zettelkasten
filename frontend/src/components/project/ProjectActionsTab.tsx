import { useState } from "react";
import { useActions, useCreateAction, useUpdateAction, useCompleteAction } from "../../hooks/useActions";
import { useTagFilter } from "../../hooks/useTagFilter";
import { omit } from "../../utils/omit";
import Modal from "../ui/Modal";
import IDChip from "../ui/IDChip";
import ListCard, { CardActivator, CardAction } from "../ui/ListCard";
import TagFilterBar, { TagChip } from "../ui/TagFilterBar";
import ActionForm from "../forms/ActionForm";
import type { NextAction } from "../../types";

export default function ProjectActionsTab({ projectId }: { projectId: string }) {
  const { data: actions = [] } = useActions({ project_id: projectId, include_done: false });
  const { allTags, visible, activeTag, setActiveTag, toggleTag } = useTagFilter(actions);
  const createAction = useCreateAction();
  const updateAction = useUpdateAction();
  const completeAction = useCompleteAction();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<NextAction | null>(null);

  return (
    <div className="space-y-2" data-testid="project-actions-tab">
      <button type="button" onClick={() => setCreating(true)} data-testid="add-action" className="btn-secondary text-xs mb-2">
        + Add Action
      </button>
      <TagFilterBar tags={allTags} activeTag={activeTag} onChange={setActiveTag} />
      {visible.map((a) => (
        <ListCard key={a.id} entityId={a.id} testId="action-row" className="flex items-start gap-3">
          <CardAction><IDChip id={a.id} clickable={false} /></CardAction>
          <div className="flex-1 min-w-0">
            <CardActivator onActivate={() => setEditing(a)} className="text-sm text-gray-200">
              {a.description}
            </CardActivator>
            <div className="flex gap-2 mt-1 flex-wrap">
              {a.deadline && <span className="text-xs text-amber-400">Due: {a.deadline}</span>}
              {a.delegates.length > 0 && <span className="text-xs text-gray-500">{a.delegates.join(", ")}</span>}
              {a.tags.map((tag) => (
                <CardAction key={tag}>
                  <TagChip tag={tag} active={activeTag === tag} onToggle={() => toggleTag(tag)} />
                </CardAction>
              ))}
            </div>
          </div>
          <CardAction>
            <button
              type="button"
              onClick={() => completeAction.mutate(a.id)}
              data-testid="complete-action"
              className="text-xs text-green-400 hover:text-green-300 flex-shrink-0"
            >
              Complete
            </button>
          </CardAction>
        </ListCard>
      ))}
      {visible.length === 0 && (
        <p className="text-gray-600 text-sm italic">
          {activeTag ? `No actions tagged "${activeTag}".` : "No open actions."}
        </p>
      )}

      {creating && (
        <Modal title="New Action" onClose={() => setCreating(false)}>
          <ActionForm
            defaultValues={{ project_ids: [projectId] }}
            onSubmit={(data) => createAction.mutate(data, { onSuccess: () => setCreating(false) })}
            onCancel={() => setCreating(false)}
            isLoading={createAction.isPending}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit Action" onClose={() => setEditing(null)}>
          <ActionForm
            defaultValues={editing}
            onSubmit={(data) =>
              updateAction.mutate(
                { id: editing.id, data: omit(data, "id", "created_at", "completed_at", "status") },
                { onSuccess: () => setEditing(null) }
              )
            }
            onCancel={() => setEditing(null)}
            isLoading={updateAction.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
