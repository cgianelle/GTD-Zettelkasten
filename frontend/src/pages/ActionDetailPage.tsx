import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAction, useCompleteAction, useRemoveAction, useUpdateAction } from "../hooks/useActions";
import { useNotes, useCreateNote } from "../hooks/useNotes";
import Modal from "../components/ui/Modal";
import Badge from "../components/ui/Badge";
import IDChip from "../components/ui/IDChip";
import CopyButton from "../components/ui/CopyButton";
import NoteForm from "../components/forms/NoteForm";
import ActionForm from "../components/forms/ActionForm";
import type { Note, NextAction } from "../types";

export default function ActionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const actionId = decodeURIComponent(id!);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const { data: action, isLoading } = useAction(actionId);
  const { data: notes = [] } = useNotes({ reference_id: actionId });
  const completeAction = useCompleteAction();
  const removeAction = useRemoveAction();
  const updateAction = useUpdateAction();
  const createNote = useCreateNote();

  if (isLoading) return <p className="text-gray-500">Loading...</p>;
  if (!action) return <p className="text-red-400">Action not found.</p>;

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <IDChip id={action.id} clickable={false} />
            <Badge label={action.status} />
          </div>
          <p className="text-base font-medium text-gray-100">{action.description}</p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button onClick={() => setShowEditModal(true)} className="btn-ghost text-xs">
            Edit
          </button>
          {action.status === "open" && (
            <>
              <button
                onClick={() => completeAction.mutate(action.id, { onSuccess: () => navigate(-1) })}
                className="btn-primary text-xs"
              >
                Complete
              </button>
              <button
                onClick={() => removeAction.mutate(action.id, { onSuccess: () => navigate(-1) })}
                className="btn-ghost text-xs text-red-400"
              >
                Remove
              </button>
            </>
          )}
        </div>
      </div>

      {/* Meta */}
      <div className="card grid grid-cols-2 gap-4 text-sm">
        {action.deadline && (
          <div>
            <p className="text-xs text-gray-500 mb-1">Deadline</p>
            <p className="text-amber-400">{action.deadline}</p>
          </div>
        )}
        {action.delegates.length > 0 && (
          <div>
            <p className="text-xs text-gray-500 mb-1">Delegates</p>
            <p className="text-gray-200">{action.delegates.join(", ")}</p>
          </div>
        )}
        {action.project_ids.length > 0 && (
          <div className="col-span-2">
            <p className="text-xs text-gray-500 mb-1">Projects</p>
            <div className="flex flex-wrap gap-2">
              {action.project_ids.map((pid) => (
                <IDChip key={pid} id={pid} />
              ))}
            </div>
          </div>
        )}
        {action.notes.length > 0 && (
          <div className="col-span-2">
            <p className="text-xs text-gray-500 mb-1">Inline Notes</p>
            <ul className="space-y-1">
              {action.notes.map((n, i) => (
                <li key={i} className="text-xs text-gray-300">{n}</li>
              ))}
            </ul>
          </div>
        )}
        {action.linked_note_ids.length > 0 && (
          <div className="col-span-2">
            <p className="text-xs text-gray-500 mb-1">Linked Notes</p>
            <div className="flex flex-wrap gap-2">
              {action.linked_note_ids.map((nid) => (
                <IDChip key={nid} id={nid} />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Notes */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-sm font-semibold text-gray-300">Notes ({notes.length})</h2>
          <button onClick={() => setShowNoteModal(true)} className="btn-secondary text-xs">
            + Add Note
          </button>
        </div>
        <div className="space-y-2">
          {notes.map((n) => (
            <div key={n.id} className="card">
              <div className="flex items-center gap-3 mb-2">
                <IDChip id={n.id} clickable={false} />
                <span className="text-xs text-gray-500">{n.date}</span>
                {n.tags.map((t) => (
                  <span key={t} className="text-xs bg-purple-900/40 text-purple-300 px-1.5 py-0.5 rounded">
                    {t}
                  </span>
                ))}
                <CopyButton text={n.details} />
              </div>
              <p className="text-sm text-gray-300 whitespace-pre-wrap">{n.details}</p>
            </div>
          ))}
          {notes.length === 0 && <p className="text-gray-600 text-sm italic">No notes yet.</p>}
        </div>
      </div>

      {showNoteModal && (
        <Modal title="New Note" onClose={() => setShowNoteModal(false)} wide>
          <NoteForm
            defaultValues={{ reference_ids: [action.id] }}
            onSubmit={(data) =>
              createNote.mutate(data as Partial<Note>, { onSuccess: () => setShowNoteModal(false) })
            }
            onCancel={() => setShowNoteModal(false)}
            isLoading={createNote.isPending}
          />
        </Modal>
      )}

      {showEditModal && (
        <Modal title="Edit Action" onClose={() => setShowEditModal(false)}>
          <ActionForm
            defaultValues={action}
            onSubmit={(data) =>
              updateAction.mutate(
                { id: action.id, data: data as Partial<NextAction> },
                { onSuccess: () => setShowEditModal(false) }
              )
            }
            onCancel={() => setShowEditModal(false)}
            isLoading={updateAction.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
