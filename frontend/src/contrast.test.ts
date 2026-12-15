import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

// Reads the real tokens, so a changed color that breaks a pair fails here (L5).
const CSS = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "tokens.css"), "utf8");

type Tokens = Record<string, string>;

function declarations(block: string): Tokens {
  return Object.fromEntries(
    [...block.matchAll(/^\s*--c-([a-z-]+):\s*([^;]+);/gm)].map((match) => [match[1], match[2]]),
  );
}

function blockAfter(selector: string): string {
  const start = CSS.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`No ${selector} block in tokens.css`);
  return CSS.slice(start, CSS.indexOf("\n}", start));
}

const LIGHT = declarations(blockAfter(":root"));
const DARK_ONLY = declarations(blockAfter(':root[data-theme="dark"]'));
const DARK: Tokens = { ...LIGHT, ...DARK_ONLY };
const MODES: Record<string, Tokens> = { light: LIGHT, dark: DARK };

type Rgb = [number, number, number];

/** A token's color. A color-mix of one color with transparent is laid over `behind`. */
function rgb(tokens: Tokens, name: string, behind: Rgb = [255, 255, 255]): Rgb {
  const value = tokens[name];
  if (value === undefined) throw new Error(`No token ${name}`);
  const reference = value.match(/^var\(--c-([a-z-]+)\)$/);
  if (reference) return rgb(tokens, reference[1], behind);
  const mixed = value.match(/^color-mix\(in oklab, (#[0-9a-f]{6}) (\d+)%, transparent\)$/);
  const alpha = mixed ? Number(mixed[2]) / 100 : 1;
  const hex = mixed ? mixed[1] : value;
  if (!/^#[0-9a-f]{6}$/.test(hex)) throw new Error(`Token ${name} isn't a plain color: ${value}`);
  const own = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return own.map((channel, index) => Math.round(channel * alpha + behind[index] * (1 - alpha))) as Rgb;
}

function luminance([r, g, b]: Rgb): number {
  const [lr, lg, lb] = [r, g, b].map((channel) => {
    const unit = channel / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lr + 0.7152 * lg + 0.0722 * lb;
}

function ratio(a: Rgb, b: Rgb): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

const WHITE: Rgb = [255, 255, 255];

function between(tokens: Tokens, text: string | Rgb, on: string) {
  const page = rgb(tokens, "page");
  return ratio(typeof text === "string" ? rgb(tokens, text, page) : text, rgb(tokens, on, page));
}

// The spec's pairs of text and background. Each must reach 4.5:1 in both modes.
const TEXT_PAIRS: [string, string[]][] = [
  ["ink", ["panel", "page", "late-tint", "drop-slot", "revenue-area"]],
  ["muted", ["panel", "page", "late-tint"]],
  ["on-bright", ["sea-green", "marigold", "coral"]],
  ["on-won", ["won-fill"]],
  ["on-deep", ["chip-info", "chip-alert"]],
  ["sea-green-text", ["panel", "page"]],
  ["marigold-text", ["panel", "page"]],
  ["message-text", ["message-bg"]],
];

describe.each(Object.keys(MODES))("%s mode color pairs", (mode) => {
  const tokens = MODES[mode];

  it.each(TEXT_PAIRS.flatMap(([text, backgrounds]) => backgrounds.map((on) => [text, on])))(
    "%s on %s reaches 4.5:1",
    (text, on) => {
      expect(between(tokens, text, on)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("keeps the focus ring and the chart marks at 3:1 on the panel", () => {
    expect(between(tokens, "cerulean", "panel")).toBeGreaterThanOrEqual(3);
    expect(between(tokens, "chart-mark", "panel")).toBeGreaterThanOrEqual(3);
    expect(between(tokens, "chart-mark-soft", "panel")).toBeGreaterThanOrEqual(mode === "dark" ? 4.5 : 2.5);
  });

  it("leaves white on the exact Cerulean and Raspberry fills as the one agreed exception", () => {
    expect(ratio(WHITE, rgb(tokens, "cerulean")).toFixed(2)).toBe("3.96");
    expect(ratio(WHITE, rgb(tokens, "raspberry")).toFixed(2)).toBe("3.62");
  });
});

describe("dark mode", () => {
  it("matches the ratios the spec lists", () => {
    const worked = (text: string, on: string) => between(DARK, text, on).toFixed(2);
    expect(worked("ink", "panel")).toBe("14.44");
    expect(worked("ink", "page")).toBe("11.24");
    expect(worked("ink", "late-tint")).toBe("11.59");
    expect(worked("ink", "drop-slot")).toBe("6.02");
    expect(worked("ink", "revenue-area")).toBe("5.35");
    expect(worked("muted", "panel")).toBe("8.31");
    expect(worked("muted", "page")).toBe("6.47");
    expect(worked("on-won", "won-fill")).toBe("8.30");
    expect(worked("on-bright", "sea-green")).toBe("6.40");
  });

  it("only changes tokens that exist in light mode", () => {
    for (const name of Object.keys(DARK_ONLY)) expect(LIGHT, name).toHaveProperty(name);
  });

  it("leaves the stage fills and the text on them alone", () => {
    for (const name of [
      "sea-green",
      "marigold",
      "coral",
      "cerulean",
      "raspberry",
      "chip-info",
      "chip-alert",
      "on-bright",
      "on-deep",
    ]) {
      expect(DARK_ONLY, name).not.toHaveProperty(name);
    }
  });

  it("swaps Won, so a Midnight block isn't lost on a dark page", () => {
    expect(rgb(DARK, "won-fill")).toEqual(rgb(LIGHT, "on-won"));
    expect(rgb(DARK, "on-won")).toEqual(rgb(LIGHT, "won-fill"));
  });
});

describe("light mode", () => {
  // The values the app had before dark mode existed (L3). A typo in a light token fails here.
  const BEFORE: Tokens = {
    page: "#f0f4f5",
    panel: "#ffffff",
    ink: "#073b4c",
    muted: "#4a6b76",
    "sea-green": "#06d6a0",
    "sea-green-text": "#047a5b",
    marigold: "#ffc145",
    "marigold-text": "#866522",
    coral: "#f78c6b",
    cerulean: "#118ab2",
    raspberry: "#ef476f",
    "chip-info": "#107fa4",
    "chip-alert": "#d23e62",
    "late-tint": "#fdecf1",
    "quiet-line": "#e4ecee",
    "soft-line": "#cdd8db",
    "chart-mark-soft": "#839da5",
    "won-fill": "#073b4c",
    "on-won": "#cdd8db",
    "chart-mark": "#073b4c",
    "revenue-area": "#06d6a0",
    "on-bright": "#073b4c",
    "on-deep": "#ffffff",
  };

  it.each(Object.entries(BEFORE))("keeps %s as it was", (name, value) => {
    expect(LIGHT[name]).toBe(value);
  });
});
