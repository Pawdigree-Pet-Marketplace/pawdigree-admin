import type { ReactNode } from "react";
import "./AdminUI.css";

export type StatusTone = "success" | "warning" | "danger" | "info" | "neutral";

export function StatusBadge({
  children,
  tone = "neutral",
}: {
  children: ReactNode;
  tone?: StatusTone;
}) {
  return <span className={`admin-status-badge admin-status-badge--${tone}`}>{children}</span>;
}
