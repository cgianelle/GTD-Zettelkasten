import { useNavigate } from "react-router-dom";
import { useArchiveProject } from "../../hooks/useProjects";
import { useFavorites } from "../../hooks/useFavorites";
import Badge from "../ui/Badge";
import IDChip from "../ui/IDChip";
import type { Project } from "../../types";

interface ProjectHeaderProps {
  project: Project;
  onEdit: () => void;
}

export default function ProjectHeader({ project, onEdit }: ProjectHeaderProps) {
  const navigate = useNavigate();
  const { toggle, isFavorite } = useFavorites();
  const archiveProject = useArchiveProject();
  const favorite = isFavorite(project.id);

  return (
    <div className="flex items-start gap-4" data-testid="project-header">
      <div className="flex-1">
        <div className="flex items-center gap-3 mb-2 flex-wrap">
          <IDChip id={project.id} />
          <Badge label={project.status} />
          <span className="text-xs text-gray-500">Priority: {project.priority}</span>
        </div>
        {project.name && (
          <p className="text-xs font-semibold text-blue-400 uppercase tracking-wide mb-1">{project.name}</p>
        )}
        <h1 className="text-xl font-bold text-gray-100" data-testid="project-title">{project.objective}</h1>
      </div>
      <div className="flex gap-2 flex-shrink-0 items-center">
        <button
          type="button"
          onClick={() => toggle(project.id)}
          aria-pressed={favorite}
          aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
          data-testid="project-favorite"
          className={`text-lg transition-colors ${favorite ? "text-amber-400" : "text-gray-600 hover:text-amber-400"}`}
          title={favorite ? "Remove from favorites" : "Add to favorites"}
        >
          <span aria-hidden="true">{favorite ? "★" : "☆"}</span>
        </button>
        <button type="button" onClick={onEdit} data-testid="project-edit" className="btn-secondary text-xs">
          Edit
        </button>
        <button
          type="button"
          onClick={() => archiveProject.mutate(project.id, { onSuccess: () => navigate("/projects") })}
          disabled={archiveProject.isPending}
          data-testid="project-archive"
          className="btn-ghost text-xs text-red-400"
        >
          Archive
        </button>
      </div>
    </div>
  );
}
