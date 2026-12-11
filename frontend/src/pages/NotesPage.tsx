import { useState } from "react";
import { useNotes, useCreateNote, useDeleteNote, useUpdateNote } from "../hooks/useNotes";
import Modal from "../components/ui/Modal";
import IDChip from "../components/ui/IDChip";
import CopyButton from "../components/ui/CopyButton";
import NoteForm from "../components/forms/NoteForm";
import MarkdownContent from "../components/ui/MarkdownContent";
import type { Note } from "../types";

export default function NotesPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [tagFilter, setTagFilter] = useState("");
  const [deletingNote, setDeletingNote] = useState<Note | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState("");

  const { data: notes = [], isLoading } = useNotes({
    ...(tagFilter ? { tag: tagFilter } : {}),
  });
  const create = useCreateNote();
  const del = useDeleteNote();
  const update = useUpdateNote();

  // Collect all unique tags
  const allTags = [...new Set(notes.flatMap((n) => n.tags))].sort();

  function handleDeleteConfirm() {
    if (deletingNote && deleteConfirmId === deletingNote.id) {
      del.mutate(deletingNote.id, {
        onSuccess: () => {
          setDeletingNote(null);
          setDeleteConfirmId("");
        },
      });
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-100">Notes</h1>
        <button onClick={() => setShowCreate(true)} className="btn-primary">+ New Note</button>
      </div>

      {/* Tag filter */}
      {allTags.length > 0 && (
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={() => setTagFilter("")}
            className={`px-2 py-0.5 rounded text-xs transition-colors ${!tagFilter ? "bg-purple-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200"}`}
          >
            All
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              onClick={() => setTagFilter(tag === tagFilter ? "" : tag)}
              className={`px-2 py-0.5 rounded text-xs transition-colors ${tagFilter === tag ? "bg-purple-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200"}`}
            >
              {tag}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <p className="text-gray-500">Loading...</p>
      ) : (
        <div className="space-y-3">
          {notes.map((n) => (
            <div key={n.id} className="card">
              <div className="flex items-center gap-3 mb-2 flex-wrap">
                <IDChip id={n.id} />
                <span className="text-xs text-gray-500">{n.date}</span>
                {n.tags.map((t) => (
                  <button
                    key={t}
                    onClick={() => setTagFilter(t === tagFilter ? "" : t)}
                    className="text-xs bg-purple-900/40 text-purple-300 px-1.5 py-0.5 rounded hover:bg-purple-800/40"
                  >
                    {t}
                  </button>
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
                  onClick={() => { setDeletingNote(n); setDeleteConfirmId(""); }}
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
            onSubmit={({ id: _id, created_at: _ca, date: _d, ...data }) =>
              update.mutate({ id: editing.id, data }, { onSuccess: () => setEditing(null) })
            }
            onCancel={() => setEditing(null)}
            isLoading={update.isPending}
          />
        </Modal>
      )}
      {deletingNote && (
        <Modal title="Delete Note" onClose={() => { setDeletingNote(null); setDeleteConfirmId(""); }}>
          <div className="space-y-4">
            <p className="text-sm text-gray-300">
              This will permanently delete note{" "}
              <span className="font-mono text-red-400">{deletingNote.id}</span>.
            </p>
            <p className="text-xs text-gray-500 line-clamp-3">{deletingNote.details.slice(0, 120)}{deletingNote.details.length > 120 ? "…" : ""}</p>
            <div>
              <label className="block text-xs text-gray-400 mb-1">
                Type the note ID to confirm:
              </label>
              <input
                type="text"
                value={deleteConfirmId}
                onChange={(e) => setDeleteConfirmId(e.target.value)}
                placeholder={deletingNote.id}
                className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-1.5 text-sm font-mono text-gray-200 focus:outline-none focus:border-red-500"
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && handleDeleteConfirm()}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                onClick={() => { setDeletingNote(null); setDeleteConfirmId(""); }}
                className="btn-ghost text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                disabled={deleteConfirmId !== deletingNote.id || del.isPending}
                className="text-xs px-3 py-1.5 rounded bg-red-700 hover:bg-red-600 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {del.isPending ? "Deleting…" : "Permanently Delete"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
