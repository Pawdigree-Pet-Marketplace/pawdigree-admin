import type { ReactNode } from "react";
import "./AdminUI.css";

export function SearchFilterBar({ children }: { children: ReactNode }) {
  return <div className="admin-search-filter-bar">{children}</div>;
}
