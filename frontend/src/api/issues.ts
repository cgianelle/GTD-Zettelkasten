import { apiClient } from "./client";
import type { Issue, HeatmapData } from "../types";

export const issuesApi = {
  list: (params: Record<string, unknown> = {}) =>
    apiClient.get<Issue[]>("/issues", { params }).then((r) => r.data),

  get: (id: string) =>
    apiClient.get<Issue>(`/issues/${encodeURIComponent(id)}`).then((r) => r.data),

  create: (data: Partial<Issue>) =>
    apiClient.post<Issue>("/issues", data).then((r) => r.data),

  update: (id: string, data: Partial<Issue>) =>
    apiClient.patch<Issue>(`/issues/${encodeURIComponent(id)}`, data).then((r) => r.data),

  remove: (id: string) =>
    apiClient.delete(`/issues/${encodeURIComponent(id)}`),
};

export const heatmapApi = {
  get: (period: string) =>
    apiClient.get<HeatmapData>("/heatmap", { params: { period } }).then((r) => r.data),
};
