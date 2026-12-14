import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";

import { queryDefaults } from "../App";
import { META, mockApi } from "../test-utils";
import { Shell } from "./Shell";

afterEach(() => {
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
