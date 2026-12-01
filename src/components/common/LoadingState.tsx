import "./AdminUI.css";

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return <div className="admin-state admin-state--loading" role="status" aria-label={label} aria-live="polite">{label}</div>;
}
