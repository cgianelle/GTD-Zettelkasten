import { useSearchParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { searchApi } from "../api/search";
import IDChip from "../components/ui/IDChip";
import Badge from "../components/ui/Badge";

const ENTITY_ROUTES: Record<string, string> = {
  project: "/projects",
  working_group: "/projects",
  action: "/actions",
  waiting_for: "/waiting-for",
  someday: "/someday",
  inbox: "/inbox",
};

const ENTITY_LABELS: Record<string, string> = {
  project: "Project",
  working_group: "Working Group",
  action: "Action",
  waiting_for: "Waiting For",
  note: "Note",
  someday: "Someday",
  inbox: "Inbox",
};

const ENTITY_COLORS: Record<string, string> = {
  project: "text-blue-400",
  working_group: "text-blue-400",
  action: "text-green-400",
  waiting_for: "text-amber-400",
  note: "text-purple-400",
  someday: "text-gray-400",
  inbox: "text-orange-400",
};

export default function SearchPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const q = searchParams.get("q") ?? "";

  const { data: results = [], isLoading } = useQuery({
    queryKey: ["search", q],
    queryFn: () => searchApi.search(q),
    enabled: !!q,
  });

  return (
    <div className="space-y-4 max-w-2xl">
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-bold text-gray-100">Search Results</h1>
        {q && <span className="text-sm text-gray-400">for "{q}"</span>}
      </div>

      {!q ? (
        <p className="text-gray-500 italic">Enter a search query in the top bar.</p>
      ) : isLoading ? (
        <p className="text-gray-500">Searching...</p>
      ) : results.length === 0 ? (
        <p className="text-gray-600 italic">No results found for "{q}".</p>
      ) : (
        <>
          <p className="text-xs text-gray-500">{results.length} result{results.length !== 1 ? "s" : ""}</p>
          <div className="space-y-2">
            {results.map((r) => {
              const route = ENTITY_ROUTES[r.entity_type];
              const navigable = !!route;
              return (
                <div
                  key={`${r.entity_type}-${r.id}`}
                  className={`card ${navigable ? "cursor-pointer hover:border-gray-600" : ""} transition-colors`}
                  onClick={() => navigable && navigate(`${route}/${encodeURIComponent(r.id)}`)}
                >
                  <div className="flex items-center gap-3 mb-1 flex-wrap">
                    <IDChip id={r.id} clickable={false} />
                    <span className={`text-xs font-medium ${ENTITY_COLORS[r.entity_type] ?? "text-gray-400"}`}>
                      {ENTITY_LABELS[r.entity_type] ?? r.entity_type}
                    </span>
                    <Badge label={r.status} />
                  </div>
                  <p className="text-sm text-gray-200 line-clamp-2">{r.title}</p>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
