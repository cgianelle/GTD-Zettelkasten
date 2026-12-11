import { apiClient } from "./client";
import type { InboxItem } from "../types";

export const inboxApi = {
  list: (params: Record<string, unknown> = {}) =>
    apiClient.get<InboxItem[]>("/inbox", { params }).then((r) => r.data),

  create: (data: Partial<InboxItem>) =>
    apiClient.post<InboxItem>("/inbox", data).then((r) => r.data),

  update: (id: string, data: Partial<InboxItem>) =>
    apiClient.patch<InboxItem>(`/inbox/${encodeURIComponent(id)}`, data).then((r) => r.data),

  process: (id: string, target_type?: string, target_id?: string) =>
    apiClient
      .post<InboxItem>(`/inbox/${encodeURIComponent(id)}/process`, { target_type, target_id })
      .then((r) => r.data),

  remove: (id: string) =>
    apiClient.delete(`/inbox/${encodeURIComponent(id)}`),
};
