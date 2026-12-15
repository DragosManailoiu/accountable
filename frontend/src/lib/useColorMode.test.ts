import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MODES, STORAGE_KEY, currentMode, setMode, useColorMode } from "./useColorMode";

const root = document.documentElement;

beforeEach(() => {
  localStorage.clear();
  root.removeAttribute("data-theme");
  root.style.colorScheme = "";
});

afterEach(() => vi.restoreAllMocks());

describe("the color mode", () => {
  it("is light when nothing has set it", () => {
    const { result } = renderHook(() => useColorMode());
    expect(result.current.mode).toBe("light");
  });

  it("follows what the page's script set before the app loaded", () => {
    root.setAttribute("data-theme", "dark");
    const { result } = renderHook(() => useColorMode());
    expect(result.current.mode).toBe("dark");
  });

  it("treats anything but light or dark as light", () => {
    root.setAttribute("data-theme", "purple");
    expect(currentMode()).toBe("light");
  });

  it("switches on toggle, and sets the attribute, the color scheme and the saved value", () => {
    const { result } = renderHook(() => useColorMode());
    act(() => result.current.toggle());
    expect(result.current.mode).toBe("dark");
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("dark");

    act(() => result.current.toggle());
    expect(result.current.mode).toBe("light");
    expect(root.getAttribute("data-theme")).toBe("light");
    expect(localStorage.getItem(STORAGE_KEY)).toBe("light");
  });

  it("follows the attribute when something else changes it", async () => {
    const { result } = renderHook(() => useColorMode());
    act(() => setMode("dark"));
    expect(result.current.mode).toBe("dark");
    await act(async () => {
      root.setAttribute("data-theme", "light");
      await Promise.resolve();
    });
    expect(result.current.mode).toBe("light");
  });

  it("still switches for the visit when the browser blocks saving, and says nothing", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("blocked", "SecurityError");
    });
    const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { result } = renderHook(() => useColorMode());
    act(() => result.current.toggle());
    expect(result.current.mode).toBe("dark");
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(errors).not.toHaveBeenCalled();
  });
});

describe("the script in index.html", () => {
  const html = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../../index.html"), "utf8");
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? "";

  function run(saved: string | null, blocked = false) {
    localStorage.clear();
    if (saved !== null) localStorage.setItem(STORAGE_KEY, saved);
    root.removeAttribute("data-theme");
    root.style.colorScheme = "";
    if (blocked) {
      vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
        throw new DOMException("blocked", "SecurityError");
      });
    }
    new Function(script)();
  }

  it("uses the same key and values as the hook", () => {
    expect(script).toContain(`"${STORAGE_KEY}"`);
    for (const mode of MODES) expect(script).toContain(`"${mode}"`);
    expect(MODES).toEqual(["light", "dark"]);
  });

  it("sets a saved dark choice, and the color scheme with it", () => {
    run("dark");
    expect(root.getAttribute("data-theme")).toBe("dark");
    expect(root.style.colorScheme).toBe("dark");
  });

  it("sets a saved light choice", () => {
    run("light");
    expect(root.getAttribute("data-theme")).toBe("light");
  });

  it("does nothing for a missing or invalid value", () => {
    for (const saved of [null, "purple", "", "DARK"]) {
      run(saved);
      expect(root.hasAttribute("data-theme"), String(saved)).toBe(false);
    }
  });

  it("does nothing, and throws nothing, when storage is blocked", () => {
    expect(() => run("dark", true)).not.toThrow();
    expect(root.hasAttribute("data-theme")).toBe(false);
  });
});
