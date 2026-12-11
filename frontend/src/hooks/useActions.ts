import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { actionsApi } from "../api/actions";
import type { NextAction } from "../types";

export function useActions(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["actions", params],
    queryFn: () => actionsApi.list(params),
  });
}

export function useAction(id: string) {
  return useQuery({
    queryKey: ["actions", id],
    queryFn: () => actionsApi.get(id),
    enabled: !!id,
  });
}

export function useCreateAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<NextAction>) => actionsApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["actions"] }),
  });
}

export function useUpdateAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<NextAction> }) =>
      actionsApi.update(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["actions"] }),
  });
}

export function useCompleteAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => actionsApi.complete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["actions"] }),
  });
}

export function useRemoveAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => actionsApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["actions"] }),
  });
}
