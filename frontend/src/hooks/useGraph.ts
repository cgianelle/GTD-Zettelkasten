import { useQuery } from "@tanstack/react-query";
import { graphApi } from "../api/graph";

export function useGraph(params: Record<string, unknown> = {}) {
  return useQuery({
    queryKey: ["graph", params],
    queryFn: () => graphApi.get(params),
    staleTime: 60_000,
  });
}
