import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { vi } from "vitest";

import { queryDefaults } from "./App";
import type { ContactRow, Deal, OrganizationRow } from "./crm/queries";

export const META = {
  stages: [
    { key: "new", name: "New", probability: 5, open: true },
    { key: "qualified", name: "Qualified", probability: 20, open: true },
    { key: "proposal", name: "Proposal", probability: 40, open: true },
    { key: "negotiation", name: "Negotiation", probability: 70, open: true },
    { key: "won", name: "Won", probability: 100, open: false },
    { key: "lost", name: "Lost", probability: 0, open: false },
  ],
  statuses: ["lead", "qualified", "customer"],
  activity_types: ["note", "call", "email"],
};

export type Call = { method: string; path: string; body: unknown };

type Handler = (body: unknown) => { status?: number; body: unknown };

/** Stands in for the backend. Keys are "METHOD /path". Returns the calls made. */
export function mockApi(routes: Record<string, unknown | Handler>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const path = url.replace(/^\/api/, "");
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body });
    const route = routes[`${method} ${path}`];
    if (route === undefined) {
      return new Response(JSON.stringify({ detail: "No route in the test" }), {
        status: 404,
        headers: { "content-type": "application/json" },
      });
    }
    const answer = typeof route === "function" ? (route as Handler)(body) : { body: route };
    if (answer.status === 204) return new Response(null, { status: 204 });
    return new Response(JSON.stringify(answer.body), {
      status: answer.status ?? 200,
      headers: { "content-type": "application/json" },
    });
  });
  return calls;
}

export function renderApp(ui: ReactNode) {
  const client = new QueryClient({ defaultOptions: queryDefaults });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

export function user() {
  // Radix sets pointer-events on the body while a dialog is open.
  return userEvent.setup({ pointerEventsCheck: 0 });
}

function Where() {
  const location = useLocation();
  return <output data-testid="where">{location.pathname + location.search}</output>;
}

/** Renders a page at an address, with its route pattern, and shows the current address in `where`. */
export function renderPage(element: ReactNode, { path, at }: { path: string; at: string }) {
  const client = new QueryClient({ defaultOptions: queryDefaults });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[at]}>
        <Routes>
          <Route path={path} element={element} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, client };
}

export function aDeal(extra: Partial<Deal> = {}): Deal {
  return {
    id: 1,
    name: "Annual support",
    organization_id: 2,
    organization_name: "Harbor & Pine",
    main_contact_id: 3,
    main_contact_name: "Sam Carter",
    stage: "proposal",
    value: 36000,
    probability: 40,
    expected_revenue: 14400,
    close_date: "2999-12-18",
    position: 0,
    ...extra,
  };
}

export function aContactRow(extra: Partial<ContactRow> = {}): ContactRow {
  return {
    id: 3,
    name: "Sam Carter",
    email: "sam@example.com",
    phone: "555 0100",
    job_title: "Buyer",
    organization_id: 2,
    organization_name: "Harbor & Pine",
    status: "lead",
    last_activity: "2026-10-30T15:20:00Z",
    ...extra,
  };
}

export function anOrganizationRow(extra: Partial<OrganizationRow> = {}): OrganizationRow {
  return {
    id: 2,
    name: "Harbor & Pine",
    website: "https://harbor.example.com",
    industry: "Shipping",
    notes: null,
    contact_count: 2,
    open_deal_count: 1,
    open_value: 36000,
    last_activity: "2026-10-30T15:20:00Z",
    ...extra,
  };
}

/** jsdom has no layout, so charts see a size of zero. This makes every observed element report this size. */
export function sizeCharts(width = 700, height = 400) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(private readonly report: ResizeObserverCallback) {}
      observe(target: Element) {
        const contentRect = { width, height } as DOMRectReadOnly;
        this.report([{ target, contentRect } as ResizeObserverEntry], this as unknown as ResizeObserver);
      }
      unobserve() {}
      disconnect() {}
    },
  );
}
