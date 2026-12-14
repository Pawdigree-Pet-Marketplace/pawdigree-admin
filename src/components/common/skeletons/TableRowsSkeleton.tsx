import { SkeletonBlock } from "./SkeletonPrimitives";

interface TableRowsSkeletonProps {
  columns: number;
  rows?: number;
  columnWidths?: string[];
}

export function TableRowsSkeleton({
  columns,
  rows = 6,
  columnWidths = [],
}: TableRowsSkeletonProps) {
  return (
    <tbody aria-hidden="true">
      {Array.from({ length: rows }, (_, rowIndex) => (
        <tr key={rowIndex}>
          {Array.from({ length: columns }, (_, columnIndex) => (
            <td key={columnIndex}>
              <SkeletonBlock
                width={columnWidths[columnIndex] ?? "80%"}
                height={14}
              />
            </td>
          ))}
        </tr>
      ))}
    </tbody>
  );
}
