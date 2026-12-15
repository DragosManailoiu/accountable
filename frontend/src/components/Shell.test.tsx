import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { queryDefaults } from "../App";
import { META, mockApi } from "../test-utils";
import { Shell } from "./Shell";

afterEach(() => {
  document.documentElement.removeAttribute("data-theme");
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

function show(at: string) {
  mockApi({ "GET /meta": META });
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: queryDefaults })}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route element={<Shell />}>
            <Route path="/" element={<p>Home page</p>} />
            <Route path="/deals" element={<p>Deals page</p>} />
            <Route path="*" element={<p>This page no longer exists</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("the shell", () => {
  it("links to every section, and shows the page it's on", () => {
    show("/deals");
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(nav.querySelectorAll("a")).toHaveLength(5);
    for (const name of ["Dashboard", "Organizations", "Contacts", "Deals", "Pipeline"]) {
      expect(screen.getByRole("link", { name })).toBeTruthy();
    }
    expect(screen.getByText("Deals page")).toBeTruthy();
  });

  it("marks only the section it's on as current", () => {
    show("/deals");
    expect(screen.getByRole("link", { name: "Deals" }).getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("link", { name: "Dashboard" }).getAttribute("aria-current")).toBeNull();
  });

  it("marks the Dashboard as current on the home page", () => {
    show("/");
    expect(screen.getByRole("link", { name: "Dashboard" }).getAttribute("aria-current")).toBe("page");
  });

  it("shows today's date in the top bar", () => {
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(2026, 9, 31, 12) });
    show("/");
    expect(screen.getByText("Oct 31, 2026")).toBeTruthy();
  });
});

describe("the color mode toggle", () => {
  it("sits in the top bar after the date, as a button that says what it does", () => {
    show("/");
    const bar = screen.getByRole("banner");
    const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
    expect(bar.contains(toggle)).toBe(true);
    const date = screen.getByText(/2026$/);
    expect(date.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(bar.querySelector("svg.lucide-moon")).not.toBeNull();
  });

  it("switches the page to dark, and its label and icon change", async () => {
    show("/");
    await userEvent.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeTruthy();
    expect(screen.getByRole("banner").querySelector("svg.lucide-sun")).not.toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(document.documentElement.getAttribute("data-theme")).toBe("light");
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeTruthy();
  });

  it("starts as dark when the page was already set to dark", () => {
    document.documentElement.setAttribute("data-theme", "dark");
    show("/");
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeTruthy();
  });

  it("is on the screen for an address that doesn't exist, which keeps the top bar", () => {
    show("/nowhere");
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeTruthy();
  });
});
