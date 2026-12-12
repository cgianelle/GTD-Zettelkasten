import { useState } from "react";
import { useActions, useCreateAction, useCompleteAction, useRemoveAction, useUpdateAction } from "../hooks/useActions";
import Modal from "../components/ui/Modal";
import TagFilterBar, { TagChip } from "../components/ui/TagFilterBar";
import { useTagFilter } from "../hooks/useTagFilter";
import Badge from "../components/ui/Badge";
import IDChip from "../components/ui/IDChip";
import ActionForm from "../components/forms/ActionForm";
import type { NextAction } from "../types";

export default function ActionsPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<NextAction | null>(null);

  const { data: actions = [], isLoading } = useActions({});
  const createAction = useCreateAction();
  const completeAction = useCompleteAction();
  const removeAction = useRemoveAction();
  const updateAction = useUpdateAction();

  const { allTags, visible, activeTag, setActiveTag, toggleTag } = useTagFilter(actions);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-100">Next Actions</h1>
        <button onClick={() => setShowCreate(true)} data-testid="new-action" className="btn-primary">+ New Action</button>
      </div>

      <TagFilterBar tags={allTags} activeTag={activeTag} onChange={setActiveTag} />

      {isLoading ? (
        <p className="text-gray-500">Loading...</p>
      ) : (
        <div className="space-y-2">
          {visible.map((a) => (
            <div key={a.id} data-testid="action-row" data-id={a.id} className="card flex items-start gap-3">
              <div className="flex-shrink-0 pt-0.5">
                <button
                  onClick={() => completeAction.mutate(a.id)}
                  className="w-4 h-4 rounded border border-gray-600 hover:border-green-500 hover:bg-green-900/20 transition-colors"
                  title="Mark complete"
                />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-start gap-2 flex-wrap">
                  <IDChip id={a.id} />
                  <p className="text-sm text-gray-200 flex-1">{a.description}</p>
                </div>
                <div className="flex gap-3 mt-1.5 flex-wrap">
                  {a.project_ids.map((pid) => (
                    <span key={pid} className="text-xs text-blue-400">{pid}</span>
                  ))}
                  {a.deadline && <span className="text-xs text-amber-400">Due: {a.deadline}</span>}
                  {a.delegates.length > 0 && (
                    <span className="text-xs text-gray-500">{a.delegates.join(", ")}</span>
                  )}
                </div>
                {a.tags.length > 0 && (
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {a.tags.map((tag) => (
                      <TagChip key={tag} tag={tag} active={activeTag === tag} onToggle={() => toggleTag(tag)} />
                    ))}
                  </div>
                )}
                {a.notes.length > 0 && (
                  <ul className="mt-1 space-y-0.5">
                    {a.notes.map((n, i) => (
                      <li key={i} className="text-xs text-gray-500">• {n}</li>
                    ))}
                  </ul>
                )}
                {a.linked_note_ids.length > 0 && (
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {a.linked_note_ids.map((nid) => (
                      <span key={nid} className="text-xs font-mono px-1.5 py-0.5 bg-purple-900/30 text-purple-400 rounded">{nid}</span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <button onClick={() => setEditing(a)} className="btn-ghost text-xs">Edit</button>
                <button onClick={() => removeAction.mutate(a.id)} className="btn-ghost text-xs text-red-400">Remove</button>
              </div>
            </div>
          ))}
          {visible.length === 0 && (
            <p className="text-gray-600 italic">
              {activeTag ? `No actions tagged "${activeTag}".` : "No open actions."}
            </p>
          )}
        </div>
      )}

      {showCreate && (
        <Modal title="New Action" onClose={() => setShowCreate(false)}>
          <ActionForm
            onSubmit={(data) => createAction.mutate(data as Partial<NextAction>, { onSuccess: () => setShowCreate(false) })}
            onCancel={() => setShowCreate(false)}
            isLoading={createAction.isPending}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit Action" onClose={() => setEditing(null)}>
          <ActionForm
            defaultValues={editing}
            onSubmit={(data) => updateAction.mutate({ id: editing.id, data }, { onSuccess: () => setEditing(null) })}
            onCancel={() => setEditing(null)}
            isLoading={updateAction.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
