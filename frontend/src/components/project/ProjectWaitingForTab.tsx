import { useState } from "react";
import { useWaitingFor, useCreateWaitingFor, useUpdateWaitingFor, useResolveWaitingFor } from "../../hooks/useWaitingFor";
import { useTagFilter } from "../../hooks/useTagFilter";
import { omit } from "../../utils/omit";
import Modal from "../ui/Modal";
import IDChip from "../ui/IDChip";
import ListCard, { CardActivator, CardAction } from "../ui/ListCard";
import TagFilterBar, { TagChip } from "../ui/TagFilterBar";
import WaitingForForm from "../forms/WaitingForForm";
import type { WaitingFor } from "../../types";

export default function ProjectWaitingForTab({ projectId }: { projectId: string }) {
  const { data: waitingFor = [] } = useWaitingFor({ project_id: projectId });
  const { allTags, visible, activeTag, setActiveTag, toggleTag } = useTagFilter(waitingFor);
  const createWF = useCreateWaitingFor();
  const updateWF = useUpdateWaitingFor();
  const resolveWF = useResolveWaitingFor();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<WaitingFor | null>(null);

  return (
    <div className="space-y-2" data-testid="project-waiting-for-tab">
      <button type="button" onClick={() => setCreating(true)} data-testid="add-waiting-for" className="btn-secondary text-xs mb-2">
        + Add Waiting For
      </button>
      <TagFilterBar tags={allTags} activeTag={activeTag} onChange={setActiveTag} />
      {visible.map((w) => (
        <ListCard key={w.id} entityId={w.id} testId="waiting-for-row" className="flex items-start gap-3">
          <CardAction><IDChip id={w.id} clickable={false} /></CardAction>
          <div className="flex-1 min-w-0">
            <CardActivator onActivate={() => setEditing(w)} className="text-sm text-gray-200">
              {w.description}
            </CardActivator>
            <div className="flex gap-2 mt-1 flex-wrap">
              <span className="text-xs text-gray-500">Waiting on: {w.who.join(", ")}</span>
              {w.tags.map((tag) => (
                <CardAction key={tag}>
                  <TagChip tag={tag} active={activeTag === tag} onToggle={() => toggleTag(tag)} />
                </CardAction>
              ))}
            </div>
          </div>
          <CardAction>
            <button
              type="button"
              onClick={() => resolveWF.mutate(w.id)}
              data-testid="resolve-waiting-for"
              className="text-xs text-green-400 hover:text-green-300 flex-shrink-0"
            >
              Received
            </button>
          </CardAction>
        </ListCard>
      ))}
      {visible.length === 0 && (
        <p className="text-gray-600 text-sm italic">
          {activeTag ? `No items tagged "${activeTag}".` : "Nothing waiting."}
        </p>
      )}

      {creating && (
        <Modal title="New Waiting For" onClose={() => setCreating(false)}>
          <WaitingForForm
            defaultValues={{ project_ids: [projectId] }}
            onSubmit={(data) => createWF.mutate(data, { onSuccess: () => setCreating(false) })}
            onCancel={() => setCreating(false)}
            isLoading={createWF.isPending}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit Waiting For" onClose={() => setEditing(null)}>
          <WaitingForForm
            defaultValues={editing}
            onSubmit={(data) =>
              updateWF.mutate(
                { id: editing.id, data: omit(data, "id", "created_at", "resolved_at", "status") },
                { onSuccess: () => setEditing(null) }
              )
            }
            onCancel={() => setEditing(null)}
            isLoading={updateWF.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
