import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useWaitingForItem, useResolveWaitingFor, useRemoveWaitingFor, useUpdateWaitingFor } from "../hooks/useWaitingFor";
import { useNotes, useCreateNote } from "../hooks/useNotes";
import Modal from "../components/ui/Modal";
import Badge from "../components/ui/Badge";
import IDChip from "../components/ui/IDChip";
import CopyButton from "../components/ui/CopyButton";
import NoteForm from "../components/forms/NoteForm";
import WaitingForForm from "../components/forms/WaitingForForm";
import type { Note, WaitingFor } from "../types";

export default function WaitingForDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const itemId = decodeURIComponent(id!);
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const { data: item, isLoading } = useWaitingForItem(itemId);
  const { data: notes = [] } = useNotes({ reference_id: itemId });
  const resolveWF = useResolveWaitingFor();
  const removeWF = useRemoveWaitingFor();
  const updateWF = useUpdateWaitingFor();
  const createNote = useCreateNote();

  if (isLoading) return <p className="text-gray-500">Loading...</p>;
  if (!item) return <p className="text-red-400">Waiting-for item not found.</p>;

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <IDChip id={item.id} clickable={false} />
            <Badge label={item.status} />
          </div>
          <p className="text-base font-medium text-gray-100">{item.description}</p>
        </div>
        <div className="flex gap-2 flex-shrink-0">
          <button onClick={() => setShowEditModal(true)} className="btn-ghost text-xs">
            Edit
          </button>
          {item.status === "open" && (
            <>
              <button
                onClick={() => resolveWF.mutate(item.id, { onSuccess: () => navigate(-1) })}
                className="btn-primary text-xs"
              >
                Received
              </button>
              <button
                onClick={() => removeWF.mutate(item.id, { onSuccess: () => navigate(-1) })}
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
        {item.who.length > 0 && (
          <div>
            <p className="text-xs text-gray-500 mb-1">Waiting On</p>
            <p className="text-gray-200">{item.who.join(", ")}</p>
          </div>
        )}
        {item.project_ids.length > 0 && (
          <div className={item.who.length > 0 ? "" : "col-span-2"}>
            <p className="text-xs text-gray-500 mb-1">Projects</p>
            <div className="flex flex-wrap gap-2">
              {item.project_ids.map((pid) => (
                <IDChip key={pid} id={pid} />
              ))}
            </div>
          </div>
        )}
        {item.notes.length > 0 && (
          <div className="col-span-2">
            <p className="text-xs text-gray-500 mb-1">Inline Notes</p>
            <ul className="space-y-1">
              {item.notes.map((n, i) => (
                <li key={i} className="text-xs text-gray-300">{n}</li>
              ))}
            </ul>
          </div>
        )}
        {item.linked_note_ids.length > 0 && (
          <div className="col-span-2">
            <p className="text-xs text-gray-500 mb-1">Linked Notes</p>
            <div className="flex flex-wrap gap-2">
              {item.linked_note_ids.map((nid) => (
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
            defaultValues={{ reference_ids: [item.id] }}
            onSubmit={(data) =>
              createNote.mutate(data as Partial<Note>, { onSuccess: () => setShowNoteModal(false) })
            }
            onCancel={() => setShowNoteModal(false)}
            isLoading={createNote.isPending}
          />
        </Modal>
      )}

      {showEditModal && (
        <Modal title="Edit Waiting For" onClose={() => setShowEditModal(false)}>
          <WaitingForForm
            defaultValues={item}
            onSubmit={(data) =>
              updateWF.mutate(
                { id: item.id, data: data as Partial<WaitingFor> },
                { onSuccess: () => setShowEditModal(false) }
              )
            }
            onCancel={() => setShowEditModal(false)}
            isLoading={updateWF.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
