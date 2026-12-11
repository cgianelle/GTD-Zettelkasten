import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useProject, useProjects, useUpdateProject, useArchiveProject } from "../hooks/useProjects";
import { useFavorites } from "../hooks/useFavorites";
import { useActions, useCreateAction, useUpdateAction, useCompleteAction, useRemoveAction } from "../hooks/useActions";
import { useWaitingFor, useCreateWaitingFor, useUpdateWaitingFor, useResolveWaitingFor } from "../hooks/useWaitingFor";
import { useNotes, useCreateNote } from "../hooks/useNotes";
import { useAgenda, useCreateAgenda, useUpdateAgenda, useCompleteAgenda } from "../hooks/useAgenda";
import Modal from "../components/ui/Modal";
import Badge from "../components/ui/Badge";
import IDChip from "../components/ui/IDChip";
import ActionForm from "../components/forms/ActionForm";
import WaitingForForm from "../components/forms/WaitingForForm";
import NoteForm from "../components/forms/NoteForm";
import ProjectForm from "../components/forms/ProjectForm";
import AgendaForm from "../components/forms/AgendaForm";
import { useUpdateNote, useDeleteNote } from "../hooks/useNotes";
import { useIssues, useCreateIssue, useUpdateIssue, useDeleteIssue } from "../hooks/useIssues";
import IssueForm from "../components/forms/IssueForm";
import CopyButton from "../components/ui/CopyButton";
import MarkdownContent from "../components/ui/MarkdownContent";
import type { NextAction, WaitingFor, Note, Agenda, Issue } from "../types";


type Tab = "actions" | "waiting-for" | "notes" | "agenda" | "issues";

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const projectId = decodeURIComponent(id!);
  const [activeTab, setActiveTab] = useState<Tab>("actions");
  const [showModal, setShowModal] = useState<"action" | "wf" | "note" | "edit" | "agenda" | "issue" | null>(null);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [editingAgenda, setEditingAgenda] = useState<Agenda | null>(null);
  const [noteTagFilter, setNoteTagFilter] = useState("");
  const [actionTagFilter, setActionTagFilter] = useState("");
  const [wfTagFilter, setWfTagFilter] = useState("");
  const [editingAction, setEditingAction] = useState<NextAction | null>(null);
  const [editingWaitingFor, setEditingWaitingFor] = useState<WaitingFor | null>(null);
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);
  const [convertingNote, setConvertingNote] = useState<Note | null>(null);
  const [deletingNote, setDeletingNote] = useState<Note | null>(null);
  const [deleteNoteConfirmId, setDeleteNoteConfirmId] = useState("");

  const { data: project, isLoading } = useProject(projectId);
  const { data: allProjects = [] } = useProjects();
  const projectNameMap = Object.fromEntries(allProjects.map((p) => [p.id, p.name || p.id]));
  const { toggle, isFavorite } = useFavorites();
  const { data: actions = [] } = useActions({ project_id: projectId, include_done: false });
  const { data: waitingFor = [] } = useWaitingFor({ project_id: projectId });
  const { data: notes = [] } = useNotes({ reference_id: projectId, ...(noteTagFilter ? { tag: noteTagFilter } : {}) });
  const { data: agendaItems = [] } = useAgenda({ project_id: projectId });
  const { data: issues = [] } = useIssues({ project_id: projectId });

  const updateProject = useUpdateProject();
  const archiveProject = useArchiveProject();
  const createAction = useCreateAction();
  const updateAction = useUpdateAction();
  const completeAction = useCompleteAction();
  const removeAction = useRemoveAction();
  const createWF = useCreateWaitingFor();
  const updateWF = useUpdateWaitingFor();
  const resolveWF = useResolveWaitingFor();
  const createNote = useCreateNote();
  const updateNote = useUpdateNote();
  const deleteNote = useDeleteNote();
  const createAgenda = useCreateAgenda();
  const updateAgenda = useUpdateAgenda();
  const completeAgenda = useCompleteAgenda();
  const createIssue = useCreateIssue();
  const updateIssue = useUpdateIssue();
  const deleteIssue = useDeleteIssue();

  if (isLoading) return <p className="text-gray-500">Loading...</p>;
  if (!project) return <p className="text-red-400">Project not found.</p>;

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div className="flex items-start gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-3 mb-2 flex-wrap">
            <IDChip id={project.id} />
            <Badge label={project.status} />
            <span className="text-xs text-gray-500">Priority: {project.priority}</span>
          </div>
          {project.name && (
            <p className="text-xs font-semibold text-blue-400 uppercase tracking-wide mb-1">
              {project.name}
            </p>
          )}
          <h1 className="text-xl font-bold text-gray-100">{project.objective}</h1>
        </div>
        <div className="flex gap-2 flex-shrink-0 items-center">
          <button
            onClick={() => toggle(project.id)}
            className={`text-lg transition-colors ${isFavorite(project.id) ? "text-amber-400" : "text-gray-600 hover:text-amber-400"}`}
            title={isFavorite(project.id) ? "Remove from favorites" : "Add to favorites"}
          >
            {isFavorite(project.id) ? "★" : "☆"}
          </button>
          <button onClick={() => setShowModal("edit")} className="btn-secondary text-xs">Edit</button>
          <button
            onClick={() => { archiveProject.mutate(project.id); navigate("/projects"); }}
            className="btn-ghost text-xs text-red-400"
          >
            Archive
          </button>
        </div>
      </div>

      {/* Meta */}
      <div className="card grid grid-cols-2 gap-4 text-sm">
        {project.target_date && (
          <div>
            <p className="text-xs text-gray-500 mb-1">Target Date</p>
            <p className="text-gray-200">{project.target_date}</p>
          </div>
        )}
        {project.raci_responsible.length > 0 && (
          <div>
            <p className="text-xs text-gray-500 mb-1">Responsible</p>
            <p className="text-gray-200">{project.raci_responsible.join(", ")}</p>
          </div>
        )}
        {project.raci_consulted.length > 0 && (
          <div>
            <p className="text-xs text-gray-500 mb-1">Consulted</p>
            <p className="text-gray-200">{project.raci_consulted.join(", ")}</p>
          </div>
        )}
        {project.related_ids.length > 0 && (
          <div className="col-span-2">
            <p className="text-xs text-gray-500 mb-1">Related</p>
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
          </div>
        )}
        {project.links.length > 0 && (
          <div className="col-span-2">
            <p className="text-xs text-gray-500 mb-1">Links</p>
            <div className="flex flex-wrap gap-2">
              {project.links.map((link, i) => (
                <a
                  key={i}
                  href={link.startsWith("http") ? link : undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-blue-400 hover:underline break-all"
                >
                  {link}
                </a>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div>
        <div className="flex gap-1 border-b border-gray-800 mb-4">
          {([
            ["actions", `Actions (${actions.length})`],
            ["waiting-for", `Waiting For (${waitingFor.length})`],
            ["notes", `Notes (${notes.length})`],
            ["agenda", `Agenda (${agendaItems.length})`],
            ["issues", `Issues (${issues.length})`],
          ] as [Tab, string][]).map(([tab, label]) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition-colors -mb-px ${
                activeTab === tab
                  ? "border-blue-500 text-blue-400"
                  : "border-transparent text-gray-500 hover:text-gray-300"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === "actions" && (() => {
          const allActionTags = [...new Set(actions.flatMap((a) => a.tags))].sort();
          const visibleActions = actionTagFilter ? actions.filter((a) => a.tags.includes(actionTagFilter)) : actions;
          return (
            <div className="space-y-2">
              <button onClick={() => setShowModal("action")} className="btn-secondary text-xs mb-2">
                + Add Action
              </button>
              {allActionTags.length > 0 && (
                <div className="flex gap-2 flex-wrap mb-2">
                  <button
                    onClick={() => setActionTagFilter("")}
                    className={`px-2 py-0.5 rounded text-xs transition-colors ${!actionTagFilter ? "bg-purple-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200"}`}
                  >
                    All
                  </button>
                  {allActionTags.map((tag) => (
                    <button
                      key={tag}
                      onClick={() => setActionTagFilter(tag === actionTagFilter ? "" : tag)}
                      className={`px-2 py-0.5 rounded text-xs transition-colors ${actionTagFilter === tag ? "bg-purple-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200"}`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}
              {visibleActions.map((a) => (
                <div
                  key={a.id}
                  className="card flex items-start gap-3 cursor-pointer hover:border-gray-600 transition-colors"
                  onClick={() => setEditingAction(a)}
                >
                  <IDChip id={a.id} clickable={false} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-200">{a.description}</p>
                    <div className="flex gap-2 mt-1 flex-wrap">
                      {a.deadline && <span className="text-xs text-amber-400">Due: {a.deadline}</span>}
                      {a.delegates.length > 0 && <span className="text-xs text-gray-500">{a.delegates.join(", ")}</span>}
                      {a.tags.map((tag) => (
                        <button
                          key={tag}
                          onClick={(e) => { e.stopPropagation(); setActionTagFilter(tag === actionTagFilter ? "" : tag); }}
                          className={`text-xs px-1.5 py-0.5 rounded hover:bg-purple-800/40 transition-colors ${actionTagFilter === tag ? "bg-purple-700 text-white" : "bg-purple-900/40 text-purple-300"}`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); completeAction.mutate(a.id); }}
                    className="text-xs text-green-400 hover:text-green-300 flex-shrink-0"
                  >
                    Complete
                  </button>
                </div>
              ))}
              {visibleActions.length === 0 && (
                <p className="text-gray-600 text-sm italic">
                  {actionTagFilter ? `No actions tagged "${actionTagFilter}".` : "No open actions."}
                </p>
              )}
            </div>
          );
        })()}

        {activeTab === "waiting-for" && (() => {
          const allWfTags = [...new Set(waitingFor.flatMap((w) => w.tags))].sort();
          const visibleWf = wfTagFilter ? waitingFor.filter((w) => w.tags.includes(wfTagFilter)) : waitingFor;
          return (
            <div className="space-y-2">
              <button onClick={() => setShowModal("wf")} className="btn-secondary text-xs mb-2">
                + Add Waiting For
              </button>
              {allWfTags.length > 0 && (
                <div className="flex gap-2 flex-wrap mb-2">
                  <button
                    onClick={() => setWfTagFilter("")}
                    className={`px-2 py-0.5 rounded text-xs transition-colors ${!wfTagFilter ? "bg-purple-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200"}`}
                  >
                    All
                  </button>
                  {allWfTags.map((tag) => (
                    <button
                      key={tag}
                      onClick={() => setWfTagFilter(tag === wfTagFilter ? "" : tag)}
                      className={`px-2 py-0.5 rounded text-xs transition-colors ${wfTagFilter === tag ? "bg-purple-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200"}`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}
              {visibleWf.map((w) => (
                <div
                  key={w.id}
                  className="card flex items-start gap-3 cursor-pointer hover:border-gray-600 transition-colors"
                  onClick={() => setEditingWaitingFor(w)}
                >
                  <IDChip id={w.id} clickable={false} />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-gray-200">{w.description}</p>
                    <div className="flex gap-2 mt-1 flex-wrap">
                      <span className="text-xs text-gray-500">Waiting on: {w.who.join(", ")}</span>
                      {w.tags.map((tag) => (
                        <button
                          key={tag}
                          onClick={(e) => { e.stopPropagation(); setWfTagFilter(tag === wfTagFilter ? "" : tag); }}
                          className={`text-xs px-1.5 py-0.5 rounded hover:bg-purple-800/40 transition-colors ${wfTagFilter === tag ? "bg-purple-700 text-white" : "bg-purple-900/40 text-purple-300"}`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); resolveWF.mutate(w.id); }}
                    className="text-xs text-green-400 hover:text-green-300 flex-shrink-0"
                  >
                    Received
                  </button>
                </div>
              ))}
              {visibleWf.length === 0 && (
                <p className="text-gray-600 text-sm italic">
                  {wfTagFilter ? `No items tagged "${wfTagFilter}".` : "Nothing waiting."}
                </p>
              )}
            </div>
          );
        })()}

        {activeTab === "notes" && (
          <div className="space-y-2">
            <button onClick={() => setShowModal("note")} className="btn-secondary text-xs mb-2">
              + Add Note
            </button>
            {(() => {
              const allTags = [...new Set(notes.flatMap((n) => n.tags))].sort();
              return allTags.length > 0 ? (
                <div className="flex gap-2 flex-wrap mb-2">
                  <button
                    onClick={() => setNoteTagFilter("")}
                    className={`px-2 py-0.5 rounded text-xs transition-colors ${!noteTagFilter ? "bg-purple-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200"}`}
                  >
                    All
                  </button>
                  {allTags.map((tag) => (
                    <button
                      key={tag}
                      onClick={() => setNoteTagFilter(tag === noteTagFilter ? "" : tag)}
                      className={`px-2 py-0.5 rounded text-xs transition-colors ${noteTagFilter === tag ? "bg-purple-700 text-white" : "bg-gray-800 text-gray-400 hover:text-gray-200"}`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              ) : null;
            })()}
            {notes.map((n) => (
              <div
                key={n.id}
                className="card cursor-pointer hover:border-gray-600 transition-colors"
                onClick={() => setEditingNote(n)}
              >
                <div className="flex items-center gap-3 mb-2">
                  <IDChip id={n.id} clickable={false} />
                  <span className="text-xs text-gray-500">{n.date}</span>
                  {n.tags.map((t) => (
                    <button
                      key={t}
                      onClick={(e) => { e.stopPropagation(); setNoteTagFilter(t === noteTagFilter ? "" : t); }}
                      className="text-xs bg-purple-900/40 text-purple-300 px-1.5 py-0.5 rounded hover:bg-purple-800/40"
                    >
                      {t}
                    </button>
                  ))}
                  <div className="ml-auto flex items-center gap-2">
                    <CopyButton text={n.details} />
                    <button
                      onClick={(e) => { e.stopPropagation(); setDeletingNote(n); setDeleteNoteConfirmId(""); }}
                      className="text-xs text-gray-600 hover:text-red-400 transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <MarkdownContent content={n.details} />
              </div>
            ))}
            {notes.length === 0 && <p className="text-gray-600 text-sm italic">No notes yet.</p>}
          </div>
        )}

        {activeTab === "agenda" && (
          <div className="space-y-2">
            <button onClick={() => setShowModal("agenda")} className="btn-secondary text-xs mb-2">
              + Add Agenda Item
            </button>
            {agendaItems.map((ag) => (
              <div
                key={ag.id}
                className="card cursor-pointer hover:border-gray-600 transition-colors"
                onClick={() => setEditingAgenda(ag)}
              >
                <div className="flex items-center gap-3 mb-1">
                  <IDChip id={ag.id} clickable={false} />
                  {ag.date && <span className="text-xs text-gray-500">{ag.date}</span>}
                  <span className="text-xs text-blue-400">{ag.who.join(", ")}</span>
                  <button
                    onClick={(e) => { e.stopPropagation(); completeAgenda.mutate(ag.id); }}
                    className="ml-auto text-xs text-gray-600 hover:text-green-400 transition-colors"
                  >
                    Mark discussed
                  </button>
                </div>
                <p className="text-sm text-gray-200">{ag.topic}</p>
                {ag.notes && <p className="text-xs text-gray-500 mt-1 whitespace-pre-wrap">{ag.notes}</p>}
                {ag.linked_note_ids.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-1">
                    {ag.linked_note_ids.map((nid) => (
                      <IDChip key={nid} id={nid} />
                    ))}
                  </div>
                )}
              </div>
            ))}
            {agendaItems.length === 0 && <p className="text-gray-600 text-sm italic">No agenda items.</p>}
          </div>
        )}

        {activeTab === "issues" && (() => {
          const STATUS_ORDER = ["backlog", "todo", "in-progress", "in-review", "done"] as const;
          const STATUS_COLORS: Record<string, { header: string; badge: string }> = {
            backlog:     { header: "border-gray-600 text-gray-400",    badge: "bg-gray-700 text-gray-300" },
            todo:        { header: "border-blue-700 text-blue-400",    badge: "bg-blue-900/60 text-blue-300" },
            "in-progress": { header: "border-amber-600 text-amber-400", badge: "bg-amber-900/60 text-amber-300" },
            "in-review": { header: "border-purple-600 text-purple-400", badge: "bg-purple-900/60 text-purple-300" },
            done:        { header: "border-green-700 text-green-400",  badge: "bg-green-900/60 text-green-300" },
          };
          return (
            <div className="space-y-3">
              <button onClick={() => setShowModal("issue")} className="btn-secondary text-xs">
                + Add Issue
              </button>
              <div className="flex gap-3 overflow-x-auto pb-2">
                {STATUS_ORDER.map((status) => {
                  const col = STATUS_COLORS[status];
                  const colIssues = issues.filter((iss) => iss.status === status);
                  return (
                    <div key={status} className="flex-shrink-0 w-56">
                      <div className={`border-b-2 pb-1 mb-2 flex items-center justify-between ${col.header}`}>
                        <span className="text-xs font-semibold uppercase tracking-wide">{status}</span>
                        <span className="text-xs opacity-60">{colIssues.length}</span>
                      </div>
                      <div className="space-y-2">
                        {colIssues.map((iss) => (
                          <div
                            key={iss.id}
                            className="card cursor-pointer hover:border-gray-600 transition-colors p-2 space-y-1"
                            onClick={() => setEditingIssue(iss)}
                          >
                            <div className="flex items-start justify-between gap-1">
                              <IDChip id={iss.id} clickable={false} />
                              <button
                                onClick={(e) => { e.stopPropagation(); deleteIssue.mutate(iss.id); }}
                                className="text-xs text-gray-600 hover:text-red-400 flex-shrink-0 transition-colors"
                              >
                                ✕
                              </button>
                            </div>
                            <p className="text-xs text-gray-200 leading-snug">{iss.title}</p>
                            {iss.description && (
                              <p className="text-xs text-gray-500 truncate">{iss.description}</p>
                            )}
                            <span className="text-xs text-gray-600">P{iss.priority}</span>
                          </div>
                        ))}
                        {colIssues.length === 0 && (
                          <p className="text-xs text-gray-700 italic">Empty</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })()}
      </div>

      {/* Modals */}
      {showModal === "action" && (
        <Modal title="New Action" onClose={() => setShowModal(null)}>
          <ActionForm
            defaultValues={{ project_ids: [project.id] }}
            onSubmit={(data) => createAction.mutate(data as Partial<NextAction>, { onSuccess: () => setShowModal(null) })}
            onCancel={() => setShowModal(null)}
            isLoading={createAction.isPending}
          />
        </Modal>
      )}
      {showModal === "wf" && (
        <Modal title="New Waiting For" onClose={() => setShowModal(null)}>
          <WaitingForForm
            defaultValues={{ project_ids: [project.id] }}
            onSubmit={(data) => createWF.mutate(data as Partial<WaitingFor>, { onSuccess: () => setShowModal(null) })}
            onCancel={() => setShowModal(null)}
            isLoading={createWF.isPending}
          />
        </Modal>
      )}
      {showModal === "note" && (
        <Modal title="New Note" onClose={() => setShowModal(null)} wide>
          <NoteForm
            defaultValues={{ reference_ids: [project.id] }}
            onSubmit={(data) => createNote.mutate(data as Partial<Note>, { onSuccess: () => setShowModal(null) })}
            onCancel={() => setShowModal(null)}
            isLoading={createNote.isPending}
          />
        </Modal>
      )}
      {showModal === "edit" && (
        <Modal title="Edit Project" onClose={() => setShowModal(null)}>
          <ProjectForm
            defaultValues={project}
            onSubmit={(data) =>
              updateProject.mutate({ id: project.id, data }, { onSuccess: () => setShowModal(null) })
            }
            onCancel={() => setShowModal(null)}
            isLoading={updateProject.isPending}
          />
        </Modal>
      )}
      {editingNote && (
        <Modal title="Edit Note" onClose={() => setEditingNote(null)} wide>
          <NoteForm
            defaultValues={editingNote}
            onSubmit={({ id: _id, created_at: _ca, date: _d, ...data }) =>
              updateNote.mutate({ id: editingNote.id, data }, { onSuccess: () => setEditingNote(null) })
            }
            onCancel={() => setEditingNote(null)}
            isLoading={updateNote.isPending}
            onConvertToIssue={(details) => {
              setConvertingNote({ ...editingNote, details });
              setEditingNote(null);
              setShowModal("issue");
            }}
          />
        </Modal>
      )}
      {showModal === "agenda" && (
        <Modal title="New Agenda Item" onClose={() => setShowModal(null)}>
          <AgendaForm
            defaultValues={{ project_id: projectId }}
            hideProjectId
            onSubmit={(data) => createAgenda.mutate(data as Partial<Agenda>, { onSuccess: () => setShowModal(null) })}
            onCancel={() => setShowModal(null)}
            isLoading={createAgenda.isPending}
          />
        </Modal>
      )}
      {editingAgenda && (
        <Modal title="Edit Agenda Item" onClose={() => setEditingAgenda(null)}>
          <AgendaForm
            defaultValues={editingAgenda}
            hideProjectId
            onSubmit={({ id: _id, created_at: _ca, status: _s, completed_at: _co, project_id: _pid, ...data }) =>
              updateAgenda.mutate({ id: editingAgenda.id, data }, { onSuccess: () => setEditingAgenda(null) })
            }
            onCancel={() => setEditingAgenda(null)}
            isLoading={updateAgenda.isPending}
          />
        </Modal>
      )}
      {deletingNote && (
        <Modal title="Delete Note" onClose={() => { setDeletingNote(null); setDeleteNoteConfirmId(""); }}>
          <div className="space-y-4">
            <p className="text-sm text-gray-300">
              This will permanently delete note{" "}
              <span className="font-mono text-red-400">{deletingNote.id}</span>.
            </p>
            <p className="text-xs text-gray-500">{deletingNote.details.slice(0, 120)}{deletingNote.details.length > 120 ? "…" : ""}</p>
            <div>
              <label className="block text-xs text-gray-400 mb-1">Type the note ID to confirm:</label>
              <input
                type="text"
                value={deleteNoteConfirmId}
                onChange={(e) => setDeleteNoteConfirmId(e.target.value)}
                placeholder={deletingNote.id}
                className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-1.5 text-sm font-mono text-gray-200 focus:outline-none focus:border-red-500"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === "Enter" && deleteNoteConfirmId === deletingNote.id) {
                    deleteNote.mutate(deletingNote.id, { onSuccess: () => { setDeletingNote(null); setDeleteNoteConfirmId(""); } });
                  }
                }}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => { setDeletingNote(null); setDeleteNoteConfirmId(""); }} className="btn-ghost text-xs">Cancel</button>
              <button
                onClick={() => deleteNote.mutate(deletingNote.id, { onSuccess: () => { setDeletingNote(null); setDeleteNoteConfirmId(""); } })}
                disabled={deleteNoteConfirmId !== deletingNote.id || deleteNote.isPending}
                className="text-xs px-3 py-1.5 rounded bg-red-700 hover:bg-red-600 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                {deleteNote.isPending ? "Deleting…" : "Permanently Delete"}
              </button>
            </div>
          </div>
        </Modal>
      )}
      {editingAction && (
        <Modal title="Edit Action" onClose={() => setEditingAction(null)}>
          <ActionForm
            defaultValues={editingAction}
            onSubmit={({ id: _id, created_at: _ca, completed_at: _co, status: _st, ...data }) =>
              updateAction.mutate({ id: editingAction.id, data }, { onSuccess: () => setEditingAction(null) })
            }
            onCancel={() => setEditingAction(null)}
            isLoading={updateAction.isPending}
          />
        </Modal>
      )}
      {editingWaitingFor && (
        <Modal title="Edit Waiting For" onClose={() => setEditingWaitingFor(null)}>
          <WaitingForForm
            defaultValues={editingWaitingFor}
            onSubmit={({ id: _id, created_at: _ca, resolved_at: _ra, status: _st, ...data }) =>
              updateWF.mutate({ id: editingWaitingFor.id, data }, { onSuccess: () => setEditingWaitingFor(null) })
            }
            onCancel={() => setEditingWaitingFor(null)}
            isLoading={updateWF.isPending}
          />
        </Modal>
      )}
      {showModal === "issue" && (
        <Modal title="New Issue" onClose={() => { setShowModal(null); setConvertingNote(null); }}>
          <IssueForm
            defaultValues={{ project_id: projectId, description: convertingNote?.details ?? undefined }}
            hideProjectId
            onSubmit={(data) => createIssue.mutate(data as Partial<Issue>, {
              onSuccess: () => {
                if (convertingNote) deleteNote.mutate(convertingNote.id);
                setShowModal(null);
                setConvertingNote(null);
              },
            })}
            onCancel={() => { setShowModal(null); setConvertingNote(null); }}
            isLoading={createIssue.isPending}
          />
        </Modal>
      )}
      {editingIssue && (
        <Modal title="Edit Issue" onClose={() => setEditingIssue(null)}>
          <IssueForm
            defaultValues={editingIssue}
            hideProjectId
            onSubmit={({ id: _id, owner_id: _oid, created_at: _ca, resolved_at: _ra, project_id: _pid, ...data }) =>
              updateIssue.mutate({ id: editingIssue.id, data }, { onSuccess: () => setEditingIssue(null) })
            }
            onCancel={() => setEditingIssue(null)}
            isLoading={updateIssue.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
