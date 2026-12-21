import { INTERACT_KEY, KEYBOARD_MAP, type InputAction } from "./inputBindings";

/** What a key cap shows for a `KeyboardEvent.code`. */
export function keyLabel(code: string): string {
  if (code.startsWith("Key")) return code.slice(3);
  if (code.startsWith("Digit")) return code.slice(5);
  if (code.startsWith("Arrow")) {
    const arrows: Record<string, string> = { Up: "↑", Down: "↓", Left: "←", Right: "→" };
    return arrows[code.slice(5)] ?? code.slice(5);
  }
  return code.replace(/Left$|Right$/, "");
}

/** The caps for one action, with the left and right copies of a key shown once ("Shift"). */
export function keysFor(action: InputAction): string[] {
  const entry = KEYBOARD_MAP.find((item) => item.name === action);
  if (!entry) return [];
  return [...new Set(entry.keys.map(keyLabel))];
}

export interface ControlRow {
  id: string;
  /** What the player does. */
  action: string;
  /** Key caps. Empty for mouse-only rows. */
  keys: string[];
  /** Words for how, shown after the keys (or alone). */
  hint?: string;
}

/**
 * The Controls tab, for a keyboard and mouse. Keys are read from `inputBindings.ts`, so the text
 * cannot drift from what the game does. Touch rows are added with the mobile controls (Spec 35).
 */
export function controlRows(): ControlRow[] {
  const walk = [
    ...keysFor("forward").slice(0, 1),
    ...keysFor("leftward").slice(0, 1),
    ...keysFor("backward").slice(0, 1),
    ...keysFor("rightward").slice(0, 1),
  ];
  return [
    { id: "move", action: "Walk", keys: walk, hint: "or the arrow keys" },
    { id: "run", action: "Run", keys: keysFor("run"), hint: "hold while walking" },
    { id: "click", action: "Walk to a spot", keys: [], hint: "click the ground" },
    { id: "camera", action: "Look around", keys: [], hint: "drag with the mouse" },
    { id: "zoom", action: "Zoom", keys: [], hint: "mouse wheel" },
    {
      id: "interact",
      action: "Interact",
      keys: [keyLabel(INTERACT_KEY)],
      hint: "when a prompt shows",
    },
    { id: "chat", action: "Chat", keys: ["Enter"], hint: "opens the chat box; Esc leaves it" },
  ];
}
