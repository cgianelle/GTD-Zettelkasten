import { apiClient } from "./client";
import type { Agenda } from "../types";

export const agendaApi = {
  list: (params?: { project_id?: string; status?: string }) =>
    apiClient
      .get<Agenda[]>("/agenda", { params })
      .then((r) => r.data),

  get: (id: string) =>
    apiClient.get<Agenda>(`/agenda/${encodeURIComponent(id)}`).then((r) => r.data),

  create: (data: Partial<Agenda>) =>
    apiClient.post<Agenda>("/agenda", data).then((r) => r.data),

  update: (id: string, data: Partial<Agenda>) =>
    apiClient.patch<Agenda>(`/agenda/${encodeURIComponent(id)}`, data).then((r) => r.data),

  complete: (id: string) =>
    apiClient.post<Agenda>(`/agenda/${encodeURIComponent(id)}/complete`).then((r) => r.data),

  reopen: (id: string) =>
    apiClient.post<Agenda>(`/agenda/${encodeURIComponent(id)}/reopen`).then((r) => r.data),
};
