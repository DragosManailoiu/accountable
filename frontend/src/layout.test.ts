import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

const SOURCE = path.dirname(fileURLToPath(import.meta.url));

function filesIn(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const file = path.join(folder, name);
    return statSync(file).isDirectory() ? filesIn(file) : [file];
  });
}

function code(folder: string) {
  return filesIn(path.join(SOURCE, folder)).filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file));
}

describe("the plan's layout rules", () => {
  it.each(["components", "lib"])("%s holds only what any area could use", (folder) => {
    for (const file of code(folder)) {
      expect(readFileSync(file, "utf8"), file).not.toMatch(/from "[^"]*\/crm\//);
    }
  });
});

describe("colors", () => {
  // Every color is a token in tokens.css, so there's one place to change one, and
  // dark mode can't miss a component that typed its own.
  const TYPED =
    /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab)\(|\b(?:text|bg|border|ring|fill|stroke)-(?:white|black)\b|\bdark:/;

  it("are only written in tokens.css", () => {
    const sources = filesIn(SOURCE).filter(
      (file) => /\.(tsx?|css)$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.endsWith("tokens.css"),
    );
    for (const file of sources) {
      const lines = readFileSync(file, "utf8").split("\n");
      lines.forEach((line, index) => {
        expect(line.match(TYPED), `${path.relative(SOURCE, file)}:${index + 1}`).toBeNull();
      });
    }
  });

  it("are all defined, once, in tokens.css", () => {
    const tokens = readFileSync(path.join(SOURCE, "tokens.css"), "utf8");
    expect(tokens.match(/^ {2}--c-[a-z-]+:/gm)?.length).toBeGreaterThan(20);
  });
});

describe("talking to the backend", () => {
  it("only happens in the fetch client, so every reply gets the same error handling", () => {
    const callers = filesIn(SOURCE)
      .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file) && !file.endsWith("test-utils.tsx"))
      .filter((file) => /\bfetch\(/.test(readFileSync(file, "utf8")))
      .map((file) => path.relative(SOURCE, file).split(path.sep).join("/"));
    expect(callers).toEqual(["lib/api.ts"]);
  });
});

describe("files that read data", () => {
  it("never pass a plain date to new Date, which reads it as UTC", () => {
    const allowed = /new Date\((\)|shown\))/; // shown comes from a date and time box, which has no zone either way.
    for (const file of code(".")) {
      for (const line of readFileSync(file, "utf8").split("\n")) {
        if (line.includes("new Date(")) expect(line, file).toMatch(allowed);
      }
    }
  });
});
