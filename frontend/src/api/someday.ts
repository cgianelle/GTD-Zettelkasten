import { apiClient } from "./client";
import type { Someday } from "../types";

export const somedayApi = {
  list: (params: Record<string, unknown> = {}) =>
    apiClient.get<Someday[]>("/someday", { params }).then((r) => r.data),

  get: (id: string) =>
    apiClient.get<Someday>(`/someday/${encodeURIComponent(id)}`).then((r) => r.data),

  create: (data: Partial<Someday>) =>
    apiClient.post<Someday>("/someday", data).then((r) => r.data),

  update: (id: string, data: Partial<Someday>) =>
    apiClient.patch<Someday>(`/someday/${encodeURIComponent(id)}`, data).then((r) => r.data),

  promote: (id: string) =>
    apiClient.post<Someday>(`/someday/${encodeURIComponent(id)}/promote`).then((r) => r.data),

  remove: (id: string) =>
    apiClient.delete(`/someday/${encodeURIComponent(id)}`),
};
