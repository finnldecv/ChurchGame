import { ChevronDown, MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { isTypingTarget } from "../../settings/isTypingTarget";
import { useChatStore } from "../../stores/chatStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { ChatInput } from "./ChatInput";
import { ChatLog } from "./ChatLog";
import { unreadLabel } from "./chatText";

/**
 * The chat panel and, when collapsed, the chat button with its unread badge. On a phone it
 * starts collapsed and opens as a bottom sheet that leaves the world visible above it.
 * Enter, with nothing else focused, opens it and focuses the input.
 */
export function ChatPanel() {
  const open = useChatStore((state) => state.panelOpen);
  const unread = useChatStore((state) => state.unread);
  const setOpen = useChatStore((state) => state.setPanelOpen);
  const [focusRequest, setFocusRequest] = useState(0);
  const openButton = useRef<HTMLButtonElement>(null);
  const focusOpenButton = useRef(false);

  useEffect(() => {
    if (!open && focusOpenButton.current) openButton.current?.focus();
    focusOpenButton.current = false;
  }, [open]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Enter" || event.repeat) return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (useConnectionStore.getState().status !== "connected") return;
      // Only when nothing has focus: a focused button or link needs its own Enter, and a
      // dialog traps focus inside itself.
      const active = document.activeElement;
      if (isTypingTarget(active)) return;
      if (active && active !== document.body && active.tagName !== "CANVAS") return;
      event.preventDefault();
      useChatStore.getState().setPanelOpen(true);
      setFocusRequest((count) => count + 1);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  if (!open) {
    const badge = unreadLabel(unread);
    return (
      <button
        ref={openButton}
        type="button"
        onClick={() => {
          setOpen(true);
          setFocusRequest((count) => count + 1);
        }}
        aria-label={badge ? `Open chat, ${unread} unread` : "Open chat"}
        className="bg-bg-hud text-text-inverse hover:bg-accent-primary hover:text-text-primary focus-visible:outline-border-focus pointer-events-auto relative flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2 focus-visible:outline-offset-2"
      >
        <MessageCircle className="h-6 w-6" strokeWidth={2} />
        {badge && (
          <span
            aria-hidden="true"
            className="bg-state-error text-text-inverse absolute -top-1 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs font-bold"
          >
            {badge}
          </span>
        )}
      </button>
    );
  }

  return (
    <section
      aria-label="Chat"
      className="bg-bg-hud text-text-inverse pointer-events-auto flex max-h-[min(50dvh,calc(100dvh-var(--keyboard-inset)-4.5rem))] w-full flex-col gap-2 rounded-2xl p-3 backdrop-blur-sm sm:w-80"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-sans text-sm font-semibold">Chat</h2>
        <button
          type="button"
          onClick={(event) => {
            // Keyboard only (detail 0): the collapse button is about to go. A mouse user keeps
            // focus on the page, so Space still jumps and does not press "Open chat".
            focusOpenButton.current = event.detail === 0;
            setOpen(false);
          }}
          aria-label="Collapse chat"
          className="hover:bg-accent-primary hover:text-text-primary focus-visible:outline-border-focus -mr-1 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors focus-visible:outline-2"
        >
          <ChevronDown className="h-5 w-5" strokeWidth={2} />
        </button>
      </div>
      <ChatLog />
      <ChatInput focusRequest={focusRequest} />
    </section>
  );
}
