import { create } from "zustand";

export type InputMode = "mouse" | "touch";

interface InputModeState {
  mode: InputMode;
  setMode: (mode: InputMode) => void;
}

/** The first guess, before any pointer event: a coarse primary pointer is a phone or tablet. */
export function initialInputMode(coarsePointer: boolean): InputMode {
  return coarsePointer ? "touch" : "mouse";
}

/**
 * The mode a real pointer event implies. A touch is `touch`; a mouse or a pen is `mouse` (a
 * pen has a cursor and no joystick). Anything else leaves the mode as it is (`null`).
 */
export function modeFromPointerType(pointerType: string): InputMode | null {
  if (pointerType === "touch") return "touch";
  if (pointerType === "mouse" || pointerType === "pen") return "mouse";
  return null;
}

function detectCoarsePointer(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    ? window.matchMedia("(pointer: coarse)").matches
    : false;
}

// Written on discrete events only (a different pointer type than the last one).
export const useInputModeStore = create<InputModeState>((set) => ({
  mode: initialInputMode(detectCoarsePointer()),
  setMode: (mode) => set((state) => (state.mode === mode ? state : { mode })),
}));
