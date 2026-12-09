import { SkeletonBlock } from "./SkeletonPrimitives";

interface TableSkeletonProps {
  columns: number;
  rows?: number;
  minWidth?: number;
  columnWidths?: string[];
}

export function TableSkeleton({
  columns,
  rows = 6,
  minWidth,
  columnWidths = [],
}: TableSkeletonProps) {
  return (
    <div className="admin-table-scroll">
      <table
        className="admin-table"
        aria-hidden="true"
        style={minWidth ? { minWidth } : undefined}
      >
        <thead>
          <tr>
            {Array.from({ length: columns }, (_, index) => (
              <th key={index}>
                <SkeletonBlock
                  width={columnWidths[index] ?? "75%"}
                  height={11}
                />
              </th>
            ))}
          </tr>
        </thead>

        <tbody>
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
      </table>
    </div>
  );
}
