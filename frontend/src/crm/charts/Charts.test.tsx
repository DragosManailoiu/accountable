import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { renderApp, sizeCharts } from "../../test-utils";
import type { Dashboard } from "../queries";
import { DealsWonChart } from "./DealsWonChart";
import { PipelineBand } from "./PipelineBand";
import { RevenueChart } from "./RevenueChart";
import { SalesFunnel } from "./SalesFunnel";
import { STAGE_COLORS } from "./stageColors";

afterEach(() => vi.unstubAllGlobals());

const LABELS = ["Nov", "Dec", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct"];

function monthsWith(revenue: (index: number) => number, deals: (index: number) => number): Dashboard["months"] {
  return LABELS.map((label, index) => ({
    month: `2026-${String(index + 1).padStart(2, "0")}`,
    label,
    revenue: revenue(index),
    deals: deals(index),
  }));
}

const MONTHS = monthsWith(
  (index) => (index + 1) * 10000,
  (index) => index % 4,
);

const FUNNEL: Dashboard["funnel"] = [
  { stage: "new", value: 100000, carried: null },
  { stage: "qualified", value: 80000, carried: 80 },
  { stage: "proposal", value: 50000, carried: 62 },
  { stage: "negotiation", value: 20000, carried: 40 },
  { stage: "won", value: 10000, carried: 50 },
];

describe("the revenue chart", () => {
  it("describes the last 12 months and where they end, for anyone who can't see it", () => {
    renderApp(<RevenueChart months={MONTHS} />);
    const chart = screen.getByRole("img");
    expect(chart.getAttribute("aria-label")).toBe(
      "Revenue won per month for the last 12 months, ending at $120,000 so far this month",
    );
  });

  it("gives the figures behind it as a table, one row for each month", () => {
    renderApp(<RevenueChart months={MONTHS} />);
    const table = screen.getByRole("table", { name: "Revenue and deals won per month" });
    expect(within(table).getAllByRole("row")).toHaveLength(13);
    expect(within(table).getByRole("row", { name: /Nov \$10,000 0/ })).toBeTruthy();
  });

  it("draws the chart once it has a size", () => {
    sizeCharts();
    const { container } = renderApp(<RevenueChart months={MONTHS} />);
    expect(container.querySelector(".recharts-wrapper")).not.toBeNull();
  });

  it("draws a chart for revenue of only a few dollars", () => {
    sizeCharts();
    const small = monthsWith(
      (index) => (index === 11 ? 3 : 0),
      () => 0,
    );
    const { container } = renderApp(<RevenueChart months={small} />);
    expect(container.querySelector(".recharts-wrapper")).not.toBeNull();
  });
});

describe("the deals won chart", () => {
  it("describes the last 12 months and this month's count", () => {
    renderApp(<DealsWonChart months={MONTHS} />);
    expect(screen.getByRole("img").getAttribute("aria-label")).toBe(
      "Deals won per month for the last 12 months, with 3 so far this month",
    );
  });

  it("draws its bars, and marks this month as still going", () => {
    sizeCharts();
    const { container } = renderApp(<DealsWonChart months={MONTHS} />);
    expect(container.querySelector(".recharts-wrapper")).not.toBeNull();
    expect(screen.getByText("so far")).toBeTruthy();
  });

  it("draws when no month has more than one deal", () => {
    sizeCharts();
    const { container } = renderApp(
      <DealsWonChart
        months={monthsWith(
          () => 0,
          (index) => (index === 3 ? 1 : 0),
        )}
      />,
    );
    expect(container.querySelector(".recharts-wrapper")).not.toBeNull();
  });
});

describe("the sales funnel", () => {
  it("lists the value reaching each stage in its description", () => {
    renderApp(<SalesFunnel stages={FUNNEL} />);
    const label = screen.getByRole("img").getAttribute("aria-label");
    expect(label).toContain("New $100,000");
    expect(label).toContain("Won $10,000");
  });

  it("draws each stage with its value, and the share carried forward after the first", () => {
    sizeCharts(572, 320);
    renderApp(<SalesFunnel stages={FUNNEL} />);
    expect(screen.getAllByText("$100,000").length).toBeGreaterThan(0);
    expect(screen.getByText("New")).toBeTruthy();
    expect(screen.getByText("80%")).toBeTruthy();
    expect(screen.getByText("50%")).toBeTruthy();
  });
});

describe("chart colors", () => {
  it("name tokens for Won and keep the other stages' fills", () => {
    expect(STAGE_COLORS.won).toEqual({ fill: "var(--color-won-fill)", ink: "var(--color-on-won)" });
    expect(STAGE_COLORS.new.fill).toBe("var(--color-sea-green)");
    expect(STAGE_COLORS.negotiation.ink).toBe("var(--color-on-deep)");
    expect(STAGE_COLORS.lost.fill).toBe("var(--color-raspberry)");
  });

  it("are tokens in every chart's marks, so a mode change needs no redraw", () => {
    sizeCharts();
    const { container } = renderApp(<RevenueChart months={MONTHS} />);
    const paints = [...container.querySelectorAll("[fill], [stroke]")].flatMap((element) => [
      element.getAttribute("fill"),
      element.getAttribute("stroke"),
    ]);
    for (const paint of paints) {
      if (paint && paint !== "none") expect(paint, paint).toMatch(/^var\(--color-|^currentColor$/);
    }
  });
});

describe("the pipeline band", () => {
  const BAND: Dashboard["band"] = [
    { stage: "new", value: 5000, count: 1 },
    { stage: "qualified", value: 0, count: 0 },
    { stage: "proposal", value: 15000, count: 3 },
    { stage: "negotiation", value: 0, count: 0 },
  ];

  it("shows each open stage with its value and deal count, and links to the pipeline", () => {
    renderApp(<PipelineBand stages={BAND} />);
    const link = screen.getByRole("link", { name: "Open the pipeline" });
    expect(link.getAttribute("href")).toBe("/pipeline");
    expect(within(screen.getByTestId("band-proposal")).getByText("$15,000")).toBeTruthy();
    expect(within(screen.getByTestId("band-proposal")).getByText("3 deals")).toBeTruthy();
    expect(within(screen.getByTestId("band-new")).getByText("1 deal")).toBeTruthy();
  });

  it("shows every stage at the same width when there's no value at all", () => {
    renderApp(<PipelineBand stages={BAND.map((stage) => ({ ...stage, value: 0, count: 0 }))} />);
    expect(screen.getByTestId("band-new").style.flex).toBe("1 1 0px");
    expect(screen.getByTestId("band-negotiation").style.flex).toBe("1 1 0px");
  });
});
