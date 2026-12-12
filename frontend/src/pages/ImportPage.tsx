import { useState, useRef } from "react";
import { apiClient } from "../api/client";
import { extractApiError } from "../api/errors";

interface PreviewData {
  projects: number;
  actions: number;
  waiting_for: number;
  someday: number;
  inbox: number;
  agenda: number;
  warnings: string[];
}

interface CommitResult {
  projects_imported: number;
  projects_skipped: number;
  actions_imported: number;
  waiting_for_imported: number;
  someday_imported: number;
  inbox_imported: number;
  agenda_imported: number;
  /** Original project ID -> new ID, for projects whose IDs were already taken by another user. */
  project_id_map: Record<string, string>;
  warnings: string[];
}

const FILE_INPUTS = [
  { key: "projects", label: "PROJECTS.md" },
  { key: "actions", label: "NEXT-ACTIONS.md" },
  { key: "agendas", label: "AGENDAS.md" },
  { key: "waiting_for", label: "WAITING-FOR.md" },
  { key: "someday", label: "SOMEDAY.md" },
  { key: "inbox", label: "INBOX.md" },
];

export default function ImportPage() {
  const [files, setFiles] = useState<Record<string, File>>({});
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [result, setResult] = useState<CommitResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (key: string, file: File | null) => {
    if (file) {
      setFiles((prev) => ({ ...prev, [key]: file }));
    } else {
      setFiles((prev) => {
        const next = { ...prev };
        delete next[key];
        return next;
      });
    }
    setPreview(null);
    setResult(null);
  };

  const buildFormData = () => {
    const fd = new FormData();
    for (const [key, file] of Object.entries(files)) {
      fd.append(key, file);
    }
    return fd;
  };

  const handlePreview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.post<PreviewData>("/import/preview", buildFormData(), {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setPreview(res.data);
    } catch (e: unknown) {
      setError(extractApiError(e, "Preview failed"));
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.post<CommitResult>("/import/commit", buildFormData(), {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setResult(res.data);
      setPreview(null);
    } catch (e: unknown) {
      setError(extractApiError(e, "Import failed"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-xl font-bold text-gray-100">Import from Markdown</h1>
        <p className="text-sm text-gray-500 mt-1">
          Upload your existing GTD markdown files to import them into the system. Import is additive — existing items are never deleted.
        </p>
      </div>

      {/* File inputs */}
      <div className="card space-y-3">
        <h2 className="text-sm font-semibold text-gray-300 mb-4">Select Files</h2>
        {FILE_INPUTS.map(({ key, label }) => (
          <div key={key} className="flex items-center gap-3">
            <label htmlFor={`import-file-${key}`} className="text-sm text-gray-400 w-40 flex-shrink-0">{label}</label>
            <label className="flex-1">
              <input
                id={`import-file-${key}`}
                data-testid={`import-file-${key}`}
                type="file"
                accept=".md,.txt"
                className="sr-only"
                onChange={(e) => handleFileChange(key, e.target.files?.[0] ?? null)}
              />
              <div className={`input cursor-pointer text-xs ${files[key] ? "text-green-400" : "text-gray-500"}`}>
                {files[key] ? `✓ ${files[key].name}` : "Click to select file..."}
              </div>
            </label>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={handlePreview}
          data-testid="import-preview"
          disabled={loading || Object.keys(files).length === 0}
          className="btn-secondary disabled:opacity-50"
        >
          {loading ? "Parsing…" : "Parse & Preview"}
        </button>
        {preview && (
          <button onClick={handleCommit} data-testid="import-commit" disabled={loading} className="btn-primary disabled:opacity-50">
            {loading ? "Importing…" : "Commit Import"}
          </button>
        )}
      </div>

      {error && (
        <div role="alert" data-testid="import-error" className="card border-red-900 bg-red-950/20">
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Preview */}
      {preview && (
        <div className="card space-y-4">
          <h2 className="text-sm font-semibold text-gray-300">Preview</h2>
          <div className="grid grid-cols-3 gap-3">
            {[
              ["Projects", preview.projects],
              ["Actions", preview.actions],
              ["Waiting For", preview.waiting_for],
              ["Someday", preview.someday],
              ["Inbox", preview.inbox],
              ["Agenda", preview.agenda],
            ].map(([label, count]) => (
              <div key={label as string} className="bg-gray-800 rounded-lg p-3 text-center">
                <p className="text-2xl font-bold text-blue-400">{count}</p>
                <p className="text-xs text-gray-500 mt-1">{label}</p>
              </div>
            ))}
          </div>
          {preview.warnings.length > 0 && (
            <div>
              <p className="text-xs font-medium text-amber-400 mb-2">Warnings ({preview.warnings.length})</p>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {preview.warnings.map((w) => (
                  <p key={w} className="text-xs text-amber-300/70 font-mono">• {w}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Result */}
      {result && (
        <div data-testid="import-result" className="card border-green-900/40 bg-green-950/10 space-y-3">
          <h2 className="text-sm font-semibold text-green-400">✓ Import Complete</h2>
          <div className="grid grid-cols-2 gap-2 text-sm">
            <span className="text-gray-400">Projects imported:</span>
            <span className="text-gray-100">{result.projects_imported}</span>
            <span className="text-gray-400">Projects skipped:</span>
            <span className="text-gray-100">{result.projects_skipped}</span>
            <span className="text-gray-400">Actions imported:</span>
            <span className="text-gray-100">{result.actions_imported}</span>
            <span className="text-gray-400">Waiting For imported:</span>
            <span className="text-gray-100">{result.waiting_for_imported}</span>
            <span className="text-gray-400">Someday imported:</span>
            <span className="text-gray-100">{result.someday_imported}</span>
            <span className="text-gray-400">Inbox imported:</span>
            <span className="text-gray-100">{result.inbox_imported}</span>
            <span className="text-gray-400">Agenda imported:</span>
            <span className="text-gray-100">{result.agenda_imported}</span>
          </div>
          {Object.keys(result.project_id_map ?? {}).length > 0 && (
            <div data-testid="import-id-map">
              <p className="text-xs font-medium text-amber-400 mb-1">Projects given new IDs (original ID in use)</p>
              <div className="space-y-1">
                {Object.entries(result.project_id_map).map(([from, to]) => (
                  <p key={from} className="text-xs text-gray-300 font-mono">{from} → {to}</p>
                ))}
              </div>
            </div>
          )}
          {result.warnings.length > 0 && (
            <div>
              <p className="text-xs font-medium text-amber-400 mb-1">Warnings</p>
              <div className="space-y-1 max-h-32 overflow-y-auto">
                {result.warnings.map((w) => (
                  <p key={w} className="text-xs text-amber-300/70 font-mono">• {w}</p>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
