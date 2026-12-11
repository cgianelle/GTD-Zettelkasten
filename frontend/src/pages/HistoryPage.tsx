import { useState } from "react";
import { useProjects } from "../hooks/useProjects";
import { useActions } from "../hooks/useActions";
import { useWaitingFor } from "../hooks/useWaitingFor";
import Badge from "../components/ui/Badge";
import IDChip from "../components/ui/IDChip";

type EntityType = "projects" | "actions" | "waiting-for";

export default function HistoryPage() {
  const [entityType, setEntityType] = useState<EntityType>("actions");

  const { data: archivedProjects = [] } = useProjects({ include_archived: true });
  const { data: completedActions = [] } = useActions({ include_done: true, status: "completed" });
  const { data: resolvedWF = [] } = useWaitingFor({ include_resolved: true, status: "received" });

  const activeProjects = archivedProjects.filter((p) => p.archived_at !== null || ["completed", "abandoned"].includes(p.status));

  const tabs: { key: EntityType; label: string; count: number }[] = [
    { key: "actions", label: "Completed Actions", count: completedActions.length },
    { key: "waiting-for", label: "Resolved Waiting For", count: resolvedWF.length },
    { key: "projects", label: "Archived Projects", count: activeProjects.length },
  ];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold text-gray-100">History</h1>

      <div className="flex gap-1 border-b border-gray-800">
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setEntityType(t.key)}
            className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px flex items-center gap-2 ${
              entityType === t.key
                ? "border-blue-500 text-blue-400"
                : "border-transparent text-gray-500 hover:text-gray-300"
            }`}
          >
            {t.label}
            <span className="text-xs bg-gray-800 text-gray-500 rounded-full px-1.5">{t.count}</span>
          </button>
        ))}
      </div>

      <div className="space-y-2">
        {entityType === "actions" && (
          <>
            {completedActions.map((a) => (
              <div key={a.id} className="card opacity-75 flex items-start gap-3">
                <IDChip id={a.id} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-400 line-through">{a.description}</p>
                  <div className="flex gap-3 mt-1 flex-wrap">
                    {a.project_ids.map((pid) => (
                      <span key={pid} className="text-xs text-blue-400/60">{pid}</span>
                    ))}
                    {a.completed_at && (
                      <span className="text-xs text-green-500/60">
                        Completed: {new Date(a.completed_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {completedActions.length === 0 && <p className="text-gray-600 italic">No completed actions.</p>}
          </>
        )}

        {entityType === "waiting-for" && (
          <>
            {resolvedWF.map((w) => (
              <div key={w.id} className="card opacity-75 flex items-start gap-3">
                <IDChip id={w.id} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-400 line-through">{w.description}</p>
                  <p className="text-xs text-gray-500 mt-1">Was waiting on: {w.who.join(", ")}</p>
                  {w.resolved_at && (
                    <p className="text-xs text-green-500/60">
                      Received: {new Date(w.resolved_at).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>
            ))}
            {resolvedWF.length === 0 && <p className="text-gray-600 italic">No resolved items.</p>}
          </>
        )}

        {entityType === "projects" && (
          <>
            {activeProjects.map((p) => (
              <div key={p.id} className="card opacity-75 flex items-start gap-3">
                <IDChip id={p.id} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-gray-400">{p.objective}</p>
                  <div className="flex gap-2 mt-1">
                    <Badge label={p.status} />
                    {p.archived_at && (
                      <span className="text-xs text-gray-500">
                        Archived: {new Date(p.archived_at).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))}
            {activeProjects.length === 0 && <p className="text-gray-600 italic">No archived projects.</p>}
          </>
        )}
      </div>
    </div>
  );
}
