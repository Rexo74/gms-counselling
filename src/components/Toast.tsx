import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

interface ToastProps {
  toast: ToastMessage | null;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  if (!toast) return null;

  const icon =
    toast.tone === 'success' ? (
      <CheckCircle2 className="w-4 h-4 text-[var(--color-confirmed)] shrink-0" />
    ) : toast.tone === 'error' ? (
      <AlertCircle className="w-4 h-4 text-[var(--color-urgent)] shrink-0" />
    ) : (
      <Info className="w-4 h-4 text-[var(--color-sanctuary)] shrink-0" />
    );

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-50 max-w-sm bg-[var(--color-surface)] border border-[var(--color-border-strong)] rounded-xl px-4 py-3 shadow-sm flex items-center gap-3 text-sm text-[var(--color-ink)] transition-all"
    >
      {icon}
      <span className="leading-snug flex-1">{toast.text}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss notification"
        className="text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] p-1 cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
