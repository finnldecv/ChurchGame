// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@church/shared";
import { useAuthStore } from "../../stores/authStore";
import { useProfileStore } from "../../stores/profileStore";
import { cleanup, render } from "../testing/render";
import { ProfileModal } from "./ProfileModal";

const refreshProfile = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../../net/profileApi", () => ({ refreshProfile }));

const text = () => document.body.textContent;
const ready = (profile: Partial<Profile>) =>
  act(() =>
    useProfileStore.setState({
      status: "ready",
      profile: {
        displayName: "Ann",
        avatar: { bodyPreset: "woman", outfitColor: "plum", outfitStyle: "outfit-2" },
        unlockedItems: [],
        isAccount: true,
        streak: 0,
        badges: [],
        ...profile,
      },
    }),
  );
const open = () => render(<ProfileModal open onOpenChange={() => {}} />);
const GUEST_LINE = "Sign in to keep your profile on other devices.";

describe("ProfileModal", () => {
  beforeEach(() => {
    useProfileStore.getState().reset();
    useAuthStore.getState().reset();
    useAuthStore.setState({ configured: true });
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it("asks for the profile when opened, not while closed", () => {
    render(<ProfileModal open={false} onOpenChange={() => {}} />);
    expect(refreshProfile).not.toHaveBeenCalled();
    cleanup();
    open();
    expect(refreshProfile).toHaveBeenCalled();
  });

  it("shows the name, the look by label and the empty unlocked list", () => {
    open();
    ready({});
    for (const value of ["Ann", "Woman", "Nun", "Plum", "Nothing unlocked yet."]) {
      expect(text()).toContain(value);
    }
    expect(text()).not.toContain(GUEST_LINE);
  });

  it("lists unlocked items by label, skipping one it does not know", () => {
    open();
    ready({ unlockedItems: ["outfit-2", "from-a-later-version"] });
    const items = [...document.querySelectorAll("li")].map((li) => li.textContent);
    expect(items).toContain("Nun");
    expect(text()).not.toContain("from-a-later-version");
    expect(text()).not.toContain("Nothing unlocked yet.");
  });

  it("tells a guest to sign in, only when sign-in exists", () => {
    open();
    ready({ isAccount: false });
    expect(text()).toContain(GUEST_LINE);
    act(() => useAuthStore.setState({ configured: false }));
    expect(text()).not.toContain(GUEST_LINE);
  });

  it("shows a name as plain text", () => {
    open();
    ready({ displayName: "<img src=x onerror=alert(1)>" });
    expect(text()).toContain("<img src=x onerror=alert(1)>");
    expect(document.querySelector("img")).toBeNull();
  });

  it("says nothing is saved before the first join", () => {
    open();
    ready({ displayName: null, avatar: null });
    expect(text()).toContain("Not saved yet");
  });

  it("shows the streak and says when there are no badges", () => {
    open();
    ready({ streak: 3 });
    expect(text()).toContain("Days in a row");
    expect(document.body.querySelector("dl")?.textContent).toContain("3");
    expect(text()).toContain("No badges yet.");
  });

  it("lists the earned badges only, each with a hidden icon", () => {
    open();
    ready({ badges: [{ id: "candles-10", earnedAt: "2026-12-25T00:00:00.000Z" }] });
    expect(text()).toContain("Lit 10 candles");
    expect(text()).not.toContain("7 days in a row");
    expect(text()).not.toContain("No badges yet.");
    const item = [...document.querySelectorAll("li")].find((li) =>
      li.textContent?.includes("Lit 10 candles"),
    );
    expect(item?.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("skips a badge it does not know", () => {
    open();
    ready({ badges: [{ id: "from-a-later-version", earnedAt: "2026-12-25T00:00:00.000Z" }] });
    expect(text()).not.toContain("from-a-later-version");
    expect(text()).toContain("No badges yet.");
  });

  it("shows one fixed line when the profile is not available", () => {
    open();
    act(() => useProfileStore.setState({ status: "unavailable" }));
    expect(text()).toContain("Your profile isn't available right now.");
  });
});
