import FormField from "../ui/FormField";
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
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="waiting-for-form">
      <FormField label="Description *">
        {(id) => (
          <textarea
            id={id}
            data-testid="waiting-for-description"
            {...register("description", { required: true })}
            rows={3}
            className="input w-full"
            placeholder="What are you waiting for?"
          />
        )}
      </FormField>

      <FormField label="Waiting on (who)">
        {(id) => (
          <Controller
            name="who"
            control={control}
            render={({ field }) => (
              <TagInput
                id={id}
                testId="waiting-for-who"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Add person..."
                suggestions={people}
              />
            )}
          />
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
                testId="waiting-for-project-ids"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Search project..."
                suggestionItems={projectSuggestions}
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
                testId="waiting-for-tags"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Add tag..."
              />
            )}
          />
        )}
      </FormField>

      <FormField label="Follow-up date">
        {(id) => (
          <input
            id={id}
            data-testid="waiting-for-follow-up-date"
            type="date"
            {...register("follow_up_date")}
            className="input w-full"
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
                testId="waiting-for-notes"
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
                testId="waiting-for-linked-note-ids"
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
        <button type="submit" data-testid="waiting-for-submit" disabled={isLoading} className="btn-primary flex-1">
          {isLoading ? "Saving…" : "Save"}
        </button>
        <button type="button" data-testid="waiting-for-cancel" onClick={onCancel} className="btn-secondary flex-1">
          Cancel
        </button>
      </div>
    </form>
  );
}
