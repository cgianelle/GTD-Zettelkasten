import { apiClient } from "./client";
import type { GraphData } from "../types";

export const graphApi = {
  get: (params: Record<string, unknown> = {}) =>
    apiClient.get<GraphData>("/graph", { params }).then((r) => r.data),
};
