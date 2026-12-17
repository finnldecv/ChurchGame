// Action names match the movement keys of ecctrl's `setMovement`.
export const INPUT_ACTIONS = ["forward", "backward", "leftward", "rightward", "run"] as const;

export type InputAction = (typeof INPUT_ACTIONS)[number];

export const KEYBOARD_MAP: { name: InputAction; keys: string[] }[] = [
  { name: "forward", keys: ["KeyW", "ArrowUp"] },
  { name: "backward", keys: ["KeyS", "ArrowDown"] },
  { name: "leftward", keys: ["KeyA", "ArrowLeft"] },
  { name: "rightward", keys: ["KeyD", "ArrowRight"] },
  { name: "run", keys: ["ShiftLeft", "ShiftRight"] },
];

/** `KeyboardEvent.code` of the interact key (Spec 22). Not part of ecctrl's movement map. */
export const INTERACT_KEY = "KeyE";
