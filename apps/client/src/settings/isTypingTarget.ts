/** The part of a DOM element this check reads, so tests need no DOM. */
interface TargetLike {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
}

const TEXT_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);
// Input types that are not text entry: a checkbox or button with focus should not eat WASD.
const NON_TEXT_INPUT_TYPES = new Set([
  "button",
  "checkbox",
  "radio",
  "range",
  "submit",
  "reset",
  "file",
  "image",
  "color",
]);

/**
 * True when keystrokes on this element are text for a field, so game keys (WASD, arrows, Shift,
 * E, emote keys) must be ignored. Used wherever the game reads the keyboard.
 */
export function isTypingTarget(target: unknown): boolean {
  if (!target || typeof target !== "object") return false;
  const element = target as TargetLike;
  if (element.isContentEditable) return true;
  const editable = element.getAttribute?.("contenteditable");
  if (editable !== null && editable !== undefined && editable !== "false") return true;
  const tag = element.tagName?.toUpperCase();
  if (!tag || !TEXT_TAGS.has(tag)) return false;
  if (tag === "INPUT") {
    const type = (element.getAttribute?.("type") ?? "text").toLowerCase();
    return !NON_TEXT_INPUT_TYPES.has(type);
  }
  return true;
}
