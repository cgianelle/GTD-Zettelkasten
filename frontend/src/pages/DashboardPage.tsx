import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useProjects } from "../hooks/useProjects";
import { useActions } from "../hooks/useActions";
import { useWaitingFor } from "../hooks/useWaitingFor";
import { useInbox } from "../hooks/useInbox";
import Badge from "../components/ui/Badge";
import IDChip from "../components/ui/IDChip";
import type { Project, NextAction, WaitingFor } from "../types";

const KANBAN_COLUMNS: { status: string; label: string }[] = [
  { status: "planning", label: "Planning" },
  { status: "in-progress", label: "In Progress" },
  { status: "blocked", label: "Blocked" },
  { status: "paused", label: "Paused" },
];

function ProjectCard({ project }: { project: Project }) {
  return (
    <Link
      to={`/projects/${encodeURIComponent(project.id)}`}
      className="block card hover:border-gray-700 transition-colors cursor-pointer"
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <IDChip id={project.id} clickable={false} />
        <span className="text-xs text-gray-500">P{project.priority}</span>
      </div>
      {project.name && (
        <p className="text-xs font-semibold text-blue-400 uppercase tracking-wide mb-0.5">{project.name}</p>
      )}
      <p className="text-sm text-gray-200 line-clamp-2">{project.objective}</p>
      {project.raci_responsible.length > 0 && (
        <p className="text-xs text-gray-500 mt-2">{project.raci_responsible.slice(0, 2).join(", ")}</p>
      )}
      {project.target_date && (
        <p className="text-xs text-amber-500 mt-1">Due: {project.target_date}</p>
      )}
    </Link>
  );
}

function ActionRow({ action }: { action: NextAction }) {
  return (
    <div className="flex items-start gap-3 py-2 border-b border-gray-800 last:border-0">
      <IDChip id={action.id} />
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-200 line-clamp-1">{action.description}</p>
        <div className="flex gap-2 mt-1 flex-wrap">
          {action.project_ids.map((pid) => (
            <span key={pid} className="text-xs text-blue-400">{pid}</span>
          ))}
          {action.deadline && (
            <span className="text-xs text-amber-400">Due: {action.deadline}</span>
          )}
        </div>
      </div>
    </div>
  );
}

function WFRow({ item }: { item: WaitingFor }) {
  return (
    <div className="flex items-start gap-3 py-2 border-b border-gray-800 last:border-0">
      <IDChip id={item.id} />
      <div className="flex-1 min-w-0">
        <p className="text-sm text-gray-200 line-clamp-1">{item.description}</p>
        <p className="text-xs text-gray-500 mt-0.5">
          Waiting on: {item.who.join(", ")}
        </p>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const { data: projects = [] } = useProjects({ item_type: "project" });
  const { data: actions = [] } = useActions({});
  const { data: waitingFor = [] } = useWaitingFor({});
  const { data: inbox = [] } = useInbox({});

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold text-gray-100">Dashboard</h1>

      {/* Inbox alert */}
      {inbox.length > 0 && (
        <Link
          to="/inbox"
          className="flex items-center gap-3 card border-amber-900/40 bg-amber-950/20 hover:border-amber-700 transition-colors"
        >
          <span className="text-2xl">📥</span>
          <div>
            <p className="text-sm font-medium text-amber-300">{inbox.length} item{inbox.length !== 1 ? "s" : ""} in Inbox</p>
            <p className="text-xs text-gray-500">Process these to keep your system clean</p>
          </div>
        </Link>
      )}

      {/* Kanban */}
      <section>
        <h2 className="text-sm font-semibold text-gray-400 uppercase tracking-wide mb-3">Projects</h2>
        <div className="grid grid-cols-4 gap-4">
          {KANBAN_COLUMNS.map((col) => {
            const items = projects.filter((p) => p.status === col.status);
            return (
              <div key={col.status}>
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-medium text-gray-400 uppercase tracking-wide">{col.label}</span>
                  <span className="text-xs bg-gray-800 text-gray-500 rounded-full px-1.5">{items.length}</span>
                </div>
                <div className="space-y-2">
                  {items.map((p) => <ProjectCard key={p.id} project={p} />)}
                  {items.length === 0 && (
                    <p className="text-xs text-gray-600 italic">None</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Open loops */}
      <div className="grid grid-cols-2 gap-6">
        <section className="card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-300">Next Actions</h2>
            <Link to="/actions" className="text-xs text-blue-400 hover:text-blue-300">View all →</Link>
          </div>
          {actions.slice(0, 8).map((a) => <ActionRow key={a.id} action={a} />)}
          {actions.length === 0 && <p className="text-sm text-gray-600 italic">No open actions</p>}
        </section>

        <section className="card">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-300">Waiting For</h2>
            <Link to="/waiting-for" className="text-xs text-blue-400 hover:text-blue-300">View all →</Link>
          </div>
          {waitingFor.slice(0, 8).map((w) => <WFRow key={w.id} item={w} />)}
          {waitingFor.length === 0 && <p className="text-sm text-gray-600 italic">Nothing waiting</p>}
        </section>
      </div>
    </div>
  );
}
