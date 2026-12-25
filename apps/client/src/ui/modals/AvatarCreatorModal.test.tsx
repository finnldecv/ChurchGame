// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Profile } from "@church/shared";
import { useAuthStore, type AuthStatus } from "../../stores/authStore";
import { useAvatarDraftStore } from "../../stores/avatarDraftStore";
import { useConnectionStore } from "../../stores/connectionStore";
import { useProfileStore } from "../../stores/profileStore";
import { useSceneStore } from "../../stores/sceneStore";
import { cleanup, findButton, render } from "../testing/render";
import { AvatarCreatorModal } from "./AvatarCreatorModal";

const joinChurch = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../../net/connection", () => ({ joinChurch, signOutAccount: vi.fn() }));
vi.mock("./AvatarPreview", () => ({ AvatarPreview: () => null }));
const refreshProfile = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../../net/profileApi", () => ({ refreshProfile }));

const local = { bodyPreset: "child", outfitColor: "sky", outfitStyle: "outfit-3" } as const;
const remote = { bodyPreset: "woman", outfitColor: "plum", outfitStyle: "outfit-2" } as const;
const profile = (over: Partial<Profile> = {}): Profile => ({
  displayName: "Account Ann",
  avatar: remote,
  unlockedItems: [],
  streak: 0,
  badges: [],
  isAccount: true,
  ...over,
});

const auth = (status: AuthStatus) => act(() => useAuthStore.setState({ configured: true, status }));
const answer = (value: Profile) =>
  act(() => useProfileStore.setState({ status: "ready", profile: value }));
const draft = () => {
  const { bodyPreset, outfitColor, outfitStyle } = useAvatarDraftStore.getState();
  return { bodyPreset, outfitColor, outfitStyle };
};
const input = () => document.querySelector("input[autocomplete=nickname]") as HTMLInputElement;
const type = (value: string) =>
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input(), value);
    input().dispatchEvent(new Event("input", { bubbles: true }));
  });
const submit = () => document.querySelector('button[type="submit"]') as HTMLButtonElement;

// jsdom has none, and the radio groups measure themselves.
vi.stubGlobal(
  "ResizeObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

describe("AvatarCreatorModal with a profile", () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("church.displayName", "Device Dan");
    localStorage.setItem("church.avatar", JSON.stringify({ v: 1, ...local }));
    useAuthStore.getState().reset();
    useProfileStore.getState().reset();
    useConnectionStore.getState().setIdle();
    useSceneStore.setState({ ready: true });
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it("keeps the device's choice for a guest and asks for nothing", () => {
    render(<AvatarCreatorModal />);
    expect(refreshProfile).not.toHaveBeenCalled();
    expect(input().value).toBe("Device Dan");
    expect(draft()).toEqual(local);
    act(() => submit().click());
    expect(joinChurch).toHaveBeenCalledWith("Device Dan", local);
  });

  it("prefills name and look from the account over the device's", () => {
    render(<AvatarCreatorModal />);
    auth("signedIn");
    expect(refreshProfile).toHaveBeenCalled();
    answer(profile());
    expect(input().value).toBe("Account Ann");
    expect(draft()).toEqual(remote);
  });

  it("keeps the device's choice for an account with no profile yet, or a failed request", () => {
    render(<AvatarCreatorModal />);
    auth("signedIn");
    answer(profile({ displayName: null, avatar: null }));
    expect(input().value).toBe("Device Dan");
    expect(draft()).toEqual(local);
    act(() => useProfileStore.setState({ status: "unavailable", profile: undefined }));
    expect(draft()).toEqual(local);
    expect(submit().getAttribute("aria-disabled")).toBeNull();
  });

  it("waits to join while the account's profile is on its way", () => {
    render(<AvatarCreatorModal />);
    auth("linking");
    act(() => submit().click());
    auth("signedIn");
    act(() => useProfileStore.setState({ status: "loading" }));
    expect(submit().getAttribute("aria-disabled")).toBe("true");
    act(() => submit().click());
    expect(joinChurch).not.toHaveBeenCalled();
    answer(profile());
    act(() => submit().click());
    expect(joinChurch).toHaveBeenCalledWith("Account Ann", remote);
  });

  it("does not overwrite what the player changed while the profile loaded", () => {
    render(<AvatarCreatorModal />);
    auth("signedIn");
    type("Typed Tom");
    act(() => findButton("Man").click());
    answer(profile());
    expect(input().value).toBe("Typed Tom");
    expect(draft().bodyPreset).toBe("man");
  });

  it("goes back to the device's choice on sign-out", () => {
    render(<AvatarCreatorModal />);
    auth("signedIn");
    answer(profile());
    auth("guest");
    expect(input().value).toBe("Device Dan");
    expect(draft()).toEqual(local);
    expect(useProfileStore.getState().profile).toBeUndefined();
  });
});
