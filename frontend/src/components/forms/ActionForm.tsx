import FormField from "../ui/FormField";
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
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="action-form">
      <FormField label="Description *">
        {(id) => (
          <textarea
            id={id}
            data-testid="action-description"
            {...register("description", { required: true })}
            rows={3}
            className="input w-full"
            placeholder="What's the next physical action?"
          />
        )}
      </FormField>

      <FormField label="Deadline">
        {(id) => (
          <input id={id} data-testid="action-deadline" type="date" {...register("deadline", { setValueAs: (v) => v || null })} className="input w-full" />
        )}
      </FormField>

      <FormField label="Project IDs">
        {(id) => (
          <Controller
            name="project_ids"
            control={control}
            render={({ field }) => (
              <TagInput
                id={id}
                testId="action-project-ids"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Search project..."
                suggestionItems={projectSuggestions}
              />
            )}
          />
        )}
      </FormField>

      <FormField label="Delegates">
        {(id) => (
          <Controller
            name="delegates"
            control={control}
            render={({ field }) => (
              <TagInput
                id={id}
                testId="action-delegates"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Add person..."
                suggestions={delegateSuggestions}
              />
            )}
          />
        )}
      </FormField>

      <FormField label="Tags">
        {(id) => (
          <Controller
            name="tags"
            control={control}
            render={({ field }) => (
              <TagInput
                id={id}
                testId="action-tags"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Add tag..."
                suggestions={tagSuggestions}
              />
            )}
          />
        )}
      </FormField>

      <FormField label="Notes">
        {(id) => (
          <Controller
            name="notes"
            control={control}
            render={({ field }) => (
              <TagInput
                id={id}
                testId="action-notes"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Add note..."
              />
            )}
          />
        )}
      </FormField>

      <FormField label="Linked Notes">
        {(id) => (
          <Controller
            name="linked_note_ids"
            control={control}
            render={({ field }) => (
              <TagInput
                id={id}
                testId="action-linked-note-ids"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Search note..."
                suggestionItems={noteSuggestions}
              />
            )}
          />
        )}
      </FormField>

      <div className="flex gap-3 pt-2">
        <button type="submit" data-testid="action-submit" disabled={isLoading} className="btn-primary flex-1">
          {isLoading ? "Saving…" : "Save"}
        </button>
        <button type="button" data-testid="action-cancel" onClick={onCancel} className="btn-secondary flex-1">
          Cancel
        </button>
      </div>
    </form>
  );
}
