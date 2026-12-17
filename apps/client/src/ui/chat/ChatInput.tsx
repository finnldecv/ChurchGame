import { Send } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { CHAT_MAX_LENGTH } from "@church/shared";
import { sendChat } from "../../net/chatSender";
import { useConnectionStore } from "../../stores/connectionStore";
import { chatLength, showCounter } from "./chatText";

interface ChatInputProps {
  /** Rises each time something asks for focus (the Enter hotkey). 0 means never. */
  focusRequest: number;
}

/**
 * One line of text. Enter sends and clears, empty text sends nothing, Esc leaves the field
 * (so WASD walks again). Focus stays in the box after sending. The server decides everything
 * else; this component never judges the text.
 */
export function ChatInput({ focusRequest }: ChatInputProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const status = useConnectionStore((state) => state.status);
  const enabled = status === "connected";

  useEffect(() => {
    if (focusRequest > 0) input.current?.focus();
  }, [focusRequest]);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (sendChat(text)) setText("");
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      input.current?.blur();
    }
  }

  const length = chatLength(text);
  return (
    <form onSubmit={submit} className="flex flex-col gap-1">
      <label htmlFor={id} className="sr-only">
        Chat message
      </label>
      <div className="flex gap-2">
        {/* text-base (16px) keeps iOS from zooming into the field. */}
        <input
          ref={input}
          id={id}
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={onKeyDown}
          maxLength={CHAT_MAX_LENGTH}
          disabled={!enabled}
          autoComplete="off"
          enterKeyHint="send"
          placeholder={enabled ? "Say something kind…" : "Join to chat"}
          className="bg-bg-surface text-text-primary placeholder:text-text-muted focus-visible:outline-border-focus min-h-11 min-w-0 flex-1 rounded-xl px-3 text-base focus-visible:outline-2 disabled:opacity-60"
        />
        <button
          type="submit"
          aria-label="Send message"
          disabled={!enabled}
          className="bg-accent-primary hover:bg-accent-primary-hover text-text-primary focus-visible:outline-border-focus flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Send className="h-5 w-5" strokeWidth={2} />
        </button>
      </div>
      {showCounter(length) && (
        <p className="text-text-inverse/80 px-1 text-right text-xs" aria-live="off">
          {length} / {CHAT_MAX_LENGTH}
        </p>
      )}
    </form>
  );
}
