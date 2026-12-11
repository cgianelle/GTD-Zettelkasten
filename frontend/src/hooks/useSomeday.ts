import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { somedayApi } from "../api/someday";
import type { Someday } from "../types";

export function useSomeday(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["someday", params],
    queryFn: () => somedayApi.list(params),
  });
}

export function useSomedayItem(id: string) {
  return useQuery({
    queryKey: ["someday", id],
    queryFn: () => somedayApi.get(id),
    enabled: !!id,
  });
}

export function useCreateSomeday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Someday>) => somedayApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["someday"] }),
  });
}

export function useUpdateSomeday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Someday> }) =>
      somedayApi.update(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["someday"] }),
  });
}

export function usePromoteSomeday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => somedayApi.promote(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["someday"] });
      qc.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useRemoveSomeday() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => somedayApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["someday"] }),
  });
}
