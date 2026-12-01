import type { ReactNode } from "react";
import "./AdminUI.css";

export function EmptyState({ title, message, icon, children }: { title: string; message?: string; icon?: ReactNode; children?: ReactNode }) {
  return (
    <div className="admin-state admin-state--empty" role="status" aria-label={title}>
      {icon && <span className="admin-state__icon" aria-hidden="true">{icon}</span>}
      <strong>{title}</strong>
      {message && <p>{message}</p>}
      {children}
    </div>
  );
}
