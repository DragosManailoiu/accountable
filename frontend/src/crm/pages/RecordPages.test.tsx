import { screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { META, aDeal, mockApi, renderPage, user } from "../../test-utils";
import type { ContactDetail, OrganizationDetail } from "../queries";
import { Contact } from "./Contact";
import { Deal } from "./Deal";
import { Organization } from "./Organization";

afterEach(() => vi.unstubAllGlobals());

const EMPTY_TIMELINE = { entries: [], total: 0 };
const FAILURE = () => ({ status: 500, body: { detail: "Something went wrong." } });
const MISSING = () => ({ status: 404, body: { detail: "Not found" } });

const LINKED_DEAL = { id: 9, name: "Renewal", stage: "negotiation" as const, value: 12000, close_date: "2999-01-01" };

const ORGANIZATION: OrganizationDetail = {
  id: 2,
  name: "Harbor & Pine",
  website: "https://harbor.example.com",
  industry: "Shipping",
  notes: "Pays late.",
  contacts: [{ id: 3, name: "Sam Carter", job_title: "Buyer", status: "lead" }],
  deals: [LINKED_DEAL],
};

const CONTACT: ContactDetail = {
  id: 3,
  name: "Sam Carter",
  email: "sam@example.com",
  phone: "555 0100",
  job_title: "Buyer",
  organization_id: 2,
  organization_name: "Harbor & Pine",
  status: "customer",
  deals: [LINKED_DEAL],
};

describe("an organization's page", () => {
  function show(routes: Record<string, unknown>, at = "/organizations/2") {
    mockApi({ "GET /meta": META, "GET /organizations/2/timeline?limit=50&offset=0": EMPTY_TIMELINE, ...routes });
    return renderPage(<Organization />, { path: "/organizations/:id", at });
  }

  it("shows its details, contacts and deals, each linked", async () => {
    show({ "GET /organizations/2": ORGANIZATION });
    expect(await screen.findByRole("heading", { name: "Harbor & Pine" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "harbor.example.com" }).getAttribute("href")).toBe(
      "https://harbor.example.com",
    );
    expect(screen.getByText("Shipping")).toBeTruthy();
    expect(screen.getByText("Pays late.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/3");
    expect(screen.getByRole("link", { name: "Renewal" }).getAttribute("href")).toBe("/deals/9");
    expect(screen.getByText("$12,000")).toBeTruthy();
  });

  it("says None for what it doesn't have, and that it has no contacts or deals", async () => {
    show({
      "GET /organizations/2": { ...ORGANIZATION, website: null, industry: null, notes: null, contacts: [], deals: [] },
    });
    await screen.findByRole("heading", { name: "Harbor & Pine" });
    expect(screen.getAllByText("None")).toHaveLength(2);
    expect(screen.getByText("No contacts yet.")).toBeTruthy();
    expect(screen.getByText("No deals yet.")).toBeTruthy();
  });

  it("says it no longer exists when the backend can't find it", async () => {
    show({ "GET /organizations/2": MISSING });
    expect(await screen.findByText("This organization no longer exists")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to Organizations" })).toBeTruthy();
  });

  it("says it no longer exists for an address that isn't an id", async () => {
    show({}, "/organizations/abc");
    expect(await screen.findByText("This organization no longer exists")).toBeTruthy();
  });

  it("says so when it can't load, and shows the page after Try again", async () => {
    let broken = true;
    show({ "GET /organizations/2": () => (broken ? FAILURE() : { body: ORGANIZATION }) });
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    broken = false;
    await user().click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Harbor & Pine" })).toBeTruthy();
  });

  it("opens the edit form, and the forms to add a contact and a deal", async () => {
    show({ "GET /organizations/2": ORGANIZATION, "GET /organizations": [], "GET /contacts": [] });
    await screen.findByRole("heading", { name: "Harbor & Pine" });

    await user().click(screen.getByRole("button", { name: "Edit" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await user().keyboard("{Escape}");

    await user().click(screen.getByRole("button", { name: "Add contact" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await user().keyboard("{Escape}");

    await user().click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("goes back to the list after it's deleted", async () => {
    show({
      "GET /organizations/2": ORGANIZATION,
      "GET /organizations/2/delete-impact": { contacts: 0, deals: 0 },
      "DELETE /organizations/2": { status: 204, body: null },
    });
    await screen.findByRole("heading", { name: "Harbor & Pine" });
    await user().click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    await user().click(await within(dialog).findByRole("button", { name: /^Delete/ }));
    expect((await screen.findByTestId("where")).textContent).toBe("/organizations");
  });
});

describe("a contact's page", () => {
  function show(routes: Record<string, unknown>, at = "/contacts/3") {
    mockApi({ "GET /meta": META, "GET /contacts/3/timeline?limit=50&offset=0": EMPTY_TIMELINE, ...routes });
    return renderPage(<Contact />, { path: "/contacts/:id", at });
  }

  it("shows its status, details and deals, with links to its organization and email", async () => {
    show({ "GET /contacts/3": CONTACT });
    expect(await screen.findByRole("heading", { name: "Sam Carter" })).toBeTruthy();
    expect(screen.getAllByText("Customer").length).toBeGreaterThan(0);
    expect(screen.getByRole("link", { name: "Harbor & Pine" }).getAttribute("href")).toBe("/organizations/2");
    expect(screen.getByRole("link", { name: "sam@example.com" }).getAttribute("href")).toBe("mailto:sam@example.com");
    expect(screen.getByText("555 0100")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Renewal" }).getAttribute("href")).toBe("/deals/9");
  });

  it("says None for what it doesn't have, and that it has no deals", async () => {
    show({
      "GET /contacts/3": {
        ...CONTACT,
        organization_id: null,
        organization_name: null,
        job_title: null,
        email: null,
        phone: null,
        deals: [],
      },
    });
    await screen.findByRole("heading", { name: "Sam Carter" });
    expect(screen.getAllByText("None")).toHaveLength(4);
    expect(screen.getByText("No deals yet.")).toBeTruthy();
  });

  it("says it no longer exists when the backend can't find it, or the address isn't an id", async () => {
    show({ "GET /contacts/3": MISSING });
    expect(await screen.findByText("This contact no longer exists")).toBeTruthy();
  });

  it("says it no longer exists for an address that isn't an id", async () => {
    show({}, "/contacts/abc");
    expect(await screen.findByText("This contact no longer exists")).toBeTruthy();
  });

  it("says so when it can't load, and offers Try again", async () => {
    show({ "GET /contacts/3": FAILURE });
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("keeps showing what it has, and says it may be out of date, when a refresh fails", async () => {
    let broken = false;
    const { client } = show({ "GET /contacts/3": () => (broken ? FAILURE() : { body: CONTACT }) });
    await screen.findByRole("heading", { name: "Sam Carter" });

    broken = true;
    await client.refetchQueries({ queryKey: ["contacts", 3], exact: true });
    expect(await screen.findByText("Couldn't refresh this, so it may be out of date.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Sam Carter" })).toBeTruthy();
  });

  it("opens the edit form and the form to add a deal", async () => {
    show({ "GET /contacts/3": CONTACT, "GET /organizations": [], "GET /contacts": [] });
    await screen.findByRole("heading", { name: "Sam Carter" });

    await user().click(screen.getByRole("button", { name: "Edit" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
    await user().keyboard("{Escape}");

    await user().click(screen.getByRole("button", { name: "Add deal" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("goes back to the list after it's deleted", async () => {
    show({
      "GET /contacts/3": CONTACT,
      "GET /contacts/3/delete-impact": { deals: 0, activities: 0 },
      "DELETE /contacts/3": { status: 204, body: null },
    });
    await screen.findByRole("heading", { name: "Sam Carter" });
    await user().click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    await user().click(await within(dialog).findByRole("button", { name: /^Delete/ }));
    expect((await screen.findByTestId("where")).textContent).toBe("/contacts");
  });
});

describe("a deal's page", () => {
  function show(routes: Record<string, unknown>, at = "/deals/1") {
    mockApi({ "GET /meta": META, "GET /deals/1/timeline?limit=50&offset=0": EMPTY_TIMELINE, ...routes });
    return renderPage(<Deal />, { path: "/deals/:id", at });
  }

  it("shows its stage, figures and links, with expected revenue while it's open", async () => {
    show({ "GET /deals/1": aDeal() });
    expect(await screen.findByRole("heading", { name: "Annual support" })).toBeTruthy();
    expect(screen.getByText("$36,000")).toBeTruthy();
    expect(screen.getByText("40%")).toBeTruthy();
    expect(screen.getByText("Expected revenue")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Harbor & Pine" }).getAttribute("href")).toBe("/organizations/2");
    expect(screen.getByRole("link", { name: "Sam Carter" }).getAttribute("href")).toBe("/contacts/3");
    expect(screen.queryByText("Late")).toBeNull();
  });

  it("leaves out expected revenue once it's won, and says None without a contact or organization", async () => {
    show({
      "GET /deals/1": aDeal({
        stage: "won",
        close_date: "2026-01-05",
        organization_id: null,
        organization_name: null,
        main_contact_id: null,
        main_contact_name: null,
      }),
    });
    await screen.findByRole("heading", { name: "Annual support" });
    expect(screen.queryByText("Expected revenue")).toBeNull();
    expect(screen.getAllByText("None")).toHaveLength(2);
  });

  it("flags an open deal past its close date as late", async () => {
    show({ "GET /deals/1": aDeal({ close_date: "2000-01-01" }) });
    await screen.findByRole("heading", { name: "Annual support" });
    expect(screen.getByText("Late")).toBeTruthy();
  });

  it("says it no longer exists when the backend can't find it", async () => {
    show({ "GET /deals/1": MISSING });
    expect(await screen.findByText("This deal no longer exists")).toBeTruthy();
  });

  it("says it no longer exists for an address that isn't an id", async () => {
    show({}, "/deals/abc");
    expect(await screen.findByText("This deal no longer exists")).toBeTruthy();
  });

  it("says so when it can't load, and offers Try again", async () => {
    show({ "GET /deals/1": FAILURE });
    expect(await screen.findByText("Couldn't load this.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("opens the edit form", async () => {
    show({ "GET /deals/1": aDeal(), "GET /organizations": [], "GET /contacts": [] });
    await screen.findByRole("heading", { name: "Annual support" });
    await user().click(screen.getByRole("button", { name: "Edit" }));
    expect(await screen.findByRole("dialog")).toBeTruthy();
  });

  it("goes back to the list after it's deleted", async () => {
    show({
      "GET /deals/1": aDeal(),
      "GET /deals/1/delete-impact": { activities: 0, stage_changes: 0, won: false, value: 36000 },
      "DELETE /deals/1": { status: 204, body: null },
    });
    await screen.findByRole("heading", { name: "Annual support" });
    await user().click(screen.getByRole("button", { name: "Delete" }));
    const dialog = await screen.findByRole("alertdialog");
    await user().click(await within(dialog).findByRole("button", { name: /^Delete/ }));
    expect((await screen.findByTestId("where")).textContent).toBe("/deals");
  });
});
