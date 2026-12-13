import { useState } from "react";
import Modal from "./Modal";

interface ConfirmByTypingModalProps {
  title: string;
  /** What the user must type to enable the destructive button (e.g. the entity ID). */
  confirmText: string;
  confirmLabel: string;
  pendingLabel?: string;
  isPending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children: React.ReactNode;
}

/** Destructive-action confirmation that requires typing a given text, replacing window.confirm. */
export default function ConfirmByTypingModal({
  title,
  confirmText,
  confirmLabel,
  pendingLabel = "Working…",
  isPending = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmByTypingModalProps) {
  const [typed, setTyped] = useState("");
  const matches = typed === confirmText;

  return (
    <Modal title={title} onClose={onCancel}>
      <div className="space-y-4" data-testid="confirm-modal">
        {children}
        <div>
          <label htmlFor="confirm-typed-text" className="block text-xs text-gray-400 mb-1">
            Type <span className="font-mono">{confirmText}</span> to confirm:
          </label>
          <input
            id="confirm-typed-text"
            data-testid="confirm-input"
            type="text"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={confirmText}
            className="w-full bg-gray-800 border border-gray-600 rounded px-3 py-1.5 text-sm font-mono text-gray-200 focus:outline-none focus:border-red-500"
            autoFocus
            onKeyDown={(e) => {
              if (e.key === "Enter" && matches && !isPending) onConfirm();
            }}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn-ghost text-xs" data-testid="confirm-cancel">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!matches || isPending}
            data-testid="confirm-submit"
            className="text-xs px-3 py-1.5 rounded bg-red-700 hover:bg-red-600 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            {isPending ? pendingLabel : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
