'use client';

import React from 'react';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100%-2rem)] pointer-events-none">
      {toasts.map((toast) => {
        const badgeStyle =
          toast.type === 'success'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
            : toast.type === 'error'
            ? 'border-rose-200 bg-rose-50 text-rose-900'
            : 'border-slate-200 bg-white text-slate-900';

        return (
          <div
            key={toast.id}
            className={
              'pointer-events-auto flex items-start justify-between gap-3 rounded-xl border px-4 py-3 shadow-card text-sm transition-all duration-200 ' +
              badgeStyle
            }
          >
            <p className="leading-snug font-medium">{toast.message}</p>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-xs font-semibold opacity-60 hover:opacity-100 px-1"
            >
              Tutup
            </button>
          </div>
        );
      })}
    </div>
  );
}
