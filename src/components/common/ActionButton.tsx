import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Button, type ButtonVariant } from "./Button";
import "./AdminUI.css";

type ActionTone = "approve" | "reject" | "neutral";

interface ActionButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone: ActionTone;
  icon?: ReactNode;
  loading?: boolean;
}

const variantForTone: Record<ActionTone, ButtonVariant> = {
  approve: "primary",
  reject: "danger",
  neutral: "secondary",
};

export function ActionButton({
  children,
  className = "",
  icon,
  tone,
  ...props
}: ActionButtonProps) {
  return (
    <Button
      {...props}
      variant={variantForTone[tone]}
      className={`admin-action-button admin-action-button--${tone} ${className}`.trim()}
    >
      {icon && <span className="admin-action-button__icon" aria-hidden="true">{icon}</span>}
      {children}
    </Button>
  );
}
