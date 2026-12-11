import { apiClient } from "./client";
import type { Note } from "../types";

export const notesApi = {
  list: (params: Record<string, unknown> = {}) =>
    apiClient.get<Note[]>("/notes", { params }).then((r) => r.data),

  get: (id: string) =>
    apiClient.get<Note>(`/notes/${encodeURIComponent(id)}`).then((r) => r.data),

  create: (data: Partial<Note>) =>
    apiClient.post<Note>("/notes", data).then((r) => r.data),

  update: (id: string, data: Partial<Note>) =>
    apiClient.patch<Note>(`/notes/${encodeURIComponent(id)}`, data).then((r) => r.data),

  delete: (id: string) =>
    apiClient.delete(`/notes/${encodeURIComponent(id)}`),
};
