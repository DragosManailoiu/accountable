import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { META, aDeal, mockApi, renderPage, sizeCharts, user } from "../../test-utils";
import type { Dashboard as Figures } from "../queries";
import { Dashboard } from "./Dashboard";
import { Pipeline } from "./Pipeline";

afterEach(() => vi.unstubAllGlobals());

const FAILURE = () => ({ status: 500, body: { detail: "Something went wrong." } });

function dashboard(extra: Partial<Figures> = {}): Figures {
  const months = ["Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"].map(
    (label, index) => ({
      month: `2026-${String(index + 1).padStart(2, "0")}`,
      label,
      revenue: index === 11 ? 84500 : 10000,
      deals: index === 11 ? 3 : 1,
    }),
  );
  return {
    today: "2026-10-31",
    overdue_follow_ups: 2,
    late_deals: 1,
    revenue_this_month: 84500,
    revenue_last_month: 40000,
    deals_won_this_month: 3,
    deals_won_last_month: 2,
    open_pipeline: 250000,
    open_deals: 12,
    expected_revenue: 90000,
    expected_share: 36,
    months,
    band: [
      { stage: "new", value: 50000, count: 4 },
      { stage: "qualified", value: 60000, count: 3 },
      { stage: "proposal", value: 70000, count: 3 },
      { stage: "negotiation", value: 70000, count: 2 },
    ],
    funnel: [
      { stage: "new", value: 300000, carried: null },
      { stage: "qualified", value: 250000, carried: 83 },
      { stage: "proposal", value: 190000, carried: 76 },
      { stage: "negotiation", value: 120000, carried: 63 },
      { stage: "won", value: 84500, carried: 70 },
    ],
    follow_ups: {
      overdue: 1,
      upcoming: 1,
      items: [
        {
          id: 11,
          description: "Send the quote",
          follow_up_date: "2026-10-30",
          overdue: true,
          about: { kind: "deal", id: 7, name: "Annual support" },
        },
        {
          id: 12,
          description: "Call back",
          follow_up_date: "2026-10-31",
          overdue: false,
          about: { kind: "contact", id: 4, name: "Sam Carter" },
        },
      ],
    },
    recent: [
      {
        kind: "activity",
        id: 1,
        at: "2026-10-30T15:20:00Z",
        type: "call",
        description: "Rang about the renewal",
        follow_up_date: null,
        follow_up_done: false,
        about: { kind: "deal", id: 7, name: "Annual support" },
      },
    ],
    ...extra,
  };
}

const NOTHING: Partial<Figures> = {
  overdue_follow_ups: 0,
  late_deals: 0,
  revenue_this_month: 0,
  revenue_last_month: 0,
  deals_won_this_month: 0,
  deals_won_last_month: 0,
  open_pipeline: 0,
  open_deals: 0,
  expected_revenue: 0,
  expected_share: 0,
  months: dashboard().months.map((month) => ({ ...month, revenue: 0, deals: 0 })),
  band: dashboard().band.map((stage) => ({ ...stage, value: 0, count: 0 })),
  funnel: dashboard().funnel.map((stage) => ({ ...stage, value: 0 })),
  follow_ups: { overdue: 0, upcoming: 0, items: [] },
  recent: [],
};

describe("the Dashboard", () => {
  function show(routes: Record<string, unknown>) {
    mockApi({ "GET /meta": META, ...routes });
    return renderPage(<Dashboard />, { path: "/", at: "/" });
  }

  it("sums up what's overdue and late, in a sentence", async () => {
    show({ "GET /dashboard": dashboard() });
    expect((await screen.findByTestId("summary")).textContent).toBe("2 follow-ups overdue and 1 deal running late.");
  });

  it("says there's nothing overdue or late when there isn't", async () => {
    show({ "GET /dashboard": dashboard(NOTHING) });
    expect((await screen.findByTestId("summary")).textContent).toBe("No follow-ups overdue and no deals running late.");
  });

  it("shows this month's revenue and deals won beside last month's", async () => {
    show({ "GET /dashboard": dashboard() });
    expect((await screen.findByTestId("revenue-this-month")).textContent).toBe("$84,500");
    expect(screen.getByTestId("revenue-last-month").textContent).toBe("September $40,000");
    expect(screen.getByTestId("deals-this-month").textContent).toBe("3");
    expect(screen.getByTestId("deals-last-month").textContent).toBe("September 2");
  });

  it("links the won figures to the won deals, newest first", async () => {
    show({ "GET /dashboard": dashboard() });
    await screen.findByTestId("summary");
    const link = screen.getByRole("link", { name: "Deals won in October" });
    expect(link.getAttribute("href")).toBe("/deals?stage=won&sort=close_date&dir=desc");
  });

  it("shows the open pipeline and what's expected from it", async () => {
    show({ "GET /dashboard": dashboard() });
    await screen.findByTestId("summary");
    const strip = within(screen.getByRole("region", { name: "Open pipeline" }));
    expect(strip.getByText("$250,000")).toBeTruthy();
    expect(strip.getByText("12 open deals")).toBeTruthy();
    expect(strip.getByText("$90,000")).toBeTruthy();
    expect(strip.getByText("36% of open pipeline")).toBeTruthy();
  });

  it("lists follow-ups with their due dates, and marks the overdue one", async () => {
    show({ "GET /dashboard": dashboard() });
    await screen.findByTestId("summary");
    const rows = screen.getAllByTestId("follow-up");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("Overdue")).toBeTruthy();
    expect(within(rows[0]).getByText("Oct 30")).toBeTruthy();
    expect(within(rows[1]).getByText("Today")).toBeTruthy();
    expect(within(rows[1]).getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/4");
    expect(screen.getByTestId("follow-up-counts").textContent).toBe("1 overdue, 1 upcoming");
  });

  it("takes a follow-up off the list when it's ticked, and tells the backend", async () => {
    let ticked = false;
    const calls = mockApi({
      "GET /meta": META,
      "GET /dashboard": () => {
        const figures = dashboard();
        if (ticked) figures.follow_ups.items = figures.follow_ups.items.filter((item) => item.id !== 11);
        return { body: figures };
      },
      "PATCH /activities/11": () => {
        ticked = true;
        return { body: { id: 11 } };
      },
    });
    renderPage(<Dashboard />, { path: "/", at: "/" });
    await screen.findByTestId("summary");

    await user().click(screen.getByRole("checkbox", { name: "Mark Send the quote done" }));

    await waitFor(() => expect(screen.queryByText("Send the quote")).toBeNull());
    expect(calls.find((call) => call.method === "PATCH")?.body).toEqual({ follow_up_done: true });
  });

  it("puts a follow-up back, and says so, when ticking it fails", async () => {
    show({ "GET /dashboard": dashboard(), "PATCH /activities/11": FAILURE });
    await screen.findByTestId("summary");
    await user().click(screen.getByRole("checkbox", { name: "Mark Send the quote done" }));
    expect(await screen.findByText("Send the quote")).toBeTruthy();
  });

  it("lists recent activity, linked to what it was about", async () => {
    show({ "GET /dashboard": dashboard() });
    await screen.findByTestId("summary");
    const entry = within(screen.getByTestId("recent-entry"));
    expect(entry.getByText("Rang about the renewal")).toBeTruthy();
    expect(entry.getByRole("link", { name: "Annual support" }).getAttribute("href")).toBe("/deals/7");
    expect(entry.getByText(/Oct 30, \d+:20 [AP]M/)).toBeTruthy();
  });

  it("says what each panel will show once there's something to show", async () => {
    show({ "GET /dashboard": dashboard(NOTHING) });
    await screen.findByTestId("summary");
    expect(screen.getByText("Revenue will show here once you've won a deal.")).toBeTruthy();
    expect(screen.getByText("Wins will show here month by month.")).toBeTruthy();
    expect(screen.getByText("Deals will show here once you've added some.")).toBeTruthy();
    expect(screen.getByText("No follow-ups due.")).toBeTruthy();
    expect(screen.getByText("Nothing has happened yet.")).toBeTruthy();
  });

  it("draws its charts once they have room", async () => {
    sizeCharts(600, 300);
    show({ "GET /dashboard": dashboard() });
    await screen.findByTestId("summary");
    expect(screen.getAllByRole("img").length).toBe(3);
  });

  it("says so when it can't load, and shows the figures after Try again", async () => {
    let broken = true;
    show({ "GET /dashboard": () => (broken ? FAILURE() : { body: dashboard() }) });
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByTestId("summary")).toBeTruthy();
  });

  it("keeps the figures, and says they may be out of date, when a refresh fails", async () => {
    let broken = false;
    const { client } = show({ "GET /dashboard": () => (broken ? FAILURE() : { body: dashboard() }) });
    await screen.findByTestId("summary");
    broken = true;
    await client.refetchQueries({ queryKey: ["dashboard"] });
    expect(await screen.findByText("Couldn't refresh this, so it may be out of date.")).toBeTruthy();
    expect(screen.getByTestId("revenue-this-month").textContent).toBe("$84,500");
  });
});

describe("the Pipeline", () => {
  const DEALS = [
    aDeal({ id: 1, name: "Alpha", stage: "new", value: 1000, probability: 5, expected_revenue: 50 }),
    aDeal({ id: 2, name: "Bravo", stage: "proposal", value: 3000, expected_revenue: 1200 }),
    aDeal({ id: 3, name: "Charlie", stage: "won", value: 9000, expected_revenue: 9000 }),
  ];

  function show(routes: Record<string, unknown>) {
    mockApi({ "GET /meta": META, ...routes });
    return renderPage(<Pipeline />, { path: "/pipeline", at: "/pipeline" });
  }

  it("shows each deal as a card in its stage's column", async () => {
    show({ "GET /deals": DEALS });
    expect(await screen.findByText("Alpha")).toBeTruthy();
    expect(within(screen.getByTestId("column-new")).getByText("Alpha")).toBeTruthy();
    expect(within(screen.getByTestId("column-proposal")).getByText("Bravo")).toBeTruthy();
    expect(within(screen.getByTestId("column-won")).getByText("Charlie")).toBeTruthy();
  });

  it("totals the open pipeline and what's expected from it, leaving out closed deals", async () => {
    show({ "GET /deals": DEALS });
    await screen.findByText("Alpha");
    expect(screen.getByTestId("board-value").textContent).toBe("$4,000");
    expect(screen.getByTestId("board-expected").textContent).toBe("$1,250");
  });

  it("leaves the totals out until the deals have arrived", () => {
    show({ "GET /deals": () => new Promise(() => undefined) });
    expect(screen.queryByTestId("board-value")).toBeNull();
  });

  it("says there are no deals, and still shows the columns", async () => {
    show({ "GET /deals": [] });
    expect(await screen.findByText("No deals yet. Add the first one.")).toBeTruthy();
    expect(screen.getByTestId("column-new")).toBeTruthy();
  });

  it("opens the deal form for a column from its Add deal button", async () => {
    show({ "GET /deals": DEALS, "GET /organizations": [], "GET /contacts": [] });
    await screen.findByText("Alpha");
    await user().click(screen.getByRole("button", { name: "Add deal to Qualified" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("says so when the deals can't load, and shows the board after Try again", async () => {
    let broken = true;
    show({ "GET /deals": () => (broken ? FAILURE() : { body: DEALS }) });
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Alpha")).toBeTruthy();
  });

  it("keeps the board, and says it may be out of date, when a refresh fails", async () => {
    let broken = false;
    const { client } = show({ "GET /deals": () => (broken ? FAILURE() : { body: DEALS }) });
    await screen.findByText("Alpha");
    broken = true;
    await client.refetchQueries({ queryKey: ["deals"] });
    expect(await screen.findByText("Couldn't refresh this, so it may be out of date.")).toBeTruthy();
    expect(screen.getByText("Alpha")).toBeTruthy();
  });
});
