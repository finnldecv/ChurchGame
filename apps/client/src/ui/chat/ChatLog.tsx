import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CHAT_NOTICE_DURATION_MS } from "../../settings/chatSettings";
import { useChatStore } from "../../stores/chatStore";
import { noticeText } from "./chatText";

// Within this many px of the bottom counts as "at the bottom".
const BOTTOM_SLACK_PX = 24;

/**
 * The messages and the latest rejection notice. Every string is a React text node, never HTML
 * (invariant 3). Follows the newest line unless the reader scrolled up.
 */
export function ChatLog() {
  const messages = useChatStore((state) => state.messages);
  const notices = useChatStore((state) => state.notices);
  const clearNotice = useChatStore((state) => state.clearNotice);
  const scroller = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);
  const [hasNew, setHasNew] = useState(false);
  const lastCount = useRef(0);
  const notice = notices[0];

  // A rejection line fades out of the log after a few seconds.
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => clearNotice(notice.id), CHAT_NOTICE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [notice, clearNotice]);

  // Scroll after render, before paint. Reads the scroll position kept by onScroll.
  const lines = messages.length + (notice ? 1 : 0);
  useLayoutEffect(() => {
    const node = scroller.current;
    if (!node) return;
    const grew = lines > lastCount.current || (notice !== undefined && lines === lastCount.current);
    lastCount.current = lines;
    if (atBottom.current) {
      node.scrollTop = node.scrollHeight;
      setHasNew(false);
    } else if (grew) {
      setHasNew(true);
    }
  }, [lines, notice]);

  function onScroll() {
    const node = scroller.current;
    if (!node) return;
    atBottom.current = node.scrollHeight - node.scrollTop - node.clientHeight <= BOTTOM_SLACK_PX;
    if (atBottom.current) setHasNew(false);
  }

  function jumpToNewest() {
    const node = scroller.current;
    if (!node) return;
    node.scrollTop = node.scrollHeight;
    atBottom.current = true;
    setHasNew(false);
  }

  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scroller}
        onScroll={onScroll}
        role="log"
        aria-live="polite"
        aria-label="Chat messages"
        tabIndex={0}
        className="focus-visible:outline-border-focus flex h-full max-h-48 min-h-24 flex-col gap-1 overflow-y-auto pr-1 text-sm leading-snug focus-visible:outline-2 sm:max-h-64"
      >
        {messages.length === 0 && !notice && (
          <p className="text-text-inverse/70">No messages yet. Say hello.</p>
        )}
        {messages.map((message) => (
          <p key={message.id} className="[overflow-wrap:anywhere]">
            <span className="font-sans font-semibold">{message.name}</span>
            {": "}
            {message.text}
          </p>
        ))}
        {notice && (
          <p key={`notice-${notice.id}`} className="text-state-warning font-semibold">
            {noticeText(notice.reason, notice.retryAfterMs)}
          </p>
        )}
      </div>
      {hasNew && (
        <button
          type="button"
          onClick={jumpToNewest}
          className="bg-accent-primary text-text-primary focus-visible:outline-border-focus absolute bottom-1 left-1/2 min-h-11 -translate-x-1/2 cursor-pointer rounded-full px-4 text-sm font-semibold shadow-sm focus-visible:outline-2"
        >
          New messages
        </button>
      )}
    </div>
  );
}
