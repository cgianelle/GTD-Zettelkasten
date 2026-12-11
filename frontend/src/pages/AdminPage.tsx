import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi, type UserResponse } from "../api/auth";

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

  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin-users"] });

  const createMutation = useMutation({
    mutationFn: () => adminApi.createUser(newUsername.trim(), newIsAdmin),
    onSuccess: () => {
      setShowCreate(false);
      setNewUsername("");
      setNewIsAdmin(false);
      invalidate();
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, data }: { id: number; data: { username?: string; is_admin?: boolean } }) =>
      adminApi.updateUser(id, data),
    onSuccess: () => {
      setEditingId(null);
      invalidate();
    },
  });

  const resetMutation = useMutation({
    mutationFn: (id: number) => adminApi.resetPassword(id),
    onSuccess: invalidate,
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: number) => adminApi.deactivateUser(id),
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

  if (isLoading) {
    return (
      <div className="text-gray-400 text-sm">Loading users...</div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-xl font-semibold text-gray-100">User Management</h1>
        <button
          onClick={() => setShowCreate((v) => !v)}
          className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium px-3 py-1.5 rounded-lg transition-colors"
        >
          {showCreate ? "Cancel" : "New User"}
        </button>
      </div>

      {showCreate && (
        <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 mb-4 flex items-end gap-3">
          <div>
            <label className="block text-xs text-gray-400 mb-1">Username</label>
            <input
              type="text"
              value={newUsername}
              onChange={(e) => setNewUsername(e.target.value)}
              className="bg-gray-800 border border-gray-700 rounded-lg px-2 py-1.5 text-sm text-gray-100 focus:outline-none focus:border-blue-500"
              placeholder="username"
            />
          </div>
          <label className="flex items-center gap-1.5 text-sm text-gray-300 pb-1.5">
            <input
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
            className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm px-3 py-1.5 rounded-lg transition-colors"
          >
            Create
          </button>
          {createMutation.isError && (
            <span className="text-red-400 text-xs">
              {(createMutation.error as any)?.response?.data?.detail ?? "Error"}
            </span>
          )}
        </div>
      )}

      <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
        <table className="w-full text-sm">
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
              <tr key={u.id} className="border-b border-gray-800 last:border-0">
                <td className="px-4 py-3 text-gray-500">{u.id}</td>
                <td className="px-4 py-3 text-gray-100">
                  {editingId === u.id ? (
                    <input
                      type="text"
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
                        className="text-xs text-gray-400 hover:text-gray-100 px-2 py-0.5 rounded border border-gray-700"
                      >
                        Edit
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (confirm(`Reset password for "${u.username}" to "admin"?`)) {
                          resetMutation.mutate(u.id);
                        }
                      }}
                      className="text-xs text-yellow-500 hover:text-yellow-300 px-2 py-0.5 rounded border border-yellow-800"
                    >
                      Reset pwd
                    </button>
                    {u.is_active && (
                      <button
                        onClick={() => {
                          if (confirm(`Deactivate user "${u.username}"?`)) {
                            deactivateMutation.mutate(u.id);
                          }
                        }}
                        className="text-xs text-orange-500 hover:text-orange-300 px-2 py-0.5 rounded border border-orange-900"
                      >
                        Deactivate
                      </button>
                    )}
                    <button
                      onClick={() => {
                        if (confirm(`Permanently delete user "${u.username}"? This cannot be undone.`)) {
                          deleteMutation.mutate(u.id);
                        }
                      }}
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
    </div>
  );
}
