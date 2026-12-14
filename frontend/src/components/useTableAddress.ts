import { useState } from "react";

import { useAddress } from "../lib/useAddress";
import { PAGE_SIZE } from "./tablePaging";

type Sort = { id: string; desc: boolean };

/** What the address says about a table: its search, sort and page, and how to change them. */
export function useTableAddress(columnIds: string[], defaultSort: Sort, clearParams: string[]) {
  const { params, latest, update } = useAddress();

  function readSort(address: URLSearchParams): Sort {
    const id = address.get("sort");
    return id && columnIds.includes(id) ? { id, desc: address.get("dir") === "desc" } : defaultSort;
  }

  function readPage(address: URLSearchParams) {
    return Math.max(1, Number.parseInt(address.get("page") ?? "1", 10) || 1);
  }

  const search = params.get("q") ?? "";
  const sort = readSort(params);
  const page = readPage(params);

  // The box keeps its own text, because the address updates a moment later and a
  // box fed from it would drop whatever was typed in between. It follows the
  // address only when something else changed it: Clear search, back or forward.
  const [searchText, setSearchText] = useState(search);
  const [seenSearch, setSeenSearch] = useState(search);
  if (search !== seenSearch) {
    setSeenSearch(search);
    if (search === (latest.current.get("q") ?? "")) setSearchText(search);
  }

  /** Ascending, then descending. A further click never clears the sort. */
  function toggleSort(id: string) {
    const current = readSort(latest.current);
    const desc = current.id === id ? !current.desc : false;
    update((address) => {
      address.set("sort", id);
      address.set("dir", desc ? "desc" : "asc");
      address.delete("page");
    });
  }

  function setSearch(value: string) {
    setSearchText(value);
    update((next) => {
      if (value) next.set("q", value);
      else next.delete("q");
      next.delete("page");
    });
  }

  function clearSearch() {
    update((next) => {
      next.delete("q");
      next.delete("page");
      clearParams.forEach((name) => next.delete(name));
    });
  }

  /** The page the table asked for, as a zero-based index and a size. */
  function currentPagination() {
    return { pageIndex: readPage(latest.current) - 1, pageSize: PAGE_SIZE };
  }

  function setPageIndex(pageIndex: number) {
    update((address) => {
      if (pageIndex > 0) address.set("page", String(pageIndex + 1));
      else address.delete("page");
    });
  }

  return {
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
  };
}
