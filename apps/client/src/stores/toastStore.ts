import { create } from "zustand";

/** How long a toast stays, and how many show at once (the oldest goes when a fourth comes). */
export const TOAST_DURATION_MS = 4000;
export const TOAST_MAX_VISIBLE = 3;

export interface ToastItem {
  id: number;
  text: string;
}

interface ToastState {
  toasts: ToastItem[];
  show: (text: string) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;
const timers = new Map<number, ReturnType<typeof setTimeout>>();

export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  show: (text) => {
    const id = nextId++;
    const kept = [...get().toasts, { id, text }];
    const dropped = kept.slice(0, Math.max(0, kept.length - TOAST_MAX_VISIBLE));
    for (const old of dropped) {
      clearTimeout(timers.get(old.id));
      timers.delete(old.id);
    }
    set({ toasts: kept.slice(-TOAST_MAX_VISIBLE) });
    timers.set(
      id,
      setTimeout(() => get().dismiss(id), TOAST_DURATION_MS),
    );
  },
  dismiss: (id) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) }));
  },
}));

/** Shows a short message at the top of the screen. */
export function showToast(text: string): void {
  useToastStore.getState().show(text);
}
