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
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <label className="block text-xs text-gray-400 mb-1">Details *</label>
        <textarea
          {...register("details", { required: true })}
          rows={6}
          className="input w-full font-mono text-sm"
          placeholder="Write your note..."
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
              suggestions={[...new Set(allNotes.flatMap((n) => n.tags))].sort()}
            />
          )}
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Referenced IDs</label>
        <Controller
          name="reference_ids"
          control={control}
          render={({ field }) => (
            <TagInput value={field.value ?? []} onChange={field.onChange} placeholder="p001" suggestionItems={entitySuggestions} />
          )}
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Linked Notes</label>
        <Controller
          name="linked_note_ids"
          control={control}
          render={({ field }) => (
            <TagInput value={field.value ?? []} onChange={field.onChange} placeholder="n001" suggestionItems={noteSuggestions} />
          )}
        />
      </div>

      <div className="flex gap-3 pt-2">
        <button type="submit" disabled={isLoading} className="btn-primary flex-1">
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
        <button type="button" onClick={onCancel} className="btn-secondary flex-1">
          Cancel
        </button>
      </div>
    </form>
  );
}
