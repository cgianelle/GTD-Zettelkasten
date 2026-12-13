import Modal from "./Modal";

interface ConfirmModalProps {
  title: string;
  confirmLabel: string;
  danger?: boolean;
  isPending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children: React.ReactNode;
}

/** Accessible, testable replacement for window.confirm. */
export default function ConfirmModal({
  title,
  confirmLabel,
  danger = false,
  isPending = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmModalProps) {
  return (
    <Modal title={title} onClose={onCancel}>
      <div className="space-y-4" data-testid="confirm-modal">
        <div className="text-sm text-gray-300">{children}</div>
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className="btn-ghost text-xs" data-testid="confirm-cancel">
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isPending}
            data-testid="confirm-submit"
            className={`text-xs px-3 py-1.5 rounded text-white disabled:opacity-40 transition-colors ${
              danger ? "bg-red-700 hover:bg-red-600" : "bg-blue-700 hover:bg-blue-600"
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}
