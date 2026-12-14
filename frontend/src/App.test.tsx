import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { META, mockApi } from "./test-utils";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  window.history.pushState({}, "", "/");
});

/** The router reads the address when App is first loaded, so the address is set before that. */
async function openAt(address: string) {
  window.history.pushState({}, "", address);
  vi.resetModules();
  const { App } = await import("./App");
  render(<App />);
}

describe("the app", () => {
  it("shows the page for an address inside the shell, and reads the stage list once", async () => {
    const calls = mockApi({ "GET /meta": META, "GET /organizations": [] });
    await openAt("/organizations");
    expect(await screen.findByText("No organizations yet. Add the first one.")).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Sections" })).toBeTruthy();
    expect(calls.filter((call) => call.path === "/meta")).toHaveLength(1);
  });

  it("says an unknown address doesn't exist, and links back to the Dashboard", async () => {
    mockApi({ "GET /meta": META });
    await openAt("/nowhere");
    expect(await screen.findByText("This page no longer exists")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Dashboard" }).getAttribute("href")).toBe("/");
  });
});
