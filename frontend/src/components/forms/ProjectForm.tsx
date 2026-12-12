import FormField from "../ui/FormField";
import { useForm, Controller } from "react-hook-form";
import TagInput from "../ui/TagInput";
import { usePeople } from "../../hooks/usePeople";
import { useProjects } from "../../hooks/useProjects";
import type { Project } from "../../types";

const STATUS_OPTIONS = [
  "planning", "in-progress", "blocked", "paused", "completed", "abandoned",
];

interface ProjectFormProps {
  defaultValues?: Partial<Project>;
  fixedItemType?: "project" | "working_group";
  onSubmit: (data: Partial<Project>) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export default function ProjectForm({
  defaultValues,
  fixedItemType,
  onSubmit,
  onCancel,
  isLoading,
}: ProjectFormProps) {
  const people = usePeople();
  const { data: allProjects = [] } = useProjects({ include_archived: true });
  const projectSuggestions = allProjects
    .filter((p) => p.id !== defaultValues?.id)
    .map((p) => ({
      value: p.id,
      label: p.id,
      sublabel: p.name ?? p.objective.slice(0, 60),
    }));
  const { register, handleSubmit, control } = useForm<Partial<Project>>({
    defaultValues: defaultValues ?? {
      item_type: fixedItemType ?? "project",
      status: "planning",
      priority: 5,
      links: [],
      related_ids: [],
      raci_responsible: [],
      raci_consulted: [],
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="project-form">
      {fixedItemType && <input type="hidden" {...register("item_type")} value={fixedItemType} />}
      {!fixedItemType && (
        <FormField label="Type">
          {(id) => (
            <select id={id} data-testid="project-item-type" {...register("item_type")} className="input w-full">
              <option value="project">Project</option>
              <option value="working_group">Working Group</option>
            </select>
          )}
        </FormField>
      )}

      <FormField label="Name">
        {(id) => (
          <input
            id={id}
            data-testid="project-name"
            type="text"
            {...register("name", { required: true })}
            className="input w-full"
            placeholder="Short project name"
          />
        )}
      </FormField>

      <FormField label="Objective *">
        {(id) => (
          <textarea
            id={id}
            data-testid="project-objective"
            {...register("objective", { required: true })}
            rows={2}
            className="input w-full"
            placeholder="What does done look like?"
          />
        )}
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        <FormField label="Status">
          {(id) => (
            <select id={id} data-testid="project-status" {...register("status")} className="input w-full">
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
          )}
        </FormField>
        <FormField label="Priority (1–10)">
          {(id) => (
            <input
              id={id}
              data-testid="project-priority"
              type="number"
              min={1}
              max={10}
              {...register("priority", { valueAsNumber: true })}
              className="input w-full"
            />
          )}
        </FormField>
      </div>

      <FormField label="Target Date">
        {(id) => (
          <input id={id} data-testid="project-target-date" type="date" {...register("target_date", { setValueAs: (v) => v || null })} className="input w-full" />
        )}
      </FormField>

      <FormField label="Responsible (RACI)">
        {(id) => (
          <Controller
            name="raci_responsible"
            control={control}
            render={({ field }) => (
              <TagInput
                id={id}
                testId="project-raci-responsible"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Add name..."
                suggestions={people}
              />
            )}
          />
        )}
      </FormField>

      <FormField label="Consulted (RACI)">
        {(id) => (
          <Controller
            name="raci_consulted"
            control={control}
            render={({ field }) => (
              <TagInput
                id={id}
                testId="project-raci-consulted"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Add name..."
                suggestions={people}
              />
            )}
          />
        )}
      </FormField>

      <FormField label="Related Projects / Working Groups">
        {(id) => (
          <Controller
            name="related_ids"
            control={control}
            render={({ field }) => (
              <TagInput
                id={id}
                testId="project-related-ids"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Search by name or ID..."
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
              <TagInput
                id={id}
                testId="project-links"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="Add URL or reference..."
              />
            )}
          />
        )}
      </FormField>

      <div className="flex gap-3 pt-2">
        <button type="submit" data-testid="project-submit" disabled={isLoading} className="btn-primary flex-1">
          {isLoading ? "Saving…" : "Save"}
        </button>
        <button type="button" data-testid="project-cancel" onClick={onCancel} className="btn-secondary flex-1">
          Cancel
        </button>
      </div>
    </form>
  );
}
