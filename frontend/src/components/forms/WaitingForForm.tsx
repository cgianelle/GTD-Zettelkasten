import { useForm, Controller } from "react-hook-form";
import TagInput from "../ui/TagInput";
import { useProjects } from "../../hooks/useProjects";
import { usePeople } from "../../hooks/usePeople";
import { useNotes } from "../../hooks/useNotes";
import type { WaitingFor } from "../../types";

interface WaitingForFormProps {
  defaultValues?: Partial<WaitingFor>;
  onSubmit: (data: Partial<WaitingFor>) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export default function WaitingForForm({ defaultValues, onSubmit, onCancel, isLoading }: WaitingForFormProps) {
  const people = usePeople();
  const { data: allProjects = [] } = useProjects();
  const { data: allNotes = [] } = useNotes();
  const projectSuggestions = allProjects.map((p) => ({
    value: p.id,
    label: p.id,
    sublabel: p.name ?? p.objective,
  }));
  const noteSuggestions = allNotes.map((n) => ({
    value: n.id,
    label: n.id,
    sublabel: n.details.slice(0, 60),
  }));

  const { register, handleSubmit, control } = useForm<Partial<WaitingFor>>({
    defaultValues: defaultValues ?? {
      status: "open",
      project_ids: [],
      who: [],
      tags: [],
      notes: [],
      linked_note_ids: [],
      follow_up_date: null,
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="block text-xs text-gray-400 mb-1">Description *</label>
        <textarea
          {...register("description", { required: true })}
          rows={3}
          className="input w-full"
          placeholder="What are you waiting for?"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Waiting on (who)</label>
        <Controller
          name="who"
          control={control}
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
        <label className="block text-xs text-gray-400 mb-1">Project IDs</label>
        <Controller
          name="project_ids"
          control={control}
          render={({ field }) => (
            <TagInput
              value={field.value ?? []}
              onChange={field.onChange}
              placeholder="Search project..."
              suggestionItems={projectSuggestions}
            />
          )}
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Tags</label>
        <Controller
          name="tags"
          control={control}
          render={({ field }) => (
            <TagInput
              value={field.value ?? []}
              onChange={field.onChange}
              placeholder="Add tag..."
            />
          )}
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Follow-up date</label>
        <input
          type="date"
          {...register("follow_up_date")}
          className="input w-full"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Notes</label>
        <Controller
          name="notes"
          control={control}
          render={({ field }) => (
            <TagInput
              value={field.value ?? []}
              onChange={field.onChange}
              placeholder="Add note..."
            />
          )}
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
              placeholder="Search note..."
              suggestionItems={noteSuggestions}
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
