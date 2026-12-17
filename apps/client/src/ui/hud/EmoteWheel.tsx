import * as Popover from "@radix-ui/react-popover";
import { ArrowDownToLine, ChevronsDown, Hand, HandHeart, Smile, X } from "lucide-react";
import { useEffect, useRef, useState, type ComponentType, type KeyboardEvent } from "react";
import type { EmoteName } from "@church/shared";
import { sendEmote } from "../../net/emoteSender";
import { isTypingTarget } from "../../settings/isTypingTarget";
import { useConnectionStore } from "../../stores/connectionStore";
import { usePlayerStore } from "../../stores/playerStore";
import { useBlockInteraction } from "./useBlockInteraction";
import { emoteForNumberKey, isRingKey, nextFocusIndex, wedgePositions } from "./emoteWheelLayout";

interface WedgeLook {
  label: string;
  Icon: ComponentType<{ className?: string; strokeWidth?: number }>;
}

// An icon and a word on every wedge: the icons alone could be ambiguous (no icon-only meaning).
const LOOK: Record<EmoteName, WedgeLook> = {
  wave: { label: "Wave", Icon: Hand },
  bow: { label: "Bow", Icon: ChevronsDown },
  pray: { label: "Pray", Icon: HandHeart },
  kneel: { label: "Kneel", Icon: ArrowDownToLine },
};

// Distance of each wedge from the center, and the wedge size (both px). Four 96 x 64 wedges
// around a 44 px center fit a 264 px square, well inside a 375 px phone.
const RING_RADIUS = 84;
const WEDGE_WIDTH = 96;
const WEDGE_HEIGHT = 64;
const WHEEL_SIZE = 264;
const WEDGES = wedgePositions(RING_RADIUS);

/**
 * The Emote button and the wheel it opens (a Radix Popover above the button). Selecting an
 * emote closes the wheel and asks the server for it; the avatar changes when the server's
 * state arrives. Esc, an outside click or the center button close it, and focus returns to
 * the button. Keys: arrows move around the ring, Enter or Space pick, 1 to 4 pick directly.
 */
export function EmoteWheel() {
  const [open, setOpen] = useState(false);
  const connected = useConnectionStore((state) => state.status === "connected");
  const standing = usePlayerStore((state) => state.animation === "idle");
  // Seated players do not emote (open question: a seated prayer would need its own pose).
  const seated = usePlayerStore((state) => state.seatId !== "");
  const enabled = connected && standing && !seated;
  const wedgeRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // Walking off or losing the connection takes the wheel away.
  if (open && !enabled) setOpen(false);
  // No interaction prompt behind the open wheel.
  useBlockInteraction(open);

  function choose(emote: EmoteName) {
    setOpen(false);
    sendEmote(emote);
  }

  // Number keys only act while the wheel is open (no other hotkeys exist).
  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: globalThis.KeyboardEvent) {
      if (event.ctrlKey || event.metaKey || event.altKey || event.repeat) return;
      if (isTypingTarget(document.activeElement)) return;
      const emote = emoteForNumberKey(event.key);
      if (!emote) return;
      event.preventDefault();
      setOpen(false);
      sendEmote(emote);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  function onRingKeyDown(event: KeyboardEvent) {
    if (!isRingKey(event.key)) return;
    event.preventDefault();
    const current = wedgeRefs.current.findIndex((node) => node === document.activeElement);
    wedgeRefs.current[nextFocusIndex(current, event.key)]?.focus();
  }

  return (
    <Popover.Root open={open} onOpenChange={(next) => setOpen(next && enabled)}>
      <Popover.Trigger asChild>
        <button
          type="button"
          // Not `disabled`: a disabled button cannot take focus, and keyboard users should still
          // find it (and learn why it does nothing).
          aria-disabled={!enabled}
          aria-label="Emotes"
          title={
            enabled
              ? "Emotes"
              : seated
                ? "Stand up to use emotes"
                : "Emotes are available while you stand still"
          }
          className={`bg-bg-hud text-text-inverse focus-visible:outline-border-focus pointer-events-auto flex h-11 min-h-11 items-center gap-2 rounded-full px-4 text-base font-semibold transition-colors duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 ${
            enabled
              ? "hover:bg-accent-primary hover:text-text-primary cursor-pointer"
              : "cursor-not-allowed opacity-60"
          }`}
        >
          <Smile className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
          Emote
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          side="top"
          align="center"
          sideOffset={10}
          collisionPadding={8}
          aria-label="Emote wheel"
          onKeyDown={onRingKeyDown}
          className="bg-bg-surface border-border-default relative z-20 rounded-3xl border shadow-lg"
          style={{ width: WHEEL_SIZE, height: WHEEL_SIZE }}
        >
          {WEDGES.map((wedge, index) => {
            const { label, Icon } = LOOK[wedge.emote];
            return (
              <button
                key={wedge.emote}
                ref={(node) => {
                  wedgeRefs.current[index] = node;
                }}
                type="button"
                onClick={() => choose(wedge.emote)}
                aria-keyshortcuts={String(index + 1)}
                className="bg-bg-surface-muted text-text-primary hover:bg-accent-primary focus-visible:outline-border-focus absolute flex cursor-pointer flex-col items-center justify-center gap-0.5 rounded-xl text-sm font-semibold transition-colors duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2"
                style={{
                  width: WEDGE_WIDTH,
                  height: WEDGE_HEIGHT,
                  left: WHEEL_SIZE / 2 + wedge.x - WEDGE_WIDTH / 2,
                  top: WHEEL_SIZE / 2 + wedge.y - WEDGE_HEIGHT / 2,
                }}
              >
                <Icon className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
                <span>
                  {label} <span className="text-text-muted font-normal">{index + 1}</span>
                </span>
              </button>
            );
          })}
          <Popover.Close
            aria-label="Close emote wheel"
            title="Close"
            className="bg-bg-hud text-text-inverse hover:bg-accent-primary hover:text-text-primary focus-visible:outline-border-focus absolute flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors duration-200 ease-out focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{ left: WHEEL_SIZE / 2 - 22, top: WHEEL_SIZE / 2 - 22 }}
          >
            <X className="h-5 w-5" strokeWidth={2} aria-hidden="true" />
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
