import { useProjects } from "../../hooks/useProjects";
import IDChip from "../ui/IDChip";
import type { Project } from "../../types";

function MetaItem({ label, children, wide = false }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "col-span-2" : undefined}>
      <p className="text-xs text-gray-500 mb-1">{label}</p>
      {children}
    </div>
  );
}

export default function ProjectMeta({ project }: { project: Project }) {
  const { data: allProjects = [] } = useProjects();
  const projectNameMap = Object.fromEntries(allProjects.map((p) => [p.id, p.name || p.id]));

  return (
    <div className="card grid grid-cols-2 gap-4 text-sm" data-testid="project-meta">
      {project.target_date && (
        <MetaItem label="Target Date">
          <p className="text-gray-200">{project.target_date}</p>
        </MetaItem>
      )}
      {project.raci_responsible.length > 0 && (
        <MetaItem label="Responsible">
          <p className="text-gray-200">{project.raci_responsible.join(", ")}</p>
        </MetaItem>
      )}
      {project.raci_consulted.length > 0 && (
        <MetaItem label="Consulted">
          <p className="text-gray-200">{project.raci_consulted.join(", ")}</p>
        </MetaItem>
      )}
      {project.related_ids.length > 0 && (
        <MetaItem label="Related" wide>
          <div className="flex flex-wrap gap-2">
            {project.related_ids.map((rid) => (
              <div key={rid} className="flex items-center gap-1.5">
                <IDChip id={rid} />
                {projectNameMap[rid] && projectNameMap[rid] !== rid && (
                  <span className="text-xs text-gray-300">{projectNameMap[rid]}</span>
                )}
              </div>
            ))}
          </div>
        </MetaItem>
      )}
      {project.links.length > 0 && (
        <MetaItem label="Links" wide>
          <div className="flex flex-wrap gap-2">
            {project.links.map((link) => (
              <a
                key={link}
                href={link.startsWith("http") ? link : undefined}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-blue-400 hover:underline break-all"
              >
                {link}
              </a>
            ))}
          </div>
        </MetaItem>
      )}
    </div>
  );
}
