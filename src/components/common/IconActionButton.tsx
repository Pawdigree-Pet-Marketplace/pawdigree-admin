import type { ButtonHTMLAttributes, ReactNode } from "react";
import "./AdminUI.css";

interface IconActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode;
  label: string;
  visibleLabel?: string;
  tone?: "neutral" | "danger";
}

export function IconActionButton({
  className = "",
  icon,
  label,
  visibleLabel,
  tone = "neutral",
  type = "button",
  ...props
}: IconActionButtonProps) {
  return (
    <button
      {...props}
      type={type}
      className={`admin-icon-action admin-icon-action--${tone}${visibleLabel ? " admin-icon-action--labeled" : ""} ${className}`.trim()}
      aria-label={label}
      title={label}
    >
      <span className="admin-icon-action__icon" aria-hidden="true">{icon}</span>
      {visibleLabel && <span>{visibleLabel}</span>}
    </button>
  );
}
