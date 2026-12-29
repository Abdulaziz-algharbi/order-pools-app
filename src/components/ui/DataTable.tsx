import type { MouseEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Spinner";
import { LINKED_ITEM_CLASS, linkedItemAttrs } from "@/hooks/useLinkedItem";

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  className?: string;
  /** Hide this column in the mobile card view (e.g. redundant with the card title). */
  hideOnMobileCard?: boolean;
}

// A click beside the row's link counts as one on it, except on the row's own
// buttons and links.
function followRowLink(e: MouseEvent<HTMLElement>) {
  if ((e.target as Element).closest("a, button")) return;
  e.currentTarget.querySelector<HTMLAnchorElement>("a[data-row-link]")?.click();
}

interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  rowKey: (row: T) => string;
  isLoading?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
  /**
   * The page a row opens. The first column (the title, on a mobile card) is
   * the link, for the keyboard and screen readers; a click anywhere else in
   * the row follows it too.
   */
  rowHref?: (row: T) => string;
  /** Heading shown at the top of each mobile card. Defaults to the first column's value. */
  renderMobileTitle?: (row: T) => ReactNode;
  /** The row a link pointed at (see useLinkedItem), highlighted. */
  isRowLinked?: (row: T) => boolean;
}

export function DataTable<T>({
  columns,
  data,
  rowKey,
  isLoading,
  emptyTitle = "Nothing here yet",
  emptyDescription,
  rowHref,
  renderMobileTitle,
  isRowLinked,
}: DataTableProps<T>) {
  const titled = (row: T, title: ReactNode) =>
    rowHref ? (
      <Link to={rowHref(row)} data-row-link className="block hover:underline">
        {title}
      </Link>
    ) : (
      title
    );

  if (isLoading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  if (data.length === 0) {
    return <EmptyState title={emptyTitle} description={emptyDescription} />;
  }

  return (
    <>
      {/* Desktop / tablet table */}
      <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white sm:block">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-slate-100 bg-slate-50/60">
            <tr>
              {columns.map((col) => (
                <th key={col.key} scope="col" className="whitespace-nowrap px-4 py-3 font-medium text-slate-500">
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data.map((row) => (
              <tr
                key={rowKey(row)}
                onClick={rowHref && followRowLink}
                {...linkedItemAttrs(!!isRowLinked?.(row))}
                className={cn(
                  rowHref && "cursor-pointer hover:bg-slate-50",
                  isRowLinked?.(row) && "bg-secondary/10",
                )}
              >
                {columns.map((col, i) => (
                  <td key={col.key} className={cn("px-4 py-3 align-middle", col.className)}>
                    {i === 0 ? titled(row, col.render(row)) : col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list */}
      <div className="space-y-3 sm:hidden">
        {data.map((row) => (
          <div
            key={rowKey(row)}
            onClick={rowHref && followRowLink}
            {...linkedItemAttrs(!!isRowLinked?.(row))}
            className={cn(
              "rounded-xl border border-slate-200 bg-white p-4",
              rowHref && "cursor-pointer active:bg-slate-50",
              isRowLinked?.(row) && LINKED_ITEM_CLASS,
            )}
          >
            <div className="mb-2 font-medium text-primary">
              {titled(row, renderMobileTitle ? renderMobileTitle(row) : columns[0]?.render(row))}
            </div>
            {columns
              .filter((col) => !col.hideOnMobileCard && !(!renderMobileTitle && col === columns[0]))
              .map((col) => (
                <div key={col.key} className="flex items-center justify-between gap-3 py-1 text-sm">
                  <span className="text-slate-500">{col.header}</span>
                  <span className="text-right text-primary">{col.render(row)}</span>
                </div>
              ))}
          </div>
        ))}
      </div>
    </>
  );
}
