import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useLayoutEffect, type ReactNode, type RefObject } from "react";
import { useBlockInteraction } from "../hud/useBlockInteraction";
import { rememberFocus, restoreFocus } from "./focusReturn";

interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  /** Short text for screen readers. Hidden visually. */
  description: string;
  /**
   * Element that gets focus back on close (the button that opened it). Optional: the modal
   * remembers who had focus when it opened and falls back to the Interact button (`focusReturn.ts`).
   */
  returnFocusRef?: RefObject<HTMLElement | null>;
  /**
   * Default true. When false there is no close button, and Esc and clicks on the overlay do
   * nothing: only the owner can close it by changing `open`.
   */
  dismissible?: boolean;
  /** "wide" is for content such as the prayer wall: up to ~720px from 640px up. Every card is capped at 90% of the viewport height and scrolls inside. Default "default". */
  size?: "default" | "wide";
  children: ReactNode;
}

export function Modal({
  open,
  onOpenChange,
  title,
  description,
  returnFocusRef,
  dismissible = true,
  size = "default",
  children,
}: ModalProps) {
  // No interaction prompt behind an open modal.
  useBlockInteraction(open);
  // Before Radix moves focus into the dialog: remember where it was.
  useLayoutEffect(() => {
    if (open) rememberFocus();
  }, [open]);
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-bg-overlay fixed inset-0 z-(--z-modal) backdrop-blur-sm" />
        {/* Full-screen sheet on mobile, centered card from 640px up. */}
        <Dialog.Content
          onEscapeKeyDown={dismissible ? undefined : (event) => event.preventDefault()}
          onPointerDownOutside={dismissible ? undefined : (event) => event.preventDefault()}
          onInteractOutside={dismissible ? undefined : (event) => event.preventDefault()}
          onCloseAutoFocus={(event) => {
            // Radix restores focus only to a Dialog.Trigger, which we do not use.
            event.preventDefault();
            restoreFocus(returnFocusRef?.current);
          }}
          className={`bg-bg-surface text-text-primary fixed inset-0 z-(--z-modal) flex flex-col overflow-y-auto p-6 pt-[calc(1.5rem+var(--safe-top))] pr-[calc(1.5rem+var(--safe-right))] pb-[calc(1.5rem+var(--safe-bottom)+var(--keyboard-inset))] pl-[calc(1.5rem+var(--safe-left))] shadow-xl sm:inset-auto sm:p-6 sm:top-1/2 sm:left-1/2 sm:w-full sm:-translate-x-1/2 sm:-translate-y-1/2 sm:max-h-[90dvh] sm:rounded-3xl ${size === "wide" ? "sm:max-w-180" : "sm:max-w-105"}`}
        >
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="font-serif text-xl font-semibold">{title}</Dialog.Title>
            {dismissible && (
              <Dialog.Close
                aria-label="Close"
                className="text-text-muted hover:bg-bg-surface-muted focus-visible:outline-border-focus -mr-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2"
              >
                <X className="h-5 w-5" strokeWidth={2} />
              </Dialog.Close>
            )}
          </div>
          <Dialog.Description className="sr-only">{description}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
