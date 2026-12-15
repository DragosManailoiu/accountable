import { useSyncExternalStore } from "react";

/** The inline script in index.html reads the same key and values, and a test keeps them in step. */
export const STORAGE_KEY = "accountable-theme";
export const MODES = ["light", "dark"] as const;
export type ColorMode = (typeof MODES)[number];

function isMode(value: unknown): value is ColorMode {
  return MODES.some((mode) => mode === value);
}

/** The mode on the page, which the inline script set before the first paint. */
export function currentMode(): ColorMode {
  const mode = document.documentElement.getAttribute("data-theme");
  return isMode(mode) ? mode : "light";
}

function save(mode: ColorMode) {
  try {
    localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Blocked storage is fine: the choice holds for this visit and the next one opens light (L7).
  }
}

const listeners = new Set<() => void>();

/** Sets the mode on the page, and saves it if the browser lets us. */
export function setMode(mode: ColorMode) {
  const root = document.documentElement;
  root.setAttribute("data-theme", mode);
  root.style.colorScheme = mode;
  save(mode);
  listeners.forEach((listener) => listener());
}

/** A change made here is announced at once. The observer catches one made from outside. */
function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const watcher = new MutationObserver(onChange);
  watcher.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => {
    listeners.delete(onChange);
    watcher.disconnect();
  };
}

export function useColorMode(): { mode: ColorMode; toggle: () => void } {
  const mode = useSyncExternalStore(subscribe, currentMode, () => "light" as const);
  return { mode, toggle: () => setMode(mode === "dark" ? "light" : "dark") };
}
