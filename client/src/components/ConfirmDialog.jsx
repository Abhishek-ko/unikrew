import Modal from './Modal';

export default function ConfirmDialog({
  open,
  title = 'Are you sure?',
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  destructive = true,
  loading = false,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-soft)' }}>
        {message}
      </p>
      <div className="mt-5 flex items-center justify-end gap-2">
        <button
          type="button"
          autoFocus
          onClick={onCancel}
          disabled={loading}
          className="px-4 py-2 text-sm uk-btn-ghost"
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={loading}
          className={`px-4 py-2 text-sm font-semibold rounded-[10px] text-white transition disabled:opacity-50 ${
            destructive
              ? 'bg-[#C4321D] hover:bg-[#A62816]'
              : 'uk-btn-primary'
          }`}
        >
          {loading ? 'Working...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
