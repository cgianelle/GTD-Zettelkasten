import { useState } from "react";
import { useSomeday, useCreateSomeday, useUpdateSomeday, useRemoveSomeday, usePromoteSomeday } from "../hooks/useSomeday";
import { useNotes, useCreateNote, useUpdateNote, useDeleteNote } from "../hooks/useNotes";
import { useProjects } from "../hooks/useProjects";
import Modal from "../components/ui/Modal";
import IDChip from "../components/ui/IDChip";
import CopyButton from "../components/ui/CopyButton";
import SomedayForm from "../components/forms/SomedayForm";
import NoteForm from "../components/forms/NoteForm";
import MarkdownContent from "../components/ui/MarkdownContent";
import type { Someday, Note } from "../types";

function NotesList({ itemId }: { itemId: string }) {
  const [showAdd, setShowAdd] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const { data: notes = [] } = useNotes({ reference_id: itemId });
  const createNote = useCreateNote();
  const updateNote = useUpdateNote();
  const deleteNote = useDeleteNote();

  return (
    <div className="mt-3 border-t border-gray-800 pt-3 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-gray-500">Notes ({notes.length})</span>
        <button onClick={() => setShowAdd(true)} className="text-xs text-blue-400 hover:text-blue-300">+ Add Note</button>
      </div>

      {notes.map((n) => (
        <div
          key={n.id}
          className="bg-gray-800/50 rounded p-2 cursor-pointer hover:bg-gray-800 transition-colors"
          onClick={() => setEditingNote(n)}
        >
          <div className="flex items-center gap-2 mb-1">
            <IDChip id={n.id} clickable={false} />
            <span className="text-xs text-gray-500">{n.date}</span>
            {n.tags.map((t) => (
              <span key={t} className="text-xs bg-purple-900/40 text-purple-300 px-1.5 py-0.5 rounded">{t}</span>
            ))}
            <div className="ml-auto flex items-center gap-2">
              <CopyButton text={n.details} />
              <button
                onClick={(e) => { e.stopPropagation(); deleteNote.mutate(n.id); }}
                className="text-xs text-gray-600 hover:text-red-400 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
          <MarkdownContent content={n.details} className="text-xs line-clamp-2" />
        </div>
      ))}

      {showAdd && (
        <Modal title="New Note" onClose={() => setShowAdd(false)} wide>
          <NoteForm
            defaultValues={{ reference_ids: [itemId] }}
            onSubmit={(data) => createNote.mutate(data as Partial<Note>, { onSuccess: () => setShowAdd(false) })}
            onCancel={() => setShowAdd(false)}
            isLoading={createNote.isPending}
          />
        </Modal>
      )}
      {editingNote && (
        <Modal title="Edit Note" onClose={() => setEditingNote(null)} wide>
          <NoteForm
            defaultValues={editingNote}
            onSubmit={({ id: _id, created_at: _ca, date: _d, ...data }) =>
              updateNote.mutate({ id: editingNote.id, data }, { onSuccess: () => setEditingNote(null) })
            }
            onCancel={() => setEditingNote(null)}
            isLoading={updateNote.isPending}
          />
        </Modal>
      )}
    </div>
  );
}

export default function SomedayPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Someday | null>(null);

  const { data: items = [], isLoading } = useSomeday({});
  const { data: projects = [] } = useProjects();
  const projectMap = Object.fromEntries(projects.map((p) => [p.id, p.name ?? p.objective]));
  const create = useCreateSomeday();
  const update = useUpdateSomeday();
  const remove = useRemoveSomeday();
  const promote = usePromoteSomeday();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-100">Someday / Maybe</h1>
          <p className="text-xs text-gray-500 mt-0.5">Ideas and projects that aren't active yet</p>
        </div>
        <button onClick={() => setShowCreate(true)} data-testid="new-someday" className="btn-primary">+ New Idea</button>
      </div>

      {isLoading ? (
        <p className="text-gray-500">Loading...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((item) => (
            <div key={item.id} data-testid="someday-row" data-id={item.id} className="card space-y-3">
              <div className="flex items-center gap-2">
                <IDChip id={item.id} />
              </div>
              <p className="text-sm text-gray-200">{item.objective}</p>
              {item.project_ids && item.project_ids.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {item.project_ids.map((pid) => (
                    <span key={pid} className="flex items-center gap-1">
                      <IDChip id={pid} />
                      {projectMap[pid] && (
                        <span className="text-xs text-gray-400">{projectMap[pid]}</span>
                      )}
                    </span>
                  ))}
                </div>
              )}
              {item.links.length > 0 && (
                <div className="space-y-1">
                  {item.links.map((link, i) => (
                    <a
                      key={i}
                      href={link.startsWith("http") ? link : undefined}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block text-xs text-blue-400 hover:underline truncate"
                    >
                      {link}
                    </a>
                  ))}
                </div>
              )}
              <div className="flex gap-2 pt-1">
                <button onClick={() => setEditing(item)} className="btn-secondary text-xs">Edit</button>
                <button onClick={() => promote.mutate(item.id)} className="btn-primary text-xs">→ Promote to Project</button>
                <button onClick={() => remove.mutate(item.id)} className="btn-ghost text-xs text-red-400">Remove</button>
              </div>
              <NotesList itemId={item.id} />
            </div>
          ))}
          {items.length === 0 && <p className="text-gray-600 italic col-span-2">No someday items.</p>}
        </div>
      )}

      {showCreate && (
        <Modal title="New Someday Item" onClose={() => setShowCreate(false)}>
          <SomedayForm
            onSubmit={(data) => create.mutate(data as Partial<Someday>, { onSuccess: () => setShowCreate(false) })}
            onCancel={() => setShowCreate(false)}
            isLoading={create.isPending}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit Someday Item" onClose={() => setEditing(null)}>
          <SomedayForm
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
