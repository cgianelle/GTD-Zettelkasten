import { apiClient } from "./client";
import type { NextAction } from "../types";

export const actionsApi = {
  list: (params: Record<string, unknown> = {}) =>
    apiClient.get<NextAction[]>("/actions", { params }).then((r) => r.data),

  get: (id: string) =>
    apiClient.get<NextAction>(`/actions/${encodeURIComponent(id)}`).then((r) => r.data),

  create: (data: Partial<NextAction>) =>
    apiClient.post<NextAction>("/actions", data).then((r) => r.data),

  update: (id: string, data: Partial<NextAction>) =>
    apiClient.patch<NextAction>(`/actions/${encodeURIComponent(id)}`, data).then((r) => r.data),

  complete: (id: string) =>
    apiClient.post<NextAction>(`/actions/${encodeURIComponent(id)}/complete`).then((r) => r.data),

  remove: (id: string) =>
    apiClient.delete(`/actions/${encodeURIComponent(id)}`),
};
