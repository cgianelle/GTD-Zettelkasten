import { apiClient } from "./client";
import type { SearchResult } from "../types";

export const searchApi = {
  search: (q: string, context?: string) =>
    apiClient.get<SearchResult[]>("/search", { params: { q, context } }).then((r) => r.data),
};
