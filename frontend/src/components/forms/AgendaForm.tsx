import { useForm, Controller } from "react-hook-form";
import TagInput from "../ui/TagInput";
import Combobox from "../ui/Combobox";
import { useNotes } from "../../hooks/useNotes";
import { useAgenda } from "../../hooks/useAgenda";
import { usePeople } from "../../hooks/usePeople";
import { useProjects } from "../../hooks/useProjects";
import type { Agenda } from "../../types";

interface AgendaFormProps {
  defaultValues?: Partial<Agenda>;
  onSubmit: (data: Partial<Agenda>) => void;
  onCancel: () => void;
  isLoading?: boolean;
  /** Hide the project_id field when it is pre-set by context (e.g. project detail page) */
  hideProjectId?: boolean;
}

export default function AgendaForm({ defaultValues, onSubmit, onCancel, isLoading, hideProjectId }: AgendaFormProps) {
  const { data: allNotes = [] } = useNotes();
  const { data: allAgendaItems = [] } = useAgenda();
  const { data: allProjects = [] } = useProjects();
  const people = usePeople();

  const projectSuggestions = allProjects.map((p) => ({
    value: p.id,
    label: p.id,
    sublabel: `[${p.item_type === "working_group" ? "WG" : "P"}] ${p.name ?? p.objective.slice(0, 60)}`,
  }));

  const noteSuggestions = allNotes
    .filter((n) => n.id !== defaultValues?.id)
    .map((n) => ({ value: n.id, label: n.id, sublabel: n.details.slice(0, 80) }));

  const agendaSuggestions = allAgendaItems
    .filter((a) => a.id !== defaultValues?.id)
    .map((a) => ({ value: a.id, label: a.topic, sublabel: a.id }));

  const { register, handleSubmit, control } = useForm<Partial<Agenda>>({
    defaultValues: defaultValues ?? {
      who: [],
      linked_note_ids: [],
      linked_agenda_ids: [],
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {!hideProjectId && (
        <div>
          <label className="block text-xs text-gray-400 mb-1">Project / Working Group ID *</label>
          <Controller
            name="project_id"
            control={control}
            rules={{ required: true }}
            render={({ field }) => (
              <Combobox
                value={field.value ?? ""}
                onChange={field.onChange}
                placeholder="Search by ID or name…"
                items={projectSuggestions}
              />
            )}
          />
        </div>
      )}

      <div>
        <label className="block text-xs text-gray-400 mb-1">Topic *</label>
        <textarea
          {...register("topic", { required: true })}
          rows={2}
          className="input w-full"
          placeholder="What needs to be discussed?"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Who *</label>
        <Controller
          name="who"
          control={control}
          rules={{ validate: (v) => (v && v.length > 0) || "At least one person required" }}
          render={({ field }) => (
            <TagInput
              value={field.value ?? []}
              onChange={field.onChange}
              placeholder="Add person..."
              suggestions={people}
            />
          )}
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Date</label>
        <input
          type="date"
          {...register("date", { setValueAs: (v) => v || null })}
          className="input w-full"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Notes</label>
        <textarea
          {...register("notes", { setValueAs: (v) => v || null })}
          rows={3}
          className="input w-full"
          placeholder="Additional context or notes..."
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Linked Notes</label>
        <Controller
          name="linked_note_ids"
          control={control}
          render={({ field }) => (
            <TagInput
              value={field.value ?? []}
              onChange={field.onChange}
              placeholder="n001"
              suggestionItems={noteSuggestions}
            />
          )}
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Linked Agenda Items</label>
        <Controller
          name="linked_agenda_ids"
          control={control}
          render={({ field }) => (
            <TagInput
              value={field.value ?? []}
              onChange={field.onChange}
              placeholder="ag001"
              suggestionItems={agendaSuggestions}
            />
          )}
        />
      </div>

      <div className="flex gap-3 pt-2">
        <button type="submit" disabled={isLoading} className="btn-primary flex-1">
          {isLoading ? "Saving…" : "Save"}
        </button>
        <button type="button" onClick={onCancel} className="btn-secondary flex-1">
          Cancel
        </button>
      </div>
    </form>
  );
}
