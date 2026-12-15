import { Moon, Sun } from "lucide-react";

import { useColorMode } from "../lib/useColorMode";

export function ColorModeToggle() {
  const { mode, toggle } = useColorMode();
  const dark = mode === "dark";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
      className="inline-flex size-9 flex-none items-center justify-center rounded-full text-muted hover:bg-page hover:text-ink"
    >
      {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
    </button>
  );
}
