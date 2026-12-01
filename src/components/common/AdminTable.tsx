import type { ReactNode, TableHTMLAttributes } from "react";
import "./AdminUI.css";

interface AdminTableProps extends TableHTMLAttributes<HTMLTableElement> {
  children: ReactNode;
  label: string;
  minWidth?: number;
  wrapperClassName?: string;
}

export function AdminTable({ children, className = "", label, minWidth, wrapperClassName = "", style, ...props }: AdminTableProps) {
  return (
    <div className={`admin-table-scroll ${wrapperClassName}`.trim()} role="region" aria-label={label} tabIndex={0}>
      <table {...props} className={`admin-table ${className}`.trim()} style={{ ...style, ...(minWidth ? { minWidth } : {}) }}>
        {children}
      </table>
    </div>
  );
}
