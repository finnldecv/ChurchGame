// @vitest-environment jsdom
import { act } from "react";
import type * as Shared from "@church/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CANDLE_SLOT_IDS } from "@church/shared";
import { useCandleStore } from "../../stores/candleStore";
import { useProfileStore } from "../../stores/profileStore";
import { cleanup, findButton, render } from "../testing/render";
import { CandleModal } from "./CandleModal";

const sendLightCandle = vi.hoisted(() => vi.fn(() => true));
vi.mock("../../net/candleSender", () => ({ sendLightCandle }));
const refreshProfile = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../../net/profileApi", () => ({ refreshProfile }));

/** The shipped lists have one style and no reward: tests add to them here. */
const lists = vi.hoisted(() => ({
  styles: [{ id: "classic", label: "Classic" }] as { id: string; label: string }[],
  unlocks: [] as { itemId: string; kind: string; badgeId: string }[],
}));
vi.mock("@church/shared", async (original) => ({
  ...(await original<typeof Shared>()),
  CANDLE_STYLES: lists.styles,
  UNLOCKS: lists.unlocks,
}));

const SLOT = CANDLE_SLOT_IDS[0]!;
const radios = () => [...document.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
const open = () => {
  act(() => useCandleStore.getState().openLight(SLOT));
  render(<CandleModal />);
};
const light = () => act(() => findButton("Light the candle")!.click());

function addTall(locked: boolean) {
  lists.styles.push({ id: "tall", label: "Tall" });
  if (locked) lists.unlocks.push({ itemId: "tall", kind: "candleStyle", badgeId: "candles-10" });
}

// jsdom has none, and the radio groups measure themselves.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

describe("CandleModal styles", () => {
  beforeEach(() => {
    lists.styles.length = 1;
    lists.unlocks.length = 0;
    useCandleStore.getState().clear();
    useProfileStore.getState().reset();
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it("shows no choice with one style, sends classic and asks for no profile", () => {
    open();
    expect(radios()).toEqual([]);
    light();
    expect(sendLightCandle).toHaveBeenCalledWith(
      expect.objectContaining({ slotId: SLOT, styleId: "classic" }),
    );
    expect(refreshProfile).not.toHaveBeenCalled();
  });

  it("sends the chosen style", () => {
    addTall(false);
    open();
    act(() => radios()[1]!.click());
    light();
    expect(sendLightCandle).toHaveBeenCalledWith(expect.objectContaining({ styleId: "tall" }));
  });

  it("shows a locked style disabled with how to earn it", () => {
    addTall(true);
    open();
    expect(refreshProfile).toHaveBeenCalled();
    expect(radios()[1]!.disabled).toBe(true);
    expect(radios()[1]!.textContent).toContain("Earn: Lit 10 candles");
  });

  it("enables it once the profile says it is unlocked", () => {
    addTall(true);
    open();
    act(() =>
      useProfileStore.setState({
        status: "ready",
        profile: {
          displayName: "Ann",
          avatar: null,
          unlockedItems: ["tall"],
          isAccount: false,
          streak: 0,
          badges: [],
        },
      }),
    );
    expect(radios()[1]!.disabled).toBe(false);
    expect(document.body.textContent).not.toContain("Earn:");
  });

  it("has a line for a refused locked style", () => {
    open();
    light();
    act(() => useCandleStore.getState().receive({ ok: false, reason: "locked" }));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe(
      "You haven't unlocked that candle yet.",
    );
  });
});
