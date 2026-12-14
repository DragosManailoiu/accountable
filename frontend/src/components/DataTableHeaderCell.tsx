import { ArrowDown, ArrowUp } from "lucide-react";

export type SortState = false | "asc" | "desc";

type Props = {
  header: string;
  sorted: SortState;
  numeric?: boolean;
  width?: string;
  onSort: () => void;
};

function sortLabel(sorted: SortState) {
  if (sorted === "asc") return "ascending";
  if (sorted === "desc") return "descending";
  return undefined;
}

export function DataTableHeaderCell({ header, sorted, numeric, width, onSort }: Props) {
  return (
    <th
      scope="col"
      aria-sort={sortLabel(sorted)}
      className={`h-9 px-2.5 text-[13px] font-semibold ${numeric ? "text-right" : "text-left"} ${width ?? ""}`}
    >
      <button
        type="button"
        onClick={onSort}
        className={`inline-flex items-center gap-1 rounded ${numeric ? "flex-row-reverse" : ""}`}
      >
        {header}
        {sorted === "asc" && <ArrowUp size={13} aria-hidden="true" />}
        {sorted === "desc" && <ArrowDown size={13} aria-hidden="true" />}
      </button>
    </th>
  );
}
