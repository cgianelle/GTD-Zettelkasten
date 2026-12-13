import { useState } from "react";
import { useAgenda, useCreateAgenda, useUpdateAgenda, useCompleteAgenda } from "../../hooks/useAgenda";
import { omit } from "../../utils/omit";
import Modal from "../ui/Modal";
import IDChip from "../ui/IDChip";
import ListCard, { CardActivator, CardAction } from "../ui/ListCard";
import AgendaForm from "../forms/AgendaForm";
import type { Agenda } from "../../types";

export default function ProjectAgendaTab({ projectId }: { projectId: string }) {
  const { data: agendaItems = [] } = useAgenda({ project_id: projectId });
  const createAgenda = useCreateAgenda();
  const updateAgenda = useUpdateAgenda();
  const completeAgenda = useCompleteAgenda();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Agenda | null>(null);

  return (
    <div className="space-y-2" data-testid="project-agenda-tab">
      <button type="button" onClick={() => setCreating(true)} data-testid="add-agenda" className="btn-secondary text-xs mb-2">
        + Add Agenda Item
      </button>
      {agendaItems.map((ag) => (
        <ListCard key={ag.id} entityId={ag.id} testId="agenda-row">
          <div className="flex items-center gap-3 mb-1">
            <CardAction><IDChip id={ag.id} clickable={false} /></CardAction>
            {ag.date && <span className="text-xs text-gray-500">{ag.date}</span>}
            <span className="text-xs text-blue-400">{ag.who.join(", ")}</span>
            <CardAction className="ml-auto">
              <button
                type="button"
                onClick={() => completeAgenda.mutate(ag.id)}
                data-testid="complete-agenda"
                className="text-xs text-gray-600 hover:text-green-400 transition-colors"
              >
                Mark discussed
              </button>
            </CardAction>
          </div>
          <CardActivator onActivate={() => setEditing(ag)} className="text-sm text-gray-200">
            {ag.topic}
          </CardActivator>
          {ag.notes && <p className="text-xs text-gray-500 mt-1 whitespace-pre-wrap">{ag.notes}</p>}
          {ag.linked_note_ids.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1">
              {ag.linked_note_ids.map((nid) => (
                <CardAction key={nid}><IDChip id={nid} /></CardAction>
              ))}
            </div>
          )}
        </ListCard>
      ))}
      {agendaItems.length === 0 && <p className="text-gray-600 text-sm italic">No agenda items.</p>}

      {creating && (
        <Modal title="New Agenda Item" onClose={() => setCreating(false)}>
          <AgendaForm
            defaultValues={{ project_id: projectId }}
            hideProjectId
            onSubmit={(data) => createAgenda.mutate(data, { onSuccess: () => setCreating(false) })}
            onCancel={() => setCreating(false)}
            isLoading={createAgenda.isPending}
          />
        </Modal>
      )}
      {editing && (
        <Modal title="Edit Agenda Item" onClose={() => setEditing(null)}>
          <AgendaForm
            defaultValues={editing}
            hideProjectId
            onSubmit={(data) =>
              updateAgenda.mutate(
                { id: editing.id, data: omit(data, "id", "created_at", "status", "completed_at", "project_id") },
                { onSuccess: () => setEditing(null) }
              )
            }
            onCancel={() => setEditing(null)}
            isLoading={updateAgenda.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
