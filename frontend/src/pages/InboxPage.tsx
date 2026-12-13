import { useState } from "react";
import { useInbox, useCreateInbox, useProcessInbox, useRemoveInbox } from "../hooks/useInbox";
import { useCreateProject } from "../hooks/useProjects";
import { useCreateAction } from "../hooks/useActions";
import { useCreateWaitingFor } from "../hooks/useWaitingFor";
import { useCreateNote } from "../hooks/useNotes";
import { useCreateSomeday } from "../hooks/useSomeday";
import { useCreateIssue } from "../hooks/useIssues";
import Modal from "../components/ui/Modal";
import IDChip from "../components/ui/IDChip";
import InboxForm from "../components/forms/InboxForm";
import ProjectForm from "../components/forms/ProjectForm";
import ActionForm from "../components/forms/ActionForm";
import WaitingForForm from "../components/forms/WaitingForForm";
import NoteForm from "../components/forms/NoteForm";
import SomedayForm from "../components/forms/SomedayForm";
import IssueForm from "../components/forms/IssueForm";
import type { InboxItem, Project, NextAction, WaitingFor, Note, Someday, Issue } from "../types";

const PROCESS_OPTIONS = [
  { value: "project", label: "Project" },
  { value: "action", label: "Action" },
  { value: "waiting_for", label: "Waiting For" },
  { value: "note", label: "Note" },
  { value: "someday", label: "Someday" },
  { value: "issue", label: "Issue" },
  { value: "remove", label: "Remove" },
];

export default function InboxPage() {
  const [showCreate, setShowCreate] = useState(false);
  const [processing, setProcessing] = useState<InboxItem | null>(null);
  const [processType, setProcessType] = useState("action");
  const [showEntityForm, setShowEntityForm] = useState(false);

  const { data: items = [], isLoading } = useInbox({});
  const create = useCreateInbox();
  const process = useProcessInbox();
  const remove = useRemoveInbox();

  const createProject = useCreateProject();
  const createAction = useCreateAction();
  const createWaitingFor = useCreateWaitingFor();
  const createNote = useCreateNote();
  const createSomeday = useCreateSomeday();
  const createIssue = useCreateIssue();

  const closeAll = () => {
    setProcessing(null);
    setShowEntityForm(false);
    setProcessType("action");
  };

  const markProcessed = () => {
    if (!processing) return;
    process.mutate({ id: processing.id, target_type: processType }, { onSuccess: closeAll });
  };

  const handleTypeConfirm = () => {
    if (!processing) return;
    if (processType === "remove") {
      remove.mutate(processing.id, { onSuccess: closeAll });
    } else {
      setShowEntityForm(true);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-100">Inbox</h1>
          <p className="text-xs text-gray-500 mt-0.5">Dump everything here. Don't sort, don't judge. Just capture.</p>
        </div>
        <button onClick={() => setShowCreate(true)} data-testid="capture-inbox" className="btn-primary">+ Capture</button>
      </div>

      {/* Quick capture bar */}
      <div className="card">
        <div className="flex gap-3">
          <input
            type="text"
            placeholder="Quick capture (press Enter)..."
            className="input flex-1"
            onKeyDown={(e) => {
              if (e.key === "Enter" && e.currentTarget.value.trim()) {
                create.mutate({ content: e.currentTarget.value.trim() });
                e.currentTarget.value = "";
              }
            }}
          />
        </div>
      </div>

      {isLoading ? (
        <p className="text-gray-500">Loading...</p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => {
            const ageMs = Date.now() - new Date(item.created_at).getTime();
            const ageDays = Math.floor(ageMs / (1000 * 60 * 60 * 24));
            const isStale = ageDays >= 7;
            return (
            <div key={item.id} data-testid="inbox-row" data-id={item.id} className={`card flex items-start gap-3 ${isStale ? "border-amber-600/60" : ""}`}>
              <IDChip id={item.id} />
              <div className="flex-1 min-w-0">
                <p className="text-sm text-gray-200">{item.content}</p>
                <p className="text-xs mt-1 flex items-center gap-2">
                  <span className="text-gray-500">{new Date(item.created_at).toLocaleDateString()}</span>
                  {isStale && (
                    <span className="text-amber-500 font-medium">{ageDays}d — needs processing</span>
                  )}
                </p>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <button onClick={() => { setProcessing(item); setShowEntityForm(false); }} data-testid="process-inbox" className="btn-primary text-xs">Process</button>
                <button onClick={() => remove.mutate(item.id)} className="btn-ghost text-xs text-red-400">Remove</button>
              </div>
            </div>
            );
          })}
          {items.length === 0 && (
            <div className="text-center py-12">
              <p className="text-4xl mb-2">✅</p>
              <p className="text-gray-500">Inbox zero!</p>
            </div>
          )}
        </div>
      )}

      {showCreate && (
        <Modal title="Capture to Inbox" onClose={() => setShowCreate(false)}>
          <InboxForm
            onSubmit={(data) => create.mutate(data as Partial<InboxItem>, { onSuccess: () => setShowCreate(false) })}
            onCancel={() => setShowCreate(false)}
            isLoading={create.isPending}
          />
        </Modal>
      )}

      {/* Step 1: pick a type */}
      {processing && !showEntityForm && (
        <Modal title="Process Inbox Item" onClose={closeAll}>
          <div className="space-y-4">
            <div className="card bg-gray-800">
              <p className="text-sm text-gray-200">{processing.content}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-2">Turn this into...</p>
              <div className="grid grid-cols-3 gap-2">
                {PROCESS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setProcessType(opt.value)}
                    className={`py-2 px-3 rounded-lg text-xs font-medium capitalize transition-colors ${
                      processType === opt.value
                        ? "bg-blue-600 text-white"
                        : "bg-gray-800 text-gray-400 hover:text-gray-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <button onClick={handleTypeConfirm} className="btn-primary flex-1">
                {processType === "remove" ? "Remove" : "Next →"}
              </button>
              <button onClick={closeAll} className="btn-secondary flex-1">Cancel</button>
            </div>
          </div>
        </Modal>
      )}

      {/* Step 2: fill the entity form */}
      {processing && showEntityForm && processType === "project" && (
        <Modal title="New Project" onClose={closeAll} wide>
          <ProjectForm
            defaultValues={{ objective: processing.content, status: "planning", priority: 5, item_type: "project", links: [], raci_responsible: [], raci_consulted: [] }}
            onSubmit={(data) =>
              createProject.mutate(data as Partial<Project>, { onSuccess: markProcessed })
            }
            onCancel={closeAll}
            isLoading={createProject.isPending}
          />
        </Modal>
      )}

      {processing && showEntityForm && processType === "action" && (
        <Modal title="New Action" onClose={closeAll}>
          <ActionForm
            defaultValues={{ description: processing.content }}
            onSubmit={(data) =>
              createAction.mutate(data as Partial<NextAction>, { onSuccess: markProcessed })
            }
            onCancel={closeAll}
            isLoading={createAction.isPending}
          />
        </Modal>
      )}

      {processing && showEntityForm && processType === "waiting_for" && (
        <Modal title="New Waiting For" onClose={closeAll}>
          <WaitingForForm
            defaultValues={{ description: processing.content }}
            onSubmit={(data) =>
              createWaitingFor.mutate(data as Partial<WaitingFor>, { onSuccess: markProcessed })
            }
            onCancel={closeAll}
            isLoading={createWaitingFor.isPending}
          />
        </Modal>
      )}

      {processing && showEntityForm && processType === "note" && (
        <Modal title="New Note" onClose={closeAll} wide>
          <NoteForm
            defaultValues={{ details: processing.content }}
            onSubmit={(data) =>
              createNote.mutate(data as Partial<Note>, { onSuccess: markProcessed })
            }
            onCancel={closeAll}
            isLoading={createNote.isPending}
          />
        </Modal>
      )}

      {processing && showEntityForm && processType === "someday" && (
        <Modal title="New Someday" onClose={closeAll}>
          <SomedayForm
            defaultValues={{ objective: processing.content }}
            onSubmit={(data) =>
              createSomeday.mutate(data as Partial<Someday>, { onSuccess: markProcessed })
            }
            onCancel={closeAll}
            isLoading={createSomeday.isPending}
          />
        </Modal>
      )}

      {processing && showEntityForm && processType === "issue" && (
        <Modal title="New Issue" onClose={closeAll} wide>
          <IssueForm
            defaultValues={{ title: processing.content, status: "backlog", priority: 5, linked_note_ids: [] }}
            onSubmit={(data) =>
              createIssue.mutate(data as Partial<Issue>, { onSuccess: markProcessed })
            }
            onCancel={closeAll}
            isLoading={createIssue.isPending}
          />
        </Modal>
      )}
    </div>
  );
}
