import { describe, expect, it } from "vitest";
import { canStartFootstep, nextStep, type StepState } from "./footstepSchedule";

const start: StepState = { lastStepAt: null };

describe("nextStep", () => {
  it("plays nothing while idle and resets", () => {
    const d = nextStep({ lastStepAt: 100 }, "idle", 200);
    expect(d.play).toBe(false);
    expect(d.next.lastStepAt).toBeNull();
  });
  it("plays the first step at once", () => {
    const d = nextStep(start, "walk", 1000);
    expect(d.play).toBe(true);
    expect(d.next.lastStepAt).toBe(1000);
  });
  it("spaces walking steps 520 ms apart", () => {
    const first = nextStep(start, "walk", 0).next;
    expect(nextStep(first, "walk", 519).play).toBe(false);
    expect(nextStep(first, "walk", 520).play).toBe(true);
  });
  it("spaces running steps 340 ms apart", () => {
    const first = nextStep(start, "run", 0).next;
    expect(nextStep(first, "run", 339).play).toBe(false);
    expect(nextStep(first, "run", 340).play).toBe(true);
  });
  it("plays one step after a long gap, not a burst", () => {
    const first = nextStep(start, "walk", 0).next;
    const late = nextStep(first, "walk", 5000);
    expect(late.play).toBe(true);
    expect(nextStep(late.next, "walk", 5010).play).toBe(false);
  });
});

describe("canStartFootstep", () => {
  it("caps at 4 voices", () => {
    expect(canStartFootstep(3)).toBe(true);
    expect(canStartFootstep(4)).toBe(false);
  });
});
