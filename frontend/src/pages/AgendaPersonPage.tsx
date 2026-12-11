import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAgenda, useCreateAgenda, useUpdateAgenda, useCompleteAgenda, useReopenAgenda } from "../hooks/useAgenda";
import Modal from "../components/ui/Modal";
import IDChip from "../components/ui/IDChip";
import AgendaForm from "../components/forms/AgendaForm";
import type { Agenda } from "../types";

type StatusFilter = "open" | "completed";

export default function AgendaPersonPage() {
  const { name: encodedName } = useParams<{ name: string }>();
  const person = decodeURIComponent(encodedName!);
  const navigate = useNavigate();

  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Agenda | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");

  const { data: allItems = [], isLoading } = useAgenda({ status: statusFilter });
  const create = useCreateAgenda();
  const update = useUpdateAgenda();
  const complete = useCompleteAgenda();
  const reopen = useReopenAgenda();

  const items = allItems.filter((ag) => ag.who.includes(person));

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate("/agenda")}
          className="text-sm text-gray-400 hover:text-gray-200 transition-colors"
        >
          ← Agenda
        </button>
        <h1 className="text-xl font-bold text-gray-100">{person}</h1>
        <span className="text-xs text-gray-500">{items.length} item{items.length !== 1 ? "s" : ""}</span>
        <button onClick={() => setShowCreate(true)} className="btn-primary ml-auto">
          + Add Item
        </button>
      </div>

      {/* Status tabs */}
      <div className="flex gap-1 border-b border-gray-700">
        {(["open", "completed"] as StatusFilter[]).map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-4 py-1.5 text-sm capitalize transition-colors ${
              statusFilter === s
                ? "border-b-2 border-blue-500 text-blue-400"
                : "text-gray-500 hover:text-gray-300"
            }`}
          >
            {s}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-gray-500">Loading...</p>
      ) : items.length === 0 ? (
        <p className="text-gray-600 italic">No {statusFilter} agenda items with {person}.</p>
      ) : (
        <div className="space-y-2">
          {items.map((ag) => (
            <div
              key={ag.id}
              className="card cursor-pointer hover:border-gray-600 transition-colors"
              onClick={() => setEditing(ag)}
            >
              <div className="flex items-center gap-3 mb-1">
                <IDChip id={ag.id} clickable={false} />
                {ag.date && <span className="text-xs text-gray-500">{ag.date}</span>}
                {ag.who.length > 1 && (
                  <span className="text-xs text-gray-500">{ag.who.filter((w) => w !== person).join(", ")} also</span>
                )}
                {ag.project_id && <IDChip id={ag.project_id} />}
                {ag.status === "completed" && ag.completed_at && (
                  <span className="text-xs text-green-500">✓ {ag.completed_at.slice(0, 10)}</span>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    ag.status === "open" ? complete.mutate(ag.id) : reopen.mutate(ag.id);
                  }}
                  className={`ml-auto text-xs transition-colors ${
                    ag.status === "open"
                      ? "text-gray-600 hover:text-green-400"
                      : "text-gray-600 hover:text-blue-400"
                  }`}
                >
                  {ag.status === "open" ? "Mark discussed" : "Reopen"}
                </button>
              </div>
              <p className="text-sm text-gray-200">{ag.topic}</p>
              {ag.notes && <p className="text-xs text-gray-500 mt-1 whitespace-pre-wrap">{ag.notes}</p>}
              {(ag.linked_note_ids.length > 0 || ag.linked_agenda_ids.length > 0) && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {ag.linked_note_ids.map((nid) => <IDChip key={nid} id={nid} />)}
                  {ag.linked_agenda_ids.map((aid) => <IDChip key={aid} id={aid} />)}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <Modal title="New Agenda Item" onClose={() => setShowCreate(false)}>
          <AgendaForm
            defaultValues={{ who: [person] }}
            onSubmit={(data) => create.mutate(data as Partial<Agenda>, { onSuccess: () => setShowCreate(false) })}
            onCancel={() => setShowCreate(false)}
            isLoading={create.isPending}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit Agenda Item" onClose={() => setEditing(null)}>
          <AgendaForm
            defaultValues={editing}
            onSubmit={({ id: _id, created_at: _ca, status: _s, completed_at: _co, ...data }) =>
              update.mutate({ id: editing.id, data }, { onSuccess: () => setEditing(null) })
            }
            onCancel={() => setEditing(null)}
            isLoading={update.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
