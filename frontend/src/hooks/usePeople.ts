import { useQuery } from "@tanstack/react-query";
import { projectsApi } from "../api/projects";

/** Returns a sorted list of unique people names sourced from project RACI fields. */
export function usePeople() {
  const { data: projects = [] } = useQuery({
    queryKey: ["projects", {}],
    queryFn: () => projectsApi.list({}),
    staleTime: 60_000,
  });

  const names = [
    ...new Set(
      projects.flatMap((p) => [...(p.raci_responsible ?? []), ...(p.raci_consulted ?? [])])
    ),
  ].sort();

  return names;
}
