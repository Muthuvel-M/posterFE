import React, { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * Galla modal shell: sticky header + scroll body + sticky footer.
 * Backdrop tap does NOT close by default when dirty — requires confirmDiscard.
 */
export function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  children,
  footer,
  dirty = false,
  confirmDiscardMessage = 'Discard unsaved changes?',
  className = '',
  size = 'md', // sm | md | lg
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, dirty]);

  if (!open) return null;

  const requestClose = () => {
    if (dirty) {
      const ok = window.confirm(confirmDiscardMessage);
      if (!ok) return;
    }
    onClose?.();
  };

  const maxW =
    size === 'sm' ? 'max-w-sm' : size === 'lg' ? 'max-w-lg' : 'max-w-md';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/85 backdrop-blur-md no-print animate-modal-backdrop-in"
      onClick={requestClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : undefined}
        className={`w-full ${maxW} max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-[#0f0f12] border border-zinc-800 shadow-2xl overflow-hidden animate-modal-slide-up ${className}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-zinc-800/80 shrink-0">
          <div className="min-w-0">
            {typeof title === 'string' ? (
              <h3 className="text-base font-black text-white truncate">{title}</h3>
            ) : (
              title
            )}
            {subtitle && (
              <p className="text-[11px] text-zinc-500 font-medium mt-0.5">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={requestClose}
            className="w-11 h-11 rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-4">
          {children}
        </div>

        {footer && (
          <div className="shrink-0 px-5 py-4 border-t border-zinc-800/80 bg-[#0f0f12] app-safe-bottom">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export default ModalShell;
