import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { agendaApi } from "../api/agenda";
import type { Agenda } from "../types";

export function useAgenda(params?: { project_id?: string; status?: string }) {
  return useQuery({
    queryKey: ["agenda", params],
    queryFn: () => agendaApi.list(params),
  });
}

export function useCreateAgenda() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Agenda>) => agendaApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agenda"] }),
  });
}

export function useUpdateAgenda() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Agenda> }) =>
      agendaApi.update(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agenda"] }),
  });
}

export function useCompleteAgenda() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => agendaApi.complete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agenda"] }),
  });
}

export function useReopenAgenda() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => agendaApi.reopen(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["agenda"] }),
  });
}
