import { create } from 'zustand';

export type ToastTone = 'info' | 'success' | 'error';

export interface Toast {
  id: number;
  message: string;
  tone: ToastTone;
  /** 되돌리기 등 단일 액션 */
  action?: { label: string; run: () => void };
}

interface ToastState {
  toasts: Toast[];
  show: (message: string, tone?: ToastTone, action?: Toast['action']) => void;
  dismiss: (id: number) => void;
}

let seq = 0;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  show: (message, tone = 'info', action) => {
    const id = ++seq;
    set((state) => ({ toasts: [...state.toasts, { id, message, tone, action }] }));
    // 2초 노출 (PRD 9장)
    setTimeout(() => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })), action ? 4000 : 2000);
  },
  dismiss: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),
}));

export const toast = {
  info: (message: string) => useToastStore.getState().show(message, 'info'),
  success: (message: string) => useToastStore.getState().show(message, 'success'),
  error: (message: string) => useToastStore.getState().show(message, 'error'),
  action: (message: string, label: string, run: () => void) =>
    useToastStore.getState().show(message, 'info', { label, run }),
};
