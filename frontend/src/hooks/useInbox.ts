import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { inboxApi } from "../api/inbox";
import type { InboxItem } from "../types";

export function useInbox(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["inbox", params],
    queryFn: () => inboxApi.list(params),
  });
}

export function useCreateInbox() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<InboxItem>) => inboxApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["inbox"] }),
  });
}

export function useProcessInbox() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      target_type,
      target_id,
    }: {
      id: string;
      target_type?: string;
      target_id?: string;
    }) => inboxApi.process(id, target_type, target_id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["inbox"] }),
  });
}

export function useRemoveInbox() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => inboxApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["inbox"] }),
  });
}
