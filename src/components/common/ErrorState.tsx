import type { ReactNode } from "react";
import "./AdminUI.css";

export function ErrorState({ message, children }: { message: string; children?: ReactNode }) {
  return <div className="admin-state admin-state--error" role="alert"><p>{message}</p>{children}</div>;
}
