import { createContext, useCallback, useContext, useState } from 'react';
import { Check, AlertCircle, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const toast = useCallback(
    (message, type = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
      setTimeout(() => dismiss(id), type === 'error' ? 4500 : 3000);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <p className="inclusively-hidden">Notifications</p>
      <div
        role="region"
        aria-label="Notifications"
        aria-live="polite"
        className="fixed bottom-20 lg:bottom-6 right-4 left-4 sm:left-auto z-[70] flex flex-col gap-2 items-center sm:items-end pointer-events-none"
      >
        {toasts.map((t) => {
          const isError = t.type === 'error';
          const isSuccess = t.type === 'success';
          return (
            <div
              key={t.id}
              className="uk-toast-enter pointer-events-auto flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border text-sm font-medium shadow-sm max-w-sm w-full sm:w-auto"
              style={{
                background: 'var(--btn-dark)',
                color: 'var(--btn-dark-text)',
                borderColor: 'var(--border-strong)',
              }}
            >
              {isSuccess ? (
                <Check size={16} className="shrink-0 text-emerald-400" />
              ) : isError ? (
                <AlertCircle size={16} className="shrink-0 text-rose-400" />
              ) : (
                <Info size={16} className="shrink-0 opacity-80" />
              )}
              <span className="flex-1 leading-snug">{t.message}</span>
              <button
                type="button"
                onClick={() => dismiss(t.id)}
                aria-label="Dismiss notification"
                className="p-0.5 opacity-60 hover:opacity-100 shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) return () => {};
  return ctx;
}
