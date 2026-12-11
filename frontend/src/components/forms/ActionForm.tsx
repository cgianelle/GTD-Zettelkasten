import { useForm, Controller } from "react-hook-form";
import TagInput from "../ui/TagInput";
import { useActions } from "../../hooks/useActions";
import { useProjects } from "../../hooks/useProjects";
import { useNotes } from "../../hooks/useNotes";
import type { NextAction } from "../../types";

interface ActionFormProps {
  defaultValues?: Partial<NextAction>;
  onSubmit: (data: Partial<NextAction>) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export default function ActionForm({ defaultValues, onSubmit, onCancel, isLoading }: ActionFormProps) {
  const { data: allActions = [] } = useActions({ include_done: true });
  const { data: allProjects = [] } = useProjects();
  const { data: allNotes = [] } = useNotes();
  const delegateSuggestions = [...new Set(allActions.flatMap((a) => a.delegates))].sort();
  const tagSuggestions = [...new Set(allActions.flatMap((a) => a.tags))].sort();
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

  const { register, handleSubmit, control } = useForm<Partial<NextAction>>({
    defaultValues: defaultValues ?? {
      status: "open",
      project_ids: [],
      delegates: [],
      tags: [],
      notes: [],
      linked_note_ids: [],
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
          placeholder="What's the next physical action?"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Deadline</label>
        <input type="date" {...register("deadline", { setValueAs: (v) => v || null })} className="input w-full" />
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
        <label className="block text-xs text-gray-400 mb-1">Delegates</label>
        <Controller
          name="delegates"
          control={control}
          render={({ field }) => (
            <TagInput
              value={field.value ?? []}
              onChange={field.onChange}
              placeholder="Add person..."
              suggestions={delegateSuggestions}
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
              suggestions={tagSuggestions}
            />
          )}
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
