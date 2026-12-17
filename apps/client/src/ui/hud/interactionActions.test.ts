import { afterEach, describe, expect, it, vi } from "vitest";
import { interactableById } from "@church/shared";
import {
  interactionVerb,
  isInteractionOffered,
  onInteractionActionsChanged,
  registerInteractionAction,
  runInteraction,
} from "./interactionActions";

const pew = interactableById("pew:nave-L1")!;
const slot = interactableById("slot:chapel-1-01")!;

describe("interaction actions", () => {
  const cleanups: Array<() => void> = [];
  const register: typeof registerInteractionAction = (kind, action) => {
    const remove = registerInteractionAction(kind, action);
    cleanups.push(remove);
    return remove;
  };
  afterEach(() => {
    while (cleanups.length) cleanups.pop()?.();
    vi.restoreAllMocks();
  });

  it("runs a registered action with the interactable", () => {
    const run = vi.fn();
    register("seatGroup", { run });
    runInteraction(pew.id);
    expect(run).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledWith(pew);
  });

  it("replaces an action registered for the same kind", () => {
    const first = vi.fn();
    const second = vi.fn();
    register("seatGroup", { run: first });
    register("seatGroup", { run: second });
    runInteraction(pew.id);
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledTimes(1);
  });

  it("does nothing for an unregistered kind or an unknown id", () => {
    const run = vi.fn();
    register("seatGroup", { run });
    runInteraction(slot.id);
    runInteraction("nope");
    expect(run).not.toHaveBeenCalled();
    expect(isInteractionOffered(slot)).toBe(false);
  });

  it("offers a kind only while it has an action, and unregisters cleanly", () => {
    expect(isInteractionOffered(pew)).toBe(false);
    const remove = register("seatGroup", { run: vi.fn() });
    expect(isInteractionOffered(pew)).toBe(true);
    remove();
    expect(isInteractionOffered(pew)).toBe(false);
  });

  it("does not remove a later replacement when an old unregister runs", () => {
    const removeFirst = register("seatGroup", { run: vi.fn() });
    register("seatGroup", { run: vi.fn() });
    removeFirst();
    expect(isInteractionOffered(pew)).toBe(true);
  });

  it("hides an instance when isAvailable is false, and does not run it", () => {
    const run = vi.fn();
    register("candleSlot", { run, isAvailable: (i) => i.id !== slot.id });
    expect(isInteractionOffered(slot)).toBe(false);
    expect(isInteractionOffered(interactableById("slot:chapel-1-02")!)).toBe(true);
    runInteraction(slot.id);
    expect(run).not.toHaveBeenCalled();
  });

  it("uses a custom verb, else the kind's verb", () => {
    register("seatGroup", { run: vi.fn() });
    expect(interactionVerb(pew)).toBe("Sit");
    register("seatGroup", { run: vi.fn(), verb: () => "Take a seat" });
    expect(interactionVerb(pew)).toBe("Take a seat");
  });

  it("catches a thrown action and logs only ids and the error type", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    register("seatGroup", {
      run: () => {
        throw new TypeError("private user text");
      },
    });
    expect(() => runInteraction(pew.id)).not.toThrow();
    expect(log).toHaveBeenCalledTimes(1);
    const logged = JSON.stringify(log.mock.calls);
    expect(logged).toContain(pew.id);
    expect(logged).not.toContain("private user text");
  });

  it("tells listeners when actions change", () => {
    const listener = vi.fn();
    const stop = onInteractionActionsChanged(listener);
    const remove = register("seatGroup", { run: vi.fn() });
    expect(listener).toHaveBeenCalledTimes(1);
    remove();
    expect(listener).toHaveBeenCalledTimes(2);
    stop();
  });
});
