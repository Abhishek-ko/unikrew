import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, subtitle, children, wide = false }) {
  const dialogRef = useRef(null);
  const pressedOutsideRef = useRef(false);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) dialog.showModal();
    } else if (dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Fallback light-dismiss when native closedby="any" isn't supported
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  };

  const handlePointerDown = (e) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    pressedOutsideRef.current = isOutside(e, dialog);
  };

  const handlePointerUp = (e) => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;
    if (pressedOutsideRef.current && isOutside(e, dialog)) {
      dialog.close();
    }
    pressedOutsideRef.current = false;
  };

  const handleClose = () => {
    const dialog = dialogRef.current;
    if (dialog) dialog.returnValue = '';
    onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      closedby="any"
      aria-labelledby={title ? titleId : undefined}
      onClose={handleClose}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className={`uk-dialog ${wide ? 'uk-dialog-wide' : ''}`}
    >
      {open && (
        <div
          className="rounded-2xl border overflow-hidden shadow-xl max-h-[88svh] flex flex-col"
          style={{ background: 'var(--surface)', borderColor: 'var(--border)' }}
        >
          {title && (
            <div
              className="flex items-start justify-between gap-3 px-5 py-4 border-b shrink-0"
              style={{ borderColor: 'var(--border)' }}
            >
              <div className="min-w-0">
                <h1 id={titleId} className="font-display font-bold text-lg leading-tight">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs mt-0.5" style={{ color: 'var(--ink-soft)' }}>
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => dialogRef.current?.close()}
                aria-label="Close dialog"
                className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] transition shrink-0"
                style={{ color: 'var(--ink-soft)' }}
              >
                <X size={18} />
              </button>
            </div>
          )}
          <div className="p-5 overflow-y-auto uk-scroll">{children}</div>
        </div>
      )}
    </dialog>
  );
}
