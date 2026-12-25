// @vitest-environment jsdom
import { act } from "react";
import type * as Shared from "@church/shared";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "../../stores/authStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { useProfileStore } from "../../stores/profileStore";
import { useSceneStore } from "../../stores/sceneStore";
import { cleanup, render } from "../testing/render";
import { AvatarCreatorModal } from "./AvatarCreatorModal";

vi.mock("../../net/connection", () => ({ joinChurch: vi.fn(), signOutAccount: vi.fn() }));
vi.mock("./AvatarPreview", () => ({ AvatarPreview: () => null }));
const refreshProfile = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../../net/profileApi", () => ({ refreshProfile }));

/** The shipped list is empty: tests add to it here. */
const lists = vi.hoisted(() => ({
  unlocks: [] as { itemId: string; kind: string; badgeId: string }[],
}));
vi.mock("@church/shared", async (original) => ({
  ...(await original<typeof Shared>()),
  UNLOCKS: lists.unlocks,
}));

const styleCard = (label: string) =>
  [...document.querySelectorAll<HTMLButtonElement>('[role="radio"]')].find((radio) =>
    radio.textContent?.startsWith(label),
  )!;

// jsdom has none, and the radio groups measure themselves.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

describe("AvatarCreatorModal with rewards", () => {
  beforeEach(() => {
    lists.unlocks.length = 0;
    localStorage.clear();
    useAuthStore.getState().reset();
    useProfileStore.getState().reset();
    useConnectionStore.getState().setIdle();
    useSceneStore.setState({ ready: true });
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  const lock = () =>
    lists.unlocks.push({ itemId: "outfit-3", kind: "outfitStyle", badgeId: "streak-7" });

  it("locks nothing and asks a guest's profile for nothing with an empty list", () => {
    render(<AvatarCreatorModal />);
    expect(styleCard("Everyday").disabled).toBe(false);
    expect(document.body.textContent).not.toContain("Earn:");
    expect(refreshProfile).not.toHaveBeenCalled();
  });

  it("shows a guest a locked style, then unlocks it from their profile", () => {
    lock();
    render(<AvatarCreatorModal />);
    expect(refreshProfile).toHaveBeenCalled();
    expect(styleCard("Everyday").disabled).toBe(true);
    expect(styleCard("Everyday").textContent).toContain("Earn: 7 days in a row");
    act(() =>
      useProfileStore.setState({
        status: "ready",
        profile: {
          displayName: null,
          avatar: null,
          unlockedItems: ["outfit-3"],
          isAccount: false,
          streak: 7,
          badges: [],
        },
      }),
    );
    expect(styleCard("Everyday").disabled).toBe(false);
  });
});
