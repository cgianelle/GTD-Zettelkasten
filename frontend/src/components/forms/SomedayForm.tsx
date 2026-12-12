import FormField from "../ui/FormField";
import { useForm, Controller } from "react-hook-form";
import TagInput from "../ui/TagInput";
import { useProjects } from "../../hooks/useProjects";
import type { Someday } from "../../types";

interface SomedayFormProps {
  defaultValues?: Partial<Someday>;
  onSubmit: (data: Partial<Someday>) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export default function SomedayForm({ defaultValues, onSubmit, onCancel, isLoading }: SomedayFormProps) {
  const { data: allProjects = [] } = useProjects();
  const projectSuggestions = allProjects.map((p) => ({
    value: p.id,
    label: p.id,
    sublabel: p.name ?? p.objective,
  }));

  const { register, handleSubmit, control } = useForm<Partial<Someday>>({
    defaultValues: defaultValues ?? { links: [], project_ids: [] },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="someday-form">
      <FormField label="Objective *">
        {(id) => (
          <textarea
            id={id}
            data-testid="someday-objective"
            {...register("objective", { required: true })}
            rows={3}
            className="input w-full"
            placeholder="What's the idea or future project?"
          />
        )}
      </FormField>
      <FormField label="Linked Projects / Working Groups">
        {(id) => (
          <Controller
            name="project_ids"
            control={control}
            render={({ field }) => (
              <TagInput
                id={id}
                testId="someday-project-ids"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Search project..."
                suggestionItems={projectSuggestions}
              />
            )}
          />
        )}
      </FormField>
      <FormField label="Links">
        {(id) => (
          <Controller
            name="links"
            control={control}
            render={({ field }) => (
              <TagInput id={id} testId="someday-links" value={field.value ?? []} onChange={field.onChange} placeholder="Add URL..." />
            )}
          />
        )}
      </FormField>
      <div className="flex gap-3 pt-2">
        <button type="submit" data-testid="someday-submit" disabled={isLoading} className="btn-primary flex-1">
          {isLoading ? "Saving…" : "Save"}
        </button>
        <button type="button" data-testid="someday-cancel" onClick={onCancel} className="btn-secondary flex-1">
          Cancel
        </button>
      </div>
    </form>
  );
}
