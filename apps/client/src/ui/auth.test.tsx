// @vitest-environment jsdom
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "../stores/authStore";
import { useConnectionStore } from "../stores/connectionStore";
import { AuthSection } from "./auth/AuthSection";
import { SignInPanel } from "./auth/SignInPanel";
import { ACCOUNT_UNAVAILABLE_TEXT } from "../net/joinError";
import { cleanup, findButton, render } from "./testing/render";

const session = vi.hoisted(() => ({
  startSignIn: vi.fn(),
  cancelSignIn: vi.fn(),
  playAsGuest: vi.fn(),
  retry: vi.fn(async () => undefined),
  isLoaded: vi.fn(() => true),
  mountSignIn: vi.fn(() => vi.fn()),
}));
const signOutAccount = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("../net/authSession", () => ({ authSession: session }));
vi.mock("../net/connection", () => ({ signOutAccount }));

const text = () => document.body.textContent;
const click = (name: string) => act(() => findButton(name).click());
const show = (status: ReturnType<typeof useAuthStore.getState>["status"], message?: string) =>
  useAuthStore.setState({ configured: true, status, message });

describe("AuthSection", () => {
  beforeEach(() => {
    useAuthStore.getState().reset();
    useConnectionStore.getState().setIdle();
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  it("shows nothing when accounts are not configured", () => {
    render(<AuthSection />);
    expect(document.querySelectorAll("button")).toHaveLength(0);
  });

  it("offers a guest a sign-in", () => {
    show("guest");
    render(<AuthSection />);
    click("Sign in or create account");
    expect(session.startSignIn).toHaveBeenCalled();
  });

  it("is inert while a join is in progress, like the rest of the form", () => {
    show("guest");
    useConnectionStore.getState().setConnecting();
    render(<AuthSection />);
    expect(findButton("Sign in or create account").disabled).toBe(true);
    act(() => show("signedIn"));
    expect(findButton("Sign out").disabled).toBe(true);
  });

  it("says who is signed in and can sign out", () => {
    show("signedIn");
    render(<AuthSection />);
    expect(text()).toContain("Signed in");
    click("Sign out");
    expect(signOutAccount).toHaveBeenCalled();
  });

  it("offers guest play while loading and after a failure", () => {
    show("loading");
    render(<AuthSection />);
    click("Play as guest");
    act(() => show("failed", "Something fixed."));
    expect(document.querySelector('[role="alert"]')?.textContent).toBe("Something fixed.");
    click("Try again");
    click("Play as guest");
    expect(session.playAsGuest).toHaveBeenCalledTimes(2);
    expect(session.retry).toHaveBeenCalled();
  });

  it("offers guest play when an account join found no database", () => {
    show("signedIn");
    useConnectionStore.getState().setError(ACCOUNT_UNAVAILABLE_TEXT);
    render(<AuthSection />);
    click("Play as guest");
    expect(session.playAsGuest).toHaveBeenCalled();
  });
});

describe("SignInPanel", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it("mounts the sign-in form, unmounts it on close and can go back", () => {
    const unmount = vi.fn();
    session.mountSignIn.mockReturnValue(unmount);
    render(<SignInPanel />);
    expect(session.mountSignIn).toHaveBeenCalledWith(expect.any(HTMLDivElement));
    click("Back");
    expect(session.cancelSignIn).toHaveBeenCalled();
    cleanup();
    expect(unmount).toHaveBeenCalled();
  });
});
