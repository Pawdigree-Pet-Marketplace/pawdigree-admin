import type { ReactNode } from "react";
import "./AdminUI.css";

export function StatCard({ label, value, icon, detail }: { label: string; value: ReactNode; icon?: ReactNode; detail?: string }) {
  return (
    <article className="admin-stat-card">
      {icon && <span className="admin-stat-card__icon" aria-hidden="true">{icon}</span>}
      <span className="admin-stat-card__label">{label}</span>
      <strong className="admin-stat-card__value">{value}</strong>
      {detail && <span className="admin-stat-card__detail">{detail}</span>}
    </article>
  );
}
