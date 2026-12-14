import { PAGE_SIZE } from "./tablePaging";

type Props = {
  page: number;
  lastPage: number;
  matching: number;
  onPrevious: () => void;
  onNext: () => void;
};

export function DataTablePager({ page, lastPage, matching, onPrevious, onNext }: Props) {
  const first = (page - 1) * PAGE_SIZE + 1;
  return (
    <div className="flex items-center justify-end gap-3 px-2.5 pt-2.5 pb-1">
      <span className="num text-[13px] text-muted">
        {first}-{Math.min(first + PAGE_SIZE - 1, matching)} of {matching}
      </span>
      <button type="button" className="btn btn-secondary" disabled={page <= 1} onClick={onPrevious}>
        Previous
      </button>
      <button type="button" className="btn btn-secondary" disabled={page >= lastPage} onClick={onNext}>
        Next
      </button>
    </div>
  );
}
