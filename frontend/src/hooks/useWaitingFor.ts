import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { waitingForApi } from "../api/waitingFor";
import type { WaitingFor } from "../types";

export function useWaitingFor(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["waiting-for", params],
    queryFn: () => waitingForApi.list(params),
  });
}

export function useWaitingForItem(id: string) {
  return useQuery({
    queryKey: ["waiting-for", id],
    queryFn: () => waitingForApi.get(id),
    enabled: !!id,
  });
}

export function useCreateWaitingFor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<WaitingFor>) => waitingForApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["waiting-for"] }),
  });
}

export function useUpdateWaitingFor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<WaitingFor> }) =>
      waitingForApi.update(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["waiting-for"] }),
  });
}

export function useResolveWaitingFor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => waitingForApi.resolve(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["waiting-for"] }),
  });
}

export function useRemoveWaitingFor() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => waitingForApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["waiting-for"] }),
  });
}
