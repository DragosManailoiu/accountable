import { EmptyState } from "./EmptyState";

type Props = {
  noun: string;
  /** Undefined while the rows are still loading or failed to load. */
  total: number | undefined;
  matching: number;
  searching: boolean;
  failed: boolean;
  onAdd: () => void;
  onClearSearch: () => void;
};

/** What shows in place of the table when it has no rows to show. */
export function DataTableEmpty({ noun, total, matching, searching, failed, onAdd, onClearSearch }: Props) {
  if (total === undefined) return failed ? null : <div className="h-40" aria-busy="true" />;
  if (total === 0 && !searching) {
    return (
      <EmptyState message={`No ${noun}s yet. Add the first one.`}>
        <button type="button" className="btn btn-primary" onClick={onAdd}>
          Add {noun}
        </button>
      </EmptyState>
    );
  }
  if (matching === 0 && searching) {
    return (
      <EmptyState message={`No ${noun}s match.`}>
        <button type="button" className="btn btn-secondary" onClick={onClearSearch}>
          Clear search
        </button>
      </EmptyState>
    );
  }
  return null;
}
