import { useState } from "react";
import { useNotes, useCreateNote, useUpdateNote, useDeleteNote } from "../../hooks/useNotes";
import { useCreateIssue } from "../../hooks/useIssues";
import { useTagFilter } from "../../hooks/useTagFilter";
import { extractApiError } from "../../api/errors";
import { omit } from "../../utils/omit";
import Modal from "../ui/Modal";
import IDChip from "../ui/IDChip";
import CopyButton from "../ui/CopyButton";
import MarkdownContent from "../ui/MarkdownContent";
import ConfirmByTypingModal from "../ui/ConfirmByTypingModal";
import ListCard, { CardActivator, CardAction } from "../ui/ListCard";
import TagFilterBar, { TagChip } from "../ui/TagFilterBar";
import NoteForm from "../forms/NoteForm";
import IssueForm from "../forms/IssueForm";
import type { Note } from "../../types";

export default function ProjectNotesTab({ projectId }: { projectId: string }) {
  const { data: notes = [] } = useNotes({ reference_id: projectId });
  const { allTags, visible, activeTag, setActiveTag, toggleTag } = useTagFilter(notes);
  const createNote = useCreateNote();
  const updateNote = useUpdateNote();
  const deleteNote = useDeleteNote();
  const createIssue = useCreateIssue();

  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Note | null>(null);
  const [deleting, setDeleting] = useState<Note | null>(null);
  const [converting, setConverting] = useState<Note | null>(null);
  const [conversionError, setConversionError] = useState<string | null>(null);

  const finishConversion = (note: Note) => {
    // The issue exists at this point; only then is the note removed, and a failure here is reported, not swallowed.
    deleteNote.mutate(note.id, {
      onError: (err) =>
        setConversionError(`Issue created, but note ${note.id} could not be deleted: ${extractApiError(err, "unknown error")}`),
    });
    setConverting(null);
  };

  return (
    <div className="space-y-2" data-testid="project-notes-tab">
      <button type="button" onClick={() => setCreating(true)} data-testid="add-note" className="btn-secondary text-xs mb-2">
        + Add Note
      </button>
      {conversionError && (
        <p role="alert" className="text-xs text-red-400">{conversionError}</p>
      )}
      <TagFilterBar tags={allTags} activeTag={activeTag} onChange={setActiveTag} />
      {visible.map((n) => (
        <ListCard key={n.id} entityId={n.id} testId="note-row">
          <div className="flex items-center gap-3 mb-2">
            <CardAction><IDChip id={n.id} clickable={false} /></CardAction>
            <span className="text-xs text-gray-500">{n.date}</span>
            {n.tags.map((t) => (
              <CardAction key={t}>
                <TagChip tag={t} active={activeTag === t} onToggle={() => toggleTag(t)} />
              </CardAction>
            ))}
            <div className="ml-auto flex items-center gap-2">
              <CardAction><CopyButton text={n.details} /></CardAction>
              <CardAction>
                <button
                  type="button"
                  onClick={() => setDeleting(n)}
                  data-testid="delete-note"
                  className="text-xs text-gray-600 hover:text-red-400 transition-colors"
                >
                  Delete
                </button>
              </CardAction>
            </div>
          </div>
          <CardActivator onActivate={() => setEditing(n)} label={`Edit note ${n.id}`} className="block w-full">
            <MarkdownContent content={n.details} />
          </CardActivator>
        </ListCard>
      ))}
      {visible.length === 0 && <p className="text-gray-600 text-sm italic">No notes yet.</p>}

      {creating && (
        <Modal title="New Note" onClose={() => setCreating(false)} wide>
          <NoteForm
            defaultValues={{ reference_ids: [projectId] }}
            onSubmit={(data) => createNote.mutate(data, { onSuccess: () => setCreating(false) })}
            onCancel={() => setCreating(false)}
            isLoading={createNote.isPending}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit Note" onClose={() => setEditing(null)} wide>
          <NoteForm
            defaultValues={editing}
            onSubmit={(data) =>
              updateNote.mutate(
                { id: editing.id, data: omit(data, "id", "created_at", "date") },
                { onSuccess: () => setEditing(null) }
              )
            }
            onCancel={() => setEditing(null)}
            isLoading={updateNote.isPending}
            onConvertToIssue={(details) => {
              setConversionError(null);
              setConverting({ ...editing, details });
              setEditing(null);
            }}
          />
        </Modal>
      )}
      {converting && (
        <Modal title="New Issue" onClose={() => setConverting(null)}>
          <IssueForm
            defaultValues={{ project_id: projectId, description: converting.details }}
            hideProjectId
            onSubmit={(data) => createIssue.mutate(data, { onSuccess: () => finishConversion(converting) })}
            onCancel={() => setConverting(null)}
            isLoading={createIssue.isPending}
          />
        </Modal>
      )}
      {deleting && (
        <ConfirmByTypingModal
          title="Delete Note"
          confirmText={deleting.id}
          confirmLabel="Permanently Delete"
          pendingLabel="Deleting…"
          isPending={deleteNote.isPending}
          onCancel={() => setDeleting(null)}
          onConfirm={() => deleteNote.mutate(deleting.id, { onSuccess: () => setDeleting(null) })}
        >
          <p className="text-sm text-gray-300">
            This will permanently delete note <span className="font-mono text-red-400">{deleting.id}</span>.
          </p>
          <p className="text-xs text-gray-500">
            {deleting.details.slice(0, 120)}
            {deleting.details.length > 120 ? "…" : ""}
          </p>
        </ConfirmByTypingModal>
      )}
    </div>
  );
}
