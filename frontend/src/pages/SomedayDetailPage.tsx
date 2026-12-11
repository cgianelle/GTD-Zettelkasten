import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useSomedayItem, useUpdateSomeday, useRemoveSomeday, usePromoteSomeday } from "../hooks/useSomeday";
import { useNotes, useCreateNote } from "../hooks/useNotes";
import { useProjects } from "../hooks/useProjects";
import Modal from "../components/ui/Modal";
import Badge from "../components/ui/Badge";
import IDChip from "../components/ui/IDChip";
import CopyButton from "../components/ui/CopyButton";
import SomedayForm from "../components/forms/SomedayForm";
import NoteForm from "../components/forms/NoteForm";
import type { Note, Someday } from "../types";

export default function SomedayDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const itemId = decodeURIComponent(id!);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showNoteModal, setShowNoteModal] = useState(false);

  const { data: item, isLoading } = useSomedayItem(itemId);
  const { data: notes = [] } = useNotes({ reference_id: itemId });
  const { data: projects = [] } = useProjects();
  const projectMap = Object.fromEntries(projects.map((p) => [p.id, p.name ?? p.objective]));
  const update = useUpdateSomeday();
  const remove = useRemoveSomeday();
  const promote = usePromoteSomeday();
  const createNote = useCreateNote();

  if (isLoading) return <p className="text-gray-500">Loading...</p>;
  if (!item) return <p className="text-red-400">Someday item not found.</p>;

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <IDChip id={item.id} clickable={false} />
            <Badge label={item.status} />
          </div>
          <p className="text-base font-medium text-gray-100">{item.objective}</p>
        </div>
        {item.status === "active" && (
          <div className="flex gap-2 flex-shrink-0">
            <button onClick={() => setShowEditModal(true)} className="btn-secondary text-xs">
              Edit
            </button>
            <button
              onClick={() => promote.mutate(item.id, { onSuccess: () => navigate(-1) })}
              className="btn-primary text-xs"
            >
              → Promote
            </button>
            <button
              onClick={() => remove.mutate(item.id, { onSuccess: () => navigate(-1) })}
              className="btn-ghost text-xs text-red-400"
            >
              Remove
            </button>
          </div>
        )}
      </div>

      {/* Meta */}
      {(item.links.length > 0 || item.project_ids.length > 0) && (
        <div className="card grid grid-cols-2 gap-4 text-sm">
          {item.project_ids.length > 0 && (
            <div>
              <p className="text-xs text-gray-500 mb-1">Projects</p>
              <div className="flex flex-wrap gap-2">
                {item.project_ids.map((pid) => (
                  <span key={pid} className="flex items-center gap-1">
                    <IDChip id={pid} />
                    {projectMap[pid] && (
                      <span className="text-xs text-gray-400">{projectMap[pid]}</span>
                    )}
                  </span>
                ))}
              </div>
            </div>
          )}
          {item.links.length > 0 && (
            <div className={item.project_ids.length > 0 ? "" : "col-span-2"}>
              <p className="text-xs text-gray-500 mb-1">Links</p>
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
            </div>
          )}
        </div>
      )}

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

      {showEditModal && (
        <Modal title="Edit Someday Item" onClose={() => setShowEditModal(false)}>
          <SomedayForm
            defaultValues={item}
            onSubmit={(data) =>
              update.mutate({ id: item.id, data }, { onSuccess: () => setShowEditModal(false) })
            }
            onCancel={() => setShowEditModal(false)}
            isLoading={update.isPending}
          />
        </Modal>
      )}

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
    </div>
  );
}
