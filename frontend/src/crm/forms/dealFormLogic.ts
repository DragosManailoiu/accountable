import { todayIso } from "../../lib/dates";
import { isOpen } from "../deals";
import type { ContactRow, Deal, Meta, Stage } from "../queries";

export type PickerContact = { id: number; name: string; hint: string | null };

type StartingPoint = {
  record?: Deal;
  defaultStage?: Stage;
  defaultOrganizationId?: number;
  defaultContactId?: number;
  meta: Meta;
  contacts: ContactRow[];
};

export function usualProbability(meta: Meta, stage: Stage): number | undefined {
  return meta.stages.find((item) => item.key === stage)?.probability;
}

export function startingStage({ record, defaultStage }: Pick<StartingPoint, "record" | "defaultStage">): Stage {
  return record?.stage ?? defaultStage ?? "new";
}

/** A new deal started from a contact takes that contact's organization. */
function startingOrganization({ defaultOrganizationId, defaultContactId, contacts }: StartingPoint): number | null {
  if (defaultOrganizationId !== undefined) return defaultOrganizationId;
  return contacts.find((contact) => contact.id === defaultContactId)?.organization_id ?? null;
}

/** The form's starting values, as the text the inputs hold. */
export function dealDefaults(start: StartingPoint) {
  const { record, defaultContactId, meta } = start;
  const stage = startingStage(start);
  return {
    name: record?.name ?? "",
    organization_id: record ? record.organization_id : startingOrganization(start),
    main_contact_id: record ? record.main_contact_id : (defaultContactId ?? null),
    stage,
    value: record ? String(record.value) : "",
    probability: String(record?.probability ?? usualProbability(meta, stage) ?? ""),
    close_date: record?.close_date ?? (isOpen(stage) ? "" : todayIso()),
  };
}

function toPickerContact(contact: ContactRow): PickerContact {
  return { id: contact.id, name: contact.name, hint: contact.organization_name };
}

/**
 * The contacts to offer: those at the chosen organization, or everyone if none is
 * chosen. A contact already picked stays in the list even if it is elsewhere.
 */
export function contactsToOffer(
  contacts: ContactRow[],
  organizationId: number | null,
  selectedContactId: number | null,
): PickerContact[] {
  const narrowed =
    organizationId === null ? contacts : contacts.filter((contact) => contact.organization_id === organizationId);
  const options = narrowed.map(toPickerContact);
  const selected = contacts.find((contact) => contact.id === selectedContactId);
  if (!selected || options.some((option) => option.id === selected.id)) return options;
  return [...options, toPickerContact(selected)];
}

/** A link left blank by a delete reads "None". */
export function linkPlaceholder(record: Deal | undefined, linkId: number | null | undefined, choose: string): string {
  return record && linkId === null ? "None" : choose;
}

/**
 * What the form should show after a stage change. The date only changes on the way
 * into or out of Won and Lost: moving between open stages leaves it alone, along
 * with anything typed into it.
 */
export function afterStageChange(input: {
  record?: Deal;
  meta: Meta;
  stage: Stage;
  leaving: Stage;
  typedDate: string;
  lastOpenDate: string;
}): { probability?: number; closeDate?: string; rememberedOpenDate: string } {
  const { record, meta, stage, leaving, typedDate, lastOpenDate } = input;
  const backToStart = record?.stage === stage;
  const probability = backToStart ? record.probability : usualProbability(meta, stage);
  if (isOpen(leaving) && isOpen(stage)) return { probability, rememberedOpenDate: lastOpenDate };

  const rememberedOpenDate = isOpen(leaving) ? typedDate : lastOpenDate;
  const closed = backToStart ? record.close_date : todayIso();
  return { probability, closeDate: isOpen(stage) ? rememberedOpenDate : closed, rememberedOpenDate };
}
