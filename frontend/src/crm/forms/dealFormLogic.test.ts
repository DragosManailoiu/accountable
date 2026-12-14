import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { afterStageChange, contactsToOffer, dealDefaults, linkPlaceholder } from "./dealFormLogic";
import type { ContactRow, Deal, Meta } from "../queries";

const meta: Meta = {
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

function contact(id: number, organization_id: number | null): ContactRow {
  return {
    id,
    name: `Contact ${id}`,
    organization_id,
    organization_name: organization_id === null ? null : `Org ${organization_id}`,
  } as ContactRow;
}

const deal: Deal = {
  id: 1,
  name: "Annual support",
  organization_id: 7,
  organization_name: "Org 7",
  main_contact_id: 3,
  main_contact_name: "Contact 3",
  stage: "proposal",
  value: 36000,
  probability: 40,
  expected_revenue: 14400,
  close_date: "2026-12-18",
  position: 0,
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 14, 12));
});
afterEach(() => vi.useRealTimers());

describe("dealDefaults", () => {
  it("starts a new deal in New with that stage's usual probability and no date", () => {
    expect(dealDefaults({ meta, contacts: [] })).toMatchObject({
      stage: "new",
      probability: "5",
      close_date: "",
      organization_id: null,
      main_contact_id: null,
    });
  });

  it("takes the organization of the contact the deal is started from", () => {
    const values = dealDefaults({ meta, contacts: [contact(3, 7)], defaultContactId: 3 });
    expect(values.organization_id).toBe(7);
    expect(values.main_contact_id).toBe(3);
  });

  it("prefers an organization given outright to the contact's", () => {
    const values = dealDefaults({ meta, contacts: [contact(3, 7)], defaultContactId: 3, defaultOrganizationId: 9 });
    expect(values.organization_id).toBe(9);
  });

  it("starts a deal added straight into Won with today as its close date", () => {
    expect(dealDefaults({ meta, contacts: [], defaultStage: "won" })).toMatchObject({
      probability: "100",
      close_date: "2026-12-14",
    });
  });

  it("shows an existing deal as it is saved, even when its links are blank", () => {
    const values = dealDefaults({
      meta,
      contacts: [],
      record: { ...deal, organization_id: null, main_contact_id: null, value: 0, probability: 0 },
    });
    expect(values).toMatchObject({ organization_id: null, main_contact_id: null, value: "0", probability: "0" });
  });
});

describe("contactsToOffer", () => {
  const contacts = [contact(1, 7), contact(2, 8), contact(3, null)];

  it("offers everyone when no organization is chosen", () => {
    expect(contactsToOffer(contacts, null, null).map((option) => option.id)).toEqual([1, 2, 3]);
  });

  it("offers only the chosen organization's contacts", () => {
    expect(contactsToOffer(contacts, 7, null).map((option) => option.id)).toEqual([1]);
  });

  it("keeps an already chosen contact from another organization in the list", () => {
    expect(contactsToOffer(contacts, 7, 2).map((option) => option.id)).toEqual([1, 2]);
  });

  it("names each contact's organization as the hint", () => {
    expect(contactsToOffer(contacts, null, null)[0]).toEqual({ id: 1, name: "Contact 1", hint: "Org 7" });
  });
});

describe("linkPlaceholder", () => {
  it("says None for a link a delete left blank", () => {
    expect(linkPlaceholder({ ...deal, organization_id: null }, null, "Choose an organization")).toBe("None");
  });

  it("asks for a choice otherwise", () => {
    expect(linkPlaceholder(undefined, undefined, "Choose an organization")).toBe("Choose an organization");
    expect(linkPlaceholder(deal, 7, "Choose an organization")).toBe("Choose an organization");
  });
});

describe("afterStageChange", () => {
  const base = { meta, typedDate: "2027-01-05", lastOpenDate: "2027-01-01" };

  it("sets the new stage's usual probability and leaves the date alone between open stages", () => {
    expect(afterStageChange({ ...base, stage: "negotiation", leaving: "new" })).toEqual({
      probability: 70,
      rememberedOpenDate: "2027-01-01",
    });
  });

  it("moves into Won with today's date, remembering what was typed", () => {
    expect(afterStageChange({ ...base, stage: "won", leaving: "new" })).toEqual({
      probability: 100,
      closeDate: "2026-12-14",
      rememberedOpenDate: "2027-01-05",
    });
  });

  it("puts back the remembered open date on the way out of Won", () => {
    expect(afterStageChange({ ...base, stage: "new", leaving: "won" })).toEqual({
      probability: 5,
      closeDate: "2027-01-01",
      rememberedOpenDate: "2027-01-01",
    });
  });

  it("goes back to the saved deal's own probability and date when returning to its stage", () => {
    const won = { ...deal, stage: "won" as const, probability: 100, close_date: "2026-11-02" };
    expect(afterStageChange({ ...base, record: won, stage: "won", leaving: "lost" })).toMatchObject({
      probability: 100,
      closeDate: "2026-11-02",
    });
  });

  it("moves between Won and Lost with today's date", () => {
    expect(afterStageChange({ ...base, stage: "lost", leaving: "won" }).closeDate).toBe("2026-12-14");
  });
});
