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
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      {fixedItemType && <input type="hidden" {...register("item_type")} value={fixedItemType} />}
      {!fixedItemType && (
        <div>
          <label className="block text-xs text-gray-400 mb-1">Type</label>
          <select {...register("item_type")} className="input w-full">
            <option value="project">Project</option>
            <option value="working_group">Working Group</option>
          </select>
        </div>
      )}

      <div>
        <label className="block text-xs text-gray-400 mb-1">Name</label>
        <input
          type="text"
          {...register("name", { required: true })}
          className="input w-full"
          placeholder="Short project name"
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Objective *</label>
        <textarea
          {...register("objective", { required: true })}
          rows={2}
          className="input w-full"
          placeholder="What does done look like?"
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-gray-400 mb-1">Status</label>
          <select {...register("status")} className="input w-full">
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-gray-400 mb-1">Priority (1–10)</label>
          <input
            type="number"
            min={1}
            max={10}
            {...register("priority", { valueAsNumber: true })}
            className="input w-full"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Target Date</label>
        <input type="date" {...register("target_date", { setValueAs: (v) => v || null })} className="input w-full" />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Responsible (RACI)</label>
        <Controller
          name="raci_responsible"
          control={control}
          render={({ field }) => (
            <TagInput
              value={field.value ?? []}
              onChange={field.onChange}
              placeholder="Add name..."
              suggestions={people}
            />
          )}
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Consulted (RACI)</label>
        <Controller
          name="raci_consulted"
          control={control}
          render={({ field }) => (
            <TagInput
              value={field.value ?? []}
              onChange={field.onChange}
              placeholder="Add name..."
              suggestions={people}
            />
          )}
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Related Projects / Working Groups</label>
        <Controller
          name="related_ids"
          control={control}
          render={({ field }) => (
            <TagInput
              value={field.value ?? []}
              onChange={field.onChange}
              placeholder="Search by name or ID..."
              suggestionItems={projectSuggestions}
            />
          )}
        />
      </div>

      <div>
        <label className="block text-xs text-gray-400 mb-1">Links</label>
        <Controller
          name="links"
          control={control}
          render={({ field }) => (
            <TagInput
              value={field.value ?? []}
              onChange={field.onChange}
              placeholder="Add URL or reference..."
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
