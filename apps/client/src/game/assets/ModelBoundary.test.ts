import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetWarnings } from "./assetManifest";
import { ModelBoundary } from "./ModelBoundary";

describe("ModelBoundary", () => {
  let warn: ReturnType<typeof vi.spyOn>;
  beforeEach(() => {
    resetWarnings();
    warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  });
  afterEach(() => warn.mockRestore());

  function boundary(onFail?: () => void) {
    const props = {
      name: "area-nave",
      fallback: createElement("p", null, "grey-box"),
      onFail,
      children: createElement("p", null, "model"),
    };
    return { props, instance: new ModelBoundary(props) };
  }

  it("draws its children until one throws", () => {
    const { props, instance } = boundary();
    expect(instance.render()).toBe(props.children);
  });

  it("switches to the fallback when a child throws, with one warning naming the asset", () => {
    const onFail = vi.fn();
    const { props, instance } = boundary(onFail);
    const error = new Error("decode failed");
    instance.state = ModelBoundary.getDerivedStateFromError();
    instance.componentDidCatch(error);
    expect(instance.render()).toBe(props.fallback);
    expect(onFail).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain("area-nave");
    expect(String(warn.mock.calls[0]?.[0])).toContain("decode failed");
  });

  it("warns only once for the same asset, even if it fails again", () => {
    const first = boundary();
    const second = boundary();
    first.instance.componentDidCatch(new Error("a"));
    second.instance.componentDidCatch(new Error("b"));
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it("copes with a thrown value that is not an Error", () => {
    const { instance } = boundary();
    expect(() => instance.componentDidCatch("plain string")).not.toThrow();
  });
});
