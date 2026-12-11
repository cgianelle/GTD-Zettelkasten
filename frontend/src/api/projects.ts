import { apiClient } from "./client";
import type { Project } from "../types";

export interface ProjectFilters {
  context?: string;
  status?: string;
  item_type?: string;
  include_archived?: boolean;
}

export const projectsApi = {
  list: (filters: ProjectFilters = {}) =>
    apiClient.get<Project[]>("/projects", { params: filters }).then((r) => r.data),

  get: (id: string) =>
    apiClient.get<Project>(`/projects/${encodeURIComponent(id)}`).then((r) => r.data),

  create: (data: Partial<Project>) =>
    apiClient.post<Project>("/projects", data).then((r) => r.data),

  update: (id: string, data: Partial<Project>) =>
    apiClient.patch<Project>(`/projects/${encodeURIComponent(id)}`, data).then((r) => r.data),

  archive: (id: string) =>
    apiClient.delete(`/projects/${encodeURIComponent(id)}`),
};
