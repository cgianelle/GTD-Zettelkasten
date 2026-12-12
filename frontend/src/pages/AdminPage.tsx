import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, type UserResponse } from "../api/auth";
import { extractApiError } from "../api/errors";
import Modal from "../components/ui/Modal";
import ConfirmModal from "../components/ui/ConfirmModal";

type PendingAction = { kind: "reset" | "deactivate" | "delete"; user: UserResponse };

const CONFIRM_COPY: Record<PendingAction["kind"], { title: string; label: string; danger: boolean }> = {
  reset: { title: "Reset password", label: "Reset password", danger: false },
  deactivate: { title: "Deactivate user", label: "Deactivate", danger: false },
  delete: { title: "Delete user", label: "Permanently delete", danger: true },
};

function confirmMessage({ kind, user }: PendingAction): string {
  switch (kind) {
    case "reset":
      return `Generate a new one-time password for "${user.username}"? They must change it at next login.`;
    case "deactivate":
      return `Deactivate user "${user.username}"? They are signed out immediately and can be reactivated later.`;
    case "delete":
      return `Permanently delete user "${user.username}"? This cannot be undone, and fails if they own any data.`;
  }
}

export default function AdminPage() {
  const qc = useQueryClient();
  const { data: users = [], isLoading } = useQuery({
    queryKey: ["admin-users"],
    queryFn: () => adminApi.listUsers().then((r) => r.data),
  });

  // New user form state
  const [showCreate, setShowCreate] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newIsAdmin, setNewIsAdmin] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editUsername, setEditUsername] = useState("");
  const [editIsAdmin, setEditIsAdmin] = useState(false);

  const [pending, setPending] = useState<PendingAction | null>(null);
  const [issuedPassword, setIssuedPassword] = useState<{ username: string; password: string } | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin-users"] });

  const createMutation = useMutation({
    mutationFn: () => adminApi.createUser(newUsername.trim(), newIsAdmin),
    onSuccess: ({ data }) => {
      setShowCreate(false);
      setNewUsername("");
      setNewIsAdmin(false);
      setIssuedPassword({ username: data.username, password: data.temporary_password });
      invalidate();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { username?: string; is_admin?: boolean } }) =>
      adminApi.updateUser(id, data),
    onSuccess: () => {
      setEditingId(null);
      setActionError(null);
      invalidate();
    },
    onError: (err) => setActionError(extractApiError(err, "Update failed")),
  });

  const resetMutation = useMutation({
    mutationFn: (id: number) => adminApi.resetPassword(id),
    onSuccess: ({ data }) => {
      setIssuedPassword({ username: data.username, password: data.temporary_password });
      invalidate();
    },
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: number) => adminApi.deactivateUser(id),
    onSuccess: invalidate,
  });

  const reactivateMutation = useMutation({
    mutationFn: (id: number) => adminApi.reactivateUser(id),
    onSuccess: invalidate,
  });

  const deleteMutation = useMutation({
    mutationFn: (id: number) => adminApi.deleteUser(id),
    onSuccess: invalidate,
  });

  const startEdit = (u: UserResponse) => {
    setEditingId(u.id);
    setEditUsername(u.username);
    setEditIsAdmin(u.is_admin);
  };

  const saveEdit = () => {
    if (!editingId) return;
    updateMutation.mutate({ id: editingId, data: { username: editUsername, is_admin: editIsAdmin } });
  };

  const runPending = () => {
    if (!pending) return;
    const { kind, user } = pending;
    const mutation = { reset: resetMutation, deactivate: deactivateMutation, delete: deleteMutation }[kind];
    setActionError(null);
    mutation.mutate(user.id, {
      onError: (err) => setActionError(extractApiError(err, "Action failed")),
      onSettled: () => setPending(null),
    });
  };

  if (isLoading) {
    return (
      <div className="text-gray-400 text-sm">Loading users...</div>
    );
  }

  return (
    <div data-testid="admin-page">
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-100">User Management</h1>
        <button
          onClick={() => setShowCreate((v) => !v)}
          data-testid="admin-new-user"
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
        >
          {showCreate ? "Cancel" : "New User"}
        </button>
      </div>

      {actionError && (
        <div role="alert" data-testid="admin-error" className="text-sm text-red-400 bg-red-950 border border-red-800 rounded-lg px-3 py-2 mb-4">
          {actionError}
        </div>
      )}

      {showCreate && (
        <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 mb-4 flex items-end gap-3" data-testid="admin-create-form">
          <div>
            <label htmlFor="new-username" className="block text-xs text-gray-400 mb-1">Username</label>
            <input
              id="new-username"
              data-testid="admin-new-username"
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1.5 text-sm text-gray-100 focus:outline-none focus:border-blue-500"
              placeholder="username"
            />
          </div>
          <label htmlFor="new-is-admin" className="flex items-center gap-1.5 text-sm text-gray-300 pb-1.5">
            <input
              id="new-is-admin"
              data-testid="admin-new-is-admin"
              type="checkbox"
              checked={newIsAdmin}
              onChange={(e) => setNewIsAdmin(e.target.checked)}
              className="accent-blue-500"
            />
            Admin
          </label>
          <button
            onClick={() => createMutation.mutate()}
            disabled={!newUsername.trim() || createMutation.isPending}
            data-testid="admin-create-submit"
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
          >
            Create
          </button>
          {createMutation.isError && (
            <span role="alert" className="text-red-400 text-xs">
              {extractApiError(createMutation.error, "Error")}
            </span>
          )}
        </div>
      )}

      <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
        <table className="w-full text-sm" data-testid="admin-users-table">
          <thead>
            <tr className="border-b border-gray-800 text-left">
              <th className="px-4 py-3 text-xs text-gray-400 font-medium">ID</th>
              <th className="px-4 py-3 text-xs text-gray-400 font-medium">Username</th>
              <th className="px-4 py-3 text-xs text-gray-400 font-medium">Admin</th>
              <th className="px-4 py-3 text-xs text-gray-400 font-medium">Active</th>
              <th className="px-4 py-3 text-xs text-gray-400 font-medium">Must change pwd</th>
              <th className="px-4 py-3 text-xs text-gray-400 font-medium">Last login</th>
              <th className="px-4 py-3 text-xs text-gray-400 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} data-testid={`admin-user-row-${u.username}`} className="border-b border-gray-800 last:border-0">
                <td className="px-4 py-3 text-gray-500">{u.id}</td>
                <td className="px-4 py-3 text-gray-100">
                  {editingId === u.id ? (
                    <input
                      type="text"
                      aria-label="Username"
                      value={editUsername}
                      onChange={(e) => setEditUsername(e.target.value)}
                      className="bg-gray-800 border border-gray-600 rounded px-2 py-0.5 text-sm text-gray-100 focus:outline-none focus:border-blue-500 w-32"
                    />
                  ) : (
                    u.username
                  )}
                </td>
                <td className="px-4 py-3">
                  {editingId === u.id ? (
                    <input
                      type="checkbox"
                      aria-label="Admin"
                      checked={editIsAdmin}
                      onChange={(e) => setEditIsAdmin(e.target.checked)}
                      className="accent-blue-500"
                    />
                  ) : (
                    <span className={u.is_admin ? "text-blue-400" : "text-gray-500"}>
                      {u.is_admin ? "Yes" : "No"}
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className={u.is_active ? "text-green-400" : "text-red-400"}>
                    {u.is_active ? "Yes" : "No"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <span className={u.must_change_password ? "text-yellow-400" : "text-gray-500"}>
                    {u.must_change_password ? "Yes" : "No"}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-400">
                  {u.last_login_at ? new Date(u.last_login_at).toLocaleString() : "—"}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {editingId === u.id ? (
                      <>
                        <button
                          onClick={saveEdit}
                          disabled={updateMutation.isPending}
                          className="text-xs bg-blue-700 hover:bg-blue-600 text-white px-2 py-0.5 rounded"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="text-xs text-gray-400 hover:text-gray-200 px-2 py-0.5 rounded border border-gray-700"
                        >
                          Cancel
                        </button>
                      </>
                    ) : (
                      <button
                        onClick={() => startEdit(u)}
                        data-testid={`admin-edit-${u.username}`}
                        className="text-xs text-gray-400 hover:text-gray-100 px-2 py-0.5 rounded border border-gray-700"
                      >
                        Edit
                      </button>
                    )}
                    {u.is_active && (
                      <button
                        onClick={() => setPending({ kind: "reset", user: u })}
                        data-testid={`admin-reset-${u.username}`}
                        className="text-xs text-yellow-500 hover:text-yellow-300 px-2 py-0.5 rounded border border-yellow-800"
                      >
                        Reset pwd
                      </button>
                    )}
                    {u.is_active ? (
                      <button
                        onClick={() => setPending({ kind: "deactivate", user: u })}
                        data-testid={`admin-deactivate-${u.username}`}
                        className="text-xs text-orange-500 hover:text-orange-300 px-2 py-0.5 rounded border border-orange-900"
                      >
                        Deactivate
                      </button>
                    ) : (
                      <button
                        onClick={() => reactivateMutation.mutate(u.id)}
                        data-testid={`admin-reactivate-${u.username}`}
                        className="text-xs text-green-500 hover:text-green-300 px-2 py-0.5 rounded border border-green-900"
                      >
                        Reactivate
                      </button>
                    )}
                    <button
                      onClick={() => setPending({ kind: "delete", user: u })}
                      data-testid={`admin-delete-${u.username}`}
                      className="text-xs text-red-500 hover:text-red-300 px-2 py-0.5 rounded border border-red-900"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pending && (
        <ConfirmModal
          title={CONFIRM_COPY[pending.kind].title}
          confirmLabel={CONFIRM_COPY[pending.kind].label}
          danger={CONFIRM_COPY[pending.kind].danger}
          onConfirm={runPending}
          onCancel={() => setPending(null)}
        >
          {confirmMessage(pending)}
        </ConfirmModal>
      )}

      {issuedPassword && (
        <Modal title="Temporary password" onClose={() => setIssuedPassword(null)}>
          <div className="space-y-3" data-testid="temporary-password-modal">
            <p className="text-sm text-gray-300">
              One-time password for <span className="font-semibold">{issuedPassword.username}</span>. It is shown only
              once; they must change it at first login.
            </p>
            <code
              data-testid="temporary-password"
              className="block bg-gray-800 border border-gray-700 rounded px-3 py-2 text-sm text-green-300 select-all break-all"
            >
              {issuedPassword.password}
            </code>
            <div className="flex justify-end">
              <button
                onClick={() => setIssuedPassword(null)}
                data-testid="temporary-password-done"
                className="btn-primary text-xs"
              >
                Done
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
