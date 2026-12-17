import { beforeEach, describe, expect, it } from "vitest";
import { useReportStore } from "./reportStore";

const target = { id: "s1", name: "Bob" };

describe("reportStore", () => {
  beforeEach(() => useReportStore.getState().close());

  it("opens for a target with nothing pending", () => {
    useReportStore.getState().open(target);
    expect(useReportStore.getState()).toMatchObject({ target, pending: false, result: null });
  });

  it("keeps the answer for the modal while pending", () => {
    const store = useReportStore.getState();
    store.open(target);
    store.setPending(true);
    store.receive({ ok: false, reason: "rate_limited" });
    expect(useReportStore.getState()).toMatchObject({
      pending: false,
      result: { ok: false, reason: "rate_limited" },
    });
  });

  it("ignores an answer nobody waits for", () => {
    const store = useReportStore.getState();
    store.open(target);
    store.receive({ ok: true });
    expect(useReportStore.getState().result).toBeNull();
    store.fail("unavailable");
    expect(useReportStore.getState().result).toBeNull();
  });

  it("a new submit clears the old answer; close resets everything", () => {
    const store = useReportStore.getState();
    store.open(target);
    store.setPending(true);
    store.fail("unavailable");
    expect(useReportStore.getState().result).toEqual({ ok: false, reason: "unavailable" });
    store.setPending(true);
    expect(useReportStore.getState().result).toBeNull();
    store.close();
    expect(useReportStore.getState()).toMatchObject({ target: null, pending: false, result: null });
  });
});
