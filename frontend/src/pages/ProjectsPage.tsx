import { useState } from "react";
import { Link } from "react-router-dom";
import { useProjects, useCreateProject, useArchiveProject } from "../hooks/useProjects";
import { useFavorites } from "../hooks/useFavorites";
import Modal from "../components/ui/Modal";
import Badge from "../components/ui/Badge";
import IDChip from "../components/ui/IDChip";
import ProjectForm from "../components/forms/ProjectForm";
import type { Project } from "../types";

const STATUS_FILTER_OPTIONS = ["all", "planning", "in-progress", "blocked", "paused", "completed", "abandoned"];

export default function ProjectsPage() {
  const [statusFilter, setStatusFilter] = useState("all");
  const [showCreate, setShowCreate] = useState(false);
  const [includeArchived, setIncludeArchived] = useState(false);

  const { data: projects = [], isLoading } = useProjects({
    status: statusFilter === "all" ? undefined : statusFilter,
    include_archived: includeArchived,
    item_type: "project",
  });

  const createProject = useCreateProject();
  const archiveProject = useArchiveProject();
  const { toggle, isFavorite } = useFavorites();

  const handleCreate = (data: Partial<Project>) => {
    createProject.mutate(data, { onSuccess: () => setShowCreate(false) });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-gray-100">Projects</h1>
        <button onClick={() => setShowCreate(true)} data-testid="new-project" className="btn-primary">+ New Project</button>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="flex gap-1 bg-gray-800 rounded-lg p-1">
          {STATUS_FILTER_OPTIONS.map((s) => (
            <button
              key={s}
              onClick={() => setStatusFilter(s)}
              className={`px-3 py-1 rounded-md text-xs font-medium capitalize transition-colors ${
                statusFilter === s ? "bg-gray-600 text-white" : "text-gray-400 hover:text-gray-200"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-xs text-gray-400 cursor-pointer">
          <input
            type="checkbox"
            data-testid="include-archived"
            checked={includeArchived}
            onChange={(e) => setIncludeArchived(e.target.checked)}
            className="rounded"
          />
          Include archived
        </label>
      </div>

      {/* Grid */}
      {isLoading ? (
        <p className="text-gray-500">Loading...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => (
            <div key={p.id} data-testid="project-row" data-id={p.id} className="card space-y-3 hover:border-gray-700 transition-colors">
              <div className="flex items-start justify-between gap-2">
                <div className="flex gap-2 items-center flex-wrap">
                  <IDChip id={p.id} />
                  <Badge label={p.status} />
                </div>
                <span className="text-xs text-gray-500 flex-shrink-0">P{p.priority}</span>
              </div>
              <Link to={`/projects/${encodeURIComponent(p.id)}`} className="block">
                {p.name && (
                  <p className="text-xs font-semibold text-blue-400 uppercase tracking-wide mb-0.5">
                    {p.name}
                  </p>
                )}
                <p className="text-sm font-medium text-gray-100 hover:text-blue-400 transition-colors line-clamp-2">
                  {p.objective}
                </p>
              </Link>
              {p.raci_responsible.length > 0 && (
                <p className="text-xs text-gray-500">{p.raci_responsible.join(", ")}</p>
              )}
              <div className="flex items-center gap-2 flex-wrap">
                {p.target_date && (
                  <span className="text-xs text-amber-400">Due: {p.target_date}</span>
                )}
                <div className="ml-auto flex items-center gap-2">
                  <button
                    onClick={() => toggle(p.id)}
                    className={`text-sm transition-colors ${isFavorite(p.id) ? "text-amber-400" : "text-gray-600 hover:text-amber-400"}`}
                    title={isFavorite(p.id) ? "Remove from favorites" : "Add to favorites"}
                  >
                    {isFavorite(p.id) ? "★" : "☆"}
                  </button>
                  <button
                    onClick={() => archiveProject.mutate(p.id)}
                    className="text-xs text-gray-600 hover:text-red-400 transition-colors"
                  >
                    Archive
                  </button>
                </div>
              </div>
            </div>
          ))}
          {projects.length === 0 && (
            <p className="text-gray-500 col-span-3">No projects found.</p>
          )}
        </div>
      )}

      {showCreate && (
        <Modal title="New Project" onClose={() => setShowCreate(false)}>
          <ProjectForm
            fixedItemType="project"
            onSubmit={handleCreate}
            onCancel={() => setShowCreate(false)}
            isLoading={createProject.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
