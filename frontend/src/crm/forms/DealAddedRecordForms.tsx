import { ContactForm } from "./ContactForm";
import { OrganizationForm } from "./OrganizationForm";

export type Adding = { kind: "organization" | "contact"; name: string } | null;

type Props = {
  adding: Adding;
  organizationId: number | null;
  onClose: () => void;
  onOrganizationAdded: (id: number) => void;
  onContactAdded: (contact: { id: number; organization_id: number | null }) => void;
};

/** The small forms the deal form opens to add an organization or a contact on the spot. */
export function DealAddedRecordForms({ adding, organizationId, onClose, onOrganizationAdded, onContactAdded }: Props) {
  if (adding?.kind === "organization") {
    return (
      <OrganizationForm
        defaultName={adding.name}
        onClose={onClose}
        onSaved={(saved) => onOrganizationAdded(saved.id)}
      />
    );
  }
  if (adding?.kind === "contact") {
    return (
      <ContactForm
        defaultName={adding.name}
        defaultOrganizationId={organizationId}
        onClose={onClose}
        onSaved={onContactAdded}
      />
    );
  }
  return null;
}
