import React, { useCallback, useRef, useState } from 'react';

export interface Toast {
  id: number;
  text: string;
  action?: { label: string; run: () => void };
  /** A toast with the same kind replaces the previous one (e.g. successive presets). */
  kind?: string;
}

/** Short confirmations in the corner (saved, restored, preset applied …). */
export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const next = useRef(1);
  const dismiss = useCallback((id: number) => setToasts(t => t.filter(x => x.id !== id)), []);
  const notify = useCallback(
    (text: string, action?: Toast['action'], ms = 4200, kind?: string) => {
      const id = next.current++;
      setToasts(t => [...t.filter(x => !kind || x.kind !== kind).slice(-2), { id, text, action, kind }]);
      window.setTimeout(() => dismiss(id), ms);
    },
    [dismiss]
  );
  return { toasts, notify, dismiss };
}

export const ToastStack: React.FC<{ toasts: Toast[]; dismiss: (id: number) => void }> = ({ toasts, dismiss }) => (
  <div className="fixed bottom-4 right-4 z-[95] flex flex-col gap-2 items-end pointer-events-none" aria-live="polite" data-testid="toasts">
    {toasts.map(t => (
      <div key={t.id} className="pointer-events-auto flex items-center gap-3 bg-academic-blue text-white text-[0.8125rem] px-3.5 py-2 rounded-md shadow-lg animate-fade-in max-w-[90vw]">
        <span>{t.text}</span>
        {t.action && (
          <button
            type="button"
            onClick={() => {
              t.action!.run();
              dismiss(t.id);
            }}
            className="text-amber-300 font-semibold hover:text-amber-200 underline underline-offset-2"
          >
            {t.action.label}
          </button>
        )}
        <button type="button" onClick={() => dismiss(t.id)} className="text-white/50 hover:text-white" aria-label="×">
          ×
        </button>
      </div>
    ))}
  </div>
);
