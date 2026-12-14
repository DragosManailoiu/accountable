import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { META, aContactRow, aDeal, anOrganizationRow, mockApi, renderPage, user } from "../../test-utils";
import { Contacts } from "./Contacts";
import { Deals } from "./Deals";
import { Organizations } from "./Organizations";

afterEach(() => vi.unstubAllGlobals());

function bodyRows() {
  return screen.getAllByRole("row").slice(1);
}

describe("the Contacts page", () => {
  const CONTACTS = [
    aContactRow({ id: 1, name: "Ada Lovelace", status: "customer", organization_name: null, last_activity: null }),
    aContactRow({ id: 2, name: "Bo Diaz", status: "lead" }),
    aContactRow({ id: 3, name: "Cy Young", status: "qualified" }),
  ];

  function show(routes: Record<string, unknown>, at = "/contacts") {
    mockApi({ "GET /meta": META, ...routes });
    return renderPage(<Contacts />, { path: "/contacts", at });
  }

  it("lists every contact, and says None where there's no organization", async () => {
    show({ "GET /contacts": CONTACTS });
    expect(await screen.findByRole("link", { name: "Ada Lovelace" })).toBeTruthy();
    expect(bodyRows()).toHaveLength(3);
    expect(within(bodyRows()[0]).getByText("None")).toBeTruthy();
  });

  it("counts the contacts in each status on its filter buttons", async () => {
    show({ "GET /contacts": CONTACTS });
    await screen.findByRole("link", { name: "Ada Lovelace" });
    const filters = within(screen.getByRole("group", { name: "Filter by status" }));
    expect(filters.getByRole("button", { name: /^All\s*3$/ })).toBeTruthy();
    expect(filters.getByRole("button", { name: /^Lead\s*1$/ })).toBeTruthy();
    expect(filters.getByRole("button", { name: /^Customer\s*1$/ })).toBeTruthy();
  });

  it("shows only one status when a filter is pressed, and everything again with All", async () => {
    show({ "GET /contacts": CONTACTS });
    await screen.findByRole("link", { name: "Ada Lovelace" });

    await user().click(screen.getByRole("button", { name: /^Lead/ }));
    expect(bodyRows()).toHaveLength(1);
    expect(screen.getByRole("link", { name: "Bo Diaz" })).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Lead/ }).getAttribute("aria-pressed")).toBe("true");

    await user().click(screen.getByRole("button", { name: /^All/ }));
    expect(bodyRows()).toHaveLength(3);
  });

  it("opens already filtered when the address names a status", async () => {
    show({ "GET /contacts": CONTACTS }, "/contacts?status=qualified");
    expect(await screen.findByRole("link", { name: "Cy Young" })).toBeTruthy();
    expect(bodyRows()).toHaveLength(1);
  });

  it("offers to add the first contact when there are none", async () => {
    show({ "GET /contacts": [] });
    expect(await screen.findByText("No contacts yet. Add the first one.")).toBeTruthy();
  });

  it("says so when the list can't load, and shows it after Try again", async () => {
    let broken = true;
    show({
      "GET /contacts": () => (broken ? { status: 500, body: { detail: "Something went wrong." } } : { body: CONTACTS }),
    });
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();

    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Ada Lovelace" })).toBeTruthy();
  });

  it("opens the form to add a contact", async () => {
    show({ "GET /contacts": CONTACTS, "GET /organizations": [] });
    await screen.findByRole("link", { name: "Ada Lovelace" });
    await user().click(screen.getByRole("button", { name: "Add contact" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("opens the form to edit a contact from its row", async () => {
    show({ "GET /contacts": CONTACTS, "GET /organizations": [] });
    await screen.findByRole("link", { name: "Ada Lovelace" });
    await user().click(screen.getByRole("button", { name: "Edit Ada Lovelace" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("asks before deleting a contact from its row", async () => {
    show({
      "GET /contacts": CONTACTS,
      "GET /contacts/1/delete-impact": { deals: 0, activities: 0 },
    });
    await screen.findByRole("link", { name: "Ada Lovelace" });
    await user().click(screen.getByRole("button", { name: "Delete Ada Lovelace" }));
    expect(await screen.findByRole("alertdialog")).toBeTruthy();
  });
});

describe("the Deals page", () => {
  const DEALS = [
    aDeal({ id: 1, name: "Open one", stage: "proposal", close_date: "2999-01-01" }),
    aDeal({ id: 2, name: "Overdue one", stage: "qualified", close_date: "2000-01-01" }),
    aDeal({ id: 3, name: "Closed one", stage: "won", close_date: "2026-01-05", organization_name: null }),
    aDeal({ id: 4, name: "Gone one", stage: "lost", close_date: "2026-01-06", main_contact_name: null }),
  ];

  function show(routes: Record<string, unknown>, at = "/deals") {
    mockApi({ "GET /meta": META, ...routes });
    return renderPage(<Deals />, { path: "/deals", at });
  }

  it("lists every deal, with the expected revenue only on open ones", async () => {
    show({ "GET /deals": DEALS });
    expect(await screen.findByRole("link", { name: "Open one" })).toBeTruthy();
    expect(bodyRows()).toHaveLength(4);
    const open = within(screen.getByRole("link", { name: "Open one" }).closest("tr")!);
    expect(open.getByText("$14,400")).toBeTruthy();
    const won = within(screen.getByRole("link", { name: "Closed one" }).closest("tr")!);
    expect(won.queryByText("$14,400")).toBeNull();
  });

  it("flags an open deal past its close date as late, and nothing else", async () => {
    show({ "GET /deals": DEALS });
    await screen.findByRole("link", { name: "Open one" });
    expect(screen.getAllByText("Late")).toHaveLength(1);
    expect(within(screen.getByRole("link", { name: "Overdue one" }).closest("tr")!).getByText("Late")).toBeTruthy();
  });

  it("says None for a missing organization or main contact", async () => {
    show({ "GET /deals": DEALS });
    await screen.findByRole("link", { name: "Closed one" });
    expect(within(screen.getByRole("link", { name: "Closed one" }).closest("tr")!).getByText("None")).toBeTruthy();
    expect(within(screen.getByRole("link", { name: "Gone one" }).closest("tr")!).getByText("None")).toBeTruthy();
  });

  it("shows only won deals when the address asks, and a button to show every stage", async () => {
    show({ "GET /deals": DEALS }, "/deals?stage=won");
    expect(await screen.findByRole("link", { name: "Closed one" })).toBeTruthy();
    expect(bodyRows()).toHaveLength(1);

    await user().click(screen.getByRole("button", { name: "Show every stage" }));
    expect(bodyRows()).toHaveLength(4);
    expect(screen.queryByRole("button", { name: "Show every stage" })).toBeNull();
  });

  it("offers to add the first deal when there are none", async () => {
    show({ "GET /deals": [] });
    expect(await screen.findByText("No deals yet. Add the first one.")).toBeTruthy();
  });

  it("says so when the list can't load, and offers Try again", async () => {
    show({ "GET /deals": () => ({ status: 500, body: { detail: "Something went wrong." } }) });
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("opens the add form, the edit form and the delete question", async () => {
    show({
      "GET /deals": DEALS,
      "GET /organizations": [],
      "GET /contacts": [],
      "GET /deals/1/delete-impact": { activities: 0, stage_changes: 0, won: false, value: 36000 },
    });
    await screen.findByRole("link", { name: "Open one" });

    await user().click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await user().keyboard("{Escape}");

    await user().click(screen.getByRole("button", { name: "Edit Open one" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await user().keyboard("{Escape}");

    await user().click(screen.getByRole("button", { name: "Delete Open one" }));
    expect(await screen.findByRole("alertdialog")).toBeTruthy();
  });
});

describe("the Organizations page", () => {
  const ORGANIZATIONS = [
    anOrganizationRow({ id: 1, name: "Acme", website: "https://acme.example.com", last_activity: null }),
    anOrganizationRow({ id: 2, name: "Bolt", website: null, industry: null, open_value: 0 }),
  ];

  function show(routes: Record<string, unknown>) {
    mockApi({ "GET /meta": META, ...routes });
    return renderPage(<Organizations />, { path: "/organizations", at: "/organizations" });
  }

  it("lists every organization with its counts and open value", async () => {
    show({ "GET /organizations": ORGANIZATIONS });
    expect(await screen.findByRole("link", { name: "Acme" })).toBeTruthy();
    expect(bodyRows()).toHaveLength(2);
    expect(within(screen.getByRole("link", { name: "Acme" }).closest("tr")!).getByText("$36,000")).toBeTruthy();
  });

  it("shows a website without its scheme, as a link that opens elsewhere", async () => {
    show({ "GET /organizations": ORGANIZATIONS });
    const link = await screen.findByRole("link", { name: "acme.example.com" });
    expect(link.getAttribute("href")).toBe("https://acme.example.com");
    expect(link.getAttribute("target")).toBe("_blank");
  });

  it("offers to add the first organization when there are none", async () => {
    show({ "GET /organizations": [] });
    expect(await screen.findByText("No organizations yet. Add the first one.")).toBeTruthy();
  });

  it("says so when the list can't load, and offers Try again", async () => {
    show({ "GET /organizations": () => ({ status: 500, body: { detail: "Something went wrong." } }) });
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("opens the add form, the edit form and the delete question", async () => {
    show({
      "GET /organizations": ORGANIZATIONS,
      "GET /organizations/1/delete-impact": { contacts: 0, deals: 0 },
    });
    await screen.findByRole("link", { name: "Acme" });

    await user().click(screen.getByRole("button", { name: "Add organization" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await user().keyboard("{Escape}");

    await user().click(screen.getByRole("button", { name: "Edit Acme" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await user().keyboard("{Escape}");

    await user().click(screen.getByRole("button", { name: "Delete Acme" }));
    expect(await screen.findByRole("alertdialog")).toBeTruthy();
  });
});
