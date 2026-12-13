import { useState } from "react";
import { useNotes, useCreateNote, useDeleteNote, useUpdateNote } from "../hooks/useNotes";
import Modal from "../components/ui/Modal";
import ConfirmByTypingModal from "../components/ui/ConfirmByTypingModal";
import TagFilterBar, { TagChip } from "../components/ui/TagFilterBar";
import { useTagFilter } from "../hooks/useTagFilter";
import { omit } from "../utils/omit";
import IDChip from "../components/ui/IDChip";
import CopyButton from "../components/ui/CopyButton";
import NoteForm from "../components/forms/NoteForm";
import MarkdownContent from "../components/ui/MarkdownContent";
import type { Note } from "../types";

export default function NotesPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [deletingNote, setDeletingNote] = useState<Note | null>(null);

  const { data: allNotes = [], isLoading } = useNotes();
  const { allTags, visible: notes, activeTag, setActiveTag, toggleTag } = useTagFilter(allNotes);
  const create = useCreateNote();
  const del = useDeleteNote();
  const update = useUpdateNote();

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-100">Notes</h1>
        <button onClick={() => setShowCreate(true)} data-testid="new-note" className="btn-primary">+ New Note</button>
      </div>

      <TagFilterBar tags={allTags} activeTag={activeTag} onChange={setActiveTag} />

      {isLoading ? (
        <p className="text-gray-500">Loading...</p>
      ) : (
        <div className="space-y-3">
          {notes.map((n) => (
            <div key={n.id} data-testid="note-row" data-id={n.id} className="card">
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <IDChip id={n.id} />
                <span className="text-xs text-gray-500">{n.date}</span>
                {n.tags.map((t) => (
                  <TagChip key={t} tag={t} active={activeTag === t} onToggle={() => toggleTag(t)} />
                ))}
                <div className="ml-auto flex items-center gap-2">
                  <CopyButton text={n.details} />
                </div>
              </div>
              <MarkdownContent content={n.details} className="mb-2" />
              {n.reference_ids.length > 0 && (
                <div className="flex gap-2 flex-wrap mt-2">
                  {n.reference_ids.map((ref) => <IDChip key={ref} id={ref} />)}
                </div>
              )}
              <div className="flex gap-2 mt-3 justify-end">
                <button onClick={() => setEditing(n)} className="btn-ghost text-xs">Edit</button>
                <button
                  onClick={() => setDeletingNote(n)}
                  className="btn-ghost text-xs text-red-400"
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
          {notes.length === 0 && <p className="text-gray-600 italic">No notes yet.</p>}
        </div>
      )}

      {showCreate && (
        <Modal title="New Note" onClose={() => setShowCreate(false)} wide>
          <NoteForm
            onSubmit={(data) => create.mutate(data as Partial<Note>, { onSuccess: () => setShowCreate(false) })}
            onCancel={() => setShowCreate(false)}
            isLoading={create.isPending}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit Note" onClose={() => setEditing(null)} wide>
          <NoteForm
            defaultValues={editing}
            onSubmit={(data) =>
              update.mutate({ id: editing.id, data: omit(data, "id", "created_at", "date") }, { onSuccess: () => setEditing(null) })
            }
            onCancel={() => setEditing(null)}
            isLoading={update.isPending}
          />
        </Modal>
      )}
      {deletingNote && (
        <ConfirmByTypingModal
          title="Delete Note"
          confirmText={deletingNote.id}
          confirmLabel="Permanently Delete"
          pendingLabel="Deleting…"
          isPending={del.isPending}
          onCancel={() => setDeletingNote(null)}
          onConfirm={() => del.mutate(deletingNote.id, { onSuccess: () => setDeletingNote(null) })}
        >
          <p className="text-sm text-gray-300">
            This will permanently delete note <span className="font-mono text-red-400">{deletingNote.id}</span>.
          </p>
          <p className="text-xs text-gray-500 line-clamp-3">
            {deletingNote.details.slice(0, 120)}{deletingNote.details.length > 120 ? "…" : ""}
          </p>
        </ConfirmByTypingModal>
      )}
    </div>
  );
}
