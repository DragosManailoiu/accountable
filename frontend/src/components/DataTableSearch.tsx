import { Search } from "lucide-react";

type Props = {
  noun: string;
  value: string;
  onChange: (value: string) => void;
};

export function DataTableSearch({ noun, value, onChange }: Props) {
  return (
    <div className="relative w-[320px]">
      <Search size={16} aria-hidden="true" className="absolute top-[11px] left-3 text-muted" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={`Search ${noun === "activity" ? "activities" : `${noun}s`}`}
        aria-label={`Search ${noun}s`}
        className="input bg-panel pl-9"
      />
    </div>
  );
}
