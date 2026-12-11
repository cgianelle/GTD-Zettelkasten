import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { issuesApi, heatmapApi } from "../api/issues";
import type { Issue } from "../types";

export function useIssues(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["issues", params],
    queryFn: () => issuesApi.list(params),
  });
}

export function useCreateIssue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Partial<Issue>) => issuesApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["issues"] }),
  });
}

export function useUpdateIssue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<Issue> }) =>
      issuesApi.update(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["issues"] }),
  });
}

export function useDeleteIssue() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => issuesApi.remove(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["issues"] }),
  });
}

export function useHeatmap(period: string) {
  return useQuery({
    queryKey: ["heatmap", period],
    queryFn: () => heatmapApi.get(period),
  });
}
