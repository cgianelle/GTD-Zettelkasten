import { useQuery } from "@tanstack/react-query";
import { projectsApi } from "../api/projects";
import { actionsApi } from "../api/actions";
import { waitingForApi } from "../api/waitingFor";
import { somedayApi } from "../api/someday";

/** Returns suggestionItems (id + sublabel) for all referenceable entities. */
export function useEntitySuggestions() {
  const { data: projects = [] } = useQuery({
    queryKey: ["projects", {}],
    queryFn: () => projectsApi.list({}),
    staleTime: 60_000,
  });
  const { data: actions = [] } = useQuery({
    queryKey: ["actions", {}],
    queryFn: () => actionsApi.list({}),
    staleTime: 60_000,
  });
  const { data: waitingFor = [] } = useQuery({
    queryKey: ["waiting-for", {}],
    queryFn: () => waitingForApi.list({}),
    staleTime: 60_000,
  });
  const { data: someday = [] } = useQuery({
    queryKey: ["someday", {}],
    queryFn: () => somedayApi.list({}),
    staleTime: 60_000,
  });

  return [
    ...projects.map((p) => ({ value: p.id, label: p.id, sublabel: p.name ?? p.objective })),
    ...actions.map((a) => ({ value: a.id, label: a.id, sublabel: a.description })),
    ...waitingFor.map((w) => ({ value: w.id, label: w.id, sublabel: w.description })),
    ...someday.map((s) => ({ value: s.id, label: s.id, sublabel: s.objective })),
  ];
}
