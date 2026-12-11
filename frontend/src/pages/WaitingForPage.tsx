import { useState } from "react";
import { useWaitingFor, useCreateWaitingFor, useResolveWaitingFor, useRemoveWaitingFor, useUpdateWaitingFor } from "../hooks/useWaitingFor";
import Modal from "../components/ui/Modal";
import IDChip from "../components/ui/IDChip";
import WaitingForForm from "../components/forms/WaitingForForm";
import type { WaitingFor } from "../types";

export default function WaitingForPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<WaitingFor | null>(null);
  const [activeTag, setActiveTag] = useState<string | null>(null);

  const { data: items = [], isLoading } = useWaitingFor({});
  const create = useCreateWaitingFor();
  const resolve = useResolveWaitingFor();
  const remove = useRemoveWaitingFor();
  const update = useUpdateWaitingFor();

  const allTags = [...new Set(items.flatMap((w) => w.tags))].sort();
  const visible = activeTag ? items.filter((w) => w.tags.includes(activeTag)) : items;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-100">Waiting For</h1>
        <button onClick={() => setShowCreate(true)} className="btn-primary">+ New</button>
      </div>

      {allTags.length > 0 && (
        <div className="flex gap-1.5 flex-wrap">
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => setActiveTag(activeTag === tag ? null : tag)}
              className={`text-xs px-2 py-0.5 rounded-full border transition-colors ${
                activeTag === tag
                  ? "bg-violet-700 border-violet-500 text-white"
                  : "border-gray-700 text-gray-400 hover:border-violet-500 hover:text-violet-300"
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <p className="text-gray-500">Loading...</p>
      ) : (
        <div className="space-y-2">
          {visible.map((w) => (
            <div key={w.id} className="card flex items-start gap-3">
              <IDChip id={w.id} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-200">{w.description}</p>
                <div className="flex gap-3 mt-1 flex-wrap">
                  <span className="text-xs text-amber-400">Waiting on: {w.who.join(", ")}</span>
                  {w.project_ids.map((pid) => (
                    <span key={pid} className="text-xs text-blue-400">{pid}</span>
                  ))}
                </div>
                {w.tags.length > 0 && (
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {w.tags.map((tag) => (
                      <button
                        key={tag}
                        onClick={() => setActiveTag(activeTag === tag ? null : tag)}
                        className={`text-xs px-1.5 py-0.5 rounded-full border transition-colors ${
                          activeTag === tag
                            ? "bg-violet-700 border-violet-500 text-white"
                            : "border-gray-700 text-violet-400 hover:border-violet-500"
                        }`}
                      >
                        #{tag}
                      </button>
                    ))}
                  </div>
                )}
                {w.notes.length > 0 && (
                  <ul className="mt-1 space-y-0.5">
                    {w.notes.map((n, i) => (
                      <li key={i} className="text-xs text-gray-500">• {n}</li>
                    ))}
                  </ul>
                )}
                {w.linked_note_ids.length > 0 && (
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {w.linked_note_ids.map((nid) => (
                      <span key={nid} className="text-xs font-mono px-1.5 py-0.5 bg-purple-900/30 text-purple-400 rounded">{nid}</span>
                    ))}
                  </div>
                )}
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <button onClick={() => resolve.mutate(w.id)} className="btn-ghost text-xs text-green-400">Received</button>
                <button onClick={() => setEditing(w)} className="btn-ghost text-xs">Edit</button>
                <button onClick={() => remove.mutate(w.id)} className="btn-ghost text-xs text-red-400">Remove</button>
              </div>
            </div>
          ))}
          {visible.length === 0 && (
            <p className="text-gray-600 italic">
              {activeTag ? `No items tagged #${activeTag}.` : "Nothing waiting."}
            </p>
          )}
        </div>
      )}

      {showCreate && (
        <Modal title="New Waiting For" onClose={() => setShowCreate(false)}>
          <WaitingForForm
            onSubmit={(data) => create.mutate(data as Partial<WaitingFor>, { onSuccess: () => setShowCreate(false) })}
            onCancel={() => setShowCreate(false)}
            isLoading={create.isPending}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit Waiting For" onClose={() => setEditing(null)}>
          <WaitingForForm
            defaultValues={editing}
            onSubmit={(data) => update.mutate({ id: editing.id, data }, { onSuccess: () => setEditing(null) })}
            onCancel={() => setEditing(null)}
            isLoading={update.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
