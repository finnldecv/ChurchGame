import { beforeEach, describe, expect, it } from "vitest";
import { useInteractionStore } from "./interactionStore";

describe("interactionStore", () => {
  beforeEach(() => useInteractionStore.setState({ targetId: null, blocked: 0 }));

  it("changes the target only for a different id", () => {
    let updates = 0;
    const stop = useInteractionStore.subscribe(() => updates++);
    useInteractionStore.getState().setTarget("pew:nave-L1");
    useInteractionStore.getState().setTarget("pew:nave-L1");
    expect(updates).toBe(1);
    useInteractionStore.getState().setTarget(null);
    useInteractionStore.getState().setTarget(null);
    expect(updates).toBe(2);
    expect(useInteractionStore.getState().targetId).toBeNull();
    stop();
  });

  it("counts blockers up and down and never goes below 0", () => {
    const { block, unblock } = useInteractionStore.getState();
    block();
    block();
    expect(useInteractionStore.getState().blocked).toBe(2);
    unblock();
    expect(useInteractionStore.getState().blocked).toBe(1);
    unblock();
    unblock();
    unblock();
    expect(useInteractionStore.getState().blocked).toBe(0);
  });
});
