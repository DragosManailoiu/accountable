import {
  columnFilteringFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  filterFn_includesString,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  tableFeatures,
  useTable,
  type Row,
  type RowData,
} from "@tanstack/react-table";
import { useEffect, useMemo, type ReactNode } from "react";

import type { AddressChange } from "../lib/useAddress";
import { DataTableHeaderCell } from "./DataTableHeaderCell";
import { DataTablePager } from "./DataTablePager";
import { DataTableRow } from "./DataTableRow";
import { DataTableEmpty } from "./DataTableEmpty";
import { DataTableSearch } from "./DataTableSearch";
import { LoadFailed } from "./LoadFailed";
import { PAGE_SIZE } from "./tablePaging";
import { useTableAddress } from "./useTableAddress";

const features = tableFeatures({
  rowSortingFeature,
  sortedRowModel: createSortedRowModel(),
  columnFilteringFeature,
  globalFilteringFeature,
  filteredRowModel: createFilteredRowModel(),
  filterFns: { includesString: filterFn_includesString },
  rowPaginationFeature,
  paginatedRowModel: createPaginatedRowModel(),
});

export type TableColumn<T> = {
  id: string;
  header: string;
  /** The value shown and searched. Blank values sort last in both directions. */
  value: (row: T) => string | number | null | undefined;
  /** Whether search looks in this column. */
  searchable?: boolean;
  /** Replaces the value when sorting, for orders that aren't alphabetical. */
  sortValue?: (row: T) => number;
  cell?: (row: T) => ReactNode;
  numeric?: boolean;
  /** Tailwind width for columns that need less room than they'd take. */
  width?: string;
};

type Props<T extends RowData> = {
  /** Singular and plural words for the messages, such as "organization". */
  noun: string;
  rows: T[] | undefined;
  /** Why rows is undefined, if reading them failed. */
  error?: unknown;
  onRetry?: () => void;
  columns: TableColumn<T>[];
  defaultSort: { id: string; desc: boolean };
  rowId: (row: T) => number;
  rowName: (row: T) => string;
  rowHref: (row: T) => string;
  onAdd: () => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  /** Filters that sit beside the search box, already applied to rows. */
  filters?: (update: (change: AddressChange) => void) => ReactNode;
  /** True when rows is narrowed by those filters. */
  filtered?: boolean;
  /** Address settings to clear along with the search. */
  clearParams?: string[];
};

function compare(a: string | number, b: string | number) {
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "en", { sensitivity: "base", numeric: true });
}

function blankToUndefined<V>(value: V | null | undefined | ""): V | undefined {
  return value === null || value === "" ? undefined : (value as V | undefined);
}

function cellContent<T>(column: TableColumn<T>, row: T): ReactNode {
  return column.cell ? column.cell(row) : (column.value(row) ?? "");
}

export function DataTable<T extends RowData>({
  noun,
  rows,
  error,
  onRetry = () => undefined,
  columns,
  defaultSort,
  rowId,
  rowName,
  rowHref,
  onAdd,
  onEdit,
  onDelete,
  filters,
  filtered = false,
  clearParams = [],
}: Props<T>) {
  const {
    search,
    searchText,
    sort,
    page,
    update,
    toggleSort,
    setSearch,
    clearSearch,
    currentPagination,
    setPageIndex,
  } = useTableAddress(
    columns.map((column) => column.id),
    defaultSort,
    clearParams,
  );

  const columnDefs = useMemo(
    () =>
      columns.map((column) => ({
        id: column.id,
        header: column.header,
        accessorFn: (row: T) => blankToUndefined(column.value(row)),
        sortUndefined: "last" as const,
        sortDescFirst: false,
        sortFn: column.sortValue
          ? (a: Row<typeof features, T>, b: Row<typeof features, T>) =>
              column.sortValue!(a.original) - column.sortValue!(b.original)
          : (a: Row<typeof features, T>, b: Row<typeof features, T>, id: string) =>
              compare(a.getValue<string | number>(id), b.getValue<string | number>(id)),
      })),
    [columns],
  );

  const searchable = useMemo(
    () => new Set(columns.filter((column) => column.searchable).map((column) => column.id)),
    [columns],
  );

  const data = useMemo(() => rows ?? [], [rows]);

  const table = useTable({
    features,
    columns: columnDefs,
    data,
    getRowId: (row) => String(rowId(row)),
    autoResetPageIndex: false,
    globalFilterFn: "includesString",
    getColumnCanGlobalFilter: (column) => searchable.has(column.id),
    state: {
      sorting: [sort],
      globalFilter: search,
      pagination: { pageIndex: page - 1, pageSize: PAGE_SIZE },
    },
    onGlobalFilterChange: () => undefined,
    onPaginationChange: (updater) => {
      const current = currentPagination();
      const next = typeof updater === "function" ? updater(current) : updater;
      setPageIndex(next.pageIndex);
    },
  });

  const matching = table.getFilteredRowModel().rows.length;
  const lastPage = Math.max(1, Math.ceil(matching / PAGE_SIZE));
  const visible = table.getRowModel().rows;

  // Deleting the last row on the last page, or an old link, can leave the address
  // past the end, where there'd be no rows and no paging to get back with.
  useEffect(() => {
    if (rows === undefined || page <= lastPage) return;
    update((address) => {
      if (lastPage > 1) address.set("page", String(lastPage));
      else address.delete("page");
    });
  });

  const cells = new Map(columns.map((column) => [column.id, column]));

  return (
    <div className="flex flex-col gap-2.5 px-5 pb-4">
      <div className="flex items-center gap-3">
        <DataTableSearch noun={noun} value={searchText} onChange={setSearch} />
        {filters?.(update)}
      </div>

      <div className="panel p-2">
        <LoadFailed keeping={rows !== undefined} error={error} onRetry={onRetry} />

        <DataTableEmpty
          noun={noun}
          total={rows?.length}
          matching={matching}
          searching={search !== "" || filtered}
          failed={Boolean(error)}
          onAdd={onAdd}
          onClearSearch={clearSearch}
        />

        {matching > 0 && (
          <table className="w-full table-fixed border-separate border-spacing-0">
            <thead>
              <tr>
                {table.getHeaderGroups()[0].headers.map((header) => {
                  const column = cells.get(header.column.id)!;
                  return (
                    <DataTableHeaderCell
                      key={header.id}
                      header={column.header}
                      sorted={header.column.getIsSorted()}
                      numeric={column.numeric}
                      width={column.width}
                      onSort={() => toggleSort(column.id)}
                    />
                  );
                })}
                <th scope="col" className="w-[84px]">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((row) => (
                <DataTableRow
                  key={row.id}
                  name={rowName(row.original)}
                  href={rowHref(row.original)}
                  cells={row.getAllCells().map((cell) => {
                    const column = cells.get(cell.column.id)!;
                    return { id: cell.id, numeric: column.numeric, content: cellContent(column, row.original) };
                  })}
                  onEdit={() => onEdit(row.original)}
                  onDelete={() => onDelete(row.original)}
                />
              ))}
            </tbody>
          </table>
        )}

        {matching > PAGE_SIZE && (
          <DataTablePager
            page={page}
            lastPage={lastPage}
            matching={matching}
            onPrevious={() => table.previousPage()}
            onNext={() => table.nextPage()}
          />
        )}
      </div>
    </div>
  );
}
