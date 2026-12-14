import { Pencil, Trash2 } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useNavigate } from "react-router";

type Props = {
  name: string;
  href: string;
  /** One entry per column, in order. */
  cells: { id: string; numeric?: boolean; content: ReactNode }[];
  onEdit: () => void;
  onDelete: () => void;
};

export function DataTableRow({ name, href, cells, onEdit, onDelete }: Props) {
  const navigate = useNavigate();
  return (
    <tr onClick={() => navigate(href)} className="group h-11 cursor-pointer hover:bg-page">
      {cells.map((cell, index) => (
        <td
          key={cell.id}
          className={`truncate px-2.5 first:rounded-l-[10px] ${cell.numeric ? "num text-right text-[13px]" : ""}`}
        >
          {index === 0 ? (
            <Link to={href} onClick={(event) => event.stopPropagation()} className="block truncate rounded font-medium">
              {cell.content}
            </Link>
          ) : (
            cell.content
          )}
        </td>
      ))}
      <td className="rounded-r-[10px] pr-1 text-right whitespace-nowrap">
        <button
          type="button"
          aria-label={`Edit ${name}`}
          className="icon-btn"
          onClick={(event) => {
            event.stopPropagation();
            onEdit();
          }}
        >
          <Pencil size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={`Delete ${name}`}
          className="icon-btn"
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
        >
          <Trash2 size={16} aria-hidden="true" />
        </button>
      </td>
    </tr>
  );
}
