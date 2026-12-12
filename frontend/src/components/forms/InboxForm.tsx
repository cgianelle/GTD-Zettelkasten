import FormField from "../ui/FormField";
import { useForm } from "react-hook-form";
import type { InboxItem } from "../../types";

interface InboxFormProps {
  onSubmit: (data: Partial<InboxItem>) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

export default function InboxForm({ onSubmit, onCancel, isLoading }: InboxFormProps) {
  const { register, handleSubmit } = useForm<Partial<InboxItem>>({
    defaultValues: {},
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" data-testid="inbox-form">
      <FormField label="Content *">
        {(id) => (
          <textarea
            id={id}
            data-testid="inbox-content"
            {...register("content", { required: true })}
            rows={4}
            className="input w-full"
            placeholder="Dump it here. Don't sort, don't judge."
            autoFocus
          />
        )}
      </FormField>
      <div className="flex gap-3 pt-2">
        <button type="submit" data-testid="inbox-submit" disabled={isLoading} className="btn-primary flex-1">
          {isLoading ? "Saving…" : "Capture"}
        </button>
        <button type="button" data-testid="inbox-cancel" onClick={onCancel} className="btn-secondary flex-1">
          Cancel
        </button>
      </div>
    </form>
  );
}
