import FormField from "../ui/FormField";
import { useForm, Controller } from "react-hook-form";
import TagInput from "../ui/TagInput";
import Combobox from "../ui/Combobox";
import { useNotes } from "../../hooks/useNotes";
import { useProjects } from "../../hooks/useProjects";
import type { Issue } from "../../types";

const STATUS_OPTIONS: Issue["status"][] = ["backlog", "todo", "in-progress", "in-review", "done"];

interface IssueFormProps {
  defaultValues?: Partial<Issue>;
  onSubmit: (data: Partial<Issue>) => void;
  onCancel: () => void;
  isLoading?: boolean;
  /** Hide the project_id field when it is pre-set by context (e.g. project detail page) */
  hideProjectId?: boolean;
}

export default function IssueForm({ defaultValues, onSubmit, onCancel, isLoading, hideProjectId }: IssueFormProps) {
  const { data: allNotes = [] } = useNotes();
  const { data: allProjects = [] } = useProjects({ include_archived: false });

  const projectSuggestions = allProjects.map((p) => ({
    value: p.id,
    label: p.id,
    sublabel: `[${p.item_type === "working_group" ? "WG" : "P"}] ${p.name ?? p.objective.slice(0, 60)}`,
  }));

  const noteSuggestions = allNotes.map((n) => ({
    value: n.id,
    label: n.id,
    sublabel: n.details.slice(0, 80),
  }));

  const { register, handleSubmit, control } = useForm<Partial<Issue>>({
    defaultValues: defaultValues ?? {
      status: "backlog",
      priority: 5,
      linked_note_ids: [],
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="issue-form">
      {!hideProjectId && (
        <FormField label="Project / Working Group *">
          {(id) => (
            <Controller
              name="project_id"
              control={control}
              rules={{ required: true }}
              render={({ field }) => (
                <Combobox
                  id={id}
                  testId="issue-project-id"
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  placeholder="Search by ID or name…"
                  items={projectSuggestions}
                />
              )}
            />
          )}
        </FormField>
      )}

      <FormField label="Title *">
        {(id) => (
          <input
            id={id}
            data-testid="issue-title"
            type="text"
            {...register("title", { required: true })}
            className="input w-full"
            placeholder="Short summary of the issue"
          />
        )}
      </FormField>

      <FormField label="Description">
        {(id) => (
          <textarea
            id={id}
            data-testid="issue-description"
            {...register("description", { setValueAs: (v) => v || null })}
            rows={4}
            className="input w-full"
            placeholder="Details, acceptance criteria, context…"
          />
        )}
      </FormField>

      <div className="grid grid-cols-2 gap-3">
        <FormField label="Status">
          {(id) => (
            <select id={id} data-testid="issue-status" {...register("status")} className="input w-full">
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
              data-testid="issue-priority"
              type="number"
              min={1}
              max={10}
              {...register("priority", { valueAsNumber: true })}
              className="input w-full"
            />
          )}
        </FormField>
      </div>

      <FormField label="Linked Notes">
        {(id) => (
          <Controller
            name="linked_note_ids"
            control={control}
            render={({ field }) => (
              <TagInput
                id={id}
                testId="issue-linked-note-ids"
                value={field.value ?? []}
                onChange={field.onChange}
                placeholder="n001"
                suggestionItems={noteSuggestions}
              />
            )}
          />
        )}
      </FormField>

      <div className="flex gap-3 pt-2">
        <button type="submit" data-testid="issue-submit" disabled={isLoading} className="btn-primary flex-1">
          {isLoading ? "Saving…" : "Save"}
        </button>
        <button type="button" data-testid="issue-cancel" onClick={onCancel} className="btn-secondary flex-1">
          Cancel
        </button>
      </div>
    </form>
  );
}
