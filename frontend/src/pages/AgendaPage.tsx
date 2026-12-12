import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAgenda, useCreateAgenda, useUpdateAgenda, useCompleteAgenda, useReopenAgenda } from "../hooks/useAgenda";
import Modal from "../components/ui/Modal";
import IDChip from "../components/ui/IDChip";
import AgendaForm from "../components/forms/AgendaForm";
import type { Agenda } from "../types";

type StatusFilter = "open" | "completed";

export default function AgendaPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [editing, setEditing] = useState<Agenda | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("open");
  const navigate = useNavigate();

  const { data: items = [], isLoading } = useAgenda({ status: statusFilter });
  const { data: openItems = [] } = useAgenda({ status: "open" });
  const create = useCreateAgenda();
  const update = useUpdateAgenda();
  const complete = useCompleteAgenda();
  const reopen = useReopenAgenda();

  // Unique people across open items, sorted
  const allPeople = [...new Set(openItems.flatMap((ag) => ag.who))].sort();

  // Group by project_id; items with no project go under "unassigned"
  const grouped = items.reduce<Record<string, Agenda[]>>((acc, item) => {
    const key = item.project_id ?? "__unassigned__";
    (acc[key] ??= []).push(item);
    return acc;
  }, {});

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-100">Agenda</h1>
        <button onClick={() => setShowCreate(true)} data-testid="new-agenda" className="btn-primary">+ New Agenda Item</button>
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

      {/* People list (open items only) */}
      {statusFilter === "open" && allPeople.length > 0 && (
        <div className="card">
          <p className="text-xs text-gray-500 mb-2 uppercase tracking-wide">Agendas with</p>
          <div className="flex flex-wrap gap-2">
            {allPeople.map((person) => {
              const count = openItems.filter((ag) => ag.who.includes(person)).length;
              return (
                <button
                  key={person}
                  onClick={() => navigate(`/agenda/person/${encodeURIComponent(person)}`)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 border border-gray-700 hover:border-blue-600 rounded text-sm text-blue-400 transition-colors"
                >
                  {person}
                  <span className="text-xs text-gray-500 bg-gray-900 px-1.5 py-0.5 rounded-full">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {isLoading ? (
        <p className="text-gray-500">Loading...</p>
      ) : items.length === 0 ? (
        <p className="text-gray-600 italic">No {statusFilter} agenda items.</p>
      ) : (
        <div className="space-y-6">
          {Object.entries(grouped).map(([projectId, projectItems]) => (
            <div key={projectId}>
              <div className="flex items-center gap-2 mb-2">
                {projectId === "__unassigned__" ? (
                  <span className="text-xs text-gray-500 italic">No project</span>
                ) : (
                  <IDChip id={projectId} />
                )}
                <span className="text-xs text-gray-500">{projectItems.length} item{projectItems.length !== 1 ? "s" : ""}</span>
              </div>
              <div className="space-y-2">
                {projectItems.map((ag) => (
                  <div
                    key={ag.id}
                    className="card cursor-pointer hover:border-gray-600 transition-colors"
                    onClick={() => setEditing(ag)}
                  >
                    <div className="flex items-center gap-3 mb-1">
                      <IDChip id={ag.id} clickable={false} />
                      {ag.date && <span className="text-xs text-gray-500">{ag.date}</span>}
                      <span className="text-xs text-blue-400">{ag.who.join(", ")}</span>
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
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <Modal title="New Agenda Item" onClose={() => setShowCreate(false)}>
          <AgendaForm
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
