import * as React from "react";
import { cn } from "@/lib/utils";

const Table = React.forwardRef<HTMLTableElement, React.HTMLAttributes<HTMLTableElement>>(
  ({ id, className, ...props }, ref) => (
    <div id={id ? `${id}-scroll` : "music-school-ui-table-scroll"} className="music-school-ui-table__scroll relative w-full overflow-x-auto">
      <table
        id={id}
        ref={ref}
        className={cn("music-school-ui-table w-full caption-bottom text-left text-xs lg:text-sm", className)}
        {...props}
      />
    </div>
  )
);
Table.displayName = "Table";

const TableHeader = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ id, className, ...props }, ref) => (
  <thead
    id={id}
    ref={ref}
    className={cn(
      "music-school-ui-table__thead border-b border-[#1e2028] bg-[#16181f] text-xs lg:text-sm font-normal uppercase tracking-wide text-[#9a9cae]",
      className
    )}
    {...props}
  />
));
TableHeader.displayName = "TableHeader";

const TableBody = React.forwardRef<
  HTMLTableSectionElement,
  React.HTMLAttributes<HTMLTableSectionElement>
>(({ id, className, ...props }, ref) => (
  <tbody
    id={id}
    ref={ref}
    className={cn("music-school-ui-table__tbody divide-y divide-[#1e2028] [&_tr:last-child]:border-0", className)}
    {...props}
  />
));
TableBody.displayName = "TableBody";

const TableRow = React.forwardRef<
  HTMLTableRowElement,
  React.HTMLAttributes<HTMLTableRowElement>
>(({ id, className, ...props }, ref) => (
  <tr
    id={id}
    ref={ref}
    className={cn(
      "music-school-ui-table__row transition hover:bg-[#16181f]/50 data-[state=selected]:bg-muted",
      className
    )}
    {...props}
  />
));
TableRow.displayName = "TableRow";

const TableHead = React.forwardRef<
  HTMLTableCellElement,
  React.ThHTMLAttributes<HTMLTableCellElement>
>(({ id, className, ...props }, ref) => (
  <th
    id={id}
    ref={ref}
    className={cn("music-school-ui-table__th px-4 py-3.5 text-left align-middle font-normal", className)}
    {...props}
  />
));
TableHead.displayName = "TableHead";

const TableCell = React.forwardRef<
  HTMLTableCellElement,
  React.TdHTMLAttributes<HTMLTableCellElement>
>(({ id, className, ...props }, ref) => (
  <td
    id={id}
    ref={ref}
    className={cn("music-school-ui-table__cell px-4 py-3.5 align-middle", className)}
    {...props}
  />
));
TableCell.displayName = "TableCell";

export { Table, TableHeader, TableBody, TableHead, TableRow, TableCell };
