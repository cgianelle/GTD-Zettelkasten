import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useHeatmap } from "../hooks/useIssues";

const PERIOD_OPTIONS = [
  { value: "this_week", label: "This Week" },
  { value: "4w", label: "Last 4 Weeks" },
  { value: "3m", label: "Last 3 Months" },
  { value: "6m", label: "Last 6 Months" },
  { value: "12m", label: "Last 12 Months" },
];

function heatColor(count: number, max: number): string {
  if (count === 0) return "bg-gray-800";
  const intensity = max > 0 ? count / max : 0;
  if (intensity < 0.2) return "bg-blue-200";
  if (intensity < 0.4) return "bg-blue-400";
  if (intensity < 0.6) return "bg-blue-600";
  if (intensity < 0.8) return "bg-blue-800";
  return "bg-blue-950";
}

export default function HeatMapPage() {
  const [period, setPeriod] = useState("3m");
  const { data, isLoading } = useHeatmap(period);
  const navigate = useNavigate();

  const maxCount = data
    ? Math.max(1, ...data.entries.flatMap((e) => e.buckets))
    : 1;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-100">Attention Heat Map</h1>
          <p className="text-xs text-gray-500 mt-1">
            Activity (actions, notes, agenda, issues) created per project over time
          </p>
        </div>
        <div className="flex gap-1">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setPeriod(opt.value)}
              className={`px-3 py-1.5 rounded text-xs font-medium transition-colors ${
                period === opt.value
                  ? "bg-blue-700 text-white"
                  : "bg-gray-800 text-gray-400 hover:text-gray-200"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {isLoading && <p className="text-gray-500 text-sm">Loading…</p>}

      {data && data.entries.length === 0 && (
        <p className="text-gray-600 text-sm italic">
          No activity recorded in this period. Create some actions, notes, or agenda items linked to projects.
        </p>
      )}

      {data && data.entries.length > 0 && (
        <div className="overflow-x-auto">
          <div className="card p-0 overflow-hidden">
            {/* Header row */}
            <div className="grid border-b border-gray-800"
              style={{ gridTemplateColumns: `220px repeat(${data.bucket_labels.length}, minmax(60px, 1fr))` }}
            >
              <div className="px-3 py-2 text-xs text-gray-500 font-medium">Project</div>
              {data.bucket_labels.map((label) => (
                <div key={label} className="px-2 py-2 text-xs text-gray-500 text-center font-medium truncate">
                  {label}
                </div>
              ))}
            </div>

            {/* Data rows */}
            {data.entries.map((entry) => (
              <div
                key={entry.project_id}
                className="grid border-b border-gray-800/50 hover:bg-gray-800/20 transition-colors group"
                style={{ gridTemplateColumns: `220px repeat(${data.bucket_labels.length}, minmax(60px, 1fr))` }}
              >
                <div className="px-3 py-2 flex items-center gap-2 min-w-0">
                  <button
                    onClick={() => navigate(`/projects/${encodeURIComponent(entry.project_id)}`)}
                    className="text-left min-w-0"
                  >
                    <span className="font-mono text-xs text-gray-500 mr-1.5">{entry.project_id}</span>
                    <span className="text-xs text-gray-300 group-hover:text-white transition-colors truncate block">
                      {entry.project_name}
                    </span>
                  </button>
                </div>
                {entry.buckets.map((count, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-center py-2"
                    title={`${count} item${count !== 1 ? "s" : ""} in ${data.bucket_labels[i]}`}
                  >
                    <div
                      className={`w-8 h-8 rounded flex items-center justify-center text-xs font-medium transition-colors ${heatColor(count, maxCount)} ${count === 0 ? "text-gray-700" : count / maxCount < 0.4 ? "text-gray-800" : "text-white"}`}
                    >
                      {count > 0 ? count : ""}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Legend */}
          <div className="flex items-center gap-2 mt-3 justify-end">
            <span className="text-xs text-gray-600">Less</span>
            {["bg-gray-800", "bg-blue-200", "bg-blue-400", "bg-blue-600", "bg-blue-800", "bg-blue-950"].map((cls) => (
              <div key={cls} className={`w-4 h-4 rounded ${cls}`} />
            ))}
            <span className="text-xs text-gray-600">More</span>
          </div>
        </div>
      )}
    </div>
  );
}
