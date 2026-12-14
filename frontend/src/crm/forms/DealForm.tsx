import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { Field } from "../../components/Field";
import { FormDialog } from "../../components/FormDialog";
import { RecordPicker } from "../../components/RecordPicker";
import { todayIso } from "../../lib/dates";
import { STAGES, STAGE_NAMES, isOpen } from "../deals";
import {
  useContacts,
  useMeta,
  useOrganizations,
  useSaveDeal,
  type ContactRow,
  type Deal,
  type Meta,
  type OrganizationRow,
  type Stage,
} from "../queries";
import { DealAddedRecordForms, type Adding } from "./DealAddedRecordForms";
import { afterStageChange, contactsToOffer, dealDefaults, linkPlaceholder, startingStage } from "./dealFormLogic";
import { link } from "./links";
import { showSaveError } from "./server-errors";
import { useCloseIfUnreadable } from "./useCloseIfUnreadable";

const VALUE_MESSAGE = "Enter a whole number of dollars, zero or more";
const PROBABILITY_MESSAGE = "Enter a whole number from 0 to 100";

const FUTURE_CLOSE = "A won or lost deal can't have a close date in the future";

/** A link that's set can't be cleared, but one left blank by a delete can stay blank. */
function dealSchema(record?: Deal) {
  return z
    .object({
      name: z.string().trim().min(1, "Enter a name"),
      organization_id: link(record !== undefined && record.organization_id === null, "Choose an organization"),
      main_contact_id: link(record !== undefined && record.main_contact_id === null, "Choose a main contact"),
      stage: z.enum(["new", "qualified", "proposal", "negotiation", "won", "lost"]),
      value: z
        .string()
        .transform((text) => text.replace(/[$,\s]/g, ""))
        .pipe(z.string().regex(/^\d+$/, VALUE_MESSAGE))
        .transform(Number),
      probability: z
        .string()
        .trim()
        .regex(/^\d+$/, PROBABILITY_MESSAGE)
        .transform(Number)
        .pipe(z.number().max(100, PROBABILITY_MESSAGE)),
      close_date: z.string().min(1, "Choose a close date"),
    })
    .refine((deal) => isOpen(deal.stage) || deal.close_date <= todayIso(), {
      path: ["close_date"],
      message: FUTURE_CLOSE,
    });
}

type Input = z.input<ReturnType<typeof dealSchema>>;
type Output = z.output<ReturnType<typeof dealSchema>>;

type Props = {
  record?: Deal;
  defaultStage?: Stage;
  defaultOrganizationId?: number;
  defaultContactId?: number;
  onClose: () => void;
  onSaved?: (saved: Deal) => void;
};

/** The form's starting values need these, and it only reads them once. */
export function DealForm(props: Props) {
  const meta = useMeta();
  const contacts = useContacts();
  const organizations = useOrganizations();
  useCloseIfUnreadable([meta, contacts, organizations], props.onClose);

  if (!meta.data || !contacts.data || !organizations.data) return null;
  return <LoadedDealForm {...props} meta={meta.data} contacts={contacts.data} organizations={organizations.data} />;
}

function LoadedDealForm({
  record,
  defaultStage,
  defaultOrganizationId,
  defaultContactId,
  onClose,
  onSaved,
  meta,
  contacts,
  organizations,
}: Props & { meta: Meta; contacts: ContactRow[]; organizations: OrganizationRow[] }) {
  const save = useSaveDeal(record?.id);
  const [adding, setAdding] = useState<Adding>(null);

  const start = { record, defaultStage, defaultOrganizationId, defaultContactId, meta, contacts };
  // Kept to know what the stage was before a change, and what date the deal had while open.
  const [lastStage, setLastStage] = useState<Stage>(startingStage(start));
  const [lastOpenDate, setLastOpenDate] = useState(record?.close_date ?? "");

  const {
    register,
    handleSubmit,
    control,
    setError,
    getValues,
    setValue,
    clearErrors,
    formState: { errors },
  } = useForm<Input, unknown, Output>({
    resolver: zodResolver(dealSchema(record)),
    defaultValues: dealDefaults(start),
  });

  const organizationId = useWatch({ control, name: "organization_id" });
  const mainContactId = useWatch({ control, name: "main_contact_id" });
  const pickerContacts = contactsToOffer(contacts, organizationId, mainContactId);

  function changeStage(stage: Stage) {
    const change = afterStageChange({
      record,
      meta,
      stage,
      leaving: lastStage,
      typedDate: getValues("close_date"),
      lastOpenDate,
    });
    setLastStage(stage);
    setLastOpenDate(change.rememberedOpenDate);
    if (change.probability !== undefined) setValue("probability", String(change.probability), { shouldValidate: true });
    if (change.closeDate !== undefined) {
      setValue("close_date", change.closeDate);
      clearErrors("close_date");
    }
  }

  function addedOrganization(id: number) {
    setValue("organization_id", id);
    clearErrors("organization_id");
  }

  function addedContact(contact: { id: number; organization_id: number | null }) {
    setValue("main_contact_id", contact.id);
    clearErrors("main_contact_id");
    if (organizationId === null && contact.organization_id) addedOrganization(contact.organization_id);
  }

  function chooseContact(contactId: number) {
    setValue("main_contact_id", contactId);
    clearErrors("main_contact_id");
    const contact = contacts.find((item) => item.id === contactId);
    if (organizationId === null && contact?.organization_id) addedOrganization(contact.organization_id);
  }

  async function submit(values: Output) {
    try {
      const saved = await save.mutateAsync(values);
      toast.success("Deal saved.");
      onSaved?.(saved);
      onClose();
    } catch (error) {
      showSaveError(error, { setError, getValues });
    }
  }

  return (
    <FormDialog
      title={record ? "Edit deal" : "Add deal"}
      submitLabel="Save deal"
      pending={save.isPending}
      onClose={onClose}
      onSubmit={handleSubmit(submit)}
    >
      <Field label="Name" htmlFor="deal-name" error={errors.name?.message}>
        <input id="deal-name" className="input" aria-invalid={!!errors.name} {...register("name")} />
      </Field>
      <div className="grid grid-cols-2 gap-3.5">
        <Field label="Organization" htmlFor="deal-organization" error={errors.organization_id?.message}>
          <Controller
            control={control}
            name="organization_id"
            render={({ field }) => (
              <RecordPicker
                id="deal-organization"
                label="Organization"
                noun="organization"
                value={field.value}
                options={organizations}
                placeholder={linkPlaceholder(record, record?.organization_id, "Choose an organization")}
                invalid={!!errors.organization_id}
                onChange={(id) => {
                  field.onChange(id);
                  clearErrors("organization_id");
                }}
                onAdd={(name) => setAdding({ kind: "organization", name })}
              />
            )}
          />
        </Field>
        <Field label="Main contact" htmlFor="deal-contact" error={errors.main_contact_id?.message}>
          <RecordPicker
            id="deal-contact"
            label="Main contact"
            noun="contact"
            value={mainContactId}
            options={pickerContacts}
            placeholder={linkPlaceholder(record, record?.main_contact_id, "Choose a main contact")}
            invalid={!!errors.main_contact_id}
            onChange={chooseContact}
            onAdd={(name) => setAdding({ kind: "contact", name })}
          />
        </Field>
        <Field label="Stage" htmlFor="deal-stage" error={errors.stage?.message}>
          <select
            id="deal-stage"
            className="input"
            {...register("stage", { onChange: (event) => changeStage(event.target.value as Stage) })}
          >
            {STAGES.map((stage) => (
              <option key={stage} value={stage}>
                {STAGE_NAMES[stage]}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Value" htmlFor="deal-value" error={errors.value?.message}>
          <input
            id="deal-value"
            inputMode="numeric"
            className="input num"
            aria-invalid={!!errors.value}
            {...register("value")}
          />
        </Field>
        <Field label="Probability" htmlFor="deal-probability" error={errors.probability?.message}>
          <input
            id="deal-probability"
            inputMode="numeric"
            className="input num"
            aria-invalid={!!errors.probability}
            {...register("probability")}
          />
        </Field>
        <Field label="Close date" htmlFor="deal-close-date" error={errors.close_date?.message}>
          <input
            id="deal-close-date"
            type="date"
            className="input num"
            aria-invalid={!!errors.close_date}
            {...register("close_date")}
          />
        </Field>
      </div>
      <DealAddedRecordForms
        adding={adding}
        organizationId={organizationId}
        onClose={() => setAdding(null)}
        onOrganizationAdded={addedOrganization}
        onContactAdded={addedContact}
      />
    </FormDialog>
  );
}
