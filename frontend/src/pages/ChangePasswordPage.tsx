import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { extractApiError } from "../api/errors";

interface Props {
  forced?: boolean;
}

export default function ChangePasswordPage({ forced = false }: Props) {
  const { changePassword } = useAuth();
  const navigate = useNavigate();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (next !== confirm) {
      setError("New passwords do not match");
      return;
    }
    if (next.length < 8) {
      setError("New password must be at least 8 characters");
      return;
    }
    setLoading(true);
    try {
      await changePassword(current, next);
      navigate("/", { replace: true });
    } catch (err) {
      setError(extractApiError(err, "Failed to change password"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <h1 className="text-2xl font-semibold text-gray-100 mb-8 text-center">GTD + Zettelkasten</h1>
        <form onSubmit={handleSubmit} data-testid="change-password-form" className="bg-gray-900 rounded-xl border border-gray-800 p-6 space-y-4">
          <h2 className="text-lg font-medium text-gray-200">
            {forced ? "Change required password" : "Change password"}
          </h2>
          {forced && (
            <p className="text-sm text-yellow-400">
              You must set a new password before continuing.
            </p>
          )}

          {error && (
            <div role="alert" data-testid="change-password-error" className="text-sm text-red-400 bg-red-950 border border-red-800 rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="current-password" className="block text-sm text-gray-400 mb-1">Current password</label>
            <input
              id="current-password"
              data-testid="current-password"
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
              autoFocus
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="new-password" className="block text-sm text-gray-400 mb-1">New password</label>
            <input
              id="new-password"
              data-testid="new-password"
              type="password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              required
              minLength={8}
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div>
            <label htmlFor="confirm-password" className="block text-sm text-gray-400 mb-1">Confirm new password</label>
            <input
              id="confirm-password"
              data-testid="confirm-password"
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
              className="w-full bg-gray-800 border border-gray-700 rounded-lg px-3 py-2 text-sm text-gray-100 focus:outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="submit"
            data-testid="change-password-submit"
            disabled={loading}
            className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium py-2 rounded-lg transition-colors"
          >
            {loading ? "Saving..." : "Set new password"}
          </button>
        </form>
      </div>
    </div>
  );
}
