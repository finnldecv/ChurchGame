import { describe, expect, it } from "vitest";
import { EMOTES, EMOTE_DURATION_SECONDS, EMOTE_MODE, isEmoteName } from "./emotes";
import { emoteMessageSchema } from "./messages";

describe("emotes", () => {
  it("lists the four emotes, without sit", () => {
    expect([...EMOTES]).toEqual(["wave", "bow", "pray", "kneel"]);
  });

  it("gives every emote a mode, and every timed one a duration", () => {
    for (const name of EMOTES) {
      expect(["timed", "held"]).toContain(EMOTE_MODE[name]);
      const duration = EMOTE_DURATION_SECONDS[name];
      if (EMOTE_MODE[name] === "timed") expect(duration).toBeGreaterThan(0);
      else expect(duration).toBeUndefined();
    }
  });

  it("isEmoteName accepts the four names only", () => {
    for (const name of EMOTES) expect(isEmoteName(name)).toBe(true);
    for (const bad of ["sit", "", "WAVE", 3, null, undefined]) expect(isEmoteName(bad)).toBe(false);
  });
});

describe("emoteMessageSchema", () => {
  it("accepts all four names", () => {
    for (const emote of EMOTES) expect(emoteMessageSchema.safeParse({ emote }).success).toBe(true);
  });

  it("rejects sit, other strings and bad shapes", () => {
    for (const payload of [
      { emote: "sit" },
      { emote: "" },
      { emote: "dance" },
      { emote: 1 },
      {},
      null,
      "wave",
    ]) {
      expect(emoteMessageSchema.safeParse(payload).success).toBe(false);
    }
  });
});
