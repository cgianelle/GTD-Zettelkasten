import { apiClient } from "./client";
import type { WaitingFor } from "../types";

export const waitingForApi = {
  list: (params: Record<string, unknown> = {}) =>
    apiClient.get<WaitingFor[]>("/waiting-for", { params }).then((r) => r.data),

  get: (id: string) =>
    apiClient.get<WaitingFor>(`/waiting-for/${encodeURIComponent(id)}`).then((r) => r.data),

  create: (data: Partial<WaitingFor>) =>
    apiClient.post<WaitingFor>("/waiting-for", data).then((r) => r.data),

  update: (id: string, data: Partial<WaitingFor>) =>
    apiClient.patch<WaitingFor>(`/waiting-for/${encodeURIComponent(id)}`, data).then((r) => r.data),

  resolve: (id: string) =>
    apiClient.post<WaitingFor>(`/waiting-for/${encodeURIComponent(id)}/resolve`).then((r) => r.data),

  remove: (id: string) =>
    apiClient.delete(`/waiting-for/${encodeURIComponent(id)}`),
};
