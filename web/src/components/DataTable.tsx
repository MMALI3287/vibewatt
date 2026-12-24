import { useRef, useState } from "react";
import {
  flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel,
  useReactTable, type ColumnDef, type SortingState,
} from "@tanstack/react-table";

export function DataTable<T>({ rows, columns, label }: {
  rows: T[]; columns: ColumnDef<T>[]; label: string;
}) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const table = useReactTable({
    data: rows, columns, state: { sorting }, onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(), getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(), initialState: { pagination: { pageSize: 20 } },
  });
  const previousButton = useRef<HTMLButtonElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);
  const page = table.getState().pagination.pageIndex;
  const pageCount = table.getPageCount();

  // A button that becomes disabled cannot keep focus, so hand it to the other
  // one at the first or last page. Otherwise the activated button keeps focus.
  const goTo = (index: number) => {
    table.setPageIndex(index);
    if (index === 0) nextButton.current?.focus();
    else if (index === pageCount - 1) previousButton.current?.focus();
  };

  if (!rows.length) return <p className="muted">No {label.toLowerCase()} for these filters.</p>;
  return <>
    <div className="table-wrap">
      <table aria-label={label}>
        <thead>{table.getHeaderGroups().map(group => <tr key={group.id}>
          {group.headers.map(header => <th key={header.id} aria-sort={
            header.column.getIsSorted() === "asc" ? "ascending" : header.column.getIsSorted() === "desc" ? "descending" : "none"
          }>
            <button type="button" disabled={!header.column.getCanSort()} onClick={header.column.getToggleSortingHandler()}>
              {flexRender(header.column.columnDef.header, header.getContext())}
              {header.column.getIsSorted() === "asc" ? " ↑" : header.column.getIsSorted() === "desc" ? " ↓" : ""}
            </button>
          </th>)}
        </tr>)}</thead>
        <tbody>{table.getRowModel().rows.map(row => <tr key={row.id}>
          {row.getVisibleCells().map(cell => <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>)}
        </tr>)}</tbody>
      </table>
    </div>
    {rows.length > 20 && <nav className="pager" aria-label={`${label} pagination`}>
      <button type="button" ref={previousButton} onClick={() => goTo(page - 1)}
        disabled={!table.getCanPreviousPage()}>Previous</button>
      <span role="status" aria-live="polite">Page {page + 1} of {pageCount}</span>
      <button type="button" ref={nextButton} onClick={() => goTo(page + 1)}
        disabled={!table.getCanNextPage()}>Next</button>
    </nav>}
  </>;
}
