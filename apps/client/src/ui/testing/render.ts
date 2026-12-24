/** Mounts a component into the jsdom document for a test. No testing library. */
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;

export function render(node: ReactNode): void {
  if (!root) {
    const host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  }
  const current = root;
  act(() => current.render(node));
}

export function cleanup(): void {
  const current = root;
  if (current) act(() => current.unmount());
  root = null;
  document.body.innerHTML = "";
}

export function findButton(name: string): HTMLButtonElement {
  const button = [...document.querySelectorAll("button")].find(
    (node) => (node.getAttribute("aria-label") ?? node.textContent) === name,
  );
  if (!button) throw new Error(`No button "${name}"`);
  return button;
}
