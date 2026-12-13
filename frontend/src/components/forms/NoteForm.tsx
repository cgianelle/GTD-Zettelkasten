import FormField from "../ui/FormField";
import { useForm, Controller } from "react-hook-form";
import TagInput from "../ui/TagInput";
import { useNotes } from "../../hooks/useNotes";
import { useEntitySuggestions } from "../../hooks/useEntitySuggestions";
import type { Note } from "../../types";

interface NoteFormProps {
  defaultValues?: Partial<Note>;
  onSubmit: (data: Partial<Note>) => void;
  onCancel: () => void;
  isLoading?: boolean;
  /** Called with the current details text when the user wants to convert this note to an issue */
  onConvertToIssue?: (details: string) => void;
}

export default function NoteForm({ defaultValues, onSubmit, onCancel, isLoading, onConvertToIssue }: NoteFormProps) {
  const { data: allNotes = [] } = useNotes();
  const entitySuggestions = useEntitySuggestions();
  const noteSuggestions = allNotes
    .filter((n) => n.id !== defaultValues?.id)
    .map((n) => ({
      value: n.id,
      label: n.id,
      sublabel: n.details.slice(0, 80),
    }));

  const { register, handleSubmit, control, getValues } = useForm<Partial<Note>>({
    defaultValues: defaultValues ?? {
      reference_ids: [],
      linked_note_ids: [],
      tags: [],
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="note-form">
      <FormField label="Details *">
        {(id) => (
          <textarea
            id={id}
            data-testid="note-details"
            {...register("details", { required: true })}
            rows={6}
            className="input w-full font-mono text-sm"
            placeholder="Write your note..."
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
                testId="note-tags"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Add tag..."
                suggestions={[...new Set(allNotes.flatMap((n) => n.tags))].sort()}
              />
            )}
          />
        )}
      </FormField>

      <FormField label="Referenced IDs">
        {(id) => (
          <Controller
            name="reference_ids"
            control={control}
            render={({ field }) => (
              <TagInput id={id} testId="note-reference-ids" value={field.value ?? []} onChange={field.onChange} placeholder="p001" suggestionItems={entitySuggestions} />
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
              <TagInput id={id} testId="note-linked-note-ids" value={field.value ?? []} onChange={field.onChange} placeholder="n001" suggestionItems={noteSuggestions} />
            )}
          />
        )}
      </FormField>

      <div className="flex gap-3 pt-2">
        <button type="submit" data-testid="note-submit" disabled={isLoading} className="btn-primary flex-1">
          {isLoading ? "Saving…" : "Save"}
        </button>
        {onConvertToIssue && (
          <button
            type="button"
            onClick={() => onConvertToIssue(getValues("details") ?? "")}
            className="btn-secondary flex-1"
          >
            Convert to Issue
          </button>
        )}
        <button type="button" data-testid="note-cancel" onClick={onCancel} className="btn-secondary flex-1">
          Cancel
        </button>
      </div>
    </form>
  );
}
