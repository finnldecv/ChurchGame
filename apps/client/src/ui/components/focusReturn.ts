/**
 * Where focus goes when a modal closes (Spec 34). Radix only restores focus to a `Dialog.Trigger`,
 * and ours open from the `E` key, the prompt or a store, so without this focus fell to the page
 * body after `Esc`.
 *
 * Order: the element that had focus when the modal opened (if it is still on the page), then the
 * action bar's Interact button, then the game canvas container. Plain DOM, no React.
 */

/** Marks the fallback targets: `interact` on the Interact (or Stand) button, `canvas` on the canvas container. */
export const FOCUS_FALLBACK_ATTRIBUTE = "data-focus-fallback";
const FALLBACK_ORDER = ["interact", "canvas"] as const;

let remembered: HTMLElement | null = null;

function isUsable(element: Element | null | undefined): element is HTMLElement {
  if (!(element instanceof HTMLElement) || !element.isConnected) return false;
  // `body` and `html` are what "nothing has focus" looks like.
  return element !== document.body && element !== document.documentElement;
}

/**
 * Remembers who has focus now (or `element`, when given). Call it just before a modal opens.
 * With nothing useful focused it clears the memory, so the fallbacks apply.
 */
export function rememberFocus(element?: HTMLElement | null): void {
  const candidate = element ?? document.activeElement;
  remembered = isUsable(candidate) ? candidate : null;
}

/**
 * Puts focus back. `preferred` (a ref's element, for example) comes first, then the remembered
 * element, then the fallbacks. Returns the element that took focus, or null when none could.
 */
export function restoreFocus(preferred?: HTMLElement | null): HTMLElement | null {
  const candidates: Array<HTMLElement | null | undefined> = [preferred, remembered];
  for (const name of FALLBACK_ORDER) {
    candidates.push(document.querySelector<HTMLElement>(`[${FOCUS_FALLBACK_ATTRIBUTE}="${name}"]`));
  }
  remembered = null;
  for (const candidate of candidates) {
    if (!isUsable(candidate)) continue;
    candidate.focus();
    if (document.activeElement === candidate) return candidate;
  }
  return null;
}

/** Forgets the remembered element (tests). */
export function clearRememberedFocus(): void {
  remembered = null;
}
