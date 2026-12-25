// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FriendItem } from "@church/shared";
import { useAuthStore } from "../../stores/authStore";
import { useFriendStore } from "../../stores/friendStore";
import { cleanup, findButton, render } from "../testing/render";
import { FriendsPanel } from "./FriendsPanel";

const api = vi.hoisted(() => ({
  refreshFriends: vi.fn(async () => {}),
  acceptFriend: vi.fn(async () => {}),
  removeFriend: vi.fn(async () => {}),
  joinFriendHall: vi.fn(async () => {}),
}));
vi.mock("../../net/friendsApi", () => api);
vi.mock("../../net/connection", () => ({ joinFriendHall: api.joinFriendHall }));

const row = (id: string, name: string, more: Partial<FriendItem> = {}): FriendItem => ({
  id,
  name,
  userKey: id,
  status: "accepted",
  incoming: false,
  ...more,
});

const press = (name: string) =>
  act(() => {
    findButton(name).focus();
    findButton(name).click();
  });
const text = () => document.body.textContent ?? "";

function open(items: FriendItem[], signedIn = true) {
  useAuthStore.setState({ status: signedIn ? "signedIn" : "guest" });
  useFriendStore.setState({ status: "ready", items });
  const onClose = vi.fn();
  render(<FriendsPanel onClose={onClose} />);
  return onClose;
}

describe("FriendsPanel", () => {
  beforeEach(() => {
    useFriendStore.getState().reset();
    useAuthStore.getState().reset();
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it("tells a guest to sign in, and asks for nothing", () => {
    open([], false);
    expect(text()).toContain("Sign in to add friends.");
    expect(api.refreshFriends).not.toHaveBeenCalled();
  });

  it("fetches when it opens and on Refresh", () => {
    open([]);
    expect(api.refreshFriends).toHaveBeenCalledTimes(1);
    press("Refresh");
    expect(api.refreshFriends).toHaveBeenCalledTimes(2);
    expect(text()).toContain("No friends yet.");
  });

  it("accepts and declines an incoming request", () => {
    open([row("f1", "Bob", { status: "pending", incoming: true })]);
    press("Accept Bob");
    expect(api.acceptFriend).toHaveBeenCalledWith("f1");
    press("Decline Bob");
    expect(api.removeFriend).toHaveBeenCalledWith("f1");
  });

  it("cancels a sent request", () => {
    open([row("f2", "Cy", { status: "pending" })]);
    press("Cancel request to Cy");
    expect(api.removeFriend).toHaveBeenCalledWith("f2");
  });

  it("joins a friend who is in a hall, and says when one is not", () => {
    const onClose = open([row("f1", "Bob", { hall: 2 }), row("f2", "Cy")]);
    expect(text()).toContain("Hall 2");
    expect(text()).toContain("Not here");
    expect(() => findButton("Join Cy")).toThrow();
    press("Join Bob");
    expect(api.joinFriendHall).toHaveBeenCalledWith("f1");
    expect(onClose).toHaveBeenCalled();
  });

  it("removes a friend only after a confirm, keeping focus in the panel", () => {
    open([row("f1", "Bob")]);
    press("Remove Bob");
    expect(api.removeFriend).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(findButton("Keep Bob"));
    press("Keep Bob");
    expect(document.activeElement).toBe(findButton("Remove Bob"));
    press("Remove Bob");
    press("Yes, remove Bob");
    expect(api.removeFriend).toHaveBeenCalledWith("f1");
    expect(document.activeElement).toBe(findButton("Close friends"));
  });

  it("shows a name as text, never as markup", () => {
    open([row("f1", "<img src=x>")]);
    expect(text()).toContain("<img src=x>");
    expect(document.querySelector("img")).toBeNull();
  });

  it("closes on Escape", () => {
    const onClose = open([]);
    act(() => void window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })));
    expect(onClose).toHaveBeenCalledOnce();
  });
});
